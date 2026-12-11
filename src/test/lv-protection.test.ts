import { describe, expect, it } from "vitest";
import { lvProtectionSwap } from "@/lib/lv-battery";

describe("6.2 kW lithium stand protection swap", () => {
  it("swaps the 6.2 kW preset AC panel for UF5000 and restores it for Fidus Pro", () => {
    const lines = [{ key: "INV_LIPOWER_6_2K", qty: 1 }];
    expect(lvProtectionSwap(lines, "uf")).toEqual({ from: "ac_01", to: "STAND_LITHIUM_6K" });
    expect(lvProtectionSwap(lines, "fp")).toEqual({ from: "STAND_LITHIUM_6K", to: "ac_01" });
  });

  it.each([8, 12, 16, 20])("does not swap protection for a %i kW inverter", (kw) => {
    const lines = [{ key: `INV_DEYE_${kw}K_1P`, qty: 1 }, { key: "ac_01", qty: 1 }];
    expect(lvProtectionSwap(lines, "uf")).toBeNull();
    expect(lvProtectionSwap(lines, "fp")).toBeNull();
  });

  it("does not enable the stand with absent or mixed inverter equipment", () => {
    expect(lvProtectionSwap([], "uf")).toBeNull();
    expect(lvProtectionSwap([{ key: "INV_LIPOWER_6_2K", qty: 0 }], "uf")).toBeNull();
    expect(lvProtectionSwap([{ key: "INV_LIPOWER_6_2K", qty: 1 }, { key: "INV_DEYE_8K_1P", qty: 1 }], "uf")).toBeNull();
  });
});