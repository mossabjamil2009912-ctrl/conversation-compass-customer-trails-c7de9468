import { criticalSmsKind, weeklyMeasurements, weeklySmsBody, weekWindow } from "./customer-sms";
import { ALERT_LABELS, type AlertKind } from "./alerts";
import { normalizeYemeniPhone } from "../study-sms";
import { randomBytes } from "node:crypto";

type System = { id: string; customer_phone: string; customer_name: string; sms_alerts: boolean; weekly_report: boolean };
export async function queueCriticalSms(s: System, kind: AlertKind, alertId: string) {
  const phone = normalizeYemeniPhone(s.customer_phone);
  if (!s.sms_alerts || !phone || !criticalSmsKind(kind)) return;
  const { supabaseAdmin: db } = await import("../db.server");
  const body = `أكتس: ${ALERT_LABELS[kind]} في ${s.customer_name.slice(0, 35) || "منظومتك"}. يرجى التواصل مع الدعم.`;
  const { error } = await db.from("station_sms").upsert({ system_id: s.id, event_key: `alert:${alertId}:${phone}`, kind: "critical", phone, body, next_attempt_at: new Date().toISOString() }, { onConflict: "event_key", ignoreDuplicates: true });
  if (error) throw new Error("تعذر تسجيل رسالة التنبيه");
}

export async function deliverStationSms() {
  const key = process.env["QUICKCONNECT_API_KEY"];
  if (!key) return { sent: 0, failed: 0, configured: false };
  const { supabaseAdmin: db } = await import("../db.server");
  const now = new Date().toISOString();
  await db.from("station_sms").update({ status: "pending" }).eq("status", "sending").lt("next_attempt_at", now);
  const { data: rows, error } = await db.from("station_sms").select("*").eq("status", "pending").lt("attempts", 5).lte("next_attempt_at", now).order("created_at").limit(20);
  if (error) throw new Error("تعذر قراءة الرسائل المعلقة");
  let sent = 0, failed = 0;
  for (const row of rows ?? []) {
    const { data: system } = await db.from("monitored_systems").select("customer_phone,active,sms_alerts,weekly_report").eq("id", row.system_id).maybeSingle();
    if (!system?.active || normalizeYemeniPhone(system.customer_phone) !== row.phone || !(row.kind === "critical" ? system.sms_alerts : system.weekly_report)) {
      await db.from("station_sms").update({ status: "cancelled" }).eq("id", row.id); continue;
    }
    const { data: claimed } = await db.from("station_sms").update({ status: "sending", attempts: row.attempts + 1, next_attempt_at: new Date(Date.now() + 15 * 60000).toISOString() }).eq("id", row.id).eq("status", "pending").select("id").maybeSingle();
    if (!claimed) continue;
    try {
      const res = await fetch("https://aalcgjgocszngpcqzjih.supabase.co/functions/v1/public-api/messages", {
        method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": row.id },
        body: JSON.stringify({ to: row.phone, body: row.body, channel: "sms" }), signal: AbortSignal.timeout(10000),
      });
      const text = await res.text();
      if (!res.ok) throw new Error(`SMS ${res.status}: ${text.slice(0, 300)}`);
      // Provider may report a rejected message in an otherwise successful HTTP response.
      let result: { ok?: boolean; success?: boolean } = {};
      try { result = JSON.parse(text); } catch { /* successful empty response */ }
      if (result.ok === false || result.success === false) throw new Error("رفض مزود الرسائل الإرسال");
      await db.from("station_sms").update({ status: "sent", error: null }).eq("id", row.id); sent++;
    } catch (e) {
      await db.from("station_sms").update({ status: row.attempts + 1 >= 5 ? "failed" : "pending", error: e instanceof Error ? e.message : "تعذر الإرسال" }).eq("id", row.id); failed++;
    }
  }
  return { sent, failed, configured: true };
}

export async function prepareWeeklyReports(now = new Date()) {
  const { supabaseAdmin: db } = await import("../db.server");
  const { start, end } = weekWindow(now);
  const { data: systems, error } = await db.from("monitored_systems").select("id,customer_phone,customer_name").eq("active", true).eq("weekly_report", true).order("id").limit(500);
  if (error) throw new Error("تعذر قراءة منظومات التقارير");
  let prepared = 0;
  for (const s of systems ?? []) {
    const phone = normalizeYemeniPhone(s.customer_phone);
    if (!phone) continue;
    const { data: existing } = await db.from("station_reports").select("code").eq("system_id", s.id).eq("week_end", end).maybeSingle();
    let code = existing?.code;
    if (!code) {
      const samples = [];
      for (let offset = 0; ; offset += 1000) {
        const { data, error: readError } = await db.from("system_readings").select("ts,day_pv_kwh,pv_kw").eq("system_id", s.id).gte("ts", `${start}T00:00:00+03:00`).lt("ts", `${end}T00:00:00+03:00`).order("ts").range(offset, offset + 999);
        if (readError) throw new Error("تعذر قراءة قياسات الأسبوع");
        samples.push(...data ?? []); if ((data?.length ?? 0) < 1000) break;
      }
      const measurements = weeklyMeasurements(samples, start, end);
      const { data: faults, error: faultError } = await db.from("system_alerts").select("kind,detail,opened_at,resolved_at").eq("system_id", s.id).lt("opened_at", `${end}T00:00:00+03:00`).or(`resolved_at.is.null,resolved_at.gte.${start}T00:00:00+03:00`).order("opened_at").limit(200);
      if (faultError) throw new Error("تعذر قراءة تنبيهات الأسبوع");
      code = randomBytes(16).toString("hex");
      const { error: insertError } = await db.from("station_reports").insert({ system_id: s.id, week_end: end, code, snapshot: { name: s.customer_name, start, end, ...measurements, alerts: faults ?? [] }, expires_at: new Date(now.getTime() + 30 * 86400000).toISOString() });
      if (insertError) continue;
    }
    const { error: smsError } = await db.from("station_sms").upsert({ system_id: s.id, event_key: `weekly:${s.id}:${end}`, phone, kind: "weekly", body: weeklySmsBody(code), next_attempt_at: new Date().toISOString() }, { onConflict: "event_key", ignoreDuplicates: true });
    if (smsError) throw new Error("تعذر تجهيز رسالة التقرير");
    prepared++;
  }
  return { prepared, ...(await deliverStationSms()) };
}
