import { describe, expect, it } from "vitest";
import { isValidSupportPhone } from "@/lib/support-phone";

describe("support registration phone", () => {
  for (const p of ["77", "78", "71", "70", "73"]) it(`accepts ${p} prefix`, () => expect(isValidSupportPhone(`${p}1234567`)).toBe(true));
  it("rejects 8 digits", () => expect(isValidSupportPhone("77123456")).toBe(false));
  it("rejects 10 digits", () => expect(isValidSupportPhone("7712345678")).toBe(false));
  it("rejects other prefixes", () => { expect(isValidSupportPhone("721234567")).toBe(false); expect(isValidSupportPhone("791234567")).toBe(false); });
});
