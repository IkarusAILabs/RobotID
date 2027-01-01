import type { ReactNode } from "react";

/** What a reader sees for something the company left out. It is never hidden. */
export const MISSING = "Not provided";

/** Empty text, or a list of empty texts, is something the company left out. */
const isEmpty = (v: ReactNode): boolean => (Array.isArray(v) ? v.every(isEmpty) : !v);

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <dt className="font-medium">{label}</dt>
      <dd className="m-0 whitespace-pre-line break-words">{isEmpty(children) ? MISSING : children}</dd>
    </div>
  );
}

/** An address the company typed. The database accepts https only. */
export function Address({ url }: { url: string }) {
  return url.startsWith("https://") ? (
    <a href={url} rel="nofollow noopener noreferrer" className="break-all">
      {url}
    </a>
  ) : (
    <>{MISSING}</>
  );
}
