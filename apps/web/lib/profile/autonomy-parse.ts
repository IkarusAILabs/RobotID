import { z } from "zod";
import { AUTONOMY_MODES, SUPERVISION_STRUCTURES, USE_CONTEXTS, type AutonomyAssessment } from "./autonomy";

const known = (list: readonly { code: string }[]) => z.string().refine((v) => list.some((x) => x.code === v));

const schema = z.object({
  id: z.string(),
  mode: known(AUTONOMY_MODES),
  deployment_context: known(USE_CONTEXTS),
  context_label: z.string().nullish(),
  odd_qualifier: z.string().nullish(),
  supervision_structure: known(SUPERVISION_STRUCTURES),
  teleoperation_disclosed: z.boolean(),
  is_demonstration_only: z.boolean(),
  rationale: z.string(),
  claim_ids: z.array(z.string()),
});

/** Assessments from editorial.autonomy_json; one that does not fit is dropped, not guessed. */
export function parseAutonomy(raw: unknown): AutonomyAssessment[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item: unknown) => {
    const r = schema.safeParse(item);
    if (!r.success) return [];
    const a = r.data;
    return [
      {
        id: a.id,
        mode: a.mode,
        context: a.deployment_context,
        contextLabel: a.context_label ?? null,
        domain: a.odd_qualifier ?? null,
        supervision: a.supervision_structure,
        teleoperationDisclosed: a.teleoperation_disclosed,
        demonstrationOnly: a.is_demonstration_only,
        rationale: a.rationale,
        claimIds: a.claim_ids,
      },
    ];
  });
}
