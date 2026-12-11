import { useCallback, useEffect, useRef, useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { clampZoom, usePinchZoom } from "@/lib/use-pinch-zoom";

// 210mm A4 page + 6mm screen padding on both sides at 96 DPI (~839px).
const BASE_WIDTH = 840;
const MIN_ZOOM = 0.3;
const MAX_ZOOM = 5;

export function HtmlZoomView({ title, html }: { title: string; html: string }) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [docHeight, setDocHeight] = useState(4600);
  const [fitZoom, setFitZoom] = useState(1);
  const fitRef = useRef(1);
  const initializedRef = useRef(false);

  const { scroller, zoom, zoomAt, setZoom } = usePinchZoom({
    min: MIN_ZOOM,
    max: MAX_ZOOM,
    initial: 1,
    doubleTapZoom: (current) => (current > fitRef.current * 1.1 ? fitRef.current : Math.min(MAX_ZOOM, fitRef.current * 2.2)),
  });

  // Fit A4 page width to the viewport on first layout (and keep fitZoom updated on resize).
  useEffect(() => {
    const sc = scroller.current;
    if (!sc) return;
    const updateFit = () => {
      const avail = sc.clientWidth - 16;
      if (avail <= 0) return;
      const nextFit = clampZoom(avail / BASE_WIDTH, MIN_ZOOM, 1);
      fitRef.current = nextFit;
      setFitZoom(nextFit);
      if (!initializedRef.current) {
        initializedRef.current = true;
        setZoom(nextFit);
      }
    };
    updateFit();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateFit);
    ro.observe(sc);
    return () => ro.disconnect();
  }, [scroller, setZoom]);

  const measureHeight = useCallback(() => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc) return;
    const h = Math.max(doc.documentElement?.scrollHeight ?? 0, doc.body?.scrollHeight ?? 0);
    if (h > 0) setDocHeight(h);
  }, []);

  const handleLoad = () => {
    measureHeight();
    const fonts = iframeRef.current?.contentDocument?.fonts;
    if (fonts?.ready) void fonts.ready.then(measureHeight);
  };

  const pct = Math.round((zoom / (fitZoom || 1)) * 100);
  const btn = "flex h-9 w-9 items-center justify-center rounded-full bg-card text-foreground shadow border border-border";

  return (
    <div ref={scroller} dir="ltr" className="relative min-h-0 w-full flex-1 cursor-grab overflow-auto bg-muted p-2 select-none" style={{ touchAction: "pan-x pan-y" }}>
      <div className="sticky top-0 z-10 flex items-center justify-end gap-2 pb-2">
        <button type="button" aria-label="تصغير" className={btn} onClick={() => zoomAt(zoom / 1.25)}><ZoomOut className="h-4 w-4" /></button>
        <button type="button" aria-label="إعادة ضبط التكبير" onClick={() => zoomAt(fitZoom)} className="flex h-9 min-w-[3.5rem] items-center justify-center rounded-full border border-border bg-card px-2.5 text-xs font-bold text-foreground shadow">
          {pct}%
        </button>
        <button type="button" aria-label="تكبير" className={btn} onClick={() => zoomAt(zoom * 1.25)}><ZoomIn className="h-4 w-4" /></button>
      </div>
      <div className="relative mx-auto" style={{ width: `${BASE_WIDTH * zoom}px`, height: `${docHeight * zoom}px` }}>
        <iframe
          ref={iframeRef}
          title={title}
          srcDoc={html}
          scrolling="no"
          onLoad={handleLoad}
          className="pointer-events-none block border-0 bg-background"
          style={{
            width: `${BASE_WIDTH}px`,
            height: `${docHeight}px`,
            transform: `scale(${zoom})`,
            transformOrigin: "top left",
          }}
        />
      </div>
    </div>
  );
}