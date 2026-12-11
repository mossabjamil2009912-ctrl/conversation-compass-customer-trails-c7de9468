import { allocateStrings, type PvLimits, type StringPlan } from "./string-layout";
import { DEFAULT_PV_LIMITS } from "./pv-limits";
import { DEFAULT_MEDICAL, mergeMedical, type MedicalFormulas } from "./medical-sizing";
// Editable sizing factors ("المعادلات" screen). Saved in app_settings key `formulas` (text_value JSON),
// sent to the bot as FORMULAS in bot-catalog, and applied live in QuoteBuilder — one set of values for app and bot.
export type Formulas = {
  days: number;          // days per month for daily need
  sun: number;           // peak sun hours per day
  dod: number;           // usable battery share
  night: { 30: number; 50: number; 70: number }; // night % used for each day/night choice
  resRanges: number[][]; // residential preset ranges (kWh/day), same order as residential presets
  dcMaxLines: number;    // largest DC box (lines)
  dcStep: number;        // DC box line step
  acSingleV: number;     // single-phase voltage
  acThreeDiv: number;    // √3 × 380
  acSafety: number;      // breaker safety factor
  gridPanel: boolean;    // HV with 2+ inverters: add an AC Protection Grid panel on the grid side
  cableM: number;        // cable metres per system
  dcCablePerString: number; // DC cable metres per string (cable qty = strings × this)
  acTable1P: [number, number][]; // AC cable single phase: [up to kW, mm²]
  acTable3P: [number, number][]; // AC cable three phase: [up to kW, mm²]
  acCablePerInv: number; // AC cable metres per inverter (inverter → panel)
  mc4PerString: number;  // MC4 sets per string
  panelVoc: number;      // panel open-circuit voltage (V)
  coldFactor: number;    // Voc rise in cold
  vmaxSingle: number;    // single-phase inverter max DC voltage
  vmaxThree: number;     // three-phase LV inverter max DC voltage
  vmaxHV: number;        // high-voltage inverter max DC voltage
  panelVmp: number; panelImp: number; panelIsc: number;
  vmpHotFactor: number; vmpColdFactor: number; // adjustable design temperature margins, not site measurements
  pvLimits: Record<string, PvLimits>; // real voltage/current/MPPT inputs by inverter model
  hvMinBat: number;      // HV batteries come in steps of this many (min series)
  hvBatPerBcu: number;   // HV batteries per BCU controller
  ebcOver: number;       // a BCU group needs an EBC when it holds more than this many batteries
  panelW: number;        // panel watts used for panel count
  pvMax: Record<string, number>; // max panel input (kWp) per inverter key, from each datasheet (every inverter must have one)
  pvSafety: number;      // share of pvMax actually used (safety margin), e.g. 0.9
  lvMaxKw: number;       // above this AC power → High Voltage family
  maxInverters: number;  // most inverters in parallel
  batKwh: number;        // battery size (kWh) for battery count
  mode: "eq" | "ranges"; // 8–125 kW: sized by equations or by ready-made ranges (app + bot)
  batTol: number;        // removed: always 0 (no shortfall tolerance)
  cabKwh: number;        // Hithium 112C cabinet kWh
  m1Kwh: number;         // Pylontech M1 battery kWh
  m5Kwh: number;         // Pylontech M5 battery kWh
  cabTol: number;        // a cabinet option shows only when capacity is within ± this of n × cabinet kWh
  m1MaxKwh: number;      // derived: m1MaxBat × m1Kwh (largest M1 bank before Pylontech switches to M5)
  m1MinBat: number;      // fewest Pylontech M1 batteries
  m1RackSmall: number;   // M1 batteries per rack up to this → small rack (13), else big rack (23)
  m1MaxBat: number;      // most M1 batteries in one (big) rack
  m5MinBat: number;      // fewest Pylontech M5 batteries
  m5RackSmall: number;   // M5 batteries per rack up to this → 11-rack
  m5RackMedium: number;  // up to this → 16-rack, else 20-rack
  m5MaxBat: number;      // most M5 batteries in one (big) rack
  m1dKwh: number; m1dMinBat: number; m1dMaxBat: number;    // Pylontech M1D: kWh, fewest in series, most per rack (1 CTRL_M1D per rack)
  reefKwh: number; reefMinBat: number; reefMaxBat: number; // Pylontech ReefMagic: kWh, fewest, most per tower (1 CTRL_REEFMAGIC per tower)
  presetItems: Record<string, [string, number][]>; // edited ready-made system items (catalog key, qty) by preset title; missing = original
  medical: MedicalFormulas; // medical imaging system: device loads and rules (editable)
  comRanges: Record<string, number>; // ranges mode: commercial system range (kWh/day) by comKey; missing = panels × W × sun
};
// Commercial system id shared with the bot (INV_TABLE rows): inverter kW - phase (1|3, HV = 3) - panels.
export const comKey = (kw: number, three: boolean, panels: number) => `${kw}-${three ? 3 : 1}-${panels}`;
export const DEFAULT_FORMULAS: Formulas = {
  days: 26, sun: 5, dod: 0.9, night: { 30: 30, 50: 50, 70: 70 },
  resRanges: [[1.2], [2.5], [2.5], [4], [4], [5, 7.5], [13], [21], [31.7], [35.6], [55.4], [63.4], [71.3], [83.2], [106.9]],
  dcMaxLines: 10, dcStep: 2, acSingleV: 220, acThreeDiv: 658, acSafety: 1.25, gridPanel: true, cableM: 1, dcCablePerString: 80, acCablePerInv: 4, acTable1P: [[8, 10], [16, 25]], acTable3P: [[20, 10], [30, 16], [50, 35], [80, 70], [125, 120]], mc4PerString: 1,
  panelVoc: 48.5, coldFactor: 1.1, vmaxSingle: 500, vmaxThree: 800,
  vmaxHV: 1000, panelVmp: 40.45, panelImp: 17.81, panelIsc: 18.83, vmpHotFactor: 0.85, vmpColdFactor: 1.1, pvLimits: DEFAULT_PV_LIMITS, hvMinBat: 4, hvBatPerBcu: 15, ebcOver: 7,
  panelW: 720, pvSafety: 0.9, pvMax: { INV_DEYE_8K_1P: 12.8, INV_DEYE_12K_1P: 19.2, INV_DEYE_12K_3P: 15.6, INV_DEYE_16K_1P: 25.6, INV_DEYE_16K_3P: 25.6, INV_DEYE_20K_3P: 32, INV_DEYE_30K_3P_HV: 48, INV_DEYE_50K_3P_HV: 80, INV_DEYE_80K_3P_HV: 128, INV_DEYE_125K_3P_HV: 200, INV_SOLIS_30K_3P_HV: 60, INV_SOLIS_50K_3P_HV: 96, INV_SOLIS_80K_3P_HV: 160, INV_SOLIS_125K_3P_HV: 250 }, lvMaxKw: 25, maxInverters: 5, batKwh: 16, batTol: 0, cabKwh: 112.5, m1Kwh: 4.74, m5Kwh: 15.68, m1MaxKwh: 109.02, m1MinBat: 6, m1RackSmall: 13, m1MaxBat: 23, m5MinBat: 7, m5RackSmall: 11, m5RackMedium: 16, m5MaxBat: 20, m1dKwh: 18.0864, m1dMinBat: 6, m1dMaxBat: 15, reefKwh: 7.5, reefMinBat: 2, reefMaxBat: 10, cabTol: 5, mode: "eq", comRanges: {}, presetItems: {}, medical: DEFAULT_MEDICAL,
};
export const F: Formulas = structuredClone(DEFAULT_FORMULAS);
export const mergeFormulas = (v: unknown): Formulas => {
  const o = (v && typeof v === "object" ? v : {}) as Partial<Formulas>;
  const tbl = (x: unknown, d: [number, number][]): [number, number][] => Array.isArray(x) && x.length > 0 && x.every((r) => Array.isArray(r) && r.length === 2 && r.every((v) => typeof v === "number" && v > 0)) ? ([...x] as [number, number][]).sort((a, b) => a[0] - b[0]) : d;
  const num = (x: unknown, d: number) => (typeof x === "number" && isFinite(x) && x > 0 ? x : d);
  const D = DEFAULT_FORMULAS;
  return {
    days: num(o.days, D.days), sun: num(o.sun, D.sun), dod: num(o.dod, D.dod),
    night: { 30: num(o.night?.[30], 30), 50: num(o.night?.[50], 50), 70: num(o.night?.[70], 70) },
    resRanges: Array.isArray(o.resRanges) && o.resRanges.length === D.resRanges.length ? o.resRanges.map((r, i) => (Array.isArray(r) && r.every((x) => typeof x === "number") ? r : D.resRanges[i]!)) : D.resRanges,
    dcMaxLines: num(o.dcMaxLines, D.dcMaxLines), dcStep: num(o.dcStep, D.dcStep), acSingleV: num(o.acSingleV, D.acSingleV),
    acThreeDiv: num(o.acThreeDiv, D.acThreeDiv), acSafety: num(o.acSafety, D.acSafety), gridPanel: typeof o.gridPanel === "boolean" ? o.gridPanel : D.gridPanel, cableM: num(o.cableM, D.cableM), dcCablePerString: num(o.dcCablePerString, D.dcCablePerString), acCablePerInv: num(o.acCablePerInv, D.acCablePerInv), acTable1P: tbl(o.acTable1P, D.acTable1P), acTable3P: tbl(o.acTable3P, D.acTable3P), mc4PerString: num(o.mc4PerString, D.mc4PerString), 
    panelVoc: num(o.panelVoc, D.panelVoc), coldFactor: num(o.coldFactor, D.coldFactor), vmaxSingle: num(o.vmaxSingle, D.vmaxSingle), vmaxThree: num(o.vmaxThree, D.vmaxThree),
    vmaxHV: num(o.vmaxHV, D.vmaxHV), panelVmp: num(o.panelVmp, D.panelVmp), panelImp: num(o.panelImp, D.panelImp), panelIsc: num(o.panelIsc, D.panelIsc), vmpHotFactor: num(o.vmpHotFactor, D.vmpHotFactor), vmpColdFactor: num(o.vmpColdFactor, D.vmpColdFactor), pvLimits: { ...D.pvLimits, ...Object.fromEntries(Object.entries(o.pvLimits ?? {}).filter(([, v]) => v && v.vdc > 0 && v.min > 0 && v.max >= v.min && [v.amps, v.isc, v.inputs].every((a) => Array.isArray(a) && a.length === v.amps.length && a.every((n) => Number.isFinite(n) && n >= 0)))) }, hvMinBat: num(o.hvMinBat, D.hvMinBat), hvBatPerBcu: num(o.hvBatPerBcu, D.hvBatPerBcu), ebcOver: num(o.ebcOver, D.ebcOver),
    panelW: num(o.panelW, D.panelW), pvSafety: num(o.pvSafety, D.pvSafety), pvMax: { ...D.pvMax, ...Object.fromEntries(Object.entries(o.pvMax && typeof o.pvMax === "object" ? o.pvMax : {}).filter(([, x]) => typeof x === "number" && isFinite(x) && x > 0)) }, lvMaxKw: num(o.lvMaxKw, D.lvMaxKw), maxInverters: num(o.maxInverters, D.maxInverters), batKwh: num(o.batKwh, D.batKwh), batTol: 0,
    cabKwh: num(o.cabKwh, D.cabKwh), m1Kwh: num(o.m1Kwh, D.m1Kwh), m5Kwh: num(o.m5Kwh, D.m5Kwh), m1MaxKwh: num(o.m1MaxBat, D.m1MaxBat) * num(o.m1Kwh, D.m1Kwh), cabTol: num(o.cabTol, D.cabTol),
    m1MinBat: num(o.m1MinBat, D.m1MinBat), m1RackSmall: num(o.m1RackSmall, D.m1RackSmall), m1MaxBat: num(o.m1MaxBat, D.m1MaxBat),
    m5MinBat: num(o.m5MinBat, D.m5MinBat), m5RackSmall: num(o.m5RackSmall, D.m5RackSmall), m5RackMedium: num(o.m5RackMedium, D.m5RackMedium), m5MaxBat: num(o.m5MaxBat, D.m5MaxBat),
    m1dKwh: num(o.m1dKwh, D.m1dKwh), m1dMinBat: num(o.m1dMinBat, D.m1dMinBat), m1dMaxBat: num(o.m1dMaxBat, D.m1dMaxBat),
    reefKwh: num(o.reefKwh, D.reefKwh), reefMinBat: num(o.reefMinBat, D.reefMinBat), reefMaxBat: num(o.reefMaxBat, D.reefMaxBat),
    mode: o.mode === "ranges" ? "ranges" : "eq",
    presetItems: Object.fromEntries(Object.entries(o.presetItems && typeof o.presetItems === "object" ? o.presetItems : {}).filter(([, l]) => Array.isArray(l) && l.length > 0 && l.every((x) => Array.isArray(x) && typeof x[0] === "string" && typeof x[1] === "number" && x[1] > 0))) as Record<string, [string, number][]>,
    medical: mergeMedical(o.medical),
    comRanges: Object.fromEntries(Object.entries(o.comRanges && typeof o.comRanges === "object" ? o.comRanges : {}).filter(([, x]) => typeof x === "number" && isFinite(x) && x > 0)),
  };
};
// Minimum string count; no exact-divisor or fixed series-count rule.
export type Phase = boolean | "hv";
export const maxPerString = (three: Phase, f: Formulas = F) => Math.floor((three === "hv" ? f.vmaxHV : three ? f.vmaxThree : f.vmaxSingle) / (f.panelVoc * f.coldFactor));
export const stringLayout = (panels: number, three: Phase, inverters = 1, f: Formulas = F) => allocateStrings({ panels, maxPer: maxPerString(three, f), inverters });
export const stringCount = (panels: number, three: Phase, inverters = 1, f: Formulas = F) => stringLayout(panels, three, inverters, f).strings;
export function electricalLayout(panels: number, three: Phase, inverters = 1, f: Formulas = F, key = "", panelW = f.panelW, equalLengths = false): StringPlan {
  const limits = f.pvLimits[key];
  if (!limits) return allocateStrings({ panels, maxPer: maxPerString(three, f), inverters, equalLengths });
  const small = panelW === 595;
  const voc = small ? 51.81 : f.panelVoc, vmp = small ? 43.02 : f.panelVmp;
  const imp = small ? 13.83 : f.panelImp, isc = small ? 14.56 : f.panelIsc;
  const maxPer = Math.min(maxPerString(three, { ...f, panelVoc: voc }), Math.floor(limits.vdc / (voc * f.coldFactor)), Math.floor(limits.max / (vmp * f.vmpColdFactor)));
  const minPer = Math.ceil(limits.min / (vmp * f.vmpHotFactor));
  const capacities = limits.inputs.map((count, i) => Math.min(count, Math.floor((limits.amps[i] ?? 0) / imp), (limits.isc[i] ?? 0) > 0 ? Math.floor((limits.isc[i] ?? 0) / isc) : count));
  const real = f.pvMax[key] ?? (key === "INV_LIPOWER_1_6K" ? 2 : key === "INV_LIPOWER_6_2K" ? 8.5 : 0);
  const input = { panels, maxPer, minPer, inverters, capacities, ...(real > 0 ? { maxPanelsPerInverter: Math.floor(real * 1000 / panelW + 1e-9) } : {}) };
  // Prefer the same equal HV layout in reports/accessories, but never invent panels in an edited quote.
  if (three === "hv" || equalLengths) {
    const equal = allocateStrings({ ...input, equalLengths: true });
    if (equal.valid || equalLengths) return equal;
  }
  return allocateStrings(input);
}
export function quoteStringLayout(lines: { key: string; name: string; qty: number }[], items: EqItem[], f: Formulas = F): StringPlan {
  const category = (key: string) => items.find((i) => i.key === key)?.category;
  const inv = lines.filter((l) => category(l.key) === "inverters"), pv = lines.filter((l) => category(l.key) === "panels");
  const panels = pv.reduce((n, l) => n + l.qty, 0), units = inv.reduce((n, l) => n + l.qty, 0);
  const text = inv.map((l) => `${l.key} ${l.name}`).join(" ");
  const phase: Phase = /_HV|جهد عالي|\bHV\b/i.test(text) ? "hv" : /_3P|ثري|3\s*فاز|three|LP3/i.test(text);
  const panelW = /595/.test(pv[0]?.key ?? "") || /595/.test(pv[0]?.name ?? "") ? 595 : f.panelW;
  if (new Set(inv.map((l) => l.key)).size > 1) return { per: 0, strings: 0, lengths: [], connections: [], valid: false, reason: "توزيع الإنفرترات المختلفة يحتاج مراجعة مستقلة لكل موديل" };
  return electricalLayout(panels, phase, units, f, inv[0]?.key ?? "", panelW);
}
// HV battery accessories: at least hvMinBat batteries; BCU = ⌈n ÷ perBcu⌉ (full groups first, remainder last);
// EBC = number of groups holding more than ebcOver batteries; DC protection = BCU.
export type VoltageRange = { min: number; max: number };
export const HV_BAT_VOLTAGE: Record<string, VoltageRange> = {
  INV_DEYE_30K_3P_HV: { min: 160, max: 800 },
  INV_DEYE_50K_3P_HV: { min: 160, max: 800 },
  INV_DEYE_80K_3P_HV: { min: 160, max: 1000 },
  INV_DEYE_125K_3P_HV: { min: 160, max: 1000 },
  INV_SOLIS_30K_3P_HV: { min: 150, max: 800 },
  INV_SOLIS_50K_3P_HV: { min: 150, max: 800 },
  INV_SOLIS_80K_3P_HV: { min: 300, max: 950 },
  INV_SOLIS_125K_3P_HV: { min: 300, max: 950 },
};
export const HV_BAT_MODULE_V: Record<string, { nom: number; max: number }> = {
  BAT_HITHIUM_16K_HV: { nom: 51.2, max: 58.4 },
  BAT_PYLON_M1_4_74K: { nom: 32, max: 36 },
  BAT_PYLON_M5_15_68K: { nom: 64, max: 71 },
  BAT_PYLON_M1D_18K: { nom: 57.6, max: 65.7 },
  BAT_PYLON_REEFMAGIC_7_5K: { nom: 73.6, max: 82.8 },
};
export function inverterBatVoltageRange(invKey?: string, specs?: string[]): VoltageRange | null {
  const line = (specs ?? []).find((s) => /مدى جهد البطارية|فولتية البطاريات|battery.*voltage/i.test(s));
  if (line) {
    const m = line.match(/(\d+(?:\.\d+)?)\s*[-–—~]\s*(\d+(?:\.\d+)?)/);
    if (m) {
      const a = Number(m[1]), b = Number(m[2]);
      const min = Math.min(a, b), max = Math.max(a, b);
      if (min >= 100 && max > min) return { min, max };
    }
  }
  return invKey && HV_BAT_VOLTAGE[invKey] ? HV_BAT_VOLTAGE[invKey]! : null;
}
export function hvRackSeries(invRange: VoltageRange | null | undefined, moduleV: number, moduleMaxV = moduleV, hwMin = 1, hwMax = Infinity) {
  if (!invRange || !(moduleV > 0)) return { min: hwMin, max: hwMax };
  const vMin = Math.ceil(invRange.min / moduleV - 1e-9);
  const vMax = Math.floor(invRange.max / (moduleMaxV > 0 ? moduleMaxV : moduleV) + 1e-9);
  const min = Math.max(hwMin, vMin);
  const max = Math.max(min, Math.min(hwMax, vMax));
  return { min, max };
}
export function hvRackPlan(bat: number, minSeries: number, maxSeries: number) {
  let n = Math.max(minSeries, Math.ceil(bat));
  const racks = Math.max(1, Math.ceil(n / maxSeries));
  if (Math.floor(n / racks) < minSeries) n = racks * minSeries;
  return { bat: n, racks, perMin: Math.floor(n / racks), perMax: Math.ceil(n / racks) };
}
export const hvAccessories = (bat: number, f: Formulas = F, invRange?: VoltageRange | null) => {
  if (invRange) {
    const mod = HV_BAT_MODULE_V["BAT_HITHIUM_16K_HV"]!;
    const { min, max } = hvRackSeries(invRange, mod.nom, mod.max, f.hvMinBat, f.hvBatPerBcu);
    const plan = hvRackPlan(bat, min, max);
    const big = plan.bat % plan.racks;
    const ebc = big * (plan.perMax > f.ebcOver ? 1 : 0) + (plan.racks - big) * (plan.perMin > f.ebcOver ? 1 : 0);
    return { bat: plan.bat, bcu: plan.racks, ebc, bdc: plan.racks };
  }
  const n = Math.max(f.hvMinBat, Math.ceil(bat));
  const bcu = Math.ceil(n / f.hvBatPerBcu);
  const last = n - (bcu - 1) * f.hvBatPerBcu;
  const ebc = (bcu - 1) * (f.hvBatPerBcu > f.ebcOver ? 1 : 0) + (last > f.ebcOver ? 1 : 0);
  return { bat: n, bcu, ebc, bdc: bcu };
};
export const applyFormulas = (v: unknown) => Object.assign(F, mergeFormulas(v));
// DC box: qty = ⌈N / max⌉, lines = ⌈(N/qty)/step⌉ × step.
export const dcBoxes = (strings: number, f: Formulas = F) => {
  const qty = Math.max(1, Math.ceil(strings / f.dcMaxLines));
  return { qty, lines: Math.ceil(strings / qty / f.dcStep) * f.dcStep };
};
// AC breaker amps = W / V × safety (single) or W / (√3×380) × safety (three).
export const acBreakerAmps = (watts: number, three: boolean, f: Formulas = F) => (watts / (three ? f.acThreeDiv : f.acSingleV)) * f.acSafety;
export const STANDARD_BREAKERS = [16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 175, 200, 250, 300, 400, 600, 630, 800, 1000, 1250, 1600, 2000];
export const standardBreaker = (amps: number) => STANDARD_BREAKERS.find((b) => b >= amps - 1e-9) ?? Math.ceil(amps);
export function acPanelSpecsInfo(item: EqItem) {
  const specs = specsOfItem(item);
  const text = `${item.name} ${specs.join(" ")}`;
  const kwTag = Number((item.name.match(/(\d+)\s*kw/i) ?? [])[1] ?? 0);
  const is3P = /4P|3\s*فاز|3P|\b(?:30|50|80|125)\s*kw/i.test(text);
  const is1P = /2P|سنجل|1\s*فاز|1P/i.test(text) && !is3P;
  const breakerAmps = specs.map((s) => Number((s.match(/(?:MCB|MCCB)[^0-9]*?(?:\d+P\s*)?(\d+)\s*A\b/i) ?? s.match(/(\d+)\s*A\b/i) ?? [])[1] ?? 0)).filter((n) => n > 0);
  const branchLine = specs.find((s) => /فرعي|branch|sub/i.test(s)) ?? "";
  const mainLine = specs.find((s) => /رئيسي|main/i.test(s)) ?? "";
  return {
    kwTag, is3P, is1P,
    amps: breakerAmps.length ? Math.min(...breakerAmps) : 0,
    branchA: Number((branchLine.match(/(\d+)\s*A\b/i) ?? [])[1] ?? 0),
    branches: Number((branchLine.match(/عدد\s*\((\d+)\)/) ?? [])[1] ?? 0),
    mainA: Number((mainLine.match(/(\d+)\s*A\b/i) ?? [])[1] ?? 0),
  };
}
export function pickAcPanel(ok: EqItem[], invLines: { key: string; qty: number }[], three: boolean, f: Formulas = F) {
  const invQty = invLines.reduce((s, l) => s + l.qty, 0);
  const kws = invLines.map((l) => ({ kw: Number((l.key.match(/_(\d+(?:_\d+)?)K/i) ?? [])[1]?.replace("_", ".") ?? 0), qty: l.qty }));
  const totalKw = kws.reduce((s, x) => s + x.kw * x.qty, 0);
  const maxUnitKw = kws.reduce((m, x) => Math.max(m, x.kw), 0);
  const want = invQty >= 2 ? "combiner_panels" : "ac_panel";
  const cands = ok.filter((x) => x.category === want);
  if (!cands.length || !(totalKw > 0)) return { item: undefined as EqItem | undefined, missing: false, reqMainA: 0, reqBranchA: 0, want };
  const reqMainA = acBreakerAmps(totalKw * 1000, three, f);
  const reqBranchA = acBreakerAmps(maxUnitKw * 1000, three, f);
  const rated = cands.map((item) => ({ item, ...acPanelSpecsInfo(item) }));
  if (want === "ac_panel") {
    const phaseOk = rated.filter((c) => three ? !c.is1P : !c.is3P);
    const pool = phaseOk.length ? phaseOk : rated;
    if (pool.some((c) => c.amps > 0)) {
      const valid = pool.filter((c) => c.amps >= reqMainA - 1e-9);
      if (!valid.length) return { item: undefined, missing: true, reqMainA, reqBranchA, want };
      valid.sort((a, b) => Number(b.kwTag === maxUnitKw) - Number(a.kwTag === maxUnitKw) || a.amps - b.amps || Number(a.item.price ?? 0) - Number(b.item.price ?? 0));
      return { item: valid[0]!.item, missing: false, reqMainA, reqBranchA, want };
    }
    pool.sort((a, b) => Number(b.kwTag === maxUnitKw) - Number(a.kwTag === maxUnitKw) || Number(a.item.price ?? 0) - Number(b.item.price ?? 0));
    return { item: pool[0]?.item, missing: false, reqMainA, reqBranchA, want };
  }
  if (rated.some((c) => c.mainA > 0 || c.branchA > 0)) {
    const valid = rated.filter((c) => (!c.branches || c.branches >= invQty) && c.mainA >= reqMainA - 1e-9 && (!c.branchA || c.branchA >= reqBranchA - 1e-9));
    if (!valid.length) return { item: undefined, missing: true, reqMainA, reqBranchA, want };
    valid.sort((a, b) => Number(b.kwTag === maxUnitKw && b.branches === invQty) - Number(a.kwTag === maxUnitKw && a.branches === invQty)
      || Number(b.branches === invQty) - Number(a.branches === invQty)
      || Number(b.kwTag === maxUnitKw) - Number(a.kwTag === maxUnitKw)
      || a.mainA - b.mainA || Number(a.item.price ?? 0) - Number(b.item.price ?? 0));
    return { item: valid[0]!.item, missing: false, reqMainA, reqBranchA, want };
  }
  rated.sort((a, b) => Number(b.kwTag === maxUnitKw) - Number(a.kwTag === maxUnitKw) || Number(a.item.price ?? 0) - Number(b.item.price ?? 0));
  return { item: rated[0]?.item, missing: false, reqMainA, reqBranchA, want };
}
// AC Protection Grid (grid/generator → inverter GRID ports): main ≥ total × safety, one branch per inverter ≥ unit × safety.
export function pickGridPanel(ok: EqItem[], invLines: { key: string; qty: number }[], f: Formulas = F) {
  const invQty = invLines.reduce((s, l) => s + l.qty, 0);
  const kws = invLines.map((l) => ({ kw: Number((l.key.match(/_(\d+(?:_\d+)?)K/i) ?? [])[1]?.replace("_", ".") ?? 0), qty: l.qty }));
  const totalKw = kws.reduce((s, x) => s + x.kw * x.qty, 0);
  const maxUnitKw = kws.reduce((m, x) => Math.max(m, x.kw), 0);
  const reqMainA = totalKw > 0 ? acBreakerAmps(totalKw * 1000, true, f) : 0;
  const reqBranchA = maxUnitKw > 0 ? acBreakerAmps(maxUnitKw * 1000, true, f) : 0;
  if (!(totalKw > 0)) return { item: undefined as EqItem | undefined, missing: false, reqMainA, reqBranchA };
  const valid = ok.filter((x) => x.category === "grid_panels").map((item) => ({ item, ...acPanelSpecsInfo(item) }))
    .filter((c) => c.branches >= invQty && c.mainA >= reqMainA - 1e-9 && c.branchA >= reqBranchA - 1e-9)
    .sort((a, b) => a.branches - b.branches || a.mainA - b.mainA || a.branchA - b.branchA || Number(a.item.price ?? 0) - Number(b.item.price ?? 0));
  return { item: valid[0]?.item, missing: !valid.length, reqMainA, reqBranchA };
}
export function acPanelWarning(lines: { key: string; name?: string; qty: number }[], items: EqItem[], f: Formulas = F): string | null {
  const ok = items.filter((i) => i.active !== false && (i.kind ?? "item") === "item");
  const byKey = (k: string) => items.find((i) => i.key === k);
  const invLines = lines.filter((l) => l.qty > 0 && byKey(l.key)?.category === "inverters");
  if (!invLines.length) return null;
  const hv = invLines.some((l) => /_HV\b|جهد عالي|\bHV\b/i.test(`${l.key} ${l.name ?? ""} ${byKey(l.key)?.name ?? ""}`));
  if (!hv) return null;
  const pick = pickAcPanel(ok, invLines, true, f);
  if (!(pick.reqMainA > 0)) return null;
  const reqStd = standardBreaker(pick.reqMainA);
  const acLine = lines.find((l) => l.qty > 0 && (byKey(l.key)?.category === "ac_panel" || byKey(l.key)?.category === "combiner_panels"));
  if (!acLine) return pick.missing ? `تحذير: لا توجد لوحة حماية AC مناسبة في الكتالوج (المطلوب قاطع ≥ ${reqStd}A)` : null;
  const item = byKey(acLine.key);
  if (!item) return null;
  const info = acPanelSpecsInfo(item);
  const actual = item.category === "combiner_panels" ? info.mainA : info.amps;
  if (actual > 0 && actual < pick.reqMainA - 1e-9) return `تحذير: قاطع لوحة AC الحالي (${actual}A) أصغر من المطلوب (${reqStd}A)`;
  return null;
}

