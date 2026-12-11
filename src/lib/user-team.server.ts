import { matchMember, normPhone, type TeamMember } from "./user-team";

export async function findTeamMember(name: string, phone: string): Promise<TeamMember | null> {
  const { supabaseAdmin } = await import("@/lib/db.server");
  const { data, error } = await supabaseAdmin.from("user_team").select("id,name,phone,active").eq("phone", normPhone(phone));
  if (error) throw new Error("تعذر التحقق الآن");
  return matchMember(data ?? [], name, phone);
}

export async function teamMemberActive(id: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/lib/db.server");
  const { data } = await supabaseAdmin.from("user_team").select("active").eq("id", id).maybeSingle();
  return Boolean(data?.active);
}
