import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { StationOverview, ChartPoint, Device, SolisAlarm } from "./telemetry/solis.server";

type StationViewResult = { ok: true; overview?: StationOverview; chart?: ChartPoint[]; devices?: Device[]; alarms?: SolisAlarm[] } | { ok: false; error: string };

const Pw = z.string().max(200);
async function admin(pw: string) {
  const { validCustomerSettingsPassword } = await import("./customer-link.server");
  if (!validCustomerSettingsPassword(pw, process.env["DASHBOARD_PASSWORD"])) throw new Error("كلمة المرور غير صحيحة");
}
const BrandZ = z.enum(["deye", "solis"]);
const Link = z.object({ pw: Pw, brand: BrandZ, stationId: z.string().trim().min(1, "اكتب رقم المحطة").max(60), serial: z.string().trim().max(60).default("") });

async function details(ids: string[]) {
  const { supabaseAdmin: db } = await import("@/lib/db.server");
  if (!ids.length) return { latest: [], days: [], alerts: [] };
  const since = new Date(Date.now() - 31 * 864e5).toISOString().slice(0, 10);
  const [latest, days, alerts] = await Promise.all([
    Promise.all(ids.map(async (id) => (await db.from("system_readings").select("system_id, ts, pv_kw, load_kw, grid_kw, soc, battery_v, day_pv_kwh").eq("system_id", id).order("ts", { ascending: false }).limit(1).maybeSingle()).data)),
    db.from("system_daily").select("system_id, day, pv_kwh, expected_kwh").in("system_id", ids).gte("day", since).order("day"),
    db.from("system_alerts").select("id, system_id, kind, detail, opened_at").in("system_id", ids).is("resolved_at", null),
  ]);
  return { latest: latest.filter((x) => x != null), days: days.data ?? [], alerts: alerts.data ?? [] };
}

/** The signed-in customer's own linked systems (matched by their registered phone). */
export const mySystems = createServerFn({ method: "POST" }).handler(async () => {
  const { quoteSession } = await import("./quote-access.server");
  const s = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
  if (!s.data.customer || !s.data.phone) return { systems: [], latest: [], days: [], alerts: [] };
  const { storedPhone } = await import("./support-channel");
  const { supabaseAdmin: db } = await import("@/lib/db.server");
  const { data } = await db.from("monitored_systems").select("id, brand, expected_daily_kwh, tariff_per_kwh, last_seen_at").eq("customer_phone", storedPhone(s.data.phone)).eq("active", true);
  const systems = data ?? [];
  return { systems, ...(await details(systems.map((x) => x.id))) };
});

export const adminSystems = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: Pw }).parse(d))
  .handler(async ({ data }) => {
    await admin(data.pw);
    const { supabaseAdmin: db } = await import("@/lib/db.server");
    const { data: rows } = await db.from("monitored_systems").select("*").order("created_at", { ascending: false }).limit(500);
    const systems = rows ?? [];
    return { systems, ...(await details(systems.map((x) => x.id))) };
  });

/** Deliberately public station readings only: no customer contacts or admin actions. */
export const publicSystems = createServerFn({ method: "POST" }).handler(async () => {
  const { supabaseAdmin: db } = await import("@/lib/db.server");
  const { data, error } = await db.from("monitored_systems")
    .select("id, brand, station_id, customer_name, last_seen_at, expected_daily_kwh, tariff_per_kwh")
    .eq("active", true).order("created_at", { ascending: false }).limit(500);
  if (error) throw new Error("تعذر تحميل المحطات");
  const systems = (data ?? []).map((s) => ({ ...s, customer_phone: "" }));
  return { systems, ...(await details(systems.map((s) => s.id))) };
});

export const adminTestSystem = createServerFn({ method: "POST" })
  .inputValidator((d) => Link.parse(d))
  .handler(async ({ data }) => {
    await admin(data.pw);
    const { readSystem } = await import("./telemetry/poll.server");
    try { return { ok: true as const, reading: await readSystem(data.brand, data.stationId, data.serial) }; }
    catch (e) { console.error("telemetry test", e); return { ok: false as const, error: e instanceof Error ? e.message : "تعذر الاتصال" }; }
  });

export const adminSaveSystem = createServerFn({ method: "POST" })
  .inputValidator((d) => Link.extend({
    phone: z.string().max(30), name: z.string().trim().max(120).default(""),
    expectedDailyKwh: z.number().nonnegative().max(100000).nullable(), tariff: z.number().nonnegative().max(1000).default(0),
  }).parse(d))
  .handler(async ({ data }) => {
    await admin(data.pw);
    const { normalizeYemeniPhone } = await import("./study-sms");
    const { storedPhone } = await import("./support-channel");
    const phone = normalizeYemeniPhone(data.phone);
    if (!phone) throw new Error("رقم الجوال غير صحيح");
    const { supabaseAdmin: db } = await import("@/lib/db.server");
    const { error } = await db.from("monitored_systems").upsert({
      customer_phone: storedPhone(phone), customer_name: data.name, brand: data.brand, station_id: data.stationId, serial: data.serial,
      expected_daily_kwh: data.expectedDailyKwh, tariff_per_kwh: data.tariff, active: true,
    }, { onConflict: "brand,station_id" });
    if (error) throw new Error("تعذر الحفظ");
    return { ok: true };
  });

