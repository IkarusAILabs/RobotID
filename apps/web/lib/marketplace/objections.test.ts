import { describe, expect, it } from "vitest";
import { parseObjection, parseObjectionAnswer, parseObjectionText, parseOpenObjections } from "./objections";

describe("objections", () => {
  it("needs an explanation", () => {
    expect(parseObjectionText("  It is in the\r\ndata sheet. ")).toEqual({ ok: true, details: "It is in the\ndata sheet." });
    for (const bad of [null, "too short", "x".repeat(2001)]) expect(parseObjectionText(bad).ok).toBe(false);
  });

  it("needs a decision and an answer", () => {
    expect(parseObjectionAnswer("yes", "You are right.")).toEqual({ ok: true, upheld: true, answer: "You are right." });
    const bad = parseObjectionAnswer("true", "no");
    expect(bad.ok ? null : Object.keys(bad.fieldErrors)).toEqual(["upheld", "answer"]);
  });

  it("reads one objection, and not a state it does not know", () => {
    expect(parseObjection({ at: "x", details: "Why", status: "open", answer: null, answered_at: null })).toEqual({
      at: "x",
      details: "Why",
      status: "open",
      answer: "",
      answeredAt: "",
    });
    for (const odd of [null, [], {}, { status: "toString" }]) expect(parseObjection(odd)).toBeNull();
  });

  it("lets nobody answer unless the database says so", () => {
    expect(parseOpenObjections({})).toBeNull();
    const list = parseOpenObjections([
      { id: "a", kind: "listing", version: 2, version_id: "v", reasons: ["unclear", 1], can_answer: true },
      { id: "b", kind: "suspension", reasons: null, can_answer: "true" },
      { id: "c", kind: "odd" },
      {},
    ]);
    expect(list?.map((o) => [o.id, o.canAnswer, o.reasons, o.versionId])).toEqual([
      ["a", true, ["unclear"], "v"],
      ["b", false, [], ""],
    ]);
  });
});
