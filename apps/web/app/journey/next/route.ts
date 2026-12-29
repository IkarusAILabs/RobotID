import { getSessionContext } from "../../../lib/auth/session";
import { parseChecks } from "../../../lib/learning/checks";
import type { ContinueAnswer } from "../../../lib/learning/continue-card";
import { learningNextStep } from "../../../lib/learning/next-step";
import { parsePracticeRecord } from "../../../lib/learning/practice";
import { WORK_PATH } from "../../../lib/readiness/work-path";

/**
 * GET /journey/next: the signed-in reader's next learning step, for the card on the home page
 * (HOME-02). The home page is cached for everyone, so this private answer is fetched separately
 * and never cached. It holds no email, user id or score.
 */
export const dynamic = "force-dynamic";

function answer(body: ContinueAnswer): Response {
  return Response.json(body, { headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(): Promise<Response> {
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return answer({ signedIn: false, step: null });
  const [practice, checks] = await Promise.all([
    session.supabase.rpc("my_practice_record"),
    session.supabase.rpc("assessed_checks"),
  ]);
  // Without both records the step would be a guess, so the card only links to My Journey.
  if (practice.error || checks.error) return answer({ signedIn: true, step: null });
  return answer({
    signedIn: true,
    step: learningNextStep(WORK_PATH, parsePracticeRecord(practice.data), parseChecks(checks.data)),
  });
}
