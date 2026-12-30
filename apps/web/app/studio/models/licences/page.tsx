import type { Metadata } from "next";
import Link from "next/link";
import { ModelsHeader } from "../../../../components/studio/ModelsHeader";
import { StudioChrome, StudioNotConfigured } from "../../../../components/studio/StudioChrome";
import { StudioForm } from "../../../../components/studio/StudioForm";
import { FileField, SelectField, TextArea, TextField } from "../../../../components/studio/fields";
import { card, secondaryButton } from "../../../../components/ui-classes";
import { requireStudio } from "../../../../lib/auth/studio";
import {
  LICENCE_STATUS_LABELS,
  parseStudioModels,
  SPDX_ALLOWED,
  type StudioLicence,
  type StudioModel,
} from "../../../../lib/models/records";
import {
  LICENCES_PATH,
  licenceGaps,
  licenceName,
  licenceRecordAnchor,
  liveModelsUsing,
  modelAnchor,
  MODELS_PATH,
  nextForLicence,
} from "../../../../lib/studio/model-queue";
import { reviewLicence, saveLicence } from "../actions";

export const metadata: Metadata = {
  title: "Licence records · Studio",
  robots: { index: false, follow: false },
};

/** The licence register behind the 3D models. One record can cover several models. */
export default async function LicencesPage({ searchParams }: { searchParams: Promise<{ done?: string; item?: string }> }) {
  const ctx = await requireStudio(LICENCES_PATH);
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Licence records" />;
  const { done, item } = await searchParams;
  const { data, error } = await ctx.supabase.rpc("studio_models");
  const state = parseStudioModels(data);
  const open = state.licences.filter((l) => l.status !== "complete");
  const complete = state.licences.filter((l) => l.status === "complete");
  const list = (licences: StudioLicence[]) => (
    <ul className="grid max-w-4xl gap-3">
      {licences.map((l) => (
        <LicenceCard key={l.id} licence={l} models={liveModelsUsing(state, l.id)} canReview={state.canReview} />
      ))}
    </ul>
  );

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/models">
      <ModelsHeader title="Licence records" view="licence" state={state} failed={Boolean(error)} done={done} item={item} />
      <details className="mb-6 max-w-3xl">
        <summary className="cursor-pointer font-medium">How licence records work</summary>
        <div className="mt-2 max-w-prose space-y-2 text-ink-secondary">
          <p>
            A record says where a model’s files come from and under which licence we may show them. One record can cover
            several models from the same source.
          </p>
          <p>
            An asset reviewer who did not write the record compares it with its source and marks it complete. After that
            it cannot be changed, and its models can be published once their own checks pass.
          </p>
        </div>
      </details>

      <details className={`${card} mb-8 max-w-3xl`}>
        <summary className="cursor-pointer font-semibold">Record a licence</summary>
        <LicenceForm />
      </details>

      <div data-testid="studio-licences">
        <section aria-labelledby="open-licences-title" className="mb-8">
          <h2 id="open-licences-title" className="mb-3 text-2xl font-semibold">
            Not complete yet ({open.length})
          </h2>
          {open.length > 0 ? list(open) : <p className="text-ink-secondary">Every licence record is complete.</p>}
        </section>
        {complete.length > 0 ? (
          <section aria-labelledby="complete-licences-title" className="mb-8">
            <h2 id="complete-licences-title" className="mb-3 text-2xl font-semibold">
              Complete ({complete.length})
            </h2>
            <details>
              <summary className="cursor-pointer font-medium">Show the complete records</summary>
              <div className="mt-3">{list(complete)}</div>
            </details>
          </section>
        ) : null}
      </div>
    </StudioChrome>
  );
}

