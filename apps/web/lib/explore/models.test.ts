import { describe, expect, it } from "vitest";
import { MODEL_SCENES } from "@platform/viewer3d";
import { FIGURE_CALLOUTS } from "../../components/art/ModelFigures";
import { isKnownRoute } from "../testing/routes";
import { EVIDENCE_KEYS } from "./format";
import { EXPLORER_MODELS, explorerModel } from "./models";

describe("explorer models", () => {
  it("offers a hotspot for exactly the parts each 3D model draws, in the same order", () => {
    for (const m of EXPLORER_MODELS) {
      expect(m.hotspots.map((h) => h.part)).toEqual([...MODEL_SCENES[m.id].parts]);
    }
  });

  it("has a 2D callout for every hotspot, so the 2D view carries the same facts", () => {
    for (const m of EXPLORER_MODELS) {
      for (const h of m.hotspots)
        expect(FIGURE_CALLOUTS[m.id][h.part], `${m.id}/${h.part}`).toBeDefined();
    }
  });

  it("teaches all five kinds of evidence for every part, including what is undocumented", () => {
    for (const m of EXPLORER_MODELS) {
      for (const h of m.hotspots) {
        for (const k of EVIDENCE_KEYS)
          expect(h.evidence[k].length, `${h.part}/${k}`).toBeGreaterThan(20);
      }
    }
  });

  it("links every hotspot to a page that exists", () => {
    for (const m of EXPLORER_MODELS)
      for (const h of m.hotspots) expect(isKnownRoute(h.learn.href), h.learn.href).toBe(true);
  });

  it("states no numbers about capability: the models are illustrative", () => {
    for (const m of EXPLORER_MODELS) {
      for (const h of m.hotspots) {
        expect(`${h.whatItDoes} ${h.typically.join(" ")}`, h.part).not.toMatch(/\d/);
      }
    }
  });

  it("describes each model in text for readers who cannot see the canvas", () => {
    for (const m of EXPLORER_MODELS)
      expect(m.description).toMatch(new RegExp(`${m.hotspots.length === 6 ? "Six" : ""} hotspots`));
    expect(explorerModel("humanoid")?.name).toBe("Humanoid");
    expect(explorerModel("tank")).toBeNull();
  });
});
