import { isReadyPdf, studySmsBody, type StudyKind } from "@/lib/study-sms";
import { buildStudyLink } from "@/lib/study-link.server";

const QC_API = "https://aalcgjgocszngpcqzjih.supabase.co/functions/v1/public-api";
const BUCKET = "study-files";

type Sb = (typeof import("@/lib/db.server"))["supabaseAdmin"];

/** Sends the one-segment SMS for an uploaded study file; returns false while the file is not uploaded yet. */
export async function deliverStudySms(sb: Sb, code: string): Promise<boolean> {
  const { data: row } = await sb.from("study_sms").select("phone,status,kind").eq("code", code).maybeSingle();
  if (!row || row.status !== "pending") throw new Error("طلب غير صالح");
  const dl = await sb.storage.from(BUCKET).download(`${code}/system.pdf`);
  const bytes = dl.data ? new Uint8Array(await dl.data.arrayBuffer()) : null;
  if (!bytes || !isReadyPdf(bytes)) return false;
  const key = process.env["QUICKCONNECT_API_KEY"];
  if (!key) throw new Error("SMS not configured");
  const res = await fetch(`${QC_API}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": code },
    body: JSON.stringify({ to: row.phone, body: studySmsBody(buildStudyLink(code), row.kind as StudyKind), channel: "sms" }),
  });
  const txt = await res.text();
  await sb.from("study_sms").update({ status: res.ok ? "sent" : "failed", error: res.ok ? null : txt.slice(0, 500) }).eq("code", code);
  if (!res.ok) throw new Error("تعذر إرسال الرسالة");
  return true;
}

