/** «إدخال المنظومة»: the customer enters panels, inverters and optional batteries directly. */
export type ManualItem = { key: string; name: string; category: string; active?: boolean | null; kind?: string | null; price?: number | string | null };
export type ManualPick = { key: string; qty: number };
export type ManualSel = { panel: ManualPick; inverter: ManualPick; battery: ManualPick | null };

export const MANUAL_CATS = { panel: "panels", inverter: "inverters", battery: "batteries" } as const;

export const manualOptions = (items: ManualItem[], cat: string) =>
  items.filter((i) => i.category === cat && i.active !== false && (i.kind ?? "item") === "item" && i.price != null);

const okQty = (q: number) => Number.isInteger(q) && q > 0;

export const manualValid = (s: ManualSel) =>
  Boolean(s.panel.key && okQty(s.panel.qty) && s.inverter.key && okQty(s.inverter.qty) && (!s.battery || !s.battery.key || okQty(s.battery.qty)));

/** Main lines of the entered system; batteries are skipped when none is chosen. */
export const manualLines = (s: ManualSel): [string, number][] => {
  const out: [string, number][] = [[s.panel.key, s.panel.qty], [s.inverter.key, s.inverter.qty]];
  if (s.battery?.key && s.battery.qty > 0) out.push([s.battery.key, s.battery.qty]);
  return out;
};

/** Watts of a panel read from its name (e.g. "620W" / "620 واط"), else the default panel watt. */
export const panelWatt = (name: string, fallback: number) => {
  const m = name.match(/(\d{3,4})\s*(?:W|w|واط)/);
  return m ? Number(m[1]) : fallback;
};

/** Estimated daily production (kWh) used by the studies: kWp × peak sun hours. */
export const manualDaily = (panels: number, watt: number, sun: number) => (panels * watt / 1000) * sun;
