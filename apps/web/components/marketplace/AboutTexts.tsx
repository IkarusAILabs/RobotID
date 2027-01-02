import Link from "next/link";
import { brand } from "@platform/ui";
import { LABELS } from "../../lib/marketplace/assurance";
import { STAGE_LABELS } from "../../lib/marketplace/solutions";
import type { TrustSection } from "../TrustPage";

/*
 * What About and Methods say about the marketplace, once it is open (ADR-029). While it is closed, both pages
 * show what they showed before. Say only what the code does: each rule here has its decision record (ADR-020
 * to ADR-030). The records "aboutOpen" and "methodsOpen" in lib/policies.ts are the approval of these texts.
 */

/** The start of /about. */
export const ABOUT_SECTIONS: readonly TrustSection[] = [
  {
    id: "what-you-can-do",
    heading: "What you can do here",
    body: (
      <ul className="list-disc space-y-2 pl-6">
        <li>
          <strong>If you need a robot:</strong> search by the problem you have, compare up to three solutions, and write to the company.
          Reading needs no account. Writing to a company does. <Link href="/solutions">Find a solution</Link>
        </li>
        <li>
          <strong>If you build or supply robots:</strong> describe your solution once, in a form that buyers can compare.{" "}
          <Link href="/solutions/for-developers">What listing takes</Link>
        </li>
        <li>
          <strong>If you want to understand robots:</strong> read the <Link href="/universe">robot profiles</Link> that our editors write
          from public sources.
        </li>
      </ul>
    ),
  },
  {
    id: "who-says-what",
    heading: "Who says what",
    body: (
      <>
        <p>
          <strong>A listing is the company’s own description.</strong> Before we publish it, we look the company up in a register and read
          the listing. We do not check that what it says about the product is true.
        </p>
        <p>
          <strong>A robot profile is ours.</strong> Our editors write it and quote a source for every claim. A profile does not mean that
          the maker takes part here, and a listing does not change what our editors write.
        </p>
        <p>
          <Link href="/methods">How we check both</Link>
        </p>
      </>
    ),
  },
  {
    id: "what-we-do-not-do",
    heading: "What we do not do",
    body: (
      <ul className="list-disc space-y-2 pl-6">
        <li>We do not test, certify or approve robots. Nothing here is a safety guarantee or a recommendation.</li>
        <li>We do not sell robots. You agree on everything with the company itself, and no money passes through us.</li>
        <li>We give no scores and name no winners.</li>
        <li>Nobody can pay for a place in the results, for a label, or for a quicker or kinder review.</li>
      </ul>
    ),
  },
  {
    id: "something-wrong",
    heading: "If something is wrong",
    body: (
      <p>
        Open the listing and choose “Report this listing”. You need no account. For a robot profile or any other page,{" "}
        <Link href="/corrections">report an error</Link>.
      </p>
    ),
  },
];

/** About the company behind the site, in place of the section that calls it only a publication. */
export const INDEPENDENCE: TrustSection = {
  id: "independence",
  heading: "Who runs it, funding and independence",
  body: (
    <>
      <p>
        {brand.productName} is operated by {brand.operatorName} A company that lists a solution is not our partner, and we do not speak for
        it. We are not affiliated with, endorsed by or authorised by the makers of the robots in our profiles, unless we say so. Company
        and product names are there to identify them.
      </p>
      <p>
        The named editorial lead, the funding disclosure and the sponsorship policy are not final, so they are not here yet.
      </p>
    </>
  ),
};

