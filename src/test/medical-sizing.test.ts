import { describe, expect, it } from "vitest";
import { DEFAULT_MEDICAL, mergeMedical, sizeMedical } from "@/lib/medical-sizing";
import { mergeFormulas } from "@/lib/formulas";

describe("medical imaging sizing", () => {
  it("sizes one 1.5T MRI from its default loads", () => {
    const r = sizeMedical({ counts: { mri15: 1 }, extraKw: 0, outageHours: 8, goal: "full" });
    expect(r.peakKw).toBe(80);
    expect(r.inverterKw).toBe(100); // 80 × 1.25
    expect(r.dailyKwh).toBe(35 * 12 + 15 * 12);
    expect(r.backupKwh).toBe(35 * 8);
  });
  it("protection-only covers the standby load during outages without solar", () => {
    const r = sizeMedical({ counts: { mri15: 1 }, extraKw: 0, outageHours: 8, goal: "protect" });
    expect(r.solarKwh).toBe(0);
    expect(r.backupKwh).toBe(120);
  });
  it("uses device loads edited in the formulas", () => {
    const f = mergeFormulas({ medical: { devices: { mri15: { peak: 100 } } } });
    expect(f.medical.devices.mri15.peak).toBe(100);
    expect(f.medical.devices.mri15.standby).toBe(DEFAULT_MEDICAL.devices.mri15.standby);
    expect(sizeMedical({ counts: { mri15: 1 }, extraKw: 0, outageHours: 0, goal: "full" }, f.medical).peakKw).toBe(100);
    expect(mergeMedical({ safety: -1 }).safety).toBe(1.25);
  });
});
