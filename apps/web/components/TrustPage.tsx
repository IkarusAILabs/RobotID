import type { ReactNode } from "react";
import { POLICIES, policyNote, type PolicyKey } from "../lib/policies";

export interface TrustSection {
  id?: string;
  heading: string;
  body: ReactNode;
}

/**
 * Skeleton for trust pages (screen_map.md §4.8). Every page says at the top whether
 * it is a draft, waiting for review, in force or archived (lib/policies.ts).
 */
export function TrustPage({
  policy,
  title,
  intro,
  sections,
}: {
  policy: PolicyKey;
  title: string;
  intro: ReactNode;
  sections: readonly TrustSection[];
}) {
  const record = POLICIES[policy];
  const note = policyNote(record);
  return (
    <article className="max-w-prose">
      <h1 className="text-3xl font-semibold mb-4">{title}</h1>
      <p
        className="mb-6 rounded-lg border border-subtle bg-sunken p-3 text-sm"
        data-testid="policy-note"
        data-status={record.status}
      >
        <strong>{note.label}</strong> {note.text} Version of {record.version}.
      </p>
      <div className="mb-8 text-lg">{intro}</div>
      {sections.map((section) => (
        <section key={section.heading} id={section.id} aria-labelledby={section.id ? `${section.id}-title` : undefined} className="mb-8">
          <h2 id={section.id ? `${section.id}-title` : undefined} className="text-2xl font-semibold mb-2">
            {section.heading}
          </h2>
          <div className="space-y-3">{section.body}</div>
        </section>
      ))}
    </article>
  );
}
