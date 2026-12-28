import type { Metadata } from "next";
import Link from "next/link";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { StudioForm } from "../../../components/studio/StudioForm";
import { FileField, SelectField, TextArea, TextField } from "../../../components/studio/fields";
import { card, dangerButton, notice, secondaryButton } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import { MAX_MODEL_BYTES } from "../../../lib/models/glb";
import {
  CHECK_LABELS,
  LICENCE_STATUS_LABELS,
  parseStudioModels,
  SPDX_ALLOWED,
  storageUrl,
  withinBudget,
  type ModelBudget,
  type StudioLicence,
  type StudioModel,
} from "../../../lib/models/records";
import { getSupabaseEnv } from "../../../lib/supabase/env";
import {
  archiveModel,
  publishModel,
  reviewLicence,
  saveLicence,
  saveModelChecks,
  uploadFallback,
  uploadModel,
} from "./actions";

export const metadata: Metadata = {
  title: "3D models · Studio",
  robots: { index: false, follow: false },
};

const DONE: Record<string, string> = {
  "licence-saved": "Licence record saved. Another asset reviewer must review it.",
  "licence-complete": "Licence record marked complete.",
  "licence-rejected": "Licence record rejected. Editing it sends it back for review.",
  "model-added": "Model uploaded and measured. Add its 2D image next.",
  "fallback-saved": "2D image saved.",
  "checks-saved": "Checks recorded.",
  "model-published": "Model published. It shows on the profile and the licences page within a few minutes.",
  "model-archived": "Model taken off. The profile shows the illustrative model again.",
};

const CHECK_OPTIONS = [
  { value: "pending", label: "Not checked" },
  { value: "pass", label: "Passed" },
  { value: "fail", label: "Failed" },
] as const;

const numberFormat = new Intl.NumberFormat("en-GB");
const megabytes = (bytes: number) => `${(bytes / 1_048_576).toFixed(1)} MB`;

/**
 * Licensed 3D models of real robots: the licence register, uploads, checks and publication.
 * The rules live in the database (migration 20261229000001); this page explains them.
 */
