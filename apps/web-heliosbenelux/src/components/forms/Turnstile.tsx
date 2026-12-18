"use client";

import { useEffect, useRef } from "react";

type TurnstileApi = {
  render: (el: HTMLElement, opts: { sitekey: string; callback: (token: string) => void; language?: string; "expired-callback"?: () => void; "error-callback"?: () => void }) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_ID = "cf-turnstile";
const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/** Cloudflare Turnstile (PRD FR-G13). Renders nothing when no site key is configured (local development). */
export function Turnstile({ onToken, language }: { onToken: (token: string) => void; language: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!siteKey || !ref.current) return;
    let widgetId: string | undefined;
    const el = ref.current;
    const render = () => {
      if (window.turnstile && el && !widgetId) {
        widgetId = window.turnstile.render(el, { sitekey: siteKey, callback: onToken, language, "expired-callback": () => onToken(""), "error-callback": () => onToken("") });
      }
    };
    if (window.turnstile) render();
    else {
      let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement("script");
        script.id = SCRIPT_ID;
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", render);
    }
    return () => {
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [onToken, language]);

  if (!siteKey) return null;
  return <div ref={ref} className="turnstile" />;
}
