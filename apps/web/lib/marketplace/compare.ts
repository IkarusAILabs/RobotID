/**
 * Up to three published listings side by side (ADR-027). It adds nothing up and names no winner. What a
 * listing leaves out is shown in words and never as zero or "no".
 */
import { BASIS_TEXT, CONTROLS, type Claim } from "./assurance";
import { leadText, OPENNESS, orderText, outputText, PARTS, priceText, PRICING_MODELS, REGIONS, type OutputKind, type Part, type TermField } from "./commercial";
import { countryName } from "./countries";
import type { PublishedListing } from "./listings";
import { BASIS_LABELS, formatValue, STAGE_LABELS, type DetailField, type Specification, type TermKind } from "./solutions";
import { formatDay } from "../learning/academy";

export interface Cell {
  text: string;
  /** How far we have checked a document for it. Only for standards and cybersecurity. */
  label?: string;
}
export interface Row {
  name: string;
  /** One for each listing. An empty list means that the company has not provided it. */
  cells: Cell[][];
}
export interface Section {
  id: string;
  title: string;
  note: string;
  rows: Row[];
}

const cell = (text: string): Cell[] => (text ? [{ text }] : []);

/** The measure of the list, or the name and unit that a company chose itself. */
const specKey = (s: Specification): string => (s.measure ? `measure:${s.measure}` : `own:${s.name.toLowerCase()}:${s.unit}`);

