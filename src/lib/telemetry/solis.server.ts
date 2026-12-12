// Soliscloud Platform API v2 (HMAC-SHA1 signed requests).
import { createHash, createHmac } from "node:crypto";
import type { Reading } from "./types";

const BASE = "https://www.soliscloud.com:13333";
const num = (v: unknown): number | null => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };

async function call(path: string, body: object): Promise<Record<string, unknown>> {
  const id = process.env["SOLIS_KEY_ID"], secret = process.env["SOLIS_KEY_SECRET"];
  if (!id || !secret) throw new Error("مفاتيح Soliscloud غير مضافة");
  const json = JSON.stringify(body);
  const md5 = createHash("md5").update(json).digest("base64");
  const type = "application/json";
  const date = new Date().toUTCString();
  const sign = createHmac("sha1", secret).update(`POST\n${md5}\n${type}\n${date}\n${path}`).digest("base64");
  const res = await fetch(BASE + path, { method: "POST", headers: { "Content-MD5": md5, "Content-Type": type, Date: date, Authorization: `API ${id}:${sign}` }, body: json });
  const text = await res.text();
  if (!res.ok) throw new Error(`Soliscloud ${res.status}: ${text.slice(0, 200)}`);
  const out = JSON.parse(text) as { success?: boolean; code?: string; msg?: string; data?: Record<string, unknown> };
  if (out.success === false || (out.code && out.code !== "0")) throw new Error(`Soliscloud: ${out.msg ?? out.code}`);
  return out.data ?? {};
}

/** `serial` is the inverter SN. */
export async function solisReading(serial: string): Promise<Reading> {
  const d = await call("/v1/api/inverterDetail", { sn: serial });
  const faults: string[] = [];
  if (Number(d["state"]) === 3) faults.push(String(d["warningInfoData"] ?? d["stateExceptionFlag"] ?? "تنبيه من الإنفرتر"));
  const pv = num(d["pac"]);
  return {
    ts: new Date(num(d["dataTimestamp"]) ?? Date.now()).toISOString(),
    pvKw: pv == null ? null : (String(d["pacStr"] ?? "kW").toLowerCase() === "w" ? pv / 1000 : pv),
    loadKw: num(d["familyLoadPower"]),
    gridKw: num(d["psum"]),
    soc: num(d["batteryCapacitySoc"]),
    batteryV: num(d["batteryVoltage"]),
    dayPvKwh: num(d["eToday"]),
    faults,
  };
}

const kw = (v: unknown, unit: unknown) => { const n = num(v); return n == null ? null : String(unit ?? "kW").toLowerCase() === "w" ? n / 1000 : n; };
const kwh = (v: unknown, unit: unknown) => { const n = num(v); if (n == null) return null; const u = String(unit ?? "kWh").toLowerCase(); return u === "mwh" ? n * 1000 : u === "wh" ? n / 1000 : n; };

/** Whole-station reading (all inverters), used for stations synced from the account. */
export async function solisStationReading(stationId: string): Promise<Reading> {
  const d = await call("/v1/api/stationDetail", { id: stationId });
  const faults: string[] = [];
  if (Number(d["state"]) === 3) {
    const { alarmAr } = await import("@/components/monitoring/station/station-utils");
    const open = (await solisAlarms(stationId)).filter((a) => a.open);
    const seen = new Map<string, string[]>();
    for (const a of open) { const k = alarmAr(a.msg); seen.set(k, [...(seen.get(k) ?? []), a.device].filter(Boolean)); }
    for (const [k, devs] of seen) faults.push(devs.length ? `${k} — ${devs.length} جهاز: ${devs.join("، ")}` : k);
    if (!faults.length && d["alarmMsg"]) faults.push(alarmAr(String(d["alarmMsg"])));
  }
  return {
    ts: new Date(num(d["dataTimestamp"]) ?? Date.now()).toISOString(),
    pvKw: kw(d["power"], d["powerStr"]),
    loadKw: kw(d["totalLoadPower"] ?? d["familyLoadPower"], d["totalLoadPower"] != null ? d["totalLoadPowerStr"] : d["familyLoadPowerStr"]),
    gridKw: kw(d["psum"], d["psumStr"]),
    soc: num(d["batteryPercent"]),
    batteryV: null,
    dayPvKwh: kwh(d["dayEnergy"], d["dayEnergyStr"]),
    faults,
  };
}

