import { formatWhen, type AssessedCheck } from "./checks";
import type { LearningStep } from "./continue-card";
import { lessonPath, practiceQuizSlug, type PracticeRecordEntry } from "./practice";

/**
 * The reader's next step (HOME-02), from what they chose to save. In order:
 * 1. a re-check that is open, because it confirms a level they have already passed;
 * 2. the first lesson whose answers they have not saved (reading itself is never recorded);
 * 3. the first assessed check they can take now;
 * 4. a re-check that opens later.
 * Null when nothing is left.
 */
export function learningNextStep(
  lessons: readonly { slug: string; title: string }[],
  record: readonly PracticeRecordEntry[],
  checks: readonly AssessedCheck[],
): LearningStep | null {
  const due = checks.find((c) => c.state?.status === "recheck_due");
  if (due) {
    return {
      title: due.title,
      text: "Your re-check is open. Pass it to confirm the level.",
      href: `/ready/checks/${due.slug}`,
      action: "Take the re-check",
    };
  }

  const saved = new Set(record.map((r) => r.quiz_slug));
  const index = lessons.findIndex((l) => !saved.has(practiceQuizSlug(l.slug)));
  const lesson = lessons[index];
  if (lesson) {
    return {
      title: lesson.title,
      text: `Lesson ${index + 1} of ${lessons.length} in the Work and career path. You have not saved answers for it yet.`,
      href: lessonPath(lesson.slug),
      action: "Open the lesson",
    };
  }

  const open = checks.find((c) => c.state?.status === "available" && c.state.attempts_left > 0);
  if (open) {
    return {
      title: open.title,
      text: "You have saved answers for every lesson. Now show what you can do on questions you have not seen.",
      href: `/ready/checks/${open.slug}`,
      action: "Go to the check",
    };
  }

  const waiting = checks
    .filter((c) => c.state?.status === "recheck_waiting" && c.state.recheck_due_at)
    .sort((a, b) => Date.parse(a.state?.recheck_due_at ?? "") - Date.parse(b.state?.recheck_due_at ?? ""))[0];
  if (waiting) {
    return {
      title: waiting.title,
      text: `You passed. The re-check opens on ${formatWhen(waiting.state?.recheck_due_at)}.`,
      href: "/ready/checks",
      action: "See your checks",
    };
  }
  return null;
}
