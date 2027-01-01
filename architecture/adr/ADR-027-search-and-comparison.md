# ADR-027: How buyers search and compare

**Date:** 2027-01-01 · **Status:** Proposed. Takes effect when the owner merges it
**Related:** [ADR-022](ADR-022-what-publishing-a-listing-means.md), [ADR-025](ADR-025-evidence-and-its-review.md), [ADR-026](ADR-026-commercial-terms-and-openness.md)

## Context
- Buyers know their problem, not the name of a product. The list of published solutions was alphabetical.
- Many companies leave things out. A filter that treats "not stated" as "no" hides them, and one that treats it as "yes" misleads.
- Companies will want to be found first.

## Decision
**Words**
- `public.search_solutions()` searches published copies in the database. It never reads a draft, or a copy that is waiting.
- The problem and how it is solved count most, then what it is used for, then the rest of the description, then names. Our own words for industries, problems and types of robot count with their synonyms, so "crop monitoring" finds a listing that only chose that problem.
- Known limitations, "how it is done today" and protections that are not in place are not searched: "not for use under water" must not be found by a search for work under water.
- A listing needs at least half of the words. Those with all of them come first, and each result says how many it has. "Robot" is left out beside other words.
- A search uses at most twenty words. A word counts once, however often it is repeated. Nobody can pay for a place. Equal results are in alphabetical order.

**Filters**
- Industry, problem, type of robot, stage, described capabilities, a measured value, a standard and how far it is checked, price, region, delivery time and output.
- Each filter answers yes, no or "not stated". "No" leaves a listing out. "Not stated" is counted beside the results, and one click shows those listings, marked.
- A price needs an amount, a currency and how the product is sold. Another currency or way of selling counts as not comparable, not as "no". We do not convert.
- Output means what is possible now. The highest output reached and plans never count. Targets never count as measured.
- "How far it is checked" uses today's label from ADR-025. There is no filter for "certified" or "safe".
- A filter that is incomplete is not used, and the page says so.

**Comparison**
- Two or three published listings side by side: what it is for, technical, standards and cybersecurity, price and terms, openness. It reads the same function as the page of a listing, so it can show nothing else.
- No scores, no winner, and no best value in bold. What is missing says "Not provided".
- Unlike the comparison of robots we describe ourselves, it includes standards: here each company answers for itself. The page says that silence does not mean that a product fails.

**Addresses**
- A search and a comparison are their web address, and work without JavaScript. We store neither, and do not tell companies what was searched. The address is in the browser's history and can reach server logs, like that of any page.

## Consequences
- **Positive:** the seven example searches of the specification are automated tests. Leaving something out does not hide a company, and the buyer sees that it did.
- **Negative, and known:**
  - Words have to match by their stem or through our synonyms. A typing mistake finds nothing.
  - Choices for a comparison are lost when a new search is made before "Compare".
  - Search reads every published listing each time. That is fine for hundreds, and has to be measured again before there are thousands.
  - English only.
- **Left for the opening (increment 8):** pages for each industry, the sitemap, structured data and cards for sharing. They are for visitors and search engines, who may not read listings yet.

## Alternatives considered
- **Searching in the browser,** as the robot search does: simple, but every listing would be sent to every reader.
- **Ordering by evidence or completeness:** it would be a score, and would reward paperwork over fit.
- **Counting repeated words,** the usual way: it rewards stuffing a text.
