import type { NextConfig } from "next";

/*
 * Sent with every response. The content policy allows inline script and style
 * because the pages are prerendered, and a per-request nonce would make every
 * one of them dynamic; everything else has to come from this site.
 *
 * It is left off in development, where the dev server needs more, and on
 * Vercel previews, whose toolbar loads from elsewhere.
 */
const CONTENT_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const strict = process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview";

const HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // This host only: says nothing about Karta's other subdomains.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  ...(strict ? [{ key: "Content-Security-Policy", value: CONTENT_POLICY }] : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The module glides from the homepage to its own page: see components/motion/Carried.tsx.
  experimental: { viewTransition: true },
  images: {
    formats: ["image/avif", "image/webp"],
    // Every quality used on the site has to be listed here.
    qualities: [60, 75, 82],
    deviceSizes: [640, 750, 828, 1080, 1200, 1440, 1920, 2560],
  },
  headers: async () => [
    { source: "/:path*", headers: HEADERS },
    // Films are fetched straight from `public`, which is otherwise checked again on every visit.
    { source: "/media/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
  ],
  redirects: async () => [
    // Earlier site structures, folded into the homepage or the product pages.
    { source: "/evidence", destination: "/", permanent: false },
    { source: "/flights", destination: "/", permanent: false },
    { source: "/products", destination: "/skyanchor", permanent: false },
    { source: "/stack", destination: "/#stack", permanent: false },
    { source: "/mission", destination: "/#company", permanent: false },
    { source: "/vehicles", destination: "/", permanent: false },
    { source: "/vehicles/:slug", destination: "/", permanent: false },
    // Addresses people guess.
    { source: "/contact", destination: "/engage", permanent: false },
    { source: "/about", destination: "/#company", permanent: false },
  ],
};

export default nextConfig;
