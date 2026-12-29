import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FictionBanner } from "@platform/ui";
import { StudioChrome, StudioNotConfigured } from "../../../../../components/studio/StudioChrome";
import { StudioForm } from "../../../../../components/studio/StudioForm";
import { SelectField, TextArea, TextField } from "../../../../../components/studio/fields";
import { card, dangerButton, notice } from "../../../../../components/ui-classes";
import { requireStudio } from "../../../../../lib/auth/studio";
import {
  optionLabel,
  parseConceptDraft,
  type ConceptDraft,
  type ConceptSafeguard,
} from "../../../../../lib/studio/concept-elements";
import {
  missingPartLabel,
  PERSPECTIVES,
  SAFEGUARD_STATE_OPTIONS,
  SAFEGUARD_TYPE_OPTIONS,
  type PerspectiveDefinition,
} from "../../../../../lib/studio/concept-perspectives";
import { UUID_PATTERN } from "../../../../../lib/studio/parse";
import { deleteSafeguard, savePerspective, saveSafeguard } from "./actions";

export const metadata: Metadata = { title: "Perspectives · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  "perspective-saved": "Text saved.",
  "safeguard-saved": "Safeguard saved.",
  "safeguard-deleted": "Safeguard deleted.",
};

/** STU-09, second slice: the Dream, Nightmare and Dual use texts, and the safeguards. */
export default async function PerspectivesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();
  const ctx = await requireStudio(`/studio/concepts/${id}/perspectives`);
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Perspectives" />;
  const { done } = await searchParams;
  const { data, error } = await ctx.supabase.rpc("studio_concept", { p_id: id });
  const concept = error ? null : parseConceptDraft(data);
  if (!error && !concept) notFound();
  const editable = concept?.status === "draft";

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/concepts">
      <p className="mb-2">
        <Link href={`/studio/concepts/${id}`}>{concept ? `${concept.code_name}: elements` : "Back to the concept"}</Link>
      </p>
      <h1 className="mb-4 text-3xl font-semibold">{concept ? `${concept.code_name}: perspectives` : "Perspectives"}</h1>
      {done && DONE[done] ? (
        <p className={`${notice} mb-6`} role="status">
          {DONE[done]}
        </p>
      ) : null}
      {concept ? (
        <>
          <FictionBanner />
          <p className="my-4 max-w-prose">{concept.premise}</p>
          {editable ? null : <p className={notice}>The texts can be changed only while the concept is a draft.</p>}
          {PERSPECTIVES.map((p) => (
            <PerspectiveSection key={p.value} concept={concept} perspective={p} editable={editable} />
          ))}
          <Safeguards concept={concept} editable={editable} />
        </>
      ) : (
        <p className={notice}>The concept could not be loaded. Reload the page to try again.</p>
      )}
    </StudioChrome>
  );
}

function PerspectiveSection({
  concept: c,
  perspective: p,
  editable,
}: {
  concept: ConceptDraft;
  perspective: PerspectiveDefinition;
  editable: boolean;
}) {
  const saved = c.perspectives.find((x) => x.perspective === p.value);
  const extras: Record<string, string | null | undefined> = {
    companion: saved?.companion,
    who_benefits: saved?.who_benefits,
    who_bears_risk: saved?.who_bears_risk,
    content_note: saved?.content_note,
  };
  const missing = c.text_gaps?.filter((g) => g.perspective === p.value);
  return (
    <section aria-labelledby={`${p.value}-title`} className={`${card} mb-6 max-w-3xl`} data-testid={`perspective-${p.value}`}>
      <h2 id={`${p.value}-title`} className="mb-2 text-2xl font-semibold">
        {p.label}
      </h2>
      <p className="mb-3 max-w-prose text-ink-secondary">{p.hint}</p>
      {missing ? (
        <p className="mb-3 max-w-prose font-medium">
          {missing.length === 0
            ? "Complete: every part has a text."
            : `Still missing: ${missing.map((g) => missingPartLabel(p.value, g.part)).join("; ")}.`}
        </p>
      ) : null}
      {editable ? (
        <details>
          <summary className="cursor-pointer font-medium">Write or change the {p.label} text</summary>
          <StudioForm action={savePerspective} submitLabel={`Save ${p.label}`} className="mt-3 max-w-2xl">
            <input type="hidden" name="conceptId" value={c.id} />
            <input type="hidden" name="perspective" value={p.value} />
            {p.sections.map((s) => (
              <TextArea key={s.key} id={`${p.value}-${s.key}`} name={s.key} rows={4} label={s.label} defaultValue={saved?.sections[s.key]} />
            ))}
            {p.extras.map((s) => (
              <TextArea key={s.key} id={`${p.value}-${s.key}`} name={s.key} rows={3} label={s.label} defaultValue={extras[s.key]}
                {...(s.key === "content_note"
                  ? { hint: "What the topic is and what the text does not contain, so that readers can choose. Required unless the sensitivity is standard." }
                  : {})} />
            ))}
          </StudioForm>
        </details>
      ) : (
        <dl>
          {[...p.sections, ...p.extras].map((s) => {
            const value = saved?.sections[s.key] ?? extras[s.key];
            return value ? (
              <div key={s.key} className="mb-3">
                <dt className="font-medium">{s.label}</dt>
                <dd className="m-0 max-w-prose whitespace-pre-line">{value}</dd>
              </div>
            ) : null;
          })}
        </dl>
      )}
    </section>
  );
}

