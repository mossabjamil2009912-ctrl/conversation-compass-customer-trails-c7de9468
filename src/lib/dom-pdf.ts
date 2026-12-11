// Vector HTML → PDF: the browser lays the page out in a hidden frame, then every box, border,
// image, SVG shape and word is redrawn into a real PDF (selectable, sharp text — no screenshots).
// Cairo static instances (public/fonts/pdf-cairo-*.ttf) match the on-screen font, so each word
// is placed exactly where the browser put it; fontkit shapes Arabic into joined letters.
import {
  PDFDocument, rgb, pushGraphicsState, popGraphicsState, moveTo, lineTo, appendBezierCurve, closePath,
  clip, clipEvenOdd, endPath, rectangle, fill, setFillingRgbColor, type PDFFont, type PDFPage, type PDFImage, type RGB,
} from "pdf-lib";
import { stampWatermark } from "@/lib/pdf-watermark";
import fontkit from "@pdf-lib/fontkit";

const PW = 595.28, PH = 841.89, MM = 72 / 25.4;
type Fk = { hasGlyphForCodePoint(cp: number): boolean; ascent: number; descent: number; unitsPerEm: number };
type Face = { pdf: PDFFont; fk: Fk };
type Fonts = { ar: Face[]; la: Face[]; fb: Face };
type Tf = { x: (v: number) => number; y: (v: number) => number; s: number };
type Item = { top: number; bottom: number; draw: (p: PDFPage, t: Tf) => void };

let fontBytes: Promise<Record<string, Uint8Array>> | null = null;
function loadFontBytes() {
  if (!fontBytes) fontBytes = (async () => {
    const names = ["ar-r", "ar-b", "ar-x", "la-r", "la-b", "la-x"];
    const got = await Promise.all(names.map(async (n) => new Uint8Array(await (await fetch(`/fonts/pdf-cairo-${n}.ttf`)).arrayBuffer())));
    const { FONT_B64 } = await import("@/lib/report-assets/font");
    const out: Record<string, Uint8Array> = { fb: Uint8Array.from(atob(FONT_B64), (c) => c.charCodeAt(0)) };
    names.forEach((n, i) => { out[n] = got[i]!; });
    return out;
  })().catch((e) => { fontBytes = null; throw e; });
  return fontBytes;
}
async function embedFonts(doc: PDFDocument): Promise<Fonts> {
  doc.registerFontkit(fontkit);
  const b = await loadFontBytes();
  const face = async (k: string): Promise<Face> => ({ pdf: await doc.embedFont(b[k]!, { subset: true }), fk: fontkit.create(b[k]!) as unknown as Fk });
  return { ar: await Promise.all(["ar-r", "ar-b", "ar-x"].map(face)), la: await Promise.all(["la-r", "la-b", "la-x"].map(face)), fb: await face("fb") };
}

/** @font-face rules so the hidden frame lays text out with the same Cairo font the PDF embeds. */
export function cairoFontCss(origin = location.origin) {
  const ff = (f: string, r: string) => `@font-face{font-family:Cairo;font-weight:200 1000;font-style:normal;src:url(${origin}/fonts/${f}) format('woff2');unicode-range:${r}}`;
  return ff("cairo-ar.woff2", "U+0600-06FF,U+0750-077F,U+08A0-08FF,U+200C-200E,U+FB50-FDFF,U+FE70-FEFC") + ff("cairo-la.woff2", "U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122,U+2212");
}

// ---------- colours ----------
function color(c: string | null | undefined): RGB | null {
  if (!c || c === "none" || c === "transparent") return null;
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const p = m[1]!.split(/[,\s/]+/).filter(Boolean).map(parseFloat);
    const a = p[3] ?? 1;
    if (a <= 0.02) return null;
    const mix = (v: number) => (v / 255) * a + (1 - a); // alpha over white
    return rgb(mix(p[0]!), mix(p[1]!), mix(p[2]!));
  }
  const h = c.match(/^#([0-9a-f]{3,8})$/i);
  if (h) { let s = h[1]!; if (s.length <= 4) s = [...s].map((x) => x + x).join(""); return rgb(parseInt(s.slice(0, 2), 16) / 255, parseInt(s.slice(2, 4), 16) / 255, parseInt(s.slice(4, 6), 16) / 255); }
  return null;
}
const fade = (c: RGB, a: number) => (a >= 1 ? c : rgb(c.red * a + 1 - a, c.green * a + 1 - a, c.blue * a + 1 - a));

