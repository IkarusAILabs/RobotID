import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { licenceTextFromForm } from "./licence-text";

const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

describe("licenceTextFromForm", () => {
  it("keeps the text that matches the file's hash when a record is saved again", () => {
    // Like the Apache licence: spaces before the title, and a line break at the end.
    const file = "                 A Licence\n\n  1. Terms.\n";
    const sentByBrowser = file.replace(/\n/g, "\r\n");
    expect(sha256(licenceTextFromForm(sentByBrowser))).toBe(sha256(file));
  });

  it("treats blank or missing text as none", () => {
    for (const v of ["", " \r\n ", null, undefined]) expect(licenceTextFromForm(v)).toBe("");
  });
});
