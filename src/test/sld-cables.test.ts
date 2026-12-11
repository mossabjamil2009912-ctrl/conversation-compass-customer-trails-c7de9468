import { describe, expect, it } from "vitest";
import { cableSection, sldCables } from "@/lib/sld-data";

describe("SLD cable sections", () => {
  it("reads cores × mm² in both name orders", () => {
    expect(cableSection("كابل تيار متردد AC نحاس 4×16 مم")).toEqual({ cores: 4, mm2: 16 });
    expect(cableSection("كابل تيار متردد AC نحاس فلكس 2.5*2  مم")).toEqual({ cores: 2, mm2: 2.5 });
    expect(cableSection("كابل نحاس مجلفن 1500 فولت مفرد 6 مم")).toEqual({ cores: 1, mm2: 6 });
  });
  it("uses quoted cables for PV, EPS and earthing", () => {
    const c = sldCables([
      { key: "cable_cu_1500v_10mm", category: "cables", name: "كابل نحاس مجلفن 1500 فولت مفرد 10 مم", qty: 100 },
      { key: "AC_CABLE_4x35", category: "ac_cables", name: "كابل تيار متردد AC نحاس 4×35 مم", qty: 10 },
      { key: "EXT_GND_CABLE_16", category: "grounding", name: "كابل تأريض 1×16", qty: 1 },
      { key: "EXT_GND_CABLE_10", category: "grounding", name: "كابل تأريض 1×10", qty: 1 },
    ], 14, 80, true);
    expect(c).toEqual({ pv: "PV 1×10 mm²", eps: "AC 4×35 mm²", peSub: "PE 1×10 mm²", peMain: "PE 1×16 mm²" });
  });
  it("calculates PV/EPS when not quoted and never invents earthing", () => {
    const c = sldCables([], 14, 80, true);
    expect(c.pv).toBe("PV 1×6 mm² ~");
    expect(c.eps).toBe("AC 4×25 mm² ~");
    expect(c.peSub).toBeUndefined();
    expect(c.peMain).toBeUndefined();
  });
});
