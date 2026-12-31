import type { ModelId } from "@platform/viewer3d";

/*
 * The shape of the explorer's content and its fixed labels. Kept apart from the texts in
 * models.ts, so the viewer's JavaScript carries only these: the page sends the texts it shows
 * with its HTML (PERF-01).
 */

export type EvidenceKey = "IV" | "MD" | "RD" | "PR" | "ND";

export const EVIDENCE_KEYS: readonly EvidenceKey[] = ["IV", "MD", "RD", "PR", "ND"];

export const EVIDENCE_KEY_NAME: Record<EvidenceKey, string> = {
  IV: "Independently verified",
  MD: "Manufacturer documented",
  RD: "Research demonstrated",
  PR: "Publicly reported",
  ND: "Not publicly documented",
};

export interface ExplorerHotspot {
  part: string;
  title: string;
  /** One line, used in the marker's accessible name and the hotspot list. */
  short: string;
  whatItDoes: string;
  typically: readonly string[];
  /** What each kind of evidence looks like for this part. */
  evidence: Record<EvidenceKey, string>;
  /** A question to ask of any claim about this part. */
  askThis: string;
  learn: { href: string; label: string };
}

export interface ExplorerModel {
  id: ModelId;
  name: string;
  kind: string;
  intro: string;
  /** Text alternative for the canvas (aria-describedby). */
  description: string;
  hotspots: readonly ExplorerHotspot[];
}

export const FIDELITY_LABEL = "Illustrative model: not a real product";
export const FIDELITY_NOTE =
  "An original model drawn for this site to explain how this kind of robot is put together. It does not show any manufacturer's design, and nothing here is a claim about a specific robot.";
