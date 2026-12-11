import { describe, it, expect } from "vitest";
import {
  DEFAULT_FORMULAS as D,
  acBreakerAmps,
  acPanelSpecsInfo,
  acPanelWarning,
  applyEquations,
  hvRackSeries,
  inverterBatVoltageRange,
  standardBreaker,
  type EqItem,
} from "@/lib/formulas";
import { buildSystem, type InvPick } from "@/lib/sizing";
import { applyStorage } from "@/lib/storage";
import { sldData } from "@/lib/sld-data";
import { buildSld } from "@/lib/sld-pdf";
import { buildReport } from "@/lib/pvsyst-pdf";
import { explainEquations } from "@/lib/equation-details";

const item = (key: string, category: string, name: string, price: number, specs: string[] = []): EqItem => ({
  key, category, name, unit: "حبة", price, specs, active: true, kind: "item",
});

const CATALOG: EqItem[] = [
  item("PV_SUNTECH_720", "panels", "ألواح سنتك 720 واط", 100),
  item("INV_DEYE_30K_3P_HV", "inverters", "إنفرتر دايا 30 كيلو جهد عالي", 4000, ["مدى جهد البطارية: 160 - 800 فولت تيار مستمر"]),
  item("INV_DEYE_50K_3P_HV", "inverters", "إنفرتر دايا 50 كيلو جهد عالي", 6000, ["مدى جهد البطارية: 160 - 800 فولت تيار مستمر"]),
  item("INV_DEYE_80K_3P_HV", "inverters", "إنفرتر دايا 80 كيلو جهد عالي", 9000, ["مدى جهد البطارية: 160 - 1000 فولت تيار مستمر"]),
  item("INV_DEYE_125K_3P_HV", "inverters", "إنفرتر دايا 125 كيلو جهد عالي", 13000, ["مدى جهد البطارية: 160 - 1000 فولت تيار مستمر"]),
  item("INV_SOLIS_30K_3P_HV", "inverters", "إنفرتر سوليس 30 كيلو جهد عالي", 4200, ["فولتية البطاريات: VDC 800~150"]),
  item("INV_SOLIS_50K_3P_HV", "inverters", "إنفرتر سوليس 50 كيلو جهد عالي", 6200, ["فولتية البطاريات: VDC 800~150"]),
  item("INV_SOLIS_80K_3P_HV", "inverters", "إنفرتر سوليس 80 كيلو جهد عالي", 9200, ["فولتية البطاريات: V 950~300"]),
  item("INV_SOLIS_125K_3P_HV", "inverters", "إنفرتر سوليس 125 كيلو جهد عالي", 13500, ["فولتية البطاريات: VDC 950~300"]),
  item("BAT_HITHIUM_16K_HV", "batteries", "بطارية ليثيوم هيثيوم هاي فولتج 16 كيلو", 2000, ["فولتية البطارية: 51.2 فولت", "سعة البطارية: 16.076 كيلوواط ساعة", "عمق التفريغ: 90 %"]),
  item("BAT_PYLON_M1_4_74K", "batteries", "بطارية بايلونتك M1", 900, ["فولتية البطارية : 32 فولت"]),
  item("BAT_PYLON_M5_15_68K", "batteries", "بطارية بايلونتك M5", 2500, ["فولتية البطارية : 64 فولت"]),
  item("BAT_PYLON_M1D_18K", "batteries", "بطارية بايلونتك M1D", 2800, ["فولتية البطارية : 57.6 فولت"]),
  item("BAT_PYLON_REEFMAGIC_7_5K", "batteries", "بطارية بايلونتك ReefMagic", 1400, ["فولتية البطارية : 73.6 فولت"]),
  item("ctrl_hithium_hv16", "battery_controls", "كنترول هيثيوم", 500),
  item("ctrl_hithium_hv16_ebc", "battery_controls", "كنترول ربط EBC", 200),
  item("bat_protect_dc1500_250a", "battery_controls", "قاطع حماية بطاريات", 150),
  item("RACK_M1C_13", "racks", "راك M1 13", 300), item("RACK_M1C_23", "racks", "راك M1 23", 450),
  item("CTRL_M1C", "battery_controls", "كنترول M1C", 400), item("KIT_M1C", "battery_controls", "طقم M1C", 100),
  item("RACK_M5_11", "racks", "راك M5 11", 350), item("RACK_M5_16", "racks", "راك M5 16", 450), item("RACK_M5_20", "racks", "راك M5 20", 550),
  item("CTRL_M5", "battery_controls", "كنترول M5", 450), item("KIT_M5", "battery_controls", "طقم M5", 100),
  item("RACK_M1D_11", "racks", "راك M1D 11", 350), item("RACK_M1D_16", "racks", "راك M1D 16", 450), item("RACK_M1D_20", "racks", "راك M1D 20", 550),
  item("CTRL_M1D", "battery_controls", "كنترول M1D", 450), item("KIT_M1D", "battery_controls", "طقم M1D", 100),
  item("CTRL_REEFMAGIC", "battery_controls", "كنترول ReefMagic", 400),
  item("DCBOX_1500_2", "dc_boxes", "صندوق DC 2", 100), item("DCBOX_1500_4", "dc_boxes", "صندوق DC 4", 150),
  item("DCBOX_1500_6", "dc_boxes", "صندوق DC 6", 200), item("DCBOX_1500_8", "dc_boxes", "صندوق DC 8", 250),
  item("DCBOX_1500_10", "dc_boxes", "صندوق DC 10", 300),
  item("cable", "cables", "كابل DC", 1), item("mc4_connector", "cables", "موصل MC4", 1),
  item("ac_03", "ac_panel", "لوحة حماية تيار متردد 3 فاز", 50, ["قاطع دخول MCB 4P 63A", "قاطع خروج MCB 4P 63A"]),
  item("ac_04", "ac_panel", "لوحة حماية تيار متردد 3 فاز", 120, ["قاطع دخول MCB 4P 100A", "قاطع خروج MCB 4P 100A"]),
  item("ac_30_1", "ac_panel", "لوحة حماية تيار متردد 30kw", 950, ["قاطع دخول MCCB 4P 175A", "قاطع خروج MCCB 4P 175A"]),
  item("ac_05", "ac_panel", "لوحة حماية تيار متردد 50kw", 950, ["قاطع دخول MCCB 4P 175A", "قاطع خروج MCCB 4P 175A"]),
  item("ac_10", "ac_panel", "لوحة حماية تيار متردد 80kw", 1500, ["قاطع دخول MCCB 4P 200A", "قاطع خروج MCCB 4P 200A"]),
  item("ac_15", "ac_panel", "لوحة حماية تيار متردد 125kw", 2100, ["قاطع دخول MCCB 4P 300A", "قاطع خروج MCCB 4P 300A"]),
  item("ac_30_2", "combiner_panels", "لوحة تجميع تيار متردد 30kw", 1200, ["قاطع فرعي MCCB 4P 100A عدد (2)", "قاطع رئيسي MCCB 4P 250A"]),
  item("ac_06", "combiner_panels", "لوحة تجميع تيار متردد 50kw", 1400, ["قاطع فرعي MCCB 4P 175A عدد (2)", "قاطع رئيسي MCCB 4P 400A"]),
  item("ac_11", "combiner_panels", "لوحة تجميع تيار متردد 80kw", 1800, ["قاطع فرعي MCCB 4P 200A عدد (2)", "قاطع رئيسي MCCB 4P 400A"]),
  item("ac_16", "combiner_panels", "لوحة تجميع تيار متردد 125kw", 2600, ["قاطع فرعي MCCB 4P 300A عدد (2)", "قاطع رئيسي MCCB 4P 600A"]),
];

