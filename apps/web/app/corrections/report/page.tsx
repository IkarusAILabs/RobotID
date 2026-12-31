import type { Metadata } from "next";
import Link from "next/link";
import { SelectField, TextArea, TextField } from "../../../components/studio/fields";
import { StudioForm } from "../../../components/studio/StudioForm";
import { loadPublishedProfiles } from "../../../lib/published-profiles";
import { reportError } from "./actions";

export const metadata: Metadata = {
  title: "Report an error",
  description: "Tell our editors about an error in a robot profile or anywhere on the site.",
  robots: { index: false, follow: true },
};

/** Report an error (IA "Report an error"; DL38): goes to editors only, never shown publicly. */
export default async function ReportErrorPage({ searchParams }: { searchParams: Promise<{ profile?: string }> }) {
  const { profile } = await searchParams;
  const loaded = await loadPublishedProfiles();
  const profiles = (loaded.kind === "ok" ? loaded.profiles : [])
    .map((p) => ({ value: p.slug, label: p.name }))
    .sort((a, b) => a.label.localeCompare(b.label, "en-GB"));
  const preselected = profiles.some((p) => p.value === profile) ? profile : undefined;

  return (
    <div className="max-w-prose">
      <p className="mb-2 text-sm">
        <Link href="/corrections">Corrections log</Link>
      </p>
      <h1 className="mb-3 text-3xl font-semibold">Report an error</h1>
      <p className="mb-3 text-lg">
        Seen something wrong: a figure, a date, a quote, a broken page? Tell our editors. They check every report
        against the sources, and corrections are listed in the public <Link href="/corrections">corrections log</Link>.
      </p>
      <p className="mb-3">
        Do you make one of these robots, or know of a public safety certificate or declaration for it? Choose the robot and
        give the address of the document. Our editors check it like any other source.
      </p>
      <p className="mb-6 text-ink-secondary">
        Your report goes to our editors only and is never shown publicly. We don&apos;t ask for your name or email.
        If you are signed in, the report is linked to your account so we can see it came from you; we can&apos;t
        reply to reports yet. Please don&apos;t include personal details.
      </p>
      <StudioForm action={reportError} submitLabel="Send report" testId="report-form">
        <SelectField id="report-profile" name="profile" label="What is the error about?" defaultValue={preselected ?? "site"}
          options={[...profiles, { value: "site", label: "Something else on the site" }]} />
        <TextField id="report-page" name="page" label="Which page (optional)"
          hint="The part of the address after the site name, e.g. /ready/work." />
        <TextArea id="report-body" name="body" rows={5} label="What is wrong, and how do you know?"
          hint="If you have a source that shows the right information, give its address." />
        <div className="hidden" aria-hidden="true">
          <label htmlFor="report-website">Leave this empty</label>
          <input id="report-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>
      </StudioForm>
    </div>
  );
}
