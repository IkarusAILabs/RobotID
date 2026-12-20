import type { Metadata } from "next";
import Link from "next/link";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { StudioForm } from "../../../components/studio/StudioForm";
import { TextArea, TextField } from "../../../components/studio/fields";
import { requireStudio } from "../../../lib/auth/studio";
import { todayIso } from "../../../lib/profile/reverification";
import { PREPARED_PROFILES, preparedProfile } from "../../../lib/studio/prepared-profiles";
import {
  CHECKED_ON_FIELD,
  FILE_FIELD,
  sourceTextField,
  sourceTitleField,
} from "../../../lib/studio/profile-import";
import {
  DEPLOYMENT_STATUSES,
  EVIDENCE_CLASS_OPTIONS,
  SOURCE_TIERS,
} from "../../../lib/studio/vocab";
import { PROPERTY_OPTIONS } from "../../../lib/profile/properties";
import { importProfile } from "./actions";

export const metadata: Metadata = {
  title: "Import a profile · Studio",
  robots: { index: false, follow: false },
};

const label = (list: readonly { code: string; name: string }[], code: string) =>
  list.find((x) => x.code === code)?.name ?? code;
const propertyLabel = (code: string) =>
  PROPERTY_OPTIONS.find((p) => p.value === code)?.label ?? `Something else: ${code}`;

