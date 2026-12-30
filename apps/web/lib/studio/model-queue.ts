import { withinBudget, type ModelBudget, type StudioLicence, type StudioModel, type StudioModels } from "../models/records";

/*
 * What each 3D model and licence record waits for, and whether this person can do it. Mirrors
 * studio_review_asset_licence, studio_set_model_checks and studio_publish_model (migration
 * 20261229000001). The database still decides.
 */

export const MODELS_PATH = "/studio/models";
export const LICENCES_PATH = "/studio/models/licences";
export const modelAnchor = (id: string) => `model-${id}`;
export const licenceRecordAnchor = (id: string) => `licence-${id}`;

/** What the next step on a model or a licence record is, and who can take it. */
export interface NextStep {
  /** A short imperative, used as the link text: "Review the licence record". */
  title: string;
  detail: string;
  /** This person can do it now. */
  mine: boolean;
}

export interface QueueItem extends NextStep {
  kind: "model" | "licence";
  id: string;
  /** The robot, or the attribution of the licence record. */
  subject: string;
  href: string;
}

export function licenceName(l: Pick<StudioLicence, "attribution" | "source_repo">): string {
  return l.attribution ?? l.source_repo ?? "Untitled licence record";
}

/** What stops a record from being marked complete, in the reader's words. Empty when nothing does. */
export function licenceGaps(l: StudioLicence): string[] {
  const gaps: string[] = [];
  if (!l.source_repo) gaps.push("the source address");
  if (!l.pinned_version) gaps.push("the pinned version");
  if (!l.spdx_id) gaps.push("the licence");
  if (!l.licence_text) gaps.push("the licence text");
  if (!l.licence_file_sha256) gaps.push("the licence file’s hash");
  else if (l.licence_text && l.licence_text_sha256 !== l.licence_file_sha256) gaps.push("a licence text that matches its hash");
  if (!l.attribution) gaps.push("the attribution");
  if (!l.statement_of_changes) gaps.push("the statement of changes");
  if (l.logo_removed !== true) gaps.push("confirmation that logos and decals are gone");
  return gaps;
}

/** The next step on a licence record; null when it is complete. */
export function nextForLicence(l: StudioLicence, canReview: boolean): NextStep | null {
  if (l.status === "complete") return null;
  if (l.status === "under_counsel_review") {
    return { title: "Wait for counsel", detail: "Counsel is looking at this record.", mine: false };
  }
  if (l.status === "rejected") {
    return { title: "Correct the licence record", detail: "It was rejected. Saving a correction sends it back for review.", mine: true };
  }
  const gaps = licenceGaps(l);
  const reviewer = canReview && !l.written_by_me;
  if (gaps.length > 0) {
    return {
      title: "Finish the licence record",
      detail: reviewer
        ? `Still missing: ${gaps.join(", ")}. If you fill it in, another asset reviewer has to review it.`
        : `Still missing: ${gaps.join(", ")}.`,
      mine: !reviewer,
    };
  }
  if (reviewer) {
    return { title: "Review the licence record", detail: "Compare it with its source, then mark it complete or reject it.", mine: true };
  }
  return {
    title: "Wait for the licence review",
    detail: l.written_by_me
      ? "You wrote or last edited it, so another asset reviewer reviews it."
      : "An asset reviewer who did not write it reviews it.",
    mine: false,
  };
}

export interface ModelStep {
  label: string;
  state: "done" | "todo" | "failed";
  detail: string;
}

