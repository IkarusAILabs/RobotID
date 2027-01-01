import type { Assurance } from "../../lib/marketplace/assurance";
import type { CompanyDocument } from "../../lib/marketplace/submission";
import { countryName } from "../../lib/marketplace/countries";
import { FrameworkClaims } from "./ClaimParts";
import { Address, Fact } from "./SolutionView";

/** The company as a listing shows it: its own words, as they were when it was submitted. */
export function CompanyText({ company: c, assurance }: { company: CompanyDocument; assurance: Assurance }) {
  return (
    <div className="max-w-prose" data-testid="listing-company">
      <dl>
        <Fact label="Company">{c.name}</Fact>
        <Fact label="What it does">{c.summary}</Fact>
        <Fact label="Description">{c.description}</Fact>
        <Fact label="Where">{[c.town, c.countryCode ? countryName(c.countryCode) : ""].filter(Boolean).join(", ")}</Fact>
        <Fact label="Website">
          <Address url={c.websiteUrl} />
        </Fact>
      </dl>
      <h3 className="mb-2 mt-6 text-xl font-semibold">Standards for the company itself</h3>
      <p className="mb-3 text-sm text-ink-secondary">These are about how the company works. They say nothing about its products.</p>
      <FrameworkClaims claims={c.claims ?? []} assurance={assurance} empty="Not provided" />
    </div>
  );
}
