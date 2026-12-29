import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClassificationTierChip, FictionBanner } from "@platform/ui";
import { StudioChrome, StudioNotConfigured } from "../../../../../components/studio/StudioChrome";
import { StudioForm } from "../../../../../components/studio/StudioForm";
import { CheckboxField, TextArea, TextField } from "../../../../../components/studio/fields";
import { card, dangerButton, notice } from "../../../../../components/ui-classes";
import { requireStudio } from "../../../../../lib/auth/studio";
import { parseConceptDraft, type ConceptDraft, type ConceptPanel } from "../../../../../lib/studio/concept-elements";
import { UUID_PATTERN } from "../../../../../lib/studio/parse";
import { deletePanel, savePanel } from "./actions";

export const metadata: Metadata = { title: "Science panels · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  "panel-saved": "Panel saved.",
  "panel-deleted": "Panel deleted.",
};

/** STU-09, third slice: short texts that explain where the real technology stops. */
export default async function PanelsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();
  const ctx = await requireStudio(`/studio/concepts/${id}/panels`);
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Science panels" />;
  const { done } = await searchParams;
  const { data, error } = await ctx.supabase.rpc("studio_concept", { p_id: id });
  const concept = error ? null : parseConceptDraft(data);
  if (!error && !concept) notFound();

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/concepts">
      <p className="mb-2">
        <Link href={`/studio/concepts/${id}`}>{concept ? `${concept.code_name}: elements` : "Back to the concept"}</Link>
      </p>
      <h1 className="mb-4 text-3xl font-semibold">{concept ? `${concept.code_name}: science panels` : "Science panels"}</h1>
      {done && DONE[done] ? (
        <p className={`${notice} mb-6`} role="status">
          {DONE[done]}
        </p>
      ) : null}
      {concept ? <Panels concept={concept} /> : <p className={notice}>The concept could not be loaded. Reload the page to try again.</p>}
    </StudioChrome>
  );
}

function Panels({ concept: c }: { concept: ConceptDraft }) {
  const editable = c.status === "draft";
  return (
    <>
      <FictionBanner />
      <p className="my-4 max-w-prose">
        A panel explains why the real technology stops where it does. Every factual sentence rests on an element you tick. Never
        give figures such as speed, range or endurance for something fictional.
      </p>
      {c.panels_missing ? (
        <p className="mb-4 font-medium">
          Still missing: {c.panels_missing} {c.panels_missing === 1 ? "panel" : "panels"}.
        </p>
      ) : null}
      {c.panels.length === 0 ? <p className="mb-4">No panels yet.</p> : null}
      <ul className="mb-8 grid max-w-3xl gap-4" data-testid="concept-panels">
        {c.panels.map((p) => (
          <li key={p.id} className={card}>
            <PanelItem concept={c} panel={p} editable={editable} />
          </li>
        ))}
      </ul>
      {!editable ? (
        <p className={notice}>The panels can be changed only while the concept is a draft.</p>
      ) : c.elements.length === 0 ? (
        <p className={notice}>
          <Link href={`/studio/concepts/${c.id}`}>Add an element first</Link>: a panel must cite at least one.
        </p>
      ) : (
        <section aria-labelledby="add-panel-title">
          <h2 id="add-panel-title" className="mb-2 text-2xl font-semibold">
            Add a panel
          </h2>
          {/* A new key empties the form once the panel is in the list. */}
          <PanelForm key={c.panels.length} concept={c} />
        </section>
      )}
    </>
  );
}

function PanelItem({ concept: c, panel: p, editable }: { concept: ConceptDraft; panel: ConceptPanel; editable: boolean }) {
  return (
    <article aria-labelledby={`${p.id}-title`}>
      <h2 id={`${p.id}-title`} className="mb-2 text-xl font-semibold">
        {p.topic}
      </h2>
      <p className="mb-2 max-w-prose whitespace-pre-line">{p.body}</p>
      <p className="mb-3 max-w-prose">
        <strong>What would have to be true:</strong> {p.would_need}
      </p>
      <p className="text-sm font-medium">Rests on:</p>
      <ul className="mb-3 list-disc pl-6 text-sm">
        {c.elements
          .filter((e) => p.elements.includes(e.id))
          .map((e) => (
            <li key={e.id}>
              {e.body} <ClassificationTierChip tier={e.tier} />
            </li>
          ))}
      </ul>
      {editable ? (
        <details>
          <summary className="cursor-pointer font-medium">Change or delete</summary>
          <div className="mt-3">
            <PanelForm concept={c} panel={p} />
            <StudioForm action={deletePanel} submitLabel="Delete panel" submitClassName={dangerButton}>
              <input type="hidden" name="conceptId" value={c.id} />
              <input type="hidden" name="panelId" value={p.id} />
            </StudioForm>
          </div>
        </details>
      ) : null}
    </article>
  );
}

function PanelForm({ concept: c, panel: p }: { concept: ConceptDraft; panel?: ConceptPanel }) {
  const key = p?.id ?? "new";
  return (
    <StudioForm action={savePanel} submitLabel={p ? "Save panel" : "Add panel"} className="mb-4 max-w-2xl"
      testId={p ? "edit-panel" : "add-panel"}>
      <input type="hidden" name="conceptId" value={c.id} />
      {p ? <input type="hidden" name="panelId" value={p.id} /> : null}
      <TextField id={`${key}-topic`} name="topic" label="Topic" defaultValue={p?.topic}
        hint="For example “Why insect-sized flight is limited by power”." />
      <TextArea id={`${key}-body`} name="body" rows={7} label="Explanation" defaultValue={p?.body} hint="At most 200 words." />
      <TextArea id={`${key}-would_need`} name="would_need" rows={2} label="What would have to be true" defaultValue={p?.would_need}
        hint="One line that ends the panel: what must change before the idea could be real." />
      <fieldset id={`${key}-elements`} tabIndex={-1} className="mb-4">
        <legend className="mb-1 font-medium">Elements this panel rests on</legend>
        {c.elements.map((e) => (
          <CheckboxField key={e.id} id={`${key}-elements-${e.id}`} name="elements" value={e.id} label={e.body}
            defaultChecked={p?.elements.includes(e.id)} />
        ))}
      </fieldset>
    </StudioForm>
  );
}
