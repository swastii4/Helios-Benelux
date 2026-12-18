"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { localePath, type Locale } from "@/lib/i18n";
import type { LeadInput } from "@/lib/leads";

/** Posts a lead to /api/leads and sends the visitor to the thank-you page on success. */
export function useLeadSubmit(locale: Locale, errorMessage: string) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<string>();
  const [turnstileToken, setTurnstileToken] = useState("");
  // Turnstile tokens are single-use: after a failed attempt, a new key remounts the widget for a fresh token.
  const [turnstileKey, setTurnstileKey] = useState(0);

  const submit = useCallback(
    async (lead: Omit<LeadInput, "locale" | "pagePath" | "turnstileToken">) => {
      setSending(true);
      setStatus(undefined);
      try {
        const res = await fetch("/api/leads", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...lead, locale, pagePath: window.location.pathname, turnstileToken: turnstileToken || undefined }),
        });
        if (!res.ok) throw new Error(`Lead API ${res.status}`);
        const w = window as unknown as { dataLayer?: unknown[] };
        w.dataLayer?.push({ event: "lead_submit", intent: lead.intent });
        router.push(localePath(locale, "thanks"));
      } catch {
        setStatus(errorMessage);
        setTurnstileToken("");
        setTurnstileKey((k) => k + 1);
        setSending(false);
      }
    },
    [locale, errorMessage, router, turnstileToken],
  );

  return { submit, sending, status, setStatus, setTurnstileToken, turnstileKey };
}

export const formString = (data: FormData, key: string) => String(data.get(key) ?? "").trim();
