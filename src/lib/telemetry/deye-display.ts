import type { Reading } from "./types";
import type { ChartPoint, StationOverview } from "./solis.server";

/** Only measured readings populate the common station screen. Unknown channels remain null. */
export function deyeOverview(reading: Reading | null, station: { name: string; capacityKwp: number | null }): StationOverview {
  const measured = reading != null && [reading.pvKw, reading.loadKw, reading.gridKw, reading.soc, reading.dayPvKwh].some(v => v != null);
  return {
    name: station.name, capacityKwp: station.capacityKwp, state: measured ? 1 : 2,
    address: "", lat: null, lng: null, installDate: "",
    powerKw: reading?.pvKw ?? null, loadKw: reading?.loadKw ?? null, gridKw: reading?.gridKw ?? null,
    batteryKw: null, genKw: null, soc: reading?.soc ?? null, updatedAt: measured ? reading?.ts ?? null : null,
    dayKwh: reading?.dayPvKwh ?? null, monthKwh: null, yearKwh: null, totalKwh: null,
    dayLoadKwh: null, dayGridBuyKwh: null, dayGridSellKwh: null, dayBatChargeKwh: null, dayBatDischargeKwh: null,
    batteryCapacityKwh: null, co2Ton: null, trees: null, currency: "",
    dayIncome: null, monthIncome: null, yearIncome: null, totalIncome: null,
  };
}

export function deyeChartReadings(rows: { ts: string; pv_kw: number | null; load_kw: number | null; grid_kw: number | null; soc: number | null }[]): ChartPoint[] {
  return rows.map(r => ({ t: new Date(r.ts).toLocaleTimeString("en-GB", { timeZone: "Asia/Aden", hour: "2-digit", minute: "2-digit" }), pv: r.pv_kw, load: r.load_kw, grid: r.grid_kw, battery: null, soc: r.soc, gen: null }));
}