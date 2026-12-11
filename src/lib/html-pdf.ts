// Renders an HTML document made of fixed A4 `.page` blocks into a real vector PDF
// (selectable text, sharp at any zoom) via the browser's layout — see dom-pdf.ts.
import { cairoFontCss, vectorPagesPdf } from "@/lib/dom-pdf";

const FLAT = "html,body{margin:0!important;padding:0!important;background:#fff!important}.page{margin:0!important;box-shadow:none!important}";

export async function htmlPagesToPdf(fullDoc: string): Promise<Uint8Array> {
  const parsed = new DOMParser().parseFromString(fullDoc, "text/html");
  const css = cairoFontCss() + [...parsed.querySelectorAll("style")].map((s) => s.textContent ?? "").join("\n") + FLAT;
  parsed.querySelectorAll("style,script").forEach((n) => n.remove());
  const dir = parsed.documentElement.getAttribute("dir") ?? "rtl";
  return vectorPagesPdf(`<!doctype html><html dir="${dir}"><head><meta charset="utf-8"><style>${css}</style></head><body>${parsed.body.innerHTML}</body></html>`);
}
