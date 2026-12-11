import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULAS } from "@/lib/formulas";
import { unitsFor } from "@/lib/sizing";

describe("Deye datasheet PV Input limits (not PV Access)", () => {
  it("Deye 50 accepts 80 kWp instead of 65", () => {
    expect(DEFAULT_FORMULAS.pvMax["INV_DEYE_50K_3P_HV"]).toBe(80);
    const inv = { key: "INV_DEYE_50K_3P_HV", name: "", kw: 50, three: true, hv: true, price: 1 };
    expect(unitsFor(inv, 375, 0, DEFAULT_FORMULAS)).toBe(1);
    expect(unitsFor(inv, 450, 0, DEFAULT_FORMULAS)).toBe(2);
  });
  it("Deye 30 accepts 48 kWp instead of 39", () => {
    expect(DEFAULT_FORMULAS.pvMax["INV_DEYE_30K_3P_HV"]).toBe(48);
  });
  it("Deye 16 three-phase accepts 25.6 kWp instead of 24", () => {
    expect(DEFAULT_FORMULAS.pvMax["INV_DEYE_16K_3P"]).toBe(25.6);
  });
  it("Deye 20 three-phase accepts 32 kWp instead of 30", () => {
    expect(DEFAULT_FORMULAS.pvMax["INV_DEYE_20K_3P"]).toBe(32);
  });
  it("Deye 80 remains 128 kWp, not the 160 kWp access rating", () => {
    expect(DEFAULT_FORMULAS.pvMax["INV_DEYE_80K_3P_HV"]).toBe(128);
  });
});