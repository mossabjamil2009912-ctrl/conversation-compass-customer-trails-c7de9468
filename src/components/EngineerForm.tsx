import { useEffect, useState, type ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Plus, X, Check, Pencil, MapPin, LocateFixed, ImagePlus, LogOut, GraduationCap, Wrench, Clock, Briefcase, Users, ChevronDown, Search, type LucideIcon } from "lucide-react";
import { adderCheck, adderOptions, adderListMine, adderSaveEngineer, joinOptions, joinLoad, joinSave, adminAddEngineer } from "@/lib/acts-adder.functions";
import { actsUpload } from "@/lib/acts.functions";
import { SPECIALTIES, SERVICE_GROUPS, GOVERNORATES, ENG_STATUS } from "@/lib/acts-data";
import { useBackLayer } from "@/lib/use-back-layer";
import { restoreEngineerForm } from "@/lib/acts-adder";
import { Button } from "@/components/ui/button";


const inp = "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary";
const sm = "w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-primary";
const btn = "rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50";
const CODE_KEY = "actes-adder-code";
const DRAFT_KEY = "actes-adder-draft";

type Project = { title: string; desc: string; images: string[] };
type Form = { id: string | null; name: string; phone: string; email: string; photo_url: string | null; specialty: string; years_exp: string; services: string[]; skills: string[]; tools: string[]; governorate: string; city: string; extra_locations: string[]; bio: string; projects: Project[] };
const blank = (): Form => ({ id: null, name: "", phone: "", email: "", photo_url: null, specialty: "", years_exp: "", services: [], skills: [], tools: [], governorate: "", city: "", extra_locations: [], bio: "", projects: [] });

/** Square-crop and shrink an image in the browser before upload. */
async function shrink(f: File, size: number, square: boolean): Promise<{ b64: string; mime: string; name: string }> {
  const img = await createImageBitmap(f);
  const s = square ? Math.min(img.width, img.height) : 0;
  const sw = square ? s : img.width, sh = square ? s : img.height;
  const k = Math.min(1, size / Math.max(sw, sh));
  const c = document.createElement("canvas"); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  c.getContext("2d")!.drawImage(img, square ? (img.width - s) / 2 : 0, square ? (img.height - s) / 2 : 0, sw, sh, 0, 0, c.width, c.height);
  return { b64: c.toDataURL("image/jpeg", 0.85).split(",")[1] ?? "", mime: "image/jpeg", name: f.name.replace(/\.[^.]+$/, "") + ".jpg" };
}

export function AddEngineers() {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => { setCode(sessionStorage.getItem(CODE_KEY)); }, []);
  if (!code) return <Gate onOk={(c) => { sessionStorage.setItem(CODE_KEY, c); setCode(c); }} />;
  return <Adder code={code} onLogout={() => { sessionStorage.removeItem(CODE_KEY); setCode(null); }} />;
}

function Gate({ onOk }: { onOk: (c: string) => void }) {
  const check = useServerFn(adderCheck);
  const [c, setC] = useState("");
  const m = useMutation({ mutationFn: (v: string) => check({ data: { code: v } }), onSuccess: (_r, v) => onOk(v) });
  return (
    <div dir="rtl" className="flex min-h-screen items-center justify-center bg-background p-4">
      <form className="w-full max-w-sm space-y-3 rounded-2xl border border-border bg-card p-5" onSubmit={(e) => { e.preventDefault(); m.mutate(c.trim()); }}>
        <h1 className="text-lg font-bold">إضافة مهندسين — بوابة مهندسي أكتس</h1>
        <label className="block space-y-1 text-sm font-semibold"><span>رمز الدخول</span><input type="password" className={inp} value={c} onChange={(e) => setC(e.target.value)} autoFocus /></label>
        {m.error && <p className="text-sm text-destructive">{(m.error as Error).message}</p>}
        <button className={`${btn} w-full`} disabled={!c.trim() || m.isPending}>{m.isPending ? "جارٍ التحقق..." : "دخول"}</button>
      </form>
    </div>
  );
}

