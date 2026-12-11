// Storage choice for High Voltage systems (50/80/125 kW): Hithium 112S racks (default), Pylontech M1/M5 racks,
// or cabinets (Hithium 112C, Pylontech 261/313). Capacity = customer night kWh (daily × night%); falls back to HV batteries × battery kWh.
// Ported 1:1 to the n8n State Machine as ACTES_STORAGE — change both together.
import { F, HV_BAT_MODULE_V, hvRackPlan, hvRackSeries, inverterBatVoltageRange, type Formulas, type EqItem, type EqLine, type VoltageRange } from "@/lib/formulas";

export type StorageChoice = "h112s" | "pylon" | "m1" | "m5" | "m1d" | "reef" | "cab112" | "cab261" | "cab313";
export const STORAGE_LABELS: Record<StorageChoice, string> = {
  h112s: "Hithium", pylon: "Pylontech (M1 / M5)", m1: "Pylontech M1", m5: "Pylontech M5", m1d: "Pylontech M1D", reef: "Pylontech ReefMagic", cab112: "Hithium 112C", cab261: "Pylontech 261", cab313: "Pylontech 313",
};
// Customer picks a group first, then a model inside it.
export type StorageGroup = "bat" | "m1" | "m5" | "m1d" | "reef" | "cab";
export const STORAGE_GROUPS: { g: StorageGroup; label: string; opts: StorageChoice[] }[] = [
  { g: "bat", label: "Hithium 16HV", opts: ["h112s"] },
  { g: "m1", label: "Pylontech M1", opts: ["m1"] },
  { g: "m5", label: "Pylontech M5", opts: ["m5"] },
  { g: "m1d", label: "Pylontech M1D", opts: ["m1d"] },
  { g: "reef", label: "Pylontech ReefMagic", opts: ["reef"] },
  { g: "cab", label: "كبائن", opts: ["cab261", "cab313", "cab112"] },
];
const up = (x: number) => Math.ceil(x - 1e-9);

// Cabinets are offered only when the capacity is within ± cabTol of a whole number of cabinets.
export function cabCount(cap: number, kwh: number, f: Formulas = F): number {
  const n = Math.round(cap / kwh);
  return n >= 1 && Math.abs(cap - n * kwh) <= f.cabTol + 1e-9 ? n : 0;
}
const cabFit = (key: string, cap: number, kwh: number, f: Formulas): [string, number][] | null => { const n = cabCount(cap, kwh, f); return n ? [[key, n]] : null; };
export const storageAvailable = (choice: StorageChoice, cap: number, f: Formulas = F) => !choice.startsWith("cab") || storageParts(choice, cap, f) !== null;

