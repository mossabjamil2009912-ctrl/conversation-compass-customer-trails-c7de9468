// Full equation sizing for 8–20 kW (Low Voltage) and 30/50/80/125 kW (High Voltage) systems.
// Panels, inverter count and batteries come only from the equations + CRM catalog (no fixed presets).
import { lvBatSizes } from "@/lib/lv-battery";
import { F, HV_BAT_MODULE_V, electricalLayout, hvRackPlan, hvRackSeries, inverterBatVoltageRange, maxPerString, type Formulas, type EqItem, type VoltageRange } from "@/lib/formulas";

export type InvSpec = { key: string; name: string; kw: number; hv: boolean; three: boolean; price: number };
export type InvPick = InvSpec & { units: number; cost: number };
const LV_KW = [8, 12, 16, 20], HV_KW = [30, 50, 80, 125];

// Inverters in the catalog, parsed from the key: INV_*_<kw>K_<1P|3P>[_HV]. Cheapest per size + phase,
// or every brand per size + phase when allBrands (the customer then picks the brand).
export const brandOf = (key: string) => (key.match(/^INV_([A-Z]+)_/i)?.[1] ?? "").toUpperCase();
export function inverterSpecs(items: EqItem[], allBrands = false): InvSpec[] {
  const m = new Map<string, InvSpec>();
  for (const r of items) {
    if (r.category !== "inverters" || r.active === false || (r.kind ?? "item") !== "item" || r.price == null) continue;
    const kw = Number((r.key.match(/_(\d+)K_/) ?? [])[1] ?? 0), hv = /_HV$/i.test(r.key), three = hv || /_3P/i.test(r.key);
    if (!(hv ? HV_KW : LV_KW).includes(kw)) continue;
    const s = { key: r.key, name: r.name, kw, hv, three, price: Number(r.price) }, id = `${kw}-${three}-${hv}` + `-${brandOf(r.key)}`;
    if (!m.has(id) || m.get(id)!.price > s.price) m.set(id, s);
  }
  return [...m.values()].sort((a, b) => Number(a.hv) - Number(b.hv) || a.kw - b.kw || Number(a.three) - Number(b.three) || a.price - b.price);
}
// kWp = daily ÷ sun hours. Inverters needed = ⌈max(hourly load, kWp ÷ DC/AC ratio) ÷ kW⌉.
export const kwpOf = (need: number, f: Formulas = F) => need / f.sun;
// Usable panel kWp per inverter = datasheet max PV input (pvMax, editable) × pvSafety. No fixed ratios.
export const pvUsable = (s: Pick<InvSpec, "key" | "kw">, f: Formulas = F) => {
  const m = f.pvMax?.[s.key];
  return (m || s.kw) * f.pvSafety;
};
export const ratioOf = (s: Pick<InvSpec, "key" | "kw">, f: Formulas = F) => pvUsable(s, f) / s.kw;
// Panel-side count: target pvSafety, but one fewer inverter is enough while panels stay within the real datasheet max (pvMax).
export const pvUnits = (kwp: number, pvReal: number, safety: number) => { const n = Math.ceil(kwp / (pvReal * safety) - 1e-9); return n > 1 && kwp <= (n - 1) * pvReal + 1e-9 ? n - 1 : n; };
// Keep the exact energy target for coverage checks, rather than comparing rounded counts.
export const exactPanels = (need: number, f: Formulas = F) => kwpOf(need, f) * 1000 / f.panelW;
export function roundedPanelCount(exact: number) {
  const rounded = Math.max(1, Math.round(exact));
  return rounded + 1e-9 >= exact * 0.9 ? rounded : Math.ceil(exact - 1e-9);
}
export const rawPanels = (need: number, f: Formulas = F) => roundedPanelCount(exactPanels(need, f));
export const proposedPanels = (need: number, _hv: boolean, f: Formulas = F) => rawPanels(need, f);
// "القدرة المقترحة": kWp of the actual panel count — inverters are sized on this, not on the raw need.
export const proposedKwp = (need: number, hv: boolean, f: Formulas = F) => (proposedPanels(need, hv, f) * f.panelW) / 1000;
// One fewer panel is allowed only if it saves a string and covers >=90% of the exact target.
// Otherwise preserve the first electrically feasible count, raised to full coverage when that adds no string.
export function feasiblePanels(panels: number, s: InvSpec, units: number, f: Formulas = F, exact = panels) {
  const phase = s.hv ? "hv" : s.three;
  const limits = f.pvLimits[s.key];
  const slots = limits?.inputs.reduce((sum, n) => sum + n, 0) ?? Math.ceil(panels / maxPerString(phase, f));
  const pvMax = f.pvMax[s.key] ?? s.kw;
  const upper = Math.min(Math.floor(pvMax * 1000 / f.panelW + 1e-9) * units, maxPerString(phase, f) * slots * units);
  if (s.hv) {
    let best: { panels: number; strings: number } | null = null;
    // Minimize strings first, then added panels; all strings must have the same length.
    for (let count = Math.max(panels, Math.ceil(exact - 1e-9)); count <= upper; count++) {
      const layout = electricalLayout(count, phase, units, f, s.key, f.panelW, true);
      if (layout.valid && (!best || layout.strings < best.strings)) best = { panels: count, strings: layout.strings };
      if (best && best.strings === Math.max(units, Math.ceil(panels / maxPerString(phase, f)))) break;
    }
    return best;
  }
  for (let count = panels; count <= upper; count++) {
    const layout = electricalLayout(count, phase, units, f, s.key);
    if (!layout.valid) continue;
    const lowerCount = panels - 1;
    if (lowerCount >= 1 && lowerCount + 1e-9 >= exact * 0.9) {
      const lower = electricalLayout(lowerCount, phase, units, f, s.key);
      if (lower.valid && lower.strings < layout.strings) return { panels: lowerCount, strings: lower.strings };
    }
    // Round up to full (>=100%) coverage when it adds no string and stays electrically valid.
    const full = Math.ceil(exact - 1e-9);
    if (full > count && full <= upper) {
      const up = electricalLayout(full, phase, units, f, s.key);
      if (up.valid && up.strings <= layout.strings) return { panels: full, strings: up.strings };
    }
    return { panels: count, strings: layout.strings };
  }
  return null;
}
export const unitsFor = (s: InvSpec, need: number, loadKw = 0, f: Formulas = F) => {
  const panels = rawPanels(need, f);
  const first = Math.max(1, Math.ceil(loadKw / s.kw - 1e-9), pvUnits(proposedKwp(need, s.hv, f), f.pvMax?.[s.key] || s.kw, f.pvSafety));
  for (let units = first; units <= f.maxInverters; units++) {
    if (feasiblePanels(panels, s, units, f, exactPanels(need, f))) return units;
  }
  return f.maxInverters + 1; // no electrically feasible option; callers filter it out
};
// Low Voltage while the AC power needed stays within lvMaxKw; otherwise High Voltage. Never mixed.
// AC power for the LV/HV switch uses the largest LV three-phase inverter's real input ratio.
export const lvRatio = (f: Formulas = F) => { const k = Object.keys(f.pvMax).filter((x) => /_3P$/.test(x)).sort((a, b) => Number(b.match(/_(\d+)K_/)?.[1]) - Number(a.match(/_(\d+)K_/)?.[1]))[0]; const kw = Number(k?.match(/_(\d+)K_/)?.[1]); return k && kw ? (f.pvMax[k]! * f.pvSafety) / kw : f.pvSafety; };
export const isHvNeed = (need: number, loadKw = 0, f: Formulas = F) => Math.max(loadKw, kwpOf(need, f) / lvRatio(f)) > f.lvMaxKw + 1e-9;

