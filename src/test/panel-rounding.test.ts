import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULAS, electricalLayout } from "@/lib/formulas";
import { buildSystem, feasiblePanels, inverterOptions, panelsFor, rawPanels, roundedPanelCount, unitsFor, type InvPick } from "@/lib/sizing";

const f = { ...DEFAULT_FORMULAS, sun: 5.5, lvMaxKw: 20, coldFactor: 1, vmaxSingle: 425 };
const inv: InvPick = { key: "INV_DEYE_8K_1P", name: "Deye 8", kw: 8, hv: false, three: false, price: 1080, cost: 1080, units: 1 };
const items = [{ key: inv.key, name: inv.name, price: inv.price, unit: "حبة", category: "inverters" }, { key: "PV_SUNTECH_720", name: "720", price: 100, unit: "حبة", category: "panels" }];

describe("energy-aware minimum-string panel rounding", () => {
  it("250,000 bill rounds to eight electrically valid panels instead of forcing two strings", () => {
    const need = 250000 / 290 / 26;
    expect(rawPanels(need, f)).toBe(8);
    expect(electricalLayout(9, false, 1, f, inv.key).valid).toBe(false);
    expect(inverterOptions(items, need, false, f)).toMatchObject([{ key: inv.key, units: 1 }]);
    expect(panelsFor(need, inv, f)).toEqual({ panels: 8, strings: 1 });
    expect(buildSystem([], items, need, 70, inv, f)).toContainEqual(["PV_SUNTECH_720", 8]);
    expect(electricalLayout(8, false, 1, f, inv.key)).toMatchObject({ valid: true, lengths: [8] });
  });
  it("retains already valid 8-panel counts", () => {
    expect(feasiblePanels(8, inv, 1, f)).toEqual({ panels: 8, strings: 1 });
  });
  it("never exceeds real PV input to obtain a valid layout", () => {
    const limited = { ...f, pvMax: { ...f.pvMax, [inv.key]: 6.48 } };
    expect(feasiblePanels(9, inv, 1, limited)).toBeNull();
  });
  it("9.21 required panels round to nine on a model configuration that allows nine in one string", () => {
    const d = DEFAULT_FORMULAS;
    const need = 9.21 * d.panelW / 1000 * d.sun;
    expect(rawPanels(need, d)).toBe(9);
    expect(panelsFor(need, inv, d)).toEqual({ panels: 9, strings: 1 });
  });
  it("ten required panels use nine in one string at exactly 90% coverage", () => {
    expect(panelsFor(10 * DEFAULT_FORMULAS.panelW / 1000 * DEFAULT_FORMULAS.sun, inv, DEFAULT_FORMULAS)).toEqual({ panels: 9, strings: 1 });
  });
  it("never clamps below 90% of the exact requirement even if the rounded count suggests 90%", () => {
    expect(panelsFor(10.01 * DEFAULT_FORMULAS.panelW / 1000 * DEFAULT_FORMULAS.sun, inv, DEFAULT_FORMULAS)).toEqual({ panels: 11, strings: 2 });
  });
  it("does not remove a panel unless it saves a string", () => {
    expect(feasiblePanels(8, inv, 1, DEFAULT_FORMULAS)).toEqual({ panels: 8, strings: 1 });
  });
  it("does not remove two panels to force a nine-panel string", () => {
    expect(panelsFor(10.5 * DEFAULT_FORMULAS.panelW / 1000 * DEFAULT_FORMULAS.sun, inv, DEFAULT_FORMULAS)).toEqual({ panels: 11, strings: 2 });
  });
  it("nineteen HV panels round upward to two equal strings", () => {
    const hv = { ...inv, key: "INV_DEYE_30K_3P_HV", kw: 30, hv: true, three: true };
    expect(feasiblePanels(19, hv, 1, DEFAULT_FORMULAS)).toEqual({ panels: 20, strings: 2 });
  });
  it("preserves the configured eight-panel voltage limit instead of assuming nine", () => {
    expect(feasiblePanels(10, inv, 1, f)).toEqual({ panels: 10, strings: 2 });
    expect(feasiblePanels(9, inv, 1, f)).toEqual({ panels: 10, strings: 2 });
  });
  it("allows eight instead of a rounded nine only when exact energy coverage exceeds 90%", () => {
    expect(feasiblePanels(9, inv, 1, f, 8.88)).toEqual({ panels: 8, strings: 1 });
    expect(feasiblePanels(9, inv, 1, f, 8.9)).toEqual({ panels: 10, strings: 2 });
  });
  it("keeps at least one string per inverter and enough inverters for the peak load", () => {
    const two = { ...inv, key: "INV_DEYE_12K_1P", kw: 12, units: 2 };
    const need = 19 * DEFAULT_FORMULAS.panelW / 1000 * DEFAULT_FORMULAS.sun;
    expect(unitsFor(two, need, 24, DEFAULT_FORMULAS)).toBe(2);
    expect(panelsFor(need, two, DEFAULT_FORMULAS)).toEqual({ panels: 18, strings: 2 });
    expect(electricalLayout(18, false, 2, DEFAULT_FORMULAS, two.key).connections.map((x) => x.inverter)).toEqual([1, 2]);
  });
  it("rounds half panels upward and does not allow a large deficit for tiny systems", () => {
    expect(roundedPanelCount(9.5)).toBe(10);
    expect(roundedPanelCount(2.49)).toBe(3);
  });
});