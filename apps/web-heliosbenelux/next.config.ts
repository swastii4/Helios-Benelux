import type { NextConfig } from "next";

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  // CSP is enforced at the edge with nonces once analytics and Turnstile domains are final (PRD NFR-6).
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Optional separate output folder, so a verification build never clobbers a running dev server's .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Trailing slashes, letter case and legacy URLs are all normalised in src/middleware.ts,
  // so every old URL gets exactly one 301 (no chains).
  skipTrailingSlashRedirect: true,
  transpilePackages: ["@helios/brand-tokens"],
  // Stock photography (src/content/media.ts), resized and converted by next/image.
  images: {
    formats: ["image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com", pathname: "/photo-**" }],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    // Old Yoast sitemaps contain a dot, so middleware skips them; handle them here.
    const oldSitemaps = [
      "/sitemap_index.xml",
      "/page-sitemap.xml",
      "/casestudy-sitemap.xml",
      "/casestudycategory-sitemap.xml",
      "/casestudy-technologies-sitemap.xml",
      "/wp-sitemap.xml",
    ];
    return oldSitemaps.map((source) => ({ source, destination: "/sitemap.xml", statusCode: 301 as const }));
  },
};

export default nextConfig;