// Option 2: the customer picks an inverter size, then the brand when that size exists in more than one brand.
// Returns every brand per size (cheapest first); group by kw to build the two steps.
// hvPref: the customer's voltage choice (true = HV, false = LV); omitted → chosen by isHvNeed. Bot port: sz_volt_ask.
export function inverterOptions(items: EqItem[], need: number, three: boolean, f: Formulas = F, hvPref?: boolean): InvPick[] {
  const hv = hvPref ?? isHvNeed(need, 0, f);
  const fam = inverterSpecs(items, true).filter((s) => s.hv === hv);
  const ph = fam.some((s) => s.three === three) ? fam.filter((s) => s.hv || s.three === three) : fam;
  return ph.map((s) => { const units = unitsFor(s, need, 0, f); return { ...s, units, cost: units * s.price }; }).filter((p) => p.units <= f.maxInverters);
}
// Option 1: the customer gives the hourly load (kW) — cheapest inverter set that covers load and panels.
export function inverterForLoad(items: EqItem[], need: number, loadKw: number, three: boolean, f: Formulas = F): InvPick | null {
  const hv = isHvNeed(need, loadKw, f);
  const all = inverterSpecs(items).filter((s) => s.hv === hv);
  const ph = all.filter((s) => s.hv || s.three === three);
  const c = (ph.length ? ph : all).map((s) => { const units = unitsFor(s, need, loadKw, f); return { ...s, units, cost: units * s.price }; })
    .filter((p) => p.units <= f.maxInverters).sort((a, b) => a.cost - b.cost || a.units - b.units);
  return c[0] ?? null;
}
// Load given: every brand/size that covers the peak load and the panels (count included), cheapest first.
// The customer picks a size+count, then the brand when that size exists in more than one brand. Bot port: szLoadOptions.
export function inverterOptionsForLoad(items: EqItem[], need: number, loadKw: number, three: boolean, f: Formulas = F, hvPref?: boolean): InvPick[] {
  const hv = hvPref ?? isHvNeed(need, loadKw, f);
  const all = inverterSpecs(items, true).filter((s) => s.hv === hv);
  const ph = all.filter((s) => s.hv || s.three === three);
  return (ph.length ? ph : all).map((s) => { const units = unitsFor(s, need, loadKw, f); return { ...s, units, cost: units * s.price }; })
    .filter((p) => p.units <= f.maxInverters).sort((a, b) => a.cost - b.cost || a.units - b.units);
}
// The same model-specific electrical layout used by accessories and reports.
export function panelsFor(need: number, inv: InvPick, f: Formulas = F) {
  const panels = rawPanels(need, f);
  const feasible = feasiblePanels(panels, inv, inv.units, f, exactPanels(need, f));
  if (!feasible) throw new Error("لا يوجد توزيع ألواح صالح لهذا الإنفرتر ضمن حدود الدخل الكهربائي");
  return feasible;
}
// Batteries: night kWh = daily × night% ; count = ⌈night ÷ (battery kWh × DoD)⌉ (HV at least hvMinBat).
export function batteriesFor(need: number, nightPct: number, hv: boolean, f: Formulas = F, invRange?: VoltageRange | null) {
  const n = Math.max(1, Math.ceil(((need * nightPct) / 100) / (f.dod * f.batKwh) - 1e-9));
  if (!hv) return n;
  if (!invRange) return Math.max(f.hvMinBat, n);
  const mod = HV_BAT_MODULE_V["BAT_HITHIUM_16K_HV"]!;
  const { min, max } = hvRackSeries(invRange, mod.nom, mod.max, f.hvMinBat, f.hvBatPerBcu);
  return hvRackPlan(n, min, max).bat;
}
export const LV_BAT = "BAT_HITHIUM_16K_LV", LV_BAT_5 = "BAT_UF5000", HV_BAT = "BAT_HITHIUM_16K_HV", PANEL = "PV_SUNTECH_720";

