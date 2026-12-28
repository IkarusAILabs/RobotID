import { execFileSync } from "node:child_process";
import path from "node:path";
import type { NextConfig } from "next";

/**
 * Security headers (architecture_overview.md §9.1–§9.2).
 *
 * Baseline CSP without nonces: public pages are statically rendered, so a per-request nonce
 * is not available, and Next's App Router emits small inline bootstrap scripts. Until the
 * Stage 2 nonce spike (proxy.ts + dynamic rendering for nonce routes) lands, script-src
 * allows 'unsafe-inline' but no third-party origin. connect-src adds the Supabase origin only
 * when it is configured.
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
    "script-src": ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])],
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

/**
 * The commit this build was made from, published at /version.json so the live-site check
 * (.github/workflows/live-site.yml, ADR-017) can tell when the host is behind `main`.
 * CI sets GITHUB_SHA; a host building from a Git checkout falls back to `git rev-parse`.
 */
function buildCommit(): string {
  const fromEnv = process.env.BUILD_COMMIT ?? process.env.GITHUB_SHA;
  if (fromEnv && /^[0-9a-f]{7,40}$/.test(fromEnv)) return fromEnv;
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "unknown";
  }
}

const nextConfig: NextConfig = {
  env: { BUILD_COMMIT: buildCommit(), BUILD_TIME: new Date().toISOString() },
  reactStrictMode: true,
  poweredByHeader: false,
  // Studio uploads 3D models (at most 8 MB, lib/models/glb.ts) through a server action.
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
  transpilePackages: ["@platform/ui", "@platform/viewer3d", "@platform/content-schema", "@platform/case-engine"],
  outputFileTracingRoot: workspaceRoot,
  turbopack: {
    root: workspaceRoot,
  },
  // "Future Robotics" is the module's other name (DNM-02): one page, one address.
  async redirects() {
    return [{ source: "/future-robotics", destination: "/dreams-nightmares", permanent: true }];
  },
  async headers() {
    return [
      // Auth routes are dynamic (they read cookies), so Next already sends no-store for them.
      { source: "/:path*", headers: securityHeaders },
    ];
  },
};

export default nextConfig;
