import { createHmac, timingSafeEqual } from "node:crypto";

const sig = (phone: string, secret: string) => createHmac("sha256", secret).update(`customer:${phone}`).digest("base64url").slice(0, 22);

export function makeCustomerToken(phone: string, secret: string | undefined): string {
  if (!secret) throw new Error("missing secret");
  return `${phone}.${sig(phone, secret)}`;
}

export function readCustomerToken(token: string, secret: string | undefined): string | null {
  if (!secret) return null;
  const [phone, s] = token.split(".");
  if (!phone || !s || !/^\d{9,15}$/.test(phone)) return null;
  const a = Buffer.from(s), b = Buffer.from(sig(phone, secret));
  return a.length === b.length && timingSafeEqual(a, b) ? phone : null;
}

export function validCustomerSettingsPassword(password: string, expected: string | undefined): boolean {
  if (!expected) return false;
  const a = Buffer.from(password), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
