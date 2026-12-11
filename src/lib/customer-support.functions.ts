import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Preview = z.object({ pw: z.string().max(200), phone: z.string().max(30), since: z.string().max(40) }).optional();

/** Who is chatting: the customer session, or a CRM preview guarded by the dashboard password. */
async function chatter(preview: z.infer<typeof Preview>): Promise<{ phone: string | null; since?: string | undefined; name?: string | undefined }> {
  if (preview) {
    const { validCustomerSettingsPassword } = await import("./customer-link.server");
    if (!validCustomerSettingsPassword(preview.pw, process.env["DASHBOARD_PASSWORD"])) throw new Error("كلمة المرور غير صحيحة");
    const { normalizeYemeniPhone } = await import("./study-sms");
    return { phone: normalizeYemeniPhone(preview.phone) || null, since: preview.since };
  }
  const s = await customerSession();
  return { phone: s.data.phone ?? null, since: s.data.supportSince, name: s.data.name };
}

async function customerSession() {
  const { quoteSession } = await import("./quote-access.server");
  const session = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
  if (!session.data.customer) throw new Error("افتح مسار العملاء أولاً");
  return session;
}

const DeviceId = z.string().regex(/^[a-f0-9-]{32,40}$/);

/** Who is chatting: the name and phone this device registered once; they cannot be changed from the same device. */
export const supportState = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ deviceId: DeviceId }).parse(d))
  .handler(async ({ data }) => {
    const session = await customerSession();
    const { supabaseAdmin } = await import("@/lib/db.server");
    const { data: dev } = await supabaseAdmin.from("support_devices").select("phone, name, created_at").eq("device_id", data.deviceId).maybeSingle();
    if (!dev) return { phone: null, name: null };
    if (session.data.phone !== dev.phone || session.data.name !== dev.name) await session.update({ ...session.data, phone: dev.phone, name: dev.name, supportSince: dev.created_at });
    return { phone: dev.phone, name: dev.name };
  });

/** First visit only: register name + phone for this device. A registered device keeps its original details. */
export const supportStart = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ deviceId: DeviceId, name: z.string().trim().min(1, "اكتب اسمك").max(120), phone: z.string().max(30) }).parse(d))
  .handler(async ({ data }) => {
    const { normalizeYemeniPhone } = await import("./study-sms");
    const { SUPPORT_PHONE_ERROR } = await import("./support-phone");
    const { supabaseAdmin } = await import("@/lib/db.server");
    const session = await customerSession();
    const { data: dev } = await supabaseAdmin.from("support_devices").select("phone, name, created_at").eq("device_id", data.deviceId).maybeSingle();
    if (dev) {
      await session.update({ ...session.data, phone: dev.phone, name: dev.name, supportSince: dev.created_at });
      return { phone: dev.phone, name: dev.name };
    }
    const phone = normalizeYemeniPhone(data.phone);
    if (!phone) throw new Error(SUPPORT_PHONE_ERROR);
    const now = new Date().toISOString();
    const { error } = await supabaseAdmin.from("support_devices").insert({ device_id: data.deviceId, phone, name: data.name, created_at: now });
    if (error) throw new Error("تعذر التسجيل، حاول مرة أخرى");
    await session.update({ ...session.data, phone, name: data.name, supportSince: now });
    return { phone, name: data.name };
  });

export const supportList = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ preview: Preview }).parse(d ?? {}))
  .handler(async ({ data: input }) => {
  const who = await chatter(input.preview);
  const phone = who.phone;
  if (!phone) return [];
  const { storedPhone } = await import("./support-channel");
  const { supabaseAdmin } = await import("@/lib/db.server");
  const { data: c } = await supabaseAdmin.from("customers").select("id").eq("phone", storedPhone(phone)).maybeSingle();
  if (!c) return [];
  let q = supabaseAdmin.from("messages").select("id, direction, text, created_at").eq("customer_id", c.id);
  if (who.since) q = q.gte("created_at", who.since);
  const { data: rows } = await q.order("created_at", { ascending: false }).limit(200);
  return (rows ?? []).reverse();
});

