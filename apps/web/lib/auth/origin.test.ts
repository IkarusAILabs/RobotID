import { describe, expect, it } from "vitest";
import { resolveOrigin } from "./origin";

describe("resolveOrigin", () => {
  it("prefers the configured site URL", () => {
    expect(resolveOrigin({ siteUrl: "https://staging.example.org/x", host: "evil.example" })).toBe(
      "https://staging.example.org",
    );
  });

  it("falls back to the Host header, http only for loopback", () => {
    expect(resolveOrigin({ host: "127.0.0.1:3000" })).toBe("http://127.0.0.1:3000");
    expect(resolveOrigin({ host: "example.org" })).toBe("https://example.org");
    expect(resolveOrigin({ host: "example.org", forwardedProto: "http" })).toBe("http://example.org");
  });

  it("rejects malformed hosts", () => {
    expect(resolveOrigin({ host: "evil.example/path" })).toBeNull();
    expect(resolveOrigin({})).toBeNull();
  });
});
