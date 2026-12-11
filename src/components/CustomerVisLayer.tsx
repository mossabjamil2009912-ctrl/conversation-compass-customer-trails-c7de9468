import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { visId } from "@/lib/customer-link";
import { steppedBackRecently } from "@/lib/use-back-layer";

type Mark = { id: string; kind: "b" | "p"; top: number; left: number; label: string };
const HIDE_ATTR = "data-vis-hidden";

function labelOf(btn: HTMLElement) {
  return ((btn.firstElementChild as HTMLElement | null)?.textContent || btn.textContent || "").trim();
}

/** Finds the buttons and page headings inside the customer screen, by their visible labels. */
function scan(root: HTMLElement) {
  const buttons: { el: HTMLElement; id: string; label: string }[] = [];
  root.querySelectorAll<HTMLElement>("button").forEach((el) => {
    const label = labelOf(el); if (label) buttons.push({ el, id: visId("b", label), label });
  });
  const pages: { el: HTMLElement; box: HTMLElement; id: string; label: string }[] = [];
  root.querySelectorAll<HTMLElement>("div.font-bold, b, h1, h2, h3").forEach((el) => {
    if (el.closest("button") || el.querySelector("button, input, select")) return;
    const label = (el.textContent ?? "").trim(); const box = el.parentElement;
    if (label.length < 3 || label.length > 120 || !box || box === root) return;
    const n = box.querySelectorAll("button").length;
    if (n < 1 || n > 25) return;
    pages.push({ el, box, id: visId("p", label), label });
  });
  return { buttons, pages };
}

export function CustomerVisLayer({ editing, hidden, onToggle, children }: { editing: boolean; hidden: Set<string>; onToggle: (id: string, show: boolean) => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const skipped = useRef(new WeakSet<HTMLElement>());

  useLayoutEffect(() => {
    const root = ref.current; if (!root) return;
    let raf = 0;
    const run = () => {
      raf = 0;
      const { buttons, pages } = scan(root);
      for (const b of buttons) { if (!editing && hidden.has(b.id)) b.el.setAttribute(HIDE_ATTR, ""); else b.el.removeAttribute(HIDE_ATTR); }
      for (const p of pages) {
        const off = !editing && hidden.has(p.id);
        if (off) {
          p.box.setAttribute(HIDE_ATTR, "");
          // A hidden page is skipped: its first choice is taken so the customer moves to the next page.
          // Reached by stepping back: keep going back past it, otherwise Back would land here and jump forward again.
          if (!skipped.current.has(p.box)) { skipped.current.add(p.box); if (steppedBackRecently()) setTimeout(() => window.history.back(), 0); else { const first = p.box.querySelector<HTMLButtonElement>("button:not([disabled])"); if (first) setTimeout(() => first.click(), 0); } }
        } else p.box.removeAttribute(HIDE_ATTR);
      }
      if (!editing) { setMarks((m) => (m.length ? [] : m)); return; }
      const out: Mark[] = [];
      for (const p of pages) { const r = p.el.getBoundingClientRect(); if (r.width) out.push({ id: p.id, kind: "p", top: r.top, left: r.left - 26, label: p.label }); }
      for (const b of buttons) { const r = b.el.getBoundingClientRect(); if (r.width) out.push({ id: b.id, kind: "b", top: r.top + 2, left: r.left + 2, label: b.label }); }
      setMarks(out);
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(run); };
    const mo = new MutationObserver(schedule);
    mo.observe(root, { childList: true, subtree: true, characterData: true });
    window.addEventListener("scroll", schedule, true); window.addEventListener("resize", schedule);
    run();
    return () => { mo.disconnect(); window.removeEventListener("scroll", schedule, true); window.removeEventListener("resize", schedule); if (raf) cancelAnimationFrame(raf); };
  }, [editing, hidden]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return <>
    <style>{`[${HIDE_ATTR}]{display:none!important}`}</style>
    <div ref={ref} className="contents">{children}</div>
    {editing && mounted && createPortal(<div data-vis-ui className="pointer-events-none fixed inset-0 z-[70]">
      {marks.map((m, i) => { const on = !hidden.has(m.id); return <label key={m.id + i} title={m.label} style={{ top: m.top, left: Math.max(2, m.left) }}
        className={`pointer-events-auto absolute flex items-center justify-center rounded border-2 shadow ${m.kind === "p" ? "h-6 w-6" : "h-5 w-5"} ${on ? "border-primary bg-primary text-primary-foreground" : "border-destructive bg-card"}`}>
        <input type="checkbox" className="sr-only" checked={on} aria-label={`${m.kind === "p" ? "إظهار الصفحة" : "إظهار الزر"}: ${m.label}`} onChange={(e) => onToggle(m.id, e.target.checked)} />
        {on && <span className="text-xs font-bold leading-none">✓</span>}
      </label>; })}
    </div>, document.body)}
  </>;
}
