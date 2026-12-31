# Editorial guides

**New staff** start with the step-by-step staff guide in the Studio at `/studio/guide`: one path each for editors, senior editors and admins. Staff can open it before setting up two-step verification; it is linked from the Studio menu, the two-step verification page, the dashboard, Staff roles and Your profile. Its text is in `apps/web/lib/studio/onboarding.ts`: when a Studio button or heading it quotes changes, change it there too.

| Guide | What it is |
|---|---|
| [readiness-content-policy.md](readiness-content-policy.md) | The rules for readiness content (draft) |
| [first-profile-spot.md](first-profile-spot.md) | The first profile, step by step, including the review and publishing steps every profile follows |
| [safety-standard-drafts.md](safety-standard-drafts.md) | Draft safety-standard claims found on makers' pages, for editors to check and enter (unreviewed) |
| [autonomy-drafts.md](autonomy-drafts.md) | Draft autonomy assessments for the 24 published profiles, for editors to check and enter (unreviewed) |

## Software stack (standard for every profile)

Every profile has a **Software stack** section. Fill it with claims whose property is `software` (“Software stack” in the Studio): the operating system, robot frameworks (such as ROS), developer kits and APIs, AI models, and the apps or fleet software people use with the robot. One claim can name several parts; quote each part.

- Prefer the maker's own pages: product page, developer documentation, the maker's code repository (T2), or its press releases (T3). Enter these as “Manufacturer documented”.
- If the maker's pages can't be copied, reputable trade press (T4) is allowed, entered as “Publicly reported”.
- Name a model or framework only as the source does. Don't infer one from another robot by the same maker.
- A promised feature (“coming soon”, “through an upcoming update”) stays worded as a promise.
- A published profile without software claims shows “No software stack is documented for this profile yet.”: add one at its next re-verification.

All prepared profiles include at least one software claim; a test checks this.

## Safety standards (a section on every profile)

Every profile has a **Safety standards** section. Fill it with claims whose property is `safety_standard` (“Safety standard” in the Studio). We record what a public document says and who says it. We never decide whether a robot meets a standard.

- Write the value as a statement with an owner: “The maker says it is designed to ISO 3691-4”. Never write “compliant”, “not compliant”, “safe”, “unsafe”, “passed” or “failed” in our own words.
- Keep the source's strength. “Designed to comply with” is not “certified to”.
- A maker's page, even one that names a certifier, is “Manufacturer documented”. Use “Independently verified” only when the certifier or an official body says it in its own document or register.
- Give the edition, the exact model and what the standard covers, if the source does. Say so when it is about cyber security or cleaning performance rather than physical safety. A performance test standard is not a safety standard: leave it out.
- If there is nothing to enter, leave the section empty. The page says it is a gap in our record. Never write a claim that says a maker has no certificate.
- Compare leaves these claims out, because a gap in our record beside another robot's certificate would look like a finding.
- When a maker sends a document through the report form, check it like any other source.