// ---------- text ----------
const AR = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFC]/;
const LATIN_STRONG = /[A-Za-z\u00C0-\u024F]/;
const MIRROR: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "<": ">", ">": "<", "«": "»", "»": "«" };

function weightIdx(w: string) { const n = parseInt(w, 10) || 400; return n >= 750 ? 2 : n >= 550 ? 1 : 0; }

function textItems(node: Text, fonts: Fonts, out: Item[]) {
  const el = node.parentElement; if (!el) return;
  const st = cs(el);
  if (st.visibility === "hidden" || parseFloat(st.opacity) === 0) return;
  const isSvg = el.namespaceURI === SVGNS;
  const col = color(isSvg ? st.fill : st.color) ?? rgb(0, 0, 0);
  let sizePx = parseFloat(st.fontSize) || 12;
  if (isSvg) { const m = (el as unknown as SVGGraphicsElement).getScreenCTM?.(); if (m) sizePx *= Math.abs(m.a); }
  const wi = weightIdx(st.fontWeight);
  const spaced = (parseFloat(st.letterSpacing) || 0) !== 0;
  const rtl = st.direction === "rtl";
  const s = node.data;
  // Tokens: runs of non-space chars of one script; spaced text goes char by char.
  const toks: [number, number][] = [];
  const re = /\S+/g; let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    let a = m.index; const e = a + m[0].length;
    for (let i = a + 1; i <= e; i++) {
      const brk = i === e || spaced || AR.test(s[i]!) !== AR.test(s[i - 1]!) || !!MIRROR[s[i]!] || !!MIRROR[s[i - 1]!];
      if (brk) { toks.push([a, i]); a = i; }
    }
  }
  const strongAt = (from: number, step: number) => { for (let i = from; i >= 0 && i < s.length; i += step) { const c = s[i]!; if (AR.test(c)) return "r"; if (LATIN_STRONG.test(c) || /\d/.test(c)) return "l"; } return null; };
  const range = node.ownerDocument.createRange();
  for (const [a, b] of toks) {
    range.setStart(node, a); range.setEnd(node, b);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (!rects.length) continue;
    // Some (mobile) browsers return several rects for one Arabic word on the same line:
    // merge them so the word is drawn whole and stays joined; split only on real line wraps.
    const lines = new Set(rects.map((r0) => Math.round(r0.top)));
    if (rects.length > 1 && lines.size === 1) {
      const L0 = Math.min(...rects.map((r0) => r0.left)), R0 = Math.max(...rects.map((r0) => r0.right));
      const T0 = Math.min(...rects.map((r0) => r0.top)), B0 = Math.max(...rects.map((r0) => r0.bottom));
      rects.splice(0, rects.length, new DOMRect(L0, T0, R0 - L0, B0 - T0));
    }
    if (rects.length > 1 && b - a > 1) { // wrapped inside a token: place each char
      for (let i = a; i < b; i++) { range.setStart(node, i); range.setEnd(node, i + 1); const r = range.getBoundingClientRect(); if (r.width > 0) pushWord(s[i]!, r); }
      continue;
    }
    let t = s.slice(a, b);
    if (t.length === 1 && MIRROR[t]) {
      const p = strongAt(a - 1, -1), n = strongAt(b, 1);
      const dirR = p && p === n ? p === "r" : rtl;
      if (dirR) t = MIRROR[t]!;
    }
    pushWord(t, rects[0]!);
  }
  function pushWord(t: string, r: DOMRect) {
    const top = r.top, h = r.height, left = r.left, w = r.width;
    out.push({ top, bottom: top + h, draw: (p, tf) => {
      // split into font runs (main face, or fallback for missing glyphs)
      const base = (AR.test(t) ? fonts.ar : fonts.la)[wi]!;
      const runs: { f: Face; t: string }[] = [];
      for (const ch of t) {
        const cp = ch.codePointAt(0)!;
        const f = base.fk.hasGlyphForCodePoint(cp) ? base : (fonts.la[wi]!.fk.hasGlyphForCodePoint(cp) ? fonts.la[wi]! : fonts.ar[wi]!.fk.hasGlyphForCodePoint(cp) ? fonts.ar[wi]! : fonts.fb);
        const last = runs[runs.length - 1];
        if (last && last.f === f) last.t += ch; else runs.push({ f, t: ch });
      }
      if (AR.test(t)) runs.reverse(); // visual order for an RTL word
      const size = sizePx * tf.s;
      const widths = runs.map((r0) => r0.f.pdf.widthOfTextAtSize(r0.t, size));
      const total = widths.reduce((x, y) => x + y, 0);
      let x = tf.x(left) + (w * tf.s - total) / 2;
      runs.forEach((r0, i) => {
        const fk = r0.f.fk, em = fk.unitsPerEm, asc = (fk.ascent / em) * size, desc = (-fk.descent / em) * size;
        const baseTop = top * 1 + (h - (asc + desc) / tf.s) / 2; // px
        const y = tf.y(baseTop) - asc;
        p.drawText(r0.t, { x, y, size, font: r0.f.pdf, color: col });
        x += widths[i]!;
      });
    } });
  }
}

