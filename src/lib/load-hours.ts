/** kw = optional load of this period (kW); set when each period has its own consumption. */
export type HourPeriod = { from: number; to: number; kw?: number };
export type KwhUnit = "month" | "day" | "hour";

/** 24-slot boolean mask of active hours (supports overnight wrap e.g. 22 → 6). */
export function activeHoursMask(periods: HourPeriod[]): boolean[] {
  const mask = Array<boolean>(24).fill(false);
  for (const { from, to } of periods) {
    const a = Math.max(0, Math.min(23, Math.floor(from)));
    const b = Math.max(0, Math.min(24, Math.floor(to)));
    if (a === b) continue;
    if (a < b) {
      for (let h = a; h < b; h++) mask[h] = true;
    } else {
      for (let h = a; h < 24; h++) mask[h] = true;
      for (let h = 0; h < b; h++) mask[h] = true;
    }
  }
  return mask;
}

export function operatingHoursCount(periods: HourPeriod[]): number {
  return activeHoursMask(periods).filter(Boolean).length;
}

/** Night percentage (0..100) from active hours outside [sunrise, sunset). */
export function nightPctFromHours(periods: HourPeriod[], sunrise = 6, sunset = 18): number {
  const mask = activeHoursMask(periods);
  let total = 0;
  let night = 0;
  for (let h = 0; h < 24; h++) {
    if (!mask[h]) continue;
    total++;
    if (h < sunrise || h >= sunset) night++;
  }
  if (total === 0) return 50;
  return (night / total) * 100;
}

/** 24-hour load profile (kW per hour) distributing dailyKwh evenly across active hours. */
export function hourlyProfile(periods: HourPeriod[], dailyKwh: number): number[] | null {
  if (!(dailyKwh > 0)) return null;
  const mask = activeHoursMask(periods);
  const total = mask.filter(Boolean).length;
  if (total === 0) return null;
  if (periods.length > 0 && periods.every((p) => (p.kw ?? 0) > 0)) {
    const loads = Array<number>(24).fill(0);
    periods.forEach((p) => activeHoursMask([p]).forEach((on, h) => { if (on) loads[h] = (loads[h] ?? 0) + (p.kw ?? 0); }));
    const sum = loads.reduce((a, b) => a + b, 0);
    return sum > 0 ? loads.map((v) => (v * dailyKwh) / sum) : null;
  }
  const perHour = dailyKwh / total;
  return mask.map((on) => (on ? perHour : 0));
}

/** Converts entered kWh/kW value into daily kWh according to selected unit. */
export function dailyFromInput(unit: KwhUnit, value: number, hours: number, monthDays: number): number {
  if (!(value > 0)) return 0;
  if (unit === "day") return value;
  if (unit === "hour") return hours > 0 ? value * hours : 0;
  return value / monthDays;
}

export function formatHourAr(h: number): string {
  if (h === 24) return "12 منتصف الليل";
  if (h === 0) return "12 ص";
  if (h < 12) return `${h} ص`;
  if (h === 12) return "12 ظ";
  return `${h - 12} م`;
}
/** Daily kWh from per-period loads: Σ kW × hours of each period. */
export function dailyFromPeriodLoads(periods: HourPeriod[]): number {
  return periods.reduce((a, p) => a + (p.kw ?? 0) * operatingHoursCount([p]), 0);
}

/** Night share (0..100) weighted by each period's energy (kW × hours). */
export function nightPctFromLoads(periods: HourPeriod[], sunrise = 6, sunset = 18): number {
  let total = 0, night = 0;
  for (const p of periods) {
    const kw = p.kw ?? 0;
    activeHoursMask([p]).forEach((on, h) => { if (!on) return; total += kw; if (h < sunrise || h >= sunset) night += kw; });
  }
  return total > 0 ? (night / total) * 100 : nightPctFromHours(periods, sunrise, sunset);
}
