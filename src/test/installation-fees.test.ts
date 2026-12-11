import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { applyAutoRules, type CatItem, type QLine } from "@/lib/auto-rules";

const items = JSON.parse(readFileSync("data/backup/catalog_items.json", "utf8")) as CatItem[];
const workflow = JSON.parse(readFileSync("n8n/actes-whatsapp-bot-v35--0XTNcO8mFT8cXsEB.json", "utf8")) as { nodes: { name: string; parameters: { jsCode?: string } }[] };
const code = workflow.nodes.find((n) => n.name === "State Machine")?.parameters.jsCode ?? "";
const start = code.indexOf("function ACTES_AUTO_ADD");
const end = code.indexOf("\n}", start) + 2;
if (start < 0 || end < start) throw new Error("Missing bot auto-add function");
const source = code.slice(start, end);
const cat = Object.fromEntries(items.filter((i) => i.active && i.kind === "item").map((i) => [i.key, i]));
const rules = Object.fromEntries(items.filter((i) => i.active && Array.isArray(i.auto_rules) && i.auto_rules.length).map((i) => [i.key, i.auto_rules]));
const line = (key: string, qty = 1): QLine => {
  const item = cat[key];
  if (!item) throw new Error(`Missing ${key}`);
  return { key, name: item.name, qty, unit: item.unit, price: Number(item.price), specs: [] };
};
const feeKeys = new Set(["ITEM_MX0QT50C", "ITEM_MX0QUSEV", "ITEM_MX0QVPEE", "ITEM_MX0QXA53", "ITEM_MX0QXSZQ", "ITEM_MX0QYEK6", "ITEM_MX0QYUNA", "ITEM_MX0QZAR9", "ITEM_MX0QZNTX"]);
const crm = (lines: QLine[]) => applyAutoRules(lines, items, (l) => l.key, "com").filter((l) => feeKeys.has(l.key));
const bot = (lines: QLine[]): QLine[] => runInNewContext(`${source}\nACTES_AUTO_ADD(list)`, {
  list: lines.map((l) => ({ ...l, cat_key: l.key })),
  $getWorkflowStaticData: () => ({ actesCatalog: { ITEMS: cat, AUTO_RULES: rules } }),
  actesLiveKey: (l: QLine) => l.key,
}).filter((l: QLine) => feeKeys.has(l.key));

for (const [name, run] of [["CRM", crm], ["bot", bot]] as const) {
  describe(`${name} installation fees`, () => {
    it.each([[1, 100], [2, 150], [3, 225], [4, 300], [5, 375]])("8 kW no battery, %i inverters costs %i", (qty, total) => {
      const fees = run([line("INV_DEYE_8K_1P", qty)]);
      expect(fees).toHaveLength(1);
      expect(fees.reduce((s, l) => s + l.qty * l.price, 0)).toBe(total);
    });
    it.each(["BAT_UF5000", "BAT_HITHIUM_16K_LV", "BAT_FIDUS_PRO_5_12K"])("8 kW with %s costs 150 without duplicates", (key) => {
      const fees = run([line("INV_DEYE_8K_1P"), line(key, 2)]);
      expect(fees).toHaveLength(1);
      expect(fees[0]?.key).toBe("ITEM_MX0QUSEV");
      expect(fees[0]?.price).toBe(150);
      expect(fees[0]?.qty).toBe(1);
    });
    it.each([null, "BAT_UF5000", "BAT_HITHIUM_16K_LV"])("12 kW costs 200 with battery %s", (key) => {
      const fees = run([line("INV_DEYE_12K_1P"), ...(key ? [line(key)] : [])]);
      expect(fees).toHaveLength(1);
      expect(fees[0]?.price).toBe(200);
    });
    it.each([[1, 400], [2, 600], [3, 900], [4, 1200]])("30 kW, %i inverters costs %i", (qty, total) => {
      const fees = run([line("INV_DEYE_30K_3P_HV", qty)]);
      expect(fees.reduce((s, l) => s + l.qty * l.price, 0)).toBe(total);
    });
    it("adds quantities across separate same-capacity lines", () => {
      const fees = run([line("INV_DEYE_8K_1P", 2), line("INV_DEYE_8K_1P", 2)]);
      expect(fees).toHaveLength(1);
      expect(fees[0]?.qty).toBe(3);
    });
    it("ignores zero-quantity batteries", () => {
      expect(run([line("INV_DEYE_8K_1P"), line("BAT_UF5000", 0)])[0]?.price).toBe(100);
    });
  });
}