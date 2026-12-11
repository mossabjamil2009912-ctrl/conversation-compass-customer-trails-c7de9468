/** Use the fixed acte.lovable.app redirector (short, one SMS), never a signed storage URL or caller-supplied origin. */
export function buildStudyLink(code: string): string {
  if (!/^[a-z0-9]{8}$/.test(code)) throw new Error("رمز الملف غير صالح");
  return `https://acte.lovable.app/s/${code}`;
}
