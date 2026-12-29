import type { ClassificationTier } from "@platform/ui";

/** Where the five tiers are explained (DNM-10; screen_map.md SM-2). */
export const LABEL_GUIDE_PATH = "/methods#futures-and-concepts";

/**
 * What each tier tells a reader (DNM-10), in the words of the Studio's own choices. The database
 * applies the source rules; labels.test.ts checks that `sourced` and `projected` still match it.
 */
export const TIER_GUIDE: Record<
  ClassificationTier,
  { meaning: string; rule: string; sourced: boolean; projected: boolean }
> = {
  RTF: {
    meaning: "This technology exists and is in use today.",
    rule: "It links to a source.",
    sourced: true,
    projected: false,
  },
  RDC: {
    meaning: "Researchers have shown it working, in a lab or outside one. That does not mean you can buy it.",
    rule: "It links to a source.",
    sourced: true,
    projected: false,
  },
  ED: {
    meaning: "It is being developed or tested now. A goal that its makers have not yet shown to work is marked as a goal.",
    rule: "It links to a source.",
    sourced: true,
    projected: false,
  },
  HE: {
    meaning: "It does not exist. It is our projection of where real research or development could lead.",
    rule: "It links to a source, and names what it is projected from.",
    sourced: true,
    projected: true,
  },
  FIC: {
    meaning: "We invented it for the story. Do not read it as a forecast.",
    rule: "It has no source, because there is nothing real to point to.",
    sourced: false,
    projected: false,
  },
};