const line = (key: string, qty: number) => {
  const r = CATALOG.find((i) => i.key === key)!;
  return { key: r.key, name: r.name, unit: r.unit, price: Number(r.price ?? 0), qty, specs: (r.specs as string[]) ?? [] };
};

describe("HV AC protection board selection across all HV inverter sizes", () => {
  const cases = [
    { key: "INV_DEYE_30K_3P_HV", kw: 30, panels: 36, expectedKey: "ac_30_1", stdA: 63 },
    { key: "INV_SOLIS_50K_3P_HV", kw: 50, panels: 72, expectedKey: "ac_05", stdA: 100 },
    { key: "INV_SOLIS_80K_3P_HV", kw: 80, panels: 108, expectedKey: "ac_10", stdA: 160 },
    { key: "INV_SOLIS_125K_3P_HV", kw: 125, panels: 180, expectedKey: "ac_15", stdA: 250 },
  ];

  for (const c of cases) {
    it(`${c.kw}kW replaces wrong template AC panel (ac_05/ac_03) with breaker >= 1.25×I`, () => {
      const reqA = acBreakerAmps(c.kw * 1000, true, D);
      expect(standardBreaker(reqA)).toBe(c.stdA);
      // Start with an intentionally wrong small template AC panel (ac_03 = 63A).
      const out = applyEquations([line("PV_SUNTECH_720", c.panels), line(c.key, 1), line("BAT_HITHIUM_16K_HV", 8), line("DCBOX_1500_6", 1), line("ac_03", 1), line("cable", 1), line("mc4_connector", 1)], CATALOG, () => null, D);
      const picked = out.find((l) => CATALOG.find((x) => x.key === l.key)?.category === "ac_panel");
      expect(picked?.key).toBe(c.expectedKey);
      const info = acPanelSpecsInfo(CATALOG.find((x) => x.key === picked!.key)!);
      expect(info.amps).toBeGreaterThanOrEqual(reqA);
      expect(acPanelWarning(out, CATALOG, D)).toBeNull();
    });
  }

  it("2 × 125kW selects 125kW 2-branch combiner (ac_16, 600A main >= 475A req)", () => {
    const out = applyEquations([line("PV_SUNTECH_720", 360), line("INV_SOLIS_125K_3P_HV", 2), line("BAT_HITHIUM_16K_HV", 12), line("DCBOX_1500_6", 1), line("ac_05", 1), line("cable", 1), line("mc4_connector", 1)], CATALOG, () => null, D);
    expect(out.find((l) => l.key === "ac_16")).toBeTruthy();
  });

  it("refuses undersized AC panel and emits warning when catalog lacks a valid one", () => {
    const smallCatalog = CATALOG.filter((i) => i.key !== "ac_15");
    const out = applyEquations([line("PV_SUNTECH_720", 180), line("INV_SOLIS_125K_3P_HV", 1), line("BAT_HITHIUM_16K_HV", 8), line("DCBOX_1500_6", 1), line("ac_05", 1), line("cable", 1), line("mc4_connector", 1)], smallCatalog, () => null, D);
    expect(out.some((l) => smallCatalog.find((x) => x.key === l.key)?.category === "ac_panel")).toBe(false);
    expect(acPanelWarning(out, smallCatalog, D)).toMatch(/لا توجد لوحة حماية AC/);
  });
});

