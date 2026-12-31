import { READINESS_CASES } from "../readiness/cases";
import { WORK_PATH } from "../readiness/work-path";
import { CATEGORY_CODES } from "../universe/categories";

/** Static public routes plus every lesson, case and category page; used to check internal links. */
const STATIC = new Set([
  "/",
  "/universe",
  "/universe/compare",
  "/observatory",
  "/explore",
  "/journey",
  "/dreams-nightmares",
  "/dreams-nightmares/safeguards",
  "/dreams-nightmares/foundations",
  "/ready",
  "/academy",
  "/ready/home-robot-safety",
  "/ready/work",
  "/ready/work/path",
  "/ready/cases",
  "/ready/members",
  "/ready/demo-or-deployment",
  "/ready/checks",
  "/case-studies",
  "/methods",
  "/about",
  "/corrections",
  "/profile",
]);

export function isKnownRoute(href: string): boolean {
  const path = href.split(/[?#]/)[0] ?? href;
  if (STATIC.has(path)) return true;
  if (WORK_PATH.some((l) => path === `/ready/work/path/${l.slug}`)) return true;
  if (READINESS_CASES.some((c) => path === `/ready/cases/${c.slug}`)) return true;
  return CATEGORY_CODES.some((c) => path === `/universe/category/${c}`);
}
