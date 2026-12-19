import { afterEach, describe, expect, it, vi } from "vitest";
import { buildReport, cachedHealth, HEALTH_CACHE_MS, probeDatabase } from "./health";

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

  it("is degraded only when the database is unreachable", () => {
    const now = new Date(0);
    expect(buildReport("ok", "abc", now).status).toBe("ok");
    expect(buildReport("not_configured", "abc", now).status).toBe("ok");
    expect(buildReport("unreachable", "abc", now)).toEqual({
      status: "degraded",
      database: "unreachable",
      commit: "abc",
      checkedAt: now.toISOString(),
    });
  });

  it("probes at most once per cache window", async () => {
    let t = 0;
    const probe = vi.fn(async () => buildReport("ok", "c", new Date(t)));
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
