import { describe, it, expect } from "vitest";
import { DEFAULT_FORMULAS as D, applyEquations, pickGridPanel, type EqItem, type EqLine } from "@/lib/formulas";
import { sldData } from "@/lib/sld-data";
import { extraBundles } from "@/lib/extra-bundles";

const item = (key: string, category: string, name: string, specs: string[] = []): EqItem => ({ key, category, name, unit: "حبة", price: 0, specs, active: true, kind: "item" });
const grid = (kw: number, n: number, br: number, main: number) => item(`grid_${kw}_${n}`, "grid_panels", `لوحة AC Protection Grid ${kw}kw`, [`قاطع رئيسي MCCB 4P ${main}A`, `قاطع فرعي MCCB 4P ${br}A عدد (${n})`, "مانع صواعق AC SPD 4P 40kA"]);
const CAT: EqItem[] = [
  item("PV_SUNTECH_720", "panels", "ألواح 720"),
  item("INV_SOLIS_125K_3P_HV", "inverters", "إنفرتر سوليس 125 كيلو جهد عالي"),
  item("INV_DEYE_30K_3P_HV", "inverters", "إنفرتر دايا 30 كيلو جهد عالي"),
  item("DCBOX_1500_6", "dc_boxes", "صندوق DC 6"), item("cable", "cables", "كابل DC"), item("mc4_connector", "cables", "MC4"),
  item("ac_16", "combiner_panels", "لوحة تجميع تيار متردد 125kw", ["قاطع فرعي MCCB 4P 300A عدد (2)", "قاطع رئيسي MCCB 4P 600A"]),
  item("ac_30_1", "ac_panel", "لوحة حماية تيار متردد 30kw", ["قاطع دخول MCCB 4P 175A", "قاطع خروج MCCB 4P 175A"]),
  grid(125, 2, 250, 600), grid(125, 3, 250, 800), grid(30, 2, 63, 125),
];
const line = (key: string, qty: number): EqLine => ({ key, name: CAT.find((i) => i.key === key)?.name ?? key, unit: "حبة", price: 0, qty, specs: [] });
const run = (inv: string, invQty: number, panels: number, f = D) => applyEquations([line("PV_SUNTECH_720", panels), line(inv, invQty), line("DCBOX_1500_6", 1), line("ac_16", 1), line("cable", 1), line("mc4_connector", 1)], CAT, () => null, f);

describe("AC Protection Grid", () => {
  it("selects grid_30_2 for two HV inverters with imported JSON-string specifications", () => {
    const imported = CAT.map((i) => ({ ...i, specs: JSON.stringify(i.specs) }));
    expect(pickGridPanel(imported, [{ key: "INV_DEYE_30K_3P_HV", qty: 2 }], D).item?.key).toBe("grid_30_2");
  });
  it("does not invent protection ratings from malformed specifications", () => {
    const malformed = CAT.map((i) => ({ ...i, specs: "[broken" }));
    expect(pickGridPanel(malformed, [{ key: "INV_DEYE_30K_3P_HV", qty: 2 }], D).item).toBeUndefined();
  });
  it("2 × 125kW HV adds grid_125_2 (main ≥ 475A, branch ≥ 237.5A)", () => {
    const p = pickGridPanel(CAT, [{ key: "INV_SOLIS_125K_3P_HV", qty: 2 }], D);
    expect(p.reqMainA).toBeCloseTo(474.9, 0);
    expect(p.item?.key).toBe("grid_125_2");
  });
  it("3 inverters need a 3-branch panel", () => {
    expect(pickGridPanel(CAT, [{ key: "INV_SOLIS_125K_3P_HV", qty: 3 }], D).item?.key).toBe("grid_125_3");
  });
  it("is never added automatically by the equations", () => {
    expect(run("INV_SOLIS_125K_3P_HV", 2, 360).some((l) => l.key.startsWith("grid_"))).toBe(false);
  });
  it("is added only when the user picks the option", () => {
    const g = pickGridPanel(CAT, [{ key: "INV_SOLIS_125K_3P_HV", qty: 2 }], D).item;
    const sel = { gnd: false, lp: false, mount: null };
    expect(extraBundles({ ...sel, grid: false }, 2, 360, CAT, g)).toEqual([]);
    expect(extraBundles({ ...sel, grid: true }, 2, 360, CAT, g).map((l) => [l.key, l.qty])).toEqual([["grid_125_2", 1]]);
  });
  it("a chosen panel survives re-running the equations", () => {
    const lines = [line("PV_SUNTECH_720", 360), line("INV_SOLIS_125K_3P_HV", 2), line("DCBOX_1500_6", 1), line("ac_16", 1), line("cable", 1), line("mc4_connector", 1), line("grid_125_2", 1)];
    expect(applyEquations(lines, CAT, () => null, D).some((l) => l.key === "grid_125_2")).toBe(true);
  });
  it("SLD shows the grid board with main, branches (x2) and SPD", () => {
    const g = CAT.find((i) => i.key === "grid_125_2")!;
    const q = sldData({ kw: 125, invCount: 2, three: true, panels: 360, panelW: 720, batKwh: 96 }, { inverter: { brand: "Solis", model: "x", qty: 2, key: "INV_SOLIS_125K_3P_HV", specs: [] }, equipment: [{ key: g.key, name: g.name, qty: 1, category: "grid_panels", specs: g.specs as string[] }] } as never, D);
    expect(q.gridRows).toContain("Main: MCCB 4P 600A");
    expect(q.gridRows.some((r) => r.startsWith("Sub:") && r.includes("(x2)"))).toBe(true);
    expect(q.gridRows.some((r) => r.startsWith("SPD:"))).toBe(true);
  });
});
