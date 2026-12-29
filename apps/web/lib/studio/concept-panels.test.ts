import { describe, expect, it } from "vitest";
import { checkPanel } from "./concept-panels";

const good = {
  topic: "Why small bells are quiet",
  body: "A small bell moves little air, so it is quiet.",
  would_need: "A small bell would have to move more air.",
  elements: ["1"],
};

describe("checkPanel (STU-09)", () => {
  it("accepts up to 200 words, and says how many there are", () => {
    expect(checkPanel(good)).toEqual({});
    expect(checkPanel({ ...good, body: "word ".repeat(200).trim() })).toEqual({});
    expect(checkPanel({ ...good, body: "word ".repeat(201).trim() }).body).toContain("This has 201 words.");
  });

  it("asks for every part, and at least one element", () => {
    const errors = checkPanel({ topic: "", body: "", would_need: "", elements: [] });
    expect(Object.keys(errors).sort()).toEqual(["body", "elements", "topic", "would_need"]);
  });
});
