export type SourcePoint = { t: string; pv: number | null; load: number | null; battery: number | null; grid: number | null; gen?: number | null };
const finite = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/** Strict totals: missing stations never silently contribute zero. */
export function measuredTotal(values: (number | null | undefined)[]): number | null {
  return values.length > 0 && values.every(finite) ? values.reduce((sum, n) => sum + n, 0) : null;
}
export function attentionRank(state: "all" | "ok" | "alert" | "offline", fault: boolean): number {
  return state === "alert" ? fault ? 0 : 1 : state === "offline" ? 2 : 3;
}
export function lastContact(ts: string | null, now = Date.now()): string {
  if (!ts || !Number.isFinite(Date.parse(ts))) return "آخر اتصال: —";
  const minutes = Math.max(0, Math.floor((now - Date.parse(ts)) / 60000));
  return minutes < 1 ? "آخر اتصال: الآن" : minutes < 60 ? `آخر اتصال: منذ ${minutes} دقيقة` : minutes < 1440 ? `آخر اتصال: منذ ${Math.floor(minutes / 60)} ساعة` : `آخر اتصال: منذ ${Math.floor(minutes / 1440)} يوم`;
}
/** Exact time alignment, no interpolation across missing yesterday samples. */
export function compareProduction<T extends { t: string; pv: number | null }>(today: T[], yesterday: { t: string; pv: number | null }[]) {
  const previous = new Map(yesterday.map(p => [p.t, p.pv]));
  const current = new Map(today.map(p => [p.t, p]));
  return [...new Set([...current.keys(), ...previous.keys()])].sort().map(t => ({ ...current.get(t), t, pv: current.get(t)?.pv ?? null, yesterday: previous.get(t) ?? null }));
}
/** Arithmetic mean of measured samples, not an estimated kWh integral or load allocation. */
export function sourceAnalysis(points: SourcePoint[]) {
  const empty = { share: null, solar: null, battery: null, external: null, count: 0 };
  if (!points.length || new Set(points.map(p => p.t)).size !== points.length) return empty;
  let solar = 0, battery = 0, external = 0;
  for (const p of points) {
    if (![p.pv, p.battery, p.grid, p.gen].every(finite)) return empty;
    solar += Math.max(0, p.pv ?? 0);
    battery += Math.max(0, -(p.battery ?? 0));
    external += Math.max(0, -(p.grid ?? 0)) + Math.max(0, p.gen ?? 0);
  }
  const total = solar + battery + external;
  return { share: total > 0 ? (solar + battery) / total * 100 : null, solar: solar / points.length, battery: battery / points.length, external: external / points.length, count: points.length };
}