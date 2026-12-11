import { expect, it } from "vitest";
import { criticalSmsKind, weeklyMeasurements, weeklySmsBody, weekWindow } from "@/lib/telemetry/customer-sms";
it("critical messages include inverter faults", () => expect(criticalSmsKind("fault")).toBe(true));
it("critical messages include lost connection", () => expect(criticalSmsKind("offline")).toBe(true));
it("performance advice is not a critical SMS", () => expect(criticalSmsKind("low_output")).toBe(false));
it("weekly report contains exactly seven completed Yemen days", () => expect(weekWindow(new Date("2026-12-11T05:00:00Z"))).toEqual({ start: "2026-12-04", end: "2026-12-11" }));
it("weekly energy uses measured daily maxima rather than integrating power or summing counters", () => {
 expect(weeklyMeasurements([{ ts: "2026-12-04T08:00:00Z", day_pv_kwh: 4, pv_kw: 10 }, { ts: "2026-12-04T16:00:00Z", day_pv_kwh: 12, pv_kw: 2 }, { ts: "2026-12-05T08:00:00Z", day_pv_kwh: null, pv_kw: 20 }], "2026-12-04", "2026-12-11")).toEqual({ days: [{ day: "2026-12-04", kwh: 12 }], totalKwh: 12, peakKw: 20, measuredDays: 1 });
});
it("missing measurements remain unknown instead of zero", () => expect(weeklyMeasurements([], "2026-12-04", "2026-12-11").totalKwh).toBeNull());
it("report SMS carries one actual app link and fits two Arabic SMS parts", () => {
 const body = weeklySmsBody("0123456789abcdef0123456789abcdef");
 expect(body.match(/https:\/\//g)).toHaveLength(1);
 expect(body).toContain("/r/0123456789abcdef0123456789abcdef");
 expect(body.length).toBeLessThanOrEqual(134);
});