describe("HV battery rack voltage across all HV inverters (30/50/80/125 kW)", () => {
  const inverters = [
    { key: "INV_DEYE_30K_3P_HV", kw: 30, minV: 160, maxV: 800, minHithium: 4, maxHithium: 13 },
    { key: "INV_DEYE_50K_3P_HV", kw: 50, minV: 160, maxV: 800, minHithium: 4, maxHithium: 13 },
    { key: "INV_DEYE_80K_3P_HV", kw: 80, minV: 160, maxV: 1000, minHithium: 4, maxHithium: 15 },
    { key: "INV_DEYE_125K_3P_HV", kw: 125, minV: 160, maxV: 1000, minHithium: 4, maxHithium: 15 },
    { key: "INV_SOLIS_30K_3P_HV", kw: 30, minV: 150, maxV: 800, minHithium: 4, maxHithium: 13 },
    { key: "INV_SOLIS_50K_3P_HV", kw: 50, minV: 150, maxV: 800, minHithium: 4, maxHithium: 13 },
    { key: "INV_SOLIS_80K_3P_HV", kw: 80, minV: 300, maxV: 950, minHithium: 6, maxHithium: 15 },
    { key: "INV_SOLIS_125K_3P_HV", kw: 125, minV: 300, maxV: 950, minHithium: 6, maxHithium: 15 },
  ];

  for (const inv of inverters) {
    it(`${inv.key}: small night load stays inside [${inv.minV}V, ${inv.maxV}V]`, () => {
      const catInv = CATALOG.find((i) => i.key === inv.key)!;
      const range = inverterBatVoltageRange(inv.key, catInv.specs as string[]);
      expect(range).toEqual({ min: inv.minV, max: inv.maxV });
      expect(hvRackSeries(range, 51.2, 58.4, D.hvMinBat, D.hvBatPerBcu)).toEqual({ min: inv.minHithium, max: inv.maxHithium });

      const pick: InvPick = { key: inv.key, name: catInv.name, kw: inv.kw, hv: true, three: true, price: Number(catInv.price), units: 1, cost: Number(catInv.price) };
      // Small night consumption (100 kWh/day × 20% = 20 kWh/night → only 2 batteries by energy)
      const sys = buildSystem([["ac_05", 1], ["DCBOX_1500_6", 1], ["cable", 1], ["mc4_connector", 1]], CATALOG, 100, 20, pick, D);
      const batQty = sys.find(([k]) => k === "BAT_HITHIUM_16K_HV")?.[1] ?? 0;
      expect(batQty).toBe(inv.minHithium);
      expect(batQty * 51.2).toBeGreaterThanOrEqual(inv.minV);
      expect(batQty * 58.4).toBeLessThanOrEqual(inv.maxV);
    });
  }

  it("Solis 125kW with Pylontech M1 (32V) raises minimum series to 10 (320V >= 300V)", () => {
    const base = [line("PV_SUNTECH_720", 180), line("INV_SOLIS_125K_3P_HV", 1), line("BAT_HITHIUM_16K_HV", 6), line("ctrl_hithium_hv16", 1)];
    const out = applyStorage(base, "m1", CATALOG, D, 20);
    const m1Qty = out.find((l) => l.key === "BAT_PYLON_M1_4_74K")?.qty ?? 0;
    expect(m1Qty).toBe(10);
    expect(m1Qty * 32).toBeGreaterThanOrEqual(300);
  });

  it("Deye 50kW (max 800V) splits 14 Hithium modules into 2 racks of 7 (<= 13 per rack)", () => {
    const out = applyEquations([line("PV_SUNTECH_720", 72), line("INV_DEYE_50K_3P_HV", 1), line("BAT_HITHIUM_16K_HV", 14), line("DCBOX_1500_6", 1), line("ac_05", 1), line("cable", 1), line("mc4_connector", 1)], CATALOG, () => null, D);
    expect(out.find((l) => l.key === "ctrl_hithium_hv16")?.qty).toBe(2);
  });
});

