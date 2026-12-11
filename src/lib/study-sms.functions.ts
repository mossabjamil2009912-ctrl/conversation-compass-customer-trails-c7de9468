import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { STUDY_KINDS, SMS_COOLDOWN_MS, normalizeYemeniPhone, sendAfterFor } from "@/lib/study-sms";

export { isReadyPdf } from "@/lib/study-sms";

const BUCKET = "study-files";
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");

/** Step 1: reserve a link code for a phone and return the PDF upload slot. `delayed` = customer request texted 3 minutes later. */
export const prepareStudySms = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().max(30), customer: z.string().max(120).optional(), kind: z.enum(STUDY_KINDS).optional(), delayed: z.boolean().optional() }).parse(d))
  .handler(async ({ data }) => {
    const phone = normalizeYemeniPhone(data.phone);
    if (!phone) throw new Error("رقم الجوال اليمني غير صحيح");
    const kind = data.kind ?? "system";
    const { supabaseAdmin: sb } = await import("@/lib/db.server");
    const since = new Date(Date.now() - SMS_COOLDOWN_MS).toISOString();
    const { count } = await sb.from("study_sms").select("id", { count: "exact", head: true }).eq("phone", phone).eq("kind", kind).gte("created_at", since);
    if ((count ?? 0) > 0) return { skipped: true as const };
    const code = newCode();
    const { error } = await sb.from("study_sms").insert({ code, phone, kind, customer: data.customer ?? null, send_after: data.delayed ? sendAfterFor(Date.now()) : null });
    if (error) throw new Error(error.message);
    const path = `${code}/system.pdf`;
    const r = await sb.storage.from(BUCKET).createSignedUploadUrl(path);
    if (r.error || !r.data) throw new Error(r.error?.message ?? "upload slot");
    return { skipped: false as const, code, slots: [{ kind, path, token: r.data.token }] };
  });

/** Step 2 (immediate requests): after upload, send one SMS segment with the redirector link. */
export const sendStudySms = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().regex(/^[a-z0-9]{8}$/), origin: z.string().url() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: sb } = await import("@/lib/db.server");
    const { deliverStudySms } = await import("@/lib/study-sms.server");
    if (!(await deliverStudySms(sb, data.code))) throw new Error("الملف غير جاهز");
    return { ok: true };
  });
