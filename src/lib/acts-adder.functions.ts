import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { isEmptyEngineer, engineerStatusFor } from "./acts-adder";

// Private "add engineers" link: guarded by ENGINEER_ADDER_CODE (separate from the dashboard password).
// The adder can only create engineers (always pending review) and edit the ones added through this link.

function check(code: string) {
  const real = process.env["ENGINEER_ADDER_CODE"];
  if (!real || code !== real) throw new Error("الرمز غير صحيح");
}
const db = async () => (await import("@/lib/db.server")).supabaseAdmin;
const str = (n: number) => z.string().trim().max(n).optional().nullable().transform((v) => v || null);
const list = (n: number, m: number) => z.array(z.string().trim().min(1).max(m)).max(n).default([]);
const Url = z.string().url().max(2000);
const VIA = "adder";
const COLS = "id,name,phone,email,photo_url,specialty,years_exp,services,skills,tools,projects,governorate,city,extra_locations,bio,status,created_at";

export const adderCheck = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => { check(data.code); return { ok: true }; });

export const adderOptions = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    check(data.code);
    const sb = await db();
    const { data: rows } = await sb.from("acts_options").select("kind,value").order("created_at");
    const by = (k: string) => (rows ?? []).filter((r) => r.kind === k).map((r) => r.value);
    return { location: by("location"), service: by("service"), specialty: by("specialty") };
  });

export const adderListMine = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    check(data.code);
    const sb = await db();
    const { data: rows, error } = await sb.from("acts_engineers").select(COLS).eq("added_via", VIA).order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

const AdderInput = z.object({
  code: z.string().max(200), id: z.string().uuid().optional().nullable(),
  name: str(120), phone: z.string().trim().max(20).regex(/^[+\d\s-]*$/, "رقم الهاتف غير صحيح").optional().nullable(), email: str(200),
  photo_url: Url.nullable().optional(), specialty: str(120), years_exp: z.number().int().min(0).max(70).nullable().optional(),
  services: list(40, 120), skills: list(40, 80), tools: list(40, 80),
  governorate: str(100), city: str(100), extra_locations: list(20, 100), bio: str(2000),
  projects: z.array(z.object({ title: z.string().trim().max(160), desc: z.string().max(1000), images: z.array(Url).max(6) })).max(10).default([]),
  new_options: z.object({ location: list(20, 100), service: list(40, 120), specialty: list(5, 120) }).default({ location: [], service: [], specialty: [] }),
});

const SELF = "self";
const Phone = z.string().trim().transform((v) => v.replace(/\D/g, "")).pipe(z.string().min(6).max(15));
/** Writes the row; `via` decides which rows may be edited. Self mode edits only its own pending row by phone. */
async function saveRow(data: z.infer<typeof AdderInput>, via: string, ownPhone?: string, status: "pending" | "approved" = "pending") {
  const sb = await db();
  const { code: _c, id, new_options, ...r } = data;
  const row = {
    name: r.name ?? "", phone: ownPhone ?? (r.phone ?? "").replace(/\D/g, ""), email: r.email, photo_url: r.photo_url ?? null,
    specialty: r.specialty ?? "", years_exp: r.years_exp ?? 0, services: r.services, skills: r.skills, tools: r.tools,
    governorate: r.governorate, city: r.city, extra_locations: r.extra_locations, bio: r.bio,
    projects: r.projects.filter((p) => p.title || p.desc || p.images.length), updated_at: new Date().toISOString(),
  };
  if (id) {
    let q = sb.from("acts_engineers").update(row).eq("id", id).eq("added_via", via);
    if (ownPhone) q = q.eq("phone", ownPhone).eq("status", "pending");
    const { data: hit, error } = await q.select("id");
    if (error) throw new Error(error.message);
    if (!hit?.length) throw new Error("لا يمكن تعديل هذا المهندس");
  } else {
    const { error } = await sb.from("acts_engineers").insert({ ...row, kind: "engineer", status, added_via: via });
    if (error) throw new Error(error.message);
  }
  const opts = (["location", "service", "specialty"] as const).flatMap((k) => new_options[k].map((value) => ({ kind: k, value })));
  if (opts.length) await sb.from("acts_options").upsert(opts, { onConflict: "kind,value", ignoreDuplicates: true });
  return { ok: true };
}

export const joinOptions = createServerFn({ method: "POST" }).handler(async () => {
  const sb = await db();
  const { data: rows } = await sb.from("acts_options").select("kind,value").order("created_at");
  const by = (k: string) => (rows ?? []).filter((r) => r.kind === k).map((r) => r.value);
  return { location: by("location"), service: by("service"), specialty: by("specialty") };
});

/** The engineer's own pending self-registration, so they can edit it before review. */
export const joinLoad = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: Phone }).parse(d))
  .handler(async ({ data }) => {
    const sb = await db();
    const { data: row, error } = await sb.from("acts_engineers").select(COLS).eq("added_via", SELF).eq("phone", data.phone).eq("status", "pending").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw new Error("تعذر تحميل بيانات التسجيل، حاول مرة أخرى");
    return row ?? null;
  });

export const joinSave = createServerFn({ method: "POST" })
  .inputValidator((d) => {
    const v = AdderInput.extend({ phone: Phone }).parse(d);
    if (isEmptyEngineer(v)) throw new Error("املأ أي معلومة قبل الحفظ");
    return v;
  })
  .handler(async ({ data }) => saveRow(data, SELF, data.phone));

export const adderSaveEngineer = createServerFn({ method: "POST" })
  .inputValidator((d) => {
    const v = AdderInput.parse(d);
    if (isEmptyEngineer(v)) throw new Error("املأ أي معلومة قبل الحفظ");
    return v;
  })
  .handler(async ({ data }) => { check(data.code); return saveRow(data, VIA); });

/** Dashboard "add engineer": same form as the join link, saved approved (DASHBOARD_PASSWORD). */
export const adminAddEngineer = createServerFn({ method: "POST" })
  .inputValidator((d) => {
    const v = AdderInput.extend({ pw: z.string().max(200) }).parse(d);
    if (isEmptyEngineer(v)) throw new Error("املأ أي معلومة قبل الحفظ");
    return v;
  })
  .handler(async ({ data }) => {
    const real = process.env["DASHBOARD_PASSWORD"];
    if (!real || data.pw !== real) throw new Error("غير مصرح");
    const { pw: _p, ...rest } = data;
    return saveRow({ ...rest, id: null }, "admin", undefined, engineerStatusFor("admin"));
  });
