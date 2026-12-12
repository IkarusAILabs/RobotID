/**
 * Helpers for TOTP enrolment (AUTH-07). Server-side only in practice (uses Buffer).
 */

const SVG_PREFIXES = [
  "data:image/svg+xml;utf-8,",
  "data:image/svg+xml;charset=utf-8,",
  "data:image/svg+xml,",
];

/**
 * Supabase returns the enrolment QR code as an SVG, either raw or prefixed with
 * `data:image/svg+xml;utf-8,` (auth-js adds the prefix). Raw SVG text inside a data URI is
 * fragile (`#` and `%` break it), so re-encode as base64. Returns null for anything that is
 * not an SVG, so the page falls back to the secret text alone.
 */
export function qrCodeToDataUri(qr: unknown): string | null {
  if (typeof qr !== "string" || qr.length === 0) return null;
  if (qr.startsWith("data:image/svg+xml;base64,")) return qr;
  let svg = qr;
  for (const prefix of SVG_PREFIXES) {
    if (qr.startsWith(prefix)) {
      svg = qr.slice(prefix.length);
      break;
    }
  }
  if (!svg.trimStart().startsWith("<")) {
    try {
      svg = decodeURIComponent(svg);
    } catch {
      return null;
    }
  }
  if (!/<svg[\s>]/i.test(svg)) return null;
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

/** "JBSWY3DPEHPK3PXP" → "JBSW Y3DP EHPK 3PXP", easier to read and type. */
export function formatTotpSecret(secret: string): string {
  return secret.replace(/\s+/g, "").replace(/(.{4})(?=.)/g, "$1 ");
}

export interface FactorSummary {
  id: string;
  status: string;
  factorType: string;
}

/** Normalises `auth.mfa.listFactors()` data (shape varies slightly across auth-js versions). */
export function summariseFactors(data: unknown): FactorSummary[] {
  if (!data || typeof data !== "object") return [];
  const record = data as Record<string, unknown>;
  const list = Array.isArray(record.all) ? record.all : Array.isArray(record.totp) ? record.totp : [];
  const out: FactorSummary[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const f = raw as Record<string, unknown>;
    if (typeof f.id !== "string") continue;
    out.push({
      id: f.id,
      status: typeof f.status === "string" ? f.status : "unknown",
      factorType: typeof f.factor_type === "string" ? f.factor_type : "unknown",
    });
  }
  return out;
}

export function verifiedTotpFactor(factors: readonly FactorSummary[]): FactorSummary | null {
  return factors.find((f) => f.factorType === "totp" && f.status === "verified") ?? null;
}
