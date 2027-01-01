import type { CompanyDocument } from "../../lib/marketplace/submission";
import { countryName } from "../../lib/marketplace/countries";
import { Address, Fact } from "./SolutionView";

/** The company as a listing shows it: its own words, as they were when it was submitted. */
export function CompanyText({ company: c }: { company: CompanyDocument }) {
  return (
    <dl className="max-w-prose" data-testid="listing-company">
      <Fact label="Company">{c.name}</Fact>
      <Fact label="What it does">{c.summary}</Fact>
      <Fact label="Description">{c.description}</Fact>
      <Fact label="Where">{[c.town, c.countryCode ? countryName(c.countryCode) : ""].filter(Boolean).join(", ")}</Fact>
      <Fact label="Website">
        <Address url={c.websiteUrl} />
      </Fact>
    </dl>
  );
}
