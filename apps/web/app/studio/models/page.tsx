import type { Metadata } from "next";
import Link from "next/link";
import { ModelsHeader } from "../../../components/studio/ModelsHeader";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { StudioForm } from "../../../components/studio/StudioForm";
import { FileField, SelectField, TextArea, TextField } from "../../../components/studio/fields";
import { card, dangerButton, secondaryButton } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import { MAX_MODEL_BYTES } from "../../../lib/models/glb";
import {
  FIDELITY_LABELS,
  LICENCE_STATUS_LABELS,
  parseStudioModels,
  storageUrl,
  type StudioModel,
  type StudioModels,
} from "../../../lib/models/records";
import { getSupabaseEnv } from "../../../lib/supabase/env";
import {
  LICENCES_PATH,
  licenceName,
  licenceRecordAnchor,
  modelAnchor,
  MODELS_PATH,
  modelSteps,
  nextForModel,
  type ModelStep,
} from "../../../lib/studio/model-queue";
import { archiveModel, publishModel, saveModelChecks, uploadFallback, uploadModel } from "./actions";

export const metadata: Metadata = {
  title: "3D models · Studio",
  robots: { index: false, follow: false },
};

const CHECK_OPTIONS = [
  { value: "pending", label: "Not checked" },
  { value: "pass", label: "Passed" },
  { value: "fail", label: "Failed" },
] as const;

/** Word and mark together, so the state never depends on colour. */
const STEP_MARK: Record<ModelStep["state"], string> = { done: "✓", todo: "○", failed: "✕" };

const numberFormat = new Intl.NumberFormat("en-GB");
const megabytes = (bytes: number) => `${(bytes / 1_048_576).toFixed(1)} MB`;

/**
 * Licensed 3D models of real robots: uploads, checks and publication. Their licence records are
 * on the page next to this one. The rules live in the database (migration 20261229000001).
 */
