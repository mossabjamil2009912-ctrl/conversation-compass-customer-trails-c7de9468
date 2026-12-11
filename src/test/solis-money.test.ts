import { describe, expect, it } from "vitest";
import { money } from "@/lib/telemetry/solis.server";

describe("SolisCloud income units", () => {
  it("expands millions", () => expect(money(76.592, "M YER")).toBe(76_592_000));
  it("expands thousands", () => expect(money(4.3, "K YER")).toBeCloseTo(4300));
  it("keeps plain units and missing values", () => { expect(money(250, "YER")).toBe(250); expect(money(null, "YER")).toBeNull(); });
});
