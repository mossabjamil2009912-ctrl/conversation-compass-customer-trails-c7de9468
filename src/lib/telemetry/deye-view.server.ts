import { deyeOverview, deyeChartReadings } from "./deye-display";
import { deyeReading, deyeStations } from "./deye.server";
import type { ChartPoint, Range } from "./solis.server";

/** Called only after stationView has verified access to this system. */
export async function deyeView(systemId: string, stationId: string, part: "overview" | "chart" | "devices" | "alarms", range: Range, date: string) {
  const { supabaseAdmin: db } = await import("@/lib/db.server");
  if (part === "overview") {
    const [reading, stations] = await Promise.all([deyeReading(stationId), deyeStations()]);
    const station = stations.find(s => s.id === stationId);
    return { ok: true as const, overview: deyeOverview(reading, station ?? { name: "", capacityKwp: null }) };
  }
  if (part === "devices") return { ok: false as const, error: "تفاصيل الأجهزة غير متاحة من ربط Deye الحالي" };
  if (part === "alarms") {
    const { data, error } = await db.from("system_alerts").select("kind, detail, opened_at, resolved_at").eq("system_id", systemId).order("opened_at", { ascending: false }).limit(100);
    if (error) throw error;
    return { ok: true as const, alarms: (data ?? []).map(a => ({ code: a.kind, msg: a.detail, device: "", level: a.kind === "fault" ? 3 : 1, at: a.opened_at, open: a.resolved_at == null })) };
  }
  if (range === "day") {
    const start = new Date(`${date}T00:00:00+03:00`);
    if (!Number.isFinite(start.getTime())) return { ok: false as const, error: "اختر تاريخاً صحيحاً" };
    const end = new Date(start.getTime() + 864e5);
    const { data, error } = await db.from("system_readings").select("ts, pv_kw, load_kw, grid_kw, soc").eq("system_id", systemId).gte("ts", start.toISOString()).lt("ts", end.toISOString()).order("ts").limit(1000);
    if (error) throw error;
    return { ok: true as const, chart: deyeChartReadings(data ?? []) };
  }
  const prefix = range === "total" ? "" : date;
  const { data, error } = await db.from("system_daily").select("day, pv_kwh").eq("system_id", systemId).gte("day", prefix || "2000-01-01").order("day").limit(1000);
  if (error) throw error;
  const grouped = new Map<string, number>();
  for (const r of data ?? []) {
    if (!r.day.startsWith(prefix) || r.pv_kwh == null) continue;
    const key = range === "month" ? r.day : range === "year" ? r.day.slice(0, 7) : r.day.slice(0, 4);
    grouped.set(key, (grouped.get(key) ?? 0) + Number(r.pv_kwh));
  }
  const chart: ChartPoint[] = [...grouped].map(([t, pv]) => ({ t, pv, load: null, grid: null, battery: null, soc: null }));
  return { ok: true as const, chart };
}