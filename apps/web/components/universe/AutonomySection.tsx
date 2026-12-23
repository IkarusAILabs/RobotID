import Link from "next/link";
import { contextName, modeName, supervisionName, type AutonomyAssessment } from "../../lib/profile/autonomy";
import { propertyLabel } from "../../lib/profile/properties";

/** EVD-05: how much the robot does by itself, per context, never as one label for the whole robot. */
export function AutonomySection({
  assessments,
  claims,
}: {
  assessments: readonly AutonomyAssessment[];
  claims: readonly { id: string; property: string }[];
}) {
  return (
    <section aria-labelledby="autonomy-title" className="mb-8" data-testid="profile-autonomy">
      <h2 id="autonomy-title" className="mb-2 text-2xl font-semibold">
        Autonomy and human role
      </h2>
      <p className="mb-4 max-w-prose text-ink-secondary">
        How much the robot does by itself depends on where and how it is used, so each use is assessed separately by our
        editors. <Link href="/methods#autonomy">How we assess autonomy</Link>.
      </p>
      {assessments.length === 0 ? (
        <p className="max-w-prose">Our editors have not assessed the autonomy of this robot yet.</p>
      ) : (
        <ul className="grid gap-4">
          {assessments.map((a) => {
            const evidence = claims.filter((c) => a.claimIds.includes(c.id));
            return (
              <li key={a.id} className="rounded-lg border border-subtle bg-surface p-4">
                <h3 className="text-lg font-semibold">{contextName(a)}</h3>
                <p className="mb-2 text-xl">{modeName(a.mode)}</p>
                <ul className="mb-2 list-disc pl-6">
                  {a.domain ? <li>Works within: {a.domain}</li> : null}
                  <li>{supervisionName(a.supervision)}</li>
                  {a.teleoperationDisclosed ? (
                    <li>
                      <strong>Teleoperation reported</strong>: a source says people operate it remotely at least some of the
                      time.
                    </li>
                  ) : null}
                  {a.demonstrationOnly ? (
                    <li>
                      <strong>Demonstration only</strong>: seen in demonstrations, not in everyday use.
                    </li>
                  ) : null}
                </ul>
                <p className="max-w-prose">Why we say this: {a.rationale}</p>
                {evidence.length > 0 ? (
                  <p className="mt-2 text-sm">
                    Evidence:{" "}
                    {evidence.map((c, i) => (
                      <span key={c.id}>
                        {i > 0 ? ", " : ""}
                        <a href={`#claim-${c.id}`}>{propertyLabel(c.property)}</a>
                      </span>
                    ))}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
