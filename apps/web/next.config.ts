import path from "node:path";
import type { NextConfig } from "next";

/**
 * Security headers (architecture_overview.md §9.1–§9.2).
 *
 * CSP without nonces: public pages are statically rendered, so a per-request nonce is not
 * available. Next's experimental SRI (hash-based) keeps them static, and script-src is
 * 'self' only in production (SEC-06). style-src still allows 'unsafe-inline' for React style
 * attributes. connect-src adds the Supabase origin only when it is configured.
 */
const isDev = process.env.NODE_ENV === "development";

function supabaseOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function contentSecurityPolicy(): string {
  const supabase = supabaseOrigin();
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", ...(isDev ? ["'unsafe-inline'", "'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...(supabase ? [supabase] : [])],
    "font-src": ["'self'"],
    "connect-src": ["'self'", ...(supabase ? [supabase] : []), ...(isDev ? ["ws:"] : [])],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy() },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

// Monorepo root (apps/web -> repo root). `next build` / `next start` run with cwd = apps/web.
const workspaceRoot = path.resolve(process.cwd(), "../..");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: { sri: { algorithm: "sha256" } },
  poweredByHeader: false,
  transpilePackages: ["@platform/ui", "@platform/viewer3d", "@platform/content-schema"],
  outputFileTracingRoot: workspaceRoot,
  turbopack: {
    root: workspaceRoot,
  },
  async headers() {
    return [
      // Auth routes are dynamic (they read cookies), so Next already sends no-store for them.
      { source: "/:path*", headers: securityHeaders },
    ];
  },
};

export default nextConfig;
