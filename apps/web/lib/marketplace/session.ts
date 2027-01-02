import "server-only";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { Aal } from "../auth/gate";
import { isUuid } from "../auth/cookies";
import { signInPathFor } from "../auth/redirect";
import { currentAal, getSessionContext } from "../auth/session";
import { createSupabasePublicClient } from "../supabase/public";
import type { AppSupabaseClient } from "../supabase/types";
import { knownVisitor } from "../visitor-limit";
import { parseCompanyAssurance, type CompanyAssurance } from "./assurance";
import { allowSearch } from "./limits";
import { marketplaceOpen } from "./open";
import { parseMyReports, type Report } from "./reports";
import { parseSolutionWorkspace, type SolutionWorkspace } from "./solutions";
import { parseCompanyWorkspace, parseWorkspace, type CompanyLink, type CompanyWorkspace, type Workspace } from "./workspace";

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

/** What the company states about itself, its documents and our answers, or null when it cannot be read. */
export async function loadCompanyAssurance(supabase: AppSupabaseClient, id: string): Promise<CompanyAssurance | null> {
  try {
    const { data, error } = await supabase.rpc("company_assurance", { p_company_id: id });
    return error ? null : parseCompanyAssurance(data);
  } catch {
    return null;
  }
}

export type SolutionContext =
  | { kind: "not_configured" }
  | { kind: "failed" }
  | {
      kind: "ok";
      supabase: AppSupabaseClient;
      email: string | null;
      companies: CompanyLink[];
      company: CompanyLink;
      solution: SolutionWorkspace;
    };

/**
 * Guard for the pages of one solution. One that is gone, or belongs to a company the person is not
 * in, does not exist for them.
 */
export async function requireSolution(params: Promise<{ company: string; solution: string }>, page: string): Promise<SolutionContext> {
  const { company: companyId, solution: id } = await params;
  const path = `/workspace/${encodeURIComponent(companyId)}/solutions/${encodeURIComponent(id)}${page ? `/${page}` : ""}`;
  const ctx = await requireWorkspace(path);
  if (ctx.kind !== "ok") return ctx;
  const company = ctx.workspace.companies.find((c) => c.id === companyId && c.active);
  if (!company || !isUuid(id)) notFound();
  let solution: SolutionWorkspace | null = null;
  let refused = false;
  try {
    const { data, error } = await ctx.supabase.rpc("solution_workspace", { p_solution_id: id });
    refused = error?.code === "42501";
    solution = error ? null : parseSolutionWorkspace(data);
  } catch {
    solution = null;
  }
  if (refused || (solution && solution.companyId !== companyId)) notFound();
  if (!solution) return { kind: "failed" };
  return { kind: "ok", supabase: ctx.supabase, email: ctx.email, companies: ctx.workspace.companies, company, solution };
}

export type ListingsContext =
  | { kind: "not_configured" }
  | { kind: "failed" }
  /** Too many searches from one address. */
  | { kind: "busy" }
  | {
      kind: "ok";
      /** The person's own client, or the visitors' one. */
      supabase: AppSupabaseClient;
      signedIn: boolean;
      /** Answered as for somebody without an account. */
      asVisitor: boolean;
      data: unknown;
    };

type Answer = { data: unknown; error: { code?: string } | null };

/**
 * Guard and loader for /solutions/** and /trust. The database decides who may read (marketplace.can_browse):
 * members of companies and our staff in the preview, and everybody once it is open. While it is closed,
 * visitors are asked to sign in, and for other readers these pages do not exist. "account": the page is
 * only for somebody who is signed in, such as a form. "search": it reads many listings, so visitors are limited.
 */
export async function loadListings(
  path: string,
  call: (supabase: AppSupabaseClient) => PromiseLike<Answer>,
  { account = false, search = false }: { account?: boolean; search?: boolean } = {},
): Promise<ListingsContext> {
  const session = await getSessionContext();
  if (session.kind === "not_configured") return { kind: "not_configured" };
  const signedIn = session.kind === "signed_in";
  if (!signedIn && account) redirect(signInPathFor(path));
  const visitor = account ? null : (createSupabasePublicClient({ expected: ["42501", NO_FUNCTION] }) as unknown as AppSupabaseClient | null);
  // Somebody whose sign-up is not finished reads what every visitor can.
  const clients = [signedIn ? session.supabase : null, visitor].filter((c) => c !== null);
  for (const supabase of clients) {
    const asVisitor = supabase === visitor;
    if (search && asVisitor) {
      const address = knownVisitor(await headers());
      if (address && !allowSearch(address)) {
        // While it is closed, they are sent to sign in as always, without asking the database.
        if (await marketplaceOpen()) return { kind: "busy" };
        break;
      }
    }
    let answer: Answer;
    try {
      answer = await call(supabase);
    } catch {
      return { kind: "failed" };
    }
    if (!answer.error) return { kind: "ok", supabase, signedIn, asVisitor, data: answer.data };
    if (answer.error.code !== "42501" && answer.error.code !== NO_FUNCTION) return { kind: "failed" };
  }
  if (!signedIn) redirect(signInPathFor(path));
  notFound();
}

/**
 * What a page says about itself while the marketplace is closed. Next.js puts the title into its answer
 * even when the page then sends the visitor to sign in, so a visitor gets none that says what is here.
 */
export async function closedMetadata(title: string): Promise<Metadata> {
  const { kind } = await getSessionContext();
  return { ...(kind === "signed_out" ? {} : { title }), robots: { index: false, follow: false } };
}

/** What the person has reported, with our answers. Empty when it cannot be read: the page is about something else. */
export async function loadMyReports(supabase: AppSupabaseClient): Promise<Report[]> {
  try {
    const { data, error } = await supabase.rpc("my_marketplace_reports");
    return error ? [] : (parseMyReports(data) ?? []);
  } catch {
    return [];
  }
}

/** Whether the person has sent enquiries, so that the profile can lead to them also when the workspace is closed. */
export async function hasEnquiries(supabase: AppSupabaseClient): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("my_enquiries");
    return !error && Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}

/** The private store for evidence. Files are opened through /workspace/evidence/[document] only. */
export const EVIDENCE_BUCKET = "marketplace-evidence";

/** The private store for images. A link to a file works for ten minutes. */
export const MEDIA_BUCKET = "marketplace-media";

export async function imageLinks(supabase: AppSupabaseClient, paths: string[]): Promise<Map<string, string>> {
  const links = new Map<string, string>();
  if (paths.length === 0) return links;
  try {
    const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(paths, 600);
    for (const s of data ?? []) if (s.path && s.signedUrl) links.set(s.path, s.signedUrl);
  } catch {
    // The page says that the image could not be shown.
  }
  return links;
}
