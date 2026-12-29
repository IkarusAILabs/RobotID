import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClassificationTierChip, FictionBanner } from "@platform/ui";
import { StudioChrome, StudioNotConfigured } from "../../../../components/studio/StudioChrome";
import { StudioForm } from "../../../../components/studio/StudioForm";
import { CheckboxField, SelectField, TextArea } from "../../../../components/studio/fields";
import { card, dangerButton, notice } from "../../../../components/ui-classes";
import { requireStudio } from "../../../../lib/auth/studio";
import {
  canBeBasis,
  ELEMENT_TYPE_OPTIONS,
  gapText,
  isEmptyDraft,
  optionLabel,
  parseConceptDraft,
  PERSPECTIVE_OPTIONS,
  TIER_OPTIONS,
  tierChoice,
  type ConceptDraft,
  type ConceptElement,
} from "../../../../lib/studio/concept-elements";
import { parseStudioSources, snapshotOptionLabel, UUID_PATTERN } from "../../../../lib/studio/parse";
import { deleteElement, saveElement } from "./actions";

export const metadata: Metadata = { title: "Concept · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  "element-saved": "Element saved.",
  "element-deleted": "Element deleted.",
  imported: "Draft imported. Read every part before you submit it.",
};

type Options = { value: string; label: string }[];

/** STU-09, first slice: the tiered, sourced elements of an approved concept. */
export default async function ConceptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();
  const ctx = await requireStudio(`/studio/concepts/${id}`);
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Concept" />;
  const { done } = await searchParams;
  const [{ data, error }, { data: sourceData }] = await Promise.all([
    ctx.supabase.rpc("studio_concept", { p_id: id }),
    ctx.supabase.rpc("studio_sources"),
  ]);
  const concept = error ? null : parseConceptDraft(data);
  if (!error && !concept) notFound();
  const sources: Options = parseStudioSources(sourceData).flatMap((s) =>
    s.snapshots.map((ss) => ({ value: ss.id, label: snapshotOptionLabel(s, ss) })),
  );

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/concepts">
      <p className="mb-2">
        <Link href="/studio/concepts">All concepts</Link>
      </p>
      <h1 className="mb-4 text-3xl font-semibold">{concept?.code_name ?? "Concept"}</h1>
      {done && DONE[done] ? (
        <p className={`${notice} mb-6`} role="status">
          {DONE[done]}
        </p>
      ) : null}
      {concept ? (
        <Workspace concept={concept} sources={sources} />
      ) : (
        <p className={notice}>The concept could not be loaded. Reload the page to try again.</p>
      )}
    </StudioChrome>
  );
}

function Workspace({ concept: c, sources }: { concept: ConceptDraft; sources: Options }) {
  const editable = c.status === "draft";
  const general = c.gaps.filter((g) => !g.element_id);
  const incomplete = new Set(c.gaps.flatMap((g) => (g.element_id ? [g.element_id] : []))).size;
  return (
    <>
      <FictionBanner />
      <p className="my-4 max-w-prose">{c.premise}</p>
      <section aria-labelledby="missing-title" className={`${card} mb-6 max-w-3xl`} data-testid="concept-gaps">
        <h2 id="missing-title" className="mb-2 text-xl font-semibold">
          What the elements still need
        </h2>
        {c.gaps.length === 0 ? (
          <p>Nothing. Every element has what its tier asks for.</p>
        ) : (
          <ul className="list-disc pl-6">
            {general.map((g) => (
              <li key={g.code}>
                {gapText(g.code)} It has {c.elements.length}.
              </li>
            ))}
            {incomplete > 0 ? (
              <li>
                {incomplete === 1 ? "One element is" : `${incomplete} elements are`} incomplete. Each says below what it needs.
              </li>
            ) : null}
          </ul>
        )}
        <p className="mt-2 text-sm text-ink-secondary">
          When nothing is missing, submit it from “Review and approval”.
        </p>
      </section>

      {isEmptyDraft(c) ? (
        <p className="mb-6">
          <Link href={`/studio/concepts/${c.id}/import`}>Import a prepared draft</Link>, if you have its file.
        </p>
      ) : null}
      <p className="mb-6">
        <Link href={`/studio/concepts/${c.id}/perspectives`}>Dream, Nightmare and Dual use texts, and safeguards</Link>
        {c.text_gaps ? (c.text_gaps.length === 0 ? " (complete)" : ` (${c.text_gaps.length} missing)`) : ""}
      </p>
      <p className="mb-6">
        <Link href={`/studio/concepts/${c.id}/panels`}>Science panels</Link>
        {typeof c.panels_missing !== "number" ? "" : c.panels_missing === 0 ? " (complete)" : ` (${c.panels_missing} missing)`}
      </p>
      <p className="mb-6">
        <Link href={`/studio/concepts/${c.id}/images`}>Images</Link>
      </p>
      <p className="mb-6">
        <Link href={`/studio/concepts/${c.id}/review`}>Review and approval</Link>
      </p>

      <section aria-labelledby="elements-title" className="mb-8">
        <h2 id="elements-title" className="mb-3 text-2xl font-semibold">
          Elements
        </h2>
        {c.elements.length === 0 ? <p>No elements yet.</p> : null}
        <ul className="grid max-w-3xl gap-4" data-testid="concept-elements">
          {c.elements.map((e) => (
            <li key={e.id} className={card}>
              <ElementItem concept={c} element={e} sources={sources} editable={editable} />
            </li>
          ))}
        </ul>
      </section>

      {editable ? (
        <section aria-labelledby="add-element-title">
          <h2 id="add-element-title" className="mb-2 text-2xl font-semibold">
            Add an element
          </h2>
          {/* A new key empties the form once the element is in the list. */}
          <ElementForm key={c.elements.length} concept={c} sources={sources} />
        </section>
      ) : (
        <p className={notice}>Elements can be changed only while the concept is a draft.</p>
      )}
    </>
  );
}

