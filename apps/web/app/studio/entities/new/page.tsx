import type { Metadata } from "next";
import { EntityFields } from "../../../../components/studio/EntityFields";
import { StudioChrome, StudioNotConfigured } from "../../../../components/studio/StudioChrome";
import { StudioForm } from "../../../../components/studio/StudioForm";
import { SelectField } from "../../../../components/studio/fields";
import { requireStudio } from "../../../../lib/auth/studio";
import { ENTITY_KINDS } from "../../../../lib/studio/vocab";
import { createEntity } from "../actions";

export const metadata: Metadata = { title: "New profile · Studio", robots: { index: false, follow: false } };

/** ST-03 create an evidence profile (draft). */
export default async function NewEntityPage() {
  const ctx = await requireStudio("/studio/entities/new");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="New profile" />;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/entities">
      <h1 className="mb-2 text-3xl font-semibold">New profile</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        A profile starts as a draft that only staff can see. You add claims with quotes from
        sources next; another editor reviews them before anything is published.
      </p>
      <StudioForm action={createEntity} submitLabel="Create draft profile" className="max-w-2xl" testId="new-entity">
        <SelectField id="entity-kind" name="kind" label="Kind" defaultValue="robot"
          options={ENTITY_KINDS.map((k) => ({ value: k.code, label: k.name }))} />
        <EntityFields />
      </StudioForm>
    </StudioChrome>
  );
}