// Builds the system's item list: template accessories (stand, DC box, AC panel, cable, MC4 …) are kept and
// later re-sized by applyEquations; inverter, panels and batteries come from the equations above.
export function buildSystem(template: [string, number][], items: EqItem[], need: number, nightPct: number, inv: InvPick, f: Formulas = F): [string, number][] {
  const cat = (k: string) => items.find((i) => i.key === k)?.category;
  const { panels } = panelsFor(need, inv, f);
  const rest = template.filter(([k]) => !["inverters", "panels", "batteries", "battery_controls"].includes(cat(k) ?? ""));
  if (inv.hv) {
    const invItem = items.find((i) => i.key === inv.key);
    const invSpecs = Array.isArray(invItem?.specs) ? (invItem.specs as unknown[]).map(String) : undefined;
    const invRange = inverterBatVoltageRange(inv.key, invSpecs);
    return [[PANEL, panels], [inv.key, inv.units], [HV_BAT, batteriesFor(need, nightPct, true, f, invRange)], ...rest];
  }
  // LV: 5.12 or 16 kWh by the size rule in lv-battery.ts (QuoteBuilder then offers the other allowed size).
  const lv = lvBatSizes((need * nightPct) / 100, f.dod);
  return [[PANEL, panels], [inv.key, inv.units], [lv.def === 16 ? LV_BAT : LV_BAT_5, lv.count[lv.def]], ...rest];
}
// Groups options by size (kw + phase): one entry per size, with all its brands (cheapest first).
export function groupBySize(opts: InvPick[]): { kw: number; three: boolean; hv: boolean; brands: InvPick[] }[] {
  const g: { kw: number; three: boolean; hv: boolean; brands: InvPick[] }[] = [];
  for (const o of opts) { const e = g.find((x) => x.kw === o.kw && x.three === o.three && x.hv === o.hv); if (e) e.brands.push(o); else g.push({ kw: o.kw, three: o.three, hv: o.hv, brands: [o] }); }
  return g;
}
export const BRAND_LABEL: Record<string, string> = { DEYE: "دايا", SOLIS: "سوليس" };
