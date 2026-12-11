import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULAS, hvAccessories, mergeFormulas } from "@/lib/formulas";
import { storageParts } from "@/lib/storage";

const workflow: { nodes: { name: string; parameters: { jsCode?: string } }[] } = JSON.parse(
  readFileSync("n8n/actes-whatsapp-bot-v35--0XTNcO8mFT8cXsEB.json", "utf8"),
);
const code = workflow.nodes.find((n) => n.name === "State Machine")?.parameters.jsCode;
if (!code) throw new Error("Missing State Machine");
const start = code.indexOf("function szStorF()");
const end = code.indexOf("function szStorCap()", start);
if (start < 0 || end < 0) throw new Error("Missing storage defaults");
const botStorage = new Function("ACTES_F", `${code.slice(start, end)}; return szStorF();`) as
  (f: { cabKwh?: number }) => { cab: number };

describe("Hithium model-matched datasheets", () => {
  it("112C uses 112.5 kWh in both app and bot", () => {
    expect(DEFAULT_FORMULAS.cabKwh).toBe(112.5);
    expect(botStorage({}).cab).toBe(112.5);
  });
  it("two cabinets reach 225 kWh, retaining the configured 5 kWh tolerance", () => {
    expect(storageParts("cab112", 220)).toEqual([["CAB_HITHIUM_112", 2]]);
    expect(storageParts("cab112", 219)).toBeNull();
    expect(storageParts("cab112", 117.5)).toEqual([["CAB_HITHIUM_112", 1]]);
    expect(storageParts("cab112", 117.51)).toBeNull();
  });
  it("staff capacity edits still override defaults in app and bot", () => {
    expect(mergeFormulas({ cabKwh: 114 }).cabKwh).toBe(114);
    expect(botStorage({ cabKwh: 114 }).cab).toBe(114);
  });
  it("112S retains the confirmed minimum 4 and maximum 15 units per controller", () => {
    expect(DEFAULT_FORMULAS.hvMinBat).toBe(4);
    expect(DEFAULT_FORMULAS.hvBatPerBcu).toBe(15);
    expect(hvAccessories(4).bcu).toBe(1);
    expect(hvAccessories(15).bcu).toBe(1);
    expect(hvAccessories(16).bcu).toBe(2);
  });
  it("shared sizing capacity and design DoD are not silently changed for other brands", () => {
    expect(DEFAULT_FORMULAS.batKwh).toBe(16);
    expect(DEFAULT_FORMULAS.dod).toBe(0.9);
  });
});