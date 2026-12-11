import { describe, expect, it } from "vitest";
import { manualDaily, manualLines, manualValid, panelWatt } from "@/lib/manual-system";

const base = { panel: { key: "P", qty: 10 }, inverter: { key: "I", qty: 2 } };
describe("manual system", () => {
  it("batteries are optional", () => {
    expect(manualValid({ ...base, battery: null })).toBe(true);
    expect(manualLines({ ...base, battery: null })).toEqual([["P", 10], ["I", 2]]);
  });
  it("includes chosen batteries with their count", () => {
    expect(manualLines({ ...base, battery: { key: "B", qty: 4 } })).toEqual([["P", 10], ["I", 2], ["B", 4]]);
  });
  it("needs panels and inverters with whole counts", () => {
    expect(manualValid({ panel: { key: "", qty: 10 }, inverter: { key: "I", qty: 1 }, battery: null })).toBe(false);
    expect(manualValid({ panel: { key: "P", qty: 0 }, inverter: { key: "I", qty: 1 }, battery: null })).toBe(false);
    expect(manualValid({ ...base, battery: { key: "B", qty: 0 } })).toBe(false);
  });
  it("accepts open counts above 60 for panels, inverters and batteries", () => {
    const big = { panel: { key: "P", qty: 250 }, inverter: { key: "I", qty: 8 } };
    expect(manualValid({ ...big, battery: { key: "B", qty: 40 } })).toBe(true);
    expect(manualLines({ ...big, battery: { key: "B", qty: 40 } })).toEqual([["P", 250], ["I", 8], ["B", 40]]);
    expect(manualValid({ ...big, battery: { key: "B", qty: 120 } })).toBe(true);
  });
  it("estimates daily kWh from panels", () => {
    expect(panelWatt("لوح شمسي 620W", 550)).toBe(620);
    expect(panelWatt("لوح", 550)).toBe(550);
    expect(manualDaily(10, 600, 5)).toBe(30);
  });
});
