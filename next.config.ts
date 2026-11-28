import type { NextConfig } from "next";

// cacheComponents is intentionally left off: AustriaStart is a per-user,
// database-driven app, so pages render dynamically per request.
const isProd = process.env.NODE_ENV === "production";

// Conservative CSP without nonces: Next.js injects inline bootstrap scripts, so script-src keeps
// 'unsafe-inline' (a nonce-based CSP via proxy.ts is the stricter follow-up). It still blocks
// third-party scripts, plugins, framing, foreign form targets and <base> hijacking.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${isProd ? "" : " ws: wss:"}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // HSTS only in production builds (browsers ignore it over plain http, e.g. localhost).
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
];

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "prisma"],
  // Dev only: let phones on the local network load dev scripts (otherwise the page never
  // hydrates there: links and forms work, but client widgets like the assistant do nothing).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.16.*.*", "*.local"],
  experimental: {
    // Transcript uploads are capped at 5 MB in the server action; leave room for multipart overhead.
    serverActions: { bodySizeLimit: "5.1mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
