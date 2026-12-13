// Pure alert rules for monitored systems (Yemen time, UTC+3).
export type AlertKind = "fault" | "offline" | "low_output" | "battery_upgrade";
export const ALERT_LABELS: Record<AlertKind, string> = {
  fault: "عطل في الإنفرتر",
  offline: "المنظومة غير متصلة",
  low_output: "الإنتاج أقل من المتوقع — يُقترح تنظيف الألواح",
  battery_upgrade: "البطارية تنفد مبكراً — فرصة لزيادة سعة التخزين",
};
export const OFFLINE_HOURS = 6;
export const LOW_OUTPUT_RATIO = 0.8;
export const LOW_OUTPUT_DAYS = 3;
export const EARLY_EMPTY_HOUR = 22;
export const EARLY_EMPTY_DAYS = 5;

const TZ_OFFSET_H = 3;
export const localHour = (iso: string) => (new Date(iso).getUTCHours() + TZ_OFFSET_H) % 24;
export const isDaylight = (iso: string) => { const h = localHour(iso); return h >= 7 && h < 17; };

export type AlertInput = {
  now: string;
  lastSeen: string | null;
  faults: string[];
  /** Most recent first, completed days only. */
  days: { pvKwh: number; expectedKwh: number | null; emptyAt: string | null }[];
};

export function activeAlerts(i: AlertInput): Map<AlertKind, string> {
  const out = new Map<AlertKind, string>();
  if (i.faults.length) out.set("fault", i.faults.join("، "));
  const offH = i.lastSeen ? (Date.parse(i.now) - Date.parse(i.lastSeen)) / 3.6e6 : Infinity;
  if (isDaylight(i.now) && offH > OFFLINE_HOURS) out.set("offline", i.lastSeen ? `آخر اتصال قبل ${Math.round(offH)} ساعة` : "لم يصل أي اتصال");
  const low = i.days.slice(0, LOW_OUTPUT_DAYS);
  if (low.length === LOW_OUTPUT_DAYS && low.every((d) => d.expectedKwh != null && d.expectedKwh > 0 && d.pvKwh < d.expectedKwh * LOW_OUTPUT_RATIO)) {
    const pct = Math.round(100 * (1 - low.reduce((s, d) => s + d.pvKwh, 0) / low.reduce((s, d) => s + (d.expectedKwh ?? 0), 0)));
    out.set("low_output", `أقل من المتوقع بـ ${pct}٪ لثلاثة أيام`);
  }
  const bat = i.days.slice(0, EARLY_EMPTY_DAYS);
  if (bat.length === EARLY_EMPTY_DAYS && bat.every((d) => { if (!d.emptyAt) return false; const h = localHour(d.emptyAt); return h >= 17 && h < EARLY_EMPTY_HOUR; })) out.set("battery_upgrade", "نفدت البطارية قبل العاشرة مساءً خمسة أيام متتالية");
  return out;
}

/** Battery counts as empty at this charge level. */
export const EMPTY_SOC = 20;

/** Red alerts stop the system and notify the customer; the rest are orange, informational only. */
export const isCriticalAlert = (kind: string) => kind === "fault" || kind === "offline";
