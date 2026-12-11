import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULAS as D } from "@/lib/formulas";
import { feasiblePanels, type InvSpec } from "@/lib/sizing";

const inv: InvSpec = { key: "INV_TEST_8K_1P", name: "test", kw: 8, hv: false, three: false, price: 1 };
describe("panel count rounds up to full coverage when no string is added", () => {
  it("7.26 exact panels → 8 panels in the same single string", () => {
    const f = { ...D, pvLimits: {}, pvMax: { ...D.pvMax, INV_TEST_8K_1P: 10 } };
    expect(feasiblePanels(7, inv, 1, f, 7.26)).toMatchObject({ panels: 8, strings: 1 });
  });
  it("keeps 9 when rounding up to 10 would need a second string", () => {
    const f = { ...D, pvLimits: {}, pvMax: { ...D.pvMax, INV_TEST_8K_1P: 10 } };
    expect(feasiblePanels(9, inv, 1, f, 9.3)).toMatchObject({ panels: 9, strings: 1 });
  });
});
