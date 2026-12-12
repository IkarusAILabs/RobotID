import { expect, test } from "@playwright/test";
import { extractOtp, totp } from "./helpers";

// RFC 6238 Appendix B (SHA-1), truncated to 6 digits. Secret "12345678901234567890" in base32.
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

test("TOTP helper matches the RFC 6238 test vectors", () => {
  expect(totp(RFC_SECRET, 59_000)).toBe("287082");
  expect(totp(RFC_SECRET, 1_111_111_109_000)).toBe("081804");
  expect(totp(RFC_SECRET, 1_234_567_890_000)).toBe("005924");
  expect(totp(RFC_SECRET, 2_000_000_000_000)).toBe("279037");
});

test("OTP extraction prefers the labelled code and ignores digits inside tokens", () => {
  expect(extractOtp("Follow this link http://x/verify?token=ab123456cd. Alternatively, enter the code: 654321")).toBe(
    "654321",
  );
  expect(extractOtp("Your code is 123456")).toBe("123456");
  expect(extractOtp("no code here 12345")).toBeNull();
});
