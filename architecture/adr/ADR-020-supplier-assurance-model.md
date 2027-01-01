# ADR-020: How supplier statements and evidence are described

**Date:** 2026-12-31 · **Status:** Accepted by the owner on 2026-12-31. Built by migration `20270203000001`; details in [ADR-025](ADR-025-evidence-and-its-review.md)
**Related:** ADR-006, [ADR-018](ADR-018-marketplace-scope-and-switch.md), [ADR-019](ADR-019-marketplace-schema-and-company-roles.md)

## Context
- Suppliers will state standards, cybersecurity measures and capabilities, and may supply documents.
- The evidence classes of ADR-006 (`IV`, `MD`, `RD`, `PR`, `UC`) say where a statement came from. They do not say how far a document was checked.
- One list of states would let an expired certificate keep the label "verified".

## Decision
Three facts are stored apart and shown as one label.

| Question | Values | Set by |
|---|---|---|
| Did the supplier answer? | `declared`, `not_disclosed`, `not_applicable` (needs a reason) | Supplier |
| How far was it checked? | `supplier_declared`, `document_supplied`, `document_verified`, `independently_assessed` | Supplier up to `document_supplied`. The other two need a reviewer |
| Is it current? | `current`, `review_required`, `expired` | Worked out from dates when the page is read |

- **Label:** not applicable, else not disclosed, else expired or needs review, else how far it was checked.
- **"Document verified"** means that we checked the document's identity, completeness, dates and scope. We did not test the product.
- **"Independently assessed"** means that the document is a report by a body independent of the supplier and names this product and version. RobotID did not make the assessment. A second reviewer must agree.
- A review belongs to a hash of the statement, the product version and the file. If one of them changes, the review no longer counts.
- A framework says whether it applies to a product or to an organisation. ISO/IEC 27001 applies to an organisation, so it is never shown as a property of a robot.
- **Never:** a total, percentage, grade or overall badge; the word "certified" for our own checks; a link between payment and any of these values.
- These values and the evidence classes of ADR-006 are never converted into each other.

## Consequences
- **Positive:** an expired document can never show as verified, and readers can see who said what.
- **Negative:** reviewers are needed before "document verified" can appear at all.

## Alternatives considered
- **One list of seven states:** simpler to store, but a state could not be both verified and expired.
- **A trust score:** easy to compare, but not supported by the evidence, and against the fixed rules of the backlog.
