import { describe, expect, it } from "vitest";
import { SYS_PICK, isSoon, soonNotice } from "@/lib/quote-systems";

describe("systems offered on the quote screen", () => {
  it("lists the five systems vertically in the owner's order and labels", () => {
    expect(SYS_PICK.map((s) => s.k)).toEqual(["res", "com", "ind", "agr", "med"]);
    expect(SYS_PICK.map((s) => s.label)).toEqual(["النظام السكني", "النظام التجاري", "النظام الصناعي", "النظام الزراعي", "النظام الصحي"]);
  });

  it("keeps the residential and commercial systems live", () => {
    expect(isSoon("res")).toBe(false);
    expect(isSoon("com")).toBe(false);
    expect(isSoon("med")).toBe(false);
  });

  it("opens the industrial and agricultural systems as under preparation", () => {
    expect(isSoon("ind")).toBe(true);
    expect(isSoon("agr")).toBe(true);
    const ind = soonNotice("ind");
    expect(ind.title).toBe("النظام الصناعي");
    expect(ind.status).toContain("قريباً");
    expect(ind.status).toContain("تحت الإعداد");
    expect(ind.body).toContain("770229994");
    expect(soonNotice("agr").title).toBe("النظام الزراعي");
  });
});
