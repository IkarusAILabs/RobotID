import type { ReactNode } from "react";

export interface TrustSection {
  id?: string;
  heading: string;
  body: ReactNode;
}

/**
 * Skeleton for trust pages (screen_map.md §4.8). Every page says plainly that it is a draft:
 * nothing here is final policy, and nothing is legal advice.
 */
export function TrustPage({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: ReactNode;
  sections: readonly TrustSection[];
}) {
  return (
    <article className="max-w-prose">
      <h1 className="text-3xl font-semibold mb-4">{title}</h1>
      <p
        className="mb-6 rounded-lg border border-subtle bg-sunken p-3 text-sm"
        data-testid="draft-note"
      >
        <strong>Draft.</strong> This page is a placeholder written during the planning stage. Its
        content has not been approved and will change before launch.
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
