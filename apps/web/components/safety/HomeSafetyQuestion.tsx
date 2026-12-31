import Link from "next/link";
import { HOME_SAFETY_PATH, HOME_SAFETY_QUESTION, HOME_SAFETY_SHORT_ANSWER } from "../../lib/readiness/home-question";

/** The question we most want readers to be able to answer, with its short answer and the guide. */
export function HomeSafetyQuestion({ id, eyebrow = "The question we start from" }: { id: string; eyebrow?: string }) {
  return (
    <section aria-labelledby={id} className="ds-card ds-card--amber mb-12" data-testid="home-safety-question">
      <p className="ds-eyebrow ds-eyebrow--amber">{eyebrow}</p>
      <h2 id={id} className="ds-title">
        {HOME_SAFETY_QUESTION}
      </h2>
      <p className="ds-lede">{HOME_SAFETY_SHORT_ANSWER}</p>
      <p>
        <Link href={HOME_SAFETY_PATH} className="ds-btn ds-btn--amber">
          Five things to check first
        </Link>
      </p>
    </section>
  );
}
