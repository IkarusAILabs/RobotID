import { Fragment } from "react";
import type { DraftSection, Inline } from "../../lib/readiness/members";

function Text({ parts }: { parts: readonly Inline[] }) {
  return (
    <>
      {parts.map((x, i) =>
        typeof x === "string" ? (
          <Fragment key={i}>{x}</Fragment>
        ) : (
          <a key={i} href={x.href} rel="noopener noreferrer">
            {x.text}
          </a>
        ),
      )}
    </>
  );
}

/** Renders draft readiness sections. Review notes are shown to staff only (showNotes). */
export function DraftBlocks({ sections, showNotes }: { sections: readonly DraftSection[]; showNotes: boolean }) {
  return (
    <div className="max-w-prose space-y-8">
      {sections.map((s) => (
        <section key={s.id} aria-labelledby={`draft-${s.id}`}>
          <h2 id={`draft-${s.id}`} className="mb-3 text-2xl font-semibold">
            {s.heading}
          </h2>
          <div className="space-y-3">
            {s.blocks.map((b, i) =>
              b.kind === "p" ? (
                <p key={i}>
                  <Text parts={b.content} />
                </p>
              ) : b.kind === "ul" ? (
                <ul key={i} className="list-disc space-y-1 pl-6">
                  {b.items.map((item, j) => (
                    <li key={j}>
                      <Text parts={item} />
                    </li>
                  ))}
                </ul>
              ) : showNotes ? (
                <aside key={i} className="border-l-4 border-subtle bg-surface p-3 text-sm" aria-label="Review note">
                  <strong>Review note:</strong> {b.text}
                </aside>
              ) : null,
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
