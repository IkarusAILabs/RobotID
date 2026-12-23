import { describe, expect, it } from "vitest";
import { autonomyText } from "./autonomy";
import { parseAutonomy } from "./autonomy-parse";

const row = {
  id: "a1",
  mode: "task_level_autonomy",
  deployment_context: "commercial",
  context_label: "warehouse inspection",
  odd_qualifier: "mapped indoor routes",
  supervision_structure: "human_on_loop",
  teleoperation_disclosed: true,
  is_demonstration_only: false,
  rationale: "The manual describes set routes started by an operator.",
  claim_ids: ["c1"],
};

describe("autonomy assessments", () => {
  it("keeps context, limits, supervision and teleoperation with the mode", () => {
    const [a] = parseAutonomy([row]);
    expect(a).toBeDefined();
    expect(autonomyText(a!)).toBe(
      "Commercial use: warehouse inspection: Task-level autonomy; within mapped indoor routes; A person watches and can step in; Teleoperation reported",
    );
  });

  it("drops an assessment it does not recognise instead of guessing", () => {
    expect(parseAutonomy([{ ...row, mode: "fully_autonomous" }, row])).toHaveLength(1);
    expect(parseAutonomy(undefined)).toEqual([]);
  });
});