/** Loads a prepared profile, with its claims and quotes, as a draft in one step. */
export default async function ImportProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ profile?: string }>;
}) {
  const ctx = await requireStudio("/studio/import");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Import a profile" />;
  const { profile } = await searchParams;
  const chosen = profile ? preparedProfile(profile) : undefined;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/entities">
      <h1 className="mb-2 text-3xl font-semibold">Import a profile</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Creates a draft profile with its source and claims in one step, instead of typing each one.
        You paste the source text from the live page, and every quote is checked word for word
        against it: if one doesn’t match, nothing is saved. You become the author, so another editor
        reviews every claim as usual. First profile? The{" "}
        <Link href="/studio/guide#editor">staff guide</Link> shows each step from import to publication.
      </p>

      {chosen ? (
        <section aria-labelledby="import-step-2" data-testid="import-prepared">
          <p className="mb-2">
            <Link href="/studio/import" className="underline">
              Choose a different profile
            </Link>
          </p>
          <h2 id="import-step-2" className="mb-1 text-2xl font-semibold">
            {chosen.entity.canonical_name}
          </h2>
          <p className="mb-4 text-ink-secondary">
            Prepared on {chosen.prepared_on ?? "an unknown date"} from the maker’s own page. Check
            every value against the live page before you import: pages change.
          </p>
          {chosen.notes?.length ? (
            <ul className="mb-4 list-disc space-y-1 pl-6">
              {chosen.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          ) : null}

          <h3 className="mb-2 text-xl font-semibold">What will be created</h3>
          <dl className="mb-4 grid max-w-3xl grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
            <dt className="font-medium">Web address</dt>
            <dd>/universe/{chosen.entity.slug}</dd>
            <dt className="font-medium">Deployment status</dt>
            <dd>{label(DEPLOYMENT_STATUSES, chosen.entity.deployment_status_code)}</dd>
            <dt className="font-medium">Summary</dt>
            <dd>{chosen.entity.summary}</dd>
          </dl>
          <div className="mb-6 max-w-full overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <caption className="sr-only">
                Claims that will be created, each with its quote
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="py-1 pr-3">
                    Claim
                  </th>
                  <th scope="col" className="py-1 pr-3">
                    Value
                  </th>
                  <th scope="col" className="py-1 pr-3">
                    Evidence
                  </th>
                  <th scope="col" className="py-1">
                    Quote that must be on the page
                  </th>
                </tr>
              </thead>
              <tbody>
                {chosen.claims.map((c, i) => (
                  <tr key={i} className="border-t border-subtle align-top">
                    <td className="py-1 pr-3">
                      {propertyLabel(c.property)}
                      {c.capability_status ? ` (${c.capability_status})` : ""}
                    </td>
                    <td className="py-1 pr-3">{c.value}</td>
                    <td className="py-1 pr-3">
                      {label(EVIDENCE_CLASS_OPTIONS, c.evidence_class)}, {c.confidence}
                    </td>
                    <td className="py-1">
                      {c.quotes.map((q) => (
                        <q key={q.quote} className="block">
                          {q.quote}
                        </q>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <StudioForm
            action={importProfile}
            submitLabel="Import as a draft"
            className="max-w-3xl"
            testId="import-form"
          >
            <input type="hidden" name="prepared" value={chosen.entity.slug} />
            <TextField
              id={CHECKED_ON_FIELD}
              name={CHECKED_ON_FIELD}
              type="date"
              label="Date you checked the page"
              hint="Recorded as the date the deployment status was evidenced."
              defaultValue={todayIso()}
              required
            />
            {chosen.sources.map((s) => (
              <fieldset key={s.key} className="mt-4 rounded border border-subtle p-4">
                <legend className="px-1 font-semibold">
                  Source: {s.publisher}, {label(SOURCE_TIERS, s.tier).split(" · ")[0]}
                </legend>
                <p className="mb-2">
                  Open{" "}
                  <a href={s.url} className="underline" rel="noopener noreferrer" target="_blank">
                    {s.url}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>{" "}
                  and copy the passages below.
                </p>
                {s.what_to_copy ? (
                  <p className="mb-2 text-ink-secondary">{s.what_to_copy}</p>
                ) : null}
                <TextField
                  id={sourceTitleField(s.key)}
                  name={sourceTitleField(s.key)}
                  label="Title of the page"
                  hint="As shown in your browser tab."
                  defaultValue={s.title}
                  required
                />
                <TextArea
                  id={sourceTextField(s.key)}
                  name={sourceTextField(s.key)}
                  label="Text you copied from the page"
                  hint="Stored permanently with the source. Line breaks and tabs are fine."
                  rows={10}
                />
              </fieldset>
            ))}
          </StudioForm>
        </section>
      ) : (
        <>
          <section aria-labelledby="import-prepared-list" className="mb-8">
            <h2 id="import-prepared-list" className="mb-2 text-2xl font-semibold">
              Prepared profiles
            </h2>
            <p className="mb-3 max-w-prose text-ink-secondary">
              Each was prepared from the maker’s own page, following the entry guides in the
              editorial documentation.
            </p>
            <ul className="space-y-2" data-testid="import-prepared-list">
              {PREPARED_PROFILES.map((p) => (
                <li key={p.entity.slug}>
                  <Link href={`/studio/import?profile=${p.entity.slug}`} className="underline">
                    {p.entity.canonical_name}
                  </Link>{" "}
                  <span className="text-ink-secondary">
                    · {p.entity.non_affiliation_name} · {p.claims.length} claims · prepared{" "}
                    {p.prepared_on}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="import-own-file">
            <h2 id="import-own-file" className="mb-2 text-2xl font-semibold">
              Your own file
            </h2>
            <p className="mb-3 max-w-prose text-ink-secondary">
              Paste a profile file in the “profile-draft-v1” format. It must include each source’s
              title and the text you read, because there are no separate fields for them here.
            </p>
            <StudioForm
              action={importProfile}
              submitLabel="Import as a draft"
              className="max-w-3xl"
              testId="import-file-form"
            >
              <TextArea id={FILE_FIELD} name="file" label="Profile file (JSON)" rows={14} />
              <TextField
                id={CHECKED_ON_FIELD}
                name={CHECKED_ON_FIELD}
                type="date"
                label="Date you checked the sources"
                defaultValue={todayIso()}
                required
              />
            </StudioForm>
          </section>
        </>
      )}
    </StudioChrome>
  );
}
