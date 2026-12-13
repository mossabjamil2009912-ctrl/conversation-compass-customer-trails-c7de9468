// Deye Cloud OpenAPI (developer.deyecloud.com, EMEA/APAC data center). The token is cached per server instance.
import { createHash } from "node:crypto";
import type { Reading } from "./types";
import { deyeAlarm, deyeDevice, deyeFlow, deyeNum, deyeRows, type DeyeRecord } from "./deye-data";

const BASE = "https://eu1-developer.deyecloud.com";
const num = deyeNum;

/** Deye accounts: DEYE_EMAIL/DEYE_PASSWORD, then DEYE_EMAIL_2/DEYE_PASSWORD_2 ... (app id/secret per account or shared). */
type Account = { key: string; appId: string; appSecret: string; email: string; password: string };
function accounts(): Account[] {
  const e = process.env, out: Account[] = [];
  for (let i = 1; i <= 10; i++) {
    const sfx = i === 1 ? "" : `_${i}`;
    const email = e[`DEYE_EMAIL${sfx}`], password = e[`DEYE_PASSWORD${sfx}`];
    const appId = e[`DEYE_APP_ID${sfx}`] ?? e["DEYE_APP_ID"], appSecret = e[`DEYE_APP_SECRET${sfx}`] ?? e["DEYE_APP_SECRET"];
    if (email && password && appId && appSecret) out.push({ key: String(i), appId, appSecret, email, password });
  }
  if (!out.length) throw new Error("بيانات Deye غير مضافة");
  return out;
}

const tokens = new Map<string, { value: string; until: number }>();
async function accessToken(a: Account): Promise<string> {
  const t = tokens.get(a.key);
  if (t && t.until > Date.now()) return t.value;
  const res = await fetch(`${BASE}/v1.0/account/token?appId=${encodeURIComponent(a.appId)}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ appSecret: a.appSecret, email: a.email, password: createHash("sha256").update(a.password).digest("hex") }),
  });
  const out = (await res.json()) as { success?: boolean; msg?: string; accessToken?: string; expiresIn?: string };
  if (!res.ok || !out.accessToken) throw new Error(`Deye: ${out.msg ?? res.status}`);
  const value = out.accessToken;
  tokens.set(a.key, { value, until: Date.now() + Math.min(Number(out.expiresIn) || 3600, 86_400) * 1000 - 60_000 });
  return value;
}

async function callAs(a: Account, path: string, body: object): Promise<Record<string, unknown>> {
  const res = await fetch(BASE + path, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await accessToken(a)}` },
    body: JSON.stringify(body),
  });
  const d = (await res.json()) as Record<string, unknown>;
  if (!res.ok || d["success"] === false) { tokens.delete(a.key); throw new Error(`Deye: ${String(d["msg"] ?? res.status)}`); }
  return d;
}

type StationRow = { id: string; name: string; capacityKwp: number | null };
async function listStations(a: Account): Promise<StationRow[]> {
  const out: StationRow[] = [];
  for (let page = 1; page <= 20; page++) {
    const d = await callAs(a, "/v1.0/station/list", { page, size: 100 });
    const list = Array.isArray(d["stationList"]) ? (d["stationList"] as Record<string, unknown>[]) : [];
    for (const r of list) out.push({ id: String(r["id"]), name: String(r["name"] ?? r["stationName"] ?? ""), capacityKwp: num(r["installedCapacity"]) });
    if (out.length >= Number(d["total"] ?? 0) || list.length < 100) break;
  }
  return out;
}

/** Which account owns each station; rebuilt at most every 10 minutes or when a station is unknown. */
let owners: { map: Map<string, string>; at: number } | null = null;
async function ownerMap(force = false) {
  if (!force && owners && Date.now() - owners.at < 600_000) return owners.map;
  const map = new Map<string, string>();
  for (const a of accounts()) {
    try { for (const s of await listStations(a)) map.set(s.id, a.key); } catch (e) { console.error("deye account", a.key, e instanceof Error ? e.message : e); }
  }
  owners = { map, at: Date.now() };
  return map;
}

function stationOf(body: object): string | null {
  const b = body as { stationId?: unknown; stationIds?: unknown[] };
  if (b.stationId != null) return String(b.stationId);
  if (Array.isArray(b.stationIds) && b.stationIds.length) return String(b.stationIds[0]);
  return null;
}

/** Calls Deye Cloud with the account that owns the station in the body (first account otherwise). */
export async function deyeCall(path: string, body: object, account?: string): Promise<Record<string, unknown>> {
  const all = accounts();
  const sid = stationOf(body);
  let key = account;
  if (!key && sid && all.length > 1) key = (await ownerMap()).get(sid) ?? (await ownerMap(true)).get(sid);
  return callAs(all.find((a) => a.key === key) ?? all[0]!, path, body);
}

/** Device calls carry serials, not station ids: try each account until one answers. */
export async function deyeCallAny(path: string, body: object, stationId: string) {
  return deyeCall(path, { ...body, stationId: undefined }, (await ownerMap()).get(stationId));
}

/** Every station on every Deye Cloud account. */
export async function deyeStations(): Promise<StationRow[]> {
  const out: StationRow[] = [], map = new Map<string, string>();
  for (const a of accounts()) for (const st of await listStations(a)) if (!map.has(st.id)) { map.set(st.id, a.key); out.push(st); }
  owners = { map, at: Date.now() };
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
    dayPvKwh: await deyeTodayKwh(stationId),
    faults: [],
  };
}

/** Today's measured generation (kWh) from the daily history, in Yemen local date; null when Deye has none. */
async function deyeTodayKwh(stationId: string): Promise<number | null> {
  try {
    const local = new Date(Date.now() + 3 * 3600e3);
    const f = (x: Date) => x.toISOString().slice(0, 10);
    const rows = await deyeHistory(stationId, 2, f(new Date(local.getTime() - 86400e3)), f(new Date(local.getTime() + 86400e3)));
    const r = rows.find((x) => num(x["year"]) === local.getUTCFullYear() && num(x["month"]) === local.getUTCMonth() + 1 && num(x["day"]) === local.getUTCDate());
    return r ? num(r["generationValue"]) : null;
  } catch { return null; }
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
    const result = await deyeCallAny("/v1.0/device/latest", { deviceList: invs.slice(i, i + 10).map(r => String(r["deviceSn"])), deviceType: "INVERTER" }, stationId);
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
