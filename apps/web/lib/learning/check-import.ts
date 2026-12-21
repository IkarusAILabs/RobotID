import { COMPETENCY_VALUES } from "@platform/content-schema";
import { z } from "zod";
import { SLUG } from "./checks";

/**
 * Checks an assessed-check file before it reaches the database (EP-21, ACN-03), so an editor sees
 * which question is wrong and why. The database keeps its own limits (content.import_assessed_checks);
 * this adds what it cannot know: the bank was reviewed by someone other than its author, each question
 * has one right answer (readers choose one), and the right answer does not give itself away.
 */

const ITEM_KEY = /^[a-z0-9][a-z0-9-]{0,39}$/;
const text = (min: number, max: number) => z.string().trim().min(min).max(max);

const OptionSchema = z.object({ option_key: z.string().regex(ITEM_KEY), text: text(1, 500), is_correct: z.boolean() });

const QuestionSchema = z.object({
  item_key: z.string().regex(ITEM_KEY),
  stem: text(3, 1000),
  explanation: text(3, 2000),
  options: z.array(OptionSchema).min(3).max(10),
});

export const ReviewSchema = z.object({
  written_by: z.string().trim().min(1),
  reviewed_by: z.string().trim(),
  reviewed_on: z.string().trim(),
});

const CheckSchema = z.object({
  slug: z.string().regex(SLUG),
  title: text(3, 200),
  description: text(1, 1000).optional(),
  competency: z.enum(COMPETENCY_VALUES),
  // Contribute (level 4) is reached only through a reviewed piece of work, never a check.
  level: z.number().int().min(1).max(3),
  draw_count: z.number().int().min(3).max(20),
  attempt_limit: z.number().int().min(1).max(10).optional(),
  attempt_period_hours: z.number().int().min(1).max(168).optional(),
  review: ReviewSchema,
  questions: z.array(QuestionSchema).max(200),
});
export type ImportedCheck = z.infer<typeof CheckSchema>;

const FileSchema = z.object({ checks: z.array(CheckSchema).min(1).max(50) });

/** Above this share, always picking the longest option is a way to pass. */
const LONGEST_SHARE = 0.6;
/** Too few questions say nothing about a pattern. */
const LONGEST_MIN_QUESTIONS = 10;

export type CheckImport = { ok: true; checks: ImportedCheck[] } | { ok: false; problems: string[] };

export function parseCheckImport(raw: unknown, today: string = new Date().toISOString().slice(0, 10)): CheckImport {
  const parsed = FileSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, problems: parsed.error.issues.map((i) => `${place(raw, i.path)}: ${i.message}`) };
  }
  const { checks } = parsed.data;
  const problems = checks.flatMap((c) => checkProblems(c, today));
  for (const slug of repeated(checks.map((c) => c.slug))) problems.push(`${slug}: this slug is used by more than one check.`);
  return problems.length > 0 ? { ok: false, problems } : { ok: true, checks };
}

function checkProblems(check: ImportedCheck, today: string): string[] {
  const { slug, questions, draw_count, review } = check;
  const out = reviewProblems(slug, review, today);
  if (questions.length < 2 * draw_count) {
    out.push(`${slug}: has ${questions.length} questions and needs at least ${2 * draw_count}, twice the number drawn.`);
  }
  for (const key of repeated(questions.map((q) => q.item_key))) out.push(`${slug}: the question key ${key} is used twice.`);

  let longest = 0;
  for (const q of questions) {
    const correct = q.options.filter((o) => o.is_correct);
    const [only] = correct;
    if (!only || correct.length > 1) {
      out.push(`${slug}, ${q.item_key}: needs exactly one right answer, and has ${correct.length}.`);
    } else if (q.options.every((o) => o === only || o.text.length < only.text.length)) {
      longest += 1;
    }
    if (repeated(q.options.map((o) => o.option_key)).length > 0) out.push(`${slug}, ${q.item_key}: an option key is used twice.`);
    if (repeated(q.options.map((o) => o.text.toLowerCase())).length > 0) {
      out.push(`${slug}, ${q.item_key}: two options say the same thing.`);
    }
  }
  if (questions.length >= LONGEST_MIN_QUESTIONS && longest / questions.length > LONGEST_SHARE) {
    out.push(
      `${slug}: the right answer is the longest option in ${longest} of ${questions.length} questions, so a reader could pass by picking the longest.`,
    );
  }
  return out;
}

/** A held-out bank or a scored case needs a recorded review by someone other than its author. */
export function reviewProblems(slug: string, review: z.infer<typeof ReviewSchema>, today: string): string[] {
  if (!review.reviewed_by || !isDate(review.reviewed_on)) {
    return [`${slug}: not reviewed yet. Record who reviewed the questions (reviewed_by) and the date (reviewed_on).`];
  }
  const out: string[] = [];
  if (review.reviewed_by.toLowerCase() === review.written_by.toLowerCase()) {
    out.push(`${slug}: the reviewer must be someone other than the author.`);
  }
  if (review.reviewed_on > today) out.push(`${slug}: the review date is in the future.`);
  return out;
}

export function repeated(values: readonly string[]): string[] {
  return [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];
}

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

/** Names the check and question an issue is in, rather than giving array positions. */
function place(raw: unknown, path: readonly PropertyKey[]): string {
  const names: string[] = [];
  let node: unknown = raw;
  for (const key of path) {
    node = node && typeof node === "object" ? (node as Record<PropertyKey, unknown>)[key] : undefined;
    if (typeof key !== "number") {
      if (key !== "checks" && key !== "questions" && key !== "options") names.push(String(key));
      continue;
    }
    const item = (node ?? {}) as { slug?: unknown; item_key?: unknown; option_key?: unknown };
    const name = [item.slug, item.item_key, item.option_key].find((v) => typeof v === "string" && v !== "");
    names.push(typeof name === "string" ? name : `item ${key + 1}`);
  }
  return names.join(", ") || "The file";
}

/** The first few problems, as one message for the form. */
export function problemSummary(problems: readonly string[], show = 5): string {
  const more = problems.length - show;
  return `Nothing was imported. ${problems.slice(0, show).join(" ")}${more > 0 ? ` And ${more} more.` : ""}`;
}
