import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { usePinchZoom } from "@/lib/use-pinch-zoom";

// Renders every PDF page as a sharp image so phones show it inline.
// Wide pages (like the SLD) turn sideways on portrait phones to fill the screen; zoom stays crisp.
export function PdfView({ url, autoRotate = true }: { url: string; autoRotate?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState("");
  const [rotate, setRotate] = useState<boolean | null>(autoRotate ? null : false);
  const { scroller, zoom, zoomAt } = usePinchZoom({ min: 1, max: 5, initial: 1 });
  // Zoom level the pages were last drawn for; redrawn sharp shortly after zooming stops.
  const [sharpZoom, setSharpZoom] = useState(1);
  useEffect(() => { const t = setTimeout(() => setSharpZoom(zoom), 300); return () => clearTimeout(t); }, [zoom]);
  const docRef = useRef<{ url: string; doc: Promise<PDFDocumentProxy> } | null>(null);
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        // Load the file once per url; rotating or re-rendering reuses it.
        if (docRef.current?.url !== url) {
          docRef.current = { url, doc: (async () => {
            const pdfjs = await import("pdfjs-dist");
            const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
            pdfjs.GlobalWorkerOptions.workerSrc = worker;
            return pdfjs.getDocument({ url, standardFontDataUrl: "/pdf-fonts/", useSystemFonts: false, disableFontFace: true }).promise;
          })() };
        }
        const doc = await docRef.current.doc;
        const el = box.current;
        if (!el || dead) return;
        const first = (await doc.getPage(1)).getViewport({ scale: 1 });
        const portraitScreen = window.innerHeight > window.innerWidth;
        const turn = autoRotate ? (rotate ?? (first.width > first.height * 1.3 && portraitScreen)) : false;
        if (autoRotate && rotate === null) { setRotate(turn); return; }
        const out: HTMLCanvasElement[] = [];
        const dpr = window.devicePixelRatio || 1;
        for (let i = 1; i <= doc.numPages && !dead; i++) {
          const page = await doc.getPage(i);
          const base = page.getViewport({ scale: 1, rotation: turn ? 90 : 0 });
          // Match real screen pixels at the current zoom, capped per page to protect phone memory.
          const want = Math.max(1200, el.clientWidth * dpr);
          const maxPx = 16_000_000, ratio = base.height / base.width;
          const target = Math.min(want, 8000, Math.sqrt(maxPx / ratio));
          const scale = target / base.width;
          const vp = page.getViewport({ scale, rotation: turn ? 90 : 0 });
          const c = document.createElement("canvas");
          c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
          c.style.cssText = "width:100%;height:auto;display:block;margin-bottom:8px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2)";
          await page.render({ canvasContext: c.getContext("2d")!, viewport: vp }).promise;
          out.push(c);
          // First draw: show each page as soon as it is ready instead of waiting for all.
          if (!dead && !el.querySelector("canvas")) el.replaceChildren(c);
          else if (!dead && el.contains(out[0]!)) el.appendChild(c);
        }
        // Swap in the sharp pages all at once so nothing flickers.
        if (!dead && !el.contains(out[0]!)) el.replaceChildren(...out);
      } catch (e) { if (!dead) setErr((e as Error).message); }
    })();
    return () => { dead = true; };
  }, [url, rotate, sharpZoom, autoRotate]);
  const btn = "flex h-9 w-9 items-center justify-center rounded-full bg-card text-foreground shadow border border-border";
  return (
    <div ref={scroller} className="relative min-h-0 w-full flex-1 cursor-grab overflow-auto bg-muted p-2 select-none" style={{ touchAction: "pan-x pan-y" }}>
      <div className="sticky top-0 z-10 flex justify-end gap-2 pb-2" dir="ltr">
        <button type="button" aria-label="تصغير" className={btn} onClick={() => zoomAt(zoom - 0.5)}><ZoomOut className="h-4 w-4" /></button>
        <button type="button" aria-label="تكبير" className={btn} onClick={() => zoomAt(zoom + 0.5)}><ZoomIn className="h-4 w-4" /></button>
        {autoRotate && <button type="button" aria-label="عرض أفقي" className={btn} onClick={() => setRotate((r) => !r)}><RotateCw className="h-4 w-4" /></button>}
      </div>
      {err ? <p className="p-4 text-center text-sm text-destructive">تعذر عرض التقرير: {err}</p> : null}
      <div ref={box} style={{ width: `${zoom * 100}%` }}><p className="p-6 text-center text-sm text-muted-foreground">جارٍ تحميل التقرير...</p></div>
    </div>
  );
}
