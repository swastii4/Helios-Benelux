import { NextResponse } from "next/server";
import { leadSchema } from "@/lib/leads";

/**
 * Lead intake for heliosbenelux.nl (PRD 7.6).
 * Validates, checks bot protection, then forwards to the group lead service (platform-api),
 * which owns storage (schema leads_heliosbenelux), consent records and CRM delivery.
 */
const BRAND = "heliosbenelux";
const MAX_BODY_BYTES = 20_000;

async function verifyTurnstile(token: string | undefined, ip: string | null): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true; // not configured (local development)
  if (!token) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  const data = (await res.json().catch(() => ({}))) as { success?: boolean };
  return data.success === true;
}

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return NextResponse.json({ error: "payload_too_large" }, { status: 413 });

  const json = await request.json().catch(() => null);
  const parsed = leadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid", issues: parsed.error.issues.map((i) => i.path.join(".")) }, { status: 400 });
  }
  const { hp, turnstileToken, ...lead } = parsed.data;

  // Honeypot filled: pretend success so bots learn nothing.
  if (hp) return NextResponse.json({ ok: true });

  const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for");
  if (!(await verifyTurnstile(turnstileToken, ip))) {
    return NextResponse.json({ error: "bot_check_failed" }, { status: 403 });
  }

  const record = {
    brand: BRAND,
    ...lead,
    consentRecord: {
      given: true,
      at: new Date().toISOString(),
      text: lead.locale === "nl" ? "privacyverklaring-v0" : "privacy-policy-v0", // TODO: versioned consent text id from legal (S2)
    },
    userAgent: request.headers.get("user-agent") ?? "",
  };

  const apiUrl = process.env.PLATFORM_API_URL;
  if (apiUrl) {
    const res = await fetch(`${apiUrl.replace(/\/$/, "")}/api/v1/brands/${BRAND}/leads`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.PLATFORM_API_TOKEN ?? ""}`,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify(record),
    });
    if (!res.ok) {
      console.error(`[leads] platform-api responded ${res.status} for intent=${lead.intent}`);
      return NextResponse.json({ error: "upstream" }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  }

  if (process.env.NODE_ENV === "production") {
    // Never drop a lead silently in production.
    console.error("[leads] PLATFORM_API_URL is not configured");
    return NextResponse.json({ error: "not_configured" }, { status: 503 });
  }

  console.info("[leads] development, not forwarded:", JSON.stringify(record, null, 2));
  return NextResponse.json({ ok: true, dev: true });
}