function Safeguards({ concept: c, editable }: { concept: ConceptDraft; editable: boolean }) {
  return (
    <section aria-labelledby="safeguards-title" className="mb-8">
      <h2 id="safeguards-title" className="mb-2 text-2xl font-semibold">
        Safeguards
      </h2>
      <p className="mb-3 max-w-prose text-ink-secondary">
        What responds to the risks, and who acts. They are shown beside the Nightmare. A concept needs at least three.
      </p>
      {c.safeguards.length === 0 ? <p className="mb-3">No safeguards yet.</p> : null}
      <ul className="mb-6 grid max-w-3xl gap-4" data-testid="safeguards">
        {c.safeguards.map((s) => (
          <li key={s.id} className={card}>
            <h3 className="mb-1 font-semibold">{s.response}</h3>
            <p className="mb-2 text-sm">
              {optionLabel(SAFEGUARD_TYPE_OPTIONS, s.type)} · Who acts: {s.actor} ·{" "}
              {s.exists_today ? "Exists today" : "Fictional design proposal"}
              {s.reference ? ` · ${s.reference}` : ""}
            </p>
            {editable ? (
              <details>
                <summary className="cursor-pointer font-medium">Change or delete</summary>
                <div className="mt-3">
                  <SafeguardForm conceptId={c.id} safeguard={s} />
                  <StudioForm action={deleteSafeguard} submitLabel="Delete safeguard" submitClassName={dangerButton}>
                    <input type="hidden" name="conceptId" value={c.id} />
                    <input type="hidden" name="safeguardId" value={s.id} />
                  </StudioForm>
                </div>
              </details>
            ) : null}
          </li>
        ))}
      </ul>
      {editable ? (
        <>
          <h3 className="mb-2 text-xl font-semibold">Add a safeguard</h3>
          {/* A new key empties the form once the safeguard is in the list. */}
          <SafeguardForm key={c.safeguards.length} conceptId={c.id} />
        </>
      ) : null}
    </section>
  );
}

function SafeguardForm({ conceptId, safeguard: s }: { conceptId: string; safeguard?: ConceptSafeguard }) {
  const key = s?.id ?? "new";
  return (
    <StudioForm action={saveSafeguard} submitLabel={s ? "Save safeguard" : "Add safeguard"} className="mb-4 max-w-2xl"
      testId={s ? "edit-safeguard" : "add-safeguard"}>
      <input type="hidden" name="conceptId" value={conceptId} />
      {s ? <input type="hidden" name="safeguardId" value={s.id} /> : null}
      <TextArea id={`${key}-response`} name="response" rows={2} label="What it does" defaultValue={s?.response} />
      <SelectField id={`${key}-type`} name="type" label="Kind of safeguard" placeholder="Choose one" defaultValue={s?.type}
        options={SAFEGUARD_TYPE_OPTIONS} />
      <TextField id={`${key}-actor`} name="actor" label="Who acts" defaultValue={s?.actor}
        hint="For example the operator, a regulator or a standards body." />
      <SelectField id={`${key}-state`} name="state" label="Does it exist?" placeholder="Choose one"
        defaultValue={s ? (s.exists_today ? "today" : "proposal") : undefined} options={SAFEGUARD_STATE_OPTIONS} />
      <TextField id={`${key}-reference`} name="reference" label="Law, standard or guidance" defaultValue={s?.reference}
        hint="Required if it exists today. Name the real document." />
    </StudioForm>
  );
}