// ---------- boxes ----------
const K = 0.5523;
const SVGNS = "http://www.w3.org/2000/svg";
const cs = (e: Element) => e.ownerDocument.defaultView!.getComputedStyle(e);
function rr(x: number, y: number, w: number, h: number, r: number, ccw = false) {
  // PDF coords: (x,y) bottom-left
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  const k = r * K;
  const pts = [
    moveTo(x + r, y), lineTo(x + w - r, y), appendBezierCurve(x + w - r + k, y, x + w, y + r - k, x + w, y + r),
    lineTo(x + w, y + h - r), appendBezierCurve(x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h),
    lineTo(x + r, y + h), appendBezierCurve(x + r - k, y + h, x, y + h - r + k, x, y + h - r),
    lineTo(x, y + r), appendBezierCurve(x, y + r - k, x + r - k, y, x + r, y), closePath(),
  ];
  if (!ccw) return pts;
  return [
    moveTo(x + r, y), appendBezierCurve(x + r - k, y, x, y + r - k, x, y + r), lineTo(x, y + h - r),
    appendBezierCurve(x, y + h - r + k, x + r - k, y + h, x + r, y + h), lineTo(x + w - r, y + h),
    appendBezierCurve(x + w - r + k, y + h, x + w, y + h - r + k, x + w, y + h - r), lineTo(x + w, y + r),
    appendBezierCurve(x + w, y + r - k, x + w - r + k, y, x + w - r, y), closePath(),
  ];
}
const fillCol = (c: RGB) => setFillingRgbColor(c.red, c.green, c.blue);

