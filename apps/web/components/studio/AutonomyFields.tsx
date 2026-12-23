import { AUTONOMY_MODES, SUPERVISION_STRUCTURES, USE_CONTEXTS, type AutonomyAssessment } from "../../lib/profile/autonomy";
import { CheckboxField, SelectField, TextArea, TextField } from "./fields";

const options = (list: readonly { code: string; name: string }[]) => list.map((x) => ({ value: x.code, label: x.name }));

/** One autonomy assessment. Field ids carry the assessment's id, as several forms share a page. */
export function AutonomyFields({
  value,
  claims,
}: {
  value?: AutonomyAssessment;
  claims: readonly { id: string; label: string }[];
}) {
  const key = value?.id ?? "new";
  const chosen = new Set(value?.claimIds ?? []);
  return (
    <>
      <SelectField id={`autonomy-context-${key}`} name="deployment_context" label="Where it is used" placeholder="Choose…"
        defaultValue={value?.context} options={options(USE_CONTEXTS)}
        hint="For defence, record only who authorises and supervises, and leave the mode as Not established." />
      <TextField id={`autonomy-label-${key}`} name="context_label" label="Which use (optional)" defaultValue={value?.contextLabel}
        hint="e.g. “warehouse inspection”. Add a separate assessment for each different use." />
      <SelectField id={`autonomy-mode-${key}`} name="mode" label="How much it does by itself" defaultValue={value?.mode ?? "not_established"}
        options={AUTONOMY_MODES.map((m) => ({ value: m.code, label: `${m.name}: ${m.about}` }))}
        hint="Choose the lowest mode the evidence fully supports. The maker's own marketing words do not decide it." />
      <TextField id={`autonomy-domain-${key}`} name="odd_qualifier" label="Limits it works within" defaultValue={value?.domain}
        hint="e.g. “mapped indoor routes”. Required for high autonomy." />
      <SelectField id={`autonomy-supervision-${key}`} name="supervision_structure" label="Human supervision"
        defaultValue={value?.supervision ?? "none_documented"} options={options(SUPERVISION_STRUCTURES)} />
      <CheckboxField id={`autonomy-teleop-${key}`} name="teleoperation_disclosed" defaultChecked={value?.teleoperationDisclosed}
        label="A source says people operate it remotely at least some of the time" />
      <CheckboxField id={`autonomy-demo-${key}`} name="is_demonstration_only" defaultChecked={value?.demonstrationOnly}
        label="Seen only in demonstrations" />
      <TextArea id={`autonomy-rationale-${key}`} name="rationale" rows={3} label="Why the evidence supports this" defaultValue={value?.rationale}
        hint="Readers see this. 10 to 500 characters." />
      <fieldset id={`autonomy-claims-${key}`} className="mb-4" tabIndex={-1}>
        <legend className="mb-1 font-medium">Claims that support it</legend>
        <p className="mb-2 text-sm text-ink-secondary">
          Every mode except Not established needs an approved claim of at least medium confidence.
        </p>
        {claims.length === 0 ? <p>This profile has no claims yet.</p> : null}
        {claims.map((c) => (
          <div key={c.id} className="flex items-start gap-2 py-1">
            <input type="checkbox" id={`autonomy-claim-${key}-${c.id}`} name="claimIds" value={c.id}
              defaultChecked={chosen.has(c.id)} className="mt-1 h-5 w-5 shrink-0" />
            <label htmlFor={`autonomy-claim-${key}-${c.id}`}>{c.label}</label>
          </div>
        ))}
      </fieldset>
    </>
  );
}
