/**
 * OBS-01 structured server logs: one JSON object per line on stdout (stderr for errors), which
 * the host keeps with the process output. Nothing is sent to a third party.
 *
 * Personal data is scrubbed before anything is written:
 * - fields whose name suggests personal or secret data are dropped;
 * - inside text, email addresses, JWTs, bearer tokens, IP addresses, UUIDs and long token-like
 *   strings are replaced, and text is cut to 300 characters;
 * - errors are reduced to name, code and a scrubbed message (never details, hints or bodies).
 */
export type LogLevel = "info" | "warn" | "error";
export type LogValue = string | number | boolean | null | undefined;
export type LogFields = Record<string, LogValue | ErrorSummary>;

export interface ErrorSummary {
  name?: string;
  code?: string;
  message?: string;
}

const SECRET_KEY =
  /e-?mail|password|passcode|token|secret|cookie|authori[sz]ation|phone|jwt|api[-_]?key|^ip$|ip_?address|user[-_]?agent|^otp$|^code$|totp|^name$|full_?name|display_?name|address|birth/i;

const TEXT_RULES: [RegExp, string][] = [
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]"],
  [/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[jwt]"],
  [/\bBearer\s+\S+/gi, "Bearer [token]"],
  [/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[id]"],
  [/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[ip]"],
  [/\b(?:[0-9a-f]{1,4}:){4,7}[0-9a-f]{1,4}\b/gi, "[ip]"],
  [/\b[A-Za-z0-9+/_-]{32,}={0,2}/g, "[token]"],
];

export function scrubText(text: string): string {
  let out = text;
  for (const [pattern, replacement] of TEXT_RULES) out = out.replace(pattern, replacement);
  return out.length > 300 ? `${out.slice(0, 300)}…` : out;
}

export function summariseError(error: unknown): ErrorSummary {
  if (error === null || typeof error !== "object") return { message: scrubText(String(error)) };
  const e = error as { name?: unknown; code?: unknown; message?: unknown };
  const out: ErrorSummary = {};
  if (typeof e.name === "string") out.name = e.name;
  if (typeof e.code === "string" || typeof e.code === "number") out.code = String(e.code);
  if (typeof e.message === "string") out.message = scrubText(e.message);
  return out;
}

export function scrubFields(fields: LogFields): Record<string, LogValue | ErrorSummary> {
  const out: Record<string, LogValue | ErrorSummary> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || SECRET_KEY.test(key)) continue;
    if (typeof value === "string") out[key] = scrubText(value);
    else if (value !== null && typeof value === "object") out[key] = summariseError(value);
    else out[key] = value;
  }
  return out;
}

export function formatLogLine(
  level: LogLevel,
  event: string,
  fields: LogFields = {},
  now = new Date(),
): string {
  return JSON.stringify({ ts: now.toISOString(), level, event, ...scrubFields(fields) });
}

export function logEvent(level: LogLevel, event: string, fields: LogFields = {}): void {
  const line = formatLogLine(level, event, fields);
  if (level === "error") console.error(line);
  else console.log(line);
}

/** API path without query string, with ids replaced (".../users/[id]"). */
export function safePath(url: string): string {
  try {
    return scrubText(new URL(url, "http://local").pathname);
  } catch {
    return "[unparseable]";
  }
}
