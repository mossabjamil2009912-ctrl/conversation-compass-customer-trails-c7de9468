import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Item = { key: string; price: number; specs: string[] };
type BotRow = { items: [string, string, string[], ...unknown[]][] };
const items: Item[] = JSON.parse(readFileSync("data/backup/catalog_items.json", "utf8"));
const workflow: { nodes: { name: string; parameters: { jsCode?: string } }[] } = JSON.parse(
  readFileSync("n8n/actes-whatsapp-bot-v35--0XTNcO8mFT8cXsEB.json", "utf8"),
);
const code = workflow.nodes.find((n) => n.name === "State Machine")?.parameters.jsCode;
if (!code) throw new Error("Missing State Machine");
const table = code.match(/var RES_TABLE\s*=\s*(.+);/m)?.[1];
if (!table) throw new Error("Missing residential table");
const botRows = new Function("SUNTECH_720_NAME", "SUNTECH_720_SPECS", `return ${table};`)("panel", []) as BotRow[];
const numbers = (specs: string[], label: string) => {
  const line = specs.find((s) => s.startsWith(label));
  if (!line) throw new Error(`Missing ${label}`);
  return (line.slice(label.length).match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
};
function sources(key: string, botKey: string) {
  const item = items.find((r) => r.key === key);
  if (!item) throw new Error(`Missing ${key}`);
  const rows = botRows.flatMap((r) => r.items.filter((l) => l[0] === botKey));
  if (!rows.length) throw new Error(`Missing ${botKey}`);
  return [item.specs, ...rows.map((r) => r[2])];
}

describe("LiPower matched datasheet limits in catalog and bot", () => {
  it("2012EMH MPPT is 30–500V", () => {
    for (const specs of sources("INV_LIPOWER_1_6K", "inverter:1.6:1")) {
      expect(numbers(specs, "نطاق جهد MPPT:")).toEqual([30, 500]);
    }
  });
  it("BZ6248SMH MPPT is 60–500V", () => {
    for (const specs of sources("INV_LIPOWER_6_2K", "inverter:6.2:1")) {
      expect(numbers(specs, "نطاق جهد MPPT:")).toEqual([60, 500]);
    }
  });
  it("BZ6248SMH maximum conversion efficiency is 98%", () => {
    for (const specs of sources("INV_LIPOWER_6_2K", "inverter:6.2:1")) {
      expect(numbers(specs, "كفاءة التحويل DC/AC القصوى:")).toEqual([98]);
    }
  });
  it("2012EMH has no unsupported efficiency claim", () => {
    for (const specs of sources("INV_LIPOWER_1_6K", "inverter:1.6:1")) {
      expect(specs.filter((s) => /كفاءة|الكفاة|الكفاءة/.test(s))).toHaveLength(0);
    }
  });
  it("2012EMH PV, grid and total charge currents are 100, 60 and 100A", () => {
    for (const specs of sources("INV_LIPOWER_1_6K", "inverter:1.6:1")) {
      expect(numbers(specs, "أقصى تيار الشحن الشمسي:")).toEqual([100, 60, 100]);
    }
  });
  it("BZ6248SMH PV, grid and total charge currents are 120, 100 and 120A", () => {
    for (const specs of sources("INV_LIPOWER_6_2K", "inverter:6.2:1")) {
      expect(numbers(specs, "أقصى تيار الشحن الشمسي:")).toEqual([120, 100, 120]);
    }
  });
});