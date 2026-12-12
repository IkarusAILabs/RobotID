import type { CaseDefinition, CaseOption, CaseStage, StageResponse } from "../src/index.ts";

export function option(id: string, nextStageId: string | null, partial: Partial<CaseOption> = {}): CaseOption {
  return {
    id,
    text: `Option ${id}`,
    consequenceText: `Consequence of ${id}`,
    tradeOffRevealed: null,
    nextStageId,
    isGatherOrEscalate: false,
    criteria: [],
    ...partial,
  };
}

/** A decision stage with three options all leading to `next`, one of them gather-or-escalate. */
export function decisionStage(id: string, stageNo: number, next: string | null, partial: Partial<CaseStage> = {}): CaseStage {
  return {
    id,
    stageNo,
    stageType: "standard_decision",
    isDecisionPoint: true,
    title: `Stage ${stageNo}`,
    options: [
      option(`${id}-o1`, next),
      option(`${id}-o2`, next),
      option(`${id}-esc`, next, { isGatherOrEscalate: true }),
    ],
    items: [
      { id: `${id}-i1`, kind: "stakeholder", label: "Workers" },
      { id: `${id}-i2`, kind: "risk", label: "Collision" },
    ],
    criteria: ["R1"],
    nextStageId: null,
    ...partial,
  };
}

/** Standard case: s1 → s2 → s3 → end (3 decision points); s2's first option branches to s4 → s3. */
export function standardCase(): CaseDefinition {
  const s2 = decisionStage("s2", 2, "s3");
  return {
    caseId: "cobot-near-miss",
    version: 1,
    template: "standard",
    startStageId: "s1",
    stages: [
      decisionStage("s1", 1, "s2"),
      { ...s2, options: [option("s2-o1", "s4"), ...s2.options.slice(1)] },
      decisionStage("s3", 3, null),
      decisionStage("s4", 4, "s3"),
    ],
  };
}

const DN_TYPES = ["discover", "foundations", "dream", "nightmare", "safeguards", "governance", "assessment"] as const;

export function dnCase(): CaseDefinition {
  const stages: CaseStage[] = DN_TYPES.map((stageType, i): CaseStage => {
    const no = i + 1;
    const id = `d${no}`;
    const next = no === 7 ? null : `d${no + 1}`;
    if (no >= 3 && no <= 6) {
      return decisionStage(id, no, next, { stageType, criteria: no === 6 ? ["R4", "R6", "R7"] : ["R1"] });
    }
    return {
      id,
      stageNo: no,
      stageType,
      isDecisionPoint: false,
      title: `Stage ${no}`,
      options: [],
      items:
        no === 1
          ? [
              { id: "d1-e1", kind: "tier_sort_element", label: "Flapping wings" },
              { id: "d1-e2", kind: "tier_sort_element", label: "Invented agency" },
            ]
          : [{ id: `${id}-i1`, kind: "evidence", label: "Evidence" }],
      criteria: ["R3"],
      nextStageId: next,
    };
  });
  return { caseId: "chrysalis-challenge", version: 3, template: "dn_seven_stage", startStageId: "d1", stages };
}

export function respond(stageId: string, partial: Partial<StageResponse> = {}): StageResponse {
  return {
    stageId,
    optionId: null,
    selectedItemIds: [],
    tierAssignments: null,
    ranking: null,
    confidenceRating: null,
    freeText: null,
    ...partial,
  };
}
