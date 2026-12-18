import { NextResponse } from "next/server";
import { leadSchema } from "@/lib/leads";
import { siteUrl } from "@/lib/site";

/**
 * Lead intake for heliosbenelux.nl (PRD 7.6).
 * Validates, checks bot protection, then forwards to the group lead service (platform-api),
 * which owns storage (schema leads_heliosbenelux), consent records and CRM delivery.
 *
 * Defences, in order: same-origin check, per-IP rate limit, body size cap (measured, not trusted from
 * the header), schema validation, honeypot, Cloudflare Turnstile. Outbound calls have timeouts.
 */
export const dynamic = "force-dynamic";

const BRAND = "heliosbenelux";
const MAX_BODY_BYTES = 20_000;
const UPSTREAM_TIMEOUT_MS = 8_000;

/** Best-effort limit per server instance: 5 submissions per IP per 10 minutes. The edge (Cloudflare) adds its own. */
const RATE_WINDOW_MS = 10 * 60_000;
const RATE_MAX = 5;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5_000) {
    // Keep memory bounded: drop entries with no recent hits.
    for (const [key, times] of hits) if (times.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(key);
  }
  return recent.length > RATE_MAX;
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return request.headers.get("cf-connecting-ip") ?? forwarded ?? "unknown";
}

/** Browsers send Origin on POST. Reject other sites; allow same host (also for preview deployments). */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return process.env.NODE_ENV !== "production";
  try {
    const o = new URL(origin);
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return o.host === host || o.origin === new URL(siteUrl).origin;
  } catch {
    return false;
  }
}

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

let warnedNoTurnstile = false;

async function verifyTurnstile(token: string | undefined, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (process.env.NODE_ENV === "production" && !warnedNoTurnstile) {
      warnedNoTurnstile = true;
      console.warn("[leads] TURNSTILE_SECRET_KEY is not set: forms rely on the honeypot and rate limit only");
    }
    return true;
  }
  if (!token) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip !== "unknown") body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    const data = (await res.json().catch(() => ({}))) as { success?: boolean };
    return data.success === true;
  } catch (err) {
    console.error("[leads] Turnstile verification failed:", err instanceof Error ? err.message : err);
    return false;
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return json({ error: "unsupported_media_type" }, 415);

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return json({ error: "payload_too_large" }, 413);

  const ip = clientIp(request);
  if (rateLimited(ip)) return json({ error: "rate_limited" }, 429);

  const raw = await request.text().catch(() => "");
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json({ error: "payload_too_large" }, 413);

  let body: unknown = null;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "invalid" }, 400);
  }
  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: "invalid", issues: parsed.error.issues.map((i) => i.path.join(".")) }, 400);
  }
  const { hp, turnstileToken, ...lead } = parsed.data;

  // Honeypot filled: pretend success so bots learn nothing.
  if (hp) return json({ ok: true });

  if (!(await verifyTurnstile(turnstileToken, ip))) return json({ error: "bot_check_failed" }, 403);

  const record = {
    brand: BRAND,
    ...lead,
    consentRecord: {
      given: true,
      at: new Date().toISOString(),
      text: lead.locale === "nl" ? "privacyverklaring-v0" : "privacy-policy-v0", // TODO: versioned consent text id from legal (S2)
    },
    userAgent: (request.headers.get("user-agent") ?? "").slice(0, 300),
  };

  const apiUrl = process.env.PLATFORM_API_URL;
  if (apiUrl) {
    try {
      const res = await fetch(`${apiUrl.replace(/\/$/, "")}/api/v1/brands/${BRAND}/leads`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${process.env.PLATFORM_API_TOKEN ?? ""}`,
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify(record),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
      if (!res.ok) {
        console.error(`[leads] platform-api responded ${res.status} for intent=${lead.intent}`);
        return json({ error: "upstream" }, 502);
      }
      return json({ ok: true });
    } catch (err) {
      console.error(`[leads] platform-api unreachable for intent=${lead.intent}:`, err instanceof Error ? err.message : err);
      return json({ error: "upstream" }, 502);
    }
  }

  if (process.env.NODE_ENV === "production") {
    // Never drop a lead silently in production.
    console.error("[leads] PLATFORM_API_URL is not configured");
    return json({ error: "not_configured" }, 503);
  }

  // Development only: log without personal data beyond what is needed to see the form works.
  console.info("[leads] development, not forwarded:", JSON.stringify({ ...record, email: "<redacted>", phone: "<redacted>" }));
  return json({ ok: true, dev: true });
}
