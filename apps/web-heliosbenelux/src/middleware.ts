import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, internalPath, parsePublicPath } from "@/lib/i18n";
import { goneHtml, isGone, legacyRedirects } from "@/lib/redirects";

/**
 * Order matters (PRD 6.3, FR-G10):
 * 1. Normalise (lowercase, strip trailing slash) so every legacy variant hits one rule.
 * 2. 410 for retired URLs.
 * 3. One 301 for legacy URLs (never chained).
 * 4. 301 for /nl/* (Dutch lives at the root) and for non-normalised paths.
 * 5. Rewrite public localised paths to internal /[locale]/[routeKey] routes.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  let normalised = pathname.toLowerCase();
  if (normalised.length > 1) normalised = normalised.replace(/\/+$/, "") || "/";

  if (isGone(normalised)) {
    return new NextResponse(goneHtml, {
      status: 410,
      headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" },
    });
  }

  const legacyTarget = legacyRedirects[normalised];
  if (legacyTarget) {
    return NextResponse.redirect(new URL(legacyTarget, request.url), 301);
  }

  if (normalised === `/${defaultLocale}` || normalised.startsWith(`/${defaultLocale}/`)) {
    const target = normalised.slice(defaultLocale.length + 1) || "/";
    return NextResponse.redirect(new URL(`${target}${search}`, request.url), 301);
  }

  if (normalised !== pathname) {
    return NextResponse.redirect(new URL(`${normalised}${search}`, request.url), 301);
  }

  const url = request.nextUrl.clone();
  url.pathname = internalPath(parsePublicPath(normalised));
  return NextResponse.rewrite(url);
}

export const config = {
  // Skip Next internals, API routes and files with an extension (sitemap.xml, robots.txt, icons).
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
