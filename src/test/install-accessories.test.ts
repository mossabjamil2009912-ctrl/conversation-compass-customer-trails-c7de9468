import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { applyAutoRules, accessoriesMultiplier, type CatItem, type QLine } from "@/lib/auto-rules";

const items = JSON.parse(readFileSync("data/backup/catalog_items.json", "utf8")) as CatItem[];
const workflow = JSON.parse(readFileSync("n8n/actes-whatsapp-bot-v35--0XTNcO8mFT8cXsEB.json", "utf8")) as { nodes: { name: string; parameters: { jsCode?: string } }[] };
const code = workflow.nodes.find((n) => n.name === "State Machine")?.parameters.jsCode ?? "";
const start = code.indexOf("function ACTES_AUTO_ADD");
const end = code.indexOf("\n}", start) + 2;
if (start < 0 || end <= start) throw new Error("Missing bot auto-add function");
const source = code.slice(start, end);
const cat = Object.fromEntries(items.filter((i) => i.active && i.kind === "item").map((i) => [i.key, i]));
const rules = Object.fromEntries(items.filter((i) => i.active && Array.isArray(i.auto_rules) && i.auto_rules.length).map((i) => [i.key, i.auto_rules]));
const keys = new Set(["ITEM_MX0QIZVU", "ITEM_MX0QJQCR", "ITEM_MX0QLNRK", "ITEM_MX0QMIJG"]);
const line = (key: string, qty = 1): QLine => {
  const item = cat[key];
  if (!item) throw new Error(`Missing ${key}`);
  return { key, name: item.name, qty, unit: item.unit, price: Number(item.price), specs: [] };
};
const crm = (lines: QLine[]) => applyAutoRules(lines, items, (l) => l.key, "com").filter((l) => keys.has(l.key));
const bot = (lines: QLine[]): QLine[] => runInNewContext(`${source}\nACTES_AUTO_ADD(list)`, {
  list: lines.map((l) => ({ ...l, cat_key: l.key })),
  $getWorkflowStaticData: () => ({ actesCatalog: { ITEMS: cat, AUTO_RULES: rules } }),
  actesLiveKey: (l: QLine) => l.key,
}).filter((l: QLine) => keys.has(l.key));

it("has no accessories multiplier without inverters", () => {
  expect(accessoriesMultiplier(0)).toBe(0);
});
for (const [name, run] of [["CRM", crm], ["bot", bot]] as const) {
  describe(`${name} installation accessories`, () => {
    it.each([[1, 200], [2, 350], [3, 550], [4, 700], [5, 900], [6, 1050]])("200 base with %i inverters costs %i", (qty, total) => {
      const out = run([line("INV_DEYE_50K_3P_HV", qty)]);
      expect(out).toHaveLength(1);
      expect(out[0]?.price).toBe(200);
      expect(out.reduce((s, l) => s + l.qty * l.price, 0)).toBe(total);
    });
    it.each([["INV_DEYE_8K_1P", 50, 175], ["INV_DEYE_30K_3P_HV", 100, 350], ["INV_DEYE_80K_3P_HV", 300, 1050]])("preserves %s base price %i", (key, price, total) => {
      const out = run([line(key, 4)]);
      expect(out).toHaveLength(1);
      expect(out[0]?.price).toBe(price);
      expect(out.reduce((s, l) => s + l.qty * l.price, 0)).toBe(total);
    });
    it("combines matching quantities across separate lines", () => {
      expect(run([line("INV_DEYE_50K_3P_HV", 2), line("INV_DEYE_50K_3P_HV", 2)])[0]?.qty).toBe(3.5);
    });
    it("counts only matching inverters for each price band", () => {
      const out = run([line("INV_DEYE_50K_3P_HV", 2), line("INV_DEYE_8K_1P", 3)]);
      expect(out).toHaveLength(2);
      expect(out.find((l) => l.price === 200)?.qty).toBe(1.75);
      expect(out.find((l) => l.price === 50)?.qty).toBe(2.75);
    });
    it("ignores zero-quantity inverter lines", () => {
      expect(run([line("INV_DEYE_50K_3P_HV", 0)])).toHaveLength(0);
    });
    it("preserves manually edited accessories", () => {
      const out = run([line("INV_DEYE_50K_3P_HV", 4), line("ITEM_MX0QLNRK", 2)]);
      expect(out).toHaveLength(1);
      expect(out[0]?.qty).toBe(2);
    });
    it("recalculates after inverter count changes", () => {
      expect(run([line("INV_DEYE_50K_3P_HV", 4)])[0]?.qty).toBe(3.5);
      expect(run([line("INV_DEYE_50K_3P_HV", 2)])[0]?.qty).toBe(1.75);
    });
  });
}