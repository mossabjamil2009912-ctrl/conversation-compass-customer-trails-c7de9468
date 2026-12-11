import { describe, it, expect } from "vitest";
import { dailyFromInput, hourlyProfile, nightPctFromHours, operatingHoursCount } from "@/lib/load-hours";
import { dailyNeed } from "@/components/QuoteBuilder";
import { F } from "@/lib/formulas";
import { simulate, SANAA_SITE } from "@/lib/pvsyst-calc";

describe("commercial operating hours & consumption units", () => {
  it("8:00 to 22:00 → 14 operating hours, 4 night hours (~28.6%)", () => {
    const p = [{ from: 8, to: 22 }];
    expect(operatingHoursCount(p)).toBe(14);
    expect(nightPctFromHours(p)).toBeCloseTo((4 / 14) * 100, 4);
  });

  it("two shifts 8–14 and 18–23 → 11 operating hours, 5 night hours", () => {
    const p = [{ from: 8, to: 14 }, { from: 18, to: 23 }];
    expect(operatingHoursCount(p)).toBe(11);
    expect(nightPctFromHours(p)).toBeCloseTo((5 / 11) * 100, 4);
  });

  it("overnight shift 20–6 → 10 operating hours, 100% night", () => {
    const p = [{ from: 20, to: 6 }];
    expect(operatingHoursCount(p)).toBe(10);
    expect(nightPctFromHours(p)).toBe(100);
  });

  it("hourly kW input: 120 kW × 14 hours = 1,680 kWh/day", () => {
    expect(dailyFromInput("hour", 120, 14, F.days)).toBe(1680);
    expect(dailyNeed("com", "kwh", 120, 290, "hour", 14)).toBe(1680);
  });

  it("daily and monthly kWh inputs follow formula days", () => {
    expect(dailyNeed("com", "kwh", 1500, 290, "day")).toBe(1500);
    expect(dailyNeed("com", "kwh", 86000, 290, "month")).toBeCloseTo(86000 / F.days, 6);
  });

  it("hourlyProfile feeds PVsyst simulate with 24-hour load curve", () => {
    const loads = hourlyProfile([{ from: 8, to: 22 }], 1680);
    expect(loads).not.toBeNull();
    expect(loads!.length).toBe(24);
    expect(loads![7]).toBe(0);
    expect(loads![8]).toBe(120);
    expect(loads![21]).toBe(120);
    expect(loads![22]).toBe(0);
    const sim = simulate({ kw: 125, invCount: 3, three: true, panels: 731, batKwh: 864, loads }, SANAA_SITE);
    expect(sim.hourly).not.toBeNull();
    expect(sim.loadDay).toBe(1680);
    expect(sim.loadPeak).toBe(120);
  });
});
describe("per-period loads", () => {
  it("8–14 at 40 kW and 18–23 at 10 kW → 290 kWh/day", async () => {
    const { dailyFromPeriodLoads, nightPctFromLoads } = await import("@/lib/load-hours");
    const p = [{ from: 8, to: 14, kw: 40 }, { from: 18, to: 23, kw: 10 }];
    expect(dailyFromPeriodLoads(p)).toBe(290);
    expect(nightPctFromLoads(p)).toBeCloseTo((50 / 290) * 100, 4);
    const loads = hourlyProfile(p, 290)!;
    expect(loads[8]).toBeCloseTo(40, 6);
    expect(loads[20]).toBeCloseTo(10, 6);
  });
});
