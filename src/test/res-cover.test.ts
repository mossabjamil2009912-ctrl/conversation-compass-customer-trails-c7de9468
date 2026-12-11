import { describe, it, expect } from "vitest";
import { resOptions } from "@/components/QuoteBuilder";

const need = (bill: number) => bill / 290 / 28;
describe("residential pick never drops to a smaller system for a bigger bill", () => {
  it("300,000 picks the 8 kW system with 9 panels", () => {
    const p = resOptions(need(300000))[0]!;
    expect(p.group).toMatch(/^إنفرتر 8 /);
    expect(p.panels).toBe(9);
  });
  it("250,000 stays on 8 kW", () => {
    expect(resOptions(need(250000))[0]!.group).toMatch(/^إنفرتر 8 /);
  });
});
