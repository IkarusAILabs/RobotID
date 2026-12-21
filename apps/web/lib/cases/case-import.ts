import { CaseDefinitionSchema, validateCaseDefinition, type CaseDefinition } from "@platform/case-engine";
import { CASE_DECISION_TYPE_VALUES, RubricCriterionSchema } from "@platform/content-schema";
import { z } from "zod";
import { ReviewSchema, repeated, reviewProblems } from "../learning/check-import";
import { PROPERTY_PATTERN } from "../profile/properties";
import { CASE_SLUG } from "./studies";

/**
 * Checks a case-study file before it reaches the database (EP-23, ACN-03), so an editor sees what is
 * wrong and why: the case plays on every path, each scored part can reach every level, choosing every
 * reason never scores well, and someone other than the author reviewed it. Server-side only: the file
 * holds scoring keys, which must never reach a reader's browser.
 */
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const count = z.number().int().min(0).max(30);

const KeySchema = z.strictObject({
  criterion: RubricCriterionSchema,
  stageId: z.string().min(1),
  candidateItemIds: z.array(z.string().min(1)).min(1),
  acceptableItemIds: z.array(z.string().min(1)).min(1),
  levelRules: z
    .array(
      z.strictObject({
        level: z.union([z.literal(2), z.literal(3), z.literal(4)]),
        minAcceptableSelected: count,
        maxUnacceptableSelected: count.optional(),
        requiredItemIds: z.array(z.string().min(1)).optional(),
      }),
    )
    .length(3),
});
type Key = z.infer<typeof KeySchema>;

const CaseSchema = z.strictObject({
  slug: z.string().regex(CASE_SLUG),
  title: text(3, 200),
  summary: text(3, 1000),
  learner_role: text(3, 1000),
  decision_type: z.enum(CASE_DECISION_TYPE_VALUES),
  minutes: z.number().int().min(1).max(120),
  content_note: text(3, 1000).optional(),
  content_note_excludes: text(3, 1000).optional(),
  content_note_summary: text(3, 2000).optional(),
  // Which published claims stand behind a decision. The database checks that each one resolves.
  evidence: z
    .array(
      z.strictObject({
        stageId: z.string().min(1),
        profile: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
        property: z.string().regex(PROPERTY_PATTERN),
        note: text(3, 500),
      }),
    )
    .max(20)
    .optional(),
  debrief: z.array(text(3, 1000)).min(1).max(12),
  // Pages on this site only, so a debrief cannot send a reader somewhere nobody checked.
  links: z.array(z.strictObject({ href: z.string().regex(/^\/[a-z0-9][a-z0-9/-]*$/), label: text(3, 200) })).max(10),
  definition: CaseDefinitionSchema.omit({ caseId: true, version: true }),
  scoring: z.array(KeySchema).min(1),
  review: ReviewSchema,
});
export type ImportedCase = z.infer<typeof CaseSchema>;

const FileSchema = z.object({ cases: z.array(CaseSchema).min(1).max(30) });

export type CaseImport = { ok: true; cases: ImportedCase[] } | { ok: false; problems: string[] };

export function parseCaseImport(raw: unknown, today: string = new Date().toISOString().slice(0, 10)): CaseImport {
  const parsed = FileSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, problems: parsed.error.issues.map((i) => `${i.path.map(String).join(".") || "The file"}: ${i.message}.`) };
  }
  const { cases } = parsed.data;
  const problems = cases.flatMap((c) => caseProblems(c, today));
  for (const slug of repeated(cases.map((c) => c.slug))) problems.push(`${slug}: this slug is used by more than one case.`);
  return problems.length > 0 ? { ok: false, problems } : { ok: true, cases };
}

function caseProblems(c: ImportedCase, today: string): string[] {
  const out = reviewProblems(c.slug, c.review, today);
  const def: CaseDefinition = { ...c.definition, caseId: c.slug, version: 1 };
  if (def.template !== "standard") out.push(`${c.slug}: only the standard template can be scored for now.`);
  for (const issue of validateCaseDefinition(def).issues) out.push(`${c.slug}: ${issue.message}.`);

  for (const stage of def.stages) {
    const at = `${c.slug}, ${stage.id}`;
    if (!stage.situation?.length) out.push(`${at}: says nothing about the situation.`);
    if (stage.items.length > 0 && !stage.itemPrompt) out.push(`${at}: has reasons to choose from but no question above them.`);
    const keys = c.scoring.filter((k) => k.stageId === stage.id);
    for (const criterion of new Set(stage.criteria)) {
      const n = keys.filter((k) => k.criterion === criterion).length;
      if (n !== 1) out.push(`${at}: ${criterion} needs exactly one scoring key, and has ${n}.`);
    }
    const scored = new Set(keys.flatMap((k) => k.candidateItemIds));
    for (const item of stage.items) if (!scored.has(item.id)) out.push(`${at}: ${item.id} is offered but no scoring key uses it.`);
  }
  if (c.content_note && !(c.content_note_excludes && c.content_note_summary)) {
    out.push(`${c.slug}: a content note also needs what the case does not contain and a summary to read first.`);
  }
  for (const link of c.evidence ?? []) {
    if (!def.stages.some((s) => s.id === link.stageId)) out.push(`${c.slug}: evidence names a stage that does not exist (${link.stageId}).`);
  }
  for (const key of c.scoring) out.push(...keyProblems(c.slug, def, key));
  return out;
}

function keyProblems(slug: string, def: CaseDefinition, key: Key): string[] {
  const at = `${slug}, ${key.stageId}, ${key.criterion}`;
  const stage = def.stages.find((s) => s.id === key.stageId);
  if (!stage) return [`${at}: the scoring key names a stage that does not exist.`];
  const out: string[] = [];
  if (!stage.criteria.includes(key.criterion)) out.push(`${at}: the stage does not list this criterion.`);
  const items = new Set(stage.items.map((i) => i.id));
  const candidates = new Set(key.candidateItemIds);
  const acceptable = new Set(key.acceptableItemIds);
  if (repeated([...key.candidateItemIds]).length + repeated([...key.acceptableItemIds]).length > 0) out.push(`${at}: lists an item twice.`);
  if ([...candidates].some((i) => !items.has(i))) out.push(`${at}: uses an item the stage does not offer.`);
  if ([...acceptable].some((i) => !candidates.has(i))) out.push(`${at}: accepts an item that is not a candidate.`);

  const rules = [...key.levelRules].sort((a, b) => a.level - b.level);
  if (new Set(rules.map((r) => r.level)).size !== 3) out.push(`${at}: needs one rule for each of levels 2, 3 and 4.`);
  const wrong = candidates.size - acceptable.size;
  let lastMin = 1;
  for (const rule of rules) {
    if (rule.minAcceptableSelected < lastMin) out.push(`${at}: level ${rule.level} must not be easier than the level below, or need no reason at all.`);
    if (rule.minAcceptableSelected > acceptable.size) out.push(`${at}: level ${rule.level} needs more reasons than there are.`);
    if (rule.requiredItemIds?.some((i) => !acceptable.has(i))) out.push(`${at}: level ${rule.level} requires an item that is not accepted.`);
    // Selecting every item must stop short of Proficient, or the score says nothing.
    if (rule.level === 3 && (rule.maxUnacceptableSelected === undefined || rule.maxUnacceptableSelected >= wrong)) {
      out.push(`${at}: a reader who chose everything would reach level 3.`);
    }
    lastMin = Math.max(lastMin, rule.minAcceptableSelected);
  }
  return out;
}
