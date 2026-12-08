import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, checkCode, codeFor, stepAt } from "./totp";

// RFC 6238 appendix B: the SHA-1 secret is the ASCII string "12345678901234567890".
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));

describe("time-based codes", () => {
  it("base32 round-trips", () => {
    const b = Buffer.from([0, 1, 2, 250, 251, 252, 253, 254, 255, 77]);
    expect(base32Decode(base32Encode(b)).equals(b)).toBe(true);
    expect(RFC_SECRET).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  });

  it("matches the RFC 6238 test values (8 digits)", () => {
    expect(codeFor(RFC_SECRET, stepAt(59_000), 8)).toBe("94287082");
    expect(codeFor(RFC_SECRET, stepAt(1_111_111_109_000), 8)).toBe("07081804");
    expect(codeFor(RFC_SECRET, stepAt(1_234_567_890_000), 8)).toBe("89005924");
    expect(codeFor(RFC_SECRET, stepAt(2_000_000_000_000), 8)).toBe("69279037");
  });

  it("accepts the current code and one step either side, nothing further", () => {
    const now = 1_234_567_890_000;
    const s = stepAt(now);
    expect(checkCode(RFC_SECRET, codeFor(RFC_SECRET, s), now, null)).toBe(s);
    expect(checkCode(RFC_SECRET, codeFor(RFC_SECRET, s - 1), now, null)).toBe(s - 1);
    expect(checkCode(RFC_SECRET, codeFor(RFC_SECRET, s + 1), now, null)).toBe(s + 1);
    expect(checkCode(RFC_SECRET, codeFor(RFC_SECRET, s - 2), now, null)).toBeNull();
    expect(checkCode(RFC_SECRET, codeFor(RFC_SECRET, s + 2), now, null)).toBeNull();
  });

  it("refuses a code that was already used", () => {
    const now = 1_234_567_890_000;
    const s = stepAt(now);
    const code = codeFor(RFC_SECRET, s);
    expect(checkCode(RFC_SECRET, code, now, s)).toBeNull();
    expect(checkCode(RFC_SECRET, code, now, s - 1)).toBe(s);
  });

  it("refuses anything that is not six digits", () => {
    expect(checkCode(RFC_SECRET, "12345", 0, null)).toBeNull();
    expect(checkCode(RFC_SECRET, "abcdef", 0, null)).toBeNull();
  });
});
