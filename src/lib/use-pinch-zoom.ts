import { useCallback, useEffect, useRef, useState } from "react";

export const clampZoom = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

type Options = {
  min?: number;
  max?: number;
  initial?: number;
  doubleTapZoom?: (current: number) => number;
};

// Shared scroll-container zoom/pan controller: buttons, Ctrl+wheel, two-finger pinch, drag, double-click.
export function usePinchZoom({ min = 1, max = 5, initial = 1, doubleTapZoom }: Options = {}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [zoom, setZoomState] = useState(initial);
  const zoomRef = useRef(initial);
  const boundsRef = useRef({ min, max });
  boundsRef.current = { min, max };
  const dblRef = useRef(doubleTapZoom);
  dblRef.current = doubleTapZoom;
  zoomRef.current = zoom;

  const setZoom = useCallback((next: number) => {
    const clamped = clampZoom(next, boundsRef.current.min, boundsRef.current.max);
    zoomRef.current = clamped;
    setZoomState(clamped);
  }, []);

  // Zoom around a screen point (mouse/fingers) so the spot under it stays put.
  const zoomAt = useCallback((next: number, cx?: number, cy?: number) => {
    const sc = scroller.current;
    const z = zoomRef.current;
    const clamped = clampZoom(next, boundsRef.current.min, boundsRef.current.max);
    if (clamped === z) return;
    if (!sc) { zoomRef.current = clamped; setZoomState(clamped); return; }
    const r = sc.getBoundingClientRect();
    const px = (cx ?? r.left + r.width / 2) - r.left;
    const py = (cy ?? r.top + r.height / 2) - r.top;
    const k = clamped / z;
    const sl = (sc.scrollLeft + px) * k - px;
    const st = (sc.scrollTop + py) * k - py;
    zoomRef.current = clamped;
    setZoomState(clamped);
    requestAnimationFrame(() => {
      sc.scrollLeft = Math.max(0, Math.min(sl, sc.scrollWidth - sc.clientWidth));
      sc.scrollTop = Math.max(0, Math.min(st, sc.scrollHeight - sc.clientHeight));
    });
  }, []);

  const zoomAtRef = useRef(zoomAt);
  zoomAtRef.current = zoomAt;

  useEffect(() => {
    const sc = scroller.current;
    if (!sc) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      zoomAtRef.current(zoomRef.current * Math.exp(-dy * 0.002), e.clientX, e.clientY);
    };
    let start: { d: number; z: number } | null = null;
    const dist = (t: TouchList) => Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY);
    const onStart = (e: TouchEvent) => { if (e.touches.length === 2) start = { d: dist(e.touches), z: zoomRef.current }; };
    const onMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !start) return;
      e.preventDefault();
      const cx = (e.touches[0]!.clientX + e.touches[1]!.clientX) / 2;
      const cy = (e.touches[0]!.clientY + e.touches[1]!.clientY) / 2;
      zoomAtRef.current((start.z * dist(e.touches)) / start.d, cx, cy);
    };
    const onEnd = (e: TouchEvent) => { if (e.touches.length < 2) start = null; };
    let drag: { x: number; y: number; l: number; t: number } | null = null;
    const onDown = (e: MouseEvent) => {
      if (e.button === 0 && !(e.target as HTMLElement).closest("button")) {
        drag = { x: e.clientX, y: e.clientY, l: sc.scrollLeft, t: sc.scrollTop };
      }
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!drag) return;
      sc.scrollLeft = drag.l - (e.clientX - drag.x);
      sc.scrollTop = drag.t - (e.clientY - drag.y);
    };
    const onUp = () => { drag = null; };
    const onDbl = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("button")) return;
      const target = dblRef.current ? dblRef.current(zoomRef.current) : (zoomRef.current > 1 ? 1 : 2.5);
      zoomAtRef.current(target, e.clientX, e.clientY);
    };
    sc.addEventListener("wheel", onWheel, { passive: false });
    sc.addEventListener("touchstart", onStart, { passive: true });
    sc.addEventListener("touchmove", onMove, { passive: false });
    sc.addEventListener("touchend", onEnd);
    sc.addEventListener("touchcancel", onEnd);
    sc.addEventListener("mousedown", onDown);
    sc.addEventListener("dblclick", onDbl);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      sc.removeEventListener("wheel", onWheel);
      sc.removeEventListener("touchstart", onStart);
      sc.removeEventListener("touchmove", onMove);
      sc.removeEventListener("touchend", onEnd);
      sc.removeEventListener("touchcancel", onEnd);
      sc.removeEventListener("mousedown", onDown);
      sc.removeEventListener("dblclick", onDbl);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  return { scroller, zoom, zoomAt, setZoom };
}