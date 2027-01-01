# ADR-021: A solution is one working draft; what is published is a locked copy

**Date:** 2026-12-31 · **Status:** Accepted with increment 2. The locked copy came with increment 3 ([ADR-022](ADR-022-what-publishing-a-listing-means.md))
**Related:** [ADR-018](ADR-018-marketplace-scope-and-switch.md), [ADR-019](ADR-019-marketplace-schema-and-company-roles.md), [ADR-020](ADR-020-supplier-assurance-model.md)

## Context
- Companies describe a solution in several forms, over days, with several people. A buyer must see a text that somebody has checked and that does not change unnoticed.
- Storing every version as a full set of rows would copy five tables on each change and make every reader ask which version it means.

## Decision
- **One draft per solution**, in `marketplace.solutions` and its four tables. Every member of the company writes it; admins and owners may delete it. A counter refuses a form that is older than the last save.
- **`marketplace.solution_document()`** is the only description of a listing, as one JSON document with a format number. Submitting stores a copy of it, with the hash that reviews refer to (ADR-020). Published pages read that copy, never the draft.
- **Three kinds of "no answer" stay apart.** Empty means not provided. For capabilities, a company can also choose *not disclosed*, or *not applicable* with a reason. Nothing is filled in for them.
- **A specification says how it is known:** *measured*, or a *target*. Common measures have a fixed unit, so that two solutions can be compared.
- **One list of words**, `marketplace.taxonomy_terms`, holds industries, problems, robot types, capability topics and measures, with synonyms for search. RobotID maintains it in migrations.
- **`marketplace.solution_gaps()`** says what is missing. The same list decides whether a listing can be submitted.
- **No direct reading.** These tables have no grants and no policies. Every access is a function that checks `util.has_company_role()`.
- **Images** are in a private store, named by company and by the hash of the file. The website removes positions and other hidden data before it stores one, and refuses animations. A company can delete a file once nothing uses it.
- **Files left behind** when a company or an account is deleted are listed for an admin, who deletes them in the Studio. The database cannot delete from the store, and ADR-016 rules out a program that holds a key that can.

## Consequences
- **Positive:** a draft can change while a checked copy is public, and publishing is one insert.
- **Switching off:** pages, functions and the store close at once, but a link to an image that was already issued does not. The site's links end after ten minutes. A member who calls the store directly can ask for a longer one, as they could also copy the file. Deleting the file ends every link.
- **Negative:** deleting files left behind depends on a person. Two published versions are compared as documents, not in SQL.

## Alternatives considered
- **A row per version in every table:** easier to query old versions, but it copies everything and makes each access rule longer.
- **The draft as one JSON document as well:** fewer tables, but no fixed units, no checked terms, and search would have to unpack it.
