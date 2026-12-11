import { describe, it, expect } from "vitest";
import { adjustNeed, adjustNightPct } from "@/lib/existing-source";

const prev = (o = {}) => ({ kind: "prev" as const, sys: { panelW: 500, panels: 10, invKw: 5, invs: 1, batKwh: 0, bats: 0, ...o } });

describe("existing source", () => {
  it("50% replacement halves the need", () => expect(adjustNeed(40, { kind: "gen", pct: 50 }, 5)).toBe(20));
  it("full replacement keeps the need", () => expect(adjustNeed(40, { kind: "gen", pct: 100 }, 5)).toBe(40));
  it("previous system output is subtracted", () => expect(adjustNeed(40, prev(), 5)).toBe(15)); // 5 kWp × 5h = 25
  it("need never goes below zero", () => expect(adjustNeed(10, prev(), 5)).toBe(0));
  it("previous batteries reduce the night share", () => expect(adjustNightPct(20, 50, prev({ batKwh: 5, bats: 1 }))).toBe(25));
});