/** Every station visible to the ACTES Soliscloud account. */
export async function solisStations(): Promise<{ id: string; name: string; capacityKwp: number | null }[]> {
  const out: { id: string; name: string; capacityKwp: number | null }[] = [];
  for (let page = 1; page <= 20; page++) {
    const d = await call("/v1/api/userStationList", { pageNo: page, pageSize: 100 });
    const p = (d["page"] ?? {}) as { records?: Record<string, unknown>[]; pages?: number };
    for (const r of p.records ?? []) out.push({ id: String(r["id"]), name: String(r["stationName"] ?? ""), capacityKwp: num(r["capacity"]) });
    if (page >= Number(p.pages ?? 1)) break;
  }
  return out;
}

// ---------- Full station view (charts, devices, alarms) ----------
type R = Record<string, unknown>;
const str = (v: unknown) => (v == null ? "" : String(v));
const cache = new Map<string, { at: number; v: unknown }>();
async function cached<T>(key: string, fn: () => Promise<T>, ms = 60_000): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.v as T;
  const v = await fn();
  cache.set(key, { at: Date.now(), v });
  return v;
}
const arr = (d: unknown): R[] => (Array.isArray(d) ? (d as R[]) : []);
const records = (d: R): R[] => arr(((d["page"] ?? {}) as R)["records"] ?? d["records"]);

export type StationOverview = {
  name: string; capacityKwp: number | null; state: number; address: string; lat: number | null; lng: number | null; installDate: string;
  powerKw: number | null; loadKw: number | null; gridKw: number | null; batteryKw: number | null; soc: number | null;
  dayKwh: number | null; monthKwh: number | null; yearKwh: number | null; totalKwh: number | null;
  dayLoadKwh: number | null; dayGridBuyKwh: number | null; dayGridSellKwh: number | null; updatedAt: string | null;
  co2Ton: number | null; trees: number | null; currency: string;
  dayIncome: number | null; monthIncome: number | null; yearIncome: number | null; totalIncome: number | null;
  genKw: number | null; dayBatChargeKwh: number | null; dayBatDischargeKwh: number | null; batteryCapacityKwh: number | null;
};
/** SolisCloud sends income as value + unit such as "M YER" / "K YER"; returns plain currency units. */
export const money = (v: unknown, unit: unknown): number | null => { const n = num(v); if (n == null) return null; const u = String(unit ?? "").trim().toUpperCase(); return u.startsWith("M ") ? n * 1e6 : u.startsWith("K ") ? n * 1e3 : n; };
export async function solisOverview(id: string): Promise<StationOverview> {
  return cached(`ov:${id}`, async () => {
    const d = await call("/v1/api/stationDetail", { id });
    const ts = num(d["dataTimestamp"]);
    return {
      name: str(d["stationName"] ?? d["sno"]), capacityKwp: num(d["capacity"]), state: Number(d["state"] ?? 0),
      address: str(d["addr"] ?? d["regionStr"]), lat: num(d["latitude"]), lng: num(d["longitude"]),
      installDate: ts == null && !d["fisGenerateTime"] ? "" : new Date(num(d["fisGenerateTime"]) ?? num(d["createDate"]) ?? 0).toISOString().slice(0, 10),
      powerKw: kw(d["power"], d["powerStr"]), loadKw: kw(d["totalLoadPower"] ?? d["familyLoadPower"], d["totalLoadPower"] != null ? d["totalLoadPowerStr"] : d["familyLoadPowerStr"]),
      genKw: kw(d["generatorPower"], d["generatorPowerStr"]), dayBatChargeKwh: kwh(d["batteryChargeEnergy"], d["batteryChargeEnergyStr"]),
      dayBatDischargeKwh: kwh(d["batteryDischargeEnergy"], d["batteryDischargeEnergyStr"]), batteryCapacityKwh: kwh(d["batteryCapacity"], d["batteryCapacityStr"]),
      gridKw: kw(d["psum"], d["psumStr"]), batteryKw: kw(d["batteryPower"], d["batteryPowerStr"]), soc: num(d["batteryPercent"]),
      dayKwh: kwh(d["dayEnergy"], d["dayEnergyStr"]), monthKwh: kwh(d["monthEnergy"], d["monthEnergyStr"]),
      yearKwh: kwh(d["yearEnergy"], d["yearEnergyStr"]), totalKwh: kwh(d["allEnergy"], d["allEnergyStr"]),
      dayLoadKwh: kwh(d["homeLoadEnergy"], d["homeLoadEnergyStr"]), dayGridBuyKwh: kwh(d["gridPurchasedDayEnergy"], d["gridPurchasedDayEnergyStr"]),
      dayGridSellKwh: kwh(d["gridSellDayEnergy"], d["gridSellDayEnergyStr"]), updatedAt: ts == null ? null : new Date(ts).toISOString(),
      co2Ton: (() => { const c = num(d["powerStationAvoidedCo2"]); return c == null ? null : c / 1000; })(), /* SolisCloud sends kg */ trees: num(d["powerStationNumTree"] ?? d["powerStationAvoidedTree"]), currency: str(d["money"] ?? d["dayInComeUnit"]).replace(/^[MK] /, ""),
      dayIncome: money(d["dayInCome"] ?? d["dayIncome"], d["dayInComeUnit"]), monthIncome: money(d["monthInCome"] ?? d["monthIncome"], d["monthInComeUnit"]),
      yearIncome: money(d["yearInCome"] ?? d["yearIncome"], d["yearInComeUnit"]), totalIncome: money(d["allInCome"] ?? d["allIncome"], d["allInComeUnit"]),
    };
  });
}