function boxItems(el: HTMLElement, st: CSSStyleDeclaration, out: Item[]) {
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0 || st.visibility === "hidden") return;
  const bg = color(st.backgroundColor);
  const side = (n: "Top" | "Right" | "Bottom" | "Left") => {
    const w = parseFloat(st.getPropertyValue(`border-${n.toLowerCase()}-width`)) || 0;
    const sty = st.getPropertyValue(`border-${n.toLowerCase()}-style`);
    const c = color(st.getPropertyValue(`border-${n.toLowerCase()}-color`));
    return w > 0 && c && sty !== "none" && sty !== "hidden" ? { w, c } : { w: 0, c: null as RGB | null };
  };
  const T = side("Top"), R = side("Right"), B = side("Bottom"), L = side("Left");
  const rad = parseFloat(st.borderTopLeftRadius) || 0;
  if (!bg && !T.c && !R.c && !B.c && !L.c) return;
  out.push({ top: r.top, bottom: r.bottom, draw: (p, tf) => {
    const x = tf.x(r.left), w = r.width * tf.s, h = r.height * tf.s, y = tf.y(r.bottom), ra = rad * tf.s;
    if (bg) {
      if (ra > 0.3) p.pushOperators(pushGraphicsState(), fillCol(bg), ...rr(x, y, w, h, ra), fill(), popGraphicsState());
      else p.drawRectangle({ x, y, width: w, height: h, color: bg });
    }
    const bt = T.w * tf.s, br = R.w * tf.s, bb = B.w * tf.s, bl = L.w * tf.s;
    if (!(bt || br || bb || bl)) return;
    const ring = [...rr(x, y, w, h, ra), ...rr(x + bl, y + bb, w - bl - br, h - bt - bb, Math.max(0, ra - Math.max(bl, bt)), true)];
    const d = Math.min(w, h) / 2;
    const regions: [typeof T, number[][]][] = [
      [T, [[x, y + h], [x + w, y + h], [x + w - d, y + h - d], [x + d, y + h - d]]],
      [B, [[x, y], [x + w, y], [x + w - d, y + d], [x + d, y + d]]],
      [L, [[x, y], [x, y + h], [x + d, y + h - d], [x + d, y + d]]],
      [R, [[x + w, y], [x + w, y + h], [x + w - d, y + h - d], [x + w - d, y + d]]],
    ];
    for (const [sd, poly] of regions) {
      if (!sd.c || !sd.w) continue;
      p.pushOperators(
        pushGraphicsState(), ...ring, clipEvenOdd(), endPath(),
        moveTo(poly[0]![0]!, poly[0]![1]!), ...poly.slice(1).map(([a, b]) => lineTo(a!, b!)), closePath(), clip(), endPath(),
        fillCol(sd.c), rectangle(x - 1, y - 1, w + 2, h + 2), fill(), popGraphicsState(),
      );
    }
  } });
}

// ---------- images ----------
async function imageItem(doc: PDFDocument, img: HTMLImageElement, st: CSSStyleDeclaration, cache: Map<string, Promise<PDFImage | null>>, out: Item[]) {
  const r = img.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0 || st.visibility === "hidden") return;
  const src = img.currentSrc || img.src;
  if (!cache.has(src)) cache.set(src, (async () => {
    try {
      const bytes = new Uint8Array(await (await fetch(src)).arrayBuffer());
      if (bytes[0] === 0x89 && bytes[1] === 0x50) return await doc.embedPng(bytes);
      if (bytes[0] === 0xff && bytes[1] === 0xd8) return await doc.embedJpg(bytes);
      const c = img.ownerDocument.createElement("canvas"); c.width = img.naturalWidth || 400; c.height = img.naturalHeight || 400;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      return await doc.embedPng(await (await fetch(c.toDataURL("image/png"))).arrayBuffer());
    } catch { return null; }
  })());
  const pi = await cache.get(src)!;
  if (!pi) return;
  let { left, top, width, height } = r;
  if (st.objectFit === "contain" && img.naturalWidth && img.naturalHeight) {
    const k = Math.min(width / img.naturalWidth, height / img.naturalHeight);
    const w2 = img.naturalWidth * k, h2 = img.naturalHeight * k;
    left += (width - w2) / 2; top += (height - h2) / 2; width = w2; height = h2;
  }
  out.push({ top, bottom: top + height, draw: (p, tf) => p.drawImage(pi, { x: tf.x(left), y: tf.y(top + height), width: width * tf.s, height: height * tf.s }) });
}

