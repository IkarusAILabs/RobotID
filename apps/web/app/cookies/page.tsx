import type { Metadata } from "next";
import Link from "next/link";
import { TrustPage } from "../../components/TrustPage";
import { BROWSER_STORAGE } from "../../lib/storage-inventory";

export const metadata: Metadata = { title: "Cookies and browser storage" };

export default function CookiesPage() {
  return (
    <TrustPage
      policy="cookies"
      title="Cookies and browser storage"
      intro={<p>Everything this site keeps in your browser, why, and for how long.</p>}
      sections={[
        {
          heading: "What we do not use",
          body: (
            <p>
              There are no advertising cookies, no analytics cookies and no tracking scripts from other companies. Our
              pages load everything from this site and from the database service that runs it.
            </p>
          ),
        },
        {
          id: "list",
          heading: "What we keep",
          body: (
            <>
              <p>
                Most of this is only used if you create an account or sign in. You can also clear all of it in your
                browser&apos;s settings.
              </p>
              <ul className="grid gap-4" data-testid="storage-list">
                {BROWSER_STORAGE.map((s) => (
                  <li key={s.name} className="rounded-lg border border-subtle bg-surface p-4">
                    <h3 className="break-all font-mono text-base font-semibold">{s.name}</h3>
                    <p className="mb-2 text-sm text-ink-secondary">{s.kind}</p>
                    <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
                      <dt className="font-medium">Set</dt>
                      <dd className="m-0">{s.when}</dd>
                      <dt className="font-medium">Why</dt>
                      <dd className="m-0">{s.purpose}</dd>
                      <dt className="font-medium">Holds</dt>
                      <dd className="m-0">{s.holds}</dd>
                      <dt className="font-medium">Lasts</dt>
                      <dd className="m-0">{s.duration}</dd>
                      <dt className="font-medium">To remove it</dt>
                      <dd className="m-0">{s.remove}</dd>
                    </dl>
                  </li>
                ))}
              </ul>
            </>
          ),
        },
        {
          heading: "If this changes",
          body: (
            <p>
              If we ever want to use something that needs your agreement, we will ask first, and saying no will be as easy
              as saying yes. The <Link href="/privacy">privacy notice</Link> explains what we store on our side.
            </p>
          ),
        },
      ]}
    />
  );
}
