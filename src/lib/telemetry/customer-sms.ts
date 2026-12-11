import type { AlertKind } from "./alerts";
export const criticalSmsKind = (kind: AlertKind) => kind === "fault" || kind === "offline";
export function weekWindow(now: Date) {
  const end = new Date(now.getTime() + 3 * 3600000).toISOString().slice(0, 10);
  const start = new Date(Date.parse(end) - 7 * 86400000).toISOString().slice(0, 10);
  return { start, end };
}
export type Sample = { ts: string; day_pv_kwh: number | null; pv_kw: number | null };
export function weeklyMeasurements(samples: Sample[], start: string, end: string) {
  const days = new Map<string, number>();
  let peak: number | null = null;
  for (const s of samples) {
    const day = new Date(Date.parse(s.ts) + 3 * 3600000).toISOString().slice(0, 10);
    if (day < start || day >= end) continue;
    if (s.day_pv_kwh != null && Number.isFinite(s.day_pv_kwh) && s.day_pv_kwh >= 0) days.set(day, Math.max(days.get(day) ?? 0, s.day_pv_kwh));
    if (s.pv_kw != null && Number.isFinite(s.pv_kw)) peak = Math.max(peak ?? 0, s.pv_kw);
  }
  return { days: [...days].sort(([a], [b]) => a.localeCompare(b)).map(([day, kwh]) => ({ day, kwh })), totalKwh: days.size ? [...days.values()].reduce((a, b) => a + b, 0) : null, peakKw: peak, measuredDays: days.size };
}
export function stationReportLink(code: string) {
  if (!/^[a-f0-9]{32}$/.test(code)) throw new Error("رمز التقرير غير صالح");
  return `https://conversation-compass-customer-trails.lovable.app/r/${code}`;
}
export function weeklySmsBody(code: string) {
  return `أكتس: تقرير منظومتك الأسبوعي\n${stationReportLink(code)}`;
}
