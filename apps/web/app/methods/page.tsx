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
          id: "re-verification",
          heading: "Dates and re-verification",
          body: (
            <p>
              Every claim will show when it was last verified. The re-verification schedule (6, 12
              or 36 months depending on the kind of claim) is a draft.
            </p>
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
