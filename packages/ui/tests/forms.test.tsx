import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it } from "vitest";
import { ErrorSummary } from "../src/index";

describe("ErrorSummary", () => {
  it("is an alert named by its heading, with links to each field", () => {
    render(
      <ErrorSummary
        message="Check the form."
        errors={[
          { href: "#email", message: "Enter your email address" },
          { href: "#terms", message: "Agree to the terms" },
        ]}
      />,
    );
    const alert = screen.getByRole("alert", { name: "There is a problem" });
    expect(alert.textContent).toContain("Check the form.");
    expect(screen.getByRole("link", { name: "Enter your email address" }).getAttribute("href")).toBe("#email");
    expect(screen.getByRole("link", { name: "Agree to the terms" }).getAttribute("href")).toBe("#terms");
  });

  it("is focusable programmatically and forwards its ref", () => {
    const ref = createRef<HTMLDivElement>();
    render(<ErrorSummary ref={ref} title="Could not save" />);
    expect(ref.current).not.toBeNull();
    expect(ref.current?.getAttribute("tabindex")).toBe("-1");
    expect(screen.getByRole("alert", { name: "Could not save" })).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
