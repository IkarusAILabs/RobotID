import { CLASSIFICATION_TIER_VALUES, type ClassificationTier } from "@platform/content-schema";
import { describe, expect, it } from "vitest";
import {
  ScoringInputError,
  applyCap,
  r6Cap,
  r7Cap,
  scoreCriterion,
  scoreRubric,
  type BalanceItem,
  type CriterionScoringKey,
} from "../src/index.ts";
import { RUNS, mulberry32, pick, randInt } from "./prng.ts";

const KEY: CriterionScoringKey = {
  criterion: "R2",
  stageId: "s3",
  candidateItemIds: ["a", "b", "c", "d", "e", "f"],
  acceptableItemIds: ["a", "b", "c", "d"],
  levelRules: [
    { level: 2, minAcceptableSelected: 1 },
    { level: 3, minAcceptableSelected: 2, maxUnacceptableSelected: 1 },
    { level: 4, minAcceptableSelected: 3, maxUnacceptableSelected: 0, requiredItemIds: ["a"] },
  ],
};

function item(partial: Partial<BalanceItem> & Pick<BalanceItem, "itemId">): BalanceItem {
  return { polarity: null, tier: null, treatedAsCertain: false, isProportionalityReason: false, ...partial };
}

const BALANCED: readonly BalanceItem[] = [
  item({ itemId: "b1", polarity: "benefit", tier: "research_demonstrated" }),
  item({ itemId: "r1", polarity: "risk", tier: "hypothetical_extrapolation" }),
];

describe("scoreCriterion (acceptable sets)", () => {
  const cases: ReadonlyArray<readonly [readonly string[], number]> = [
    [[], 1],
    [["e"], 1],
    [["a"], 2],
    [["a", "b"], 3],
    [["a", "b", "e"], 3],
    [["a", "b", "e", "f"], 2],
    [["b", "c", "d"], 3],
    [["a", "b", "c"], 4],
    [["a", "b", "c", "e"], 3],
    [["a", "b", "c", "zzz"], 4],
  ];
  for (const [selected, expected] of cases) {
    it(`selection [${selected.join(",")}] scores level ${expected}`, () => {
      expect(scoreCriterion(KEY, selected).level).toBe(expected);
    });
  }

  it("levels are consecutive: a missing level-3 rule makes level 4 unreachable", () => {
    const key: CriterionScoringKey = { ...KEY, levelRules: KEY.levelRules.filter((r) => r.level !== 3) };
    expect(scoreCriterion(key, ["a", "b", "c"]).level).toBe(2);
  });

  it("rejects malformed keys", () => {
    expect(() => scoreCriterion({ ...KEY, acceptableItemIds: ["x"] }, [])).toThrow(ScoringInputError);
    expect(() =>
      scoreCriterion({ ...KEY, levelRules: [{ level: 2, minAcceptableSelected: 3 }, { level: 3, minAcceptableSelected: 1 }] }, []),
    ).toThrow(ScoringInputError);
    expect(() =>
      scoreCriterion({ ...KEY, levelRules: [{ level: 2, minAcceptableSelected: 1 }, { level: 2, minAcceptableSelected: 1 }] }, []),
    ).toThrow(ScoringInputError);
    expect(() => scoreCriterion({ ...KEY, levelRules: [{ level: 2, minAcceptableSelected: -1 }] }, [])).toThrow(
      ScoringInputError,
    );
  });
});

describe("R7 balance cap", () => {
  it("caps one-sided selections", () => {
    expect(r7Cap([])).toBe("r7_one_sided");
    expect(r7Cap([item({ itemId: "r", polarity: "risk" })])).toBe("r7_one_sided");
    expect(r7Cap([item({ itemId: "b", polarity: "benefit" })])).toBe("r7_one_sided");
    expect(r7Cap(BALANCED)).toBe("none");
  });

  it("caps HE or FIC elements treated as certain, but not RTF/RDC/ED", () => {
    for (const tier of CLASSIFICATION_TIER_VALUES) {
      const items = [...BALANCED, item({ itemId: "x", tier, treatedAsCertain: true })];
      const expected = tier === "hypothetical_extrapolation" || tier === "fictional" ? "r7_speculative_as_certain" : "none";
      expect(r7Cap(items)).toBe(expected);
    }
  });
});

