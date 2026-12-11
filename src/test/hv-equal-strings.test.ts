import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULAS as D, electricalLayout, quoteStringLayout } from "@/lib/formulas";
import { buildSystem, feasiblePanels, panelsFor, type InvPick } from "@/lib/sizing";
import { allocateStrings } from "@/lib/string-layout";

const inv: InvPick = { key: "INV_DEYE_30K_3P_HV", name: "Deye 30", kw: 30, hv: true, three: true, price: 2800, units: 2, cost: 5600 };
const f = { ...D, sun: 5.5, days: 30, panelVoc: 48.5, coldFactor: 1, vmaxHV: 850 };
const items = [{ key: inv.key, name: inv.name, category: "inverters", price: inv.price, unit: "حبة" }, { key: "PV_SUNTECH_720", name: "720 W", category: "panels", price: 100, unit: "حبة" }];

describe("equal HV strings", () => {
  it.each([[80, 14, 84, 6], [96, 14, 98, 7], [50, 17, 51, 3], [52, 13, 52, 4]])("%i panels at a %i-panel limit round to %i panels in %i strings", (required, max, panels, strings) => {
    const settings = { ...f, vmaxHV: max * f.panelVoc, pvLimits: {} };
    expect(feasiblePanels(required, inv, 2, settings)).toEqual({ panels, strings });
    expect(electricalLayout(panels, "hv", 2, settings, inv.key, settings.panelW, true).lengths).toEqual(Array.from({ length: strings }, () => panels / strings));
  });
  it("allows six extra panels when this preserves the minimum string count", () => {
    expect(feasiblePanels(130, { ...inv, key: "INV_DEYE_80K_3P_HV", kw: 80 }, 1, f)).toEqual({ panels: 136, strings: 8 });
  });
  it("11610 monthly kWh produces 102 actual quote panels and six strings of 17", () => {
    const lines = buildSystem([], items, 11610 / 30, 50, inv, f).map(([key, qty]) => ({ key, qty, name: key }));
    expect(lines).toContainEqual({ key: "PV_SUNTECH_720", qty: 102, name: "PV_SUNTECH_720" });
    const plan = quoteStringLayout(lines, items, f);
    expect(plan).toMatchObject({ valid: true, strings: 6, lengths: [17, 17, 17, 17, 17, 17] });
    expect(plan.connections.filter((c) => c.inverter === 1)).toHaveLength(3);
    expect(plan.connections.filter((c) => c.inverter === 2)).toHaveLength(3);
  });
  it("does not exceed real PV input when 102 panels cannot fit", () => {
    const limited = { ...f, pvMax: { ...f.pvMax, [inv.key]: 35.28 } };
    expect(feasiblePanels(98, inv, 2, limited)).toBeNull();
    expect(electricalLayout(102, "hv", 2, limited, inv.key, f.panelW, true).valid).toBe(false);
  });
  it("rejects a layout when actual MPPT current cannot support the panel", () => {
    const limits = f.pvLimits[inv.key];
    if (!limits) throw new Error("Missing model limits");
    const limited = { ...f, pvLimits: { ...f.pvLimits, [inv.key]: { ...limits, amps: [10, 10, 10] } } };
    expect(feasiblePanels(98, inv, 2, limited)).toBeNull();
  });
  it("keeps at least one string on each inverter", () => {
    expect(allocateStrings({ panels: 28, maxPer: 14, inverters: 3, equalLengths: true })).toMatchObject({ valid: true, strings: 4, lengths: [7, 7, 7, 7] });
  });
  it("does not invent additional panels when inspecting a manually edited quote", () => {
    const plan = quoteStringLayout([{ key: inv.key, qty: 2, name: inv.name }, { key: "PV_SUNTECH_720", qty: 98, name: "720 W" }], items, f);
    expect(plan.lengths.reduce((a, b) => a + b, 0)).toBe(98);
    expect(panelsFor(11610 / 30, inv, f)).toEqual({ panels: 102, strings: 6 });
  });
});