function Adder({ code, phone, onLogout, admin }: { code?: string; phone?: string; onLogout: () => void; admin?: { pw: string; onSaved: () => void } }) {
  const self = phone !== undefined;
  const adminSave = useServerFn(adminAddEngineer);
  const qc = useQueryClient();
  const loadOpts = useServerFn(adderOptions), loadMine = useServerFn(adderListMine), saveAdder = useServerFn(adderSaveEngineer), up = useServerFn(actsUpload);
  const jOpts = useServerFn(joinOptions), jLoad = useServerFn(joinLoad), jSave = useServerFn(joinSave);
  const opts = useQuery({ queryKey: ["adder-options", self || !!admin], queryFn: () => self || admin ? jOpts() : loadOpts({ data: { code: code ?? "" } }) });
  const mine = useQuery({ queryKey: ["adder-mine"], queryFn: () => loadMine({ data: { code: code ?? "" } }), enabled: !self && !admin });
  const own = useQuery({ queryKey: ["join-own", phone], queryFn: () => jLoad({ data: { phone: phone ?? "" } }), enabled: self });
  const [f, setF] = useState<Form>(() => self ? { ...blank(), phone: phone ?? "" } : blank());
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(0);
  const [locating, setLocating] = useState(false);
  const [projOpen, setProjOpen] = useState(false);
  const [mineOpen, setMineOpen] = useState(false);
  const [newOpts, setNewOpts] = useState({ location: [] as string[], service: [] as string[], specialty: [] as string[] });

  const draftKey = admin ? `${DRAFT_KEY}-admin` : self ? `${DRAFT_KEY}-self-${phone}` : DRAFT_KEY;
  const [initializedKey, setInitializedKey] = useState<string | null>(null);
  useEffect(() => {
    if (initializedKey === draftKey || (self && (!own.isSuccess || own.isFetching))) return;
    let draft: Partial<Form> | null = null;
    try { const d = localStorage.getItem(draftKey); if (d) draft = JSON.parse(d); } catch { /* ignore broken draft */ }
    const empty = self ? { ...blank(), phone: phone ?? "" } : blank();
    setF(self ? restoreEngineerForm(own.data ? toForm(own.data) : null, draft, empty) : { ...empty, ...draft });
    setInitializedKey(draftKey);
  }, [draftKey, initializedKey, self, phone, own.data, own.isSuccess, own.isFetching]);
  useEffect(() => {
    if (!done && initializedKey === draftKey) {
      try { localStorage.setItem(draftKey, JSON.stringify(f)); } catch { /* storage may be unavailable */ }
    }
  }, [f, draftKey, initializedKey, done]);
  useBackLayer(self || !!f.id, () => self ? onLogout() : setF(blank()));

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));
  const toggle = (k: "services" | "extra_locations", v: string) => setF((p) => ({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v] }));
  const remember = (k: keyof typeof newOpts, v: string) => setNewOpts((p) => ({ ...p, [k]: p[k].includes(v) ? p[k] : [...p[k], v] }));

  const upload = async (file: File, square: boolean) => {
    setBusy((n) => n + 1);
    try { const s = await shrink(file, square ? 600 : 1400, square); return (await up({ data: { file_name: s.name, mime: s.mime, b64: s.b64 } })).url; }
    finally { setBusy((n) => n - 1); }
  };

  const m = useMutation({
    mutationFn: () => { const d = {
      code: code ?? "", id: f.id, name: f.name, phone: f.phone, email: f.email, photo_url: f.photo_url, specialty: f.specialty,
      years_exp: f.years_exp ? Math.max(0, Math.min(70, parseInt(f.years_exp) || 0)) : null, services: f.services, skills: f.skills, tools: f.tools,
      governorate: f.governorate, city: f.city, extra_locations: f.extra_locations, bio: f.bio, projects: f.projects, new_options: newOpts,
    }; if (admin) return adminSave({ data: { ...d, pw: admin.pw } }); return self ? jSave({ data: { ...d, phone: phone ?? "" } }) : saveAdder({ data: d }); },
    onSuccess: () => { if (admin) { localStorage.removeItem(draftKey); qc.invalidateQueries({ queryKey: ["adder-options"] }); admin.onSaved(); return; } setDone(true); if (self) setInitializedKey(null); else setF(blank()); setNewOpts({ location: [], service: [], specialty: [] }); localStorage.removeItem(draftKey); qc.invalidateQueries({ queryKey: ["join-own"] }); qc.invalidateQueries({ queryKey: ["adder-mine"] }); qc.invalidateQueries({ queryKey: ["adder-options"] }); window.scrollTo({ top: 0 }); },
  });
  if (!self && !admin && m.error && /الرمز غير صحيح/.test((m.error as Error).message)) onLogout();
  if (self && done) return <JoinDone onEdit={() => setDone(false)} onLogout={onLogout} />;
  if (self && initializedKey !== draftKey) return (
    <div dir="rtl" className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background p-4">
      <p className={own.isError ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{own.isError ? "تعذر تحميل بياناتك، حاول مرة أخرى." : "جارٍ تحميل بياناتك..."}</p>
      {own.isError && <Button onClick={() => own.refetch()}>إعادة المحاولة</Button>}
      <Button variant="ghost" onClick={onLogout}>خروج</Button>
    </div>
  );

  const specialties = [...new Set([...SPECIALTIES, ...(opts.data?.specialty ?? []), ...newOpts.specialty])];
  const locations = [...new Set([...GOVERNORATES, ...(opts.data?.location ?? []), ...newOpts.location])];
  const customServices = [...new Set([...(opts.data?.service ?? []), ...newOpts.service, ...f.services])].filter((x) => !SERVICE_GROUPS.some(([, l]) => l.includes(x)));
  const phoneBad = f.phone.trim() !== "" && !/^[+\d\s-]{6,20}$/.test(f.phone.trim());
  const filled = [f.photo_url, f.name, f.phone, f.governorate || f.extra_locations.length, f.services.length, f.specialty, f.projects.length].filter(Boolean).length;

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(async (p) => {
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&accept-language=ar&lat=${p.coords.latitude}&lon=${p.coords.longitude}`);
        const j = await r.json() as { address?: { city?: string; town?: string; village?: string; state?: string } };
        const a = j.address ?? {};
        setF((x) => ({ ...x, city: x.city || a.city || a.town || a.village || "", governorate: x.governorate || GOVERNORATES.find((g) => a.state?.includes(g.replace("محافظة ", ""))) || x.governorate }));
      } catch { /* location lookup is best effort */ } finally { setLocating(false); }
    }, () => setLocating(false));
  };

  return (
    <div dir="rtl" className="mx-auto flex h-dvh max-w-2xl flex-col gap-3 overflow-hidden bg-background p-3">
      <header className="flex items-center justify-between">
        <h1 className="text-base font-bold">{self ? (f.id ? "تعديل طلب الانضمام" : "سجّل بياناتك") : f.id ? "تعديل مهندس" : "إضافة مهندس"} — بوابة مهندسي أكتس</h1>
        <button type="button" onClick={onLogout} className="inline-flex items-center gap-1 text-xs text-muted-foreground">{admin ? <><X className="h-3 w-3" />إغلاق</> : <><LogOut className="h-3 w-3" />خروج</>}</button>
      </header>
      <div className="h-1 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${(filled / 7) * 100}%` }} /></div>

      {done && <div className="flex items-center justify-between rounded-xl border border-primary bg-primary/5 p-2.5 text-sm"><span className="flex items-center gap-2 font-bold"><Check className="h-4 w-4 text-primary" />تم الحفظ، وسيظهر بعد المراجعة.</span><button className="text-xs font-bold text-primary" onClick={() => setDone(false)}>إضافة مهندس آخر</button></div>}

      <section className="space-y-3 rounded-2xl border border-border bg-card p-3">
        <div className="flex items-center gap-3">
          <label className="relative flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-border bg-muted">
            {f.photo_url ? <img src={f.photo_url} alt="" className="h-full w-full object-cover" /> : <Camera className="h-5 w-5 text-muted-foreground" />}
            <input type="file" accept="image/*" className="hidden" aria-label="صورة المهندس" onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) set("photo_url", await upload(file, true)); }} />
          </label>
          <div className="min-w-0 flex-1 space-y-1.5">
            <input className={sm} placeholder="الاسم" aria-label="الاسم" value={f.name} onChange={(e) => set("name", e.target.value)} />
            <input className={sm} placeholder="رقم الهاتف / واتساب" aria-label="رقم الهاتف" dir="ltr" inputMode="tel" readOnly={self} value={f.phone} onChange={(e) => set("phone", e.target.value)} />
            <input className={sm} placeholder="البريد الإلكتروني" aria-label="البريد" dir="ltr" value={f.email} onChange={(e) => set("email", e.target.value)} />
          </div>
        </div>
        {phoneBad && <p className="text-xs text-destructive">رقم الهاتف غير صحيح</p>}
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
          <Picker icon={GraduationCap} label="التخصص" value={f.specialty ? [f.specialty] : []} groups={[["", specialties]]} onChange={(v) => set("specialty", v[0] ?? "")} addLabel="تخصص آخر" onAdd={(v) => { remember("specialty", v); set("specialty", v); }} />
          <Picker icon={MapPin} label="المحافظة" value={f.governorate ? [f.governorate] : []} groups={[["", locations]]} onChange={(v) => set("governorate", v[0] ?? "")} addLabel="موقع آخر" onAdd={(v) => { if (!GOVERNORATES.includes(v)) remember("location", v); set("governorate", v); }}
            extra={<button type="button" onClick={locate} disabled={locating} className="inline-flex items-center gap-1 text-xs font-semibold text-primary"><LocateFixed className="h-3.5 w-3.5" />{locating ? "جارٍ تحديد الموقع..." : "موقعي الحالي"}</button>} />
          <Picker icon={Wrench} label="الخدمات" multi value={f.services} groups={[...SERVICE_GROUPS, ...(customServices.length ? [["خدمات أخرى", customServices] as [string, string[]]] : [])]} onChange={(v) => set("services", v)} addLabel="خدمة أخرى" onAdd={(v) => { remember("service", v); if (!f.services.includes(v)) toggle("services", v); }} />
          <label className="flex w-full items-center gap-3 bg-card px-3 py-2"><Clock className="h-4 w-4 shrink-0 text-primary" /><span className="flex-1 text-sm font-semibold">سنوات الخبرة</span><input className="w-16 rounded-lg border border-border bg-background px-2 py-1 text-center text-sm outline-none focus:border-primary" inputMode="numeric" aria-label="سنوات الخبرة" value={f.years_exp} onChange={(e) => set("years_exp", e.target.value.replace(/\D/g, "").slice(0, 2))} /></label>
          <RowBtn icon={Briefcase} label="المشاريع السابقة" value={f.projects.length ? `${f.projects.length} ${f.projects.length > 2 ? "مشاريع" : "مشروع"}` : "إضافة"} onClick={() => setProjOpen(true)} />
          {!self && !admin && <RowBtn icon={Users} label="المهندسون الذين أضفتهم" value={mine.data ? String(mine.data.length) : ""} onClick={() => setMineOpen(true)} />}
        </div>
      </section>
      <div className="flex-1" />

      <Sheet open={projOpen} title="المشاريع السابقة" icon={Briefcase} onClose={() => setProjOpen(false)}>
        {f.projects.map((p, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-border p-3">
            <div className="flex items-center gap-2"><input className={inp} placeholder="عنوان المشروع" aria-label={`عنوان المشروع ${i + 1}`} value={p.title} onChange={(e) => set("projects", f.projects.map((x, j) => j === i ? { ...x, title: e.target.value } : x))} />
              <button type="button" aria-label="حذف المشروع" onClick={() => set("projects", f.projects.filter((_, j) => j !== i))}><X className="h-4 w-4 text-muted-foreground" /></button></div>
            <textarea className={inp} rows={2} placeholder="وصف قصير: القدرة، المكان، ما تم تنفيذه" aria-label={`وصف المشروع ${i + 1}`} value={p.desc} onChange={(e) => set("projects", f.projects.map((x, j) => j === i ? { ...x, desc: e.target.value } : x))} />
            <div className="flex flex-wrap gap-2">
              {p.images.map((u) => <div key={u} className="relative h-16 w-16 overflow-hidden rounded-lg"><img src={u} alt="" className="h-full w-full object-cover" /><button type="button" aria-label="حذف الصورة" className="absolute left-0 top-0 rounded-bl bg-background/80 p-0.5" onClick={() => set("projects", f.projects.map((x, j) => j === i ? { ...x, images: x.images.filter((y) => y !== u) } : x))}><X className="h-3 w-3" /></button></div>)}
              {p.images.length < 6 && <label className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-border"><ImagePlus className="h-5 w-5 text-muted-foreground" />
                <input type="file" accept="image/*" multiple className="hidden" aria-label="صور المشروع" onChange={async (e) => { const files = [...(e.target.files ?? [])].slice(0, 6 - p.images.length); e.target.value = ""; for (const file of files) { const u = await upload(file, false); setF((x) => ({ ...x, projects: x.projects.map((y, j) => j === i ? { ...y, images: [...y.images, u].slice(0, 6) } : y) })); } }} /></label>}
            </div>
          </div>
        ))}
        {f.projects.length < 10 && <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-primary" onClick={() => set("projects", [...f.projects, { title: "", desc: "", images: [] }])}><Plus className="h-4 w-4" />إضافة مشروع</button>}
        <button type="button" className={`${btn} w-full`} onClick={() => setProjOpen(false)}>تم</button>
      </Sheet>

      {m.error && !/الرمز غير صحيح/.test((m.error as Error).message) && <p className="text-sm text-destructive">{(m.error as Error).message}</p>}
      <div className="flex gap-2">
        <button className={`${btn} flex-1`} disabled={m.isPending || busy > 0 || phoneBad || filled === 0 && !f.email} onClick={() => m.mutate()}>{busy > 0 ? "جارٍ رفع الصور..." : m.isPending ? "جارٍ الحفظ..." : self ? (f.id ? "حفظ التعديل وإرسال" : "حفظ وإرسال الطلب") : f.id ? "حفظ التعديل" : "حفظ المهندس"}</button>
        {f.id && !self && <button className="rounded-xl border border-border px-4 text-sm" onClick={() => setF(blank())}>إلغاء</button>}
      </div>


      {!self && <Sheet open={mineOpen} title="المهندسون الذين أضفتهم" icon={Users} onClose={() => setMineOpen(false)}>
        {mine.isLoading && <p className="text-sm text-muted-foreground">جارٍ التحميل...</p>}
        {mine.data?.length === 0 && <p className="text-sm text-muted-foreground">لم تُضف أي مهندس بعد.</p>}
        {mine.data?.map((e) => (
          <div key={e.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-2 last:border-0">
            {e.photo_url ? <img src={e.photo_url} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" /> : <div className="h-10 w-10 shrink-0 rounded-full bg-muted" />}
            <div className="min-w-0"><p className="truncate text-sm font-bold">{e.name || "مهندس بدون اسم"}</p><p className="truncate text-xs text-muted-foreground">{[e.specialty, e.governorate, ENG_STATUS[e.status] ?? e.status].filter(Boolean).join(" · ")}</p></div>
            <button type="button" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary" onClick={() => { setDone(false); setF(toForm(e)); setMineOpen(false); }}><Pencil className="h-3 w-3" />تعديل</button>
          </div>
        ))}
      </Sheet>}
    </div>
  );
}

type Row = { id: string; name: string; phone: string; email: string | null; photo_url: string | null; specialty: string; years_exp: number | null; services: string[]; skills: string[]; tools: string[]; governorate: string | null; city: string | null; extra_locations: string[]; bio: string | null; projects: unknown };
const toForm = (e: Row): Form => ({ id: e.id, name: e.name, phone: e.phone, email: e.email ?? "", photo_url: e.photo_url, specialty: e.specialty, years_exp: e.years_exp ? String(e.years_exp) : "", services: e.services, skills: e.skills, tools: e.tools, governorate: e.governorate ?? "", city: e.city ?? "", extra_locations: e.extra_locations, bio: e.bio ?? "", projects: (e.projects as Project[] | null) ?? [] });

const JOIN_KEY = "actes-join-phone";
/** Public self-registration: the engineer enters with their phone number only, no code. */
/** Dashboard window: the same form as the join link, saved as approved. */
export function AdminAddEngineer({ pw, onClose, onSaved }: { pw: string; onClose: () => void; onSaved: () => void }) {
  useBackLayer(true, onClose);
  return <div className="fixed inset-0 z-50 bg-background"><Adder admin={{ pw, onSaved }} onLogout={onClose} /></div>;
}

export function JoinEngineers() {
  const [phone, setPhone] = useState<string | null>(null);
  useEffect(() => { setPhone(sessionStorage.getItem(JOIN_KEY)); }, []);
  if (!phone) return <PhoneGate onOk={(p) => { sessionStorage.setItem(JOIN_KEY, p); setPhone(p); }} />;
  return <Adder phone={phone} onLogout={() => { sessionStorage.removeItem(JOIN_KEY); setPhone(null); }} />;
}

function PhoneGate({ onOk }: { onOk: (p: string) => void }) {
  const [p, setP] = useState("");
  const digits = p.replace(/\D/g, "");
  return (
    <div dir="rtl" className="flex min-h-screen items-center justify-center bg-background p-4">
      <form className="w-full max-w-sm space-y-3 rounded-2xl border border-border bg-card p-5" onSubmit={(e) => { e.preventDefault(); if (digits.length >= 6) onOk(digits); }}>
        <h1 className="text-lg font-bold">انضم إلى بوابة مهندسي ACTES</h1>
        <p className="text-sm text-muted-foreground">أدخل رقم هاتفك (واتساب) للبدء بتسجيل بياناتك، أو لتعديل طلب سبق أن أرسلته.</p>
        <label className="block space-y-1 text-sm font-semibold"><span>رقم الهاتف</span><input className={inp} dir="ltr" inputMode="tel" placeholder="07xxxxxxxxx" value={p} onChange={(e) => setP(e.target.value)} autoFocus /></label>
        <button className={`${btn} w-full`} disabled={digits.length < 6 || digits.length > 15}>متابعة</button>
      </form>
    </div>
  );
}

function JoinDone({ onEdit, onLogout }: { onEdit: () => void; onLogout: () => void }) {
  return (
    <div dir="rtl" className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-primary bg-card p-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10"><Check className="h-7 w-7 text-primary" /></div>
        <h1 className="text-lg font-bold">تم إرسال طلب استضافتك في بوابة المهندسين بنجاح</h1>
        <p className="text-sm text-muted-foreground">شكراً لك! سيقوم فريق ACTES بمراجعة بياناتك، وعند اعتمادها سيظهر ملفك في بوابة المهندسين ليتمكن العملاء من التواصل معك.</p>
        <div className="flex justify-center gap-3 text-sm"><button className="font-bold text-primary" onClick={onEdit}>تعديل بياناتي</button><button className="text-muted-foreground" onClick={onLogout}>خروج</button></div>
      </div>
    </div>
  );
}

function Picker({ icon: Icon, label, value, groups, onChange, multi, addLabel, onAdd, extra }: { icon: LucideIcon; label: string; value: string[]; groups: [string, string[]][]; onChange: (v: string[]) => void; multi?: boolean; addLabel: string; onAdd: (v: string) => void; extra?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [nv, setNv] = useState("");
  useBackLayer(open, () => setOpen(false));
  const close = () => { setOpen(false); setQ(""); setNv(""); };
  const pick = (x: string) => { if (multi) onChange(value.includes(x) ? value.filter((y) => y !== x) : [...value, x]); else { onChange(value[0] === x ? [] : [x]); close(); } };
  const shown = value.length === 0 ? "اختر" : multi && value.length > 2 ? `${value.length} مختارة` : value.join("، ");
  const t = q.trim();
  const list = groups.map(([g, l]) => [g, l.filter((x) => !t || x.includes(t))] as const).filter(([, l]) => l.length);
  const add = () => { const v = nv.trim(); if (v) { onAdd(v); setNv(""); if (!multi) close(); } };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 bg-card px-3 py-3 text-right">
        <Icon className="h-4 w-4 shrink-0 text-primary" />
        <span className="shrink-0 text-sm font-semibold">{label}</span>
        <span className={`min-w-0 flex-1 truncate text-left text-sm ${value.length ? "text-foreground" : "text-muted-foreground"}`}>{shown}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 sm:items-center" onClick={close}>
          <div dir="rtl" role="dialog" aria-label={label} className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl bg-background shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-muted sm:hidden" />
            <div className="flex items-center justify-between px-4 pb-2 pt-3"><h3 className="flex items-center gap-2 font-bold"><Icon className="h-4 w-4 text-primary" />{label}</h3><button type="button" aria-label="إغلاق" onClick={close}><X className="h-5 w-5 text-muted-foreground" /></button></div>
            <div className="px-4 pb-2"><div className="relative"><Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input className={`${inp} pr-9`} placeholder="بحث" aria-label={`بحث في ${label}`} value={q} onChange={(e) => setQ(e.target.value)} /></div>{extra && <div className="pt-2">{extra}</div>}</div>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
              {list.map(([g, l]) => (
                <div key={g || "all"} className="pb-1">
                  {g && <p className="sticky top-0 bg-background px-2 pb-1 pt-3 text-xs font-bold text-muted-foreground">{g}</p>}
                  {l.map((x) => { const on = value.includes(x); return (
                    <button type="button" key={x} onClick={() => pick(x)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-right text-sm ${on ? "bg-primary/10 font-semibold text-primary" : "hover:bg-muted"}`}>
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center border ${multi ? "rounded-md" : "rounded-full"} ${on ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{on && <Check className="h-3 w-3" />}</span>
                      <span className="min-w-0 flex-1">{x}</span>
                    </button>); })}
                </div>
              ))}
              {list.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">لا توجد نتائج</p>}
            </div>
            <div className="space-y-2 border-t border-border p-3">
              <div className="flex gap-2"><input className={inp} placeholder={`إضافة ${addLabel}`} aria-label={`إضافة ${addLabel}`} value={nv} onChange={(e) => setNv(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} /><button type="button" aria-label="إضافة" onClick={add} disabled={!nv.trim()} className="shrink-0 rounded-xl border border-primary px-3 text-primary disabled:opacity-40"><Plus className="h-4 w-4" /></button></div>
              {multi && <button type="button" className={`${btn} w-full`} onClick={close}>تم{value.length ? ` (${value.length})` : ""}</button>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function RowBtn({ icon: Icon, label, value, onClick }: { icon: LucideIcon; label: string; value: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 bg-card px-3 py-3 text-right">
      <Icon className="h-4 w-4 shrink-0 text-primary" /><span className="shrink-0 text-sm font-semibold">{label}</span>
      <span className="min-w-0 flex-1 truncate text-left text-sm text-muted-foreground">{value}</span><ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

function Sheet({ open, title, icon: Icon, onClose, children }: { open: boolean; title: string; icon: LucideIcon; onClose: () => void; children: ReactNode }) {
  useBackLayer(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 sm:items-center" onClick={onClose}>
      <div dir="rtl" role="dialog" aria-label={title} className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl bg-background shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 pb-2 pt-4"><h3 className="flex items-center gap-2 font-bold"><Icon className="h-4 w-4 text-primary" />{title}</h3><button type="button" aria-label="إغلاق" onClick={onClose}><X className="h-5 w-5 text-muted-foreground" /></button></div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-4">{children}</div>
      </div>
    </div>
  );
}
