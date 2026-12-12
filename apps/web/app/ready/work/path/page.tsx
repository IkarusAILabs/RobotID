import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { WORK_PATH } from "../../../../lib/readiness/work-path";
import { pageMetadata } from "../../../../lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "Work and career: the learning path",
  description:
    "Five short lessons on robots and your work: demo or deployment, reading a robot claim, your work as tasks, planning your next step, and where to find support.",
  path: "/ready/work/path",
  siteName: brand.productName,
});

/** RDY-03 Work and career path: overview. Static. */
export default function WorkPathPage() {
  const total = WORK_PATH.reduce((sum, l) => sum + l.minutes, 0);
  return (
    <div className="max-w-prose">
      <p className="mb-2 text-sm">
        <Link href="/ready">Be ready</Link> › <Link href="/ready/work">Work and career</Link>
      </p>
      <h1 className="mb-3 text-4xl font-semibold">Work and career: the learning path</h1>
      <p className="mb-3 text-lg">
        Five short lessons, about {total} minutes in all. Each ends with two questions to help you remember. Nothing is
        stored or scored, and you don&apos;t need an account.
      </p>
      <ol className="space-y-3" data-testid="work-path-lessons">
        {WORK_PATH.map((l, i) => (
          <li key={l.slug} className="rounded-lg border border-subtle bg-surface p-4">
            <p className="text-sm text-ink-secondary">
              Lesson {i + 1} · about {l.minutes} minutes
            </p>
            <h2 className="text-xl font-semibold">
              <Link href={`/ready/work/path/${l.slug}`}>{l.title}</Link>
            </h2>
            <p>{l.summary}</p>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm text-ink-secondary">
        General information, not advice for your situation. Written to our{" "}
        <Link href="/content-policy#readiness">readiness content policy</Link>.
      </p>
    </div>
  );
}