The page also links to the guide for readers at `/ready/home-robot-safety`. Its text is in `apps/web/lib/readiness/home-safety.ts` and the page file. Check its links, and the date in its footer, at least every 6 months.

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
| Stretch (Boston Dynamics) | Studio import only | Ready to import |
| B2 (Unitree Robotics) | Studio import only | Ready; status left as “Status unclear” (no price on the page) |
| H1 (Unitree Robotics) | Studio import only | Ready to import |
| Gen3 (Kinova) | Studio import only | Ready to import |
| Oz (Naïo Technologies) | Studio import only | Ready to import |
| Starship robot (Starship Technologies) | Studio import only | Ready; check the autonomy claim against the rubric |
| Moxi (Diligent Robotics) | Studio import only | Ready; check the status and the autonomy claim |
| TIAGo (PAL Robotics) | Studio import only | Ready to import |
| TALOS (PAL Robotics) | Studio import only | Ready to import |
| NEO (1X Technologies) | Studio import only | Ready; status “Pilot” (first deliveries to people close to the company); the maker's page changed in December 2026 |
| Figure 03 (Figure AI) | Studio import only | Ready; status left as “Status unclear” (no sales or deployments on the page) |
| R1 (Unitree Robotics) | Studio import only | Ready to import |
| Walker S2 (UBTECH Robotics) | Studio import only | Ready; add the maker's delivery announcement named in the notes as the source for its status |
| Elios 3 (Flyability) | Studio import only | Ready to import |
| Saros Z70 (Roborock) | Studio import only | Ready to import |
| LaserWeeder G2 (Carbon Robotics) | Studio import only | Ready to import |
| Ameca (Engineered Arts) | Studio import only | Ready; from the maker's wiki and press release; check it can still be bought or rented |
| GR-3 (Fourier) | Studio import only | Ready; from the maker's support documents and press release; status left as “Status unclear” |
| Agras T50 (DJI) | Studio import only | Ready; from DJI's specifications page and launch announcement; check it is still sold |
| Booster K1 (Booster Robotics) | Studio import only | Ready to import |
| TIAGo Pro (PAL Robotics) | Studio import only | Ready to import |
| Kangaroo (PAL Robotics) | Studio import only | Ready to import |
| UR20 (Universal Robots) | Studio import only | Ready to import |
| UR3e (Universal Robots) | Studio import only | Ready to import |
| UFACTORY Lite 6 (UFACTORY) | Studio import only | Ready to import |
| Link 6 (Kinova) | Studio import only | Ready; reach left out (the page gives two figures) |
| Gen3 lite (Kinova) | Studio import only | Ready; status left as “Status unclear” (no price, shop or quote request for the robot on the page) |
| Servi Plus (Bear Robotics) | Studio import only | Ready to import |
| Husky A300 (Clearpath Robotics) | Studio import only | Ready to import |
| Jackal (Clearpath Robotics) | Studio import only | Ready to import |
| FarmDroid FD20 (FarmDroid) | Studio import only | Ready to import |
| BellaBot (Pudu Robotics) | Studio import only | Ready; add the reseller page named in the notes as the source for its status |
| Furhat (Furhat Robotics) | Studio import only | Ready; add the maker's sales page named in the notes as the source for its status |
| Stretch 4 (Hello Robot) | Studio import only | Ready to import |
| MiR250 (Mobile Industrial Robots) | Studio import only | Ready to import |
| MiR1200 Pallet Jack (Mobile Industrial Robots) | Studio import only | Ready; add the distributor page named in the notes as the source for its status |
| Reachy 2 (Pollen Robotics) | Studio import only | Ready; status left as “Status unclear” (no price, shop or quote request for the robot on the page) |
| Reachy Mini (Pollen Robotics) | Studio import only | Ready to import |
| PUDU CC1 Pro (Pudu Robotics) | Studio import only | Ready; status left as “Status unclear” (no price, shop or quote request for the robot on the page) |
| BlueROV2 (Blue Robotics) | Studio import only | Ready; remotely operated, so never describe it as autonomous |
| WingtraRAY (Wingtra) | Studio import only | Ready to import |
| Tally (Simbe Robotics) | Studio import only | Ready; status “Operational” (the page names retailers using it) |
| Autopicker (Brightpick) | Studio import only | Ready to import |
| Atlas (Boston Dynamics) | Studio import only | Ready; status “Pilot” (field testing with a first customer) |
| Perseverance (NASA) | Studio import only | Ready; NASA is the maker here, so its pages count as manufacturer documentation |
| Ingenuity (NASA) | Studio import only | Ready; no longer flying, so status “Research concluded” |
| Astrobee (NASA) | Studio import only | Ready to import |
| Hydrus (Advanced Navigation) | Studio import only | Ready to import |
| Sentry (Woods Hole Oceanographic Institution) | Studio import only | Ready; the page does not name its software |
| Mesobot (Woods Hole Oceanographic Institution) | Studio import only | Ready; check it is still in use |
| PillBot (Endiatx) | Studio import only | Ready; **not an approved medical device**: keep the limitation claim |
| Magnetic microrobot (ETH Zurich) | Studio import only | Ready; laboratory research, not a product |
| Symani Surgical System (MMI) | Studio import only | Ready; what it may be used for differs between countries |
| WHILL Autonomous Service (WHILL) | Studio import only | Ready; check the autonomy claim against the rubric |
| H2 (Unitree Robotics) | Studio import only | Ready to import |
| A2 (Unitree Robotics) | Studio import only | Ready to import |
| Digit 5 (Agility Robotics) | Studio import only | Ready; status “Announced”; the figures are estimates from pre-production robots |
| Memo (Sunday) | Studio import only | Ready; status “Pilot” (a trial in family homes) |
| Lely Astronaut A5 Next (Lely) | Studio import only | Ready to import |
| Apollo 2 (Apptronik) | [profile-apptronik-apollo-2.md](profile-apptronik-apollo-2.md) | **On hold**: no source for its status |

**Two sources, two values.** When sources give different values for one measurement (payload, mass, height, top speed, battery life, joints), add one claim per value, each with its own quote. Do not pick one or average them. The published profile shows the values side by side with their sources and dates. If the values describe different conditions, say so in each value, for example "14 kg, continuous" and "20 kg, peak". Retire a value only when it is wrong or its source has replaced it.

**Concepts.** A fictional concept for Dreams & Nightmares starts in Studio → Concepts. Give an invented code name, a premise of at most 150 words, how sensitive it is and why it is worth doing. Write about ideas and consequences, never about how to build, disable or misuse a machine. The editorial lead (the creation approval capability, which an admin gives under Staff roles) approves or rejects it. They cannot decide on a proposal they wrote or changed, so two people are needed.

