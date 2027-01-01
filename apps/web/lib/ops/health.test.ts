import { afterEach, describe, expect, it, vi } from "vitest";
import { buildReport, cachedHealth, HEALTH_CACHE_MS, probeDatabase, probeMaintenance } from "./health";

const env = { url: "https://p.supabase.co", anonKey: "anon" };

describe("health", () => {
  afterEach(() => vi.restoreAllMocks());

  it("reports not_configured, ok and unreachable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await probeDatabase(null)).toBe("not_configured");
    expect(
      await probeDatabase(env, (async () => new Response("[]", { status: 200 })) as typeof fetch),
    ).toBe("ok");
    expect(
      await probeDatabase(env, (async () => new Response("", { status: 500 })) as typeof fetch),
    ).toBe("unreachable");
    const down = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    expect(await probeDatabase(env, down)).toBe("unreachable");
  });

  it("times out a hanging database", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const hang = ((_: unknown, init?: RequestInit) =>
      new Promise((_, reject) =>
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))),
      )) as typeof fetch;
    expect(await probeDatabase(env, hang, 20)).toBe("unreachable");
  });

  it("passes on whether maintenance needs attention, and nothing else", async () => {
    const answer = (body: string, status = 200) => (async () => new Response(body, { status })) as typeof fetch;
    expect(await probeMaintenance(null)).toBe("unknown");
    expect(await probeMaintenance(env, answer('"ok"'))).toBe("ok");
    expect(await probeMaintenance(env, answer('"attention"'))).toBe("attention");
    expect(await probeMaintenance(env, answer('{"message":"details"}', 404))).toBe("unknown");
    expect(await probeMaintenance(env, answer('"3 accounts"'))).toBe("unknown");
    expect(await probeMaintenance(env, answer("not json"))).toBe("unknown");
  });

  it("is degraded only when the database is unreachable", () => {
    const now = new Date(0);
    expect(buildReport("ok", "attention", "abc", now).status).toBe("ok");
    expect(buildReport("not_configured", "unknown", "abc", now).status).toBe("ok");
    expect(buildReport("unreachable", "unknown", "abc", now)).toEqual({
      status: "degraded",
      database: "unreachable",
      maintenance: "unknown",
      commit: "abc",
      checkedAt: now.toISOString(),
    });
  });

  it("probes at most once per cache window", async () => {
    let t = 0;
    const probe = vi.fn(async () => buildReport("ok", "ok", "c", new Date(t)));
    const get = cachedHealth(probe, () => t);
    await Promise.all([get(), get(), get()]);
    t = HEALTH_CACHE_MS - 1;
    await get();
    expect(probe).toHaveBeenCalledTimes(1);
    t = HEALTH_CACHE_MS;
    await get();
    expect(probe).toHaveBeenCalledTimes(2);
  });
});