// ---------- inline SVG ----------
function svgItems(el: SVGGraphicsElement, out: Item[]) {
  const st = cs(el);
  if (st.display === "none" || st.visibility === "hidden") return;
  const m = el.getScreenCTM(); if (!m) return;
  const bb = el.getBoundingClientRect();
  const op = parseFloat(st.opacity || "1");
  const fc = color(st.fill), sc = color(st.stroke);
  const fo = parseFloat(st.fillOpacity || "1") * op, so = parseFloat(st.strokeOpacity || "1") * op;
  const sw = (parseFloat(st.strokeWidth) || 1) * Math.abs(m.a);
  const dash = st.strokeDasharray && st.strokeDasharray !== "none" ? st.strokeDasharray.split(/[ ,]+/).map((v) => parseFloat(v) * Math.abs(m.a)) : undefined;
  const P = (x: number, y: number) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f });
  const tag = el.tagName.toLowerCase();
  const num = (a: string) => parseFloat(el.getAttribute(a) ?? "0") || 0;
  let d: string | null = null;
  if (tag === "path") d = el.getAttribute("d");
  else if (tag === "polyline" || tag === "polygon") {
    const pts = (el.getAttribute("points") ?? "").trim().split(/[\s,]+/).map(Number);
    d = pts.reduce((acc, v, i) => (i % 2 ? acc + ` ${v}` : acc + `${i ? " L" : "M"} ${v}`), "") + (tag === "polygon" ? " Z" : "");
  }
  out.push({ top: bb.top, bottom: bb.bottom, draw: (p, tf) => {
    const X = (v: number) => tf.x(v), Y = (v: number) => tf.y(v), k = tf.s;
    const fill0 = fc ? fade(fc, fo) : undefined, stroke0 = sc ? fade(sc, so) : undefined;
    const paint = { ...(fill0 ? { color: fill0 } : {}), ...(stroke0 ? { borderColor: stroke0, borderWidth: sw * k } : { borderWidth: 0 }) };
    if (tag === "line") {
      if (!stroke0) return;
      const a = P(num("x1"), num("y1")), b = P(num("x2"), num("y2"));
      p.drawLine({ start: { x: X(a.x), y: Y(a.y) }, end: { x: X(b.x), y: Y(b.y) }, thickness: sw * k, color: stroke0, ...(dash ? { dashArray: dash.map((v) => v * k) } : {}) });
    } else if (tag === "rect") {
      const a = P(num("x"), num("y")), w = num("width") * m.a, h = num("height") * m.d;
      p.drawRectangle({ x: X(a.x), y: Y(a.y + h), width: w * k, height: h * k, ...paint });
    } else if (tag === "circle") {
      const c = P(num("cx"), num("cy")), r = num("r") * Math.abs(m.a);
      p.drawCircle({ x: X(c.x), y: Y(c.y), size: r * k, ...paint });
    } else if (d) {
      p.drawSvgPath(d, { x: X(m.e), y: Y(m.f), scale: m.a * k, ...paint, ...(dash ? { borderDashArray: dash.map((v) => v * k) } : {}) });
    }
  } });
}

// ---------- walk ----------
async function collect(doc: PDFDocument, root: Element, fonts: Fonts, out: Item[]) {
  const cache = new Map<string, Promise<PDFImage | null>>();
  const walk = async (n: Node): Promise<void> => {
    if (n.nodeType === 3) { textItems(n as Text, fonts, out); return; }
    if (n.nodeType !== 1) return;
    const e = n as Element;
    const st = cs(e);
    if (st.display === "none") return;
    if (e.namespaceURI === SVGNS) {
      const tag = e.tagName.toLowerCase();
      if (tag === "defs" || tag === "title") return;
      if (["path", "line", "rect", "circle", "polyline", "polygon"].includes(tag)) { svgItems(e as SVGGraphicsElement, out); return; }
    } else if (e.tagName === "IMG") { await imageItem(doc, e as HTMLImageElement, st, cache, out); return; }
    else boxItems(e as HTMLElement, st, out);
    for (const c of [...e.childNodes]) await walk(c);
  };
  await walk(root);
}