// ===== Equation-driven items (ported 1:1 to the bot as ACTES_EQUATIONS) =====
// Rewrites a system's DC boxes, AC panel, cable and MC4 lines from the equations,
// always picking the item from the CRM catalog (never from code). Other lines are untouched.
export type EqItem = { key: string; name: string; unit: string | null; price: number | string | null; category: string; specs?: unknown; active?: boolean; kind?: string };
export type EqLine = { key: string; name: string; unit: string | null; price: number; qty: number; specs: string[]; auto?: boolean };
const specsOfItem = (r: EqItem): string[] => {
  let specs: unknown = r.specs;
  if (typeof specs === "string") {
    try { specs = JSON.parse(specs); } catch { return []; }
  }
  return Array.isArray(specs) ? specs.map(String) : [];
};
export function applyEquations<L extends EqLine>(lines: L[], items: EqItem[], keyOf: (l: L) => string | null, f: Formulas = F, type?: "res" | "com"): L[] {
  const ok = items.filter((i) => i.active !== false && (i.kind ?? "item") === "item");
  const find = (k: string) => ok.find((i) => i.key === k);
  const itemOf = (l: L) => find(l.key) ?? (keyOf(l) ? find(keyOf(l)!) : undefined);
  const cat = lines.map(itemOf);
  const invQty = lines.reduce((s, l, i) => s + (cat[i]?.category === "inverters" ? l.qty : 0), 0);
  const panels = lines.reduce((s, l, i) => s + (cat[i]?.category === "panels" ? l.qty : 0), 0);
  if (!invQty || !panels) return lines;
  const invText = lines.map((l, i) => (cat[i]?.category === "inverters" ? `${l.name} ${cat[i]?.name} ${l.key} ${l.specs.join(" ")}` : "")).join(" ");
  const hv = /جهد عالي|_HV\b|\bHV\b/i.test(invText);
  const three: Phase = hv ? "hv" : /ثري|3\s*فاز|three|LP3|SG0\dLP3/i.test(invText);
  const resolved = lines.map((l, i) => ({ ...l, key: cat[i]?.key ?? l.key }));
  const plan = quoteStringLayout(resolved, ok, f);
  if (!plan.valid) return lines; // never invent accessory quantities from an impossible layout
  const strings = plan.strings;
  // HV batteries → BCU / EBC / DC protection from the equation (items from the catalog only).
  const hvBat = lines.reduce((s, l, i) => s + (cat[i]?.category === "batteries" && /HV|هاي فولتج/i.test(`${l.key} ${cat[i]?.name}`) ? l.qty : 0), 0);
  const invIdx = cat.findIndex((c) => c?.category === "inverters");
  const invItem = invIdx >= 0 ? cat[invIdx] : undefined;
  const invRange = hv ? inverterBatVoltageRange(invItem?.key ?? lines[invIdx]?.key, invItem ? specsOfItem(invItem) : lines[invIdx]?.specs) : null;
  const acc = hv && hvBat ? hvAccessories(hvBat, f, invRange) : null;
  const ACC: [RegExp, keyof NonNullable<typeof acc>][] = [[/ebc/i, "ebc"], [/^ctrl_hithium/i, "bcu"], [/protect/i, "bdc"]];
  if (acc) {
    const seen = new Set<string>();
    lines = lines.map((l, i) => {
      const r = cat[i];
      if (r?.category === "batteries" && /HV|هاي فولتج/i.test(`${l.key} ${r.name}`)) return { ...l, qty: acc.bat };
      if (r?.category === "battery_controls") { const m = ACC.find(([re]) => re.test(r.key)); if (m) { seen.add(m[1]); return { ...l, qty: acc[m[1]] }; } }
      return l;
    }).filter((l, i) => !(cat[i]?.category === "battery_controls" && l.qty === 0));
    const add = (re: RegExp, want: keyof typeof acc) => {
      if (seen.has(want) || !acc[want]) return;
      const r = ok.find((x) => x.category === "battery_controls" && re.test(x.key) && (want !== "bcu" || !/ebc/i.test(x.key)));
      if (r) lines = [...lines, { ...lines[0]!, key: r.key, name: r.name, unit: r.unit, price: Number(r.price ?? 0), qty: acc[want], specs: specsOfItem(r), auto: false }];
    };
    for (const [re, w] of ACC) add(re, w);
  }
  const invLines = lines.map((l, i) => (cat[i]?.category === "inverters" ? { key: cat[i]?.key ?? l.key, qty: l.qty } : null)).filter((x): x is { key: string; qty: number } => !!x);
  const eqOut0 = applyEquationsInner(lines.filter((_, i) => cat[i]?.category !== "grid_panels"), ok, keyOf, f, strings, invQty, invLines, three !== false, hv);
  // AC Protection Grid is an optional extra (extra-bundles.ts): keep a chosen one, never auto-add.
  const eqOut = [...eqOut0, ...lines.filter((_, i) => cat[i]?.category === "grid_panels")];
  // Residential systems never take the inverter→panel AC cable.
  return type === "res" ? eqOut.filter((l) => !/^AC_CABLE_/.test(l.key)) : withAcCables(eqOut, ok, keyOf, f.acCablePerInv, f);
}