export const adminRemoveSystem = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: Pw, id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await admin(data.pw);
    const { supabaseAdmin: db } = await import("@/lib/db.server");
    await db.from("monitored_systems").delete().eq("id", data.id);
    return { ok: true };
  });

async function syncBrand(brand: "solis" | "deye") {
  const { syncAccountStations } = await import("./telemetry/station-sync.server");
  try { return { ok: true as const, ...(await syncAccountStations(brand)) }; }
  catch (e) { console.error(brand, "sync", e); return { ok: false as const, error: brand === "solis" ? "تعذر الاتصال بحساب Solis" : "تعذر الاتصال بحساب Deye" }; }
}

/** Pull every station from the ACTES Soliscloud account; already-linked stations keep their customer. */
export const adminSyncSolis = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: Pw }).parse(d))
  .handler(async ({ data }) => { await admin(data.pw); return syncBrand("solis"); });

/** Pull every station from the ACTES Deye Cloud account. */
export const adminSyncDeye = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: Pw }).parse(d))
  .handler(async ({ data }) => { await admin(data.pw); return syncBrand("deye"); });

/** Shared station view. Staff pass the dashboard password; customers only reach systems on their own phone. */
export const stationView = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({
    pw: Pw.optional(), publicRead: z.boolean().default(false), systemId: z.string().uuid(),
    part: z.enum(["overview", "chart", "devices", "alarms"]),
    range: z.enum(["day", "month", "year", "total"]).default("day"),
    date: z.string().regex(/^(\d{4}(-\d{2}(-\d{2})?)?)?$/).default(""),
  }).parse(d))
  .handler(async ({ data }): Promise<StationViewResult> => {
    const { supabaseAdmin: db } = await import("@/lib/db.server");
    const { data: sys } = await db.from("monitored_systems").select("brand, station_id, customer_phone, active").eq("id", data.systemId).maybeSingle();
    if (!sys) throw new Error("المنظومة غير موجودة");
    if (data.publicRead) { if (!sys.active) throw new Error("غير مصرح"); }
    else if (data.pw) await admin(data.pw);
    else {
      const { quoteSession } = await import("./quote-access.server");
      const s = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
      const { storedPhone } = await import("./support-channel");
      if (!s.data.customer || !s.data.phone || storedPhone(s.data.phone) !== sys.customer_phone) throw new Error("غير مصرح");
    }
    try {
      if (sys.brand === "deye") {
        const { deyeView } = await import("./telemetry/deye-view.server");
        const result = await deyeView(data.systemId, sys.station_id, data.part, data.range, data.date);
        return data.publicRead && "overview" in result ? { ...result, overview: { ...result.overview, address: "", lat: null, lng: null } } : result;
      }
      const S = await import("./telemetry/solis.server");
      if (data.part === "overview") {
        const overview = await S.solisOverview(sys.station_id);
        return { ok: true as const, overview: data.publicRead ? { ...overview, address: "", lat: null, lng: null } : overview };
      }
      if (data.part === "chart") return { ok: true as const, chart: await S.solisChart(sys.station_id, data.range, data.date) };
      if (data.part === "devices") return { ok: true as const, devices: await S.solisDevices(sys.station_id) };
      return { ok: true as const, alarms: await S.solisAlarms(sys.station_id) };
    } catch (e) { console.error("station view", e); return { ok: false as const, error: `تعذر الاتصال بـ ${sys.brand === "deye" ? "Deye" : "Solis"}، حاول بعد قليل` }; }
  });

/** Edit customer contact only after verified staff access; station identity stays unchanged. */
export const adminLinkCustomer = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: Pw, id: z.string().uuid(), phone: z.string().max(30), smsAlerts: z.boolean(), weeklyReport: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    await admin(data.pw);
    const { normalizeYemeniPhone } = await import("./study-sms");
    const { storedPhone } = await import("./support-channel");
    const phone = normalizeYemeniPhone(data.phone);
    if (!phone) throw new Error("رقم الجوال غير صحيح");
    const { supabaseAdmin: db } = await import("./db.server");
    const { data: row, error } = await db.from("monitored_systems").update({ customer_phone: storedPhone(phone), sms_alerts: data.smsAlerts, weekly_report: data.weeklyReport }).eq("id", data.id).select("id").maybeSingle();
    if (error || !row) throw new Error("تعذر حفظ ربط العميل");
    return { ok: true };
  });
