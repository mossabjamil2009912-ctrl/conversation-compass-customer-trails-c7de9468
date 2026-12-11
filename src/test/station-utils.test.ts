import { describe, expect, it } from "vitest";
import { alarmAr, shiftDate, stationAddress, batteryBand, flowDirection, flowDuration, flowSummary, isYemenNight, type FlowReadings } from "@/components/monitoring/station/station-utils";

describe("owner-confirmed station location", () => {
  it("uses the approved Saawan–Sanaa site for Zhamran even without a live address", () => {
    expect(stationAddress("667af24a-6de6-4916-88fc-b1447798adec", "Sana'a Governorate")).toBe("سعوان - صنعاء");
    expect(stationAddress("667af24a-6de6-4916-88fc-b1447798adec", "")).toBe("سعوان - صنعاء");
  });
  it("does not give another station Zhamran's location", () => {
    expect(stationAddress("other", "عدن")).toBe("عدن");
    expect(stationAddress("other", null)).toBe("—");
  });
});

describe("station chart dates", () => {
  it("moves across month and year boundaries", () => {
    expect(shiftDate("day", "2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDate("month", "2026-01", -1)).toBe("2025-12");
    expect(shiftDate("year", "2026", 1)).toBe("2027");
  });
  it("translates Solis alarms to Arabic", () => {
    expect(alarmAr("Gen-Start-Fail")).toContain("فشل تشغيل المولد");
  });
});

const reading: FlowReadings = { pvKw: 0, loadKw: 23.4, batteryKw: -23.9, gridKw: 0, genKw: 0, soc: 33 };
describe("measured energy flow", () => {
  it("uses negative Solis battery power as discharge", () => {
    expect(flowDirection("battery", -23.9)).toBe(-1);
    expect(flowDirection("battery", 23.9)).toBe(1);
    const s = flowSummary(reading);
    expect(s.sources).toEqual([{ key: "battery", label: "البطارية", kw: 23.9, percent: 100 }]);
  });
  it("calculates source input shares without allocating charging power to loads", () => {
    const s = flowSummary({ ...reading, pvKw: 40, batteryKw: 10, gridKw: -10 });
    expect(s.charging).toBe(true);
    expect(s.sources.map(x => [x.key, x.kw, x.percent])).toEqual([["solar", 40, 80], ["grid", 10, 20]]);
  });
  it("uses negative Solis grid power as purchase and positive as export", () => {
    expect(flowDirection("grid", -5)).toBe(1);
    expect(flowDirection("grid", 5)).toBe(-1);
    expect(flowSummary({ ...reading, batteryKw: 0, gridKw: -23.4 }).sources.map(x => [x.key, x.percent])).toEqual([["grid", 100]]);
    expect(flowSummary({ ...reading, pvKw: 30, batteryKw: 0, gridKw: 6.6 }).sources.map(x => x.key)).toEqual(["solar"]);
  });
  it("does not invent sources or percentages when a required reading is missing", () => {
    for (const key of ["pvKw", "loadKw", "batteryKw", "gridKw"] as const) {
      const s = flowSummary({ ...reading, [key]: null });
      expect(s.known).toBe(false);
      expect(s.sources).toEqual([]);
      expect(flowDirection("battery", null)).toBe(0);
    }
  });
  it("includes measured generator input only", () => {
    expect(flowSummary({ ...reading, batteryKw: 0, genKw: 23.4 }).sources.map(x => [x.key, x.kw])).toEqual([["gen", 23.4]]);
  });
  it("uses green above 50%, amber from 20–50%, red below 20%, and unknown when absent", () => {
    expect(batteryBand(51)).toBe("good");
    expect(batteryBand(50)).toBe("warning");
    expect(batteryBand(33)).toBe("warning");
    expect(batteryBand(20)).toBe("warning");
    expect(batteryBand(19)).toBe("low");
    expect(batteryBand(null)).toBe("unknown");
  });
  it("switches the night label at 18:00 and 06:00 in Asia/Aden", () => {
    expect(isYemenNight(new Date("2026-12-11T14:59:00Z"))).toBe(false);
    expect(isYemenNight(new Date("2026-12-11T15:00:00Z"))).toBe(true);
    expect(isYemenNight(new Date("2026-12-12T02:59:00Z"))).toBe(true);
    expect(isYemenNight(new Date("2026-12-12T03:00:00Z"))).toBe(false);
  });
  it("increases particle speed with absolute measured power within bounded durations", () => {
    expect(flowDuration(100)).toBeLessThan(flowDuration(5));
    expect(flowDuration(-100)).toBe(flowDuration(100));
    expect(flowDuration(0)).toBe(2.8);
    expect(flowDuration(1000)).toBe(0.65);
  });
});
