// Low Voltage battery brand choice: equal-size batteries the customer picks between.
// 16 kWh: Hithium 16kWh ↔ Fidus 16kWh · 5.12 kWh: UF5000 ↔ Fidus Pro. Same count, only the model changes.
// Ported to the n8n State Machine as ACTES_LVBAT — change both together.
export type LvBatOpt = "h16" | "f16" | "uf" | "fp";
export const LV_BAT_LABELS: Record<LvBatOpt, string> = { h16: "Hithium 16kWh", f16: "Fidus 16kWh", uf: "UF5000 5.12kWh", fp: "Fidus Pro 5.12kWh" };
export const LV_BAT_GROUPS: LvBatOpt[][] = [["h16", "f16"], ["uf", "fp"]];
type It = { key: string; name: string };

// The integrated lithium stand belongs only to the 6.2 kW preset, not sized 8–20 kW systems.
export function lvProtectionSwap(lines: readonly { key: string; qty: number }[], option: LvBatOpt): { from: string; to: string } | null {
  const inverters = lines.filter((line) => line.qty > 0 && line.key.startsWith("INV_"));
  if (!inverters.length || !inverters.every((line) => line.key === "INV_LIPOWER_6_2K")) return null;
  if (option === "uf") return { from: "ac_01", to: "STAND_LITHIUM_6K" };
  if (option === "fp") return { from: "STAND_LITHIUM_6K", to: "ac_01" };
  return null;
}

export function lvBatOf(key: string, name: string): LvBatOpt | null {
  const n = name ?? "";
  if (/هاي فولتج|HV/i.test(`${key} ${n}`)) return null;
  if (/فيدوس برو|fidus\s*pro/i.test(n)) return "fp";
  if (key === "BAT_FIDUS_16K" || (/فيدوس|fidus/i.test(n) && /16/.test(n))) return "f16";
  if (key === "BAT_HITHIUM_16K_LV" || (/هيثيوم|hithium/i.test(n) && /16 كيلو/.test(n))) return "h16";
  if (key === "BAT_UF5000" || (/بايلونتك/.test(n) && /5\.12/.test(n))) return "uf";
  return null;
}
export const lvGroupOf = (o: LvBatOpt) => LV_BAT_GROUPS.find((g) => g.includes(o))!;
export const lvCatalogItem = <T extends It>(o: LvBatOpt, items: T[]) => items.find((i) => !i.key.startsWith("pdf:") && lvBatOf(i.key, i.name) === o);

// Options to show for the current quote lines (one group, only options present in the catalog).
// sizes (from lvBatSizes) widens the choice to every allowed battery size for 8–20 kW sized systems.
export function lvChoices<T extends It>(lines: It[], items: T[], sizes?: LvSize[]): { current: LvBatOpt; opts: LvBatOpt[] } | null {
  for (const l of lines) {
    const c = lvBatOf(l.key, l.name);
    if (!c) continue;
    const pool = sizes ? LV_BAT_GROUPS.flat().filter((o) => o === c || sizes.includes(LV_SIZE_OF[o])) : lvGroupOf(c);
    const opts = pool.filter((o) => o === c || lvCatalogItem(o, items));
    return opts.length > 1 ? { current: c, opts } : null;
  }
  return null;
}

// Battery size for 8–20 kW Low Voltage systems (user rule): nominal capacity C = night kWh ÷ DoD,
// n16 = ⌈C/16⌉, n5 = ⌈C/5.12⌉, surplus16 = n16×16 − C.
// n5 > LV_MAX_SMALL → 16 kWh only · otherwise both sizes are offered (user rule: 16 kWh is never hidden when it fits; default = smaller surplus).
// Ported to the n8n State Machine as ACTES_LVSIZES — change both together.
export type LvSize = 5 | 16;
export const LV_SIZE_KWH: Record<LvSize, number> = { 5: 5.12, 16: 16 };
export const LV_SIZE_OF: Record<LvBatOpt, LvSize> = { h16: 16, f16: 16, uf: 5, fp: 5 };
export const LV_MAX_SMALL = 5;
export function lvBatSizes(nightKwh: number, dod: number): { sizes: LvSize[]; def: LvSize; count: Record<LvSize, number> } {
  const c = nightKwh / (dod > 0 ? dod : 1);
  const n16 = Math.max(1, Math.ceil(c / 16 - 1e-9)), n5 = Math.max(1, Math.ceil(c / 5.12 - 1e-9));
  const s16 = n16 * 16 - c, s5 = n5 * 5.12 - c, count = { 5: n5, 16: n16 };
  if (n5 > LV_MAX_SMALL) return { sizes: [16], def: 16, count };
  return { sizes: [5, 16], def: s16 <= s5 ? 16 : 5, count };
}
