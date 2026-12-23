import { describe, expect, it } from "vitest";
import { parseHistory } from "./history";

const v1 = { version_no: 1, published_at: "2026-12-01T09:00:00+00:00", status_from: null, status_to: "Pilot", added: [], retired: [] };
const v2 = {
  version_no: 2,
  published_at: "2026-12-20T09:00:00+00:00",
  status_from: "Pilot",
  status_to: "Discontinued",
  added: [{ id: "b", property: "payload_kg", value: "15", unit: "kg" }],
  retired: [
    { id: "a", property: "payload_kg", value: "12 kg", unit: "kg", published_from: "2026-12-01T09:00:00+00:00" },
    { id: "d", property: "limitation", value: null, unit: null, published_from: "2026-12-01T09:00:00+00:00" },
  ],
};

describe("profile history", () => {
  it("gives a superseded value its start and end dates", () => {
    const [latest, first] = parseHistory([v2, v1]);
    expect(latest).toMatchObject({ versionNo: 2, publishedOn: "2026-12-20", statusChange: { from: "Pilot", to: "Discontinued" } });
    expect(latest?.added).toEqual([{ id: "b", property: "payload_kg", value: "15 kg" }]);
    expect(latest?.retired[0]).toEqual({ id: "a", property: "payload_kg", value: "12 kg", publishedFrom: "2026-12-01" });
    expect(first?.statusChange).toBeNull();
  });

  it("keeps a retired allegation without its value, and drops data it does not recognise", () => {
    expect(parseHistory([v2])[0]?.retired[1]?.value).toBeNull();
    expect(parseHistory([{ version_no: 2 }])).toEqual([]);
    expect(parseHistory(null)).toEqual([]);
  });
});
