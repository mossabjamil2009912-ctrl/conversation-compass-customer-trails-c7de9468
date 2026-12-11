import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { parseVisibility } from "./customer-link";

/** Opens the customer link: quote-only session; a valid bot token carries the WhatsApp phone. */
export const enterCustomer = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ t: z.string().max(80).optional() }).parse(d))
  .handler(async ({ data }) => {
    const { quoteSession } = await import("./quote-access.server");
    const { readCustomerToken } = await import("./customer-link.server");
    const { normalizeYemeniPhone } = await import("./study-sms");
    const raw = data.t ? readCustomerToken(data.t, process.env["BOT_INGEST_SECRET"]) : null;
    const phone = raw ? normalizeYemeniPhone(raw) || null : null;
    const session = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
    const keep = session.data.customer ? session.data.quoteIds ?? [] : [];
    await session.clear();
    await session.update(phone ? { mode: "user", customer: true, quoteIds: keep, phone } : { mode: "user", customer: true, quoteIds: keep });
    return { phone };
  });

export const getCustomerVisibility = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/lib/db.server");
  const { data } = await supabaseAdmin.from("app_settings").select("text_value").eq("key", "customer_visibility").maybeSingle();
  return parseVisibility(data?.text_value);
});

export const saveCustomerVisibility = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string().max(200), hidden: z.array(z.string().max(100)).max(2000) }).parse(d))
  .handler(async ({ data }) => {
    const { validCustomerSettingsPassword } = await import("./customer-link.server");
    if (!validCustomerSettingsPassword(data.pw, process.env["DASHBOARD_PASSWORD"])) throw new Error("كلمة المرور غير صحيحة");
    const { supabaseAdmin } = await import("@/lib/db.server");
    const { error } = await supabaseAdmin.from("app_settings").upsert({ key: "customer_visibility", value: 0, text_value: JSON.stringify({ hidden: data.hidden }), updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** «متابعة الشراء» from the customer link: one pending order for a quote this visitor made (or an admin preview). */
export const createCustomerOrder = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({
    pw: z.string().max(200),
    quote_id: z.string().uuid(),
    name: z.string().trim().min(2).max(120),
    method: z.enum(["network", "wallet", "cod"]),
    detail: z.string().max(120),
    phone: z.string().max(30),
  }).parse(d))
  .handler(async ({ data }) => {
    const { requireQuoteAccess } = await import("./quote-access.server");
    const { normalizeYemeniPhone } = await import("./study-sms");
    const { methodText } = await import("./customer-buy");
    const access = await requireQuoteAccess(data.pw, process.env["DASHBOARD_PASSWORD"], process.env["QUOTE_SESSION_SECRET"]);
    if (access.mode === "user" && !(access.session?.data.quoteIds ?? []).includes(data.quote_id)) throw new Error("غير مصرح");
    const phone = normalizeYemeniPhone(data.phone);
    if (!phone) throw new Error("رقم الجوال اليمني غير صحيح");
    if (data.method !== "cod" && data.detail.trim().length < 2) throw new Error("اكتب الاسم المطلوب");
    const { supabaseAdmin } = await import("@/lib/db.server");
    const { data: q, error: qe } = await supabaseAdmin.from("quotes").select("quote_no,total,city").eq("id", data.quote_id).maybeSingle();
    if (qe || !q) throw new Error("عرض السعر غير موجود");
    const { error } = await supabaseAdmin.from("orders").insert({
      phone, name: data.name, city: q.city, amount: `$${Number(q.total).toLocaleString("en-US")}`,
      details: `عرض سعر ${q.quote_no} — من رابط العملاء`, invoice_no: q.quote_no, method: methodText(data.method, data.detail),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** «إرشيف عروض العملاء»: everyone who made a quote through the customer link, with their quotes. */
export const listCustomerQuotes = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const real = process.env["DASHBOARD_PASSWORD"];
    if (!real || data.pw !== real) throw new Error("كلمة المرور غير صحيحة");
    const { supabaseAdmin } = await import("@/lib/db.server");
    const { groupCustomerQuotes } = await import("./customer-quotes");
    const { data: rows, error } = await supabaseAdmin.from("quotes")
      .select("id,quote_no,customer_name,phone,city,total,items,notes,created_at")
      .eq("created_via", "customer").order("created_at", { ascending: false }).limit(500);
    if (error) throw new Error(error.message);
    return groupCustomerQuotes((rows ?? []).map((r) => ({ ...r, total: Number(r.total), items: (Array.isArray(r.items) ? r.items : []) as { name: string; qty: number; price: number; unit: string | null }[] })));
  });
