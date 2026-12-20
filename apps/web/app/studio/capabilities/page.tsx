import type { Metadata } from "next";
import Link from "next/link";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { StudioForm } from "../../../components/studio/StudioForm";
import { TextArea, TextField } from "../../../components/studio/fields";
import { card, notice } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import { parseCapabilityClasses } from "../../../lib/studio/capabilities";
import { saveCapabilityClass } from "./actions";

export const metadata: Metadata = {
  title: "Capability classes · Studio",
  robots: { index: false, follow: false },
};

/** EP-17: the vocabulary that groups capability claims on the public Connections page. */
export default async function CapabilityClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ done?: string }>;
}) {
  const ctx = await requireStudio("/studio/capabilities");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Capability classes" />;
  const { done } = await searchParams;
  const { data, error } = await ctx.supabase.rpc("studio_capability_nodes");
  const classes = parseCapabilityClasses(data);
  const canManage = ctx.role === "senior_editor" || ctx.admin;

  return (
    <StudioChrome
      role={ctx.role}
      admin={ctx.admin}
      email={ctx.email}
      current="/studio/capabilities"
    >
      <h1 className="mb-2 text-3xl font-semibold">Capability classes</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Classes group capability claims on the public{" "}
        <Link href="/universe/connections" className="underline">
          Connections
        </Link>{" "}
        page. On a draft profile, give each capability claim a class; the robot appears under it
        once that version is published. Classes describe kinds of ability, never how good a robot
        is.
      </p>
      {done === "saved" ? (
        <p className={notice} role="status">
          Capability class saved.
        </p>
      ) : null}
      {error ? (
        <p className={notice}>The classes could not be loaded. Reload the page to try again.</p>
      ) : (
        <ul className="mb-8 grid max-w-3xl gap-3" data-testid="capability-classes">
          {classes.map((c) => (
            <li key={c.slug} className={card}>
              <h2 className="text-lg font-semibold">{c.name}</h2>
              <p className="text-sm text-ink-secondary">
                {c.slug} · used by {c.claims} {c.claims === 1 ? "claim" : "claims"}
              </p>
              <p className="mt-1">{c.description}</p>
            </li>
          ))}
        </ul>
      )}
      {canManage ? (
        <section aria-labelledby="capability-add">
          <h2 id="capability-add" className="mb-2 text-2xl font-semibold">
            Add or rename a class
          </h2>
          <p className="mb-3 max-w-prose text-ink-secondary">
            To rename a class, give its existing short name with the new name and description.
          </p>
          <StudioForm
            action={saveCapabilityClass}
            submitLabel="Save class"
            className="max-w-2xl"
            testId="capability-form"
          >
            <TextField
              id="capability-slug"
              name="slug"
              label="Short name"
              hint="For example farm-work."
              required
            />
            <TextField
              id="capability-name"
              name="name"
              label="Name"
              hint="As readers see it, for example Farm work."
              required
            />
            <TextArea id="capability-description" name="description" label="Description" rows={3} />
          </StudioForm>
        </section>
      ) : (
        <p className="text-ink-secondary">Only a senior editor can add or rename classes.</p>
      )}
    </StudioChrome>
  );
}
