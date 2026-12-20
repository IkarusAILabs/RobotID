# Editorial guides

**New staff** start with the step-by-step staff guide in the Studio at `/studio/guide`: one path each for editors, senior editors and admins. Staff can open it before setting up two-step verification; it is linked from the Studio menu, the two-step verification page, the dashboard, Staff roles and Your profile. Its text is in `apps/web/lib/studio/onboarding.ts`: when a Studio button or heading it quotes changes, change it there too.

| Guide | What it is |
|---|---|
| [readiness-content-policy.md](readiness-content-policy.md) | The rules for readiness content (draft) |
| [first-profile-spot.md](first-profile-spot.md) | The first profile, step by step, including the review and publishing steps every profile follows |

## Profile entry guides

Each guide was prepared from the maker's own pages, with the date it was read. Open the source yourself before entering anything: pages change, and every quote is checked word for word against the text you store. Facts a page doesn't state clearly are listed under "Not entered".

| Robot | Guide | State |
|---|---|---|
| Spot (Boston Dynamics) | [first-profile-spot.md](first-profile-spot.md) | Ready to enter |
| ANYmal (ANYbotics) | [profile-anymal.md](profile-anymal.md) | Ready, if the page shows it can be ordered |
| Go2 (Unitree Robotics) | [profile-unitree-go2.md](profile-unitree-go2.md) | Ready to enter (short) |
| G1 (Unitree Robotics) | [profile-unitree-g1.md](profile-unitree-g1.md) | Ready to enter (short) |
| Franka Research 3 (Franka Robotics) | [profile-franka-research-3.md](profile-franka-research-3.md) | Ready to enter |
| Booster T2 (Booster Robotics) | [profile-booster-t2.md](profile-booster-t2.md) | Ready to enter |
| Apollo 2 (Apptronik) | [profile-apptronik-apollo-2.md](profile-apptronik-apollo-2.md) | **On hold**: no source for its status |

**Faster entry.** The guides marked ready are also in Studio → Profiles → **Import a profile**. Choose the robot, open the maker's page, paste the passages the page lists into the text box, and import. The profile, source, claims and quotes are created as a draft in one step. If any quote isn't word for word in what you pasted, nothing is saved and the message names the claim. Then follow steps 4 onwards of [the Spot guide](first-profile-spot.md): another editor reviews every claim. When you change a guide, change its entry in `apps/web/lib/studio/prepared-profiles.ts` too.

Not prepared: the Universal Robots UR5e. Its official page has no specifications, and it is not in Universal Robots' current product lists.
