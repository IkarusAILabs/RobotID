import { useId, type Ref } from "react";

export interface ErrorSummaryItem {
  /** Fragment link to the field, e.g. "#email". */
  href: string;
  message: string;
}

export interface ErrorSummaryProps {
  /** Defaults to "There is a problem". */
  title?: string;
  /** A sentence about the whole form, shown above the list. */
  message?: string;
  errors?: readonly ErrorSummaryItem[];
  /** The app moves focus here after a failed submit (React 19 ref prop). */
  ref?: Ref<HTMLDivElement>;
  id?: string;
}

/**
 * Error summary (design_system.md §5.24 forms): an alert named by its heading, listing each
 * error as a link to its field. Focusable (tabIndex -1) so the form can move focus to it.
 * Uses a glyph as well as colour.
 */
export function ErrorSummary({ title = "There is a problem", message, errors = [], ref, id }: ErrorSummaryProps) {
  const autoId = useId();
  const titleId = `${id ?? autoId}-title`;
  return (
    <div ref={ref} id={id} tabIndex={-1} role="alert" aria-labelledby={titleId} className="ds-error-summary">
      <h2 id={titleId} className="ds-error-summary__title">
        <span aria-hidden="true">✕ </span>
        {title}
      </h2>
      {message ? <p className="ds-error-summary__message">{message}</p> : null}
      {errors.length > 0 ? (
        <ul className="ds-error-summary__list">
          {errors.map((e) => (
            <li key={`${e.href}:${e.message}`}>
              <a href={e.href}>{e.message}</a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