**Elements of a concept.** Once a concept is approved, open it from Studio → Concepts and add its elements, one statement each. Say how real each one is; if you are between two labels, choose the less certain one. Everything except fiction needs a source you read in full and a quote copied word for word, so record the source first. A hypothetical element also names the research or emerging elements it is projected from. You can save an element before its source is found: the page lists what is missing.

**Importing a prepared draft.** If a concept was drafted as a file, open the approved concept while it is still empty and choose "Import a prepared draft". The page lists each source with its quotes. Open every page, read it and confirm it. The Studio copies the page and checks each quote; if it cannot copy one, paste the text you read. If anything is wrong, nothing is saved. You become the author of everything in the file, so other people review it.

**Perspectives and safeguards.** From the concept's page, open the Dream, Nightmare and Dual use texts. Each has fixed sections, and the page lists what is still empty. In a Nightmare or Dual use text, write about kinds of misuse, motives, consequences and governance only: never a procedure, a setting, a target or a way around a protection, no graphic harm, and no real person as a wrongdoer. Add at least three safeguards and say who acts. One that exists today needs the name of the real law, standard or guidance.

**Science panels.** A panel explains why the real technology stops where it does, in at most 200 words, and ends with what would have to be true. Tick the elements its statements rest on. Never give figures such as speed, range or endurance for something fictional: they could read as a design. A concept needs at least one panel, and a fully developed one three.

**Images of a concept.** A concept needs one approved main image before it can be submitted. Put "SPECULATIVE CONCEPT — FICTIONAL" on the picture itself, then add it on the concept's "Images" page and say how it was made. For AI images, give the tool, the prompts and the date you read its terms. Never name living artists, brands or real products in a prompt. Someone else with the asset review capability then checks it: no weapons or harm, no real people, places, products or military systems. The caption is written for you.

**Reviewing a concept.** When nothing is missing, submit the concept from its "Review and approval" page. It then needs an editorial review, a policy review with the written uplift test, and a second approval by a senior editor who did neither. The first six concepts, and any of high sensitivity, also need a signed external review. Nobody reviews a concept they wrote a part of, so plan for at least three people. Any reviewer can send it back with a reason, and any change means every review again. A senior editor then publishes it from the same page, and it is public at once under Dreams & Nightmares. To change a published concept, take it back to draft: readers keep the published version until the next one. A senior editor can also take it off the site.

**Content-policy flags.** If a profile needs extra care, open it in the Studio and choose Other actions → **Add a content-policy flag**. Each flag in the list says which checks it adds. Use "Sensitive system: 2D only" for a robot that should have no 3D view: it applies to the live page at once. When in doubt, add the flag. Any editor can add one, but only a senior editor who did not write the profile can clear it, while the profile is a draft.

**External review.** If someone outside the team should check a profile, open it in the Studio and choose Other actions → **Require an external review**. Once the team's own reviews are done, a senior editor who did not write or submit the profile records the reviewer, their role, what they read, the date, where the signed review is kept, and the result. Ask the reviewer to look at the version that was submitted: any later change needs a new review. Tell them that their name is recorded; readers never see it.

**Connections.** Every capability claim should have a capability class (Studio → Capability classes lists them; senior editors add or rename classes). The class puts the robot on the public Connections page once that version is published. The prepared profiles already name a class for each capability claim. Classes describe kinds of ability only, never how good a robot is.

**Where a robot appears.** Under "Where this robot appears" on each profile, choose the Robotics Universe categories it belongs in and its body form (four-legged, humanoid, robot arm and so on). Humanoids are placed under Humanoid robots by their body form. The body form also links the profile to an illustrative 3D model of that kind of robot, which is labelled as not the robot itself; a model of the product needs a licence and content checks. Like any other detail, the placement is reviewed and approved before it is published, so for a published profile, reopen it first. The prepared profiles already set both.

**3D models of the robot itself.** Studio → **3D models**. Record the licence first: the source address, the exact commit, the licence, its LICENSE file (the Studio stores the text and its hash), the attribution, the statement of changes and whether logos are gone. Then upload the `.glb` file; the Studio measures it itself and refuses files that need anything outside them. Add a still 2D image of the same model with a description. Someone with the **asset review** capability who did not write the licence record marks it complete, and someone with that capability who did not upload the model records the device budget and content checks and publishes it, on a published profile. A new 2D image resets the content check. The licences page then lists the attribution, the changes and the full licence text. The prepared models and their review notes are in `assets/3d-review/` in the private content repository.