function ElementItem({
  concept: c,
  element: e,
  sources,
  editable,
}: {
  concept: ConceptDraft;
  element: ConceptElement;
  sources: Options;
  editable: boolean;
}) {
  const basis = c.elements.filter((x) => e.basis.includes(x.id));
  const gaps = c.gaps.filter((g) => g.element_id === e.id);
  return (
    <article aria-labelledby={`${e.id}-title`}>
      <h3 id={`${e.id}-title`} className="mb-2 font-semibold">
        {e.body}
      </h3>
      <p className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <ClassificationTierChip tier={e.tier} />
        <span>
          {optionLabel(ELEMENT_TYPE_OPTIONS, e.type)} ·{" "}
          {e.perspective ? optionLabel(PERSPECTIVE_OPTIONS, e.perspective) : "All perspectives"}
          {e.target ? " · a target, not a result" : ""}
        </span>
      </p>
      {e.quote ? (
        <p className="mb-2 max-w-prose text-sm">
          “{e.quote}” {e.source_url ? <a href={e.source_url}>{e.source_title ?? e.source_url}</a> : e.source_title}
          {e.publisher ? `, ${e.publisher}` : ""}
        </p>
      ) : null}
      {basis.length > 0 ? (
        <div className="mb-2 text-sm">
          <p className="font-medium">Projected from:</p>
          <ul className="list-disc pl-6">
            {basis.map((b) => (
              <li key={b.id}>{b.body}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {gaps.map((g) => (
        <p key={g.code} className="mb-2 font-medium">
          Missing: {gapText(g.code)}
        </p>
      ))}
      {editable ? (
        <details>
          <summary className="cursor-pointer font-medium">Change or delete</summary>
          <div className="mt-3">
            <ElementForm concept={c} element={e} sources={sources} />
            <StudioForm action={deleteElement} submitLabel="Delete element" submitClassName={dangerButton} testId="delete-element">
              <input type="hidden" name="conceptId" value={c.id} />
              <input type="hidden" name="elementId" value={e.id} />
            </StudioForm>
          </div>
        </details>
      ) : null}
    </article>
  );
}

function ElementForm({ concept: c, element: e, sources }: { concept: ConceptDraft; element?: ConceptElement; sources: Options }) {
  const key = e?.id ?? "new";
  const candidates = c.elements.filter((x) => x.id !== e?.id && canBeBasis(x));
  return (
    <StudioForm action={saveElement} submitLabel={e ? "Save element" : "Add element"} className="mb-4 max-w-2xl"
      testId={e ? "edit-element" : "add-element"}>
      <input type="hidden" name="conceptId" value={c.id} />
      {e ? <input type="hidden" name="elementId" value={e.id} /> : null}
      <TextArea id={`${key}-body`} name="body" rows={2} label="Element" defaultValue={e?.body}
        hint="One statement. Write about ideas and consequences, never about how to build, disable or misuse a machine." />
      <SelectField id={`${key}-type`} name="type" label="What it is" placeholder="Choose one" defaultValue={e?.type}
        options={ELEMENT_TYPE_OPTIONS} />
      <SelectField id={`${key}-tier`} name="tier" label="How real it is" placeholder="Choose one"
        defaultValue={e ? tierChoice(e) : undefined} options={TIER_OPTIONS}
        hint="Readers see this label. If you are between two, choose the less certain one." />
      <SelectField id={`${key}-perspective`} name="perspective" label="Perspective" placeholder="All perspectives"
        defaultValue={e?.perspective} options={PERSPECTIVE_OPTIONS} />
      <SelectField id={`${key}-source`} name="snapshotId" label="Source" placeholder="None yet" defaultValue={e?.snapshot_id}
        options={sources} hint="Needed for every tier except fictional. Record it under Sources first." />
      <TextArea id={`${key}-quote`} name="quote" rows={3} label="Quote" defaultValue={e?.quote}
        hint="The shortest passage that supports the element, word for word." />
      <CheckboxField id={`${key}-target`} name="target" label="It is a maker’s target, not a result" defaultChecked={e?.target}
        hint="Only for an emerging development." />
      {candidates.length > 0 ? (
        <fieldset id={`${key}-basis`} tabIndex={-1} className="mb-4">
          <legend className="mb-1 font-medium">Projected from (hypothetical elements only)</legend>
          {candidates.map((x) => (
            <CheckboxField key={x.id} id={`${key}-basis-${x.id}`} name="basis" value={x.id} label={x.body}
              defaultChecked={e?.basis.includes(x.id)} />
          ))}
        </fieldset>
      ) : null}
    </StudioForm>
  );
}
