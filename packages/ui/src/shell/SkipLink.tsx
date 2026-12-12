export interface SkipLinkProps {
  /** id of the main landmark. Defaults to "main-content". */
  targetId?: string;
  label?: string;
}

/** Skip link (design_system.md §5.1; WCAG 2.4.1): must be the first focusable element. */
export function SkipLink({ targetId = "main-content", label = "Skip to main content" }: SkipLinkProps) {
  return (
    <a className="ds-skip-link" href={`#${targetId}`}>
      {label}
    </a>
  );
}
