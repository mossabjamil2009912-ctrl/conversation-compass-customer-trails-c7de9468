import { describe, it, expect } from "vitest";
import { acCableKey, applyEquations, DEFAULT_FORMULAS } from "@/lib/formulas";

describe("AC cable inverter → panel", () => {
  it("picks cross-section by inverter size", () => {
    expect(acCableKey(8, false)).toBeNull();
    expect(acCableKey(8, true)).toBeNull();
    expect(acCableKey(16, false)).toBe("AC_CABLE_3x25");
    expect(acCableKey(20, true)).toBe("AC_CABLE_4x10");
    expect(acCableKey(125, true)).toBe("AC_CABLE_4x120");
    expect(acCableKey(12, false)).toBeNull();
    expect(acCableKey(12, true)).toBeNull();
  });
  it("adds 4 m per inverter", () => {
    const items = [
      { key: "PV", name: "p", unit: null, price: 1, category: "panels" },
      { key: "INV_DEYE_50K_3P_HV", name: "i", unit: null, price: 1, category: "inverters" },
      { key: "AC_CABLE_4x35", name: "c", unit: "م", price: 9, category: "ac_cables" },
    ];
    const L = (key: string, qty: number) => ({ key, name: key, unit: null, price: 1, qty, specs: [] });
    const o = applyEquations([L("PV", 100), L("INV_DEYE_50K_3P_HV", 2)], items, () => null, DEFAULT_FORMULAS);
    expect(o.find((l) => l.key === "AC_CABLE_4x35")?.qty).toBe(8);
  });
});

describe("AC cable metres per inverter is editable", () => {
  it("uses acCablePerInv", () => {
    const items = [
      { key: "PV", name: "p", unit: null, price: 1, category: "panels" },
      { key: "INV_DEYE_50K_3P_HV", name: "i", unit: null, price: 1, category: "inverters" },
      { key: "AC_CABLE_4x35", name: "c", unit: "م", price: 9, category: "ac_cables" },
    ];
    const L = (key: string, qty: number) => ({ key, name: key, unit: null, price: 1, qty, specs: [] });
    const o = applyEquations([L("PV", 100), L("INV_DEYE_50K_3P_HV", 2)], items, () => null, { ...DEFAULT_FORMULAS, acCablePerInv: 6 });
    expect(o.find((l) => l.key === "AC_CABLE_4x35")?.qty).toBe(12);
  });
  it("uses edited section table", () => {
    expect(acCableKey(50, true, { acTable1P: [], acTable3P: [[60, 50]] })).toBe("AC_CABLE_4x50");
  });
});

describe("AC cable scope", () => {
  const items = [
    { key: "PV", name: "p", unit: null, price: 1, category: "panels" },
    { key: "INV_DEYE_16K_1P", name: "i", unit: null, price: 1, category: "inverters" },
    { key: "AC_CABLE_3x25", name: "c", unit: "م", price: 9, category: "ac_cables" },
  ];
  const L = (key: string, qty: number) => ({ key, name: key, unit: null, price: 1, qty, specs: [] });
  it("residential systems get no AC cable", () => {
    const o = applyEquations([L("PV", 20), L("INV_DEYE_16K_1P", 1)], items, () => null, DEFAULT_FORMULAS, "res");
    expect(o.some((l) => l.key.startsWith("AC_CABLE_"))).toBe(false);
  });
  it("commercial 16 kW still gets AC cable", () => {
    const o = applyEquations([L("PV", 20), L("INV_DEYE_16K_1P", 1)], items, () => null, DEFAULT_FORMULAS, "com");
    expect(o.find((l) => l.key === "AC_CABLE_3x25")?.qty).toBe(4);
  });
});
