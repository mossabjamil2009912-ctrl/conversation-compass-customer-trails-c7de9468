// AutoCAD DXF (R12) of the single-line diagram, layered like the ACTES reference app.
import type { SystemSpec } from "@/lib/pvsyst-calc";
import type { ReportItems } from "@/lib/report-items";
import { sldData, compact } from "@/lib/sld-data";
import { gridSymbol, loadSymbol } from "@/lib/sld-symbols";

const LAYERS: [string, number][] = [["SLD-POWER-DC", 1], ["SLD-POWER-AC", 5], ["SLD-EARTHING", 3], ["SLD-COMM", 6], ["SLD-SYMBOLS", 7], ["SLD-ANNOTATIONS", 8], ["SLD-TITLEBLOCK", 7]];
const f = (v: number) => (Math.round(v * 1000) / 1000).toFixed(3);

export function buildSldDxf(name: string, spec: SystemSpec, batQty?: number, items: ReportItems = {}): string {
  const q = sldData(spec, { ...items, ...(items.battery ? { battery: { ...items.battery, qty: batQty ?? items.battery.qty } } : {}) });
  const { d, plan } = q;
  const o: string[] = [];
  const p = (c: number | string, v: number | string) => o.push(String(c), String(v));
  const ln = (L: string, x1: number, y1: number, x2: number, y2: number) => { p(0, "LINE"); p(8, L); p(10, f(x1)); p(20, f(y1)); p(30, "0.0"); p(11, f(x2)); p(21, f(y2)); p(31, "0.0"); };
  const rect = (L: string, x: number, y: number, w: number, h: number) => { ln(L, x, y, x + w, y); ln(L, x + w, y, x + w, y + h); ln(L, x + w, y + h, x, y + h); ln(L, x, y + h, x, y); };
  const tx = (L: string, x: number, y: number, h: number, s: string) => { const t = s.replace(/—/g, "-").replace(/×/g, "x").replace(/[^\x20-\x7E]/g, "").trim(); if (!t) return; p(0, "TEXT"); p(8, L); p(10, f(x)); p(20, f(y)); p(30, "0.0"); p(40, f(h)); p(1, t); };
  const block = (x: number, y: number, w: number, h: number, title: string, lines: string[]) => { rect("SLD-SYMBOLS", x, y, w, h); ln("SLD-SYMBOLS", x, y + h - 7, x + w, y + h - 7); tx("SLD-SYMBOLS", x + 2.5, y + h - 5.4, 3.2, title); lines.forEach((s, i) => tx("SLD-ANNOTATIONS", x + 2.5, y + h - 13 - i * 5, Math.min(2.6, (w - 5) / Math.max(1, s.length * 0.65)), s)); };

  p(0, "SECTION"); p(2, "HEADER"); p(9, "$ACADVER"); p(1, "AC1009"); p(9, "$INSUNITS"); p(70, 4); p(0, "ENDSEC");
  p(0, "SECTION"); p(2, "TABLES"); p(0, "TABLE"); p(2, "LAYER"); p(70, LAYERS.length);
  for (const [n, c] of LAYERS) { p(0, "LAYER"); p(2, n); p(70, 0); p(62, c); p(6, "CONTINUOUS"); }
  p(0, "ENDTAB"); p(0, "ENDSEC"); p(0, "SECTION"); p(2, "ENTITIES");

  rect("SLD-TITLEBLOCK", 5, 5, 410, 287);
  const shown = Math.min(6, plan.strings);
  for (let s = 0; s < shown; s++) {
    const conn = plan.connections[s]; if (!conn) continue;
    const y = 250 - s * 27;
    block(15, y - 18, 65, 22, `PV S${s + 1}`, [`${conn.panels} x ${d.panelW} Wp`, `Inv ${conn.inverter} / MPPT ${conn.mppt}`]);
    ln("SLD-POWER-DC", 80, y - 7, 94, y - 7); ln("SLD-POWER-DC", 94, y - 7, 94, 200);
  }
  if (plan.strings > shown) tx("SLD-ANNOTATIONS", 15, 70, 3, `+${plan.strings - shown} Str`);
  if (q.dc.length) { block(102, 172, 76, 85, "DC Protection Board", q.dcRows); ln("SLD-POWER-DC", 94, 200, 102, 200); ln("SLD-POWER-DC", 178, 200, 190, 200); }
  else ln("SLD-POWER-DC", 94, 200, 190, 200);
  block(190, 170, 85, 87, q.inverterTitle, q.inverterRows);
  if (items.battery && d.batCount) { block(102, 60, 85, Math.max(55, 18 + q.batteryRows.length * 5), q.batteryTitle, q.batteryRows); ln("SLD-POWER-DC", 187, 87, 225, 87); ln("SLD-POWER-DC", 225, 87, 225, 170); }
  ln("SLD-POWER-AC", 275, 220, 286, 220);
  if (q.ac.length) block(286, 185, 70, 65, "AC Protection Board", q.acRows);
  else if (q.gridRows.length) block(286, 185, 70, 65, "AC Protection Grid", q.gridRows);
  ln("SLD-POWER-AC", q.ac.length ? 356 : 286, 220, 375, 220);
  for (const [x1, y1, x2, y2] of gridSymbol(392, 0, 0.45)) ln("SLD-SYMBOLS", x1, 247 - y1, x2, 247 - y2);
  tx("SLD-ANNOTATIONS", 384, 205, 4, "Grid");
  ln("SLD-POWER-AC", 275, 180, 282, 180); ln("SLD-POWER-AC", 282, 180, 282, 120); if (q.epsRows.length) { ln("SLD-POWER-AC", 282, 120, 300, 120); block(300, 97, 60, 45, "EPS Backup Board", q.epsRows); ln("SLD-POWER-AC", 360, 120, 376, 120); } else ln("SLD-POWER-AC", 282, 120, 376, 120);
  for (const [x1, y1, x2, y2] of loadSymbol(392, 0, 0.45)) ln("SLD-SYMBOLS", x1, 138 - y1, x2, 138 - y2);
  tx("SLD-ANNOTATIONS", 384, 98, 4, "Load");
  if (q.grounded) { ln("SLD-EARTHING", 20, 43, 405, 43); tx("SLD-EARTHING", 20, 46, 3, "PE"); if (q.cables.peSub) tx("SLD-ANNOTATIONS", 40, 46, 2.2, `Sub: ${q.cables.peSub}`); if (q.cables.peMain) tx("SLD-ANNOTATIONS", 330, 46, 2.2, `Main: ${q.cables.peMain}`); }
  tx("SLD-ANNOTATIONS", 84, 203, 2, q.cables.pv); tx("SLD-ANNOTATIONS", 277, 183, 2, q.cables.eps);
  tx("SLD-ANNOTATIONS", 190, 265, 2.6, "Used / Limit | ~ Calculated | - Unspecified");
  tx("SLD-TITLEBLOCK", 12, 15, 4, `ACTES - SINGLE LINE DIAGRAM - ${name}`);
  tx("SLD-TITLEBLOCK", 12, 9, 2.6, `${d.kwp.toFixed(2)} kWp | ${d.panels} panels | ${d.strings} strings`);
  p(0, "ENDSEC"); p(0, "EOF");
  return o.join("\n");
}
