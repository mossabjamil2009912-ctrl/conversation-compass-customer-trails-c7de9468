import { describe, expect, it } from "vitest";
import { batteryElectrical } from "@/lib/sld-data";
import { itemsFromLines, type QuoteLine } from "@/lib/report-items";

const battery: QuoteLine = { key: "BAT_HITHIUM_16K_HV", name: "بطارية هيثيوم", category: "batteries", qty: 4,
  specs: ["فولتية البطارية: 51.2 فولت", "عمق التفريغ: 95 %", "القدرة على التفريغ: 0.5C", "تيار الشحن والتفريغ القياسي للنظام: 157 أمبير؛ الحد الأقصى: 200 أمبير"] };
const controller: QuoteLine = { key: "ctrl_hithium_hv16", name: "كنترول", qty: 1 };
describe("SLD battery catalog electrical values", () => {
  it("uses module voltage and actual single-series bank voltage", () => {
    const q = batteryElectrical(itemsFromLines([battery, controller]), true);
    expect(q.nominal).toBe(51.2);
    expect(q.bankV).toBe(204.8);
  });
  it("does not multiply LV parallel battery voltage by quantity", () => {
    expect(batteryElectrical(itemsFromLines([battery]), false).bankV).toBe(51.2);
  });
  it("HV rack voltage = module voltage × modules in one rack", () => {
    expect(batteryElectrical(itemsFromLines([battery, controller]), true).bankV).toBe(204.8);
    const two = batteryElectrical(itemsFromLines([{ ...battery, qty: 32 }, { ...controller, qty: 2 }]), true);
    expect(two.bankV).toBe(819.2);
    expect(two.parallel).toBe(2);
  });
  it("uneven racks report both rack voltages", () => {
    const q = batteryElectrical(itemsFromLines([{ ...battery, qty: 41, specs: ["فولتية البطارية: 32 فولت"] }, { ...controller, qty: 2 }]), true);
    expect(q.perRack).toEqual([21, 20]);
    expect(q.bankVMax).toBe(672);
    expect(q.bankV).toBe(640);
  });
  it("HV without a quoted controller keeps rack voltage unknown", () => {
    expect(batteryElectrical(itemsFromLines([battery]), true).bankV).toBeUndefined();
  });
  it("LV keeps one voltage and reports the module count for total current", () => {
    const q = batteryElectrical(itemsFromLines([battery]), false);
    expect(q.bankV).toBe(51.2);
    expect(q.count! * q.chargeA!).toBe(628);
  });
  it("uses actual catalog DoD rather than sizing DoD", () => {
    expect(batteryElectrical(itemsFromLines([battery]), true).dod).toBe(95);
    expect(batteryElectrical(itemsFromLines([{ ...battery, specs: [] }]), true).dod).toBeUndefined();
  });
  it("keeps standard and maximum currents distinct", () => {
    const q = batteryElectrical(itemsFromLines([battery]), true);
    expect(q.chargeA).toBe(157);
    expect(q.dischargeA).toBe(157);
    expect(q.maxA).toBe(200);
  });
  it("reads independent continuous charge/discharge currents", () => {
    const q = batteryElectrical(itemsFromLines([{ ...battery, specs: ["تيار الشحن / التفريغ المستمر : 188 / 200 أمبير"] }]), false);
    expect(q.chargeA).toBe(188);
    expect(q.dischargeA).toBe(200);
  });
  it("reads the discharge C-rate without guessing from hours", () => {
    expect(batteryElectrical(itemsFromLines([battery]), true).rate).toBe(0.5);
    expect(batteryElectrical(itemsFromLines([{ ...battery, specs: ["القدرة على التفريغ : ساعة واحدة"] }]), true).rate).toBeUndefined();
  });
  it("extracts module Ah and computes bank Ah across parallel racks (54 × Hithium in 4 racks)", () => {
    const hithium: QuoteLine = { ...battery, qty: 54, specs: ["فولتية البطارية: 51.2 فولت", "سعة الخلية: 314 أمبير ساعة"] };
    const q = batteryElectrical(itemsFromLines([hithium, { ...controller, qty: 4 }]), true);
    expect(q.racks).toBe(4);
    expect(q.perRack).toEqual([14, 13]);
    expect(q.bankV).toBe(665.6);
    expect(q.bankVMax).toBe(716.8);
    expect(q.moduleAh).toBe(314);
    expect(q.bankAh).toBe(1256);
  });
});