import { describe, expect, it } from "vitest";
import { parseCatalogRequest, pickCatalog } from "@/lib/catalog-pick";

const cats = [
  { id: "a", title: "محول سوليس الهجين S6-EH3P(29.9-50)K-H", keywords: "Solis" },
  { id: "b", title: "محول سوليس الهجين S6-EH3P(12-20)K-H", keywords: "Solis" },
  { id: "c", title: "دليل تشغيل محول سوليس الهجين S6-EH3P(29.9-50)K-H-AU", keywords: "Solis" },
  { id: "d", title: "دليل تشغيل نظام تخزين الطاقة بايلونتك", keywords: "Solis S6-EH3P, 50K" },
];

describe("catalog pick", () => {
  it("parses brand and power", () => {
    expect(parseCatalogRequest("ارسلي كتالوج سوليس ٥٠")).toEqual({ brand: "solis", kw: 50 });
  });
  it("Solis 50 returns only the Solis catalog that includes 50", () => {
    const r = pickCatalog(cats, "solis", 50);
    expect(r.kind === "one" && r.cat.id).toBe("a");
  });
  it("asks for power when brand has several catalogs", () => {
    expect(pickCatalog(cats, "solis", null).kind).toBe("ask");
  });
  it("no catalog for a missing power", () => {
    expect(pickCatalog(cats, "solis", 300).kind).toBe("none");
  });
  it("recognizes the Arabic Suntech spelling used in the library", () => {
    expect(parseCatalogRequest("كتالوج سنتك ٧٢٠")).toEqual({ brand: "suntech", kw: 720 });
  });
  it("selects a requested manual instead of a datasheet", () => {
    const r = pickCatalog(cats, "solis", 50, "manual");
    expect(r.kind === "one" && r.cat.id).toBe("c");
  });
  it("handles Deye slash-separated model powers", () => {
    const r = pickCatalog([{ id: "deye", title: "محول دايا SUN-3K/3.6K/5K/6K", keywords: "" }], "deye", 6);
    expect(r.kind === "one" && r.cat.id).toBe("deye");
  });
  it("selects certificate by explicit brand and a range outside parentheses", () => {
    const r = pickCatalog([{ id: "cert", title: "S6-EH3P 30–60K Safety", keywords: "", brand: "solis", doc_type: "certificate" }], "solis", 50, "certificate");
    expect(r.kind === "one" && r.cat.id).toBe("cert");
  });
});
