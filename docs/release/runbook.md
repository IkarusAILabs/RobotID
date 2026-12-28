# Release runbook

How a release stage is decided, marked, deployed and, if needed, rolled back (PRD-11, with the PRD-06 naming gate). The stages come from the backlog (architecture/product_backlog.md §11.1):

- **Closed beta** (increment C): invited adults, the 18+ screen, no marketing, a neutral working title.
- **Public release** (R1): public, adults only.

## 1. The gates

[`release/gates.json`](../../release/gates.json) lists what must be true before each stage, with an owner for each gate. CI checks the file on every pull request. To see where things stand:

```bash
node tools/release-gate.mjs --stage closed_beta --summary
```

**Closing a gate.** Open a pull request that changes the gate's `status` to `closed` and adds:

- `evidence`: a file in this repository (for example a test) or an `https` link (for example the signed DPIA in the document store, or counsel's clearance letter);
- `closed_on`: the date.

The gate's owner, or the owner of the project, approves the pull request. A gate is reopened the same way if its evidence stops holding.

**Naming gate (PRD-06).** A public release also needs the default product name marked `cleared` in `packages/ui/src/tokens/brand.ts` (`DEFAULT_PRODUCT_NAME_STATUS`). Change it only with the clearance result (EXT-01) and the naming decision (EXT-22) on file. If an alternative name is adopted, change `DEFAULT_PRODUCT_NAME` too; every page, the manifest and the social card follow.

**Working title (closed beta).** Set `NEXT_PUBLIC_PRODUCT_NAME` in the host's environment before the build (for example `Project Lantern`; letters, numbers, spaces and `.&'-`, at most 40 characters). The site then shows that name everywhere, and `brand.productNameStatus` is `working-title`. Two places don't follow automatically: edit the hosted project's sign-in email templates (Supabase → Authentication → Email Templates; the repository's versions are in `supabase/templates/`), and check the social card on a shared link. The default name also stays inside the site's JavaScript as the fallback value; it is never shown, but someone reading the code could find it.

## 2. Go/no-go

Hold the go/no-go with the delivery lead, the editorial lead, the DPO and the owner. Go only if all of these hold:

- [ ] `node tools/release-gate.mjs --stage <stage>` says **Go**.
- [ ] CI is green on the commit to be released, and `live-site.yml` passed in the last 6 hours.
- [ ] The production database has a backup from the last 24 hours, and the restore drill in [supabase/README.md](../../supabase/README.md) has been run at least once.
- [ ] Nobody at the meeting knows of an open issue that would harm readers or learners: personal data, a wrong published claim, an accessibility failure on a key journey.
- [ ] The rollback below has been rehearsed by the person who will deploy.

Record the decision, the attendees and the commit in the go/no-go notes. Then close the `PRD-11` gate with a link to them.

## 3. Mark the release

GitHub → Actions → **Release** → Run workflow, on `main`: choose the stage, give the full commit SHA, and type `release`. The workflow refuses unless the commit is on `main` with a green CI run, the `release` environment has required reviewers, and every gate is closed. It then waits for a reviewer, creates the tag (for example `public-release-2027-03-01-abc1234`) and a GitHub release with the gate table.

One-time set-up: Settings → Environments → **New environment** `release`, with required reviewers (the owner and the delivery lead).

## 4. Deploy, in this order

1. **Database, production:** Actions → **Deploy database (production)** with the same commit (it checks that CI and the staging deploy succeeded for it).
2. **Web app:** on Hostinger, deploy the same commit (Node.js app → Redeploy). Set the environment variables first if they changed.
3. **Check:** `https://<site>/version.json` shows the commit; `/health` says `ok`; run the **Live site check** workflow by hand; sign in once with a test account.

Migrations only ever add to the schema in a way the previous web version still works with. So the database goes first, and a failed web deploy leaves the old site running.

**Until the switch below is made, the live site does not follow this order:** a merge to `main` rebuilds the web app at once, before CI and the staging migration finish ([ADR-017](../../architecture/adr/ADR-017-self-hosted-node-on-hostinger.md)).

### Switch the host to the live branch (one-time, owner)

1. After the pull request that adds this is merged, check that **Deploy database** succeeded on `main` and that a branch called `live` exists, at the same commit as `main`.
2. GitHub → Settings → Rules → Rulesets → **New branch ruleset** for `live`: restrict deletions, block force pushes, and require the same CI checks to pass. Do not require a pull request, or the workflow cannot move the branch.
3. Hostinger → the RobotID Node.js app → deployment settings: change the branch from `main` to `live`, and leave automatic deployment on. Then redeploy once.
4. Check `/version.json` and run **Live site check**.
5. At the next merge, check that the site changes only after **Deploy database** succeeds.

To go back, choose `main` again in Hostinger.

**If `live` does not move:** open the latest **Deploy database** run on `main`. If CI failed, fix it with a new pull request. If the "Move the live branch forward" job says `live` has commits that are not on `main`, someone pushed to it directly: find out what the commits are before resetting the branch by hand.

## 5. Roll back

- **Web app:** redeploy the previous commit on Hostinger (its `/version.json` value is in the last good live-site run). This is the usual rollback and takes a few minutes.
- **Database:** migrations are not reversed automatically. Fix forward with a new migration through the normal pull-request route. If data was damaged, restore from Supabase's backups or point-in-time recovery as in [supabase/README.md](../../supabase/README.md), and tell the DPO if personal data was affected (the 72-hour breach clock may apply).
- **Content:** a wrong published profile is corrected or withdrawn in the Studio (`Update this profile`, or withdraw). It needs no deploy.

## 6. After the release

- Watch `/health`, the live-site workflow and the server logs (each line carries a request ID) for the first 48 hours.
- Errors readers report arrive in Studio → Reports, and complaints in Studio → Accounts.
- Write down anything that went differently from this runbook, and update the runbook.
- If something goes wrong, follow the [incident runbook](incident-runbook.md).
