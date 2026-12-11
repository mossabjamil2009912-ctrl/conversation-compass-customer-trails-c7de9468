// Simulation numbers for a customer's system, scaled from the reference PVsyst run
// (Dhamran Sawan Center, Sanaa, 396 × 720 W, Meteonorm 9.0). Pure functions — no I/O.
import { stringLayout } from "@/lib/sld-calc";

export const SITE = { name: "Sanaa", country: "Yemen", lat: 15.3539, lon: 44.2059, alt: 2258, tz: "UTC+3", albedo: 0.2, tilt: 7.5 };
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// Reference monthly weather + array results (per month) from the reference report.
export const REF = {
  kwp: 285.12,
  produced: 576816,
  globHor: [181.6, 180.3, 210.5, 200.7, 224.6, 206.7, 186.0, 190.1, 203.1, 213.8, 178.8, 175.4],
  diffHor: [38.7, 40.9, 51.53, 63.11, 63.69, 75.21, 84.51, 72.46, 60.0, 43.61, 41.04, 40.87],
  tAmb: [15.03, 17.13, 18.53, 19.93, 22.03, 23.63, 23.23, 22.43, 21.73, 18.03, 15.93, 14.43],
  globInc: [179.5, 178.6, 209.2, 199.9, 224.5, 206.9, 186.0, 189.6, 202.1, 212.1, 176.8, 173.3],
  globEff: [173.3, 172.5, 202.2, 193.1, 217.0, 200.0, 179.7, 183.2, 195.3, 204.9, 170.8, 167.4],
  eArray: [47207, 46389, 54066, 51459, 57483, 52801, 47750, 48626, 51737, 54930, 46439, 45830],
};
export const PANEL_W = 720;
export const PR = 0.8651;
export const SENSITIVE_W = 2.38;
export const LOSSES: [string, string][] = [
  ["Global incident in coll. plane", "-0.56%"], ["Near Shadings: irradiance loss", "-0.14%"], ["Soiling loss factor", "-3.00%"],
  ["IAM factor on global", "-0.26%"], ["PV loss due to irradiance level", "-0.12%"], ["PV loss due to temperature", "-4.68%"],
  ["Module quality loss", "+0.75%"], ["LID - Light induced degradation", "-2.00%"], ["Mismatch loss, modules and strings", "-2.00%"],
  ["Ohmic wiring loss", "-0.05%"], ["Inverter Loss during operation (efficiency)", "-2.24%"], ["System unavailability", "-1.88%"],
  ["Battery global loss", "-0.29%"],
];

