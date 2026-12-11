// Pulls the real equipment of a request's system from the quote table (BOT_PRESETS),
// so PVsyst/SLD never invent brands, models or breaker ratings.
import { BOT_PRESETS, type BotLine } from "@/lib/bot-presets";

const BRANDS: [RegExp, string][] = [
  [/ليو\s*باور/, "LeoPower"], [/دايا|ديي|deye/i, "Deye"], [/بايلونتك|pylontech/i, "Pylontech"],
  [/فليستي|فليسيتي|felicity/i, "Felicity"],
  [/هيثيوم|huthium|hithium/i, "Hithium"], [/سنتك|suntech/i, "Suntech"], [/سوليس|سولس|solis/i, "Solis"],
];
const brandOf = (s: string) => BRANDS.find(([r]) => r.test(s))?.[1] ?? "";
const modelOf = (l: BotLine) => {
  for (const sp of l.specs) { const m = sp.match(/(?:الموديل|موديل)\s*:\s*(.+)/); if (m) return m[1]!.trim(); }
  return "";
};
const latin = (s: string) => s.replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim();

export type ReportItems = {
  inverter?: { brand: string; model: string; qty: number; key?: string; specs?: string[] };
  battery?: { brand: string; model: string; qty: number; key?: string; specs?: string[] };
  panel?: { brand: string; model: string };
  dcBox?: string[]; // e.g. ["DC MCB 2P 1000V 32A"]
  acBoard?: boolean;
  cableMm2?: number;
  spd?: boolean; // surge arrester present in the quote
  equipment?: QuoteLine[]; // Positive-quantity quote lines, authoritative for optional equipment.
  rcd?: boolean; // residual-current device present in the quote
};

const norm = (s: string) => s.replace(/[–—-]/g, "-").replace(/\s+/g, " ").trim();

export function findPreset(label: string | null | undefined) {
  if (!label) return undefined;
  const l = norm(label);
  return [...BOT_PRESETS].sort((a, b) => b.title.length - a.title.length).find((p) => l.startsWith(norm(p.title)) || l.includes(norm(p.title)));
}

export function reportItems(label: string | null | undefined): ReportItems {
  const p = findPreset(label);
  if (!p) return {};
  const out: ReportItems = { equipment: p.lines.filter((l) => l.qty > 0).map((l) => ({ ...l, category: /صندوق حماية/.test(l.name) ? "dc_boxes" : /لوحة حماية|حماية كهرباء/.test(l.name) ? "ac_panels" : "" })) };
  for (const l of p.lines) {
    const n = l.name;
    const all = [n, ...l.specs].join(" ");
    if (/مانع\s*(ال)?صواعق|SPD|surge/i.test(all)) out.spd = true;
    if (/RCD|تفاضلي|RCCB|ELCB/i.test(all)) out.rcd = true;
    if (/إنفرتر|انفرتر/.test(n)) out.inverter = { brand: brandOf(n), model: latin(modelOf(l)) || brandOf(n), qty: l.qty };
    else if (/بطارية/.test(n)) out.battery = { brand: brandOf(n), model: latin(modelOf(l)), qty: l.qty };
    else if (/الواح|ألواح/.test(n)) out.panel = { brand: brandOf(n), model: latin(modelOf(l)) };
    else if (/صندوق حماية|DC/.test(n) && !/كابل/.test(n)) out.dcBox = l.specs.map(latin).filter((s) => /\d/.test(s));
    else if (/لوحة حماية|حماية كهرباء/.test(n)) out.acBoard = true;
    else if (/كابل/.test(n)) { const m = n.match(/(\d+)\s*مم/); if (m) out.cableMm2 = Number(m[1]); }
  }
  return out;
}

/** Equipment names straight from quote lines (catalog name + specs), used by the user-mode studies. */
export const modelFromSpecs = (specs: string[]) => {
  for (const sp of specs) { const m = sp.match(/(?:الموديل|موديل)\s*:\s*([^\u0600-\u06FF]+)/); if (m) { const v = latin(m[1]!).replace(/[\s—–-]+$/, ""); if (v) return v; } }
  return "";
};
export type QuoteLine = { key?: string; name: string; qty: number; category?: string | null | undefined; specs?: string[] | undefined };
export function itemsFromLines(lines: QuoteLine[]): ReportItems {
  lines = lines.filter((l) => l.qty > 0);
  const out: ReportItems = { equipment: lines };
  const pick = (cat: string) => lines.filter((l) => l.category === cat);
  const one = (ls: QuoteLine[]) => {
    const l = ls[0]; if (!l) return undefined;
    const brand = brandOf(l.name); const ln = latin(l.name); const model = modelFromSpecs(l.specs ?? []) || (/[A-Za-z]{2}/.test(ln) ? ln : brand);
    return { brand, model, qty: ls.reduce((a, x) => a + x.qty, 0), ...(l.key ? { key: l.key } : {}), ...(l.specs?.length ? { specs: l.specs } : {}) };
  };
  const inv = one(pick("inverters")); if (inv) out.inverter = inv;
  const bat = one(pick("batteries")); if (bat) out.battery = bat;
  const pv = one(pick("panels")); if (pv) out.panel = { brand: pv.brand, model: pv.model };
  const protectionText = (l: QuoteLine) => [l.name, ...(l.specs ?? [])].join(" ");
  out.spd = lines.some((l) => /\bSPD\b|surge|مانع(?:ات)?\s*(?:ال)?صواعق/i.test(protectionText(l)) && l.category !== "lightning");
  out.rcd = lines.some((l) => /\b(?:RCD|RCCB|ELCB)\b|تفاضلي/i.test(protectionText(l)));
  const dc = pick("dc_boxes");
  if (dc.length) out.dcBox = dc.flatMap((l) => (l.specs ?? []).map(latin).filter((s) => /\d/.test(s)));
  return out;
}
/** "Brand Model × qty" for display. */
export const itemLabel = (i?: { brand: string; model: string; qty: number }) => i ? `${i.model.toLowerCase().startsWith(i.brand.toLowerCase()) ? "" : i.brand + " "}${i.model}`.trim() + (i.qty > 1 ? ` × ${i.qty}` : "") : "";
