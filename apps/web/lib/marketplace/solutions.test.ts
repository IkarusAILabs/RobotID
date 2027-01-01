import { describe, expect, it } from "vitest";
import {
  DETAIL_FIELDS,
  formatValue,
  parseCapabilities,
  parseDetails,
  parseImageText,
  parseSolutionList,
  parseSolutionWorkspace,
  parseSpecifications,
} from "./solutions";

const reader = (values: Record<string, unknown>) => (name: string) => values[name] ?? null;
const errorsOf = (r: { ok: boolean; fieldErrors?: Record<string, string> }) => Object.keys(r.fieldErrors ?? {});

describe("reading solutions", () => {
  const payload = {
    id: "s",
    company_id: "c",
    revision: 4,
    can_delete: true,
    can_submit: false,
    listing: { content_hash: "h", company: { format: 1, name: "Arms Ltd" }, company_gaps: [], submitted: null, published: null, answer: null },
    gaps: ["image", 3],
    options: [{ code: "payload", kind: "measure", name: "Payload", unit: "kg", hint: null }, { code: "x", kind: "odd" }],
    document: {
      format: 1,
      name: "Arm",
      summary: null,
      stage: "pilot",
      terms: [{ code: "mining", kind: "industry", name: "Mining" }],
      capabilities: [{ topic: "ai", name: "Use of AI", answer: "not_disclosed", detail: null }, { topic: "x", answer: "maybe" }],
      specifications: [
        { measure: "payload", name: "Payload", value: 5.5, unit: "kg", conditions: null, basis: "measured" },
        { measure: null, name: "Odd", value: "5", basis: "measured" },
      ],
      images: [{ id: "i", path: "p", alt: "A", main: true }],
    },
  };

  it("keeps what is missing as empty, and drops what it does not know", () => {
    const s = parseSolutionWorkspace(payload);
    expect(s?.document.texts.summary).toBe("");
    expect(s?.document.stage).toBe("pilot");
    expect(s?.gaps).toEqual(["image"]);
    expect(s?.options.map((o) => o.code)).toEqual(["payload"]);
    expect(s?.document.capabilities).toEqual([{ topic: "ai", name: "Use of AI", answer: "not_disclosed", detail: "" }]);
    expect(s?.document.specifications).toHaveLength(1);
  });

  it("does not guess at another format", () => {
    expect(parseSolutionWorkspace({ ...payload, document: { ...payload.document, format: 2 } })).toBeNull();
    for (const odd of [null, [], {}, { ...payload, revision: "4" }, { ...payload, listing: null }]) expect(parseSolutionWorkspace(odd)).toBeNull();
    expect(parseSolutionList({})).toBeNull();
    expect(parseSolutionList([{ id: "s", name: "Arm", stage: "odd", gaps: 2, published: true, answer: "yes" }, {}])).toEqual([
      { id: "s", name: "Arm", stage: null, gaps: 2, submitted: false, published: true, answer: false },
    ]);
  });

  it("writes numbers with their unit", () => {
    expect(formatValue(1250.5, "kg")).toBe("1,250.5 kg");
    expect(formatValue(6, "")).toBe("6");
  });
});

describe("checking what people type", () => {
  it("tidies details, and needs only a name", () => {
    const r = parseDetails(reader({ name: " Picker  Arm ", description: " One.\r\nTwo. " }));
    expect(r.ok && r.value.name).toBe("Picker Arm");
    expect(r.ok && r.value.description).toBe("One.\nTwo.");
    expect(r.ok && r.value.stage).toBe("");
    expect(errorsOf(parseDetails(reader({ name: "x", video_url: "http://example.test", limitations: "x".repeat(2001) })))).toEqual([
      "video_url",
      "limitations",
      "name",
    ]);
  });

  it("checks every address field", () => {
    for (const f of DETAIL_FIELDS.filter((x) => x.kind === "url"))
      expect(errorsOf(parseDetails(reader({ name: "Arm", [f.name]: "javascript:alert(1)" })))).toEqual([f.name]);
  });

  it("tells no answer, not disclosed and not applicable apart, and drops nothing typed", () => {
    const topics = ["ai", "sensors", "navigation", "software"];
    expect(
      parseCapabilities(
        reader({ answer_ai: "not_disclosed", answer_sensors: "stated", detail_sensors: "Two cameras", answer_navigation: "not_applicable", detail_navigation: "Fixed" }),
        topics,
      ),
    ).toEqual({
      ok: true,
      value: {
        ai: { answer: "not_disclosed", detail: "" },
        sensors: { answer: "stated", detail: "Two cameras" },
        navigation: { answer: "not_applicable", detail: "Fixed" },
      },
    });
    expect(
      errorsOf(
        parseCapabilities(
          reader({ answer_ai: "not_disclosed", detail_ai: "Text", answer_sensors: "stated", answer_navigation: "not_applicable", detail_software: "Text" }),
          topics,
        ),
      ),
    ).toEqual(["detail_ai", "detail_sensors", "detail_navigation", "answer_software"]);
  });

  it("leaves out empty specification rows and explains the others", () => {
    const r = parseSpecifications(reader({ measure_0: "payload", value_0: "5.5", basis_0: "measured", name_2: "Picks", unit_2: "an hour", value_2: "600", basis_2: "target" }), 5);
    expect(r.ok && r.value.map((x) => x.measure || x.name)).toEqual(["payload", "Picks"]);
    expect(errorsOf(parseSpecifications(reader({ value_0: "about 5", measure_1: "payload", name_1: "Load", value_1: "5", basis_1: "guess" }), 2))).toEqual([
      "measure_0",
      "value_0",
      "basis_0",
      "name_1",
      "basis_1",
    ]);
  });

  it("needs a description of an image and the right to publish it", () => {
    expect(parseImageText(reader({ alt: "A white arm", rights: "yes" }))).toEqual({ ok: true, value: "A white arm" });
    expect(errorsOf(parseImageText(reader({ alt: "Arm" })))).toEqual(["alt", "rights"]);
  });
});
