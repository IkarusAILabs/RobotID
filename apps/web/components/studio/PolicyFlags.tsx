import { formatLongDate } from "@platform/ui";
import { setPolicyFlag } from "../../app/studio/entities/actions";
import type { StudioEntity } from "../../lib/studio/parse";
import { POLICY_FLAGS } from "../../lib/studio/vocab";
import { secondaryButton } from "../ui-classes";
import { StudioForm } from "./StudioForm";
import { SelectField, TextArea } from "./fields";

/** STU-11: content-policy flags. They add checks to a profile; readers never see the reasons. */

type Flag = StudioEntity["gate"]["policy_flags"][number];

const info = (code: string) => POLICY_FLAGS.find((f) => f.code === code);
const nameOf = (code: string) => info(code)?.name ?? code;
const day = (iso: string) => formatLongDate(iso) ?? iso;

/** The active flags with their effect and reason, and the cleared ones. Nothing without flags. */
export function PolicyFlags({ flags }: { flags: readonly Flag[] }) {
  if (flags.length === 0) return null;
  const active = flags.filter((f) => !f.cleared_on);
  const cleared = flags.filter((f) => f.cleared_on);
  return (
    <div className="mt-6" data-testid="policy-flags">
      <h3 className="mb-1 font-semibold">Content-policy flags</h3>
      {active.length > 0 ? (
        <ul className="list-disc pl-6">
          {active.map((f) => (
            <li key={f.id}>
              <strong>{nameOf(f.flag)}</strong> (set {day(f.set_on)}). {info(f.flag)?.effect} Reason: {f.reason}
            </li>
          ))}
        </ul>
      ) : (
        <p>None now.</p>
      )}
      {cleared.length > 0 ? (
        <details className="mt-2">
          <summary className="cursor-pointer font-medium">Cleared flags ({cleared.length})</summary>
          <ul className="mt-2 list-disc pl-6">
            {cleared.map((f) => (
              <li key={f.id}>
                <strong>{nameOf(f.flag)}</strong>, set {day(f.set_on)}: {f.reason} Cleared {day(f.cleared_on ?? "")}: {f.cleared_reason}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

/** Adds a flag (any editor) or clears one (a senior editor who did not write the draft). */
export function ChangePolicyFlag({ entity, codes, set }: { entity: { id: string; slug: string }; codes: readonly string[]; set: boolean }) {
  const key = set ? "flag-add" : "flag-clear";
  return (
    <details data-testid={key}>
      <summary className="cursor-pointer font-medium">{set ? "Add a content-policy flag" : "Clear a content-policy flag"}</summary>
      {set ? (
        <>
          <p className="mt-2 max-w-prose text-sm">
            A flag adds checks before this profile can be published. Only a senior editor who did not write the profile can
            clear it, while it is a draft.
          </p>
          <ul className="my-2 max-w-prose list-disc pl-6 text-sm">
            {codes.map((c) => (
              <li key={c}>
                <strong>{nameOf(c)}:</strong> {info(c)?.effect}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-2 max-w-prose text-sm">The profile then no longer needs the checks this flag asks for. Your reason is kept.</p>
      )}
      <StudioForm action={setPolicyFlag} submitLabel={set ? "Add flag" : "Clear flag"} submitClassName={secondaryButton} className="mt-2 max-w-2xl">
        <input type="hidden" name="entityId" value={entity.id} />
        <input type="hidden" name="slug" value={entity.slug} />
        <input type="hidden" name="set" value={set ? "yes" : "no"} />
        <SelectField id={key} name="flag" label="Flag" placeholder="Choose a flag" options={codes.map((c) => ({ value: c, label: nameOf(c) }))} />
        <TextArea id={`${key}-reason`} name="reason" rows={2} label={set ? "Why it needs this flag" : "Why the flag no longer applies"} />
      </StudioForm>
    </details>
  );
}

/** The flags an editor can add to this profile now, and those that can be cleared. */
export function flagChoices(flags: readonly Flag[]): { add: string[]; clear: string[] } {
  const active = new Set(flags.filter((f) => !f.cleared_on).map((f) => f.flag));
  const manual = POLICY_FLAGS.filter((f) => f.manual).map((f) => f.code as string);
  return { add: manual.filter((c) => !active.has(c)), clear: manual.filter((c) => active.has(c)) };
}
