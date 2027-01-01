import { REASONS } from "../../lib/marketplace/submission";

/** Why we asked for changes or removed a listing. Shown to the company and to moderators. */
export function RefusalText({ reasons, note }: { reasons: readonly string[]; note: string }) {
  return (
    <>
      <ul className="mb-2 list-disc pl-5">
        {reasons.map((r) => (
          <li key={r}>{REASONS[r] ?? r}</li>
        ))}
      </ul>
      <p className="mb-2 whitespace-pre-line break-words">{note}</p>
    </>
  );
}