export default async function ModelsPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const ctx = await requireStudio("/studio/models");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="3D models" />;
  const { done } = await searchParams;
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
    .map((l) => ({ value: l.id, label: `${l.attribution ?? l.source_repo ?? "Untitled"} (${LICENCE_STATUS_LABELS[l.status] ?? l.status})` }));
  const live = state.models.filter((m) => !m.archived);
  const archived = state.models.filter((m) => m.archived);

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/models">
      <h1 className="mb-2 text-3xl font-semibold">3D models</h1>
      <div className="mb-6 max-w-prose space-y-2 text-ink-secondary">
        <p>
          A licensed model of a real robot reaches its profile in four steps, each by a different person where it
          matters:
        </p>
        <ol className="list-decimal space-y-1 pl-6">
          <li>Record the licence. An asset reviewer who did not write the record checks it and marks it complete.</li>
          <li>Upload the .glb file and a still 2D image of it. The site measures the file itself.</li>
          <li>An asset reviewer who did not upload it records the device budget and content checks.</li>
          <li>That reviewer publishes it. The profile must already be published.</li>
        </ol>
        <p>
          {state.canReview
            ? "You hold the asset review capability."
            : "You can record licences and upload files. Reviews need the asset review capability, which an admin grants."}{" "}
          The review pack for each model, with its licence files and renders, is in the private content repository.
        </p>
      </div>
      {done && DONE[done] ? (
        <p className={notice} role="status">
          {DONE[done]}
        </p>
      ) : null}
      {error ? <p className={notice}>The models could not be loaded. Reload the page to try again.</p> : null}

      <section aria-labelledby="models-title" className="mb-10">
        <h2 id="models-title" className="mb-3 text-2xl font-semibold">
          Models
        </h2>
        {live.length === 0 ? <p className="mb-4 text-ink-secondary">No models yet.</p> : null}
        <ul className="mb-6 grid max-w-4xl gap-4" data-testid="studio-models">
          {live.map((m) => (
            <ModelCard key={m.id} model={m} budget={state.budget} canReview={state.canReview} supabaseUrl={supabaseUrl} />
          ))}
        </ul>
        <details className={`${card} max-w-3xl`}>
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
      </section>

      <section aria-labelledby="licences-title" className="mb-10">
        <h2 id="licences-title" className="mb-3 text-2xl font-semibold">
          Licence records
        </h2>
        <ul className="mb-6 grid max-w-4xl gap-4" data-testid="studio-licences">
          {state.licences.map((l) => (
            <LicenceCard key={l.id} licence={l} canReview={state.canReview} />
          ))}
        </ul>
        <details className={`${card} max-w-3xl`}>
          <summary className="cursor-pointer font-semibold">Record a licence</summary>
          <LicenceForm />
        </details>
      </section>

      {archived.length > 0 ? (
        <section aria-labelledby="archived-title">
          <h2 id="archived-title" className="mb-3 text-2xl font-semibold">
            Taken off
          </h2>
          <ul className="grid max-w-4xl gap-2 text-ink-secondary">
            {archived.map((m) => (
              <li key={m.id}>
                {m.entity_name}: {m.storage_path}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </StudioChrome>
  );
}

function ModelCard({
  model: m,
  budget,
  canReview,
  supabaseUrl,
}: {
  model: StudioModel;
  budget: ModelBudget;
  canReview: boolean;
  supabaseUrl: string | null;
}) {
  const draft = m.status === "draft";
  const fits = withinBudget(m, budget);
  const fallbackUrl = m.fallback ? storageUrl(supabaseUrl, m.fallback.storagePath) : null;
  const reviewer = canReview && !m.uploaded_by_me;
  const blockers = [
    m.licence_status !== "complete" ? "the licence record is not complete" : null,
    !m.fallback ? "there is no 2D image" : null,
    m.device_budget_result !== "pass" ? "the device budget has not passed" : null,
    m.content_policy_check !== "pass" ? "the content check has not passed" : null,
    !m.entity_published ? "the profile is not published" : null,
  ].filter((b): b is string => b !== null);
  const hidden = (
    <>
      <input type="hidden" name="modelId" value={m.id} />
      <input type="hidden" name="slug" value={m.entity_slug} />
    </>
  );

  return (
    <li id={`model-${m.id}`} className={`${card} scroll-mt-20`} data-testid="studio-model">
      <h3 className="text-lg font-semibold">
        {m.entity_name}{" "}
        <span className="text-base font-normal text-ink-secondary">
          · {m.status === "published" ? "On the profile" : "Draft"}
        </span>
      </h3>
      <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[12rem_1fr]">
        <dt className="font-medium">Licence</dt>
        <dd>
          {m.attribution ?? "Not given"}, {m.spdx_id ?? "no licence id"}: {LICENCE_STATUS_LABELS[m.licence_status] ?? m.licence_status}
        </dd>
        <dt className="font-medium">Measured</dt>
        <dd>
          {m.triangle_count !== null ? numberFormat.format(m.triangle_count) : "?"} triangles (budget{" "}
          {numberFormat.format(budget.triangles)}), {m.draw_calls ?? "?"} draw calls (budget {budget.drawCalls}),{" "}
          {m.file_size_bytes !== null ? megabytes(m.file_size_bytes) : "?"}. {fits ? "Within the budget." : "Over the budget."}
        </dd>
        <dt className="font-medium">Named parts</dt>
        <dd>{m.named_nodes.length > 0 ? `${m.named_nodes.length}: ${m.named_nodes.slice(0, 8).join(", ")}${m.named_nodes.length > 8 ? "…" : ""}` : "None"}</dd>
        <dt className="font-medium">Device budget</dt>
        <dd>{CHECK_LABELS[m.device_budget_result] ?? m.device_budget_result}</dd>
        <dt className="font-medium">Content check</dt>
        <dd>{CHECK_LABELS[m.content_policy_check] ?? m.content_policy_check}</dd>
        <dt className="font-medium">2D image</dt>
        <dd>{m.fallback ? m.fallback.altText : "Not added yet"}</dd>
      </dl>
      {fallbackUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- a preview of the stored still
        <img src={fallbackUrl} alt="" className="mt-2 max-h-40 rounded" loading="lazy" />
      ) : null}
      <p className="mt-2 text-sm">
        <Link href={`/universe/${m.entity_slug}`}>Open the profile</Link>
      </p>

      {draft ? (
        <div className="mt-4 grid gap-4">
          <details>
            <summary className="cursor-pointer font-medium">{m.fallback ? "Replace the 2D image" : "Add the 2D image"}</summary>
            <StudioForm action={uploadFallback} submitLabel="Save image" className="mt-2" testId="fallback-form">
              {hidden}
              <FileField
                id={`fallback-file-${m.id}`}
                name="fallback_file"
                label="Still image (PNG, WebP or JPEG)"
                hint="A render of this same model, at most 2 MB. Readers see it first, and whenever 3D is off."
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
          {reviewer ? (
            <details>
              <summary className="cursor-pointer font-medium">Record the checks</summary>
              <p className="mt-2 max-w-prose text-sm text-ink-secondary">
                Device budget: open the model on the reference phone and laptop and confirm it turns smoothly. A pass is
                refused above the budget. Content check: the robot carries no sensitive-system flag, logos and decals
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
          ) : canReview ? (
            <p className="text-sm text-ink-secondary">You uploaded this model, so another asset reviewer checks and publishes it.</p>
          ) : null}
          {reviewer ? (
            blockers.length === 0 ? (
              <StudioForm action={publishModel} submitLabel="Publish on the profile" testId="publish-model-form">
                {hidden}
                <p className="text-sm">This replaces any model the profile shows now.</p>
              </StudioForm>
            ) : (
              <p className="text-sm text-ink-secondary">Publishing waits until {blockers.join(", ")}.</p>
            )
          ) : null}
        </div>
      ) : null}
      <StudioForm
        action={archiveModel}
        submitLabel={m.status === "published" ? "Take off the profile" : "Drop this draft"}
        submitClassName={m.status === "published" ? dangerButton : secondaryButton}
        className="mt-4"
        testId="archive-model-form"
      >
        {hidden}
      </StudioForm>
    </li>
  );
}

function LicenceCard({ licence: l, canReview }: { licence: StudioLicence; canReview: boolean }) {
  const hashMatches = l.licence_text_sha256 !== null && l.licence_text_sha256 === l.licence_file_sha256;
  const reviewable = canReview && !l.written_by_me && l.status !== "complete";
  return (
    <li id={`licence-${l.id}`} className={`${card} scroll-mt-20`} data-testid="studio-licence">
      <h3 className="text-lg font-semibold">
        {l.attribution ?? "No attribution yet"}{" "}
        <span className="text-base font-normal text-ink-secondary">· {LICENCE_STATUS_LABELS[l.status] ?? l.status}</span>
      </h3>
      <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[12rem_1fr]">
        <dt className="font-medium">Source</dt>
        <dd className="break-words">
          {l.source_repo ?? "Not given"} at {l.pinned_version ?? "no pinned version"}
        </dd>
        <dt className="font-medium">Licence</dt>
        <dd>{l.spdx_id ?? "Not given"}</dd>
        <dt className="font-medium">Licence file</dt>
        <dd className="break-all">
          {l.licence_file_sha256 ?? "No hash"}.{" "}
          {l.licence_text === null ? "No licence text." : hashMatches ? "The text matches the hash." : "The text does not match the hash."}
        </dd>
        <dt className="font-medium">Rights holder</dt>
        <dd>{l.rights_holder ?? "Not given"}</dd>
        <dt className="font-medium">Changes made</dt>
        <dd>{l.statement_of_changes ?? "Not given"}</dd>
        <dt className="font-medium">Logos and decals</dt>
        <dd>{l.logo_removed === true ? "Removed or absent" : l.logo_removed === false ? "Still present" : "Not checked"}</dd>
        <dt className="font-medium">Trade-mark notes</dt>
        <dd>{l.trademark_notes ?? "None"}</dd>
        <dt className="font-medium">Notice</dt>
        <dd>{l.notice_text ? "Included" : "None"}</dd>
        <dt className="font-medium">Used by</dt>
        <dd>
          {l.models} {l.models === 1 ? "model" : "models"}
        </dd>
        {l.reviewed_on ? (
          <>
            <dt className="font-medium">Reviewed</dt>
            <dd>
              {l.reviewed_on}
              {l.reviewed_by_me ? " by you" : ""}
            </dd>
          </>
        ) : null}
      </dl>
      {l.licence_text ? (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm">Licence text</summary>
          <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap text-xs">{l.licence_text}</pre>
        </details>
      ) : null}
      {l.status !== "complete" ? (
        <details className="mt-3">
          <summary className="cursor-pointer font-medium">Edit this record</summary>
          <LicenceForm licence={l} />
        </details>
      ) : null}
      {reviewable ? (
        <StudioForm
          action={reviewLicence}
          submitLabel="Mark complete"
          submitName="decision"
          submitValue="complete"
          className="mt-3"
          testId="licence-review-form"
          extraButtons={
            <button type="submit" name="decision" value="rejected" className={secondaryButton}>
              Reject
            </button>
          }
        >
          <input type="hidden" name="licenceId" value={l.id} />
          <p className="max-w-prose text-sm">
            Before marking it complete, compare every field with the pinned source and the review pack. The site checks
            that the licence text matches its hash and that logos are removed.
          </p>
        </StudioForm>
      ) : l.written_by_me && canReview && l.status !== "complete" ? (
        <p className="mt-3 text-sm text-ink-secondary">You wrote or edited this record, so another asset reviewer reviews it.</p>
      ) : null}
    </li>
  );
}

function LicenceForm({ licence }: { licence?: StudioLicence }) {
  const l = licence;
  const key = l?.id ?? "new";
  return (
    <StudioForm action={saveLicence} submitLabel="Save licence record" className="mt-4" testId={`licence-form-${key}`}>
      {l ? <input type="hidden" name="licenceId" value={l.id} /> : null}
      <TextField
        id={`licence-source-${key}`}
        name="source_repo"
        type="url"
        label="Source address"
        hint="The repository folder the files come from, starting with https://."
        defaultValue={l?.source_repo}
      />
      <TextField
        id={`licence-pinned-${key}`}
        name="pinned_version"
        label="Pinned version"
        hint="The full commit id or release tag."
        defaultValue={l?.pinned_version}
      />
      <SelectField
        id={`licence-spdx-${key}`}
        name="spdx_id"
        label="Licence"
        options={SPDX_ALLOWED.map((s) => ({ value: s, label: s }))}
        placeholder="Choose a licence"
        defaultValue={l?.spdx_id}
      />
      <FileField
        id={`licence-file-${key}`}
        name="licence_file"
        label="Licence file"
        hint="Choose the LICENSE file from the pinned version. The site stores its text and computes its hash."
      />
      <TextField
        id={`licence-sha-${key}`}
        name="licence_file_sha256"
        label="Licence file SHA-256 (optional)"
        hint="From the review pack. If you also choose the file, the two must match."
        defaultValue={l?.licence_file_sha256}
      />
      <TextArea id={`licence-text-${key}`} name="licence_text" label="Licence text" rows={4} defaultValue={l?.licence_text} hint="Filled in from the file. Paste it only if you have no file." />
      <TextField id={`licence-attribution-${key}`} name="attribution" label="Attribution" hint="As readers see it, for example: MuJoCo Menagerie (Google DeepMind), from Unitree Robotics' model." defaultValue={l?.attribution} />
      <TextField id={`licence-holder-${key}`} name="rights_holder" label="Copyright holder" defaultValue={l?.rights_holder} />
      <TextArea id={`licence-changes-${key}`} name="statement_of_changes" label="Statement of changes" rows={3} defaultValue={l?.statement_of_changes} hint="What we changed: converted to GLB, simplified, textures replaced by colours, logos removed." />
      <TextArea id={`licence-notice-${key}`} name="notice_text" label="Notice (if the licence needs one)" rows={3} defaultValue={l?.notice_text} hint="Apache-2.0 sources with a NOTICE file: paste it here." />
      <TextArea id={`licence-trademarks-${key}`} name="trademark_notes" label="Trade-mark notes" rows={2} defaultValue={l?.trademark_notes} />
      <SelectField
        id={`licence-logos-${key}`}
        name="logo_removed"
        label="Logos and decals"
        options={[
          { value: "yes", label: "Removed, or there were none" },
          { value: "no", label: "Still present" },
        ]}
        placeholder="Not checked yet"
        defaultValue={l?.logo_removed === true ? "yes" : l?.logo_removed === false ? "no" : ""}
      />
    </StudioForm>
  );
}