export type Direction = "s" | "n" | "e" | "w" | "ns" | "ew";
export const DIR_LABEL: Record<Direction, string> = { s: "جنوب", n: "شمال", e: "شرق", w: "غرب", ns: "جنوب وشمال", ew: "شرق وغرب" };
/** PVGIS aspect angles (0 south, 90 west, -90 east, 180 north) for a direction choice. */
export function aspectsOf(d: Direction): number[] {
  return ({ s: [0], n: [180], e: [-90], w: [90], ns: [0, 180], ew: [-90, 90] } as const)[d].slice();
}
export const CITIES: Record<string, { name: string; lat: number; lon: number }> = {
  sanaa: { name: "Sanaa", lat: 15.3539, lon: 44.2059 },
  aden: { name: "Aden", lat: 12.7855, lon: 45.0187 },
  amanat: { name: "Amanat Al Asimah", lat: 15.3694, lon: 44.191 },
  taiz: { name: "Taiz", lat: 13.5789, lon: 44.0209 },
  hodeidah: { name: "Al Hudaydah", lat: 14.7978, lon: 42.9545 },
  ibb: { name: "Ibb", lat: 13.9667, lon: 44.1833 },
  dhamar: { name: "Dhamar", lat: 14.5427, lon: 44.4051 },
  mukalla: { name: "Hadramawt - Mukalla", lat: 14.5425, lon: 49.1242 },
  seiyun: { name: "Hadramawt - Seiyun", lat: 15.943, lon: 48.7873 },
  marib: { name: "Marib", lat: 15.4627, lon: 45.3253 },
  bayda: { name: "Al Bayda", lat: 13.9852, lon: 45.5727 },
  hajjah: { name: "Hajjah", lat: 15.6943, lon: 43.6058 },
  saada: { name: "Saada", lat: 16.9402, lon: 43.7639 },
  amran: { name: "Amran", lat: 15.6594, lon: 43.9439 },
  mahwit: { name: "Al Mahwit", lat: 15.4699, lon: 43.5448 },
  raymah: { name: "Raymah", lat: 14.6278, lon: 43.7142 },
  dhale: { name: "Ad Dali", lat: 13.6957, lon: 44.7314 },
  lahj: { name: "Lahij", lat: 13.0582, lon: 44.8838 },
  abyan: { name: "Abyan - Zinjibar", lat: 13.1286, lon: 45.3807 },
  shabwah: { name: "Shabwah - Ataq", lat: 14.5377, lon: 46.8319 },
  jawf: { name: "Al Jawf", lat: 16.1667, lon: 44.7833 },
  mahrah: { name: "Al Mahrah - Al Ghaydah", lat: 16.2079, lon: 52.176 },
  socotra: { name: "Socotra - Hadibu", lat: 12.6519, lon: 54.0237 },
};
/** Arabic labels for the governorate picker (keys of CITIES). */
export const CITY_AR: Record<string, string> = {
  sanaa: "صنعاء", amanat: "أمانة العاصمة", aden: "عدن", taiz: "تعز", hodeidah: "الحديدة", ibb: "إب", dhamar: "ذمار",
  mukalla: "حضرموت – المكلا", seiyun: "حضرموت – سيئون", marib: "مأرب", bayda: "البيضاء", hajjah: "حجة", saada: "صعدة",
  amran: "عمران", mahwit: "المحويت", raymah: "ريمة", dhale: "الضالع", lahj: "لحج", abyan: "أبين", shabwah: "شبوة",
  jawf: "الجوف", mahrah: "المهرة", socotra: "سقطرى",
};
/** Tilt typed by the customer: whole/decimal degrees 0–60 (Arabic digits allowed), else null. */
export function parseTilt(v: string | number | null | undefined): number | null {
  if (v == null) return null;
  const n = Number(digits(String(v)).replace(/[°\s]/g, "").replace("،", "."));
  return Number.isFinite(n) && n >= 0 && n <= 60 ? n : null;
}
export type SiteData = { name: string; lat: number; lon: number; alt: number; tilt: number; dir: Direction; globHor: number[]; diffHor: number[]; tAmb: number[]; globInc: number[]; source: string };
export const SANAA_SITE: SiteData = { name: "Sanaa", lat: SITE.lat, lon: SITE.lon, alt: SITE.alt, tilt: SITE.tilt, dir: "ns", globHor: REF.globHor, diffHor: REF.diffHor, tAmb: REF.tAmb, globInc: REF.globInc, source: "Meteonorm 9.0" };

export type SystemSpec = {
  kw: number; invCount: number; three: boolean; panels: number; batKwh: number; panelW?: number;
  loads?: number[] | null; dailyKwh?: number | null; pitch?: number | null;
  batVoltage?: number | null; batVoltageRange?: string | null; batAh?: number | null; batModuleAh?: number | null; batRacks?: number | null;
};
/** Exact kWp text, no rounding (float noise only). */
export const kwpText = (n: number) => String(Number(n.toFixed(6)));

const digits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));

/** Reads inverter size/count, phase, panel count and battery kWh from a request's system text. */
export function parseSystem(label: string | null | undefined): SystemSpec | null {
  if (!label) return null;
  const t = digits(label);
  const num = (re: RegExp) => { const m = t.match(re); return m?.[1] ? parseFloat(m[1]) : 0; };
  const kw = num(/(\d+(?:\.\d+)?)\s*كيلو(?!\s*\))/);
  // Count is the number written right before "ألواح" (e.g. "8 ألواح 720W"), else "ألواح: 150"; never the wattage.
  const panels = num(/(\d+)\s*(?:لوح|ألواح)/) || num(/ألواح:\s*(\d+)(?!\s*W)/i);
  if (!kw || !panels) return null;
  return {
    kw,
    invCount: num(/[×x]\s*(\d+)/) || 1,
    three: /3\s*فاز|ثلاث/.test(t),
    panels,
    batKwh: num(/بطاري(?:ة|ات):?\s*(\d+(?:\.\d+)?)/),
    // Panel wattage as written (e.g. "595W"), else the default module.
    panelW: num(/(\d{3,4})\s*W\b/i) || PANEL_W,
  };
}

/** Tilt ("ميلان 15" / "زاوية 15°") and direction ("جنوب وشمال", "شرق") written in a request's text. */
export function parseOrientation(label: string | null | undefined): { tilt: number | null; dir: Direction | null } {
  const t = digits(label ?? "");
  const m = t.match(/(?:ميل(?:ان)?|زاوية)[^\d]{0,12}(\d+(?:[.،]\d+)?)/) || t.match(/(\d+(?:\.\d+)?)\s*°/);
  const tilt = m?.[1] ? parseTilt(m[1]) : null;
  const has = (w: string) => t.includes(w);
  const dir: Direction | null = has("جنوب") && has("شمال") ? "ns" : has("شرق") && has("غرب") ? "ew"
    : has("جنوب") ? "s" : has("شمال") ? "n" : has("شرق") ? "e" : has("غرب") ? "w" : null;
  return { tilt, dir };
}

