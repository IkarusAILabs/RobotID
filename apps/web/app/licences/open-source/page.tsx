import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { parseOpenSource } from "../../../lib/licences/open-source";

export const metadata: Metadata = {
  title: "Open-source software",
  description: "The open-source software this site is built with, and its licences.",
};

/** Never made for one reader. The list only changes with a build: it comes from the list tools/open-source-notices.mjs writes just before it (TRU-06). */
export const dynamic = "force-static";

export default async function OpenSourcePage() {
  const packages = parseOpenSource(
    await readFile(join(process.cwd(), "generated/open-source.json"), "utf8").catch(() => null),
  );
  return (
    <article className="max-w-prose">
      <p className="mb-2 text-sm">
        <Link href="/licences">Licences and attributions</Link> › Open-source software
      </p>
      <h1 className="mb-4 text-3xl font-semibold">Open-source software</h1>
      {packages.length === 0 ? (
        <p data-testid="open-source-empty">The list is not available on this copy of the site. It is made when the site is built.</p>
      ) : (
        <>
          <p className="mb-3 text-lg">
            This site is built with the work of many open-source authors. Thank you to all of them.
          </p>
          <p className="mb-6">
            <a href="/licences/open-source.txt">Read every licence and notice (text file)</a>
          </p>
          <h2 className="mb-3 text-2xl font-semibold">Packages ({packages.length})</h2>
          <ul className="space-y-2" data-testid="open-source-packages">
            {packages.map((p) => (
              <li key={`${p.includedIn ?? ""}>${p.name}@${p.version ?? ""}`} className="break-words border-b border-subtle pb-2">
                <span className="font-semibold">{p.name}</span>
                {p.version ? ` ${p.version}` : ""}: {p.licence ?? "see the text file"}
                {p.includedIn ? <span className="text-ink-secondary"> (included in {p.includedIn})</span> : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}
