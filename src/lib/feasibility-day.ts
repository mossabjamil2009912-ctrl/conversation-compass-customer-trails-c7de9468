// Average 24-hour solar, battery SOC, and generator dispatch simulation for the feasibility report.

// Clear-sky hourly irradiance weights (hours 0..23, sums to 1.000).
const SOLAR_WEIGHTS = [
  0, 0, 0, 0, 0, 0,
  0.02, 0.055, 0.095, 0.125, 0.145, 0.155,
  0.145, 0.12, 0.08, 0.04, 0.015, 0.005,
  0, 0, 0, 0, 0, 0,
];

export const DAY_SIM = { minSoc: 0.1, maxSoc: 1, chargeEff: 0.95, dischargeEff: 0.95 };

export type DaySimInput = {
  dailyPvKwh: number;
  batKwh: number;
  invKw?: number;
  loads?: number[] | null;
  dailyLoadKwh?: number | null;
  nightPct?: number;
};

export type DaySim = {
  load: number[];
  pv: number[];
  solarDirect: number[];
  batUsed: number[];
  genUsed: number[];
  soc: number[]; // 25 points (00:00 .. 24:00) in percentage 0..100
  dailyLoad: number;
  dailyPv: number;
  dailySolarDirect: number;
  dailyBat: number;
  dailyGen: number;
  dailyClean: number;
  usableBatKwh: number;
  cleanPct: number;
  solarPct: number;
  batPct: number;
  baselineGenHours: number;
  remGenHours: number;
  offGenHours: number;
  offGenPct: number;
  solarHours: number;
  batHours: number;
  peakLoad: number;
  avgLoad: number;
  peakPv: number;
};

function buildLoadProfile(loads: number[] | null | undefined, dailyLoadKwh: number, nightPct: number): number[] {
  if (loads && loads.length === 24 && loads.some((v) => v > 0)) {
    return loads.map((v) => Math.max(0, Number(v) || 0));
  }
  const total = Math.max(0, dailyLoadKwh);
  const nFrac = Math.max(0, Math.min(1, nightPct / 100));
  const dayPerH = (total * (1 - nFrac)) / 12;
  const nightPerH = (total * nFrac) / 12;
  return Array.from({ length: 24 }, (_, h) => (h >= 6 && h < 18 ? dayPerH : nightPerH));
}

export function simulateDay(i: DaySimInput): DaySim {
  const dailyPv = Math.max(0, i.dailyPvKwh);
  const batKwh = Math.max(0, i.batKwh);
  const maxPower = i.invKw && i.invKw > 0 ? i.invKw : Infinity;
  const fallbackLoad = i.dailyLoadKwh && i.dailyLoadKwh > 0 ? i.dailyLoadKwh : dailyPv;
  const load = buildLoadProfile(i.loads, fallbackLoad, i.nightPct ?? 35);
  const pv = SOLAR_WEIGHTS.map((w) => dailyPv * w);

  const { minSoc, maxSoc, chargeEff, dischargeEff } = DAY_SIM;
  let soc = batKwh > 0 ? 0.5 : minSoc;

  const runPass = () => {
    const solarDirect: number[] = [];
    const batUsed: number[] = [];
    const genUsed: number[] = [];
    const socPts: number[] = [Math.round(soc * 1000) / 10];

    for (let h = 0; h < 24; h++) {
      const L = load[h]!;
      const P = pv[h]!;
      const sDir = Math.min(L, P);
      const surplus = Math.max(0, P - L);
      const deficit = Math.max(0, L - P);
      let bUse = 0;

      if (batKwh > 0) {
        if (surplus > 0) {
          const room = Math.max(0, (maxSoc - soc) * batKwh);
          const chargeIn = Math.min(surplus, maxPower, room / chargeEff);
          soc += (chargeIn * chargeEff) / batKwh;
        } else if (deficit > 0) {
          const avail = Math.max(0, (soc - minSoc) * batKwh) * dischargeEff;
          bUse = Math.min(deficit, maxPower, avail);
          soc -= (bUse / dischargeEff) / batKwh;
        }
        soc = Math.max(minSoc, Math.min(maxSoc, soc));
      }
      const gUse = Math.max(0, L - sDir - bUse);
      solarDirect.push(sDir);
      batUsed.push(bUse);
      genUsed.push(gUse);
      socPts.push(Math.round(soc * 1000) / 10);
    }
    return { solarDirect, batUsed, genUsed, socPts };
  };

  // Two passes reach steady-state cyclic SOC (00:00 ≈ 24:00).
  runPass();
  const { solarDirect, batUsed, genUsed, socPts } = runPass();

  const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
  const dailyLoad = sum(load);
  const dailySolarDirect = sum(solarDirect);
  const dailyBat = sum(batUsed);
  const dailyGen = sum(genUsed);
  const dailyClean = dailySolarDirect + dailyBat;
  const cleanPct = dailyLoad > 0 ? Math.min(100, (dailyClean / dailyLoad) * 100) : 100;
  const solarPct = dailyLoad > 0 ? Math.min(100, (dailySolarDirect / dailyLoad) * 100) : 100;
  const batPct = dailyLoad > 0 ? Math.min(100, (dailyBat / dailyLoad) * 100) : 0;

  const eps = 0.01;
  const baselineGenHours = load.filter((v) => v > eps).length;
  const remGenHours = genUsed.filter((v) => v > eps).length;
  const offGenHours = 24 - remGenHours;
  const offGenPct = (offGenHours / 24) * 100;
  let solarHours = 0;
  let batHours = 0;
  for (let h = 0; h < 24; h++) {
    if (load[h]! <= eps || genUsed[h]! > eps) continue;
    if (solarDirect[h]! >= batUsed[h]!) solarHours++;
    else batHours++;
  }

  return {
    load, pv, solarDirect, batUsed, genUsed, soc: socPts,
    dailyLoad, dailyPv, dailySolarDirect, dailyBat, dailyGen, dailyClean,
    usableBatKwh: Math.round(batKwh * (1 - minSoc)),
    cleanPct, solarPct, batPct,
    baselineGenHours, remGenHours, offGenHours, offGenPct, solarHours, batHours,
    peakLoad: Math.max(...load, 0),
    avgLoad: dailyLoad / 24,
    peakPv: Math.max(...pv, 0),
  };
}