export type ChartPoint = { t: string; pv: number | null; load: number | null; grid: number | null; battery: number | null; soc: number | null; gen?: number | null };
export type Range = "day" | "month" | "year" | "total";
/** `date`: yyyy-MM-dd for day, yyyy-MM for month, yyyy for year. */
export async function solisChart(id: string, range: Range, date: string): Promise<ChartPoint[]> {
  return cached(`ch:${id}:${range}:${date}`, async () => {
    if (range === "day") {
      const d = await call("/v1/api/stationDay", { id, money: "", time: date, timeZone: 3 });
      return arr(d).map((p) => {
        const k = 0.001, w = (v: unknown) => { const n = num(v); return n == null ? null : Math.round(n * k * 100) / 100; };
        return { t: str(p["timeStr"]).slice(0, 5), pv: w(p["power"]), load: (w(p["familyLoadPower"]) ?? 0) + (w(p["bypassLoadPower"]) ?? 0), grid: w(p["psum"]), battery: w(p["batteryPower"]), soc: num(p["batteryCapacitySoc"]), gen: w(p["generatorPower"]) };
      });
    }
    const d = range === "month" ? await call("/v1/api/stationMonth", { id, money: "", month: date, timeZone: 3 })
      : range === "year" ? await call("/v1/api/stationYear", { id, money: "", year: date, timeZone: 3 })
      : await call("/v1/api/stationAll", { id, money: "", timeZone: 3 });
    return arr(d).map((p) => ({ t: str(p["dateStr"] ?? p["year"] ?? p["date"]), pv: kwh(p["energy"], p["energyStr"]), load: kwh(p["consumeEnergy"] ?? p["homeLoadEnergy"], p["consumeEnergyStr"] ?? p["homeLoadEnergyStr"]), grid: kwh(p["gridPurchasedEnergy"], p["gridPurchasedEnergyStr"]), battery: kwh(p["batteryDischargeEnergy"], p["batteryDischargeEnergyStr"]), soc: null }));
  }, range === "day" ? 120_000 : 600_000);
}

