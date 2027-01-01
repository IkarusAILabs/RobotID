# ADR-019: A separate `marketplace` schema, with roles held per company

**Date:** 2026-12-31 · **Status:** Accepted by the owner on 2026-12-31
**Related:** ADR-004, ADR-006, [ADR-018](ADR-018-marketplace-scope-and-switch.md)

## Context
- Suppliers must own what they write, and staff must not edit it. In `content` any editor can read and change every row.
- `editorial.change_events` copies whole rows, cannot be edited, and can be read by every editor. Company records can hold personal data (a sole trader, a contact address), so they must not enter it.
- Staff roles say what someone may do for RobotID. They say nothing about a company.

## Decision
- **Schema `marketplace`** holds everything suppliers and buyers write. It may refer to `content` and `account`; nothing refers back. It follows ADR-004: private, row-level security on every table, and only views and functions in `public`.
- **Reads** of tables are limited by row-level security. Tables that nobody has to read directly have no grant and no policy at all. **Writes** go only through checked functions; no client role has insert, update or delete.
- **Company roles**, held per company, so one person can belong to several:

  | | Contributor | Admin | Owner |
  |---|---|---|---|
  | Read the company and its members | yes | yes | yes |
  | Write solutions and their images | yes | yes | yes |
  | Submit a solution, take a submission back, withdraw a listing | | yes | yes |
  | Delete a solution | | yes | yes |
  | Change the company profile | | yes | yes |
  | Invite or remove contributors | | yes | yes |
  | Read the company's history | | yes | yes |
  | Invite, appoint or remove admins and owners, or withdraw such an invitation; leave as an owner; delete the company | | | yes, with an authenticator app |

- **One helper, `util.has_company_role(company, minimum role)`**, decides every company right. It needs the switch to be on, an active account and a current membership. No other check may be written.
- **Staff capabilities** `marketplace_moderation` and `evidence_review` are new, and are checked together with the authenticator app by `util.has_marketplace_capability()`. `util.has_capability()` alone does not check it. A member of a company cannot moderate or review that company, or read its log as staff (`util.can_review_company()`).
- **Every company has an owner.** The last one cannot leave or be demoted. If the last owner's account is erased, the company closes; if nobody else belongs to it, it is deleted. Members can leave a closed company.
- **`marketplace.audit_events`** is the log: a fixed list of events and codes, account IDs that are unlinked when an account is erased, and no names, addresses or free text. The generic change trigger is not used in this schema.

## Consequences
- **Positive:** a mistake in one domain does not open the other. Data rights can be checked for the whole schema.
- **Negative:** a second log to read, and a second kind of role to explain.

## Alternatives considered
- **Companies as `content.entities`:** reuses the workflow, but mixes statements by suppliers with claims checked by editors.
- **Company roles as staff capabilities:** staff roles open the Studio, and a capability cannot say which company it is for.
