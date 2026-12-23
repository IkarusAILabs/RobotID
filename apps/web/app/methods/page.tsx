import type { Metadata } from "next";
import {
  ClassificationTierChip,
  CLASSIFICATION_TIERS,
  EVIDENCE_CLASSES,
  EvidenceClassChip,
  evidenceClassText,
  FictionBanner,
  MATURITY_LEVELS,
  MaturityLabel,
} from "@platform/ui";
import { TrustPage } from "../../components/TrustPage";
import { propertyLabel } from "../../lib/profile/properties";
import { AUTONOMY_MODES } from "../../lib/profile/autonomy";
import { SOURCE_TYPES, STATE_LINKED_ABOUT } from "../../lib/profile/source-types";
import { REVERIFY_DEFAULT_MONTHS, scheduleGroups } from "../../lib/profile/reverification";

export const metadata: Metadata = { title: "Methods and evidence standards" };

export default function MethodsPage() {
  return (
    <TrustPage
      title="Methods and evidence standards"
      intro={
        <p>
          How we will label maturity, evidence and speculative concepts. The labels below are the
          adopted vocabulary; the detailed standards are still being written.
        </p>
      }
      sections={[
        {
          id: "maturity",
          heading: "Maturity labels",
          body: (
            <>
              <p>Every robot and claim will carry one of three maturity labels.</p>
              <ul className="flex flex-wrap gap-2" aria-label="Maturity labels">
                {MATURITY_LEVELS.map((m) => (
                  <li key={m}>
                    <MaturityLabel maturity={m} />
                  </li>
                ))}
              </ul>
            </>
          ),
        },
        {
          id: "evidence-classes",
          heading: "Evidence classes",
          body: (
            <>
              <p>
                Evidence classes describe where a claim comes from. They are not a score and are
                not a safety rating.
              </p>
              <dl className="space-y-2">
                {EVIDENCE_CLASSES.map((c) => (
                  <div key={c} className="flex flex-wrap items-center gap-x-3">
                    <dt>
                      <EvidenceClassChip evidenceClass={c} />
                    </dt>
                    <dd className="m-0">{`${evidenceClassText[c].name}: ${evidenceClassText[c].description}.`}</dd>
                  </div>
                ))}
              </dl>
            </>
          ),
        },
        {
          id: "source-types",
          heading: "Kinds of source",
          body: (
            <>
              <p>
                Each claim also says what kind of source it quotes, so you can weigh it. The kind describes the source; it
                does not say whether the claim is true.
              </p>
              <dl className="space-y-2">
                {SOURCE_TYPES.map((t) => (
                  <div key={t.code}>
                    <dt className="font-semibold">{t.name}</dt>
                    <dd className="m-0">{t.about}</dd>
                  </div>
                ))}
                <div>
                  <dt className="font-semibold">State-linked media</dt>
                  <dd className="m-0">An extra mark on any of these. {STATE_LINKED_ABOUT}</dd>
                </div>
              </dl>
            </>
          ),
        },
        {
          id: "autonomy",
          heading: "Autonomy and human role",
          body: (
            <>
              <p>
                We never give a robot one autonomy label. Editors assess each use separately, record who supervises the
                robot, and say when people operate it remotely or when it was only seen in a demonstration. They choose
                the lowest step the evidence fully supports, and a maker’s marketing words do not decide it.
              </p>
              <dl className="space-y-2">
                {AUTONOMY_MODES.map((m) => (
                  <div key={m.code}>
                    <dt className="font-semibold">{m.name}</dt>
                    <dd className="m-0">{m.about}</dd>
                  </div>
                ))}
              </dl>
              <p>These definitions are a draft and may change before the public release.</p>
            </>
          ),
        },
        {
          id: "re-verification",
          heading: "Dates and re-verification",
          body: (
            <>
              <p>
                Every claim shows when an editor last checked it against its source. From that date,
                each claim is due to be checked again after a set time that depends on what it is
                about. Things that change quickly, such as where a robot is used, are checked
                sooner. When a check is overdue the claim says “Due for re-verification” until it
                has been checked and the profile republished. Re-checks go through the same review
                as any change.
              </p>
              <table className="my-4">
                <caption className="text-left font-semibold mb-2">Re-verification schedule (draft)</caption>
                <thead>
                  <tr>
                    <th scope="col" className="text-left pr-6">Checked again after</th>
                    <th scope="col" className="text-left">Kinds of claim</th>
                  </tr>
                </thead>
                <tbody>
                  {scheduleGroups().map((g) => (
                    <tr key={g.months}>
                      <td className="pr-6 align-top">{g.months} months</td>
                      <td>{g.properties.map(propertyLabel).join(", ")}</td>
                    </tr>
                  ))}
                  <tr>
                    <td className="pr-6 align-top">{REVERIFY_DEFAULT_MONTHS} months</td>
                    <td>Anything else</td>
                  </tr>
                </tbody>
              </table>
              <p>This schedule is a draft and may change before the public release.</p>
            </>
          ),
        },
        {
          id: "futures-and-concepts",
          heading: "How we label futures and concepts",
          body: (
            <>
              <p>
                Speculative concepts are fictional. Every view of a concept carries this notice:
              </p>
              <FictionBanner />
              <p>Each element of a concept is labelled with one of five tiers.</p>
              <ul className="flex flex-wrap gap-2" aria-label="Classification tiers">
                {CLASSIFICATION_TIERS.map((t) => (
                  <li key={t}>
                    <ClassificationTierChip tier={t} />
                  </li>
                ))}
              </ul>
            </>
          ),
        },
        {
          id: "glossary",
          heading: "Glossary",
          body: <p>The glossary has not been written yet.</p>,
        },
      ]}
    />
  );
}
