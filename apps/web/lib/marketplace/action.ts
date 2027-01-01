import "server-only";
import { isUuid } from "../auth/cookies";
import { SERVICE_ERROR_MESSAGE, type ActionResult } from "../auth/form-state";
import { getSessionContext } from "../auth/session";
import type { AppSupabaseClient } from "../supabase/types";
import { companyErrorMessage } from "./workspace";

/** Shared by the server actions of the company workspace. */

export const BAD_FORM: ActionResult = { status: "error", message: SERVICE_ERROR_MESSAGE };
const SIGNED_OUT: ActionResult = { status: "error", message: "Your session has ended. Sign in again." };

type Answer = { error: unknown; data?: unknown };
export type Ran = { ok: true; data: unknown } | { ok: false; result: ActionResult };

/** Runs one database function as the signed-in person. Returns its data, or what to tell them. */
export async function run(call: (supabase: AppSupabaseClient) => PromiseLike<Answer>): Promise<Ran> {
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { ok: false, result: SIGNED_OUT };
  try {
    const { data, error } = await call(session.supabase);
    if (error) return { ok: false, result: { status: "error", message: companyErrorMessage(error) } };
    return { ok: true, data };
  } catch {
    return { ok: false, result: BAD_FORM };
  }
}

/** An ID from a form. It says what is meant and gives no rights: the database checks them. */
export function idOf(formData: FormData, name: string): string | null {
  const value = formData.get(name);
  return isUuid(value) ? value : null;
}
