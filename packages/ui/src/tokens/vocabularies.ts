/**
 * Label vocabularies (design_system.md §3.5). These mirror the adopted enums; when
 * packages/content-schema publishes them, these types should be re-exported from there.
 */
export const MATURITY_LEVELS = ["existing", "emerging", "speculative"] as const;
export type Maturity = (typeof MATURITY_LEVELS)[number];

export const EVIDENCE_CLASSES = ["IV", "MD", "RD", "PR", "UC"] as const;
export type EvidenceClass = (typeof EVIDENCE_CLASSES)[number];

export const CLASSIFICATION_TIERS = ["RTF", "RDC", "ED", "HE", "FIC"] as const;
export type ClassificationTier = (typeof CLASSIFICATION_TIERS)[number];

export const maturityText: Record<Maturity, string> = {
  existing: "Existing",
  emerging: "Emerging",
  speculative: "Speculative",
};

export const evidenceClassText: Record<EvidenceClass, { name: string; description: string }> = {
  IV: { name: "Independently verified", description: "confirmed by a source independent of the maker" },
  MD: { name: "Manufacturer documented", description: "from the manufacturer's own materials" },
  RD: { name: "Research demonstrated", description: "shown in published research" },
  PR: { name: "Publicly reported", description: "reported by media or other public sources" },
  UC: { name: "Unverified claim", description: "a claim we could not verify" },
};

export const tierText: Record<ClassificationTier, { chip: string; name: string }> = {
  RTF: { chip: "Real foundation", name: "Real technology foundation" },
  RDC: { chip: "Research-demonstrated", name: "Research-demonstrated capability" },
  ED: { chip: "Emerging", name: "Emerging development" },
  HE: { chip: "Hypothetical", name: "Hypothetical extrapolation" },
  FIC: { chip: "Fictional", name: "Fictional element" },
};
