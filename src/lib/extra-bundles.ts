// Optional quote bundles (grounding, lightning protection, panel mounts) offered as a last step
// before the quote, only for High-Voltage inverters or a 20 kW inverter (user rule).
// Grounding/lightning quantities = base qty (catalog auto_rules.base_qty) × inverter multiplier:
// 1 inverter ×1, 2 inverters ×2, 3–4 inverters ×4. Panel mounts: one per panel.

export type ExtraSel = { gnd: boolean; lp: boolean; mount: string | null; grid?: boolean };
export const GRID_CAT = "grid_panels";
export type ExtraItem = { key: string; name: string; unit: string | null; price: number | string | null; category: string; specs?: unknown; auto_rules?: unknown };
export type ExtraLine = { key: string; name: string; unit: string | null; price: number; qty: number; specs: string[] };

export const EXTRA_CATS = { gnd: "grounding", lp: "lightning" } as const;
export const MOUNT_PREFIX = "EXT_MOUNT_";

const invRe = /^INV_[A-Z]+_(\d+(?:_\d+)?)K_(1P|3P)(_HV)?$/;
export const offersExtras = (lines: { key: string }[]) =>
  lines.some((l) => { const m = l.key.match(invRe); return !!m && (!!m[3] || m[1] === "20"); });

export const inverterMultiplier = (n: number) => (n <= 1 ? 1 : n === 2 ? 2 : 4);

export const baseQtyOf = (r: { auto_rules?: unknown }) => {
  const a = r.auto_rules as { base_qty?: unknown } | null | undefined;
  const q = a && !Array.isArray(a) ? Number(a.base_qty) : NaN;
  return q > 0 ? q : 1;
};

const specsOf = (r: ExtraItem) => (Array.isArray(r.specs) ? (r.specs as unknown[]).map(String) : []);
const toLine = (r: ExtraItem, qty: number): ExtraLine => ({ key: r.key, name: r.name, unit: r.unit, price: Number(r.price ?? 0), qty, specs: specsOf(r) });

// gridItem: the AC Protection Grid panel picked by the formula (pickGridPanel); added only when sel.grid.
export function extraBundles(sel: ExtraSel, inverters: number, panels: number, items: ExtraItem[], gridItem?: ExtraItem): ExtraLine[] {
  const mult = inverterMultiplier(inverters), out: ExtraLine[] = [];
  for (const k of ["gnd", "lp"] as const) if (sel[k])
    for (const r of items.filter((i) => i.category === EXTRA_CATS[k])) out.push(toLine(r, baseQtyOf(r) * mult));
  if (sel.mount && panels > 0) { const r = items.find((i) => i.key === sel.mount); if (r) out.push(toLine(r, panels)); }
  if (sel.grid && gridItem) out.push(toLine(gridItem, 1));
  return out;
}

export const isExtraKey = (k: string, items: ExtraItem[]) => k.startsWith(MOUNT_PREFIX) || items.some((i) => i.key === k && (i.category === EXTRA_CATS.gnd || i.category === EXTRA_CATS.lp || i.category === GRID_CAT));
