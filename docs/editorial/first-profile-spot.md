# First published profile: Spot (Boston Dynamics)

A worked entry for the first real profile on the live site. Everything below was checked against Boston Dynamics' Spot product page on 2026-12-11 and again on 2026-12-19. It takes about 20 minutes and **two staff accounts**: the author (you, as admin) and a second person with at least the **editor** role, because nobody may review their own work.

Before you start:

1. The second person signs up on the live site.
2. You grant them **editor** (or **senior editor**) in Studio → Staff roles.
3. They open `/studio` and set up an authenticator app when it asks.

## 1. Author: create the profile

Studio → Profiles → **New profile**:

| Field | Enter |
|---|---|
| Name | `Spot` |
| Web address (slug) | `spot` |
| Model, Variant | leave empty |
| Deployment status | **Commercially available** |
| Deployment status evidenced on | today's date |
| Maturity label override | leave empty (the status gives **Existing**) |
| Summary | `Spot is a four-legged mobile robot made by Boston Dynamics. It is used mainly for industrial sensing and inspection, carrying sensors on its back.` |
| Name for the non-affiliation notice | `Boston Dynamics` |

Press **Create draft profile**.

## 2. Author: record the source

On the profile page, open **Add a page you read for this profile**:

| Field | Enter |
|---|---|
| Address of the page you read | `https://bostondynamics.com/products/spot/` |
| Publisher | `Boston Dynamics` |
| Title of the page or document | `Spot | Boston Dynamics` |
| Kind of source | **T2 · Maker's technical document** |
| Date the source was published | leave empty (the page shows none) |
| How you read it | **I read the full page** |
| Text of the source | see below |
| Archived copy | optional; see below |

**Text of the source.** Open the page yourself and copy two parts, as one paste or one after the other:

- the line under the heading at the top of the page (it starts "Automate sensing and inspection");
- the sentence about where Spot works (it starts "From factory floors to construction sites");
- the sentence about operating without interventions (it starts "Spot can operate without interventions");
- the whole **Spot Specifications** section (all tables).

The Studio stores this text permanently, and every quote is checked word for word against it. Line breaks and tabs from a pasted table are fine: spaces are normalised before matching.

**Archived copy (recommended).** Go to `https://web.archive.org/save`, paste the Spot page address, and put the resulting address in this field. That way readers can still check the source if the page changes.

## 3. Author: add the claims

For each row, open **Add a claim**, save it, then use **Add a quote** on that claim. Choose the source from step 2. Copy the quote exactly as written below.

| What the claim is about | Value, as the source states it | Unit | Evidence class | Confidence | Quote | Where in the source |
|---|---|---|---|---|---|---|
| Payload | `20.43 kg (45 lbs)` | kg | MD · Manufacturer documented | Medium | `Max Weight 20.43 kg (45 lbs)` | Specifications: Payload mounting |
| Mass | `33.8 kg (74.5 lb), with battery` | kg | MD | Medium | `Net Mass/Weight (Spot with battery) 33.8 kg (74.5 lb)` | Specifications: Base robot |
| Top speed | `1.6 m/s` | m/s | MD | Medium | `Max Speed 1.6 m/s` | Specifications: Locomotion |
| Battery life | `90 minutes on average; varies with payload and conditions` | min | MD | Medium | `Average Runtime* 90 mins` | Specifications: Battery |
| Where it is used | `Factory floors, construction sites and research labs` | | MD | Medium | `From factory floors to construction sites to research labs and beyond` | Body text |
| Capability (status **Claimed**) | `Operates without interventions: charges itself, replans around new obstacles and rights itself after a fall` | | MD | Medium | `Spot can operate without interventions` | Body text |

The "Where it is used" quote changed on 2026-12-19: the earlier phrase ("dynamic sensing and industrial inspection") now appears only in the site's menu, which is not a good source passage. For the capability, also add a second quote on the same claim for the detail: `autonomously charging, dynamically replanning around new obstacles, and self-righting if it falls`. The status is **Claimed** because only the maker says so; nobody has tested it independently.

**If a quote is refused** ("not word-for-word"), the pasted text differs slightly, for example a missing asterisk or the label in another column. Look at the stored text in Studio → Sources and copy the passage exactly as it appears there. The value alone (for example `20.43 kg (45 lbs)`) is acceptable when the label isn't next to it.

**Why "Manufacturer documented" and "Medium".** These are the maker's own figures, and no independent test has confirmed them. The evidence class tells readers exactly that. Raise a figure to IV (independently verified) only when you add a T1 or T4 source that measured it.

Optional extra claims, both from the same table: operating temperature (`-20°C to 55°C`) and ingress protection (`IP54`). Choose "something else" and name them `operating_temperature` and `ingress_protection`.

## 4. Reviewer: approve the claims

The second person signs in, opens Studio → Dashboard → **Claims waiting for review**, then the Spot profile. For each claim, they compare the quote with the stored source text and press **Approve claim**. A claim with a problem is **rejected with a reason**; the author fixes it, and it comes back for review.

## 5. Author: submit

On the profile, press **Submit for review**. The automated checks run. Every claim needs approval, a verified quote and a verification date; the profile needs a maturity label and the non-affiliation name. The page lists what is still missing before you submit, and anything else the checks find.

## 6. Reviewer: editorial review and approval

The reviewer opens the profile and works through **Editorial review**: the checklist, then **Accept**, then **Record editorial review**. Accepting also moves the profile on: Spot needs no content-policy review, so it goes straight to Approved. If anything is changed after that, the page says so, and the profile goes back to draft and through review again.

## 7. Author: publish

In **Publish**, under "What this version contains", write `First version: payload, mass, speed, runtime and use, from the maker's specification page.` and press **Publish version 1**. If the profile has an unfinished 3D model, the page asks for that first: it names what is missing and who can do it, or lets you drop the draft model and publish without it.

The page `https://robotid.ikaruslabs.net/universe/spot` is public within about five minutes; the list at `/universe` refreshes on the same schedule.

## After publishing

Published profiles are locked. To change one, use **Update this profile** at the top of its page: it reopens the profile as a draft, and readers keep seeing the published version until the next one is reviewed and published. A wrong published figure gets a public correction; a claim that no longer holds is retired from the next version.

**Re-verification.** Each claim is due to be checked again on a schedule (published on `/methods`): 12 months for the specifications and 6 months for where Spot is used and what it can do. Due and overdue claims appear on the Studio dashboard under **Due re-verifications**. To re-check, reopen the profile, open the source, and use **Mark as re-verified** on each claim that still holds (someone other than the claim's writer). Then submit the profile for review and publish as above.
