# Contributing to RobotID

Thank you for helping. RobotID makes robotics solutions easier to find, understand, compare and evaluate, and shows what evidence supports each claim. It is only as good as its evidence and its care for readers, so there are many ways to contribute that need no code at all.

The robot profiles are online. The marketplace, where robotics companies will present their solutions, is still being built and is switched off. The Readiness Academy is supporting content: it helps people understand robots before they choose, use or work beside one.

## Ways to help

| You are… | You could… |
|---|---|
| **Into robotics** | Suggest a robot to cover, point us to a better source (a datasheet, a paper, an independent test), or report a claim that is wrong or out of date. Use the issue forms: *Suggest a robot or source* and *Report a correction* |
| **Someone who buys, installs or works with robots** | Tell us what you need to know before you choose one, and which facts are missing from a profile or from Compare |
| **An expert on work, digital safety or civil protection** | Help shape the Readiness Academy: which tasks are really being automated, how people secure home devices and report misuse, what official guidance says |
| **A developer** | Pick an issue labelled `good first issue` or `help wanted`, or improve tests, performance or tooling |
| **An accessibility specialist** | Test with a screen reader, keyboard or zoom and tell us where it falls short. We aim for WCAG 2.2 AA |
| **A designer or writer** | Improve how evidence is explained to non-experts: labels, notices, empty states, plain-language copy |
| **A writer, advocate or community builder** | Pick an issue labelled [`documentation`](https://github.com/IkarusAILabs/RobotID/labels/documentation), [`community`](https://github.com/IkarusAILabs/RobotID/labels/community) or [`marketing`](https://github.com/IkarusAILabs/RobotID/labels/marketing). No Git needed: paste your draft in a comment, or edit files with GitHub's web editor. Posts go out from the project's accounts after a maintainer checks them |
| **A researcher or independent evaluator** | Tell us about tests that were not made by the maker, with the form *Independent test or evaluation of a robot*. This is the main gap: no published claim has independent verification yet |

### Where to go

| You want to… | Go to |
|---|---|
| Ask a question | [Discussions, Q&A](https://github.com/IkarusAILabs/RobotID/discussions/categories/q-a) |
| Discuss what good evidence looks like | [What evidence should robotics providers publish?](https://github.com/IkarusAILabs/RobotID/discussions/126) |
| Propose a concrete study | The *Research contribution* form |
| Report a bug, or an error in a profile | The [issue forms](https://github.com/IkarusAILabs/RobotID/issues/new/choose) |
| Report a security problem | [SECURITY.md](SECURITY.md), never a public issue |

RobotID does not test, certify or recommend robots, and its marketplace is not open yet. It is part of the [Ikarus Open Research Community](https://github.com/IkarusAILabs/SafeAI/blob/main/docs/community/README.md), which has shared [governance rules](https://github.com/IkarusAILabs/SafeAI/blob/main/docs/community/GOVERNANCE.md) on credit, conflicts of interest and decisions. For content, the evidence rules below come first.

## Evidence rules

The same rules apply whether a claim comes from staff or from a contributor's suggestion:

- **Primary sources first.** Prefer regulators, standards bodies and peer-reviewed papers (tier T1), then the maker's technical documents (T2), then press releases (T3) and reputable press (T4). Aggregators, wikis and social posts (T5) can lead us to a source, but they are not the evidence.
- **Quote, don't paraphrase.** Every published claim carries the exact words from its source, checked against the text we stored.
- **Say how strong it is.** "The maker says it lifts 20 kg" (manufacturer documented) is a different claim from "an independent lab measured 20 kg" (independently verified).
- **Protective readiness only.** We explain how to understand, secure, document, report and plan. We never publish how to disable, jam, capture, hack or attack robots, drones or any other system, and conflict content stays at awareness level.
- **No scores for people or jobs.** We show which kinds of task robots are deployed, piloted or only demonstrated for, with sources, never a risk score for a person or a job title.
- **Evidence, not certification.** A maker's claim is not independent verification, and a standard a maker mentions is not proof of compliance. Never write that RobotID tests, certifies, verifies or recommends a robot or a company.
- **No hype, no dunking.** Neutral wording, no marketing language, and no speculation in the evidence record. Speculation belongs in Dreams & Nightmares, where it is labelled as such.

Publishing happens in the Studio, by staff, with four-eyes review. Suggestions from issues go through the same steps.

### If you work for a robotics company

You can point us to a better source or report an error in a profile, like anyone else. Say in the issue that you work for the company. A profile is written by our editors and is not a company listing, and a suggestion does not buy or promise coverage. Company listings are not open yet, so please do not send product listings as issues or pull requests.

## Code contributions

1. **Set up.** Follow [Run it locally](README.md#run-it-locally). Node 24 and pnpm 10 are required.
2. **Branch** from `main` and keep each pull request to one change.
3. **Check locally:** `pnpm lint && pnpm typecheck && pnpm test`. Database changes also need `supabase db reset` and `supabase test db`.
4. **Open a pull request** describing what changed and why. CI must pass: lint, types, unit tests, pgTAP and the database type-drift check, Playwright end-to-end tests with axe, the JavaScript size budget (170 KB per page, no 3D or server-only libraries at start) and page-speed checks, and secret and dependency scans. The end-to-end tests against a real Supabase run automatically when a pull request touches the database, sign-in, learning, Studio or profile code; a maintainer can add the `full-ci` label to run them on any pull request (it takes effect from the next push).

House rules the checks enforce or reviewers will ask for:

- **The product name is never typed in source code.** Use `brand.productName` from `@platform/ui`; a lint rule fails the build otherwise. The name is still subject to trade-mark clearance.
- **The database is the authority.** New tables need row-level security and explicit grants; functions use `security definer` with `set search_path = ''` only when needed; content status changes only through the workflow functions. Add pgTAP tests for new rules.
- **No service-role key** in the web app, ever. Studio access goes through RPCs that check the staff role and MFA.
- **Generated database types** come from CI: if the type-drift check fails, download the `database-types` artifact from the run and commit it.
- **Accessible by default.** Real labels, visible focus, error summaries that link to fields, and no information carried by colour alone. Playwright runs axe on every new page; add your page to the checks.
- **Plain British English** in user-facing text.
- **Secrets never go in the repository.** Use `.env.local` locally and GitHub environment secrets in CI.

## Design documents

Larger changes should fit the architecture: start with [architecture/README.md](architecture/README.md), the decision records in [architecture/adr](architecture/adr), and [architecture/database_design.md](architecture/database_design.md). If you disagree with a decision, open an issue explaining why. `#DLnnn` references point to the project's internal decision log; ask in the issue if you need the background.

## Licence and sign-off

By contributing you agree that your code is licensed under the [Apache License 2.0](LICENSE) and your documentation or editorial text under [CC BY 4.0](LICENSE-CONTENT), as described in the README. Sign off each commit to confirm you have the right to submit it, under the [Developer Certificate of Origin](https://developercertificate.org/):

```bash
git commit -s -m "Explain what changed"
```

Do not submit material you copied from elsewhere unless its licence allows it, and say where it came from.

## Credit

Contributors are listed in [CONTRIBUTORS.md](CONTRIBUTORS.md). Add yourself in your first pull request, or ask a maintainer to.

## Conduct

Read the [code of conduct](CODE_OF_CONDUCT.md). In short: be kind, be precise, assume good faith, and critique claims and code, not people.

## Security

Please do not open public issues for security problems. See [SECURITY.md](SECURITY.md).
