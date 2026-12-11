import { describe, it, expect } from "vitest";
import { reportItems } from "@/lib/report-items";
describe("reportItems", () => {
  it("8 kW system uses Deye inverter, Pylontech battery and the DC box from the quote", () => {
    const r = reportItems("طلب دراسة PVsyst – 8 كيلو — بطارية 16 كيلو — 8 ألواح 720W");
    expect(r.inverter?.brand).toBe("Deye");
    expect(r.inverter?.model).toBe("SUN-8K-SG02LP1-EU-AM2-P");
    expect(r.battery?.brand).toBe("Pylontech");
    expect(r.battery?.model).toBe("Fidus-FB-L-16-PRO");
    expect(r.dcBox).toContain("DC MCB 2P 1000V 32A");
  });
  it("1.6 kW system uses LeoPower inverter", () => {
    expect(reportItems("1.6 كيلو — بطارية 1.28 كيلو — 1 لوح 595W").inverter?.brand).toBe("LeoPower");
  });
});

import { itemsFromLines, modelFromSpecs } from "@/lib/report-items";
describe("itemsFromLines", () => {
  it("takes the model from a one-line spec and stops at Arabic text", () => {
    expect(modelFromSpecs(["الموديل: HM1D200FA (PowerCube-M1D-200) فولتية البطارية : 57.6 فولت"])).toBe("HM1D200FA (PowerCube-M1D-200)");
  });
  it("names inverter and battery with summed quantities", () => {
    const r = itemsFromLines([
      { name: "إنفرتر دايا 8 كيلو", qty: 2, category: "inverters", specs: ["الموديل: SUN-8K-SG02LP1 الجهد 48"] },
      { name: "بطارية بايلونتك 5 كيلو", qty: 3, category: "batteries", specs: [] },
    ]);
    expect(r.inverter).toMatchObject({ brand: "Deye", model: "SUN-8K-SG02LP1", qty: 2 });
    expect(r.battery?.brand).toBe("Pylontech"); expect(r.battery?.qty).toBe(3);
  });
  it("recognizes Solis with Arabic spelling سوليس and extracts the model", () => {
    const r = itemsFromLines([
      { name: "إنفرتر سوليس هايبرد 125 كيلو وات 3 فاز جهد عالي", qty: 4, category: "inverters", specs: ["الموديل: S6-EH3P125K10-NV-YD-H"] },
    ]);
    expect(r.inverter).toMatchObject({ brand: "Solis", model: "S6-EH3P125K10-NV-YD-H", qty: 4 });
  });
});