const r = (n: number, d = 0) => Math.round(n * 10 ** d) / 10 ** d;

export function simulate(s: SystemSpec, site: SiteData = SANAA_SITE) {
  const kwp = (s.panels * (s.panelW || PANEL_W)) / 1000;
  const toUser = REF.produced / REF.eArray.reduce((a, b) => a + b, 0);
  // Row spacing (pitch) determines GCR and near-shading irradiance loss (calibrated to -0.14% at tilt 7.5°, pitch 5.0 m).
  const pitch = s.pitch != null && s.pitch > SENSITIVE_W ? r(s.pitch, 2) : 5;
  const gcr = r((SENSITIVE_W / pitch) * 100, 1);
  const tiltRad = (site.tilt * Math.PI) / 180;
  const shadeRatio = site.tilt > 0 ? (SENSITIVE_W * Math.sin(tiltRad)) / Math.max(0.2, pitch - SENSITIVE_W * Math.cos(tiltRad)) : 0;
  const refRatio = (SENSITIVE_W * Math.sin((SITE.tilt * Math.PI) / 180)) / (5 - SENSITIVE_W * Math.cos((SITE.tilt * Math.PI) / 180));
  const shadingLoss = shadeRatio > 0 ? Math.min(18, r(0.14 * (shadeRatio / refRatio) ** 1.4, 2)) : 0;
  const effPr = PR * ((1 - shadingLoss / 100) / (1 - 0.0014));
  // Output to the user = kWp × plane irradiation × effPr (at reference pitch 5 m, tilt 7.5°: 285.12 × 2338.5 × 0.8651 = 576,816 kWh).
  const eGrid = site.globInc.map((g) => r(kwp * g * effPr));
  const eArray = eGrid.map((e) => r(e / toUser));
  const globEff = site.globInc.map((g, i) => r(g * (REF.globEff[i]! / REF.globInc[i]!), 1));
  const produced = eGrid.reduce((a, b) => a + b, 0);
  // Customer's own 24 hourly loads (kW) give the real daily need; otherwise estimate from the system size.
  const hourly = s.loads && s.loads.length === 24 && s.loads.some((v) => v > 0) ? s.loads.map((v) => Math.max(0, +v || 0)) : null;
  const loadDay = hourly ? hourly.reduce((a, b) => a + b, 0) : 0;
  const explicitDaily = !hourly && s.dailyKwh != null && s.dailyKwh > 0 ? s.dailyKwh : null;
  const dailyNeed = hourly ? loadDay : (explicitDaily ?? Math.min(produced / 365, Math.max(s.batKwh * 0.9 + kwp * 1.5, kwp * 2)));
  const eUser = DAYS.map((d) => r(dailyNeed * d));
  const used = eUser.reduce((a, b) => a + b, 0);
  const prMonth = site.globInc.map(() => r(effPr, 3));
  const acKw = s.kw * s.invCount;
  const batV = s.batVoltage && s.batVoltage > 0 ? r(s.batVoltage, 1) : (s.batKwh >= 30 ? 640 : 51.2);
  const batAh = s.batAh && s.batAh > 0 ? r(s.batAh) : (s.batKwh ? r((s.batKwh * 1000) / batV) : 0);
  const { strings, perString: series } = stringLayout(s.panels, s.three);
  const sheds = Math.max(2, strings);
  return {
    site, globEff, kwp, acKw, produced, used,
    specific: r(produced / kwp),
    pr: r(effPr * 100, 2),
    sf: (hourly || explicitDaily) && used > 0 ? r(Math.min(100, (produced / used) * 100), 2) : 100,
    hourly, loadDay: r(loadDay, 2), loadPeak: hourly ? Math.max(...hourly) : 0,
    pnomRatio: r(kwp / acKw, 2),
    eArray, eGrid, eUser, prMonth,
    needsMwh: eUser.map((e) => r(e / 1000, 2)),
    battery: {
      v: batV, vRange: s.batVoltageRange ?? null, ah: batAh,
      moduleAh: s.batModuleAh ? r(s.batModuleAh) : null, racks: s.batRacks ?? null, kwh: s.batKwh,
    },
    pitch, gcr, shadingLoss,
    series, strings,
    shedsSouth: Math.ceil(sheds / 2), shedsNorth: Math.floor(sheds / 2),
    area: r(s.panels * 3.11),
  };
}
export type Sim = ReturnType<typeof simulate>;
