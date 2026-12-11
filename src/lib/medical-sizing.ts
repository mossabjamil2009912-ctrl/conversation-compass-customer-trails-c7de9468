// Medical (imaging) system sizing. Device loads are editable defaults in Formulas.medical
// (approximate manufacturer figures for common Siemens / GE / Philips units).
export type MedDeviceKey = "mri15" | "mri3" | "ct16" | "ct64" | "ct128";
export type MedDevice = { peak: number; avg: number; standby: number; hours: number }; // kW, kW, kW, h/day
export type MedGoal = "protect" | "partial" | "full";
export type MedicalFormulas = {
  devices: Record<MedDeviceKey, MedDevice>;
  safety: number;       // inverter margin over the summed peak
  partialShare: number; // share of daily energy covered by solar for "partial"
  outageHours: number;  // default daily outage hours suggested in the flow
};
export const MED_DEVICES: { k: MedDeviceKey; group: "mri" | "ct"; label: string }[] = [
  { k: "mri15", group: "mri", label: "رنين مغناطيسي 1.5 تسلا" },
  { k: "mri3", group: "mri", label: "رنين مغناطيسي 3 تسلا" },
  { k: "ct16", group: "ct", label: "أشعة مقطعية 16 مقطع" },
  { k: "ct64", group: "ct", label: "أشعة مقطعية 64 مقطع" },
  { k: "ct128", group: "ct", label: "أشعة مقطعية 128 مقطع فأكثر" },
];
export const DEFAULT_MEDICAL: MedicalFormulas = {
  devices: {
    mri15: { peak: 80, avg: 35, standby: 15, hours: 12 },
    mri3: { peak: 120, avg: 50, standby: 20, hours: 12 },
    ct16: { peak: 60, avg: 15, standby: 4, hours: 10 },
    ct64: { peak: 100, avg: 25, standby: 6, hours: 10 },
    ct128: { peak: 120, avg: 35, standby: 8, hours: 10 },
  },
  safety: 1.25, partialShare: 0.5, outageHours: 8,
};
const pos = (x: unknown, d: number) => (typeof x === "number" && isFinite(x) && x > 0 ? x : d);
export function mergeMedical(v: unknown): MedicalFormulas {
  const o = (v && typeof v === "object" ? v : {}) as Partial<MedicalFormulas>;
  const D = DEFAULT_MEDICAL;
  const devices = Object.fromEntries(MED_DEVICES.map(({ k }) => {
    const x = (o.devices?.[k] ?? {}) as Partial<MedDevice>, d = D.devices[k];
    return [k, { peak: pos(x.peak, d.peak), avg: pos(x.avg, d.avg), standby: pos(x.standby, d.standby), hours: Math.min(24, pos(x.hours, d.hours)) }];
  })) as Record<MedDeviceKey, MedDevice>;
  return { devices, safety: pos(o.safety, D.safety), partialShare: Math.min(1, pos(o.partialShare, D.partialShare)), outageHours: Math.min(24, pos(o.outageHours, D.outageHours)) };
}
export type MedInput = { counts: Partial<Record<MedDeviceKey, number>>; hours?: Partial<Record<MedDeviceKey, number>>; extraKw: number; outageHours: number; goal: MedGoal };
export type MedResult = { peakKw: number; inverterKw: number; dailyKwh: number; solarKwh: number; backupKwh: number; nightPct: 30 | 50 | 70 };
export function sizeMedical(inp: MedInput, m: MedicalFormulas = DEFAULT_MEDICAL): MedResult {
  let peak = 0, daily = 0, standby = 0, avg = 0;
  for (const { k } of MED_DEVICES) {
    const n = Math.max(0, Math.floor(inp.counts[k] ?? 0)); if (!n) continue;
    const d = m.devices[k], h = Math.min(24, Math.max(0, inp.hours?.[k] ?? d.hours));
    peak += n * d.peak; standby += n * d.standby; avg += n * d.avg;
    daily += n * (d.avg * h + d.standby * (24 - h));
  }
  const extra = Math.max(0, inp.extraKw), out = Math.min(24, Math.max(0, inp.outageHours));
  peak += extra; daily += extra * 12;
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const solar = inp.goal === "full" ? daily : inp.goal === "partial" ? daily * m.partialShare : 0;
  const backup = (inp.goal === "full" ? avg + extra : standby) * out;
  const share = solar > 0 ? (backup / solar) * 100 : 70;
  const nightPct = share >= 60 ? 70 : share >= 40 ? 50 : 30;
  return { peakKw: r1(peak), inverterKw: r1(peak * m.safety), dailyKwh: r1(daily), solarKwh: r1(solar), backupKwh: r1(backup), nightPct };
}
