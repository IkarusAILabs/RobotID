import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { AppShell, trustLinks } from "../src/index";

const nav = [
  { href: "/", label: "Home" },
  { href: "/universe", label: "Robotics Universe" },
];

describe("AppShell", () => {
  it("renders the skip link as the first focusable element, targeting main", () => {
    const { container } = render(
      <AppShell navItems={nav}>
        <p>Body</p>
      </AppShell>,
    );
    const firstLink = container.querySelector("a");
    expect(firstLink?.textContent).toBe("Skip to main content");
    expect(firstLink?.getAttribute("href")).toBe("#main-content");
    const main = screen.getByRole("main");
    expect(main.id).toBe("main-content");
    expect(main.getAttribute("tabindex")).toBe("-1");
  });

  it("exposes header, primary nav, main and footer landmarks", () => {
    render(
      <AppShell navItems={nav}>
        <p>Body</p>
      </AppShell>,
    );
    expect(screen.getByRole("banner")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeTruthy();
    expect(screen.getByRole("contentinfo")).toBeTruthy();
  });

  it("shows further destinations and other notes in the footer when it is given them", () => {
    render(
      <AppShell navItems={nav} moreItems={[{ href: "/explore", label: "Explore" }]} notes={["A line of our own."]} currentPath="/explore/arm">
        <p>Body</p>
      </AppShell>,
    );
    const more = screen.getByRole("navigation", { name: "More on this site" });
    expect(within(more).getByRole("link", { name: "Explore" }).getAttribute("aria-current")).toBe("page");
    const footer = screen.getByRole("contentinfo");
    expect(footer.textContent).toContain("A line of our own.");
    expect(footer.textContent).not.toContain("is not affiliated");
  });

  it("lists every trust link in the footer", () => {
    render(
      <AppShell>
        <p>Body</p>
      </AppShell>,
    );
    const trustNav = screen.getByRole("navigation", { name: "Trust and policies" });
    for (const link of trustLinks) {
      const el = within(trustNav).getByRole("link", { name: link.label });
      expect(el.getAttribute("href")).toBe(link.href);
    }
    expect(trustLinks.map((l) => l.href)).toEqual([
      "/about",
      "/methods",
      "/content-policy",
      "/corrections",
      "/accessibility",
      "/licences",
      "/privacy",
      "/cookies",
      "/terms",
      "/acceptable-use",
    ]);
  });

  it("shows the product name and the endorsement line from the brand token", () => {
    render(
      <AppShell>
        <p>Body</p>
      </AppShell>,
    );
    const footer = screen.getByRole("contentinfo");
    expect(footer.textContent).toContain("an Ikarus AI Labs initiative");
    expect(footer.textContent).toContain("RobotID is not affiliated");
    expect(screen.getByRole("banner").textContent).toContain("RobotID");
  });

  it("marks the current page with aria-current", () => {
    render(
      <AppShell navItems={nav} currentPath="/universe">
        <p>Body</p>
      </AppShell>,
    );
    const primary = screen.getByRole("navigation", { name: "Primary" });
    const current = within(primary).getByRole("link", { name: "Robotics Universe" });
    expect(current.getAttribute("aria-current")).toBe("page");
    const home = within(primary).getByRole("link", { name: "Home" });
    expect(home.getAttribute("aria-current")).toBeNull();
  });

  it("uses a custom link component when given", () => {
    function CustomLink(props: { href: string; className?: string | undefined; children?: ReactNode }) {
      return (
        <a href={props.href} className={props.className} data-custom="yes">
          {props.children}
        </a>
      );
    }
    render(
      <AppShell navItems={nav} linkAs={CustomLink}>
        <p>Body</p>
      </AppShell>,
    );
    const primary = screen.getByRole("navigation", { name: "Primary" });
    expect(within(primary).getByRole("link", { name: "Home" }).getAttribute("data-custom")).toBe("yes");
  });

  it("shows no menu button without navMenu, so the list is always reachable", () => {
    render(
      <AppShell navItems={nav}>
        <p>Body</p>
      </AppShell>,
    );
    expect(screen.queryByRole("button", { name: "Menu" })).toBeNull();
    expect(document.getElementById("primary-nav-list")?.getAttribute("data-collapsed")).toBeNull();
  });

  it("collapses the list behind a Menu button that reports its state", () => {
    const { rerender } = render(
      <AppShell navItems={nav} navMenu={{ open: false, onToggle: () => undefined }}>
        <p>Body</p>
      </AppShell>,
    );
    const button = screen.getByRole("button", { name: "Menu" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.getAttribute("aria-controls")).toBe("primary-nav-list");
    expect(document.getElementById("primary-nav-list")?.getAttribute("data-collapsed")).toBe("true");
    rerender(
      <AppShell navItems={nav} navMenu={{ open: true, onToggle: () => undefined }}>
        <p>Body</p>
      </AppShell>,
    );
    expect(screen.getByRole("button", { name: "Menu" }).getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById("primary-nav-list")?.getAttribute("data-collapsed")).toBeNull();
  });

  it("offers a Search button that shows its panel only while open", () => {
    const shell = (open: boolean) => (
      <AppShell navItems={nav} search={{ open, onToggle: () => undefined, panel: <p>Search panel</p> }}>
        <p>Body</p>
      </AppShell>
    );
    const { rerender } = render(shell(false));
    const button = screen.getByRole("button", { name: "Search" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.getAttribute("aria-controls")).toBe("site-search");
    expect(document.getElementById("site-search")?.hidden).toBe(true);
    expect(screen.queryByText("Search panel")).toBeNull();
    rerender(shell(true));
    expect(screen.getByRole("button", { name: "Search" }).getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById("site-search")?.hidden).toBe(false);
    expect(screen.getByText("Search panel")).toBeTruthy();
  });

  it("renders account actions after the destinations and marks the current one", () => {
    render(
      <AppShell navItems={nav} actionItems={[{ href: "/auth/sign-in", label: "Sign in" }]} currentPath="/auth/sign-in">
        <p>Body</p>
      </AppShell>,
    );
    const primary = screen.getByRole("navigation", { name: "Primary" });
    const links = within(primary).getAllByRole("link").map((a) => a.textContent);
    expect(links).toEqual(["Home", "Robotics Universe", "Sign in"]);
    expect(within(primary).getByRole("link", { name: "Sign in" }).getAttribute("aria-current")).toBe("page");
    expect(within(primary).getAllByRole("listitem")).toHaveLength(3);
  });

  it("marks only the most specific matching destination as current", () => {
    render(
      <AppShell
        navItems={[
          { href: "/ready", label: "Readiness Academy" },
          { href: "/ready/cases", label: "Case Studies" },
        ]}
        currentPath="/ready/cases/viral-robot-video"
      >
        <p>Body</p>
      </AppShell>,
    );
    const primary = screen.getByRole("navigation", { name: "Primary" });
    expect(within(primary).getByRole("link", { name: "Case Studies" }).getAttribute("aria-current")).toBe("page");
    expect(within(primary).getByRole("link", { name: "Readiness Academy" }).getAttribute("aria-current")).toBeNull();
  });
});