// Items replacing the Hithium HV batteries + controls; null = keep the Hithium 112S racks.
export function storageParts(choice: StorageChoice, cap: number, f: Formulas = F, invRange?: VoltageRange | null): [string, number][] | null {
  if (choice === "h112s" || !(cap > 0)) return null;
  if (choice === "cab112") return cabFit("CAB_HITHIUM_112", cap, f.cabKwh, f);
  if (choice === "cab261") return cabFit("CAB_PYLON_261", cap, 261, f);
  if (choice === "cab313") return cabFit("CAB_PYLON_313", cap, 313, f);
  // M1D / ReefMagic: batteries = max(min, ⌈cap ÷ kWh⌉), one controller per rack/tower of up to max batteries.
  if (choice === "m1d" || choice === "reef") {
    const [key, ctrl, kwh, min, max] = choice === "m1d" ? ["BAT_PYLON_M1D_18K", "CTRL_M1D", f.m1dKwh, f.m1dMinBat, f.m1dMaxBat] as const : ["BAT_PYLON_REEFMAGIC_7_5K", "CTRL_REEFMAGIC", f.reefKwh, f.reefMinBat, f.reefMaxBat] as const;
    const mod = HV_BAT_MODULE_V[key]!;
    const lim = invRange ? hvRackSeries(invRange, mod.nom, mod.max, min, max) : { min, max };
    const plan = hvRackPlan(up(cap / kwh), lim.min, lim.max);
    const n = plan.bat, racks = plan.racks;
    if (choice === "reef") return [[key, n], [ctrl, racks]];
    // M1D uses its own racks (M5 sizes) (size by batteries per rack) and its own connection kit, one per controller.
    const per = plan.perMax;
    return [[key, n], [ctrl, racks], [per <= f.m5RackSmall ? "RACK_M1D_11" : per <= f.m5RackMedium ? "RACK_M1D_16" : "RACK_M1D_20", racks], ["KIT_M1D", racks]];
  }
  // M1 and M5 both split into several racks; "pylon" (bot) = M1 while one big rack is enough, else M5.
  const m1Mod = HV_BAT_MODULE_V["BAT_PYLON_M1_4_74K"]!;
  const m1Lim = invRange ? hvRackSeries(invRange, m1Mod.nom, m1Mod.max, f.m1MinBat, f.m1MaxBat) : { min: f.m1MinBat, max: f.m1MaxBat };
  const m1Plan = hvRackPlan(up(cap / f.m1Kwh), m1Lim.min, m1Lim.max);
  if (choice === "m1" || (choice === "pylon" && m1Plan.bat <= m1Lim.max)) {
    const racks = m1Plan.racks, per = m1Plan.perMax;
    return [["BAT_PYLON_M1_4_74K", m1Plan.bat], [per <= f.m1RackSmall ? "RACK_M1C_13" : "RACK_M1C_23", racks], ["CTRL_M1C", racks], ["KIT_M1C", racks]];
  }
  const m5Mod = HV_BAT_MODULE_V["BAT_PYLON_M5_15_68K"]!;
  const m5Lim = invRange ? hvRackSeries(invRange, m5Mod.nom, m5Mod.max, f.m5MinBat, f.m5MaxBat) : { min: f.m5MinBat, max: f.m5MaxBat };
  const m5Plan = hvRackPlan(up(cap / f.m5Kwh), m5Lim.min, m5Lim.max);
  const racks = m5Plan.racks, per = m5Plan.perMax;
  return [["BAT_PYLON_M5_15_68K", m5Plan.bat], [per <= f.m5RackSmall ? "RACK_M5_11" : per <= f.m5RackMedium ? "RACK_M5_16" : "RACK_M5_20", racks], ["CTRL_M5", racks], ["KIT_M5", racks]];
}

const isHvBat = (r: EqItem | undefined, l: EqLine) => r?.category === "batteries" && /HV|هاي فولتج/i.test(`${l.key} ${r.name}`);
export const hvCapacity = (lines: EqLine[], items: EqItem[], f: Formulas = F) =>
  lines.reduce((s, l) => s + (isHvBat(items.find((i) => i.key === l.key), l) ? l.qty : 0), 0) * f.batKwh;

export function applyStorage<L extends EqLine>(lines: L[], choice: StorageChoice, items: EqItem[], f: Formulas = F, need?: number): L[] {
  // need = customer night kWh (daily × night%); falls back to HV batteries × kWh when unknown.
  const invLine = lines.find((l) => items.find((i) => i.key === l.key)?.category === "inverters");
  const invItem = invLine ? items.find((i) => i.key === invLine.key) : undefined;
  const invSpecs = Array.isArray(invItem?.specs) ? (invItem.specs as unknown[]).map(String) : invLine?.specs;
  const invRange = invLine ? inverterBatVoltageRange(invLine.key, invSpecs) : null;
  const parts = storageParts(choice, need ?? hvCapacity(lines, items, f), f, invRange);
  if (!parts || !lines.length) return lines;
  const found = parts.map(([k, q]) => [items.find((i) => i.key === k), q] as const);
  if (found.some(([r]) => !r)) return lines;
  const keep = lines.filter((l) => { const r = items.find((i) => i.key === l.key); return !isHvBat(r, l) && r?.category !== "battery_controls"; });
  const add = found.map(([r, qty]) => ({ ...lines[0]!, key: r!.key, name: r!.name, unit: r!.unit, price: Number(r!.price ?? 0), qty, specs: Array.isArray(r!.specs) ? (r!.specs as unknown[]).map(String) : [], auto: false }));
  return [...keep, ...add];
}