describe("R6 balance cap", () => {
  it("caps fear-only and benefit-only justifications without a proportionality reason", () => {
    expect(r6Cap([item({ itemId: "r", polarity: "risk" })])).toBe("r6_fear_only");
    expect(r6Cap([item({ itemId: "b", polarity: "benefit" })])).toBe("r6_benefit_only");
    expect(r6Cap([item({ itemId: "r", polarity: "risk" }), item({ itemId: "p", isProportionalityReason: true })])).toBe("none");
    expect(r6Cap(BALANCED)).toBe("none");
    expect(r6Cap([])).toBe("none");
  });
});

describe("applyCap", () => {
  it("holds capped criteria at Developing", () => {
    expect(applyCap(4, "r7_one_sided")).toBe(2);
    expect(applyCap(1, "r6_fear_only")).toBe(1);
    expect(applyCap(4, "none")).toBe(4);
  });
});

describe("scoreRubric", () => {
  const r7Key: CriterionScoringKey = { ...KEY, criterion: "R7", stageId: "s6" };
  const r6Key: CriterionScoringKey = { ...KEY, criterion: "R6", stageId: "s6" };

  it("applies caps and records both capped and uncapped levels", () => {
    const scores = scoreRubric({
      template: "dn_seven_stage",
      keys: [r7Key, r6Key, KEY],
      selectedItemIds: ["a", "b", "c"],
      r7BalanceItems: [item({ itemId: "r", polarity: "risk" })],
      r6BalanceItems: [item({ itemId: "r", polarity: "risk" })],
    });
    expect(scores.map((s) => [s.criterion, s.level, s.uncappedLevel, s.cap])).toEqual([
      ["R2", 4, 4, "none"],
      ["R6", 2, 4, "r6_fear_only"],
      ["R7", 2, 4, "r7_one_sided"],
    ]);
  });

  it("judges the route: a balanced route reaches Advanced on R7", () => {
    const [score] = scoreRubric({
      template: "dn_seven_stage",
      keys: [r7Key],
      selectedItemIds: ["a", "b", "c"],
      r7BalanceItems: BALANCED,
    });
    expect(score?.level).toBe(4);
    expect(score?.cap).toBe("none");
  });

  it("rejects R7 outside the dn_seven_stage template", () => {
    expect(() =>
      scoreRubric({ template: "standard", keys: [r7Key], selectedItemIds: [], r7BalanceItems: BALANCED }),
    ).toThrow(ScoringInputError);
  });

  it("requires balance items for R7 and rejects duplicate keys", () => {
    expect(() => scoreRubric({ template: "dn_seven_stage", keys: [r7Key], selectedItemIds: [] })).toThrow(ScoringInputError);
    expect(() => scoreRubric({ template: "standard", keys: [KEY, KEY], selectedItemIds: [] })).toThrow(ScoringInputError);
  });

  it("caps imply level ≤ 2 and never raise a level; output is deterministic (property)", () => {
    const rand = mulberry32(4242);
    const ids = ["a", "b", "c", "d", "e", "f"];
    const tiers: readonly (ClassificationTier | null)[] = [null, ...CLASSIFICATION_TIER_VALUES];
    const polarities = [null, "benefit", "risk"] as const;
    for (let run = 0; run < RUNS; run += 1) {
      const selected = ids.filter(() => rand() < 0.5);
      const balance: BalanceItem[] = Array.from({ length: randInt(rand, 0, 4) }, (_, i) =>
        item({
          itemId: `x${i}`,
          polarity: pick(rand, polarities),
          tier: pick(rand, tiers),
          treatedAsCertain: rand() < 0.3,
          isProportionalityReason: rand() < 0.2,
        }),
      );
      const input = {
        template: "dn_seven_stage" as const,
        keys: [KEY, r6Key, r7Key],
        selectedItemIds: selected,
        r7BalanceItems: balance,
        r6BalanceItems: balance,
      };
      const a = scoreRubric(input);
      const b = scoreRubric({ ...input, keys: [r7Key, KEY, r6Key], selectedItemIds: [...selected].reverse() });
      expect(b).toEqual(a);
      for (const s of a) {
        expect(s.level).toBeLessThanOrEqual(s.uncappedLevel);
        if (s.cap !== "none") expect(s.level).toBeLessThanOrEqual(2);
        expect(s.level).toBeGreaterThanOrEqual(1);
      }
    }
  });
});
