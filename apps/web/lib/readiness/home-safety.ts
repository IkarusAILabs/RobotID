/**
 * The text of the home-safety guide (home-question.ts has the question it answers). It explains public documents
 * and what to ask. It is general information about marks and standards, never a verdict on a
 * robot, and never legal advice (readiness content policy §4 to §6).
 */
export interface SafetyCheck {
  title: string;
  why: string;
  ask: string;
}

export const SAFETY_CHECKS: readonly SafetyCheck[] = [
  {
    title: "Is it made for homes?",
    why: "A robot built for a factory, a shop or a laboratory may rely on trained staff, fences or clear floors. A home has children, pets, stairs and visitors.",
    ask: "Does the maker say in writing that this model is for household use, and who should not use it or be near it?",
  },
  {
    title: "Which safety standards apply, and who checked?",
    why: "A maker's own statement and a test by an independent body are both useful, but they are different kinds of evidence.",
    ask: "Which standard, which edition and which exact model? Did you assess it yourselves, or did an independent body? Can I see the certificate or declaration?",
  },
  {
    title: "How does it stop, and who can control it?",
    why: "You need to know what the robot does when something is in its way, when the power or internet fails, and when a person wants it to stop.",
    ask: "How do I stop it at once? What does it do if it loses its connection? Can anyone operate it or see through it from elsewhere, and how will I know?",
  },
  {
    title: "Will it stay secure, and what does it record?",
    why: "Many home robots have cameras, microphones, maps and an internet connection. Security problems are often fixed by updates.",
    ask: "Until what date will it get security updates? What does it record, where is that kept, and can I switch it off or delete it?",
  },
  {
    title: "What happens if something goes wrong?",
    why: "Problems are sometimes found after a product is sold. You want to hear about them and know who will help.",
    ask: "Who do I contact, who repairs it, and how will you tell me about a safety notice or a recall?",
  },
];

export interface MarkOrStandard {
  name: string;
  about: string;
  source: { label: string; href: string };
}

/** What a reader may see on a product or in its documents. Each entry links to the page it rests on. */
export const MARKS: readonly MarkOrStandard[] = [
  {
    name: "CE marking",
    about:
      "The maker declares that the product meets the EU rules that apply to it. It does not mean that the EU or another authority has approved the product as safe. Not every product needs it.",
    source: {
      label: "European Commission: CE marking",
      href: "https://single-market-economy.ec.europa.eu/single-market/goods/ce-marking_en",
    },
  },
  {
    name: "UKCA marking",
    about:
      "In Great Britain, a UKCA or CE marking shows that the maker believes the product meets the relevant product requirements.",
    source: {
      label: "GOV.UK: UKCA and CE marked products",
      href: "https://www.gov.uk/guidance/placing-ukca-or-ce-marked-products-on-the-market-in-great-britain",
    },
  },
];

export const STANDARDS: readonly MarkOrStandard[] = [
  {
    name: "ISO 13482: personal care and service robots",
    about:
      "Safety requirements for robots that help people directly. ISO also lists a newer edition that covers service robots more widely, so ask which edition was used.",
    source: { label: "ISO: ISO 13482", href: "https://www.iso.org/standard/83498.html" },
  },
  {
    name: "UL 3300: consumer and service robots",
    about: "A safety standard for service, communication, information, education and entertainment robots, used in the United States and Canada.",
    source: {
      label: "UL Solutions: consumer and commercial robots",
      href: "https://www.ul.com/services/consumer-and-commercial-robots",
    },
  },
  {
    name: "IEC 60335-2-2: household vacuum cleaners",
    about: "Electrical safety for vacuum cleaners used at home, including automatic battery-operated cleaners.",
    source: { label: "IEC: IEC 60335-2-2", href: "https://webstore.iec.ch/en/publication/61319" },
  },
  {
    name: "ETSI EN 303 645: security of connected home products",
    about: "Basic cyber security for consumer devices that go online. It is about security, not about movement, heat or electrical safety.",
    source: {
      label: "ETSI: EN 303 645 (PDF)",
      href: "https://www.etsi.org/deliver/etsi_en/303600_303699/303645/03.01.03_60/en_303645v030103p.pdf",
    },
  },
  {
    name: "ISO 10218: industrial robots",
    about: "For robots in industrial settings. It says that it does not apply to consumer products, so it does not tell you about use at home.",
    source: {
      label: "BSI: ISO 10218-1:2025",
      href: "https://knowledge.bsigroup.com/products/robotics-safety-requirements-industrial-robots",
    },
  },
];
