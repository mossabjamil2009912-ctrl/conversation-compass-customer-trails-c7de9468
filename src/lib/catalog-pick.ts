// Pure logic: turn "أرسل كتالوج سوليس 50" into one matching catalog.
export type PickCat = { id: string; title: string; keywords: string; created_at?: string };

const BRANDS: [RegExp, string][] = [
  [/سول[يى][سز]|solis/i, "solis"],
  [/دا[يى]|ديي|deye/i, "deye"],
  [/بايلونتك|بيلونتك|بايلون|pylontech/i, "pylontech"],
  [/سانتك|صنتك|صن تك|suntech/i, "suntech"],
  [/هايث[يى]وم|ه[يى]ث[يى]وم|hithium/i, "hithium"],
  [/ل[يى]و? ?باور|lipower|li power/i, "lipower"],
  [/ف[يى]دوس|fidus/i, "fidus"],
  [/ه[يى]رو|heroee/i, "heroee"],
];
const digits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

const brandOf = (s: string) => BRANDS.find(([r]) => r.test(s))?.[1] ?? null;

/** Detects a catalog request; returns brand and optional power in kW. */
export function parseCatalogRequest(text: string): { brand: string; kw: number | null } | null {
  const t = digits(text);
  if (!/كتالوج|كاتالوج|كتلوج|داتا ?شيت|datasheet|catalog/i.test(t)) return null;
  const brand = brandOf(t);
  if (!brand) return null;
  const m = t.match(/(\d+(?:\.\d+)?)/);
  return { brand, kw: m ? Number(m[1]) : null };
}

function covers(c: PickCat, kw: number): number {
  let s = 0;
  for (const r of c.title.matchAll(/\((\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)\)/g)) {
    if (kw >= Number(r[1]) - 0.5 && kw <= Number(r[2]) + 0.5) s = Math.max(s, 5);
  }
  const words = `${c.title} ${c.keywords}`;
  if (new RegExp(`(^|[^\\d.])${kw}(?![\\d.])\\s*(k|kw|كيلو)`, "i").test(words)) s = Math.max(s, 3);
  return s;
}

export type PickResult =
  | { kind: "one"; cat: PickCat }
  | { kind: "ask"; options: string[] }
  | { kind: "none"; options: string[] };

export function pickCatalog(cats: PickCat[], brand: string, kw: number | null): PickResult {
  const mine = cats.filter((c) => brandOf(c.title) === brand);
  const titles = [...new Set(mine.map((c) => c.title))];
  if (kw == null) {
    if (mine.length === 1) return { kind: "one", cat: mine[0]! };
    return mine.length ? { kind: "ask", options: titles } : { kind: "none", options: [] };
  }
  const scored = mine
    .map((c) => ({ c, s: covers(c, kw) - (/دليل|manual/i.test(c.title) ? 2 : 0) }))
    .filter((x) => covers(x.c, kw) > 0)
    .sort((a, b) => b.s - a.s || String(b.c.created_at ?? "").localeCompare(String(a.c.created_at ?? "")));
  return scored[0] ? { kind: "one", cat: scored[0].c } : { kind: "none", options: titles };
}
