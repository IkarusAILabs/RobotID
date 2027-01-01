import type { StaffRole } from "../auth/staff";

/**
 * Staff onboarding guide (/studio/guide): one path of steps per role. Plain data so the page,
 * the tests and the Studio's "see the guide" links agree. Labels in quotes must match the
 * Studio's own buttons and headings; when you rename one there, rename it here too.
 */
export type GuideRole = "editor" | "senior" | "admin";

export const GUIDE_ROLES: readonly GuideRole[] = ["editor", "senior", "admin"];

export const GUIDE_ROLE_LABELS: Record<GuideRole, string> = {
  editor: "Editor",
  senior: "Senior editor",
  admin: "Admin",
};

export const GUIDE_ROLE_SUMMARIES: Record<GuideRole, string> = {
  editor: "Writes robot profiles and reviews colleagues' work.",
  senior: "Also approves sensitive profiles and manages early-access content and checks.",
  admin: "Sets up the team and handles readers' rights, and can edit too.",
};

export interface GuideStep {
  id: string;
  title: string;
  why: string;
  /** Where the work happens. A path starting with "/" becomes a link. */
  where: string;
  whereHref?: string;
  actions: readonly string[];
  done: string;
  tip?: string;
  cannot?: string;
  code?: string;
}

const STEPS: Record<string, GuideStep> = {
  account: {
    id: "account",
    title: "Create your account",
    why: "Staff accounts are ordinary reader accounts that are then given a role.",
    where: "Sign up",
    whereHref: "/auth/sign-up",
    actions: [
      "While accounts are by invitation, first ask an admin to invite your address.",
      "Sign up with the email address you will use for editing.",
      "Confirm you are 18 or over and accept the terms.",
      "Enter the 6-digit code from the email.",
    ],
    done: "You can open Your profile.",
  },
  role: {
    id: "role",
    title: "Get your role",
    why: "The Studio only opens for accounts with an active staff role.",
    where: "Ask an admin",
    actions: [
      "Send an admin the email address you signed up with.",
      "Ask for the role you need: editor or senior editor.",
      "If you will review military or security profiles, also ask for the policy review capability.",
      "If you will decide which fictional concepts are drafted, ask for the creation approval capability.",
    ],
    done: "You can open this guide, so your role is active.",
    tip: "You can't change your own role, and each person has one active role at a time.",
  },
  firstAdmin: {
    id: "firstAdmin",
    title: "Become an admin",
    why: "Someone has to hold the first admin role. After that, admins give roles in the Studio.",
    where: "Supabase dashboard",
    actions: [
      "If an admin already exists, they give you the role under Staff roles.",
      "Otherwise open Authentication → Users in the Supabase dashboard and copy your user ID.",
      "Open the SQL editor and run the statement below with your ID in both places.",
    ],
    code: "insert into editorial.staff_roles (user_id, role, granted_by)\nvalues ('YOUR-USER-ID', 'admin', 'YOUR-USER-ID');",
    done: "You can open this guide, so your role is active.",
    tip: "This is needed only once. There must always be at least one admin: the Studio won't remove the last one.",
  },
  mfa: {
    id: "mfa",
    title: "Set up two-step verification",
    why: "The Studio can change what readers see, so every sign-in needs a code from an authenticator app as well as the email code.",
    where: "Two-step verification",
    whereHref: "/studio/mfa",
    actions: [
      "Install an authenticator app, such as Google Authenticator, Microsoft Authenticator, 1Password or Authy.",
      "Choose \"Set up an authenticator app\" and scan the QR code, or type the secret shown under it.",
      "Enter the 6-digit code the app shows.",
    ],
    done: "The Studio dashboard opens.",
    tip: "If a code is not accepted, turn on automatic date and time on your phone and use a fresh code.",
  },
  tour: {
    id: "tour",
    title: "Find your way around",
    why: "Know where your work lives before you start.",
    where: "Studio dashboard",
    whereHref: "/studio",
    actions: [
      "Dashboard: \"Profiles in review\", \"Claims waiting for review\" and \"Due re-verifications\".",
      "Profiles: every profile, with \"New profile\" and \"Import a profile\".",
      "Sources: the pages and snapshots that claims quote.",
      "Capability classes: the groups that capability claims belong to on the public Connections page.",
      "Error reports: readers' reports about mistakes.",
      "Early access, Lesson checks and Assessed checks: content for signed-in readers and learners.",
    ],
    done: "You have opened each screen once.",
  },
  write: {
    id: "write",
    title: "Write your first profile",
    why: "Every profile starts as a draft that only staff can see.",
    where: "Import a profile",
    whereHref: "/studio/import",
    actions: [
      "Choose a robot under \"Prepared profiles\" and open the maker's page from the link shown.",
      "Find each quote in the table on that page, then tick \"I opened the page and found every quote in the table on it\".",
      "Choose \"Import as a draft\". The Studio copies the page, checks every quote, and creates the profile, source, claims and quotes in one step.",
      "Check that each capability claim has a capability class, so the robot appears on the Connections page once published.",
      "Check the profile has at least one \"Software stack\" claim: the operating system, frameworks, developer kits, AI models or apps the robot uses. Add one from the maker's pages if it is missing.",
      "If the deployment status is \"Status unclear\", keep it unless a source shows more. Choose a label under \"Maturity label override\" and give your reason: the profile can't be submitted without one.",
      "Under \"Where this robot appears\", check its categories and body form, so readers find it in the Robotics Universe.",
      "To bring in every prepared robot at once, use \"Import all prepared profiles\" on the same page.",
      "For a robot without a prepared guide, use \"New profile\" and add the source and claims yourself.",
    ],
    done: "A draft profile with its claims appears.",
    tip: "Every quote must appear word for word in the Studio's copy of the page. If one doesn't, nothing is saved and the message names the quote. If a site refuses the copy, paste just the lines with the quotes under \"Only if the Studio can't copy\".",
  },
  submit: {
    id: "submit",
    title: "Get your claims checked, then submit",
    why: "You can't approve your own claims: a colleague checks each one against the source.",
    where: "Your draft profile",
    whereHref: "/studio/entities",
    actions: [
      "Tell a colleague your draft is ready.",
      "They approve or reject each claim. Fix any rejected claim and ask again.",
      "When the list under \"Before it can be submitted\" is all done, choose \"Submit for review\".",
    ],
    done: "The profile moves to editorial review.",
    tip: "If submitting lists problems, fix each one: usually a claim still waiting for review, a missing maturity label or a missing name for the non-affiliation notice.",
  },
  review: {
    id: "review",
    title: "Review a colleague's work",
    why: "This is the second pair of eyes every profile needs.",
    where: "Studio dashboard",
    whereHref: "/studio",
    actions: [
      "Under \"Claims waiting for review\", open the profile. For each claim, compare the quote with the source and choose \"Approve claim\", or reject it with a reason.",
      "When you have checked every claim and all are right, \"Approve all claims in this profile\" approves them in one step.",
      "When the author submits, open it from \"Profiles in review\".",
      "Tick the checklist, choose \"Accept\" under Decision, then \"Record editorial review\". That also moves the profile to its next step.",
      "Follow \"Next\" under the panel to the next profile that needs a review.",
    ],
    done: "The profile shows as approved.",
    tip: "Any change after your approval cancels it. The page then says so: return the profile to draft and submit it again.",
  },
  publish: {
    id: "publish",
    title: "Publish",
    why: "Publishing makes a version public. Any editor can publish an approved profile that is not sensitive.",
    where: "The approved profile",
    whereHref: "/studio/entities",
    actions: [
      "Open the approved profile.",
      "Fill in \"What this version contains\".",
      "Choose \"Publish version 1\" (or the next number). If the page names an unfinished 3D model instead, follow what it says, or drop the draft model.",
    ],
    done: "The public profile is live within about five minutes.",
  },
  maintain: {
    id: "maintain",
    title: "Keep profiles accurate",
    why: "Facts go out of date, and readers tell us when we are wrong.",
    where: "Error reports",
    whereHref: "/studio/reports",
    actions: [
      "Work through new error reports.",
      "To change a live profile, choose \"Update this profile\". The live version stays visible while the draft goes through review again.",
      "Use \"Log correction\" to tell readers publicly what was wrong.",
      "While a profile is reopened, re-check claims from \"Due re-verifications\" with \"Mark as re-verified\", and retire claims that no longer hold.",
    ],
    done: "You know where each of these lives.",
  },
  basics: {
    id: "basics",
    title: "Learn the editor basics",
    why: "Senior editors do everything editors do. Take one profile through the whole loop.",
    where: "Profiles",
    whereHref: "/studio/entities",
    actions: [
      "Import or write a draft profile.",
      "Ask a colleague to approve your claims, then choose \"Submit for review\".",
      "Review a colleague's claims and profile from the dashboard. Accepting the editorial review approves a profile that is not sensitive.",
      "Publish an approved profile with a note on what the version contains.",
    ],
    done: "One profile has gone from draft to published, reviewed by someone else.",
    tip: "Choose Editor above for the detail of each part.",
  },
  policy: {
    id: "policy",
    title: "Do a policy review",
    why: "Military and security profiles get an extra check, so we never publish anything that helps someone cause harm.",
    where: "A profile in policy review",
    whereHref: "/studio",
    actions: [
      "You need the policy review capability. Ask an admin if you don't have it.",
      "Open a profile whose status is policy review.",
      "Record the policy review and the uplift test: does anything here help someone disable, attack or misuse a robot?",
      "A pass on both moves it on. Fail or unsure sends it back to draft with your note.",
    ],
    done: "The profile moves to second approval or back to draft.",
    cannot: "Review a profile you wrote.",
  },
  second: {
    id: "second",
    title: "Give a second approval",
    why: "Sensitive profiles need three different people before readers see them.",
    where: "A profile in second approval",
    whereHref: "/studio",
    actions: [
      "Open a profile whose status is second approval.",
      "Check the editorial and policy reviews are complete and make sense.",
      "Choose \"Give the second approval\" and record it, then publish with a note on the version.",
    ],
    done: "The sensitive profile is published.",
    cannot:
      "Give the second approval on a version you wrote, approved editorially or policy-reviewed. Only a senior editor counts here: admins don't.",
  },
  withdraw: {
    id: "withdraw",
    title: "Know when to withdraw",
    why: "Withdrawing takes a profile off the public site at once, and it is final.",
    where: "A published profile",
    whereHref: "/studio/entities",
    actions: [
      "Use \"Withdraw from the public site\" only when a profile should not be public at all.",
      "For a mistake, use \"Update this profile\" and \"Log correction\" instead.",
      "Write the public reason readers will see.",
    ],
    done: "You know the difference between correcting and withdrawing.",
  },
  early: {
    id: "early",
    title: "Manage early-access content",
    why: "Signed-in readers see early-access guides and cases. The text comes from the private content repository, not the public code.",
    where: "Early access",
    whereHref: "/studio/drafts",
    actions: [
      "Get the early-access content file from the private content repository.",
      "Import it as a file, or paste the JSON.",
      "Preview each document: reviewers' notes show to staff only.",
      "Use \"Download the review copy\" for a Markdown copy, and \"Remove from early access\" to take a document down.",
    ],
    done: "Signed-in readers see the documents under early access.",
    tip: "One import holds at most 50 documents and 1 MB.",
  },
  checks: {
    id: "checks",
    title: "Publish lesson and assessed checks",
    why: "Learners can save answers only to a published version of the questions.",
    where: "Lesson checks",
    whereHref: "/studio/lessons",
    actions: [
      "When a lesson shows as not matching, choose \"Publish lesson checks\".",
      "Under Assessed checks, import the question banks from the private content repository. The page shows settings and bank sizes only.",
    ],
    done: "Every lesson shows as matching.",
  },
  otp: {
    id: "otp",
    title: "Check the sign-in code length",
    why: "The site expects 6-digit email codes. If the account service sends 8, nobody can sign in.",
    where: "Supabase dashboard",
    actions: [
      "Open the Email provider settings under Authentication.",
      "Set Email OTP Length to 6 and save.",
      "Ask anyone who got an 8-digit code to request a new one.",
    ],
    done: "A new sign-in email has a 6-digit code.",
  },
  team: {
    id: "team",
    title: "Build your team",
    why: "Every profile needs two different people, and sensitive ones need three.",
    where: "Staff roles",
    whereHref: "/studio/admin/roles",
    actions: [
      "While accounts are by invitation, invite each address under Registration.",
      "Ask each person to sign up on the site first.",
      "Find them by email, choose a role and \"Grant role\".",
      "Give the policy review capability to whoever will review sensitive profiles.",
      "Aim for at least two editors, plus one senior editor with policy review.",
      "Send each person the link to this guide.",
    ],
    done: "The staff directory lists your team.",
    tip: "Every change is logged, and you can't change your own role.",
  },
  rights: {
    id: "rights",
    title: "Handle readers' rights",
    why: "Complaints and data requests have legal deadlines.",
    where: "Accounts and data rights",
    whereHref: "/studio/admin/accounts",
    actions: [
      "Check the complaints and rights-request queues: each shows its deadline.",
      "Take a request on, check who asked, then answer it. Nothing can be answered or erased before that check.",
      "Log requests that arrive by email or post, and close each one with what you did.",
      "Erase an account on request, or remove an underage account.",
    ],
    done: "No request is close to its deadline.",
    tip: "Learners' answers are never shown on this page, by design.",
  },
  reset: {
    id: "reset",
    title: "Help someone who lost their authenticator",
    why: "There are no recovery codes, so an admin resets two-step verification.",
    where: "Supabase dashboard",
    actions: [
      "Confirm it is really them another way, such as a call or a message on a channel you already use.",
      "Open Authentication → Users → the person → MFA factors and remove the factor.",
      "They open the Studio again and set up a new app.",
    ],
    done: "They are back in the Studio.",
  },
  adminEditorial: {
    id: "adminEditorial",
    title: "Do editorial work",
    why: "Admins can write, review and publish, under the same rules as everyone else.",
    where: "Profiles",
    whereHref: "/studio/entities",
    actions: [
      "Follow the editor loop: draft, claims checked by someone else, submit, review, publish.",
      "Choose Editor above for the detail of each part.",
    ],
    done: "You know where editorial work fits in your week.",
    cannot: "Review your own work, or give the second approval on a sensitive profile.",
  },
};

