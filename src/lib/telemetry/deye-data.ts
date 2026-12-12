import type { ChartPoint, Device, Range, StationOverview } from "./solis.server";
export type DeyeRecord = Record<string, unknown>;
export const deyeNum = (v: unknown): number | null => { const n = Number(v); return v != null && v !== "" && Number.isFinite(n) ? n : null; };
export const deyeKw = (v: unknown) => { const n = deyeNum(v); return n == null ? null : n / 1000; };
export const deyeRows = (v: unknown): DeyeRecord[] => Array.isArray(v) ? v.filter((r): r is DeyeRecord => r != null && typeof r === "object") : [];
const diff = (a: unknown, b: unknown, scale = 1): number | null => { const x = deyeNum(a), y = deyeNum(b); return x == null || y == null ? null : (x - y) / scale; };
/** Deye positive battery = discharge; shared view positive battery = charge. */
export function deyeFlow(d: DeyeRecord) {
  return { gridKw: deyeKw(d["wirePower"]) ?? diff(d["gridPower"], d["purchasePower"], 1000), batteryKw: d["batteryPower"] != null ? -(deyeKw(d["batteryPower"]) ?? 0) : diff(d["chargePower"], d["dischargePower"], 1000) };
}
export function deyeEnergy(d: DeyeRecord | undefined): Partial<StationOverview> {
  return { dayKwh: deyeNum(d?.["generationValue"]), dayLoadKwh: deyeNum(d?.["consumptionValue"]), dayGridBuyKwh: deyeNum(d?.["purchaseValue"]), dayGridSellKwh: deyeNum(d?.["gridValue"]), dayBatChargeKwh: deyeNum(d?.["chargeValue"]), dayBatDischargeKwh: deyeNum(d?.["dischargeValue"]) };
}
export function deyeHistoryChart(rows: DeyeRecord[], range: Range): ChartPoint[] {
  return rows.map(d => {
    const y = String(d["year"] ?? ""), m = String(d["month"] ?? "").padStart(2, "0"), day = String(d["day"] ?? "").padStart(2, "0");
    const ts = deyeNum(d["timeStamp"]);
    const t = range === "day" && ts != null ? new Date(ts * 1000).toLocaleTimeString("en-GB", { timeZone: "Asia/Aden", hour: "2-digit", minute: "2-digit" }) : range === "month" ? `${y}-${m}-${day}` : range === "year" ? `${y}-${m}` : y;
    return range === "day" ? { t, pv: deyeKw(d["generationPower"]), load: deyeKw(d["consumptionPower"]), battery: deyeFlow(d).batteryKw, grid: deyeFlow(d).gridKw, soc: deyeNum(d["batterySOC"]), gen: null } : { t, pv: deyeNum(d["generationValue"]), load: deyeNum(d["consumptionValue"]), grid: deyeNum(d["purchaseValue"]), battery: deyeNum(d["dischargeValue"]), soc: null, gen: null };
  });
}
/** Preserve every provider measurement; never infer kWh capacity from Ah × live voltage. */
export function deyeDevice(r: DeyeRecord, latest: DeyeRecord | undefined): Device {
  const measurements = deyeRows(latest?.["dataList"]).map(d => ({ key: String(d["key"] ?? ""), value: String(d["value"] ?? ""), unit: String(d["unit"] ?? "") }));
  const read = (key: string) => deyeNum(measurements.find(d => d.key === key)?.value);
  const text = (key: string) => measurements.find(d => d.key === key)?.value ?? "";
  const kw = (key: string) => { const d = measurements.find(d => d.key === key); const n = deyeNum(d?.value); return n == null ? null : d?.unit === "kW" ? n : n / 1000; };
  const state = deyeNum(latest?.["deviceState"]);
  const logger = r["deviceType"] === "COLLECTOR";
  const batteryV = read("BatteryVoltage");
  return { measuredAt: deyeNum(latest?.["collectionTime"]) == null ? "" : new Date(Number(latest?.["collectionTime"]) * 1000).toISOString(), kind: logger ? "logger" : "inverter", sn: String(r["deviceSn"] ?? ""), model: String(r["productId"] ?? ""), state: state == null ? (r["connectStatus"] === 1 ? 1 : 2) : state === 2 ? 3 : state === 3 ? 2 : state,
    powerKw: kw("TotalSolarPower"), dayKwh: read("PVDailyPowerGenerationActive") ?? read("DailyActiveProduction"), totalKwh: read("TotalActiveProduction"), tempC: read("Temperature- Inverter") ?? read("InverterTemperature"), freq: read("LoadFrequency") ?? read("GridFrequency"),
    strings: Array.from({ length: 32 }, (_, i) => i + 1).filter(n => measurements.some(d => d.key === `DCVoltagePV${n}`)).map(n => ({ n, v: read(`DCVoltagePV${n}`), a: read(`DCCurrentPV${n}`), w: read(`DCPowerPV${n}`) })),
    phases: [1, 2, 3].filter(n => measurements.some(d => d.key === `LoadVoltageL${n}`)).map(n => ({ n, v: read(`LoadVoltageL${n}`), a: read(`LoadCurrentL${n}`) })),
    battery: batteryV == null ? null : { soc: read("BatterySOC") ?? read("SOC"), soh: read("SOH"), v: batteryV, a: read("BatteryCurrent"), kw: kw("BatteryPower") == null ? null : -kw("BatteryPower")!, tempC: read("Temperature- Battery"), type: text("BatteryFactory") || text("Battery2Factory") }, measurements };
}

export function deyeAlarm(d: DeyeRecord): import("./solis.server").SolisAlarm {
  const start = deyeNum(d["alertStartTime"]);
  return { code: String(d["alertCode"] ?? ""), msg: String(d["alertName"] ?? ""), device: String(d["deviceSn"] ?? ""), level: (deyeNum(d["level"]) ?? 0) + 1, at: start == null ? "" : new Date(start * 1000).toISOString(), open: d["status"] === 1 || d["status"] === "1" || d["status"] === "OPEN" };
}


export function deyeDeviceDay(devices: Device[], today: string): Partial<StationOverview> {
  const invs = devices.filter(d => d.kind === "inverter");
  const current = invs.length > 0 && invs.every(d => d.measuredAt && new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Aden", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d.measuredAt)) === today);
  const total = (key: string) => {
    const values = invs.map(d => deyeNum(d.measurements?.find(m => m.key === key && m.unit === "kWh")?.value));
    return current && values.every(v => v != null) ? values.reduce<number>((sum, v) => sum + (v ?? 0), 0) : null;
  };
  return { dayKwh: total("PVDailyPowerGenerationActive"), dayLoadKwh: total("DailyConsumption"), dayBatChargeKwh: total("DailyChargingEnergy"), dayBatDischargeKwh: total("DailyDischargingEnergy") };
}
