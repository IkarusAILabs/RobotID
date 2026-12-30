import type { StudioModels } from "../models/records";
import { LICENCES_PATH, licenceRecordAnchor, modelAnchor, MODELS_PATH } from "./model-queue";

/*
 * Why a 3D model stops its profile from being published, and what to do about it. Mirrors the
 * asset checks of editorial.publish_entity: every model attached to a profile, drafts included,
 * needs a complete licence record and passed checks. The database still decides.
 */

export interface ModelProblem {
  what: string;
  fix: string;
  /** Whether this person can do it. */
  mine: boolean;
  href: string;
  linkLabel: string;
}

export interface BlockingModel {
  id: string;
  /** A draft can be dropped here, because readers do not see it. */
  draft: boolean;
  problems: ModelProblem[];
}

export function blockingModels(state: Pick<StudioModels, "models" | "licences" | "canReview">, entityId: string): BlockingModel[] {
  return state.models
    .filter((m) => m.entity_id === entityId && !m.archived)
    .flatMap((m) => {
      const problems: ModelProblem[] = [];

      if (m.licence_status !== "complete") {
        const link = { href: `${LICENCES_PATH}#${licenceRecordAnchor(m.licence_id)}`, linkLabel: "Open the licence record" };
        const wroteIt = state.licences.find((l) => l.id === m.licence_id)?.written_by_me === true;
        if (m.licence_status === "rejected") {
          problems.push({
            ...link,
            what: "Its licence record was rejected.",
            fix: "Correct the record. That sends it back to an asset reviewer who did not write it.",
            mine: true,
          });
        } else if (state.canReview && !wroteIt) {
          problems.push({
            ...link,
            what: "Its licence record has not been reviewed.",
            fix: "Compare the record with its source, then choose “Mark complete”.",
            mine: true,
          });
        } else {
          problems.push({
            ...link,
            what: "Its licence record has not been reviewed.",
            fix: wroteIt
              ? "You wrote or last edited it, so another person with the asset review capability must mark it complete."
              : "Someone with the asset review capability, who did not write it, must mark it complete.",
            mine: false,
          });
        }
      }

      const checks = [
        { name: "device budget", result: m.device_budget_result },
        { name: "content check", result: m.content_policy_check },
      ].filter((c) => c.result !== "pass");
      if (checks.length > 0) {
        const names = checks.map((c) => c.name).join(" and ");
        const failed = checks.some((c) => c.result === "fail");
        const canCheck = state.canReview && !m.uploaded_by_me;
        problems.push({
          href: `${MODELS_PATH}#${modelAnchor(m.id)}`,
          linkLabel: "Open the model",
          what: failed ? `It did not pass its checks (${names}).` : `Its checks are not recorded (${names}).`,
          fix: failed
            ? "Drop this model, then upload a corrected one."
            : canCheck
              ? "Do them, then save them under “Record the checks”."
              : m.uploaded_by_me
                ? "You uploaded it, so another person with the asset review capability must record them."
                : "Someone with the asset review capability, who did not upload it, must record them.",
          mine: failed || canCheck,
        });
      }

      return problems.length > 0 ? [{ id: m.id, draft: m.status === "draft", problems }] : [];
    });
}
