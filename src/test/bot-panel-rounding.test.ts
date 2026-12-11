import { describe, expect, it } from "vitest";
import workflow from "../../n8n/actes-whatsapp-bot-v35--0XTNcO8mFT8cXsEB.json";
import { DEFAULT_FORMULAS, type Formulas } from "@/lib/formulas";
import { panelsFor, unitsFor, type InvPick } from "@/lib/sizing";

describe("bot/app minimum-string panel rounding parity", () => {
  it("both apply nearest rounding, exact 90% coverage and real electrical limits", () => {
    const node = workflow.nodes.find((n) => typeof n.parameters.jsCode === "string" && n.parameters.jsCode.includes("function ACTES_PANEL_FORMULAS"));
    const code = node?.parameters.jsCode;
    if (typeof code !== "string") throw new Error("Missing bot rounding port");
    const start = code.indexOf("function ACTES_PANEL_FORMULAS");
    const end = code.indexOf("function szLvRatio", start);
    const panelsStart = code.indexOf("function szPanels(");
    const panelsEnd = code.indexOf("function szBatteries", panelsStart);
    if (end < start || panelsEnd < panelsStart) throw new Error("Missing sizing functions");
    const f = { ...DEFAULT_FORMULAS, sun: 5.5, coldFactor: 1, vmaxSingle: 425 };
    const inv: InvPick = { key: "INV_DEYE_8K_1P", kw: 8, price: 1080, cost: 1080, units: 1, name: "Deye 8", hv: false, three: false };
    const run = new Function("ACTES_F", "szF", "inv", "need", "load", `${code.slice(start, end)}; ${code.slice(panelsStart, panelsEnd)}; return { units: szUnits(inv,need,load), plan: szPanels(need,inv) };`);
    const cases: [Formulas, InvPick, number, number, number, number][] = [
      [DEFAULT_FORMULAS, inv, 9.21, 0, 9, 1],
      [DEFAULT_FORMULAS, inv, 10, 0, 9, 1],
      [DEFAULT_FORMULAS, inv, 10.01, 0, 11, 2],
      [DEFAULT_FORMULAS, inv, 10.5, 0, 11, 2],
      [f, inv, 8.88, 0, 8, 1],
      [f, inv, 8.9, 0, 10, 2],
      [f, inv, 10, 0, 10, 2],
      [DEFAULT_FORMULAS, { ...inv, key: "INV_DEYE_30K_3P_HV", kw: 30, hv: true, three: true }, 19, 0, 20, 2],
      [{ ...f, vmaxHV: 850 }, { ...inv, key: "INV_DEYE_30K_3P_HV", kw: 30, hv: true, three: true, units: 2 }, 11610 / 30 / 5.5 / 0.72, 0, 102, 6],
      [DEFAULT_FORMULAS, { ...inv, key: "INV_DEYE_12K_1P", kw: 12, units: 2 }, 19, 24, 18, 2],
    ];
    for (const [settings, pick, exact, load, expectedPanels, expectedStrings] of cases) {
      const need = exact * settings.panelW / 1000 * settings.sun;
      const result = run(settings, () => ({ ...settings, maxInv: settings.maxInverters }), pick, need, load);
      expect(result).toEqual({ units: unitsFor(pick, need, load, settings), plan: { panels: expectedPanels, strings: expectedStrings } });
      expect(result.plan).toEqual(panelsFor(need, pick, settings));
    }
  });
});