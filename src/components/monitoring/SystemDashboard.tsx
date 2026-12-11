import { ALERT_LABELS, type AlertKind } from "@/lib/telemetry/alerts";

import { stationText } from "./station/station-units";

type Latest = { system_id: string; ts: string; pv_kw: number | null; load_kw: number | null; grid_kw: number | null; soc: number | null; day_pv_kwh: number | null };
type Day = { system_id: string; day: string; pv_kwh: number; expected_kwh: number | null };
type Alert = { id: string; system_id: string; kind: string; detail: string };
export type SystemData = { latest: Latest[]; days: Day[]; alerts: Alert[] };

const f = (n: number | null | undefined, d = 1) => (n == null ? "—" : Number(n).toLocaleString("ar", { maximumFractionDigits: d }));

/** Simple, owner-branded view of one system's state for customers and staff. */
export function SystemDashboard({ id, data, tariff, expected }: { id: string; data: SystemData; tariff: number; expected: number | null }) {
  const r = data.latest.find((x) => x.system_id === id);
  const days = data.days.filter((d) => d.system_id === id).slice(-30);
  const alerts = data.alerts.filter((a) => a.system_id === id);
  const today = r?.day_pv_kwh ?? days.at(-1)?.pv_kwh ?? null;
  const fresh = r && Date.now() - Date.parse(r.ts) < 2 * 3.6e6;
  const max = Math.max(1, ...days.map((d) => Math.max(Number(d.pv_kwh), Number(d.expected_kwh ?? 0))));
  const status = alerts.length ? alerts.some((a) => a.kind === "fault") ? { t: "تنبيه", c: "bg-red-600/10 text-red-600" } : { t: "تنبيه", c: "bg-orange-500/10 text-orange-600" } : fresh ? { t: "المنظومة تعمل", c: "bg-primary/10 text-primary" } : { t: "بانتظار الاتصال", c: "bg-muted text-muted-foreground" };
  return <div className="grid gap-3">
    <div className={`rounded-2xl p-4 text-center text-lg font-bold ${status.c}`}>{status.t}</div>
    {alerts.map((a) => <p key={a.id} role="alert" className={`rounded-xl border p-3 text-sm ${a.kind === "fault" ? "border-red-600/40 text-red-700" : "border-orange-500/40 text-orange-700"}`}><b>{ALERT_LABELS[a.kind as AlertKind] ?? a.kind}</b> — {a.detail}</p>)}
    <div className="grid grid-cols-2 gap-3">
      <Stat l="إنتاج اليوم" v={`${stationText(today, "kWh")}`} />
      <Stat l="الإنتاج الآن" v={`${stationText(r?.pv_kw, "kW")}`} />
      <Stat l="شحن البطارية" v={r?.soc == null ? "—" : `${f(r.soc, 0)}٪`} />
      <Stat l="الاستهلاك الآن" v={`${stationText(r?.load_kw, "kW")}`} />
      {expected != null && <Stat l="المتوقع يومياً" v={`${stationText(expected, "kWh")}`} />}
    </div>
    {days.length > 0 && <div className="rounded-2xl border border-border p-3">
      <p className="mb-2 text-sm font-bold">إنتاج آخر 30 يوماً</p>
      <div className="flex h-32 items-end gap-0.5" dir="ltr">
        {days.map((d) => <div key={d.day} title={`${d.day}: ${stationText(d.pv_kwh, "kWh")}`} className="relative flex-1 rounded-t bg-primary" style={{ height: `${(Number(d.pv_kwh) / max) * 100}%` }}>
          {d.expected_kwh != null && <span className="absolute inset-x-0 border-t-2 border-dashed border-foreground/40" style={{ bottom: `${(Number(d.expected_kwh) / Math.max(Number(d.pv_kwh), 0.01)) * 100}%` }} />}
        </div>)}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">الخط المتقطع: الإنتاج المتوقع</p>
    </div>}
    {r && <p className="text-center text-xs text-muted-foreground">آخر قراءة: {new Date(r.ts).toLocaleString("ar")}</p>}
  </div>;
}
function Stat({ l, v }: { l: string; v: string }) {
  return <div className="rounded-2xl border border-border bg-card p-3"><p className="text-xs text-muted-foreground">{l}</p><p className="text-xl font-bold">{v}</p></div>;
}
