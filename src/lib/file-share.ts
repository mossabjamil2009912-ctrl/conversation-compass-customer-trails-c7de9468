// Download / share real files (not links) and merge PDFs. Browser-only helpers.
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export type ShareResult = "shared" | "downloaded" | "cancelled";

/** Opens the system share sheet with the file itself; falls back to downloading it. */
export async function shareBlob(blob: Blob, name: string): Promise<ShareResult> {
  const file = new File([blob], name, { type: blob.type || "application/pdf" });
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  if (nav?.canShare?.({ files: [file] }) && nav.share) {
    try { await nav.share({ files: [file], title: name.replace(/\.pdf$/i, "") }); return "shared"; }
    catch (e) { if ((e as Error).name === "AbortError") return "cancelled"; }
  }
  downloadBlob(blob, name);
  return "downloaded";
}

export const pdfBlob = (bin: Uint8Array) => new Blob([bin as BlobPart], { type: "application/pdf" });

/** Joins several PDFs into one, keeping page order. */
export async function mergePdfs(parts: Uint8Array[]): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const out = await PDFDocument.create();
  for (const p of parts) {
    const src = await PDFDocument.load(p, { ignoreEncryption: true });
    const pages = await out.copyPages(src, src.getPageIndices());
    for (const pg of pages) out.addPage(pg);
  }
  return out.save();
}
