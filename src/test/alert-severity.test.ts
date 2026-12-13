import { describe, expect, it } from "vitest";
import { isCriticalAlert } from "@/lib/telemetry/alerts";
import { criticalSmsKind } from "@/lib/telemetry/customer-sms";
describe("alert severity", () => {
  it("system-stopping alerts are red and send SMS", () => { for (const k of ["fault", "offline"] as const) { expect(isCriticalAlert(k)).toBe(true); expect(criticalSmsKind(k)).toBe(true); } });
  it("minor alerts are orange and send nothing", () => { for (const k of ["low_output", "battery_upgrade"] as const) { expect(isCriticalAlert(k)).toBe(false); expect(criticalSmsKind(k)).toBe(false); } });
});
