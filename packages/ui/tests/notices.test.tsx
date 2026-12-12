import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ContentNote, FICTION_LABEL, FictionBanner, LastVerified, formatLongDate } from "../src/index";

describe("FictionBanner", () => {
  it("is a region named Fiction notice with the exact label text", () => {
    render(<FictionBanner conceptName="PROJECT CHRYSALIS" />);
    const region = screen.getByRole("region", { name: "Fiction notice" });
    expect(region.textContent).toContain("SPECULATIVE CONCEPT — FICTIONAL");
    expect(FICTION_LABEL).toBe("SPECULATIVE CONCEPT — FICTIONAL");
    expect(region.textContent).toContain("PROJECT CHRYSALIS");
  });

  it("carries the module tagline by default and can link to the labelling policy", () => {
    render(<FictionBanner labelPolicyHref="/methods#futures-and-concepts" />);
    expect(screen.getByText("A speculative robotics universe by Ikarus AI Labs")).toBeTruthy();
    expect(screen.getByRole("link", { name: "How we label fiction" }).getAttribute("href")).toBe(
      "/methods#futures-and-concepts",
    );
  });

  it("can hide the tagline", () => {
    render(<FictionBanner showTagline={false} />);
    expect(screen.queryByText("A speculative robotics universe by Ikarus AI Labs")).toBeNull();
  });
});

describe("ContentNote", () => {
  it("renders a labelled region with heading, topic and actions", () => {
    render(
      <ContentNote
        title="About this case"
        topic="This case looks at a near-miss on a factory line."
        doesNotContain="No one is hurt, and nothing describes how harm could be done."
        duration="About 25 minutes"
      >
        <button type="button">Start</button>
        <button type="button">Skip</button>
      </ContentNote>,
    );
    const region = screen.getByRole("region", { name: "About this case" });
    expect(screen.getByRole("heading", { level: 2, name: "About this case" })).toBeTruthy();
    expect(region.textContent).toContain("near-miss");
    expect(region.textContent).toContain("About 25 minutes");
    expect(screen.getByRole("button", { name: "Start" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Skip" })).toBeTruthy();
  });

  it("supports a different heading level", () => {
    render(<ContentNote title="About this view" topic="Topic" headingLevel={3} />);
    expect(screen.getByRole("heading", { level: 3, name: "About this view" })).toBeTruthy();
  });
});

describe("LastVerified", () => {
  it("uses a time element with the ISO date and a long-form date for screen readers", () => {
    const { container } = render(<LastVerified date="2026-11-02" />);
    const time = container.querySelector("time");
    expect(time?.getAttribute("datetime")).toBe("2026-11-02");
    expect(screen.getByText("2 November 2026")).toBeTruthy();
    expect(container.textContent).toContain("Last verified");
  });

  it("shows next check and the neutral due chip on the profile variant", () => {
    render(<LastVerified date="2026-11-02" variant="profile" nextCheckDue="2027-05" dueForReverification />);
    expect(screen.getByText(/Next check due by 2027-05/)).toBeTruthy();
    expect(screen.getByText(/Due for re-verification/)).toBeTruthy();
  });

  it("does not invent a date when the input is invalid", () => {
    const { container } = render(<LastVerified date="2026-02-30" />);
    expect(container.querySelector("time")).toBeNull();
    expect(container.textContent).toContain("date not recorded");
  });

  it("never claims to be live or real-time", () => {
    const { container } = render(<LastVerified date="2026-11-02" variant="profile" />);
    expect(container.textContent?.toLowerCase()).not.toMatch(/live|real-time/);
  });

  it("formats long dates in British form", () => {
    expect(formatLongDate("2024-02-29")).toBe("29 February 2024");
    expect(formatLongDate("2023-02-29")).toBeNull();
    expect(formatLongDate("not a date")).toBeNull();
  });
});
