import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { inflateSync } from "node:zlib";
import { buildSld } from "@/lib/sld-pdf";
import type { SystemSpec } from "@/lib/pvsyst-calc";

const SPEC: SystemSpec = { kw: 10, invCount: 1, three: false, panels: 16, panelW: 720, batKwh: 16 };

// pdf-lib writes the page fill colours as "r g b rg" operators; these two pin the palettes.
const DARK_BG = "0.043137254901960784 0.1450980392156863 0.27058823529411763 rg"; // #0B2545
const LIGHT_BOX = "0.9725490196078431 0.9803921568627451 0.9882352941176471 rg"; // #F8FAFC

function pdfText(bin: Uint8Array): string {
  const buf = Buffer.from(bin);
  let out = buf.toString("latin1");
  let idx = 0;
  for (;;) {
    const s = buf.indexOf("stream", idx);
    if (s === -1) break;
    const e = buf.indexOf("endstream", s);
    if (e === -1) break;
    let start = s + 6;
    if (buf[start] === 0x0d) start++;
    if (buf[start] === 0x0a) start++;
    try { out += inflateSync(buf.subarray(start, e)).toString("latin1"); } catch { /* not flate */ }
    idx = e + 9;
  }
  return out;
}

describe("buildSld display options", () => {
  it("defaults to the white background", async () => {
    const text = pdfText(await buildSld("Test", SPEC, new Date("2026-01-01")));
    expect(text).not.toContain(DARK_BG);
    expect(text).toContain(LIGHT_BOX);
  });

  it("defaults to landscape (width > height) and switches to portrait (height > width)", async () => {
    const landscape = await PDFDocument.load(await buildSld("Test", SPEC, new Date("2026-01-01")));
    const lp = landscape.getPage(0);
    expect(lp.getWidth()).toBeGreaterThan(lp.getHeight());

    const portrait = await PDFDocument.load(await buildSld("Test", SPEC, new Date("2026-01-01"), {}, { orientation: "portrait" }));
    const pp = portrait.getPage(0);
    expect(pp.getHeight()).toBeGreaterThan(pp.getWidth());
    expect(pp.getWidth()).toBe(lp.getHeight());
    expect(pp.getHeight()).toBe(lp.getWidth());
  });

  it("generates distinct PDFs for dark and light themes", async () => {
    const dark = await buildSld("Test", SPEC, new Date("2026-01-01"), {}, { theme: "dark" });
    const light = await buildSld("Test", SPEC, new Date("2026-01-01"), {}, { theme: "light" });
    expect(Buffer.compare(Buffer.from(dark), Buffer.from(light))).not.toBe(0);
  });
});