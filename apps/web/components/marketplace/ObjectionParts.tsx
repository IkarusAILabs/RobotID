import Link from "next/link";
import { formatWhen } from "../../lib/learning/checks";
import { OBJECTION_STATES, type Objection, type OpenObjection } from "../../lib/marketplace/objections";
import { objectToDecision } from "../../app/workspace/actions";
import { answerObjection } from "../../app/studio/marketplace/actions";
import { StudioForm } from "../studio/StudioForm";
import { RadioGroup, TextArea } from "../studio/fields";
import { card, secondaryButton } from "../ui-classes";
import { RefusalText } from "./RefusalText";

/** A company objects to one decision: about a version of a listing, or a suspension. */
export function ObjectionForm(props: { version: string; company: string; solution: string } | { suspension: string }) {
  const id = "version" in props ? props.version : props.suspension;
  return (
    <details className="mt-4" data-testid="objection">
      <summary className="cursor-pointer py-2">Object to this decision</summary>
      <p className="mb-2">
        You can object once. One of our staff who did not decide, and who does not belong to your company, reads it and answers
        here. The site does not write to you.
      </p>
      <p className="mb-4">
        {"version" in props
          ? "Our answer publishes nothing. You can submit the solution again at any time, whatever we answer."
          : "If we agree, the company is restored at once."}
      </p>
      <StudioForm action={objectToDecision} submitLabel="Send the objection" submitClassName={secondaryButton}>
        {"version" in props ? (
          <>
            <input type="hidden" name="version" value={props.version} />
            <input type="hidden" name="company" value={props.company} />
            <input type="hidden" name="solution" value={props.solution} />
          </>
        ) : (
          <input type="hidden" name="suspension" value={props.suspension} />
        )}
        <TextArea
          id={`objection-${id}`}
          name="details"
          label="Why you disagree"
          hint="Say what we got wrong. 10 to 2,000 characters."
          rows={5}
        />
      </StudioForm>
    </details>
  );
}

/** What the company wrote, and our answer. */
export function ObjectionText({ objection: o, about = "" }: { objection: Objection; about?: string }) {
  return (
    <div className="mt-4" data-testid="objection-state">
      <p className="font-medium">
        Your objection{about}, sent {formatWhen(o.at)}: {OBJECTION_STATES[o.status].toLowerCase()}
      </p>
      <p className="mt-2 whitespace-pre-line break-words">{o.details}</p>
      {o.answer ? (
        <>
          <p className="mt-2 text-sm text-ink-secondary">Our answer, {formatWhen(o.answeredAt)}</p>
          <p className="whitespace-pre-line break-words">{o.answer}</p>
        </>
      ) : null}
    </div>
  );
}

/** Open objections, for the staff who answer them. */
export function OpenObjections({ objections, hint }: { objections: readonly OpenObjection[] | null; hint: string }) {
  return (
    <section aria-labelledby="objections-title" className="mb-10 max-w-prose" data-testid="objections">
      <h2 id="objections-title" className="mb-2 text-2xl font-semibold">
        Objections{objections ? ` (${objections.length})` : ""}
      </h2>
      {!objections ? (
        <p role="alert">The objections could not be loaded. Reload the page to try again.</p>
      ) : objections.length === 0 ? (
        <p>Nothing is open.</p>
      ) : (
        <p className="mb-4">{hint}</p>
      )}
      <ul className="grid gap-4">
        {(objections ?? []).map((o) => (
          <li key={o.id} className={card}>
            <h3 className="break-words text-xl font-semibold">{o.kind === "listing" ? `${o.solution}, ${o.company}` : o.company}</h3>
            <p className="mb-2 text-sm text-ink-secondary">
              {o.kind === "suspension" ? "Suspended" : o.state === "removed" ? "Removed" : "Changes asked for"},{" "}
              {formatWhen(o.decidedAt)}. Objection sent {formatWhen(o.at)}.
            </p>
            <p className="font-medium">What we told the company</p>
            <RefusalText reasons={o.reasons} note={o.note} />
            <p className="font-medium">What the company says</p>
            <p className="mb-2 whitespace-pre-line break-words">{o.details}</p>
            {o.versionId ? (
              <p className="mb-2">
                <Link href={`/studio/marketplace/${o.versionId}`}>
                  Read version {o.version} of {o.solution}
                </Link>
              </p>
            ) : null}
            {!o.canAnswer ? (
              <p>You made this decision, submitted the listing or wrote the objection, so somebody else has to answer.</p>
            ) : (
              <StudioForm action={answerObjection} submitLabel="Save the answer" submitClassName={secondaryButton}>
                <input type="hidden" name="objection" value={o.id} />
                <input type="hidden" name="kind" value={o.kind} />
                <RadioGroup
                  id={`upheld-${o.id}`}
                  name="upheld"
                  legend="Is the company right?"
                  options={[
                    {
                      value: "yes",
                      label: o.kind === "suspension" ? "Yes, and restore it now" : "Yes, the decision was wrong",
                    },
                    { value: "no", label: "No, the decision stays" },
                  ]}
                />
                <TextArea
                  id={`answer-${o.id}`}
                  name="answer"
                  label="Answer to the company"
                  hint="Say why. The company cannot object again to the same decision. 10 to 1,000 characters."
                  rows={3}
                />
              </StudioForm>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
