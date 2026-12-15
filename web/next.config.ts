import type { NextConfig } from "next";

// <!-- next-upgrade: security; path="." -->
const isDev = process.env.NODE_ENV === "development";

/* Kept in step with SEC in ../src/worker.js, which sets the same values on
   everything this app serves through heyalex.dev and also swaps the
   'unsafe-inline' in script-src for the hashes of each page's inline scripts. */
const securityHeaders = [
  { key: "X-DNS-Prefetch-Control", value: "on" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com${isDev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self' https://api.github.com https://api.open-meteo.com https://cloudflareinsights.com",
      "frame-src https://ashyftw.pages.dev",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  /* This app has its own lockfile. Pinning the root stops a package-lock.json at
     the repo root (from `npm install` there, for wrangler) from making Next treat
     the whole repo as the workspace, in dev and in the OpenNext build. */
  outputFileTracingRoot: __dirname,
  turbopack: { root: __dirname },
  outputFileTracingIncludes: {
    "/**": ["./lib/fonts/**/*"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  experimental: {
    agentUpgrade: "security",
    optimizePackageImports: [
      "lucide-react",
      "react-icons",
      "motion",
      "radix-ui",
      "@base-ui/react",
      "trazo-stickers",
      "scribbles-icons",
    ],
  },
  /* In production the existing heyalex.dev worker answers these paths before
     they reach Next. Locally, point HX_API_ORIGIN at `wrangler dev` (see README). */
  async rewrites() {
    const origin = process.env.HX_API_ORIGIN;
    if (!origin) return [];
    return ["/api/:path*", "/mcp", "/mcp/:path*", "/llms.txt", "/resume", "/photos/:path*"].map(
      (source) => ({ source, destination: `${origin}${source}` }),
    );
  },
  async headers() {
    const staticAssetCache = [
      {
        key: "Cache-Control",
        value: "public, max-age=604800, stale-while-revalidate=2592000",
      },
    ];
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/icons/:path*",
        headers: staticAssetCache,
      },
      {
        source: "/images/:path*",
        headers: staticAssetCache,
      },
      {
        source: "/testimonial/:path*",
        headers: staticAssetCache,
      },
      {
        source: "/sponsors/:path*",
        headers: staticAssetCache,
      },
    ];
  },
};

export default nextConfig;
