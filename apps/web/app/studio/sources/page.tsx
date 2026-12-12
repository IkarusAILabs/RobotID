import type { Metadata } from "next";
import { SourceFields } from "../../../components/studio/SourceFields";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { StudioForm } from "../../../components/studio/StudioForm";
import { card, notice } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import { parseStudioSources } from "../../../lib/studio/parse";
import { SOURCE_TIERS } from "../../../lib/studio/vocab";
import { addSourceSnapshot } from "./actions";

export const metadata: Metadata = { title: "Sources · Studio", robots: { index: false, follow: false } };

/** ST-05 sources and snapshots. Staff at aal2 only. */
export default async function SourcesPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const ctx = await requireStudio("/studio/sources");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Sources" />;
  const { done } = await searchParams;

  const { data, error } = await ctx.supabase.rpc("studio_sources");
  const sources = parseStudioSources(data);

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/sources">
      <h1 className="mb-2 text-3xl font-semibold">Sources</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Every claim quotes a source. Record each page you read here, with its text; the text is
        kept as it was when you read it, so quotes can always be checked.
      </p>
      {done === "added" ? (
        <p role="status" className={notice}>
          Source saved.
        </p>
      ) : null}
      {error ? <p className={notice}>The sources could not be loaded. Reload the page to try again.</p> : null}

      <section aria-labelledby="sources-list" className="mb-10">
        <h2 id="sources-list" className="mb-4 text-2xl font-semibold">
          Recorded sources ({sources.length})
        </h2>
        {sources.length === 0 ? <p>No sources yet.</p> : null}
        <ul className="grid gap-4">
          {sources.map((s) => (
            <li key={s.id} className={card}>
              <h3 className="text-lg font-semibold">{s.title || s.url}</h3>
              <p className="text-sm text-ink-secondary">
                {s.publisher ? `${s.publisher} · ` : ""}
                {SOURCE_TIERS.find((t) => t.code === s.tier)?.name ?? s.tier}
              </p>
              <p className="break-all text-sm">
                <a href={s.url} rel="noopener noreferrer" target="_blank">
                  {s.url}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </p>
              <ul className="mt-2 text-sm">
                {s.snapshots.map((ss) => (
                  <li key={ss.id}>
                    Read {ss.retrieved_at.slice(0, 10)} ({ss.fetch_mode === "full" ? "in full" : "summary only"},{" "}
                    {ss.text_length.toLocaleString("en-GB")} characters)
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="add-source">
        <h2 id="add-source" className="mb-4 text-2xl font-semibold">
          Record a source
        </h2>
        <StudioForm action={addSourceSnapshot} submitLabel="Save source" className="max-w-2xl" testId="add-source">
          <SourceFields />
        </StudioForm>
      </section>
    </StudioChrome>
  );
}