/** The start of /methods, before how our own profiles are checked. */
export const METHODS_SECTIONS: readonly TrustSection[] = [
  {
    id: "two-kinds",
    heading: "Two kinds of page",
    body: (
      <>
        <table className="my-4">
          <caption className="mb-2 text-left font-semibold">Listings and robot profiles</caption>
          <thead>
            <tr>
              <td />
              <th scope="col" className="pr-6 text-left">Listing</th>
              <th scope="col" className="text-left">Robot profile</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["Who writes it", "The company", "Our editors"],
              ["What it rests on", "What the company states", "A quoted source for every claim"],
              ["What we check", "The company’s register entry, and the text before it is published", "Every claim, by a second editor"],
              ["Labels", "How far we checked a document", "Where a claim comes from, and how well the source supports it"],
            ].map(([what, listing, profile]) => (
              <tr key={what}>
                <th scope="row" className="pr-6 text-left align-top font-normal">{what}</th>
                <td className="pr-6 align-top">{listing}</td>
                <td className="align-top">{profile}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          The labels of one kind never stand for those of the other. The sections up to “Reports and objections” are about listings. Our
          profiles start at <a href="#how-we-check">How a profile is checked</a>.
        </p>
      </>
    ),
  },
  {
    id: "listings",
    heading: "Before a listing is published",
    body: (
      <>
        <ol className="list-decimal space-y-2 pl-6">
          <li>The company submits its text. From then on, nobody can change that copy, neither the company nor we.</li>
          <li>A moderator looks the company up in a register. The listing says where and when.</li>
          <li>
            The moderator reads the listing: are the required parts there, can a buyer understand it, and does anything in it look misleading?
          </li>
          <li>The moderator publishes it, or asks for changes and gives reasons. Nobody decides about a company they belong to.</li>
        </ol>
        <p>
          A moderator does not see the product and does not check that the description is true. A change to the text is a new version, and
          goes through the same steps.
        </p>
        <p>What a company leaves out is shown as “Not provided”. We do not fill it in or guess.</p>
      </>
    ),
  },
  {
    id: "stages",
    heading: "How far developed a solution is",
    body: (
      <>
        <p>
          Every listing names one stage. The company chooses it. The stages are not equal for a buyer: a concept or a prototype cannot be
          ordered yet, and the listing says so.
        </p>
        <ul className="list-disc space-y-2 pl-6">
          {Object.entries(STAGE_LABELS).map(([code, label]) => (
            <li key={code}>{label}</li>
          ))}
        </ul>
      </>
    ),
  },
  {
    id: "evidence-labels",
    heading: "Standards and cybersecurity",
    body: (
      <>
        <p>
          A company can give us documents for what it states about standards, laws and cybersecurity. A label says how far we have checked
          them. We do not publish the files.
        </p>
        <dl className="space-y-2">
          {(["supplier_declared", "document_supplied", "document_verified", "independently_assessed"] as const).map((code) => (
            <div key={code}>
              <dt className="font-semibold">{LABELS[code]?.name}</dt>
              <dd className="m-0">{LABELS[code]?.means}</dd>
            </div>
          ))}
        </dl>
        <p>
          A check holds for a year at most, and ends sooner when the document expires or what it is about changes.{" "}
          <Link href="/trust">All labels, how we reach them and where they end</Link>
        </p>
      </>
    ),
  },
  {
    id: "commercial",
    heading: "Price, delivery and production",
    body: (
      <p>
        These are the company’s own indications, not an offer and not a promise of delivery. The company can change them at any time, and we
        do not check them first. Each group shows the day it was last updated, and says when that is more than a year ago. What a company can
        make now, the most it has reached and what it plans are kept apart.
      </p>
    ),
  },
  {
    id: "search-order",
    heading: "The order of search results",
    body: (
      <>
        <ul className="list-disc space-y-2 pl-6">
          <li>Listings with all of your words come first, and each result says how many it has.</li>
          <li>
            A word counts most in the problem and how it is solved, then in what the solution is used for, then in the rest of the
            description, then in names. Repeating a word does not help.
          </li>
          <li>Equal results are in alphabetical order. Nobody can pay for a place.</li>
          <li>
            A filter leaves out listings that do not match. Those that do not say are counted beside the results, and you can show them.
          </li>
        </ul>
        <p>
          The search understands English only, and a typing mistake can find nothing. We do not store searches or tell companies about them.
          Like any address, a search can appear in your browser’s history and in server logs.
        </p>
      </>
    ),
  },
  {
    id: "comparing",
    heading: "Comparing solutions",
    body: (
      <p>
        A comparison puts two or three listings side by side and shows only what is in them. It has no score, no winner and no best value.
        When a company does not mention a standard, that does not mean that its product fails it.
      </p>
    ),
  },
  {
    id: "reports",
    heading: "Reports and objections",
    body: (
      <>
        <p>
          Anyone can report a listing, with or without an account, and read our answer. We can remove a listing or suspend a company, and we
          tell the company why.
        </p>
        <p>
          The company can object once to each decision. Somebody who did not take the decision answers. A company can also withdraw a listing
          itself. The address of a listing that has ended stays and says so.
        </p>
      </>
    ),
  },
];
