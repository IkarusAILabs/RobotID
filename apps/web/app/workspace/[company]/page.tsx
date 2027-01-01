import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudioForm } from "../../../components/studio/StudioForm";
import { SelectField, TextArea, TextField } from "../../../components/studio/fields";
import { WorkspaceChrome, WorkspaceUnavailable } from "../../../components/marketplace/WorkspaceChrome";
import { notice } from "../../../components/ui-classes";
import { countryName, countryOptions } from "../../../lib/marketplace/countries";
import { loadCompany, requireWorkspace } from "../../../lib/marketplace/session";
import type { CompanyProfile } from "../../../lib/marketplace/workspace";
import { saveProfile } from "../actions";

export const metadata: Metadata = { title: "Company profile", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  created: "Your company is set up. Add its details here, and invite others under Members.",
  joined: "You have joined the company.",
  saved: "Saved.",
};

/** /workspace/[company]: the profile. Admins and owners edit it; contributors read it. */
export default async function CompanyPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { company: id } = await params;
  const query = await searchParams;
  const ctx = await requireWorkspace(`/workspace/${encodeURIComponent(id)}`);
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Company profile" />;
  const link = ctx.workspace.companies.find((c) => c.id === id && c.active);
  if (!link) notFound();
  const data = await loadCompany(ctx.supabase, id);
  if (!data) return <WorkspaceUnavailable kind="failed" title="Company profile" />;
  const done = typeof query.done === "string" ? DONE[query.done] : undefined;

  return (
    <WorkspaceChrome email={ctx.email} companies={ctx.workspace.companies} company={link} page="profile">
      <h1 className="mb-2 break-words text-3xl font-semibold">{data.company.name}</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        When you submit a solution, its page shows a copy of the company name, summary, description, website, country and town.
        Changes you make here reach a published page when you submit that solution again. We use the legal name and the
        registration number to find the company in a register. They, and the contact address, are not published.
      </p>
      {done ? (
        <p role="status" className={notice} data-testid="company-done">
          {done}
        </p>
      ) : null}
      {data.role === "contributor" ? <ProfileText company={data.company} /> : <ProfileForm company={data.company} />}
    </WorkspaceChrome>
  );
}

function ProfileForm({ company: c }: { company: CompanyProfile }) {
  return (
    <StudioForm action={saveProfile} submitLabel="Save the profile" testId="company-profile">
      <input type="hidden" name="company" value={c.id} />
      <input type="hidden" name="revision" value={c.revision} />
      <TextField id="name" name="name" label="Company name" defaultValue={c.name} required />
      <TextField id="summary" name="summary" label="Summary" hint="One sentence on what the company does. Up to 300 characters." defaultValue={c.summary} />
      <TextArea id="description" name="description" label="Description" hint="Plain text, up to 4,000 characters." rows={8} defaultValue={c.description} />
      <TextField id="websiteUrl" name="websiteUrl" type="url" label="Website" hint="Starts with https://" defaultValue={c.websiteUrl} />
      <SelectField id="country" name="country" label="Country" options={countryOptions()} defaultValue={c.countryCode} />
      <TextField id="town" name="town" label="Town or city" hint="Do not enter a home address." defaultValue={c.town} />
      <TextField id="legalName" name="legalName" label="Legal name" hint="As in the company register. We need it before you can submit a solution." defaultValue={c.legalName} />
      <TextField id="registrationNumber" name="registrationNumber" label="Company registration number" hint="If the company has one." defaultValue={c.registrationNumber} />
      <TextField id="contactEmail" name="contactEmail" type="email" label="Business contact email" hint="A shared address, such as sales@, is better than a person's own." defaultValue={c.contactEmail} />
    </StudioForm>
  );
}

function ProfileText({ company: c }: { company: CompanyProfile }) {
  const items: [string, string][] = [
    ["Summary", c.summary],
    ["Description", c.description],
    ["Website", c.websiteUrl],
    ["Country", countryName(c.countryCode)],
    ["Town or city", c.town],
    ["Legal name", c.legalName],
    ["Company registration number", c.registrationNumber],
    ["Business contact email", c.contactEmail],
  ];
  return (
    <>
      <p className="mb-4">Contributors can read the profile. Ask an admin or owner to change it.</p>
      <dl className="max-w-prose" data-testid="company-profile-text">
        {items.map(([label, value]) => (
          <div key={label} className="mb-4">
            <dt className="font-medium">{label}</dt>
            <dd className="m-0 whitespace-pre-line break-words">{value || "Not provided"}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