export function compareListings(listings: readonly PublishedListing[]): Section[] {
  const row = (name: string, of: (l: PublishedListing) => Cell[]): Row => ({ name, cells: listings.map(of) });
  const text = (name: string, field: DetailField): Row => row(name, (l) => cell(l.solution.texts[field]));
  const terms = (name: string, kind: TermKind): Row =>
    row(name, (l) =>
      cell(
        l.solution.terms
          .filter((t) => t.kind === kind)
          .map((t) => t.name)
          .join(", "),
      ),
    );

  // Every measure that one of them names, in the order in which they come up.
  const specs = new Map<string, string>();
  for (const l of listings) for (const s of l.solution.specifications) if (!specs.has(specKey(s))) specs.set(specKey(s), s.name);
  const topics = new Map(listings.flatMap((l) => l.topics.map((t) => [t.code, t.name] as const)));

  const frameworksOf = (l: PublishedListing): Claim[] =>
    [...(l.solution.claims ?? []), ...(l.company.claims ?? [])].filter((c) => c.subject === "framework");
  const claimKey = (c: Claim): string => c.code || `own:${c.name.toLowerCase()}`;
  const frameworks = new Map(listings.flatMap((l) => frameworksOf(l).map((c) => [claimKey(c), c.name] as const)));
  const security = new Map(listings.flatMap((l) => l.securityTopics.map((t) => [t.code, t.name] as const)));
  const claimCell = (l: PublishedListing, c: Claim): Cell => {
    const status = l.assurance.get(c.id);
    const parts = [
      c.subject === "security" && CONTROLS[c.control] ? `${CONTROLS[c.control]}.` : "",
      BASIS_TEXT[c.basis] ?? "",
      c.edition ? `Edition or part: ${c.edition}.` : "",
      status?.replacedBy ? `This has been replaced by ${status.replacedBy}.` : "",
    ];
    return { text: parts.filter(Boolean).join(" "), label: status?.label ?? "" };
  };

  const output = (kind: OutputKind) => (l: PublishedListing): Cell[] => {
    const p = l.commercial.production.find((x) => x.kind === kind);
    const said = outputText(p);
    if (!p || !said) return [];
    const day = !p.onDate
      ? ""
      : kind === "demonstrated"
        ? `, reached on ${formatDay(p.onDate)}`
        : p.passed
          ? `, planned from ${formatDay(p.onDate)}. That day is over, and the company has not said whether it was reached`
          : `, planned from ${formatDay(p.onDate)}. Not possible yet`;
    return [{ text: `${said}${day}` }];
  };
  const updated = (d: { at: string; old: boolean } | null | undefined): Cell[] =>
    d ? cell(`${formatDay(d.at)}${d.old ? ". More than a year ago: ask whether it still holds" : ""}`) : [];
  const words = (name: string, field: TermField): Row => row(name, (l) => cell(l.solution.commercialTerms?.texts[field] ?? ""));

  return [
    {
      id: "about",
      title: "What it is for",
      note: "In the companies’ own words.",
      rows: [
        row("Company", (l) => cell([l.company.name, l.company.countryCode ? countryName(l.company.countryCode) : ""].filter(Boolean).join(", "))),
        row("Development stage", (l) => cell(l.solution.stage ? STAGE_LABELS[l.solution.stage] : "")),
        text("Product version", "product_version"),
        terms("Kinds of problem", "problem"),
        terms("Industries", "industry"),
        terms("Type of robot", "robot_type"),
        text("How it solves the problem", "how_it_solves"),
        text("Known limitations", "limitations"),
      ],
    },
    {
      id: "technical",
      title: "Technical",
      note: "Values are comparable only if the conditions are. A target has not been measured.",
      rows: [
        ...[...specs].map(([key, name]) =>
          row(name, (l) =>
            l.solution.specifications
              .filter((s) => specKey(s) === key)
              .map((s) => ({
                text: `${formatValue(s.value, s.unit)}. ${BASIS_LABELS[s.basis]}. ${s.conditions ? `Conditions: ${s.conditions}` : "Conditions not provided"}`,
              })),
          ),
        ),
        ...[...topics].map(([code, name]) =>
          row(name, (l) => {
            const c = l.solution.capabilities.find((x) => x.topic === code);
            if (!c) return [];
            if (c.answer === "not_disclosed") return cell("Not disclosed");
            return cell(c.answer === "not_applicable" ? `Not applicable: ${c.detail}` : c.detail);
          }),
        ),
      ],
    },
    {
      id: "assurance",
      title: "Standards and cybersecurity",
      note: "The label says how far we have checked a document. “Not provided” does not mean that a product fails a standard, and not every standard concerns every product.",
      rows: [
        ...[...frameworks].map(([key, name]) => row(name, (l) => frameworksOf(l).filter((c) => claimKey(c) === key).map((c) => claimCell(l, c)))),
        ...[...security].map(([code, name]) =>
          row(name, (l) => (l.solution.claims ?? []).filter((c) => c.subject === "security" && c.code === code).map((c) => claimCell(l, c))),
        ),
      ],
    },
    {
      id: "commercial",
      title: "Price, delivery and terms",
      note: "These are indications by the companies, not offers and not promises of delivery. We have not checked them, and we do not convert currencies. A concept or prototype cannot be ordered yet.",
      rows: [
        row("Indicative price", (l) => cell(priceText(l.commercial.offer))),
        row("How it is sold", (l) => cell(PRICING_MODELS[l.commercial.offer?.model ?? ""]?.label ?? "")),
        row("Smallest order", (l) => cell(orderText(l.commercial.offer))),
        row("Delivery time", (l) => cell(leadText(l.commercial.offer))),
        row("Price and delivery last updated", (l) => updated(l.commercial.offer)),
        row("Output possible now", output("current")),
        row("Highest output it has reached", output("demonstrated")),
        row("Planned output", output("planned")),
        row("Output last updated", (l) => updated(l.commercial.production[0])),
        row("Sold in", (l) => cell((l.solution.commercialTerms?.regions ?? []).map((r) => REGIONS[r]).join(", "))),
        words("Warranty", "warranty"),
        words("Maintenance", "maintenance"),
        words("Spare parts", "spare_parts"),
        words("Support", "support"),
      ],
    },
    {
      id: "openness",
      title: "Openness",
      note: "Stated by the companies. Open does not mean safer or better.",
      rows: (Object.keys(PARTS) as Part[]).map((part) =>
        row(PARTS[part], (l) => {
          const p = l.solution.openness?.find((x) => x.part === part);
          if (!p) return [];
          if (p.openness === "not_disclosed") return cell("Not disclosed");
          if (p.openness === "not_applicable") return cell("Not applicable");
          return cell(`${OPENNESS[p.openness] ?? ""}${p.licence ? `. Licence: ${p.licence}` : ""}`);
        }),
      ),
    },
  ];
}