describe("SLD, PVsyst, and equation details warnings", () => {
  it("flags low HV battery voltage and undersized AC breaker on SLD, and clears when fixed", async () => {
    const badItems = {
      inverter: { brand: "Solis", model: "S6-EH3P125K10-NV-YD-H", qty: 1, key: "INV_SOLIS_125K_3P_HV", specs: ["فولتية البطاريات: VDC 950~300"] },
      battery: { brand: "Hithium", model: "HeroEE 16HV", qty: 5, key: "BAT_HITHIUM_16K_HV", specs: ["فولتية البطارية: 51.2 فولت", "سعة البطارية: 16.076 كيلوواط ساعة", "عمق التفريغ: 90 %"] },
      equipment: [
        { key: "ctrl_hithium_hv16", name: "كنترول هيثيوم", qty: 1, category: "battery_controls" },
        { key: "ac_05", name: "لوحة حماية تيار متردد 50kw", qty: 1, category: "ac_panel", specs: ["قاطع دخول MCCB 4P 175A", "قاطع خروج MCCB 4P 175A"] },
      ],
    };
    const spec = { kw: 125, invCount: 1, three: true, panels: 255, panelW: 720, batKwh: 80 };
    const badSld = sldData(spec, badItems, D);
    expect(badSld.warnings.some((w) => /BAT V LOW/.test(w))).toBe(true);
    expect(badSld.warnings.some((w) => /AC BREAKER LOW/.test(w))).toBe(true);

    const goodItems = {
      ...badItems,
      battery: { ...badItems.battery, qty: 6 },
      equipment: [
        { key: "ctrl_hithium_hv16", name: "كنترول هيثيوم", qty: 1, category: "battery_controls" },
        { key: "ac_15", name: "لوحة حماية تيار متردد 125kw", qty: 1, category: "ac_panel", specs: ["قاطع دخول MCCB 4P 300A", "قاطع خروج MCCB 4P 300A"] },
      ],
    };
    const goodSld = sldData({ ...spec, batKwh: 96 }, goodItems, D);
    expect(goodSld.warnings).toEqual([]);

    // Verify both SLD and PVsyst PDFs generate cleanly with warnings present
    const sldPdf = await buildSld("Test", spec, new Date("2026-01-01"), badItems);
    const pvPdf = await buildReport("Test", spec, undefined, new Date("2026-01-01"), badItems);
    expect(sldPdf.byteLength).toBeGreaterThan(1000);
    expect(pvPdf.byteLength).toBeGreaterThan(1000);
  });

  it("equation details explain why HV battery count was raised for inverter voltage", () => {
    const lines = [line("PV_SUNTECH_720", 180), line("INV_SOLIS_125K_3P_HV", 1), line("BAT_HITHIUM_16K_HV", 6), line("ac_15", 1)];
    const rows = explainEquations(lines, CATALOG, { need: 100, nightPct: 20 }, D);
    const batRow = rows.find((r) => /عدد البطاريات/.test(r.title));
    expect(batRow?.steps.some((s) => /300–950 V/.test(s))).toBe(true);
    expect(batRow?.steps.some((s) => /رُفع العدد/.test(s))).toBe(true);
    const acRow = rows.find((r) => /قاطع لوحة AC/.test(r.title));
    expect(acRow?.steps.some((s) => /250 A/.test(s))).toBe(true);
  });
});