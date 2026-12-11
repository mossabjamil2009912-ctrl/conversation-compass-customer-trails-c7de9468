import { describe, expect, it } from "vitest";
import { libraryEntries, libraryEntry } from "@/lib/catalog-library";
import { pickCatalog } from "@/lib/catalog-pick";
import catalogs from "../../data/backup/catalogs.json";

describe("restored product library", () => {
  it("provides a local file for every imported catalog", () => {
    expect(catalogs.length).toBe(64);
    for (const catalog of catalogs) expect(libraryEntry(catalog.id)?.file_url).toMatch(/^\/__l5e\/assets-v1\//);
  });
  it("returns a Deye 50 datasheet with a real file", () => {
    const result = pickCatalog(libraryEntries, "deye", 50);
    expect(result.kind).toBe("one");
    if (result.kind === "one") expect(libraryEntry(result.cat.id)?.file_url).toMatch(/^\/__l5e\/assets-v1\//);
  });
  it("finds the official Solis 5–8 installation video", () => {
    const result = pickCatalog(libraryEntries, "solis", 5, "video");
    expect(result.kind).toBe("one");
    if (result.kind === "one") expect(libraryEntry(result.cat.id)?.media_type).toBe("video");
  });
  it("finds a Solis 50 certificate separately from datasheets", () => {
    const result = pickCatalog(libraryEntries, "solis", 50, "certificate");
    expect(result.kind).toBe("one");
    if (result.kind === "one") expect(libraryEntry(result.cat.id)?.doc_type).toBe("certificate");
  });
  it("matches requested Deye, Suntech and Pylontech products to the right files", () => {
    const checks: [string, number, string, RegExp][] = [
      ["deye", 50, "manual", /SUN-\(29\.9-50\)/i],
      ["suntech", 720, "certificate", /warranty/i],
      ["pylontech", 16, "datasheet", /fidus/i],
    ];
    for (const [brand, kw, type, title] of checks) {
      const result = pickCatalog(libraryEntries, brand, kw, type);
      expect(result.kind, `${brand} ${kw} ${type}`).toBe("one");
      if (result.kind === "one") expect(result.cat.title).toMatch(title);
    }
  });
  it("never sends a 60-only Solarator datasheet for Solis 50", () => {
    const result = pickCatalog(libraryEntries, "solis", 50);
    expect(result.kind).toBe("one");
    if (result.kind === "one") {
      expect(result.cat.title).not.toContain("S6-EH3P60K");
      expect(result.cat.title).toMatch(/29\.9[-–](?:50|60)/);
    }
  });
});
describe("fidus 5", () => {
  it("sends the Fidus 5.12 datasheet for «كتالوج فيديوس 5 كيلو»", async () => {
    const { libraryEntries } = await import("@/lib/catalog-library");
    const { parseCatalogRequest, pickCatalog } = await import("@/lib/catalog-pick");
    const r = parseCatalogRequest("كتالوج فيديوس 5 كيلو")!;
    expect(r.brand).toBe("fidus");
    const p = pickCatalog(libraryEntries as never, r.brand, r.kw, "datasheet");
    expect(p.kind === "one" && p.cat.title).toMatch(/5\.12/);
  });
});

describe("request spellings", () => {
  it("recognizes common spellings of brands and document words", async () => {
    const { parseCatalogRequest } = await import("@/lib/catalog-pick");
    expect(parseCatalogRequest("داتاشيت سولس 50")?.brand).toBe("solis");
    expect(parseCatalogRequest("بروشور بيلون 16")?.brand).toBe("pylontech");
    expect(parseCatalogRequest("مواصفات لاي باور 5")?.brand).toBe("lipower");
  });
});
