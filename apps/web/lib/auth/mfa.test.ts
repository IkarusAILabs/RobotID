import { describe, expect, it } from "vitest";
import { formatTotpSecret, qrCodeToDataUri, summariseFactors, verifiedTotpFactor } from "./mfa";

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect fill="#000" width="1" height="1"/></svg>';

describe("qrCodeToDataUri", () => {
  it("re-encodes a utf-8 SVG data URI as base64", () => {
    const uri = qrCodeToDataUri(`data:image/svg+xml;utf-8,${SVG}`);
    expect(uri).toMatch(/^data:image\/svg\+xml;base64,/);
    const decoded = Buffer.from(uri!.split(",")[1]!, "base64").toString("utf8");
    expect(decoded).toBe(SVG);
  });

  it("accepts raw SVG and base64 URIs, rejects anything else", () => {
    expect(qrCodeToDataUri(SVG)).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(qrCodeToDataUri("data:image/svg+xml;base64,AAAA")).toBe("data:image/svg+xml;base64,AAAA");
    expect(qrCodeToDataUri("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(qrCodeToDataUri(undefined)).toBeNull();
  });
});

describe("factors", () => {
  it("formats the secret in groups of four", () => {
    expect(formatTotpSecret("JBSWY3DPEHPK3PXP")).toBe("JBSW Y3DP EHPK 3PXP");
  });

  it("finds the verified TOTP factor", () => {
    const factors = summariseFactors({
      all: [
        { id: "a", status: "unverified", factor_type: "totp" },
        { id: "b", status: "verified", factor_type: "totp" },
      ],
    });
    expect(verifiedTotpFactor(factors)?.id).toBe("b");
    expect(verifiedTotpFactor(summariseFactors(null))).toBeNull();
  });
});