export default async function ModelsPage({ searchParams }: { searchParams: Promise<{ done?: string; item?: string }> }) {
  const ctx = await requireStudio(MODELS_PATH);
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="3D models" />;
  const { done, item } = await searchParams;
  const [{ data, error }, { data: entityRows }] = await Promise.all([
    ctx.supabase.rpc("studio_models"),
    ctx.supabase.rpc("studio_entities"),
  ]);
  const state = parseStudioModels(data);
  const supabaseUrl = getSupabaseEnv()?.url ?? null;
  const profiles = (Array.isArray(entityRows) ? entityRows : [])
    .filter((e) => e.kind === "robot" || e.kind === "model")
    .map((e) => ({ value: e.id, label: e.canonical_name }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const licenceOptions = state.licences
    .filter((l) => l.status !== "rejected")
    .map((l) => ({ value: l.id, label: `${licenceName(l)} (${LICENCE_STATUS_LABELS[l.status] ?? l.status})` }));
  const drafts = state.models.filter((m) => !m.archived && m.status === "draft");
  const live = state.models.filter((m) => !m.archived && m.status !== "draft");
  const archived = state.models.filter((m) => m.archived);
  const list = (models: StudioModel[]) => (
    <ul className="grid max-w-4xl gap-3">
      {models.map((m) => (
        <ModelCard key={m.id} model={m} state={state} supabaseUrl={supabaseUrl} />
      ))}
    </ul>
  );

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/models">
      <ModelsHeader title="3D models" view="model" state={state} failed={Boolean(error)} done={done} item={item} />
      <details className="mb-6 max-w-3xl">
        <summary className="cursor-pointer font-medium">How a model reaches its profile</summary>
        <div className="mt-2 max-w-prose space-y-2 text-ink-secondary">
          <ol className="list-decimal space-y-1 pl-6">
            <li>
              Record the licence under <Link href={LICENCES_PATH}>Licence records</Link>. An asset reviewer who did not
              write the record marks it complete.
            </li>
            <li>Upload the .glb file and a still 2D image of it. The site measures the file itself.</li>
            <li>An asset reviewer who did not upload it records the device budget and content checks.</li>
            <li>That reviewer publishes it. The profile must already be published.</li>
          </ol>
          <p>The review pack for each model, with its licence files and renders, is in the private content repository.</p>
        </div>
      </details>

      <details id="model-upload" className={`${card} mb-8 max-w-3xl scroll-mt-20`}>
        <summary className="cursor-pointer font-semibold">Upload a model</summary>
        <StudioForm action={uploadModel} submitLabel="Upload and measure" className="mt-4" testId="model-upload-form">
          <SelectField id="model-entity" name="entityId" label="Profile" options={profiles} placeholder="Choose a profile" />
          <SelectField
            id="model-licence"
            name="licenceId"
            label="Licence record"
            hint="Record the licence first. Publishing waits until it is complete."
            options={licenceOptions}
            placeholder="Choose a licence record"
          />
          <SelectField
            id="model-fidelity"
            name="fidelity_label"
            label="Where the model comes from"
            defaultValue="derived_from_open_model"
            options={[
              { value: "derived_from_open_model", label: "Converted from an open model" },
              { value: "genuine_model", label: "The maker's own model" },
            ]}
          />
          <TextField
            id="model-note"
            name="fidelity_note"
            label="Note for readers (optional)"
            hint="For example: ANYmal C, an earlier version than the robot sold today."
          />
          <FileField
            id="model-file"
            name="model_file"
            label="Model file (.glb)"
            hint={`At most ${megabytes(MAX_MODEL_BYTES)}, everything embedded, no Draco compression.`}
            accept=".glb,model/gltf-binary"
          />
        </StudioForm>
      </details>

      <div data-testid="studio-models">
        <section aria-labelledby="drafts-title" className="mb-8">
          <h2 id="drafts-title" className="mb-3 text-2xl font-semibold">
            Drafts ({drafts.length})
          </h2>
          {drafts.length > 0 ? list(drafts) : <p className="text-ink-secondary">No draft models.</p>}
        </section>
        <section aria-labelledby="live-title" className="mb-8">
          <h2 id="live-title" className="mb-3 text-2xl font-semibold">
            On profiles ({live.length})
          </h2>
          {live.length > 0 ? list(live) : <p className="text-ink-secondary">No model is on a profile yet.</p>}
        </section>
      </div>

      {archived.length > 0 ? (
        <section aria-labelledby="archived-title">
          <h2 id="archived-title" className="mb-3 text-2xl font-semibold">
            Taken off ({archived.length})
          </h2>
          <details>
            <summary className="cursor-pointer font-medium">Show the models that were taken off</summary>
            <ul className="mt-3 grid max-w-4xl gap-2 text-ink-secondary">
              {archived.map((m) => (
                <li key={m.id} className="break-all">
                  {m.entity_name}: {m.storage_path}
                </li>
              ))}
            </ul>
          </details>
        </section>
      ) : null}
    </StudioChrome>
  );
}

function ModelCard({ model: m, state, supabaseUrl }: { model: StudioModel; state: StudioModels; supabaseUrl: string | null }) {
  const { budget, canReview } = state;
  const draft = m.status === "draft";
  const next = nextForModel(m, state);
  const steps = modelSteps(m, budget);
  const doneCount = steps.filter((s) => s.state === "done").length;
  const fallbackUrl = m.fallback ? storageUrl(supabaseUrl, m.fallback.storagePath) : null;
  const reviewer = canReview && !m.uploaded_by_me;
  const licence = state.licences.find((l) => l.id === m.licence_id);
  const hidden = (
    <>
      <input type="hidden" name="modelId" value={m.id} />
      <input type="hidden" name="slug" value={m.entity_slug} />
    </>
  );

  return (
    <li data-testid="studio-model">
      <details id={modelAnchor(m.id)} className={`${card} scroll-mt-20`}>
        <summary className="cursor-pointer">
          <h3 className="inline text-lg font-semibold">{m.entity_name}</h3>{" "}
          <span className="ds-tag">{draft ? `Draft, ${doneCount} of ${steps.length} steps done` : "On the profile"}</span>
          <span className="block text-sm text-ink-secondary">
            Licence: {m.attribution ?? "no attribution yet"}, {m.spdx_id ?? "no licence chosen"}
          </span>
          {next ? <span className="block text-sm">Next: {next.title.toLowerCase()}</span> : null}
        </summary>

        <div className="mt-4 grid gap-6 md:grid-cols-[1fr_14rem]">
          <div>
            {draft ? (
              <>
                <h4 className="font-semibold">What it needs</h4>
                <ul className="mt-1 grid gap-1 text-sm" data-testid="model-steps">
                  {steps.map((s) => (
                    <li key={s.label}>
                      <span aria-hidden="true">{STEP_MARK[s.state]} </span>
                      <span className="font-medium">{s.label}:</span> {s.detail}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <h4 className={`${draft ? "mt-4 " : ""}font-semibold`}>Its licence record</h4>
            <p className="text-sm">
              <Link href={`${LICENCES_PATH}#${licenceRecordAnchor(m.licence_id)}`} data-testid="model-licence-link">
                {licence ? licenceName(licence) : (m.attribution ?? "Open the licence record")}
              </Link>
              , {m.spdx_id ?? "no licence chosen"}: {(LICENCE_STATUS_LABELS[m.licence_status] ?? m.licence_status).toLowerCase()}
            </p>
            <h4 className="mt-4 font-semibold">The file</h4>
            <p className="text-sm">
              {FIDELITY_LABELS[m.fidelity_label] ?? m.fidelity_label}
              {m.fidelity_note ? `: ${m.fidelity_note}` : ""}. {m.triangle_count !== null ? numberFormat.format(m.triangle_count) : "?"}{" "}
              triangles (limit {numberFormat.format(budget.triangles)}), {m.draw_calls ?? "?"} draw calls (limit{" "}
              {budget.drawCalls}), {m.file_size_bytes !== null ? megabytes(m.file_size_bytes) : "?"} (limit{" "}
              {megabytes(budget.fileSizeBytes)}).
            </p>
            {m.named_nodes.length > 0 ? (
              <details className="mt-1 text-sm">
                <summary className="cursor-pointer">Named parts ({m.named_nodes.length})</summary>
                <p className="mt-1 break-words">{m.named_nodes.join(", ")}</p>
              </details>
            ) : null}
            <p className="mt-4 text-sm">
              <Link href={`/universe/${m.entity_slug}`}>Open the public profile</Link>
            </p>
          </div>
          {fallbackUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- a preview of the stored still
            <img src={fallbackUrl} alt={m.fallback?.altText ?? ""} className="max-h-48 w-full rounded object-contain" loading="lazy" />
          ) : null}
        </div>

        {draft ? (
          <div className="mt-4 grid gap-4 border-t border-subtle pt-4">
            {next ? (
              <div>
                <h4 className="font-semibold">{next.title}</h4>
                <p className="max-w-prose text-sm text-ink-secondary">{next.detail}</p>
              </div>
            ) : null}
            {next?.title === "Publish the model" ? (
              <StudioForm action={publishModel} submitLabel="Publish on the profile" testId="publish-model-form">
                {hidden}
                <p className="text-sm">This replaces any model the profile shows now.</p>
              </StudioForm>
            ) : null}
            {reviewer ? (
              <details>
                <summary className="cursor-pointer font-medium">Record the checks</summary>
                <p className="mt-2 max-w-prose text-sm text-ink-secondary">
                  Device budget: open the model on the reference phone and laptop and confirm it turns smoothly. A pass is
                  refused above the limits. Content check: the robot carries no sensitive-system flag, logos and decals
                  are gone, and nothing shows how to disable or attack it.
                </p>
                <StudioForm action={saveModelChecks} submitLabel="Save checks" className="mt-2" testId="checks-form">
                  {hidden}
                  <SelectField
                    id={`checks-budget-${m.id}`}
                    name="device_budget"
                    label="Device budget"
                    options={CHECK_OPTIONS}
                    defaultValue={m.device_budget_result}
                  />
                  <SelectField
                    id={`checks-policy-${m.id}`}
                    name="content_policy"
                    label="Content check"
                    options={CHECK_OPTIONS}
                    defaultValue={m.content_policy_check}
                  />
                </StudioForm>
              </details>
            ) : null}
            <details>
              <summary className="cursor-pointer font-medium">{m.fallback ? "Replace the 2D image" : "Add the 2D image"}</summary>
              <StudioForm action={uploadFallback} submitLabel="Save image" className="mt-2" testId="fallback-form">
                {hidden}
                <FileField
                  id={`fallback-file-${m.id}`}
                  name="fallback_file"
                  label="Still image (PNG, WebP or JPEG)"
                  hint="A render of this same model, at most 2 MB. A new image needs the content check again."
                  accept="image/png,image/webp,image/jpeg"
                />
                <TextArea
                  id={`fallback-alt-${m.id}`}
                  name="alt_text"
                  label="Description of the image"
                  rows={2}
                  defaultValue={m.fallback?.altText}
                />
              </StudioForm>
            </details>
          </div>
        ) : null}
        <StudioForm
          action={archiveModel}
          submitLabel={draft ? "Drop this draft" : "Take off the profile"}
          submitClassName={draft ? secondaryButton : dangerButton}
          className="mt-4"
          testId="archive-model-form"
        >
          {hidden}
        </StudioForm>
      </details>
    </li>
  );
}