export type Device = {
  measuredAt?: string;
  measurements?: { key: string; value: string; unit: string }[];
  kind: "inverter" | "logger"; sn: string; model: string; state: number; powerKw: number | null; dayKwh: number | null; totalKwh: number | null; tempC: number | null;
  strings: { n: number; v: number | null; a: number | null; w: number | null }[];
  phases: { n: number; v: number | null; a: number | null }[]; freq: number | null;
  battery: { soc: number | null; soh: number | null; v: number | null; a: number | null; kw: number | null; tempC: number | null; type: string } | null;
};
export async function solisDevices(id: string): Promise<Device[]> {
  return cached(`dev:${id}`, async () => {
    const [inv, col] = await Promise.all([
      call("/v1/api/inverterList", { stationId: id, pageNo: 1, pageSize: 100 }),
      call("/v1/api/collectorList", { stationId: id, pageNo: 1, pageSize: 100 }).catch(() => ({} as R)),
    ]);
    const invs = await Promise.all(records(inv).map(async (r) => {
      const d = await call("/v1/api/inverterDetail", { id: str(r["id"]), sn: str(r["sn"]) }).catch(() => r);
      const strings = Array.from({ length: 32 }, (_, i) => i + 1).filter((n) => d[`uPv${n}`] != null && Number(d[`uPv${n}`]) > 0)
        .map((n) => ({ n, v: num(d[`uPv${n}`]), a: num(d[`iPv${n}`]), w: num(d[`pow${n}`]) }));
      const phases = [["uAc1", "iAc1"], ["uAc2", "iAc2"], ["uAc3", "iAc3"]].map(([u, a], i) => ({ n: i + 1, v: num(d[u!]), a: num(d[a!]) })).filter((p) => p.v != null && p.v > 0);
      const hasBat = d["batteryCapacitySoc"] != null && d["batteryVoltage"] != null && Number(d["batteryVoltage"]) > 0;
      return {
        kind: "inverter" as const, sn: str(d["sn"] ?? r["sn"]), model: str(d["machine"] ?? d["model"] ?? r["productModel"]), state: Number(d["state"] ?? r["state"] ?? 0),
        powerKw: kw(d["pac"], d["pacStr"]), dayKwh: kwh(d["eToday"], d["eTodayStr"]), totalKwh: kwh(d["eTotal"], d["eTotalStr"]), tempC: num(d["inverterTemperature"]),
        strings, phases, freq: num(d["fac"]),
        battery: hasBat ? { soc: num(d["batteryCapacitySoc"]), soh: num(d["batteryHealthSoh"]), v: num(d["batteryVoltage"]), a: num(d["bstteryCurrent"] ?? d["batteryCurrent"]), kw: kw(d["batteryPower"], d["batteryPowerStr"]), tempC: num(d["batteryTemperature"] ?? d["bmsTemperature"]), type: str(d["batteryType"] ?? d["batteryModel"]) } : null,
      };
    }));
    const loggers = records(col).map((r) => ({ kind: "logger" as const, sn: str(r["sn"]), model: str(r["model"] ?? "Datalogger"), state: Number(r["state"] ?? 0), powerKw: null, dayKwh: null, totalKwh: null, tempC: null, strings: [], phases: [], freq: null, battery: null }));
    return [...invs, ...loggers];
  });
}

export type SolisAlarm = { code: string; msg: string; device: string; level: number; at: string; open: boolean };
export async function solisAlarms(id: string): Promise<SolisAlarm[]> {
  return cached(`al:${id}`, async () => {
    const d = await call("/v1/api/alarmList", { stationId: id, pageNo: 1, pageSize: 50 });
    return records(d).map((r) => ({ code: str(r["alarmCode"]), msg: str(r["alarmMsg"]), device: str(r["alarmDeviceSn"]), level: Number(r["alarmLevel"] ?? 1), at: new Date(num(r["alarmBeginTime"]) ?? Date.now()).toISOString(), open: Number(r["state"] ?? 0) !== 2 }));
  });
}
