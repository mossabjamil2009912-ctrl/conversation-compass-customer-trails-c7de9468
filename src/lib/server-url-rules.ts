// Pure validation for the bot server (n8n) URL — shared by server and UI, no secrets here.
export const N8N_URL = "https://n8n.srv1994780.hstgr.cloud"; // fixed, not editable
export const DEFAULT_FRONTEND_URL = "https://conversation-compass-customer-trails.lovable.app";
// Old addresses of this app; installed copies opened there are moved to the saved frontend URL.
export const LEGACY_FRONTEND_HOSTS = ["conversation-compass-customer-trailssjjs.lovable.app", "actes-crm.lovable.app", "workflow-whisperer-36.lovable.app", "workflow-whisperer-36-1dc89c79.vercel.app"];

export function normalizeServerUrl(input: string): { ok: true; url: string } | { ok: false; error: string } {
  let u: URL;
  try { u = new URL(input.trim()); } catch { return { ok: false, error: "الرابط غير صالح" }; }
  if (u.protocol !== "https:") return { ok: false, error: "يجب أن يبدأ الرابط بـ https://" };
  if (u.username || u.password) return { ok: false, error: "لا تضع اسم مستخدم أو كلمة مرور داخل الرابط" };
  if ((u.pathname !== "/" && u.pathname !== "") || u.search || u.hash) return { ok: false, error: "اكتب عنوان الخادم فقط بدون مسار" };
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!h.includes(".") || h === "localhost" || /\.(local|internal|localhost|lan|home|corp)$/.test(h)) return { ok: false, error: "لا يُسمح بالعناوين المحلية أو الداخلية" };
  if (/^\d+(\.\d+){3}$/.test(h)) {
    const [a = 0, b = 0] = h.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224)
      return { ok: false, error: "لا يُسمح بالعناوين المحلية أو الداخلية" };
  }
  if (h.includes(":")) return { ok: false, error: "استخدم اسم نطاق بدلاً من عنوان IPv6" };
  return { ok: true, url: `https://${u.host}` };
}
