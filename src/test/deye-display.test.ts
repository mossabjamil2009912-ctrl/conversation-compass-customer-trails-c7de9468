import { expect, it } from "vitest";
import { deyeChartReadings, deyeOverview } from "@/lib/telemetry/deye-display";

it("empty Deye stations show unknown readings rather than invented zeros", () => {
  const o = deyeOverview(null, { name: "Newww", capacityKwp: null });
  expect(o.state).toBe(2);
  expect(o.updatedAt).toBeNull();
  expect([o.powerKw, o.loadKw, o.gridKw, o.batteryKw, o.dayKwh, o.co2Ton, o.trees, o.totalIncome]).toEqual(Array(8).fill(null));
});
it("keeps measured Deye readings without estimating unavailable battery power", () => {
  const o = deyeOverview({ ts: "2026-12-11T07:00:00Z", pvKw: 4.4, loadKw: 21.1, gridKw: -2, soc: 29, batteryV: null, dayPvKwh: 12, faults: [] }, { name: "Deye", capacityKwp: 20 });
  expect([o.powerKw, o.loadKw, o.gridKw, o.soc, o.dayKwh, o.capacityKwp]).toEqual([4.4, 21.1, -2, 29, 12, 20]);
  expect(o.batteryKw).toBeNull();
});
it("preserves zero measured power and the Yemen chart time", () => {
  expect(deyeChartReadings([{ ts: "2026-12-11T07:00:00Z", pv_kw: 0, load_kw: null, grid_kw: -2, soc: 29 }])).toEqual([{ t: "10:00", pv: 0, load: null, grid: -2, battery: null, soc: 29, gen: null }]);
});