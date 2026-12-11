import { describe, it, expect } from "vitest";
import { waqf, spokenText, pickMaleVoice } from "@/lib/speech-voice";
describe("speech voice", () => {
  it("ends Arabic words with sukun", () => {
    expect(waqf("قدرةٌ كبيرةً")).toBe("قدرةْ كبيرةْ");
  });
  it("speaks units in Arabic", () => {
    expect(spokenText("**16kWh**")).toContain("16 كِيلُووَاطْ سَاعَةْ");
  });
  it("prefers a male Arabic voice", () => {
    const v = [{ name: "Laila", lang: "ar-SA" }, { name: "Tariq", lang: "ar-SA" }];
    expect(pickMaleVoice(v).voice?.name).toBe("Tariq");
  });
});
