import { expect, it } from "vitest";
import { deyeDeviceDay, deyeAlarm, deyeDevice, deyeEnergy, deyeFlow, deyeHistoryChart } from "@/lib/telemetry/deye-data";
it("maps measured Deye discharge and grid import to shared flow directions", () => {
  expect(deyeFlow({ batteryPower: 6450, wirePower: -2200 })).toEqual({ batteryKw: -6.45, gridKw: -2.2 });
  expect(deyeFlow({ batteryPower: -1000, wirePower: 0 })).toEqual({ batteryKw: 1, gridKw: 0 });
  expect(deyeFlow({})).toEqual({ batteryKw: null, gridKw: null });
});
it("preserves provider daily counters and measured zero without replacing absent values", () => {
  expect(deyeEnergy({ generationValue: 180.5, consumptionValue: 144.8, purchaseValue: 0, gridValue: 0, chargeValue: 109.4, dischargeValue: 86.2 })).toEqual({ dayKwh: 180.5, dayLoadKwh: 144.8, dayGridBuyKwh: 0, dayGridSellKwh: 0, dayBatChargeKwh: 109.4, dayBatDischargeKwh: 86.2 });
  expect(deyeEnergy(undefined).dayKwh).toBeNull();
});
it("uses provider samples and Yemen local time for history, not stored interpolations", () => {
  const p = deyeHistoryChart([{ timeStamp: 1796936700, generationPower: 0, consumptionPower: 5928, batteryPower: 6190, batterySOC: 75, wirePower: 0 }], "day")[0];
  expect(p).toMatchObject({ t: "00:05", pv: 0, load: 5.928, battery: -6.19, soc: 75, grid: 0 });
  expect(deyeHistoryChart([{ year: 2026, month: 12, generationValue: 4488.3, consumptionValue: 4286.9 }], "year")[0]).toMatchObject({ t: "2026-12", pv: 4488.3, load: 4286.9, grid: null, battery: null });
});
it("retains every raw device measurement and maps state without inventing capacity", () => {
  const d = deyeDevice({ deviceSn: "2503230861", deviceType: "INVERTER", connectStatus: 1 }, { deviceState: 2, dataList: [{ key: "BatteryVoltage", value: "531.2", unit: "V" }, { key: "BatteryPower", value: "6450", unit: "W" }, { key: "TotalSolarPower", value: "0", unit: "W" }, { key: "BatteryRatedCapacity", value: "245", unit: "AH" }] });
  expect(d.state).toBe(3); expect(d.powerKw).toBe(0); expect(d.battery?.kw).toBe(-6.45);
  expect(d.measurements).toHaveLength(4); expect(d.measurements?.[3]).toEqual({ key: "BatteryRatedCapacity", value: "245", unit: "AH" });
  expect(d.battery?.soc).toBeNull();
});

it("maps provider critical and resolved alarms without reopening them", () => {
  expect(deyeAlarm({ alertCode: "7", alertName: "F56 BAT1_VoltLow_Fault", deviceSn: "2503230861", level: 2, alertStartTime: 1794795694, status: 0 })).toMatchObject({ code: "7", level: 3, open: false });
  expect(deyeAlarm({ level: 1, status: 1 }).open).toBe(true);
});

it("uses only same-day measured inverter energy when station history lags", () => {
 const d = deyeDevice({deviceSn: "1",deviceType: "INVERTER"}, {collectionTime: 1797030985, dataList:[{key:"PVDailyPowerGenerationActive",value:"0",unit:"kWh"},{key:"DailyConsumption",value:"13.7",unit:"kWh"}]});
 expect(deyeDeviceDay([d], "2026-12-12")).toMatchObject({dayKwh:0,dayLoadKwh:13.7,dayBatDischargeKwh:null});
 expect(deyeDeviceDay([d], "2026-12-13").dayLoadKwh).toBeNull();
});
