import "server-only";
import { notFound, redirect } from "next/navigation";
import type { Aal } from "../auth/gate";
import { signInPathFor } from "../auth/redirect";
import { currentAal, getSessionContext } from "../auth/session";
import type { AppSupabaseClient } from "../supabase/types";
import { parseCompanyWorkspace, parseWorkspace, type CompanyWorkspace, type Workspace } from "./workspace";

export type WorkspaceResult = { kind: "open"; workspace: Workspace } | { kind: "closed" } | { kind: "failed" };

/** PostgREST: the function does not exist. The web app can go live before its migration does. */
const NO_FUNCTION = "PGRST202";

export async function loadWorkspace(supabase: AppSupabaseClient): Promise<WorkspaceResult> {
  try {
    const { data, error } = await supabase.rpc("my_workspace");
    if (error) return { kind: error.code === NO_FUNCTION ? "closed" : "failed" };
    const parsed = parseWorkspace(data);
    if (!parsed) return { kind: "failed" };
    return parsed === "closed" ? { kind: "closed" } : { kind: "open", workspace: parsed };
  } catch {
    return { kind: "failed" };
  }
}

export type WorkspaceContext =
  | { kind: "not_configured" }
  | { kind: "failed" }
  | { kind: "ok"; supabase: AppSupabaseClient; userId: string; email: string | null; workspace: Workspace; aal: Aal | null };

/**
 * Page-level guard for /workspace/** (behind proxy.ts). While the marketplace is closed to this
 * person, the pages do not exist. The database makes the same decision for every request.
 */
export async function requireWorkspace(path: string): Promise<WorkspaceContext> {
  const session = await getSessionContext();
  if (session.kind === "not_configured") return { kind: "not_configured" };
  if (session.kind === "signed_out") redirect(signInPathFor(path));
  const result = await loadWorkspace(session.supabase);
  if (result.kind === "closed") notFound();
  if (result.kind === "failed") return { kind: "failed" };
  return {
    kind: "ok",
    supabase: session.supabase,
    userId: session.userId,
    email: session.email,
    workspace: result.workspace,
    aal: await currentAal(session.supabase),
  };
}

/** One company as the caller may see it, or null when the answer cannot be read. */
export async function loadCompany(supabase: AppSupabaseClient, id: string): Promise<CompanyWorkspace | null> {
  try {
    const { data, error } = await supabase.rpc("company_workspace", { p_company_id: id });
    return error ? null : parseCompanyWorkspace(data);
  } catch {
    return null;
  }
}
