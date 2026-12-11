import { normalizeYemeniPhone } from "./study-sms";

/** Support registration phone: 9 digits starting with 77, 78, 71, 70 or 73 (an optional 967 / 0 prefix is stripped). */
export function isValidSupportPhone(raw: string): boolean {
  return normalizeYemeniPhone(raw) !== null;
}

export const SUPPORT_PHONE_ERROR = "رقم غير صحيح: 9 أرقام تبدأ بـ 77 أو 78 أو 71 أو 70 أو 73";

/** Random id for this device, kept in browser storage, that locks the support name and phone. */
export function supportDeviceId(): string {
  const k = "actes_support_device";
  let id = localStorage.getItem(k);
  if (!id || !/^[a-f0-9-]{32,40}$/.test(id)) { id = crypto.randomUUID(); localStorage.setItem(k, id); }
  return id;
}
