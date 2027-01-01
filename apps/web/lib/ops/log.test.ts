import { afterEach, describe, expect, it, vi } from "vitest";
import { formatLogLine, safePath, scrubFields, scrubText, summariseError } from "./log";
import { loggingFetch } from "./supabase-fetch";

describe("scrubbing", () => {
  it("redacts personal and secret values inside text", () => {
    const t = scrubText(
      "user a.b+c@example.org from 203.0.113.9 sent Bearer abc.def token eyJhbGciOi.eyJzdWIi.sig9 for 3f2b8c1e-1a2b-4c3d-8e9f-0123456789ab and AbCdEfGhIjKlMnOpQrStUvWxYz0123456789",
    );
    expect(t).not.toMatch(/example\.org|203\.0\.113|eyJ|3f2b8c1e|AbCdEf/);
    expect(t).toContain("[email]");
    expect(t).toContain("[ip]");
    expect(t).toContain("Bearer [token]");
    expect(t).toContain("[id]");
  });
  it("drops fields whose names suggest personal data, and caps long text", () => {
    const f = scrubFields({
      email: "x@y.z",
      userAgent: "UA",
      code: "123456",
      path: "/a",
      status: 500,
      note: "x".repeat(400),
    });
    expect(Object.keys(f).sort()).toEqual(["note", "path", "status"]);
    expect(String(f.note).length).toBeLessThanOrEqual(301);
  });
  it("reduces errors to name, code and a scrubbed message", () => {
    const e = Object.assign(new Error("duplicate key for jo@example.com"), {
      code: "23505",
      details: "Key (email)=(jo@example.com)",
    });
    expect(summariseError(e)).toEqual({
      name: "Error",
      code: "23505",
      message: "duplicate key for [email]",
    });
  });
  it("writes one JSON line and strips query strings from paths", () => {
    const line = formatLogLine(
      "warn",
      "x",
      { path: safePath("https://p.supabase.co/rest/v1/my_settings?email=eq.jo@example.com") },
      new Date(0),
    );
    expect(JSON.parse(line)).toEqual({
      ts: "1970-01-01T00:00:00.000Z",
      level: "warn",
      event: "x",
      path: "/rest/v1/my_settings",
    });
  });
});

describe("loggingFetch", () => {
  afterEach(() => vi.restoreAllMocks());

  it("logs a failed call with status, API code and request ID, without the body", async () => {
    const out = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const base = (async () =>
      new Response(JSON.stringify({ code: "PGRST301", message: "secret jo@example.com" }), {
        status: 503,
      })) as typeof fetch;
    const res = await loggingFetch("req-12345678", base)(
      "https://p.supabase.co/rest/v1/rpc/set_my_preferences?x=1",
      { method: "POST" },
    );
    expect(res.status).toBe(503);
    const entry = JSON.parse(String(out.mock.calls[0]?.[0]));
    expect(entry).toMatchObject({
      level: "error",
      event: "supabase_request_failed",
      requestId: "req-12345678",
      method: "POST",
      path: "/rest/v1/rpc/set_my_preferences",
      status: 503,
      apiCode: "PGRST301",
    });
    expect(JSON.stringify(entry)).not.toContain("example.com");
  });

  it("logs 4xx as a warning and says nothing on success", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const ok = (async () => new Response("{}", { status: 200 })) as typeof fetch;
    await loggingFetch(null, ok)("https://p.supabase.co/rest/v1/x");
    expect(log).not.toHaveBeenCalled();
    const bad = (async () =>
      new Response(JSON.stringify({ error_code: "otp_expired" }), { status: 403 })) as typeof fetch;
    await loggingFetch(null, bad)("https://p.supabase.co/auth/v1/verify");
    expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toMatchObject({
      level: "warn",
      status: 403,
      apiCode: "otp_expired",
      path: "/auth/v1/verify",
    });
  });

  it("does not log an answer that the caller expects, but still a server error with that code", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const answer = (status: number) => (async () => new Response(JSON.stringify({ code: "42501" }), { status })) as typeof fetch;
    const res = await loggingFetch(null, answer(401), ["42501"])("https://p.supabase.co/rest/v1/rpc/x");
    expect(res.status).toBe(401);
    expect([warn, log, error].flatMap((s) => s.mock.calls)).toHaveLength(0);
    await loggingFetch(null, answer(500), ["42501"])("https://p.supabase.co/rest/v1/rpc/x");
    expect([warn, log, error].flatMap((s) => s.mock.calls)).toHaveLength(1);
  });

  it("logs and rethrows network failures", async () => {
    const out = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const down = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    await expect(loggingFetch("r", down)("https://p.supabase.co/rest/v1/x")).rejects.toThrow(
      "fetch failed",
    );
    expect(JSON.parse(String(out.mock.calls[0]?.[0]))).toMatchObject({
      event: "supabase_request_error",
      error: { name: "TypeError", message: "fetch failed" },
    });
  });
});
