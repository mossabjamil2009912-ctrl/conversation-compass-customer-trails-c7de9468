export type Range = "day" | "month" | "year" | "total";

/** Owner-confirmed site label; never substitute guessed coordinates. */
export function stationAddress(systemId: string, liveAddress: string | null | undefined): string {
  return systemId === "667af24a-6de6-4916-88fc-b1447798adec" ? "سعوان - صنعاء" : liveAddress || "—";
}

export function todayFor(r: Range, now = new Date()): string {
  const iso = new Date(now.getTime() + 3 * 3.6e6).toISOString(); // Yemen time
  return r === "day" ? iso.slice(0, 10) : r === "month" ? iso.slice(0, 7) : r === "year" ? iso.slice(0, 4) : "";
}

export function shiftDate(r: Range, date: string, by: number): string {
  if (r === "year") return String(Number(date) + by);
  if (r === "month") { const [y, m] = date.split("-").map(Number); const d = new Date(Date.UTC(y!, m! - 1 + by, 1)); return d.toISOString().slice(0, 7); }
  if (r === "day") { const d = new Date(date + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + by); return d.toISOString().slice(0, 10); }
  return date;
}

const AR: [RegExp, string][] = [
  [/gen.*start.*fail/i, "فشل تشغيل المولد"], [/grid.*(lost|loss)|no.?grid/i, "انقطاع الشبكة"], [/over.?temp/i, "ارتفاع الحرارة"],
  [/bat.*(low|under)/i, "انخفاض جهد البطارية"], [/bat.*over/i, "ارتفاع جهد البطارية"], [/bat.*(comm|bms)/i, "خلل اتصال البطارية"],
  [/iso|insulation/i, "خلل عزل الألواح"], [/over.?load/i, "حمل زائد"], [/offline|comm/i, "انقطاع الاتصال"], [/fan/i, "عطل المروحة"],
  [/over.?volt/i, "ارتفاع الجهد"], [/under.?volt/i, "انخفاض الجهد"], [/freq/i, "خلل التردد"], [/arc/i, "قوس كهربائي"],
];
export function alarmAr(msg: string): string {
  const hit = AR.find(([re]) => re.test(msg));
  return hit ? `${hit[1]} (${msg})` : msg || "تنبيه";
}

export type FlowReadings = { pvKw: number | null; loadKw: number | null; gridKw: number | null; batteryKw: number | null; genKw: number | null; soc: number | null };
export const flowNumber = (n: number | null | undefined) => n == null || !Number.isFinite(n) ? "—" : Math.abs(n).toLocaleString("en", { maximumFractionDigits: 2 });
export function batteryBand(soc: number | null): "good" | "warning" | "low" | "unknown" {
  if (soc == null || !Number.isFinite(soc)) return "unknown";
  return soc > 50 ? "good" : soc >= 20 ? "warning" : "low";
}
export function isYemenNight(now: Date): boolean {
  const hour = Number(new Intl.DateTimeFormat("en", { timeZone: "Asia/Aden", hour: "2-digit", hourCycle: "h23" }).format(now));
  return hour >= 18 || hour < 6;
}
export function flowDirection(kind: "solar" | "battery" | "grid" | "load" | "gen", value: number | null): -1 | 0 | 1 {
  if (value == null || !Number.isFinite(value) || value === 0) return 0;
  if (kind === "battery") return value < 0 ? -1 : 1;
  if (kind === "grid") return value < 0 ? 1 : -1;
  return value > 0 ? 1 : 0;
}
export function flowDuration(value: number): number { return Math.max(0.65, 2.8 - Math.min(Math.abs(value), 200) / 90); }
/** Percentages describe measured source input, never an inferred allocation to loads or losses. */
export function flowSummary(r: FlowReadings) {
  const known = [r.pvKw, r.loadKw, r.gridKw, r.batteryKw].every(v => v != null && Number.isFinite(v));
  const inputs = [
    { key: "solar", label: "الألواح", kw: Math.max(0, r.pvKw ?? 0) },
    { key: "battery", label: "البطارية", kw: Math.max(0, -(r.batteryKw ?? 0)) },
    { key: "grid", label: "الشبكة", kw: Math.max(0, -(r.gridKw ?? 0)) },
    { key: "gen", label: "المولد", kw: Math.max(0, r.genKw ?? 0) },
  ].filter(s => s.kw > 0 && Number.isFinite(s.kw));
  const total = inputs.reduce((sum, s) => sum + s.kw, 0);
  const sources = known ? inputs.map(s => ({ ...s, percent: s.kw / total * 100 })) : [];
  const charging = known && (r.batteryKw ?? 0) > 0;
  const text = !known ? "بيانات التغذية غير مكتملة" : (r.loadKw ?? 0) === 0 ? "لا يوجد استهلاك الآن" : !sources.length ? "مصدر التغذية غير محدد في القراءات" : `مصادر التغذية الآن: ${sources.map(s => s.label).join(" + ")}${charging ? " · مع شحن البطارية" : ""}`;
  return { known, sources, charging, text };
}