export const supportSend = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ text: z.string().trim().min(1).max(2000), name: z.string().trim().max(120).optional(), preview: Preview }).parse(d))
  .handler(async ({ data }) => {
    const who = await chatter(data.preview);
    if (!who.phone) throw new Error("اكتب رقم جوالك أولاً");
    // A registered device always uses its locked name; only the CRM preview may pass one.
    if (!data.preview) data = { ...data, ...(who.name ? { name: who.name } : {}) };
    const { storedPhone } = await import("./support-channel");
    const phone = storedPhone(who.phone);
    const { supabaseAdmin } = await import("@/lib/db.server");
    const now = new Date().toISOString();
    let { data: c } = await supabaseAdmin.from("customers").select("id, unread, blocked, name").eq("phone", phone).maybeSingle();
    if (!c) {
      const ins = await supabaseAdmin.from("customers").insert({ phone, name: data.name || null, last_message: data.text, last_at: now }).select("id, unread, blocked, name").single();
      if (ins.error || !ins.data) throw new Error("تعذر الإرسال");
      c = ins.data;
    }
    const { error } = await supabaseAdmin.from("messages").insert({ customer_id: c.id, direction: "customer", kind: "text", text: data.text });
    if (error) throw new Error("تعذر الإرسال");
    await supabaseAdmin.from("customers").update({
      app_chat: true, support_mode: true, unread: (c.unread ?? 0) + 1, last_message: data.text, last_at: now,
      ...(c.blocked ? {} : { deleted_at: null }), ...(!c.name && data.name ? { name: data.name } : {}),
    }).eq("id", c.id);
    const { data: open } = await supabaseAdmin.from("support_tickets").select("id").eq("customer_id", c.id).neq("status", "resolved").limit(1);
    if (!open?.length) await supabaseAdmin.from("support_tickets").insert({ phone, customer_id: c.id, name: c.name ?? data.name ?? null, issue_type: "محادثة من تطبيق العملاء", description: data.text });
    return { ok: true };
  });

/** Support replies the customer has not seen yet (team messages after `after`), for in-app alerts. */
export const supportUnseen = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ after: z.string().max(40).nullable() }).parse(d))
  .handler(async ({ data }) => {
    const s = await customerSession();
    const phone = s.data.phone;
    if (!phone) return { count: 0, latest: null };
    const { storedPhone } = await import("./support-channel");
    const { supabaseAdmin } = await import("@/lib/db.server");
    const { data: c } = await supabaseAdmin.from("customers").select("id").eq("phone", storedPhone(phone)).maybeSingle();
    if (!c) return { count: 0, latest: null };
    const from = [data.after, s.data.supportSince].filter((x): x is string => Boolean(x)).sort().pop();
    let q = supabaseAdmin.from("messages").select("id, direction, text, created_at", { count: "exact" }).eq("customer_id", c.id).neq("direction", "customer");
    if (from) q = q.gt("created_at", from);
    const { data: rows, count } = await q.order("created_at", { ascending: false }).limit(1);
    return { count: count ?? 0, latest: rows?.[0] ?? null };
  });

/** Save this phone's push-notification token so team replies reach it while the app is closed. */
export const supportRegisterPush = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: z.string().min(20).max(4096) }).parse(d))
  .handler(async ({ data }) => {
    const s = await customerSession();
    if (!s.data.phone) throw new Error("سجّل في الدعم الفني أولاً");
    const { storedPhone } = await import("./support-channel");
    const { supabaseAdmin } = await import("@/lib/db.server");
    await supabaseAdmin.from("customer_push_tokens").upsert({ token: data.token, phone: storedPhone(s.data.phone) }, { onConflict: "token" });
    return { ok: true };
  });
