import { describe, it, expect } from "vitest";
import { feasibility, payback, cashFlow } from "@/lib/feasibility-calc";
import { simulateDay } from "@/lib/feasibility-day";
import { feasibilityHtml } from "@/lib/feasibility-report";

describe("feasibility (diesel-based math)", () => {
  it("payback uses yearly net (saving minus 1% O&M)", () => {
    const f = cashFlow({ capex: 1000, annualKwh: 1000, dieselPrice: 1.5, escalation: 0 });
    // year 1 saving = 1000 × 0.33 × 1.5 = 495; O&M = 10; net = 485 -> ~2.1 years
    expect(payback(1000, f)).toBe(2.1);
  });
  it("never repays → null", () => {
    expect(feasibility({ capex: 1e6, annualKwh: 10, dieselPrice: 1.1 }).paybackYears).toBeNull();
  });
  it("annual saving = annualKwh × 0.33 L/kWh × dieselPrice ($1.1 default)", () => {
    const r = feasibility({ capex: 298711, annualKwh: 1046336, dieselPrice: 1.1 });
    expect(r.annualSaving).toBeCloseTo(1046336 * 0.33 * 1.1, 2);
    expect(r.annualSaving).toBeCloseTo(379819.97, 1);
    expect(r.paybackYears).toBe(0.8);
  });
  it("25-year net = sum of yearly nets minus capex", () => {
    const r = feasibility({ capex: 5000, annualKwh: 10000, dieselPrice: 1.1 });
    expect(r.lifetimeNet).toBeCloseTo(r.flow.reduce((a, y) => a + y.net, 0) - 5000, 6);
  });
  it("environment equivalents and diesel price as the reference", () => {
    const r = feasibility({ capex: 5000, annualKwh: 10000, dieselPrice: 1.1 });
    expect(r.env.co2PerYear).toBe(7.5);
    expect(r.env.trees).toBe(357);
    expect(r.env.oilBarrels).toBe(17);
    expect(r.env.carKm).toBe(44118);
    expect(r.env.dieselCost).toBeCloseTo(3300 * 1.1, 6);
    expect(r.annualSaving).toBeCloseTo(r.env.dieselCost, 6);
    expect(r.scenarios.map((s) => s.label)).toEqual(["متحفظ", "أساسي", "مرتفع"]);
  });
  it("includes battery replacement in year 12 when batteryCapex is provided", () => {
    const base = feasibility({ capex: 100000, annualKwh: 200000, dieselPrice: 1.1 });
    const withRep = feasibility({ capex: 100000, annualKwh: 200000, dieselPrice: 1.1, batteryCapex: 30000 });
    expect(withRep.batteryReplaceYear).toBe(12);
    expect(withRep.batteryReplaceCost).toBe(30000);
    expect(withRep.flow[11]!.replacement).toBe(30000);
    expect(withRep.flow[11]!.net).toBeCloseTo(base.flow[11]!.net - 30000, 6);
    expect(withRep.lifetimeNet).toBeCloseTo(base.lifetimeNet - 30000, 6);
    expect(withRep.lcoe!).toBeGreaterThan(base.lcoe!);
    const disabled = feasibility({ capex: 100000, annualKwh: 200000, dieselPrice: 1.1, batteryCapex: 30000, batteryReplaceYear: 0 });
    expect(disabled.batteryReplaceCost).toBe(0);
    expect(disabled.lifetimeNet).toBeCloseTo(base.lifetimeNet, 6);
  });

  it("computes 5-year savings, payback in months, and 5 diesel price sensitivity rows", () => {
    const r = feasibility({ capex: 264625, annualKwh: 547322, dieselPrice: 1.1 });
    expect(r.saving5y).toBeCloseTo(r.flow.slice(0, 5).reduce((a, y) => a + y.saving, 0), 4);
    expect(r.net5y).toBeCloseTo(r.flow[4]!.cumulative, 4);
    expect(r.paybackMonths).toBeGreaterThan(14);
    expect(r.paybackMonths).toBeLessThan(18);
    expect(r.dieselScenarios).toHaveLength(5);
    expect(r.dieselScenarios.map((s) => s.factor)).toEqual([0.7, 0.85, 1, 1.15, 1.3]);
    expect(r.dieselScenarios[2]!.isBase).toBe(true);
    expect(r.dieselScenarios[0]!.paybackMonths!).toBeGreaterThan(r.dieselScenarios[4]!.paybackMonths!);
  });
});

describe("feasibility 24h day simulation & 4-page report", () => {
  it("conserves energy every hour (solar + battery + generator = load) and respects SOC 10%..100%", () => {
    const loads = Array.from({ length: 24 }, (_, h) => (h >= 7 && h < 20 ? 350 : 0));
    const d = simulateDay({ dailyPvKwh: 3800, batKwh: 1200, invKw: 600, loads });
    for (let h = 0; h < 24; h++) {
      const total = d.solarDirect[h]! + d.batUsed[h]! + d.genUsed[h]!;
      expect(total).toBeCloseTo(d.load[h]!, 6);
    }
    expect(d.soc).toHaveLength(25);
    for (const s of d.soc) {
      expect(s).toBeGreaterThanOrEqual(10);
      expect(s).toBeLessThanOrEqual(100);
    }
    expect(d.usableBatKwh).toBe(1080);
    expect(d.cleanPct).toBeGreaterThan(0);
    expect(d.cleanPct).toBeLessThanOrEqual(100);
  });

  it("renders a 4-page executive HTML report with all sections", () => {
    const f = feasibility({ capex: 264625, annualKwh: 547322, dieselPrice: 1.1 });
    const loads = Array.from({ length: 24 }, (_, h) => (h >= 7 && h < 19 ? 360 : 0));
    const day = simulateDay({ dailyPvKwh: 3800, batKwh: 1200, invKw: 600, loads });
    const html = feasibilityHtml(f, { company: "شركة جودة فوود", city: "صنعاء", reference: "ACT-FS-2026-1007", kwp: 748, panels: 1039, panelW: 720, invKw: 600, batKwh: 1200, day });
    expect(html.match(/class="page"/g)?.length).toBe(4);
    expect(html).toContain("ملخص الاستثمار");
    expect(html).toContain("أثر تغيّر سعر الديزل على الجدوى");
    expect(html).toContain("الوضع بدون منظومة مقابل المنظومة المقترحة");
    expect(html).toContain("كم تكفي المنظومة نهاراً وليلاً؟");
    expect(html).toContain("تغطية الحمل على مدار 24 ساعة");
    expect(html).toContain("صفحة 4 من 4");
  });
});
