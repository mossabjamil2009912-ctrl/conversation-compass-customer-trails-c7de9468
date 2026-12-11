import { describe, expect, it } from "vitest";
import { activeAlerts } from "@/lib/telemetry/alerts";

const day = (pvKwh: number, expectedKwh: number | null = 20, emptyAt: string | null = null) => ({ pvKwh, expectedKwh, emptyAt });
const noon = "2026-12-10T09:00:00Z"; // 12:00 Yemen

describe("monitoring alerts", () => {
  it("flags inverter faults", () => {
    expect(activeAlerts({ now: noon, lastSeen: noon, faults: ["F13"], days: [] }).has("fault")).toBe(true);
  });
  it("flags offline after more than 6 daylight hours only", () => {
    expect(activeAlerts({ now: noon, lastSeen: "2026-12-10T02:30:00Z", faults: [], days: [] }).has("offline")).toBe(true);
    expect(activeAlerts({ now: noon, lastSeen: "2026-12-10T03:30:00Z", faults: [], days: [] }).has("offline")).toBe(false);
    expect(activeAlerts({ now: "2026-12-10T20:00:00Z", lastSeen: "2026-12-10T05:00:00Z", faults: [], days: [] }).has("offline")).toBe(false);
  });
  it("flags low output after 3 days below 80% of expected", () => {
    expect(activeAlerts({ now: noon, lastSeen: noon, faults: [], days: [day(15), day(15), day(15)] }).has("low_output")).toBe(true);
    expect(activeAlerts({ now: noon, lastSeen: noon, faults: [], days: [day(15), day(17), day(15)] }).has("low_output")).toBe(false);
    expect(activeAlerts({ now: noon, lastSeen: noon, faults: [], days: [day(15), day(15)] }).has("low_output")).toBe(false);
  });
  it("suggests a battery upgrade after 5 nights empty before 10 pm", () => {
    const early = day(20, 20, "2026-12-09T17:00:00Z"); // 20:00 Yemen
    const late = day(20, 20, "2026-12-09T19:30:00Z"); // 22:30 Yemen
    expect(activeAlerts({ now: noon, lastSeen: noon, faults: [], days: [early, early, early, early, early] }).has("battery_upgrade")).toBe(true);
    expect(activeAlerts({ now: noon, lastSeen: noon, faults: [], days: [early, early, late, early, early] }).has("battery_upgrade")).toBe(false);
  });
});
