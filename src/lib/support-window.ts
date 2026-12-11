// Support chat window geometry, remembered per device and kept inside the screen.
export type ChatBox = { x: number; y: number; w: number; h: number };
const KEY = "actes_support_box";
const CM = 37.8; // CSS px per cm

/** Default: previous phone size (100vw-2cm × 100dvh-4cm, max 24rem-2cm wide) minus another 2cm in width. */
export function defaultBox(W: number, H: number): ChatBox {
  const w = Math.min(W - 4 * CM, 384 - 4 * CM), h = W >= 640 ? Math.min(H - 4 * CM, 640 - 4 * CM) : H - 4 * CM;
  return { w, h, x: (W - w) / 2, y: (H - h) / 2 };
}
export function clampBox(b: ChatBox, W = window.innerWidth, H = window.innerHeight): ChatBox {
  if (!b.w || !b.h) return defaultBox(W, H);
  const w = Math.min(Math.max(b.w, 200), W), h = Math.min(Math.max(b.h, 240), H);
  return { w, h, x: Math.min(Math.max(b.x, 0), W - w), y: Math.min(Math.max(b.y, 0), H - h) };
}
export function loadBox(): ChatBox {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (v && [v.x, v.y, v.w, v.h].every(Number.isFinite)) return clampBox(v); } catch { /* ignore */ }
  return defaultBox(window.innerWidth, window.innerHeight);
}
export function saveBox(b: ChatBox) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* ignore */ } }
