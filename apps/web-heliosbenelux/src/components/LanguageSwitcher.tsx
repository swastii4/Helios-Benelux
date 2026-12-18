"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { switchLocalePath, type Locale } from "@/lib/i18n";

/** Keeps the reader on the equivalent page in the other language (PRD FR-G2). */
export function LanguageSwitcher({ locale, label, ariaLabel, code }: { locale: Locale; label: string; ariaLabel: string; code: string }) {
  const pathname = usePathname() ?? "/";
  const target: Locale = locale === "nl" ? "en" : "nl";
  return (
    <Link
      className="lang-switch"
      href={switchLocalePath(pathname, target)}
      hrefLang={target}
      lang={target}
      aria-label={ariaLabel}
      prefetch={false}
    >
      <span className="lang-switch__code" aria-hidden="true">
        {code}
      </span>
      <span className="lang-switch__label">{label}</span>
    </Link>
  );
}
