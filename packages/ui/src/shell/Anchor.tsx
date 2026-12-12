import type { ShellLinkProps } from "./types";

/** Default link: a plain anchor. Apps can pass a router-aware component instead. */
export function Anchor({ href, className, children, ...rest }: ShellLinkProps) {
  return (
    <a href={href} className={className} aria-current={rest["aria-current"]}>
      {children}
    </a>
  );
}
