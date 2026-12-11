import { describe, it, expect } from "vitest";
import { lvBatSizes } from "@/lib/lv-battery";

// User rule: capacity close to the need → 5.12 kWh; large need → 16 kWh; tie range → both.
describe("LV battery size rule (capacity C = night ÷ DoD)", () => {
  const forC = (c: number) => lvBatSizes(c, 1);
  it("C 20 → both offered: 4×5.12 (default) or 2×16", () => { const r = forC(20); expect(r.sizes).toEqual([5, 16]); expect(r.def).toBe(5); expect(r.count).toEqual({ 5: 4, 16: 2 }); });
  it("C 30 → 16 kWh only (2 batteries)", () => { const r = forC(30); expect(r.sizes).toEqual([16]); expect(r.count[16]).toBe(2); });
  it("C 15 → both: 1×16 or 3×5.12", () => { const r = forC(15); expect(r.sizes).toEqual([5, 16]); expect(r.count).toEqual({ 5: 3, 16: 1 }); });
  it("C 8 → both offered, default 2×5.12", () => { const r = forC(8); expect(r.sizes).toEqual([5, 16]); expect(r.def).toBe(5); });
  it("DoD is applied: night 17 at DoD 0.85 = C 20 → 4×5.12", () => expect(lvBatSizes(17, 0.85).count[5]).toBe(4));
  it("night 14.37 at DoD 0.95 → 3×5.12 or 1×16 (16 kWh shown)", () => { const r = lvBatSizes(14.37, 0.95); expect(r.sizes).toEqual([5, 16]); expect(r.count).toEqual({ 5: 3, 16: 1 }); });
  it("night 20.1 at DoD 0.95 → 16 kWh still offered", () => expect(lvBatSizes(20.1, 0.95).sizes).toContain(16));
});
