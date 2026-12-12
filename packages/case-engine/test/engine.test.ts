import { describe, expect, it } from "vitest";
import {
  CaseDefinitionError,
  CaseSubmissionSchema,
  createInitialState,
  decisionPointRange,
  next,
  pathStageIds,
  replay,
  toSubmission,
  verifySubmission,
  type CaseDefinition,
  type CaseState,
  type EngineAction,
  type EngineErrorCode,
  type StageResponse,
} from "../src/index.ts";
import { dnCase, respond, standardCase } from "./fixtures.ts";

function step(def: CaseDefinition, state: CaseState, action: EngineAction): CaseState {
  const r = next(def, state, action);
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
  return r.state;
}

function errorCode(def: CaseDefinition, state: CaseState, response: StageResponse): EngineErrorCode | null {
  const r = next(def, state, { type: "respond", response });
  return r.ok ? null : r.error.code;
}

/** Seeded PRNG so random walks are reproducible. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("standard case navigation", () => {
  const def = standardCase();

  it("walks to the end and keeps a step log", () => {
    let s = createInitialState(def);
    expect(s).toEqual({ caseId: def.caseId, version: 1, currentStageId: "s1", status: "in_progress", log: [] });
    s = step(def, s, { type: "respond", response: respond("s1", { optionId: "s1-esc", selectedItemIds: ["s1-i2"] }) });
    s = step(def, s, { type: "respond", response: respond("s2", { optionId: "s2-o1", confidenceRating: 4 }) });
    expect(s.currentStageId).toBe("s4");
    s = step(def, s, { type: "respond", response: respond("s4", { optionId: "s4-o2", freeText: "Formative note" }) });
    s = step(def, s, { type: "respond", response: respond("s3", { optionId: "s3-o1" }) });
    expect(s.status).toBe("completed");
    expect(s.currentStageId).toBeNull();
    expect(pathStageIds(s)).toEqual(["s1", "s2", "s4", "s3"]);
    expect(s.log.map((e) => e.seq)).toEqual([1, 2, 3, 4]);
  });

  it("never mutates the input state", () => {
    const s0 = createInitialState(def);
    const snapshot = JSON.stringify(s0);
    step(def, s0, { type: "respond", response: respond("s1", { optionId: "s1-o1" }) });
    expect(JSON.stringify(s0)).toBe(snapshot);
  });

  it("supports pause and resume without timers", () => {
    let s = createInitialState(def);
    s = step(def, s, { type: "pause" });
    expect(s.status).toBe("paused");
    expect(errorCode(def, s, respond("s1", { optionId: "s1-o1" }))).toBe("not_in_progress");
    expect(next(def, s, { type: "pause" }).ok).toBe(false);
    s = step(def, s, { type: "resume" });
    expect(next(def, s, { type: "resume" }).ok).toBe(false);
    expect(errorCode(def, s, respond("s1", { optionId: "s1-o1" }))).toBeNull();
  });

  it("rejects impossible or malformed responses", () => {
    const s = createInitialState(def);
    expect(errorCode(def, s, respond("s2", { optionId: "s2-o1" }))).toBe("wrong_stage");
    expect(errorCode(def, s, respond("s1"))).toBe("option_required");
    expect(errorCode(def, s, respond("s1", { optionId: "s2-o1" }))).toBe("unknown_option");
    expect(errorCode(def, s, respond("s1", { optionId: "s1-o1", selectedItemIds: ["s2-i1"] }))).toBe("unknown_item");
    expect(errorCode(def, s, respond("s1", { optionId: "s1-o1", selectedItemIds: ["s1-i1", "s1-i1"] }))).toBe("duplicate_item");
    expect(errorCode(def, s, respond("s1", { optionId: "s1-o1", ranking: ["s1-i1", "s1-i1"] }))).toBe("invalid_ranking");
    expect(errorCode(def, s, respond("s1", { optionId: "s1-o1", confidenceRating: 6 }))).toBe("invalid_confidence");
    expect(errorCode(def, s, respond("s1", { optionId: "s1-o1", freeText: "x".repeat(4001) }))).toBe("free_text_too_long");
    expect(
      errorCode(def, s, respond("s1", { optionId: "s1-o1", tierAssignments: { "s1-i1": "fictional" } })),
    ).toBe("invalid_tier_assignment");
  });

  it("rejects responses after completion and state from another case", () => {
    const done = replay(def, [
      respond("s1", { optionId: "s1-o1" }),
      respond("s2", { optionId: "s2-o2" }),
      respond("s3", { optionId: "s3-o1" }),
    ]);
    expect(done.ok).toBe(true);
    if (done.ok) {
      expect(done.state.status).toBe("completed");
      expect(errorCode(def, done.state, respond("s3", { optionId: "s3-o1" }))).toBe("not_in_progress");
      expect(next({ ...def, version: 2 }, done.state, { type: "pause" })).toMatchObject({ ok: false, error: { code: "wrong_case" } });
    }
  });

  it("refuses to start an invalid definition", () => {
    expect(() => createInitialState({ ...def, startStageId: "nope" })).toThrow(CaseDefinitionError);
  });
});

describe("D&N seven-stage navigation", () => {
  const def = dnCase();

  it("runs all seven stages in order, with options only at stages 3–6", () => {
    let s = createInitialState(def);
    expect(errorCode(def, s, respond("d1", { optionId: "d3-o1" }))).toBe("option_not_allowed");
    s = step(def, s, {
      type: "respond",
      response: respond("d1", { tierAssignments: { "d1-e1": "research_demonstrated", "d1-e2": "fictional" }, confidenceRating: 3 }),
    });
    s = step(def, s, { type: "respond", response: respond("d2", { selectedItemIds: ["d2-i1"] }) });
    for (const no of [3, 4, 5, 6]) {
      s = step(def, s, { type: "respond", response: respond(`d${no}`, { optionId: `d${no}-esc` }) });
    }
    expect(s.currentStageId).toBe("d7");
    s = step(def, s, { type: "respond", response: respond("d7", { selectedItemIds: ["d7-i1"] }) });
    expect(s.status).toBe("completed");
    expect(pathStageIds(s)).toEqual(["d1", "d2", "d3", "d4", "d5", "d6", "d7"]);
  });
});

describe("server-side replay", () => {
  const def = standardCase();
  const path = [
    respond("s1", { optionId: "s1-o2", selectedItemIds: ["s1-i1"] }),
    respond("s2", { optionId: "s2-esc" }),
    respond("s3", { optionId: "s3-o2" }),
  ];

  it("accepts a legal, complete path and round-trips the submission schema", () => {
    const r = replay(def, path);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const submission = toSubmission(r.state);
    const parsed = CaseSubmissionSchema.parse(JSON.parse(JSON.stringify(submission)));
    expect(parsed).toEqual(submission);
    expect(verifySubmission(def, parsed)).toEqual(r);
    expect(Object.keys(submission).sort()).toEqual(["caseId", "responses", "version"]);
  });

  it("rejects a submission carrying scores", () => {
    const r = replay(def, path);
    if (!r.ok) throw new Error("replay failed");
    const tampered = { ...toSubmission(r.state), score: 100 };
    expect(CaseSubmissionSchema.safeParse(tampered).success).toBe(false);
    const tamperedResponse = { ...toSubmission(r.state), responses: path.map((p) => ({ ...p, level: 4 })) };
    expect(CaseSubmissionSchema.safeParse(tamperedResponse).success).toBe(false);
  });

  it("rejects skipped stages, incomplete paths and other versions", () => {
    expect(verifySubmission(def, { caseId: def.caseId, version: 1, responses: [path[0] as StageResponse, path[2] as StageResponse] })).toMatchObject({
      ok: false,
      index: 1,
      error: { code: "wrong_stage" },
    });
    expect(verifySubmission(def, { caseId: def.caseId, version: 1, responses: path.slice(0, 2) })).toMatchObject({
      ok: false,
      index: 2,
    });
    expect(verifySubmission(def, { caseId: def.caseId, version: 9, responses: path })).toMatchObject({
      ok: false,
      error: { code: "wrong_case" },
    });
  });

  it("random walks are deterministic and replayable, with 3–6 decision points (property)", () => {
    const rand = mulberry32(2026);
    const range = decisionPointRange(def);
    expect(range).not.toBeNull();
    for (let run = 0; run < 300; run += 1) {
      let s = createInitialState(def);
      while (s.status === "in_progress" && s.currentStageId !== null) {
        const stage = def.stages.find((st) => st.id === s.currentStageId);
        if (stage === undefined) throw new Error("missing stage");
        const opt = stage.options[Math.floor(rand() * stage.options.length)];
        const items = stage.items.filter(() => rand() < 0.5).map((i) => i.id);
        s = step(def, s, { type: "respond", response: respond(stage.id, { optionId: opt?.id ?? null, selectedItemIds: items }) });
      }
      expect(s.status).toBe("completed");
      expect(s.log.length).toBeGreaterThanOrEqual(3);
      expect(s.log.length).toBeLessThanOrEqual(6);
      const again = verifySubmission(def, toSubmission(s));
      expect(again).toEqual({ ok: true, state: s });
    }
  });
});
