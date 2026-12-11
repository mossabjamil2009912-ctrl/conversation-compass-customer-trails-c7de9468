// Pure rules for the «فريق المستخدم» allow-list (shared by server and tests).
export function normPhone(raw: string): string {
  let d = raw.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("967") && d.length > 9) d = d.slice(3);
  return d.replace(/^0+/, "");
}

export function normName(raw: string): string {
  return raw.trim().replace(/[\u064B-\u065F\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").toLowerCase();
}

export type TeamMember = { id: string; name: string; phone: string; active: boolean };

export function matchMember(members: TeamMember[], name: string, phone: string): TeamMember | null {
  const p = normPhone(phone), n = normName(name);
  if (!p || !n) return null;
  return members.find((m) => m.active && normPhone(m.phone) === p && normName(m.name) === n) ?? null;
}
