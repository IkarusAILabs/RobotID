import type { ComponentType, ReactNode } from "react";

/** Props every link component passed to the shell must accept (e.g. an adapter for next/link). */
export interface ShellLinkProps {
  href: string;
  className?: string | undefined;
  children?: ReactNode;
  "aria-current"?: "page" | undefined;
}

export type LinkComponent = ComponentType<ShellLinkProps>;

export interface NavItem {
  href: string;
  label: string;
}
