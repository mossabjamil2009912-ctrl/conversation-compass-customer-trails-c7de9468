import { describe, expect, it } from "vitest";
import { attentionRank, compareProduction, lastContact, measuredTotal, sourceAnalysis } from "@/components/monitoring/station/station-analytics";
describe("measured station overview", () => {
  it("sums measured power including real zero, but never substitutes missing stations", () => {
    expect(measuredTotal([10, 20, 0])).toBe(30);
    expect(measuredTotal([10, null])).toBeNull();
    expect(measuredTotal([])).toBeNull();
  });
  it("puts faults, warnings and offline stations ahead of healthy ones", () => {
    expect(attentionRank("alert", true)).toBe(0);
    expect(attentionRank("alert", false)).toBe(1);
    expect(attentionRank("offline", false)).toBe(2);
    expect(attentionRank("ok", false)).toBe(3);
  });
  it("shows five minutes since the measured contact", () => {
    expect(lastContact("2026-12-11T02:00:00Z", Date.parse("2026-12-11T02:05:00Z"))).toBe("آخر اتصال: منذ 5 دقيقة");
  });
});
describe("station chart analysis", () => {
  it("aligns yesterday by exact clock time without inventing samples", () => {
    expect(compareProduction([{ t: "09:00", pv: 20 }, { t: "09:10", pv: 30 }], [{ t: "09:00", pv: 10 }, { t: "09:20", pv: 40 }])).toEqual([
      { t: "09:00", pv: 20, yesterday: 10 }, { t: "09:10", pv: 30, yesterday: null }, { t: "09:20", pv: null, yesterday: 40 },
    ]);
  });
  it("averages measured power separately from SOC, estimated energy and load coverage", () => {
    const points = ["09:00", "09:10"].map(t => ({ t, pv: 40, battery: 10, grid: -10, gen: 0, load: 30 }));
    const result = sourceAnalysis(points);
    expect(result.share).toBe(80);
    expect(result.solar).toBe(40);
    expect(result.battery).toBe(0);
    expect(result.external).toBe(10);
    expect(result.count).toBe(2);
  });
  it("includes generator supply as external input", () => {
    expect(sourceAnalysis(["09:00", "09:10"].map(t => ({ t, pv: 0, battery: -30, grid: 0, gen: 10, load: 40 }))).share).toBeCloseTo(75);
  });
  it("does not report a share with missing generator readings or duplicate samples", () => {
    expect(sourceAnalysis(["09:00", "09:10"].map(t => ({ t, pv: 20, battery: -5, grid: 0, load: 25 }))).share).toBeNull();
    expect(sourceAnalysis(["09:00", "09:00"].map(t => ({ t, pv: 20, battery: -5, grid: 0, gen: 0, load: 25 }))).share).toBeNull();
  });
});