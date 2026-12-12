import { useId, type ReactNode } from "react";
import { Glyph } from "../labels/glyphs";

export interface ContentNoteProps {
  /** e.g. "About this case". */
  title: string;
  /** Plain statement of the topic. */
  topic: ReactNode;
  /** What the material does NOT contain, stated plainly. */
  doesNotContain?: ReactNode;
  /** e.g. "About 25 minutes". */
  duration?: string;
  /** Heading level for the title; defaults to 2. */
  headingLevel?: 2 | 3 | 4;
  /** Actions (Start / Read a summary first / Skip), equal visual weight. Supplied by the app. */
  children?: ReactNode;
  id?: string;
}

/**
 * Content note (design_system.md §5.9): informational, neutral, a real choice.
 * Not a warning: info glyph, no red, no warning triangle, no timer.
 */
export function ContentNote({
  title,
  topic,
  doesNotContain,
  duration,
  headingLevel = 2,
  children,
  id,
}: ContentNoteProps) {
  const Heading = `h${headingLevel}` as "h2" | "h3" | "h4";
  const autoId = useId();
  const headingId = `${id ?? autoId}-title`;
  return (
    <section className="ds-content-note" id={id} aria-labelledby={headingId}>
      <Heading className="ds-content-note__title" id={headingId} tabIndex={-1}>
        <span className="ds-chip__glyph">
          <Glyph name="info" />
        </span>
        {title}
      </Heading>
      <p className="ds-content-note__text">{topic}</p>
      {doesNotContain ? <p className="ds-content-note__text">{doesNotContain}</p> : null}
      {duration ? <p className="ds-content-note__meta">{duration}</p> : null}
      {children ? <div className="ds-content-note__actions">{children}</div> : null}
    </section>
  );
}
