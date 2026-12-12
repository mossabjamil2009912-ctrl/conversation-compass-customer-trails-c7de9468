import { deyeOverview } from "./deye-display";
import { deyeAlarms, deyeCall, deyeDevices, deyeHistory, deyeLocalDay } from "./deye.server";
import { deyeDeviceDay, deyeEnergy, deyeFlow, deyeHistoryChart, deyeKw, deyeNum, type DeyeRecord } from "./deye-data";
import type { Range } from "./solis.server";

/** Called only after stationView verifies access; return measured values, never estimates. */
const viewCache = new Map<string, { at: number; v: Promise<unknown> }>();
/** Short server cache so reopening a Deye station is instant; provider data refreshes about every minute. */
export function deyeView(systemId: string, stationId: string, part: "overview" | "chart" | "devices" | "alarms", range: Range, date: string): ReturnType<typeof deyeViewLive> {
  const key = `${systemId}:${part}:${range}:${date}`, hit = viewCache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.v as ReturnType<typeof deyeViewLive>;
  if (viewCache.size > 300) viewCache.clear();
  const v = deyeViewLive(systemId, stationId, part, range, date);
  viewCache.set(key, { at: Date.now(), v });
  v.catch(() => viewCache.delete(key));
  return v;
}
async function deyeViewLive(systemId: string, stationId: string, part: "overview" | "chart" | "devices" | "alarms", range: Range, date: string) {
  if (part === "devices") return { ok: true as const, devices: await deyeDevices(stationId) };
  if (part === "alarms") {
    const { supabaseAdmin: db } = await import("@/lib/db.server");
    const { data, error } = await db.from("system_alerts").select("kind, detail, opened_at, resolved_at").eq("system_id", systemId).order("opened_at", { ascending: false }).limit(100);
    if (error) throw error;
    const provider = await deyeAlarms(stationId);
    return { ok: true as const, alarms: [...provider, ...(data ?? []).map(a => ({ code: a.kind, msg: a.detail, device: "", level: a.kind === "fault" ? 3 : 1, at: a.opened_at, open: a.resolved_at == null }))] };
  }
  if (part === "overview") {
    const [live, detail] = await Promise.all([deyeCall("/v1.0/station/latest", { stationId: Number(stationId) }), deyeCall("/v1.0/station/detail", { stationId: Number(stationId) })]);
    const station = (detail["station"] ?? {}) as DeyeRecord;
    const today = deyeLocalDay(String(station["regionTimezone"] || "Asia/Aden")), month = today.slice(0, 7), year = today.slice(0, 4);
    const installed = deyeNum(station["startOperatingTime"]);
    const firstYear = installed == null ? null : String(new Date(installed * 1000).getUTCFullYear());
    const results = await Promise.allSettled([deyeHistory(stationId, 2, today, today), deyeHistory(stationId, 3, month, month), deyeHistory(stationId, 4, year, year), firstYear ? deyeHistory(stationId, 4, firstYear, year) : Promise.resolve(null), deyeDevices(stationId)]);
    const rows = (i: number): DeyeRecord[] | null => { const r = results[i]; return r?.status === "fulfilled" ? r.value as DeyeRecord[] | null : null; };
    const stamp = deyeNum(live["lastUpdateTime"]);
    const o = deyeOverview({ ts: stamp == null ? "" : new Date(stamp * 1000).toISOString(), pvKw: deyeKw(live["generationPower"]), loadKw: deyeKw(live["consumptionPower"]), gridKw: deyeFlow(live).gridKw, soc: deyeNum(live["batterySOC"]), batteryV: null, dayPvKwh: null, faults: [] }, { name: String(station["name"] ?? ""), capacityKwp: deyeNum(station["installedCapacity"]) });
    const years = rows(3), devices = results[4]?.status === "fulfilled" ? results[4].value as Awaited<ReturnType<typeof deyeDevices>> : [];
    const generator = devices.filter(d => d.kind === "inverter").map(d => { const m = d.measurements?.find(m => m.key === "TotalGeneratorPower"); return m ? deyeKw(m.value) : null; });
    const energy = deyeEnergy(rows(0)?.find(r => Number(r["day"]) === Number(today.slice(8))));
    const fallback = deyeDeviceDay(devices, today);
    for (const key of ["dayKwh", "dayLoadKwh", "dayBatChargeKwh", "dayBatDischargeKwh"] as const) energy[key] = energy[key] ?? fallback[key] ?? null;
    return { ok: true as const, overview: { ...o, ...energy, ...deyeFlow(live),
      state: station["connectionStatus"] === "OFFLINE" ? 2 : o.state,
      address: String(station["locationAddress"] ?? ""), lat: deyeNum(station["locationLat"]), lng: deyeNum(station["locationLng"]), installDate: installed == null ? "" : new Date(installed * 1000).toISOString().slice(0, 10),
      monthKwh: deyeNum(rows(1)?.[0]?.["generationValue"]), yearKwh: deyeNum(rows(2)?.[0]?.["generationValue"]),
      totalKwh: years?.length && years.every(r => deyeNum(r["generationValue"]) != null) ? years.reduce((sum, r) => sum + Number(r["generationValue"]), 0) : null,
      genKw: generator.length && generator.every(v => v != null) ? generator.reduce<number>((sum, v) => sum + (v ?? 0), 0) : null,
    } };
  }
  if (range === "total") {
    const detail = await deyeCall("/v1.0/station/detail", { stationId: Number(stationId) });
    const started = deyeNum((detail["station"] as DeyeRecord | undefined)?.["startOperatingTime"]);
    if (started == null) return { ok: true as const, chart: [] };
    return { ok: true as const, chart: deyeHistoryChart(await deyeHistory(stationId, 4, String(new Date(started * 1000).getUTCFullYear()), deyeLocalDay().slice(0, 4)), range) };
  }
  const granularity = range === "day" ? 1 : range === "month" ? 2 : 3;
  const start = range === "day" ? date : range === "month" ? `${date}-01` : `${date}-01`;
  const end = range === "day" ? date : range === "month" ? `${date}-${new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0).getDate()}` : `${date}-12`;
  return { ok: true as const, chart: deyeHistoryChart(await deyeHistory(stationId, granularity, start, end), range) };
}
