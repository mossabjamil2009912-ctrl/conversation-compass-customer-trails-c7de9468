// Commercial customer path: what the customer already has, and how it shrinks the new system.
export type PrevSystem = { panelW: number; panels: number; invKw: number; invs: number; batKwh: number; bats: number };
export type ExistingSource = { kind: "gen"; pct: number } | { kind: "prev"; sys: PrevSystem };
export const OFF_PCTS = [50, 70, 90, 100] as const;

/** Daily kWh the previous solar system already produces. */
export const prevDaily = (s: PrevSystem, sun: number) => (Math.max(0, s.panelW) * Math.max(0, s.panels) / 1000) * sun;
/** Battery kWh the previous system already stores. */
export const prevBattery = (s: PrevSystem) => Math.max(0, s.batKwh) * Math.max(0, s.bats);

/** New daily need after the customer's existing source. Never below zero. */
export const adjustNeed = (need: number, src: ExistingSource | null, sun: number) => {
  if (!src || !(need > 0)) return need;
  if (src.kind === "gen") return need * Math.min(100, Math.max(0, src.pct)) / 100;
  return Math.max(0, need - prevDaily(src.sys, sun));
};

/** Night share (%) of the adjusted need once the previous batteries are counted. */
export const adjustNightPct = (need: number, pct: number, src: ExistingSource | null) => {
  if (!src || src.kind !== "prev" || !(need > 0)) return pct;
  const night = Math.max(0, need * pct / 100 - prevBattery(src.sys));
  return (night / need) * 100;
};

export const describeSource = (src: ExistingSource | null) =>
  !src ? "" : src.kind === "gen" ? `نسبة الاستغناء عن المولد/الكهرباء: ${src.pct}٪`
    : `تمت مراعاة منظومة سابقة: ${src.sys.panels} لوح × ${src.sys.panelW} واط، ${src.sys.invs} إنفرتر × ${src.sys.invKw} كيلو${src.sys.bats > 0 ? `، ${src.sys.bats} بطارية × ${src.sys.batKwh} ك.و.س` : ""}`;
