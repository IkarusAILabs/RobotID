# ADR-025: How evidence is supplied, reviewed and shown

**Date:** 2027-01-01 · **Status:** Proposed. Takes effect when the owner merges it
**Related:** [ADR-020](ADR-020-supplier-assurance-model.md), [ADR-021](ADR-021-solutions-drafts-and-locked-copies.md), [ADR-022](ADR-022-what-publishing-a-listing-means.md), [ADR-024](ADR-024-objecting-to-a-decision.md)

## Context
- ADR-020 settled the model: three facts, one label, no score. It left open what exactly a company states, which files it can give, what a reviewer confirms, and how all of it fits a listing whose text is locked.
- Evidence changes after a listing is published. A certificate expires, or a company withdraws it.

## Decision
**Statements**
- About a standard, law or marking a company says what it did: followed it, declared it itself, or had it assessed by another body. It says why this matters for the product and what is covered. "Not applicable" needs a reason as well.
- We keep the list of standards and laws. Each entry says in our words what it covers and whether it is about a product or an organisation. A company can name others.
- One about an organisation, such as ISO 9001 or ISO/IEC 27001, belongs to the company and is shown with the company. The database refuses it for a product, and the reverse. Typing the name of a listed one is refused too. That goes by name, title and number and cannot know every spelling, so a reviewer does not accept one that is in the wrong place.
- For each of sixteen cybersecurity topics there are five answers: implemented, partly, not implemented, not applicable, not disclosed. A topic without an answer is shown as "not provided".
- None of this is required to submit a listing. Once a company states something, the product version is.

**Documents**
- PDF, PNG or JPEG, 8 MB at most, in a private store. The company gives kind, title, issuer, reference, what it covers, and the dates. These are published. The file never is.
- Nothing about a document can be changed afterwards, by anyone. A correction is a new document.
- Withdrawing takes effect at once, also on a published page. The file is deleted. The description stays when a submitted copy named it or somebody reviewed it.
- Members can open their company's files. Evidence reviewers can, only while a copy that is waiting or published names them. Moderators cannot.

**Reviews**
- A reviewer confirms four things for "document verified": that the document is what it says and from whom it says, that it is complete, that its dates are right, and that it covers what the company states. For "independently assessed" also that the issuer is independent of the company, and that it names this product and version. A second reviewer has to say the same.
- Nobody reviews a document of a company they belong to, that they uploaded, or for a statement in a copy they submitted.
- A review counts for a hash of the statement, the product with its version, and the document. For a statement about the company it is the company's name, legal name, number and country instead of the product, and the name and country that the copy shows. A statement about a product keeps its review when the company is renamed.
- It holds for a year, or until the document expires. With two reviewers, the year starts with the earlier of the two.
- Reviewers also see what was found about the same file for an earlier wording, version or upload, so that a refusal does not disappear with an edit. It does not count.
- The last review counts. Those that are done stay in the list, so that a mistake can be put right.
- "Not accepted" comes with a message to the company. Readers see "document supplied", which says that we have not confirmed it.

**The label**
- A published copy is locked, and its labels are not part of it. One database function works them out each time from the copy, the documents and the reviews. Pages only show the result.
- When a statement has several documents, the best one that is still current counts. Each document also shows its own state.
- When the standard or law itself was replaced, the statement needs another look.

## Consequences
- **Positive:** nothing has to be reset when a text, a version or a file changes, and nothing expired can look current.
- **Negative, and known:**
  - Files are not scanned for malware. Reviewers are told, and files open as downloads only.
  - "Document supplied" appears before anyone has looked at the document. The wording has to carry that.
  - "Independently assessed" needs two reviewers who are not in the company.
  - Nobody is alerted. Reviewers see what expires within 30 days in their list, and the company sees our answers in its workspace.
  - A company cannot object to a review as it can to a decision about a listing. It can supply another document or write to us.
  - There is no fixed period yet for withdrawn documents and for reviews. They go with the company.
- **Not settled:** the wording of the labels needs advice before the marketplace opens. The list of standards needs a person to confirm the entries marked in [the record](../../docs/compliance/marketplace-frameworks.md).

## Alternatives considered
- **Storing the label with the published copy:** simpler to read, but it would be wrong from the day a certificate expires.
- **Publishing the files:** buyers could judge for themselves, but without a scan we would pass on whatever is in them, and some are confidential.
- **Making every cybersecurity answer compulsory:** complete pages, but companies would choose "not disclosed" sixteen times to get through.