function LicenceCard({ licence: l, models, canReview }: { licence: StudioLicence; models: StudioModel[]; canReview: boolean }) {
  const next = nextForLicence(l, canReview);
  const gaps = licenceGaps(l);
  const hashMatches = l.licence_text_sha256 !== null && l.licence_text_sha256 === l.licence_file_sha256;
  const reviewable = canReview && !l.written_by_me && l.status !== "complete";
  return (
    <li data-testid="studio-licence">
      <details id={licenceRecordAnchor(l.id)} className={`${card} scroll-mt-20`}>
        <summary className="cursor-pointer">
          <h3 className="inline text-lg font-semibold">{licenceName(l)}</h3>{" "}
          <span className="ds-tag">{LICENCE_STATUS_LABELS[l.status] ?? l.status}</span>
          <span className="block text-sm text-ink-secondary">
            {l.spdx_id ?? "No licence chosen"} · {models.length === 0 ? "no models" : `covers ${models.map((m) => m.entity_name).join(", ")}`}
          </span>
          {next ? <span className="block text-sm">Next: {next.title.toLowerCase()}</span> : null}
        </summary>

        <h4 className="mt-4 font-semibold">Models that use this record</h4>
        {models.length === 0 ? (
          <p className="text-sm text-ink-secondary">
            None now. Choose this record when you <Link href={`${MODELS_PATH}#model-upload`}>upload a model</Link>.
          </p>
        ) : (
          <ul className="grid gap-1 text-sm" data-testid="licence-models">
            {models.map((m) => (
              <li key={m.id}>
                <Link href={`${MODELS_PATH}#${modelAnchor(m.id)}`}>{m.entity_name}</Link>,{" "}
                {m.status === "published" ? "on the profile" : "draft"}
              </li>
            ))}
          </ul>
        )}

        <h4 className="mt-4 font-semibold">The record</h4>
        <dl className="mt-1 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[12rem_1fr]">
          <dt className="font-medium">Source</dt>
          <dd className="break-words">
            {l.source_repo && /^https:\/\//.test(l.source_repo) ? (
              <a href={l.source_repo} rel="noopener noreferrer">
                {l.source_repo}
              </a>
            ) : (
              (l.source_repo ?? "Not given")
            )}
          </dd>
          <dt className="font-medium">Pinned version</dt>
          <dd className="break-all">{l.pinned_version ?? "Not given"}</dd>
          <dt className="font-medium">Licence</dt>
          <dd>{l.spdx_id ?? "Not given"}</dd>
          <dt className="font-medium">Licence file</dt>
          <dd className="break-all">
            {l.licence_file_sha256 ?? "No hash"}.{" "}
            {l.licence_text === null ? "No licence text." : hashMatches ? "The text matches the hash." : "The text does not match the hash."}
          </dd>
          <dt className="font-medium">Attribution</dt>
          <dd>{l.attribution ?? "Not given"}</dd>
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
          <details className="mt-3">
            <summary className="cursor-pointer text-sm">Licence text</summary>
            <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap text-xs" tabIndex={0} role="region" aria-label="Licence text">
              {l.licence_text}
            </pre>
          </details>
        ) : null}

        {next ? (
          <div className="mt-4 border-t border-subtle pt-4">
            <h4 className="font-semibold">{next.title}</h4>
            <p className="max-w-prose text-sm text-ink-secondary">{next.detail}</p>
            {reviewable && gaps.length === 0 ? (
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
                <ul className="max-w-prose list-disc space-y-1 pl-6 text-sm">
                  <li>Open the source above. It shows this licence at the pinned version.</li>
                  <li>The attribution and rights holder match what the source says.</li>
                  <li>The changes describe what was done to the files, and the review pack’s renders show no logos.</li>
                </ul>
              </StudioForm>
            ) : null}
            {reviewable && gaps.length > 0 ? (
              <StudioForm
                action={reviewLicence}
                submitLabel="Reject"
                submitName="decision"
                submitValue="rejected"
                submitClassName={secondaryButton}
                className="mt-3"
                testId="licence-review-form"
              >
                <input type="hidden" name="licenceId" value={l.id} />
              </StudioForm>
            ) : null}
            <details className="mt-3">
              <summary className="cursor-pointer font-medium">Edit this record</summary>
              <LicenceForm licence={l} />
            </details>
          </div>
        ) : null}
      </details>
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
