import type { Brand, Reading } from "./types";
import { activeAlerts, ALERT_LABELS, EMPTY_SOC, type AlertKind } from "./alerts";

export async function readSystem(brand: Brand, stationId: string, serial: string): Promise<Reading> {
  if (brand === "solis") { const m = await import("./solis.server"); return serial ? m.solisReading(serial) : m.solisStationReading(stationId); }
  return (await import("./deye.server")).deyeReading(stationId);
}

const yemenDay = (iso: string) => new Date(Date.parse(iso) + 3 * 3.6e6).toISOString().slice(0, 10);

/** Poll every active system, store readings + daily summary, then open/resolve alerts. */
export async function pollAll() {
  const { supabaseAdmin: db } = await import("@/lib/db.server");
  const { syncAccountStations } = await import("./station-sync.server");
  for (const b of ["solis", "deye"] as const) await syncAccountStations(b).catch((e) => console.error(b, "sync", e instanceof Error ? e.message : e));
  const { data: systems } = await db.from("monitored_systems").select("*").eq("active", true).limit(500);
  const now = new Date().toISOString();
  let ok = 0, failed = 0;
  for (const s of systems ?? []) {
    let faults: string[] = [];
    let lastSeen = s.last_seen_at;
    try {
      const r = await readSystem(s.brand as Brand, s.station_id, s.serial);
      faults = r.faults; lastSeen = r.ts; ok++;
      await db.from("system_readings").upsert({ system_id: s.id, ts: r.ts, pv_kw: r.pvKw, load_kw: r.loadKw, grid_kw: r.gridKw, soc: r.soc, battery_v: r.batteryV, day_pv_kwh: r.dayPvKwh, fault_codes: r.faults }, { onConflict: "system_id,ts" });
      await db.from("monitored_systems").update({ last_seen_at: r.ts }).eq("id", s.id);
      const day = yemenDay(r.ts);
      const { data: prev } = await db.from("system_daily").select("pv_kwh, empty_at").eq("system_id", s.id).eq("day", day).maybeSingle();
      const pv = r.dayPvKwh;
      const hour = (new Date(r.ts).getUTCHours() + 3) % 24;
      const empty = prev?.empty_at ?? (r.soc != null && r.soc <= EMPTY_SOC && hour >= 17 ? r.ts : null);
      if (pv != null) await db.from("system_daily").upsert({ system_id: s.id, day, pv_kwh: pv, expected_kwh: s.expected_daily_kwh, empty_at: empty }, { onConflict: "system_id,day" });
    } catch (e) {
      failed++;
      const { data: latest } = await db.from("system_readings").select("fault_codes").eq("system_id", s.id).order("ts", { ascending: false }).limit(1).maybeSingle();
      faults = latest?.fault_codes ?? [];
      console.error("telemetry", s.id, e instanceof Error ? e.message : e);
    }
    const { data: days } = await db.from("system_daily").select("pv_kwh, expected_kwh, empty_at, day").eq("system_id", s.id).lt("day", yemenDay(now)).order("day", { ascending: false }).limit(5);
    const want = activeAlerts({ now, lastSeen, faults, days: (days ?? []).map((d) => ({ pvKwh: Number(d.pv_kwh), expectedKwh: d.expected_kwh == null ? null : Number(d.expected_kwh), emptyAt: d.empty_at })) });
    await syncAlerts(s, want);
  }
  await db.from("system_readings").delete().lt("ts", new Date(Date.now() - 90 * 864e5).toISOString());
  const { deliverStationSms } = await import("./customer-sms.server");
  const sms = await deliverStationSms();
  return { systems: systems?.length ?? 0, ok, failed, sms };
}

type Sys = { id: string; customer_phone: string; customer_name: string; sms_alerts: boolean; weekly_report: boolean };
async function syncAlerts(s: Sys, want: Map<AlertKind, string>) {
  const { supabaseAdmin: db } = await import("@/lib/db.server");
  const { data: open } = await db.from("system_alerts").select("id, kind").eq("system_id", s.id).is("resolved_at", null);
  const { queueCriticalSms } = await import("./customer-sms.server");
  for (const a of open ?? []) if (!want.has(a.kind as AlertKind)) await db.from("system_alerts").update({ resolved_at: new Date().toISOString() }).eq("id", a.id);
  for (const [kind, detail] of want) {
    const existing = open?.find(a => a.kind === kind);
    if (existing) { await queueCriticalSms(s, kind, existing.id); await db.from("system_alerts").update({ detail }).eq("system_id", s.id).eq("kind", kind).is("resolved_at", null); continue; }
    const { data: inserted, error } = await db.from("system_alerts").insert({ system_id: s.id, kind, detail }).select("id").single();
    if (error || !inserted) continue;
    await queueCriticalSms(s, kind, inserted.id);
    if (kind === "fault" || kind === "low_output") await notifyCustomer(s, kind, detail);
  }
}

/** Fault/cleaning alerts reach the customer as a support message + push, and faults open a ticket. */
async function notifyCustomer(s: Sys, kind: AlertKind, detail: string) {
  const { supabaseAdmin: db } = await import("@/lib/db.server");
  const { storedPhone } = await import("../support-channel");
  const { normalizeYemeniPhone } = await import("../study-sms");
  if (!normalizeYemeniPhone(s.customer_phone)) return;
  const phone = storedPhone(s.customer_phone);
  const text = `تنبيه منظومتك: ${ALERT_LABELS[kind]} (${detail}). فريق أكتس سيتواصل معك.`;
  let { data: c } = await db.from("customers").select("id").eq("phone", phone).maybeSingle();
  if (!c) c = (await db.from("customers").insert({ phone, name: s.customer_name || null, last_message: text, last_at: new Date().toISOString() }).select("id").single()).data;
  if (!c) return;
  await db.from("messages").insert({ customer_id: c.id, direction: "agent", kind: "text", text });
  if (kind === "fault") await db.from("support_tickets").insert({ phone, customer_id: c.id, name: s.customer_name || null, issue_type: "تنبيه مراقبة المنظومة", description: `${ALERT_LABELS[kind]}: ${detail}` });
  try { const { pushSupportReply } = await import("../customer-push.server"); await pushSupportReply(phone, text); } catch { /* push is best effort */ }
}
