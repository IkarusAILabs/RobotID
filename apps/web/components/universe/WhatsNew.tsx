import Link from "next/link";
import { formatDay } from "../../lib/corrections";
import type { UpkeepEntry } from "../../lib/observatory";
import type { NewRobot } from "../../lib/universe/newest";
import { ProfileCard } from "./ProfileCard";

/** The robots added most recently, as cards with the day each was added. */
export function NewRobots({ robots }: { robots: readonly NewRobot[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Robots added most recently" data-testid="new-robots">
      {robots.map(({ profile, addedOn }) => (
        <li key={profile.slug}>
          <ProfileCard profile={profile} note={`Added ${formatDay(addedOn) ?? addedOn}`} />
        </li>
      ))}
    </ul>
  );
}

/** Updates, corrections and withdrawals, newest first (HOME-03). Facts we recorded, not what is popular. */
export function WhatsChanging({ entries, testId }: { entries: readonly UpkeepEntry[]; testId: string }) {
  return (
    <div className="mt-8 max-w-3xl" data-testid={testId}>
      <h3 className="mb-2 text-xl font-semibold">What&apos;s changing</h3>
      <p className="mb-3 text-ink-secondary">
        Robots whose status or evidence we updated or corrected most recently. It is not a popularity list: we do not count visits.
      </p>
      <ul className="space-y-2">
        {entries.map((u) => (
          <li key={u.key} className="border-b border-subtle pb-2">
            <span className="font-semibold">{u.slug ? <Link href={`/universe/${u.slug}`}>{u.name}</Link> : u.name}</span>,{" "}
            {formatDay(u.day)}. {u.text}
          </li>
        ))}
      </ul>
      <p className="mt-3">
        <Link href="/observatory">Everything that changed</Link>
      </p>
    </div>
  );
}
