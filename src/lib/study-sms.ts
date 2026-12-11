// Shared rules for the study-link SMS (browser-safe).
export const STUDY_KINDS = ["system", "pvsyst", "sld", "feas"] as const;
export type StudyKind = (typeof STUDY_KINDS)[number];
/** Customer-link requests are texted this long after the request («خلال 3 دقائق»). */
export const CUSTOMER_SMS_DELAY_MS = 3 * 60 * 1000;
export const sendAfterFor = (now: number) => new Date(now + CUSTOMER_SMS_DELAY_MS).toISOString();
export const STUDY_TITLES: Record<StudyKind, string> = { system: "ملف المنظومة", pvsyst: "دراسة PVsyst", sld: "مخطط SLD", feas: "دراسة الجدوى الاقتصادية" };
const SMS_HEAD: Record<StudyKind, string> = { system: "ملف منظومتك جاهز", pvsyst: "دراسة PVsyst جاهزة", sld: "مخطط SLD جاهز", feas: "دراسة الجدوى جاهزة" };

export const CONTACT_PHONE = "773903901";
export const SMS_COOLDOWN_MS = 2 * 60 * 1000;
export const SMS_SINGLE_PART_LIMIT = 70;

const toLatin = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
/** Yemeni mobile (77/78/73/71/70, 9 digits, optional 0/967/+967) → "+9677XXXXXXXX", else null. */
export function normalizeYemeniPhone(raw: string): string | null {
  let s = toLatin(raw).replace(/[\s\-().]/g, "");
  if (s.startsWith("+")) s = s.slice(1); else if (s.startsWith("00")) s = s.slice(2);
  if (s.startsWith("967")) s = s.slice(3);
  s = s.replace(/^0/, "");
  return /^7[01378]\d{7}$/.test(s) ? "+967" + s : null;
}

/** The single study SMS: Arabic heading then the system-file link; must fit one 70-char Arabic segment. */
export function studySmsBody(link: string, kind: StudyKind = "system"): string {
  if (!/^https:\/\/[\x21-\x7e]+$/.test(link)) throw new Error("رابط غير صالح للرسالة");
  const body = `شركة أكتس: ${SMS_HEAD[kind]}\n${link}`;
  if (body.length > SMS_SINGLE_PART_LIMIT) throw new Error("الرسالة أطول من رسالة واحدة");
  return body;
}

/** A finished file: real size and a PDF header. */
export const isReadyPdf = (b: Uint8Array) => b.length >= 10_000 && String.fromCharCode(...b.slice(0, 5)) === "%PDF-";