async function openFrame(width: number, height: number, html: string) {
  const frame = document.createElement("iframe");
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:${height}px;border:0`;
  document.body.appendChild(frame);
  const d = frame.contentDocument!;
  d.open(); d.write(html); d.close();
  await Promise.all(["400", "700", "800"].flatMap((w) => [d.fonts.load(`${w} 12px Cairo`, "ابت"), d.fonts.load(`${w} 12px Cairo`, "Abc1")])).catch(() => null);
  await d.fonts.ready;
  await Promise.all([...d.images].map((im) => (im.complete ? null : new Promise((r) => { im.onload = im.onerror = r; }))));
  return { frame, d };
}

function emit(p: PDFPage, items: Item[], tf: Tf, band: [number, number], clipBox: [number, number, number, number]) {
  p.pushOperators(pushGraphicsState(), rectangle(...clipBox), clip(), endPath());
  for (const it of items) {
    if (it.bottom <= band[0] || it.top >= band[1]) continue;
    it.draw(p, tf);
  }
  p.pushOperators(popGraphicsState());
}

/** Document made of fixed A4 `.page` blocks → one PDF page each. */
export async function vectorPagesPdf(fullHtml: string, pageSel = ".page"): Promise<Uint8Array> {
  const { frame, d } = await openFrame(794, 1123, fullHtml);
  try {
    const doc = await PDFDocument.create();
    const fonts = await embedFonts(doc);
    const pages = [...d.querySelectorAll(pageSel)];
    for (const pg of pages.length ? pages : [d.body]) {
      const r = pg.getBoundingClientRect();
      const s = PW / r.width;
      const items: Item[] = [];
      await collect(doc, pg, fonts, items);
      const p = doc.addPage([PW, PH]);
      emit(p, items, { s, x: (v) => (v - r.left) * s, y: (v) => PH - (v - r.top) * s }, [r.top, r.bottom], [0, 0, PW, PH]);
    }
    await stampWatermark(doc);
    return await doc.save();
  } finally { frame.remove(); }
}

/** One long block (e.g. a quotation) split onto A4 pages between rows, with margins in mm. */
export async function vectorFlowPdf(fullHtml: string, o: { width: number; root: string; breakAt: string; mx: number; my: number }): Promise<Uint8Array> {
  const { frame, d } = await openFrame(o.width, 1200, fullHtml);
  try {
    const root = d.querySelector(o.root) ?? d.body;
    const r = root.getBoundingClientRect();
    const mx = o.mx * MM, my = o.my * MM;
    const s = (PW - 2 * mx) / r.width;
    const pagePx = (PH - 2 * my) / s;
    const cuts = [...d.querySelectorAll(o.breakAt)].map((e) => e.getBoundingClientRect().bottom).sort((a, b) => a - b);
    const doc = await PDFDocument.create();
    const fonts = await embedFonts(doc);
    const items: Item[] = [];
    await collect(doc, root, fonts, items);
    // Fallback cuts inside tall rows: between text lines (no small item crosses the line).
    const small = items.filter((it) => it.bottom - it.top <= 40);
    const lineCut = (lo: number, hi: number) => {
      const c = small.map((it) => it.bottom + 1).filter((y) => y > lo && y <= hi && !small.some((it) => it.top < y && it.bottom > y)).sort((a, b) => a - b);
      return c.pop();
    };
    const bands: [number, number][] = [];
    let y0 = r.top;
    while (y0 < r.bottom - 1) {
      let y1 = Math.min(r.bottom, y0 + pagePx);
      if (y1 < r.bottom) {
        let c = cuts.filter((c0) => c0 > y0 + 40 && c0 <= y1).pop();
        if (!c || c < y0 + pagePx * 0.85) c = lineCut(y0 + pagePx * 0.85, y1) ?? c;
        if (c) y1 = c;
      }
      bands.push([y0, y1]); y0 = y1;
    }
    for (const [a, b] of bands) {
      const p = doc.addPage([PW, PH]);
      // Text belongs to the page holding its middle; boxes are clipped to the band.
      const txt = (it: Item) => (it.top + it.bottom) / 2;
      const inBand = items.filter((it) => !(it.bottom <= a || it.top >= b));
      const tf: Tf = { s, x: (v) => mx + (v - r.left) * s, y: (v) => PH - my - (v - a) * s };
      emit(p, inBand.filter((it) => it.bottom - it.top > 40 || (txt(it) >= a && txt(it) < b)), tf, [a, b], [0, PH - my - (b - a) * s - 0.5, PW, (b - a) * s + 1]);
    }
    await stampWatermark(doc);
    return await doc.save();
  } finally { frame.remove(); }
}