**Faster entry.** The guides marked ready are also in Studio → Profiles → **Import a profile**. Choose the robot and open the maker's page from the link. Find each quote in the table on the page, tick **I opened the page and found every quote in the table on it**, and import. You don't paste anything: the Studio saves its own copy of the page, checks every quote word for word against it, and records your confirmation with your name. If a quote isn't in the copy (the page may have changed), nothing is saved and the message names the quote. Some sites refuse automatic copies (ANYbotics does). For those, open "Only if the Studio can't copy…" and paste just the lines that contain the quotes. Then follow steps 4 onwards of [the Spot guide](first-profile-spot.md): another editor reviews every claim. When you change a guide, change its entry in `apps/web/lib/studio/prepared-profiles.ts` too. **Import all prepared profiles**, on the same page, imports every ticked profile in one go under the same rules, and names any that fail. A reviewer who has compared every quote with its source can use **Approve all claims in this profile** instead of approving claims one by one; each is still recorded as their review, and nobody can approve claims they wrote. When you change a guide, change its entry in `apps/web/lib/studio/prepared-profiles.ts` too.

**When the maker's product page can't be copied.** Some product pages show nothing without a browser. Look for another page the Studio can copy, in this order: the maker's own manual, wiki or specifications page (T2); the maker's press release, on its site or a newswire (T3); then reputable trade press (T4, entered as “Publicly reported”). Ameca, GR-3 and Agras T50 were prepared this way. Don't use wikis, resellers or directories (T5) for figures.

Not prepared, and why (checked 2026-12-20):

- Universal Robots UR5e: its official page has no specifications, and it is not in Universal Robots' current product lists.
- KUKA LBR iisy, OTTO and Locus: their pages cover families of models with different figures, not one robot. A profile per model needs that model's own page.
- Hello Robot Stretch 3: the product address returned "page not found". Its successor, Stretch 4, is prepared.
- Zipline: the page has no robot specifications.
- Serve Robotics: the home page has animated counters instead of figures, and the robot page returned "page not found". Kiwibot: the address now redirects to another site, which the Studio does not follow.
- FANUC CRX-10iA (page not found), ABB GoFa and Monarch MK-V (no response in time): try again later.

Checked 2026-12-23, and not prepared:

- Naïo Orio and Jo: the maker's pages say they are no longer made, sold or supported by Naïo SAS.
- Blueye X3: the page says a newer model has replaced it. Unitree Go1 and B1 are left out because newer Unitree robots are already in the catalogue.
- AgileX, Burro and ElliQ: the sites refuse automatic copies.
- Skydio X10 and Ghost Robotics: sold for defence and security use; they need a policy review before any profile.
- Good next candidates, with specifications on the page: UR30, UFACTORY xArm 7, Clearpath Warthog and Dingo, MiR600 and MiR1350, PAL StockBot and ARI, Trossen ViperX 300 S, EngineAI PM01, Avidbots Neo.

Checked 2026-12-31, and not prepared:

- Canadarm2 and Dextre: the pages say nothing about their software. Canadarm3: the Canadian Space Agency intends to use its funding for another phase of lunar exploration, so its future is open.
- Strutt, Honda UNI-ONE and the ReWalk exoskeleton: the pages could not be read. Ekso Indego Personal is readable, but an exoskeleton needs a body form of its own.
- da Vinci 5, Ion, Versius, MIRA and LIBERTY (surgical robots): the makers' pages show nothing without a browser or refuse automatic copies.
- MBARI's vehicles, Slocum and Wave Glider: same reason. Saildrone Surveyor and GITAI: sold largely for defence, so they need a policy review first.
- Waymo and Zoox: good candidates, but a road vehicle needs a body form and an illustrative model first.

### Corrections to published profiles (31 December 2026)

Every quote on the 39 published profiles was compared with the maker's page: 260 of 267 still match. These need an editor. Reopen the profile, correct it, and have another editor review it:

| Profile | What to correct |
|---|---|
| NEO | The maker's page changed. Three quotes about remote supervision and piloting are gone, and first deliveries have begun. Use the new prepared file; status “Pilot” |
| Figure 03 | Published as “Commercially available”, which today's sources don't support. Use “Status unclear”, or “Pilot” with a source |
| PUDU CC1 Pro | Published as “Commercially available”; we found its launch announcement but no page that sells it. Add one, or use “Status unclear” |
| B2, Walker S2, Furhat, BellaBot, MiR1200 Pallet Jack | The status is right, but the profile has no source for it. Add the one named in the prepared file's notes |
| ANYmal | Its site refuses automatic copies, so four quotes could not be checked. Open the page and check them by hand |
| ANYmal, Stretch, Spot, Starship robot | No software claim is published. Add the one in the prepared file |
| BlueROV2 | Add the category “Ocean and underwater robots” and the body form “Underwater vehicle” |

The "Studio import only" entries were prepared directly as import data (`apps/web/lib/studio/prepared-profiles.ts`). Every quote was checked against the Studio's own copy of the live page on the date given, and the import page shows each claim, its quote and the notes for editors.
