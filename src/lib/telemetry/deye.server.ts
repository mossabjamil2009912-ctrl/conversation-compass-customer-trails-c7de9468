// Deye Cloud OpenAPI (developer.deyecloud.com, EMEA/APAC data center). The token is cached per server instance.
import { createHash } from "node:crypto";
import type { Reading } from "./types";
import { deyeAlarm, deyeDevice, deyeFlow, deyeNum, deyeRows, type DeyeRecord } from "./deye-data";

const BASE = "https://eu1-developer.deyecloud.com";
let token: { value: string; until: number } | null = null;
const num = deyeNum;

async function accessToken(): Promise<string> {
  if (token && token.until > Date.now()) return token.value;
  const e = process.env;
  const appId = e["DEYE_APP_ID"], appSecret = e["DEYE_APP_SECRET"], email = e["DEYE_EMAIL"], password = e["DEYE_PASSWORD"];
  if (!appId || !appSecret || !email || !password) throw new Error("بيانات Deye غير مضافة");
  const res = await fetch(`${BASE}/v1.0/account/token?appId=${encodeURIComponent(appId)}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ appSecret, email, password: createHash("sha256").update(password).digest("hex") }),
  });
  const out = (await res.json()) as { success?: boolean; msg?: string; accessToken?: string; expiresIn?: string };
  if (!res.ok || !out.accessToken) throw new Error(`Deye: ${out.msg ?? res.status}`);
  token = { value: out.accessToken, until: Date.now() + Math.min(Number(out.expiresIn) || 3600, 86_400) * 1000 - 60_000 };
  return token.value;
}

export async function deyeCall(path: string, body: object): Promise<Record<string, unknown>> {
  const res = await fetch(BASE + path, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await accessToken()}` },
    body: JSON.stringify(body),
  });
  const d = (await res.json()) as Record<string, unknown>;
  if (!res.ok || d["success"] === false) { token = null; throw new Error(`Deye: ${String(d["msg"] ?? res.status)}`); }
  return d;
}

/** Every station on the Deye Cloud account. */
export async function deyeStations(): Promise<{ id: string; name: string; capacityKwp: number | null }[]> {
  const out: { id: string; name: string; capacityKwp: number | null }[] = [];
  for (let page = 1; page <= 20; page++) {
    const d = await deyeCall("/v1.0/station/list", { page, size: 100 });
    const list = Array.isArray(d["stationList"]) ? (d["stationList"] as Record<string, unknown>[]) : [];
    for (const r of list) out.push({ id: String(r["id"]), name: String(r["name"] ?? r["stationName"] ?? ""), capacityKwp: num(r["installedCapacity"]) });
    if (out.length >= Number(d["total"] ?? 0) || list.length < 100) break;
  }
  return out;
}

/** Latest measured values of one Deye Cloud station; missing fields stay null. */
export async function deyeReading(stationId: string): Promise<Reading> {
  const d = await deyeCall("/v1.0/station/latest", { stationId: Number(stationId) });
  const kw = (v: unknown) => { const n = num(v); return n == null ? null : n / 1000; };
  const ts = num(d["lastUpdateTime"]);
  return {
    ts: new Date(ts ? (ts < 1e12 ? ts * 1000 : ts) : Date.now()).toISOString(),
    pvKw: kw(d["generationPower"]),
    loadKw: kw(d["consumptionPower"]),
    gridKw: deyeFlow(d).gridKw,
    soc: num(d["batterySOC"] ?? d["batterySoc"]),
    batteryV: null,
    dayPvKwh: null,
    faults: [],
  };
}


export async function deyeHistory(stationId: string, granularity: number, startAt: string, endAt: string): Promise<DeyeRecord[]> {
  const d = await deyeCall("/v1.0/station/history", { stationId: Number(stationId), granularity, startAt, endAt });
  return deyeRows(d["stationDataItems"]);
}
export async function deyeDevices(stationId: string) {
  const d = await deyeCall("/v1.0/station/device", { stationIds: [Number(stationId)] });
  const rows = deyeRows(d["deviceListItems"]);
  const latest: DeyeRecord[] = [];
  const invs = rows.filter(r => r["deviceType"] !== "COLLECTOR");
  for (let i = 0; i < invs.length; i += 10) {
    const result = await deyeCall("/v1.0/device/latest", { deviceList: invs.slice(i, i + 10).map(r => String(r["deviceSn"])), deviceType: "INVERTER" });
    latest.push(...deyeRows(result["deviceDataList"]));
  }
  return rows.map(r => deyeDevice(r, latest.find(d => d["deviceSn"] === r["deviceSn"])));
}
export function deyeLocalDay(timezone = "Asia/Aden") {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export async function deyeAlarms(stationId: string) {
  const endTimestamp = Math.floor(Date.now() / 1000);
  const d = await deyeCall("/v1.0/station/alertList", { stationId: Number(stationId), startTimestamp: endTimestamp - 30 * 86400, endTimestamp, page: 1, size: 100 });
  return deyeRows(d["stationAlertItems"]).map(deyeAlarm);
}
