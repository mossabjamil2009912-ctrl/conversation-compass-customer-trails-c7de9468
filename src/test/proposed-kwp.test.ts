import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULAS as D } from "@/lib/formulas";
import { proposedPanels, proposedKwp } from "@/lib/sizing";

describe("proposed capacity (panels counted before inverters)", () => {
  it("HV 70.36 kWp need → 98 raw panels → 70.56 kWp before model-specific rounding", () => {
    const need = 70.36 * D.sun;
    expect(proposedPanels(need, true, D)).toBe(98);
    expect(proposedKwp(need, true, D)).toBeCloseTo(70.56, 2);
  });
});
