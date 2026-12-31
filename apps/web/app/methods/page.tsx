import type { Metadata } from "next";
import Link from "next/link";
import {
  brand,
  ClassificationTierChip,
  CLASSIFICATION_TIERS,
  EVIDENCE_CLASSES,
  EvidenceClassChip,
  evidenceClassText,
  FictionBanner,
  MATURITY_LEVELS,
  MaturityLabel,
  maturityText,
  tierText,
} from "@platform/ui";
import { TrustPage } from "../../components/TrustPage";
import { TIER_GUIDE } from "../../lib/dreams/labels";
import { propertyLabel } from "../../lib/profile/properties";
import { AUTONOMY_MODES } from "../../lib/profile/autonomy";
import { CLAIM_LABELS, CONFIDENCE_BANDS, GLOSSARY, statusesFor } from "../../lib/profile/method-rules";
import { SOURCE_TYPES, STATE_LINKED_ABOUT } from "../../lib/profile/source-types";
import { HOME_SAFETY_PATH } from "../../lib/readiness/home-question";
import { REVERIFY_DEFAULT_MONTHS, scheduleGroups } from "../../lib/profile/reverification";

export const metadata: Metadata = { title: "Methods and evidence standards" };

export default function MethodsPage() {
  return (
    <TrustPage
      policy="methods"
      title="Methods and evidence standards"
      intro={
        <p>
          How we check what we publish about robots, and what the labels on each profile mean.
        </p>
      }
      sections={[
        {
          id: "how-we-check",
          heading: "How a profile is checked",
          body: (
            <ol className="list-decimal space-y-2 pl-6">
              <li>An editor reads a source, and the site keeps a copy of the text as it was that day.</li>
              <li>
                Every claim quotes its source. The site refuses a quote that is not in the saved text word for word.
              </li>
              <li>A second editor checks each claim. Nobody can approve a claim they wrote.</li>
              <li>The whole profile is reviewed again before it is published.</li>
              <li>
                A published version is never edited. A change makes a new version, and the profile lists what changed.
                Mistakes go in the <Link href="/corrections">corrections log</Link>.
              </li>
            </ol>
          ),
        },
        {
          id: "maturity",
          heading: "Maturity labels",
          body: (
            <>
              <p>
                A maturity label says how far a robot has come, not how good or safe it is. It follows from the
                deployment status our editors record.
              </p>
              <ul className="flex flex-wrap gap-2" aria-label="Maturity labels">
                {MATURITY_LEVELS.map((m) => (
                  <li key={m}>
                    <MaturityLabel maturity={m} />
                  </li>
                ))}
              </ul>
              <table className="my-4">
                <caption className="text-left font-semibold mb-2">Which status gives which label</caption>
                <thead>
                  <tr>
                    <th scope="col" className="text-left pr-6">Label</th>
                    <th scope="col" className="text-left">Deployment status</th>
                  </tr>
                </thead>
                <tbody>
                  {MATURITY_LEVELS.map((m) => (
                    <tr key={m}>
                      <th scope="row" className="pr-6 text-left align-top font-normal">{maturityText[m]}</th>
                      <td>{statusesFor(m)}</td>
                    </tr>
                  ))}
                  <tr>
                    <th scope="row" className="pr-6 text-left align-top font-normal">Set by an editor</th>
                    <td>{statusesFor(null)}</td>
                  </tr>
                </tbody>
              </table>
              <p>
                A discontinued robot keeps the label Existing, because it was on sale or in use, and the profile says it is
                discontinued. An editor can choose a different label only by recording a reason, which is reviewed with the
                profile.
              </p>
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
          id: "confidence",
          heading: "Confidence and other labels",
          body: (
            <>
              <p>
                Confidence says how well the source supports the claim. It is our editors’ judgement, not a measurement,
                and a second editor checks it.
              </p>
              <dl className="space-y-2">
                {CONFIDENCE_BANDS.map((b) => (
                  <div key={b.name}>
                    <dt className="font-semibold">{b.name}</dt>
                    <dd className="m-0">{b.about}</dd>
                  </div>
                ))}
              </dl>
              <p>A claim can also carry one of these labels. The last three are for what a robot can do.</p>
              <dl className="space-y-2">
                {CLAIM_LABELS.map((l) => (
                  <div key={l.name}>
                    <dt className="font-semibold">{l.name}</dt>
                    <dd className="m-0">{l.about}</dd>
                  </div>
                ))}
              </dl>
            </>
          ),
        },
        {
          id: "conflicting-values",
          heading: "When values differ",
          body: (
            <p>
              Sources sometimes give different values for the same measurement, such as a robot’s payload or top speed.
              When more than one is published, the profile shows them side by side with their sources and dates. We do not
              average them or pick a winner. Values that match after converting units are not marked as different. Two
              values can also differ because they were measured in different conditions, so read each quote.
            </p>
          ),
        },
        {
          id: "safety-standards",
          heading: "Safety standards",
          body: (
            <>
              <p>
                Each robot page has a section for safety standards, certificates and declarations. We quote the public
                document and say who made the statement: the maker, or a source independent of the maker.
              </p>
              <p>
                We do not test robots, and we never call one compliant or not compliant. When we have recorded nothing, we
                say that it is a gap in our record. For the same reason, we leave safety standards out of side-by-side
                comparisons. Makers can send us the address of a public document, and it is checked like any other source.
              </p>
              <p>
                <Link href={HOME_SAFETY_PATH}>What marks and standards can and cannot tell you</Link>
              </p>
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
          heading: "How we label futures and fiction",
          body: (
            <>
              <p>
                The machines in <Link href="/dreams-nightmares">{brand.dnModuleName}</Link> do not exist. We
                invent them to explore where robotics could lead, and every view of one carries this notice:
              </p>
              <FictionBanner />
              <p>
                The notice is also in the caption of every image and in the picture that appears when someone shares a
                link. Captions say whether an AI tool made the image.
              </p>
              <h3 className="text-xl font-semibold">Five labels, from real to invented</h3>
              <p>
                A fictional machine can still be built on real science. So each part of a concept has one of five
                labels, which tells you how close that part is to something real.
              </p>
              <dl className="space-y-4" data-testid="tier-guide">
                {CLASSIFICATION_TIERS.map((t) => (
                  <div key={t}>
                    <dt className="font-semibold">
                      <ClassificationTierChip tier={t} /> <span aria-hidden="true">{tierText[t].name}</span>
                    </dt>
                    <dd className="m-0 mt-1">
                      {TIER_GUIDE[t].meaning} {TIER_GUIDE[t].rule}
                    </dd>
                  </div>
                ))}
              </dl>
              <h3 className="text-xl font-semibold">What a label does not say</h3>
              <ul className="list-disc space-y-2 pl-6">
                <li>
                  It is about one part, not the whole machine. Real parts do not make a concept real, or likely.
                </li>
                <li>It does not say when something will happen, or whether it should.</li>
                <li>
                  It is not one of the labels on a real robot. Those rest on evidence about that robot, and a concept
                  never gets them.
                </li>
              </ul>
              <h3 className="text-xl font-semibold">Dream, Nightmare and Dual use</h3>
              <p>
                Each concept is told in three ways: how it could help, how it could harm, and how the same design can do
                both. These are stories, not predictions. The harmful one always comes with safeguards, and says who can
                act on them.
              </p>
            </>
          ),
        },
        {
          id: "glossary",
          heading: "Glossary",
          body: (
            <dl className="space-y-2">
              {GLOSSARY.map((g) => (
                <div key={g.term}>
                  <dt className="font-semibold">{g.term}</dt>
                  <dd className="m-0">{g.meaning}</dd>
                </div>
              ))}
            </dl>
          ),
        },
      ]}
    />
  );
}
