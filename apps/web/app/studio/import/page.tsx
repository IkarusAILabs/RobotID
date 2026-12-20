import type { Metadata } from "next";
import Link from "next/link";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { StudioForm } from "../../../components/studio/StudioForm";
import { CheckboxField, TextArea, TextField } from "../../../components/studio/fields";
import { requireStudio } from "../../../lib/auth/studio";
import { todayIso } from "../../../lib/profile/reverification";
import { PREPARED_PROFILES, preparedProfile } from "../../../lib/studio/prepared-profiles";
import {
  CHECKED_ON_FIELD,
  CONFIRM_FIELD,
  FILE_FIELD,
  sourceTextField,
  sourceTitleField,
} from "../../../lib/studio/profile-import";
import {
  DEPLOYMENT_STATUSES,
  EVIDENCE_CLASS_OPTIONS,
} from "../../../lib/studio/vocab";
import { PROPERTY_OPTIONS } from "../../../lib/profile/properties";
import {
  BULK_CHECKED_ON_FIELD,
  BULK_CONFIRM_FIELD,
  BULK_PROFILES_FIELD,
  notYetImported,
} from "../../../lib/studio/bulk";
import { importAllPrepared, importProfile } from "./actions";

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
  const { data: existing } = await ctx.supabase.rpc("studio_entities");
  const existingSlugs = Array.isArray(existing)
    ? existing.map((r) => (r as { slug?: unknown }).slug).filter((x): x is string => typeof x === "string")
    : [];
  const remaining = notYetImported(PREPARED_PROFILES, existingSlugs);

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
                      {c.capability_class ? `, class: ${c.capability_class}` : ""}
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
            <h3 className="mb-2 text-xl font-semibold">Check the page</h3>
            <ol className="mb-4 list-decimal space-y-1 pl-6">
              {chosen.sources.map((s) => (
                <li key={s.key}>
                  Open{" "}
                  <a href={s.url} className="underline" rel="noopener noreferrer" target="_blank">
                    {s.publisher}’s page
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>{" "}
                  <span className="break-all text-ink-secondary">({s.url})</span>.
                </li>
              ))}
              <li>
                Find each quote in the table above on the page (your browser’s Find, Ctrl+F or
                Cmd+F, helps).
              </li>
              <li>If every quote is there and the values match, confirm below.</li>
            </ol>
            <CheckboxField
              id={CONFIRM_FIELD}
              name={CONFIRM_FIELD}
              label="I opened the page and found every quote in the table on it."
              hint="Recorded with your name. When you import, the Studio saves its own copy of the page and checks each quote against it, so you don’t need to paste anything."
            />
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
              <details key={s.key} className="mb-2 rounded border border-subtle p-3">
                <summary className="cursor-pointer font-medium">
                  Only if the Studio can’t copy {s.publisher}’s page
                </summary>
                <p className="my-2 text-ink-secondary">
                  Some sites refuse automatic copies. If the import says so, paste just the lines
                  from the page that contain the quotes.
                </p>
                <TextField
                  id={sourceTitleField(s.key)}
                  name={sourceTitleField(s.key)}
                  label="Title of the page (optional)"
                  hint="Read from the page automatically when it can be copied."
                  defaultValue={s.title}
                />
                <TextArea
                  id={sourceTextField(s.key)}
                  name={sourceTextField(s.key)}
                  label="Lines from the page that contain the quotes (optional)"
                  hint="Leave empty to let the Studio copy the page. If you paste here, your text is used instead."
                  rows={6}
                />
              </details>
            ))}
          </StudioForm>
        </section>
      ) : (
        <>
          {remaining.length > 1 ? (
            <section aria-labelledby="import-all-title" className="mb-10" data-testid="import-all">
              <h2 id="import-all-title" className="mb-2 text-2xl font-semibold">
                Import all prepared profiles
              </h2>
              <p className="mb-3 max-w-prose text-ink-secondary">
                Creates each profile you tick as a draft, with its source and claims, in one go. The
                rules are the same as one at a time: the Studio copies each maker’s page and checks
                every quote word for word, you become the author, and another editor reviews every
                claim. A profile that fails is named with the reason, and the others still import.
              </p>
              <StudioForm
                action={importAllPrepared}
                submitLabel={`Import ${remaining.length === PREPARED_PROFILES.length ? "all" : "the ticked"} as drafts`}
                className="max-w-3xl"
                testId="import-all-form"
              >
                <fieldset className="mb-4">
                  <legend className="mb-2 font-semibold">Profiles to import</legend>
                  <ul className="space-y-3">
                    {remaining.map((p, i) => (
                      <li key={p.entity.slug} className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          id={`${BULK_PROFILES_FIELD}-${i}`}
                          name={BULK_PROFILES_FIELD}
                          value={p.entity.slug}
                          defaultChecked
                          className="mt-1 h-5 w-5"
                        />
                        <span>
                          <label htmlFor={`${BULK_PROFILES_FIELD}-${i}`} className="font-medium">
                            {p.entity.canonical_name}
                          </label>{" "}
                          <span className="text-ink-secondary">· {p.claims.length} claims · check: </span>
                          {p.sources.map((s, j) => (
                            <span key={s.key}>
                              {j > 0 ? ", " : null}
                              <a href={s.url} className="underline" rel="noopener noreferrer" target="_blank">
                                {s.publisher}’s page<span className="sr-only"> for {p.entity.canonical_name} (opens in a new tab)</span>
                              </a>
                            </span>
                          ))}
                          {" · "}
                          <Link href={`/studio/import?profile=${p.entity.slug}`}>see its quotes</Link>
                        </span>
                      </li>
                    ))}
                  </ul>
                </fieldset>
                <CheckboxField
                  id={BULK_CONFIRM_FIELD}
                  name={BULK_CONFIRM_FIELD}
                  label="I opened every page above and found each profile’s quotes on it."
                  hint="Recorded with your name, as for a single import. “See its quotes” lists the quotes for each profile."
                />
                <TextField
                  id={BULK_CHECKED_ON_FIELD}
                  name={BULK_CHECKED_ON_FIELD}
                  type="date"
                  label="Date you checked the pages"
                  defaultValue={todayIso()}
                  required
                />
              </StudioForm>
            </section>
          ) : null}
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
                    {existingSlugs.includes(p.entity.slug) ? " · already in the Studio" : ""}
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
              title and the lines that contain its quotes, because the Studio copies pages only for
              the prepared profiles.
            </p>
            <StudioForm
              action={importProfile}
              submitLabel="Import as a draft"
              className="max-w-3xl"
              testId="import-file-form"
            >
              <TextArea id={FILE_FIELD} name="file" label="Profile file (JSON)" rows={14} />
              <CheckboxField
                id={`${CONFIRM_FIELD}-file`}
                name={CONFIRM_FIELD}
                label="I opened every source in the file and found each quote on it."
              />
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
