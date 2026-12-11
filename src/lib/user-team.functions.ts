import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { normPhone } from "./user-team";

function check(pw: string) {
  const real = process.env["DASHBOARD_PASSWORD"];
  if (!real || pw !== real) throw new Error("كلمة المرور غير صحيحة");
}

export const listTeam = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string() }).parse(d))
  .handler(async ({ data }) => {
    check(data.pw);
    const { supabaseAdmin } = await import("@/lib/db.server");
    const [t, q] = await Promise.all([
      supabaseAdmin.from("user_team").select("id,name,phone,active,created_at").order("created_at"),
      supabaseAdmin.from("quotes").select("created_by_team_id").not("created_by_team_id", "is", null),
    ]);
    if (t.error) throw new Error(t.error.message);
    const counts: Record<string, number> = {};
    for (const r of q.data ?? []) if (r.created_by_team_id) counts[r.created_by_team_id] = (counts[r.created_by_team_id] ?? 0) + 1;
    return (t.data ?? []).map((m) => ({ ...m, quotes: counts[m.id] ?? 0 }));
  });

export const saveTeamMember = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string(), id: z.string().uuid().optional(), name: z.string().trim().min(2).max(120), phone: z.string().max(40), active: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    check(data.pw);
    const phone = normPhone(data.phone);
    if (phone.length < 7 || phone.length > 12) throw new Error("رقم الجوال غير صحيح");
    const { supabaseAdmin } = await import("@/lib/db.server");
    const row = { name: data.name, phone, active: data.active };
    const { error } = data.id
      ? await supabaseAdmin.from("user_team").update(row).eq("id", data.id)
      : await supabaseAdmin.from("user_team").insert(row);
    if (error) throw new Error(error.code === "23505" ? "هذا الرقم مسجل مسبقاً" : error.message);
    return { ok: true };
  });

export const deleteTeamMember = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    check(data.pw);
    const { supabaseAdmin } = await import("@/lib/db.server");
    const { error } = await supabaseAdmin.from("user_team").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listMemberQuotes = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    check(data.pw);
    const { supabaseAdmin } = await import("@/lib/db.server");
    const { data: rows, error } = await supabaseAdmin.from("quotes")
      .select("id,quote_no,customer_name,phone,city,total,items,notes,created_at")
      .eq("created_by_team_id", data.id).order("created_at", { ascending: false }).limit(300);
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r) => ({ ...r, items: (Array.isArray(r.items) ? r.items : []) as { name: string; qty: number; price: number; unit: string | null }[] }));
  });