/** The five things a model needs before it can go on its profile, in working order. */
export function modelSteps(m: StudioModel, budget: ModelBudget): ModelStep[] {
  const check = (result: string): ModelStep["state"] => (result === "pass" ? "done" : result === "fail" ? "failed" : "todo");
  return [
    {
      label: "2D image",
      state: m.fallback ? "done" : "todo",
      detail: m.fallback ? "Added" : "Not added yet",
    },
    {
      label: "Licence record",
      state: m.licence_status === "complete" ? "done" : m.licence_status === "rejected" ? "failed" : "todo",
      detail: m.licence_status === "complete" ? "Complete" : m.licence_status === "rejected" ? "Rejected" : "Not reviewed yet",
    },
    {
      label: "Device budget",
      state: check(m.device_budget_result),
      detail:
        m.device_budget_result === "pass"
          ? "Passed"
          : m.device_budget_result === "fail"
            ? "Failed"
            : withinBudget(m, budget)
              ? "Not checked. The file is within the limits."
              : "Not checked. The file is over the limits, so it cannot pass.",
    },
    {
      label: "Content check",
      state: check(m.content_policy_check),
      detail: m.content_policy_check === "pass" ? "Passed" : m.content_policy_check === "fail" ? "Failed" : "Not checked",
    },
    {
      label: "Published profile",
      state: m.entity_published ? "done" : "todo",
      detail: m.entity_published ? "Published" : "The profile is not published yet",
    },
  ];
}

/** The next step on a draft model; null when it is on its profile or taken off. */
export function nextForModel(m: StudioModel, state: Pick<StudioModels, "canReview" | "budget">): NextStep | null {
  if (m.status !== "draft" || m.archived) return null;
  const reviewer = state.canReview && !m.uploaded_by_me;
  const pending = m.device_budget_result !== "pass" || m.content_policy_check !== "pass";
  if (m.device_budget_result === "fail" || m.content_policy_check === "fail") {
    return { title: "Replace the model", detail: "It failed a check. Drop this draft, then upload a corrected file.", mine: true };
  }
  if (pending && !withinBudget(m, state.budget)) {
    return { title: "Replace the model", detail: "The file is over the device limits. Drop this draft, then upload a smaller file.", mine: true };
  }
  if (!m.fallback) return { title: "Add the 2D image", detail: "Readers see it first, and whenever 3D is off.", mine: true };
  if (pending) {
    return reviewer
      ? { title: "Record the checks", detail: "Try it on the reference devices and check its content.", mine: true }
      : {
          title: "Wait for the checks",
          detail: m.uploaded_by_me
            ? "You uploaded it, so another asset reviewer checks it."
            : "An asset reviewer who did not upload it checks it.",
          mine: false,
        };
  }
  if (m.licence_status !== "complete") {
    return { title: "Wait for its licence record", detail: "The model is checked. Its licence record is not complete yet.", mine: false };
  }
  if (!m.entity_published) {
    return { title: "Wait for the profile", detail: "Everything else is done. The profile has to be published first.", mine: false };
  }
  return reviewer
    ? { title: "Publish the model", detail: "Everything is done. It goes on the profile when you publish it.", mine: true }
    : {
        title: "Wait for publishing",
        detail: m.uploaded_by_me
          ? "Everything is done. You uploaded it, so another asset reviewer publishes it."
          : "Everything is done. An asset reviewer who did not upload it publishes it.",
        mine: false,
      };
}

export const liveModelsUsing = (state: Pick<StudioModels, "models">, licenceId: string): StudioModel[] =>
  state.models.filter((m) => m.licence_id === licenceId && !m.archived);

/** Everything unfinished: licence records first, because one record can hold up several models. */
export function modelQueue(state: StudioModels): QueueItem[] {
  const licences = state.licences.flatMap((l): QueueItem[] => {
    const next = nextForLicence(l, state.canReview);
    return next
      ? [{ ...next, kind: "licence", id: l.id, subject: licenceName(l), href: `${LICENCES_PATH}#${licenceRecordAnchor(l.id)}` }]
      : [];
  });
  const models = state.models.flatMap((m): QueueItem[] => {
    const next = nextForModel(m, state);
    return next ? [{ ...next, kind: "model", id: m.id, subject: m.entity_name, href: `${MODELS_PATH}#${modelAnchor(m.id)}` }] : [];
  });
  return [...licences, ...models];
}
