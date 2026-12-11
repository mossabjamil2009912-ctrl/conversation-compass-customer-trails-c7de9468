import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULAS, mergeFormulas } from "@/lib/formulas";
import { storageParts } from "@/lib/storage";
import { explainEquations } from "@/lib/equation-details";

const workflow: { nodes: { name: string; parameters: { jsCode?: string } }[] } = JSON.parse(
  readFileSync("n8n/actes-whatsapp-bot-v35--0XTNcO8mFT8cXsEB.json", "utf8"),
);
const code = workflow.nodes.find((n) => n.name === "State Machine")?.parameters.jsCode;
if (!code) throw new Error("Missing State Machine");
const start = code.indexOf("function szStorF()");
const end = code.indexOf("function szStorCap()", start);
if (start < 0 || end < 0) throw new Error("Missing bot storage defaults");
const bot = new Function("ACTES_F", `${code.slice(start, end)}; return szStorF();`) as
  (f: { m1dKwh?: number }) => { m1d: number; m1dMin: number; m1dMaxB: number; reef: number; reefMin: number; reefMaxB: number };

describe("Pylontech exact-model datasheet calculations", () => {
  it("M1D uses the documented 57.6 V × 314 Ah energy, not an upward rounded capacity", () => {
    expect(DEFAULT_FORMULAS.m1dKwh).toBe(18.0864);
    expect(bot({}).m1d).toBe(18.0864);
    expect(storageParts("m1d", 108.5184)?.[0]).toEqual(["BAT_PYLON_M1D_18K", 6]);
    expect(storageParts("m1d", 108.53)?.[0]).toEqual(["BAT_PYLON_M1D_18K", 7]);
  });
  it("M1D retains the matched 6–15 units per controller", () => {
    expect([DEFAULT_FORMULAS.m1dMinBat, DEFAULT_FORMULAS.m1dMaxBat]).toEqual([6, 15]);
    expect([bot({}).m1dMin, bot({}).m1dMaxB]).toEqual([6, 15]);
  });
  it("ReefMagic retains 7.5 kWh and 2–10 modules per tower", () => {
    expect([DEFAULT_FORMULAS.reefKwh, DEFAULT_FORMULAS.reefMinBat, DEFAULT_FORMULAS.reefMaxBat]).toEqual([7.5, 2, 10]);
    expect([bot({}).reef, bot({}).reefMin, bot({}).reefMaxB]).toEqual([7.5, 2, 10]);
    expect(storageParts("reef", 75)).toEqual([["BAT_PYLON_REEFMAGIC_7_5K", 10], ["CTRL_REEFMAGIC", 1]]);
  });
  it("reports the actual 16.1 kWh Fidus Plus energy without changing quote quantities", () => {
    const item = { key: "BAT_FIDUS_16K", name: "Fidus Battery Plus", category: "batteries", unit: "حبة", price: 1 };
    const details = explainEquations([{ ...item, qty: 3 }], [item], { need: 80, nightPct: 50 });
    const storage = details.find((row) => row.storage)?.storage;
    expect(storage?.qty).toBe(3);
    expect(storage?.unitKwh).toBe(16.1);
    expect(storage?.totalKwh).toBeCloseTo(48.3);
    expect(DEFAULT_FORMULAS.batKwh).toBe(16);
    expect(DEFAULT_FORMULAS.dod).toBe(0.9);
  });
  it("preserves staff overrides in app and bot", () => {
    expect(mergeFormulas({ m1dKwh: 18 }).m1dKwh).toBe(18);
    expect(bot({ m1dKwh: 18 }).m1d).toBe(18);
  });
});