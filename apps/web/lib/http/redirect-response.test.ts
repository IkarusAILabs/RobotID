import { describe, expect, it } from "vitest";
import { redirectToPath } from "./redirect-response";

describe("redirectToPath", () => {
  it("sends a relative Location so a proxy's internal address never leaks", () => {
    const res = redirectToPath("/profile");
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/profile");
  });

  it("keeps the query string", () => {
    expect(redirectToPath("/auth/sign-in?next=%2Fstudio").headers.get("location")).toBe(
      "/auth/sign-in?next=%2Fstudio",
    );
  });

  it.each(["https://evil.example/", "//evil.example/", "/\\evil.example", "profile"])(
    "refuses %s",
    (path) => {
      expect(() => redirectToPath(path)).toThrow();
    },
  );
});
