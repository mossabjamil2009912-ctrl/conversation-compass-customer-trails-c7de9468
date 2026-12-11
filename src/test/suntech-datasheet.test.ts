import { describe, it, expect } from "vitest";
import { PANEL } from "@/lib/sld-calc";
import { BOT_PRESETS } from "@/lib/bot-presets";

describe("Suntech datasheets", () => {
  it("720W SLD values follow STP720S-D66/Nsh+ STC", () => {
    expect(PANEL).toMatchObject({ w: 720, vmp: 40.45, imp: 17.81 });
  });
  it("595W efficiency is 23.0% in ready-made systems", () => {
    const specs = BOT_PRESETS.flatMap((p) => p.lines).filter((l) => /595 وات/.test(l.name)).flatMap((l) => l.specs);
    expect(specs.some((s) => s.includes("23.0%"))).toBe(true);
    expect(specs.some((s) => s.includes("23.1%"))).toBe(false);
  });
});