// ===== AC cable inverter → panel (ported to the bot as ACTES_AC_CABLE) =====
// Fixed 4 m per inverter; cross-section from the inverter size/phase (I = W/220 or W/658, × 1.25).
export const AC_CABLE_M = 4;
const AC_1P: [number, number][] = [[8, 10], [16, 25]];
const AC_3P: [number, number][] = [[20, 10], [30, 16], [50, 35], [80, 70], [125, 120]];
export function acCableKey(kw: number, three: boolean, f?: Pick<Formulas, "acTable1P" | "acTable3P">): string | null {
  if (kw === 8 || kw === 12) return null; // 8 and 12 kW inverters take no AC cable
  const row = (three ? f?.acTable3P ?? AC_3P : f?.acTable1P ?? AC_1P).find(([k]) => kw <= k);
  return row ? `AC_CABLE_${three ? 4 : 3}x${row[1]}` : null;
}
function withAcCables<L extends EqLine>(lines: L[], ok: EqItem[], keyOf: (l: L) => string | null, perInv: number = AC_CABLE_M, f?: Pick<Formulas, "acTable1P" | "acTable3P">): L[] {
  const find = (k: string) => ok.find((i) => i.key === k);
  const base = lines.filter((l) => !/^AC_CABLE_/.test(l.key));
  const need = new Map<string, number>();
  for (const l of base) {
    const r = find(l.key) ?? (keyOf(l) ? find(keyOf(l)!) : undefined);
    if (r?.category !== "inverters") continue;
    const kw = Number((r.key.match(/_(\d+(?:_\d+)?)K/i) ?? [])[1]?.replace("_", "."));
    const three = /_3P|_HV/i.test(r.key);
    const k = kw ? acCableKey(kw, three, f) : null;
    if (k && find(k)) need.set(k, (need.get(k) ?? 0) + l.qty * perInv);
  }
  const out = [...base];
  for (const [k, qty] of need) {
    const r = find(k)!;
    out.push({ ...base[0]!, key: r.key, name: r.name, unit: r.unit, price: Number(r.price ?? 0), qty, specs: specsOfItem(r), auto: false });
  }
  return out;
}
function applyEquationsInner<L extends EqLine>(lines: L[], ok: EqItem[], keyOf: (l: L) => string | null, f: Formulas, strings: number, invQty: number, invLines: { key: string; qty: number }[], three: boolean, hv: boolean): L[] {
  const find = (k: string) => ok.find((i) => i.key === k);
  const cat = lines.map((l) => find(l.key) ?? (keyOf(l) ? find(keyOf(l)!) : undefined));
  const as = (l: L, r: EqItem, qty: number): L => ({ ...l, key: r.key, name: r.name, unit: r.unit, price: Number(r.price ?? 0), qty, specs: specsOfItem(r).length ? specsOfItem(r) : l.specs });
  const out: L[] = [];
  let dcDone = false;
  lines.forEach((l, i) => {
    const r = cat[i];
    if (!r || l.auto) return void out.push(l);
    if (r.category === "dc_boxes") {
      if (dcDone) return; dcDone = true;
      const { qty, lines: n } = dcBoxes(strings, f);
      const volt = (r.key.match(/DCBOX_(\d+)_/) ?? [])[1] ?? "1500";
      const pick = find(`DCBOX_${volt}_${n}`) ?? find(`DCBOX_1500_${n}`) ?? find(`DCBOX_1000_${n}`);
      return void out.push(pick ? as(l, pick, qty) : l);
    }
    if (/mc4/i.test(r.key)) return void out.push({ ...l, qty: strings * f.mc4PerString });
    if (r.category === "cables") return void out.push({ ...l, qty: strings * f.dcCablePerString });
    if (r.category === "ac_panel" || r.category === "combiner_panels") {
      const acPick = pickAcPanel(ok, invLines, three, f);
      if (acPick.item) return void out.push(as(l, acPick.item, 1));
      if (acPick.missing && hv) return; // never emit an undersized HV AC panel
      const want = invQty >= 2 ? "combiner_panels" : "ac_panel";
      if (r.category === want) return void out.push({ ...l, qty: 1 });
      const tag = (r.name.match(/(\d+)\s*kw/i) ?? [])[1];
      const alt = ok.filter((x) => x.category === want && (!tag || new RegExp(`${tag}\\s*kw`, "i").test(x.name)))
        .sort((a, b) => Number(a.price ?? 0) - Number(b.price ?? 0))[0];
      return void out.push(alt ? as(l, alt, 1) : l);
    }
    out.push(l);
  });
  return out;
}
