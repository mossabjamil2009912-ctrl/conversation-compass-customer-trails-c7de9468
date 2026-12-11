import { describe, it, expect } from "vitest";
import { sldData } from "@/lib/sld-data";
import { itemsFromLines, type QuoteLine } from "@/lib/report-items";

const inv: QuoteLine = { key: "INV_DEYE_8K_1P", name: "إنفرتر دايا 8 كيلو", category: "inverters", qty: 1, specs: ["الموديل: SUN-8K-SG02LP1-EU-AM2-P", "الحد الأقصى لتيار الشحن امبير 190:"] };
const spec = { kw: 8, invCount: 1, three: false, panels: 9, panelW: 720, batKwh: 0 };
describe("quote-derived SLD comparisons", () => {
  it("uses connected versus physical MPPT and PV limits", () => {
    const q = sldData(spec, itemsFromLines([inv]));
    expect(q.maxPv).toBe(12.8);
    expect(q.tracks.length).toBe(2);
    expect(q.tracks.filter((t) => t.strings).length).toBe(1);
    expect(q.tracks[0]?.amps).toBe(17.81);
    expect(q.tracks[0]?.max).toBe(32);
    expect(q.plan.lengths.reduce((a, b) => a + b, 0)).toBe(9);
  });
  it("omits SPD when absent from the quote", () => {
    const q = sldData(spec, itemsFromLines([inv]));
    expect(q.spdDc.length + q.spdAc.length).toBe(0);
  });
  it("omits RCD when absent from the quote", () => {
    expect(sldData(spec, itemsFromLines([inv])).rcds).toHaveLength(0);
  });
  it("DC SPD does not invent an AC SPD", () => {
    const q = sldData(spec, itemsFromLines([inv, { name: "DC SPD 600V", qty: 1 }]));
    expect(q.spdDc).toHaveLength(1);
    expect(q.spdAc).toHaveLength(0);
  });
  it("zero-quantity protection and lightning rods are not SPDs", () => {
    const q = sldData(spec, itemsFromLines([inv, { name: "AC SPD", qty: 0 }, { name: "مانعة الصواعق", category: "lightning", qty: 1 }]));
    expect(q.spdDc.length + q.spdAc.length).toBe(0);
    expect(q.lightning).toBe(true);
  });
  it("uses DC board capacity and breaker from its actual quote specifications", () => {
    const q = sldData(spec, itemsFromLines([inv, { category: "dc_boxes", name: "صندوق حماية", qty: 2, specs: ["عدد المجموعات 4", "DC MCB 2P 1000V 32A"] }]));
    expect(q.dcCapacity).toBe(8);
    expect(q.dc.length).toBe(1);
  });
  it("HV battery without a controller does not invent rack voltage", () => {
    const q = sldData({ ...spec, kw: 30, three: true, panels: 30, batKwh: 96 }, itemsFromLines([{ ...inv, key: "INV_DEYE_30K_3P_HV" }, { category: "batteries", name: "بطارية بايلونتك", qty: 6, specs: ["فولتية البطارية : 51.2 فولت"] }]));
    expect(q.batV).toBeUndefined();
    expect(q.batteryRows).toContain("Vbat / Vrack: 51.2 / — V");
  });
  it("splits AC board breakers: incoming to AC Protection, outgoing to EPS", () => {
    const q = sldData(spec, itemsFromLines([inv, { key: "ac_01", category: "ac_panel", name: "لوحة حماية تيار متردد سنجل فاز", qty: 1, specs: ["قاطع تيار متردد لدخول الكهرباء للإنفرتر MCB 2P 63A", "قاطع تيار متردد لخروج الكهرباء للأحمال MCB 2P 63A"] }]));
    expect(q.acRows.filter((r) => r.startsWith("In:"))).toEqual(["In: MCB 2P 63A"]);
    expect(q.epsRows).toContain("Out: MCB 2P 63A");
    expect(q.acRows.some((r) => r.startsWith("Out:"))).toBe(false);
  });
  it("combiner panel goes to EPS Backup Board, not AC Protection", () => {
    const q = sldData({ ...spec, kw: 30, invCount: 2, three: true }, itemsFromLines([{ ...inv, key: "INV_DEYE_30K_3P_HV", qty: 2 }, { key: "ac_30_2", category: "combiner_panels", name: "لوحة تجميع تيار متردد 30kw", qty: 1, specs: ["قاطع فرعي MCCB 4P 100Aعدد (2)", "قاطع رئيسي MCCB 4P 250A"] }]));
    expect(q.ac).toHaveLength(0);
    expect(q.combiners).toHaveLength(1);
    expect(q.epsRows).toContain("Main: MCCB 4P 250A");
    expect(q.epsRows.some((r) => r.startsWith("Sub:") && r.includes("(x2)"))).toBe(true);
  });
});
