import { describe, expect, it } from "vitest";
import { isEmptyEngineer, engineerStatusFor, restoreEngineerForm } from "@/lib/acts-adder";

describe("engineer add link", () => {
  it("refuses a completely empty engineer", () => {
    expect(isEmptyEngineer({ name: " ", services: [], projects: [] })).toBe(true);
  });
  it("saves with any single field filled (all fields optional)", () => {
    expect(isEmptyEngineer({ phone: "777123456" })).toBe(false);
    expect(isEmptyEngineer({ services: ["دعم Deye"] })).toBe(false);
    expect(isEmptyEngineer({ photo_url: "https://x.test/a.jpg" })).toBe(false);
  });
});

describe("engineer status by source", () => {
  it("dashboard additions are approved at once", () => { expect(engineerStatusFor("admin")).toBe("approved"); });
  it("join link and add link wait for review", () => {
    expect(engineerStatusFor("self")).toBe("pending");
    expect(engineerStatusFor("adder")).toBe("pending");
  });
});

describe("returning engineer registration", () => {
  const empty = { id: null as string | null, phone: "777123456", name: "", services: [] as string[] };
  const saved = { id: "saved-registration", phone: "777123456", name: "مهندس مسجل", services: ["تركيب"] };
  it("restores the previously saved fields even when a blank local draft already exists", () => {
    expect(restoreEngineerForm(saved, empty, empty)).toEqual(saved);
  });
  it("keeps additions to the same registration and its update ID", () => {
    expect(restoreEngineerForm(saved, { id: saved.id, services: ["تركيب", "صيانة"] }, empty)).toEqual({ ...saved, services: ["تركيب", "صيانة"] });
  });
  it("ignores a draft belonging to a different registration", () => {
    expect(restoreEngineerForm(saved, { id: "other", name: "مسودة قديمة" }, empty)).toEqual(saved);
  });
});