const FLOWS: Record<GuideRole, readonly string[]> = {
  editor: ["account", "role", "mfa", "tour", "write", "submit", "review", "publish", "maintain"],
  senior: ["account", "role", "mfa", "tour", "basics", "policy", "second", "withdraw", "early", "checks"],
  admin: ["account", "firstAdmin", "mfa", "otp", "team", "tour", "rights", "reset", "adminEditorial"],
};

export function guideSteps(role: GuideRole): GuideStep[] {
  return FLOWS[role].map((id) => {
    const step = STEPS[id];
    if (!step) throw new Error(`Unknown guide step: ${id}`);
    return step;
  });
}

/** The path a staff member starts on: their own role. */
export function guideRoleFor(role: StaffRole): GuideRole {
  return role === "senior_editor" ? "senior" : role;
}

export function isGuideRole(value: unknown): value is GuideRole {
  return typeof value === "string" && (GUIDE_ROLES as readonly string[]).includes(value);
}

/**
 * Steps the server already knows are done: whoever can open the guide has an account and a
 * role, and at aal2 has set up two-step verification.
 */
export function knownDoneSteps(aal2: boolean): string[] {
  return ["account", "role", "firstAdmin", ...(aal2 ? ["mfa"] : [])];
}

export interface GuideRule {
  title: string;
  text: string;
}

