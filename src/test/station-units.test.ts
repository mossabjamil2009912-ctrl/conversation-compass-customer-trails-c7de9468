import { describe, expect, it } from "vitest";
import { stationText, stationValue } from "@/components/monitoring/station/station-units";

describe("station mega-unit display", () => {
  it("converts power at one megawatt and above", () => {
    expect(stationText(999, "kW")).toBe("999 kW");
    expect(stationText(1000, "kW")).toBe("1 MW");
    expect(stationText(1250, "kW")).toBe("1.25 MW");
    expect(stationText(-1250, "kW")).toBe("-1.25 MW");
  });
  it("converts energy to MWh rather than MW", () => {
    expect(stationValue(1250, "kWh", 0)).toEqual({ v: "1.25", u: "MWh" });
    expect(stationText(999, "kWh")).toBe("999 kWh");
    expect(stationText(1000, "kWh")).toBe("1 MWh");
  });
  it("converts installed peak capacity to MWp", () => {
    expect(stationText(1250, "kWp")).toBe("1.25 MWp");
  });
  it("does not convert percentages, currency or unavailable values", () => {
    expect(stationText(1000, "%")).toBe("1,000 %");
    expect(stationText(1250, "USD")).toBe("1,250 USD");
    for (const n of [null, undefined, NaN, Infinity]) expect(stationText(n, "kWh")).toBe("—");
    expect(stationText(0, "kW")).toBe("0 kW");
  });
});
