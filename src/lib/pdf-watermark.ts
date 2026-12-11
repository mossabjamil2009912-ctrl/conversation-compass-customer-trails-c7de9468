// Faint ACTES logo in the middle of every page of a generated PDF.
import type { PDFDocument } from "pdf-lib";
import { WATERMARK_B64 } from "@/lib/report-assets/watermark";

export async function stampWatermark(doc: PDFDocument, opacity = 0.09) {
  const img = await doc.embedPng(Uint8Array.from(atob(WATERMARK_B64), (c) => c.charCodeAt(0)));
  for (const p of doc.getPages()) {
    const { width, height } = p.getSize();
    const w = Math.min(width, height) * 0.6, h = (img.height / img.width) * w;
    p.drawImage(img, { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h, opacity });
  }
}
