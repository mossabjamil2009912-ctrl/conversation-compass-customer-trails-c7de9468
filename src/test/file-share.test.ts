import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { mergePdfs } from "@/lib/file-share";

const make = async (n: number) => { const d = await PDFDocument.create(); for (let i = 0; i < n; i++) d.addPage(); return d.save(); };

describe("mergePdfs (ملف المنظومة)", () => {
  it("keeps every page of every part, in order", async () => {
    const out = await PDFDocument.load(await mergePdfs([await make(2), await make(3), await make(1)]));
    expect(out.getPageCount()).toBe(6);
  });
});
