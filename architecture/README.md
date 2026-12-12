# Architecture

Design documents for RobotID. They were written before the code (Stage 1) and are kept up to
date where the code has moved on; when they disagree, the code and its tests win.

| Document | What it covers |
|---|---|
| [architecture_overview.md](architecture_overview.md) | System shape, hosting, security model, CI gates |
| [database_design.md](database_design.md) | Schemas, tables, row-level security, workflow functions |
| [design_system.md](design_system.md) | Tokens, components, labels and notices |
| [screen_map.md](screen_map.md) | Every screen and its purpose |
| [user_journeys.md](user_journeys.md) | Reader, learner and editor journeys |
| [product_backlog.md](product_backlog.md) | The roadmap and what is built so far |
| [adr/](adr) | Architecture decision records |

`#DLnnn` references (for example `#DL170`) point to the project's decision log, which is kept
in an internal repository; the decision itself is summarised wherever it matters. Links shown
as "(internal)" point to internal planning material.