export const GUIDE_RULES: readonly GuideRule[] = [
  { title: "Four eyes, always", text: "Nobody approves a claim or profile they wrote or last edited. A team needs at least two staff accounts." },
  { title: "Quote, don't paraphrase", text: "Every claim carries the exact words from its source, checked against the stored text." },
  { title: "Any edit resets approval", text: "An approval covers one exact version. Change anything and it must be approved again." },
  { title: "Sensitive means three people", text: "Military and security profiles need a policy review, an uplift test and an independent senior editor's second approval." },
  { title: "Protective content only", text: "Never how to disable, jam, hack or attack a robot or drone. No scores for people or jobs." },
  { title: "Withdrawal is final", text: "Prefer \"Update this profile\" with a correction. Withdraw only when a profile should not be public at all." },
];

export type Permission = "yes" | "no" | "not_own" | "capability";

export const PERMISSION_LABELS: Record<Permission, string> = {
  yes: "Yes",
  no: "No",
  not_own: "Not own",
  capability: "With capability",
};

/** Mirrors the database checks (editorial.* functions); the database is the authority. */
export const GUIDE_PERMISSIONS: readonly { task: string; editor: Permission; senior: Permission; admin: Permission }[] = [
  { task: "Write a profile, or import a prepared one", editor: "yes", senior: "yes", admin: "yes" },
  { task: "Approve or reject claims", editor: "not_own", senior: "not_own", admin: "not_own" },
  { task: "Editorial review and approval", editor: "not_own", senior: "not_own", admin: "not_own" },
  { task: "Publish an approved profile", editor: "yes", senior: "yes", admin: "yes" },
  { task: "Publish a sensitive profile", editor: "no", senior: "yes", admin: "yes" },
  { task: "Policy review and uplift test (policy review)", editor: "capability", senior: "capability", admin: "capability" },
  { task: "Second approval on a sensitive profile", editor: "no", senior: "not_own", admin: "no" },
  { task: "Update a profile, log corrections, retire claims", editor: "yes", senior: "yes", admin: "yes" },
  { task: "Re-verify a claim that is due", editor: "not_own", senior: "not_own", admin: "not_own" },
  { task: "Work through error reports", editor: "yes", senior: "yes", admin: "yes" },
  { task: "Withdraw a profile", editor: "no", senior: "yes", admin: "yes" },
  { task: "Import or remove early-access content", editor: "no", senior: "yes", admin: "yes" },
  { task: "Publish lesson checks, import assessed checks", editor: "no", senior: "yes", admin: "yes" },
  { task: "Record a 3D model licence, upload a model and its 2D image", editor: "yes", senior: "yes", admin: "yes" },
  { task: "Review a model licence; check and publish a model (asset review)", editor: "capability", senior: "capability", admin: "capability" },
  { task: "Manage staff roles", editor: "no", senior: "no", admin: "yes" },
  { task: "Accounts, complaints and data-rights requests", editor: "no", senior: "no", admin: "yes" },
];

export const GUIDE_FIXES: readonly { problem: string; fix: string }[] = [
  { problem: "The Studio sends me to Your profile", fix: "Your account has no active staff role. Ask an admin to check Staff roles, and that the role was given to the email you sign in with." },
  { problem: "The Studio keeps asking for an authenticator code", fix: "That is the normal second step. If you no longer have the app, ask an admin to reset your two-step verification, then set up a new app." },
  { problem: "My authenticator code is not accepted", fix: "Your phone's clock is probably off. Turn on automatic date and time and use a fresh code." },
  { problem: "The email code has 8 digits but the page asks for 6", fix: "An admin sets Email OTP Length to 6 in the Supabase dashboard. Then request a new code." },
  { problem: "No profiles are waiting for review", fix: "Nothing has been submitted yet. Someone else must write and submit a profile before you can review it." },
  { problem: "Submit or Publish lists problems", fix: "The page names each one. Fix them and try again." },
];
