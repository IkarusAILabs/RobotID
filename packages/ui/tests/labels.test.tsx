import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  CLASSIFICATION_TIERS,
  ClassificationTierChip,
  EVIDENCE_CLASSES,
  EvidenceClassChip,
  MATURITY_LEVELS,
  MaturityLabel,
} from "../src/index";

describe("MaturityLabel", () => {
  it.each([
    ["existing", "Existing"],
    ["emerging", "Emerging"],
    ["speculative", "Speculative"],
  ] as const)("shows visible text and a hidden glyph for %s", (maturity, text) => {
    const { container } = render(<MaturityLabel maturity={maturity} />);
    expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getByText("Maturity:")).toBeTruthy();
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
  });

  it("gives each level a different glyph (never colour alone)", () => {
    const shapes = MATURITY_LEVELS.map((m) => {
      const { container, unmount } = render(<MaturityLabel maturity={m} />);
      const html = container.querySelector("svg")?.innerHTML ?? "";
      unmount();
      return html;
    });
    expect(new Set(shapes).size).toBe(MATURITY_LEVELS.length);
  });

  it("uses a dashed border for speculative", () => {
    const { container } = render(<MaturityLabel maturity="speculative" />);
    expect(container.firstElementChild?.className).toContain("ds-chip--dashed");
  });

  it("supports the discontinued variant and inferred TRL wording", () => {
    render(<MaturityLabel maturity="existing" discontinued trl="5–7" trlInferred />);
    expect(screen.getByText(/discontinued/)).toBeTruthy();
    expect(screen.getByText(/TRL 5–7 \(editorial inference\)/)).toBeTruthy();
  });
});

describe("EvidenceClassChip", () => {
  it("never exposes the code alone to assistive technology", () => {
    render(<EvidenceClassChip evidenceClass="RD" />);
    expect(screen.getByText("Evidence class: Research demonstrated")).toBeTruthy();
    const code = screen.getByText("RD");
    expect(code.getAttribute("aria-hidden")).toBe("true");
  });

  it("always shows the word Unverified for UC", () => {
    render(<EvidenceClassChip evidenceClass="UC" />);
    expect(screen.getByText("Unverified")).toBeTruthy();
    expect(screen.getByText("Evidence class: Unverified claim")).toBeTruthy();
  });

  it("uses one neutral style for every class and distinct glyphs", () => {
    const glyphs = EVIDENCE_CLASSES.map((cls) => {
      const { container, unmount } = render(<EvidenceClassChip evidenceClass={cls} />);
      const chip = container.firstElementChild;
      expect(chip?.className).toContain("ds-chip--evidence");
      const html = container.querySelector("svg")?.innerHTML ?? "";
      unmount();
      return html;
    });
    expect(new Set(glyphs).size).toBe(EVIDENCE_CLASSES.length);
  });

  it("renders an optional qualifier", () => {
    render(<EvidenceClassChip evidenceClass="MD" qualifier="Lab, 2019" />);
    expect(screen.getByText(/Lab, 2019/)).toBeTruthy();
  });
});

describe("ClassificationTierChip", () => {
  it.each([
    ["RTF", "Real foundation", "Real technology foundation"],
    ["RDC", "Research-demonstrated", "Research-demonstrated capability"],
    ["ED", "Emerging", "Emerging development"],
    ["HE", "Hypothetical", "Hypothetical extrapolation"],
    ["FIC", "Fictional", "Fictional element"],
  ] as const)("%s shows chip text and full name", (tier, chip, name) => {
    render(<ClassificationTierChip tier={tier} />);
    expect(screen.getByText(chip)).toBeTruthy();
    expect(screen.getByText(`Classification: ${name}`)).toBeTruthy();
  });

  it("distinguishes tiers by glyph, not colour alone", () => {
    const glyphs = CLASSIFICATION_TIERS.map((tier) => {
      const { container, unmount } = render(<ClassificationTierChip tier={tier} />);
      const html = container.querySelector("svg")?.innerHTML ?? "";
      unmount();
      return html;
    });
    expect(new Set(glyphs).size).toBe(CLASSIFICATION_TIERS.length);
  });

  it("shows the projected-from line for hypothetical elements", () => {
    render(<ClassificationTierChip tier="HE" projectedFrom="insect-scale flapping flight" />);
    expect(screen.getByText(/Projected from: insect-scale flapping flight/)).toBeTruthy();
  });
});
