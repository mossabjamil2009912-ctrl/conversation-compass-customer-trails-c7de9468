import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULAS } from "@/lib/formulas";

const workflow: { nodes: { name: string; parameters: { jsCode?: string } }[] } = JSON.parse(
  readFileSync("n8n/actes-whatsapp-bot-v35--0XTNcO8mFT8cXsEB.json", "utf8"),
);
const code = workflow.nodes.find((node) => node.name === "State Machine")?.parameters.jsCode;
if (!code) throw new Error("Missing bot State Machine");
const start = code.indexOf("function szF()");
const end = code.indexOf("function szCat()", start);
if (start < 0 || end < 0) throw new Error("Missing bot sizing defaults");
const getBotFormulas = new Function("ACTES_F", `${code.slice(start, end)}; return szF();`) as
  (settings: { pvMax?: Record<string, number> }) => { pvMax: Record<string, number> };

describe("app and bot use the same refreshed datasheet limits", () => {
  for (const [key, expected] of [
    ["INV_DEYE_16K_3P", 25.6],
    ["INV_DEYE_20K_3P", 32],
    ["INV_DEYE_30K_3P_HV", 48],
    ["INV_DEYE_50K_3P_HV", 80],
  ] as const) {
    it(`${key} defaults to ${expected} kWp in both app and bot`, () => {
      expect(getBotFormulas({}).pvMax[key]).toBe(expected);
      expect(DEFAULT_FORMULAS.pvMax[key]).toBe(expected);
    });
  }
  it("staff edits still override the defaults in the bot", () => {
    expect(getBotFormulas({ pvMax: { INV_DEYE_50K_3P_HV: 78 } }).pvMax["INV_DEYE_50K_3P_HV"]).toBe(78);
  });
});