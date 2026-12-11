import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Pencil, Plus, Trash2, X } from "lucide-react";
import { useBackLayer } from "@/lib/use-back-layer";
import { deleteTeamMember, listMemberQuotes, listTeam, saveTeamMember } from "@/lib/user-team.functions";

type Member = { id: string; name: string; phone: string; active: boolean; quotes: number };
type Quote = Awaited<ReturnType<typeof listMemberQuotes>>[number];
const inp = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm";
const money = (n: number) => `$${Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

export function UserTeamDialog({ pw, view, onClose }: { pw: string; view: "team" | "quotes"; onClose: () => void }) {
  const list = useServerFn(listTeam), save = useServerFn(saveTeamMember), del = useServerFn(deleteTeamMember), mq = useServerFn(listMemberQuotes);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState<{ id?: string; name: string; phone: string; active: boolean } | null>(null);
  const [who, setWho] = useState<Member | null>(null);
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [openQ, setOpenQ] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false);

  useBackLayer(true, onClose);
  useBackLayer(Boolean(edit), () => setEdit(null));
  useBackLayer(Boolean(who), () => { setWho(null); setQuotes(null); });
  useBackLayer(Boolean(openQ), () => setOpenQ(null));

  const load = () => list({ data: { pw } }).then(setMembers).catch((e) => setErr((e as Error).message));
  useEffect(() => { void load(); }, []);
  useEffect(() => { if (!who) return; setQuotes(null); mq({ data: { pw, id: who.id } }).then(setQuotes).catch((e) => setErr((e as Error).message)); }, [who]);

  const submit = async () => {
    if (!edit) return; setBusy(true); setErr("");
    try { await save({ data: { pw, ...edit } }); setEdit(null); await load(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const remove = async (m: Member) => {
    if (!confirm(`حذف ${m.name} من فريق الإدارة؟`)) return;
    try { await del({ data: { pw, id: m.id } }); await load(); } catch (e) { setErr((e as Error).message); }
  };

  const title = openQ ? openQ.quote_no : who ? `عروض ${who.name}` : view === "team" ? "فريق الإدارة" : "إرشيف عروض الإدارة";
  const back = openQ ? () => setOpenQ(null) : who ? () => { setWho(null); setQuotes(null); } : null;

  return <div dir="rtl" className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/40 p-4" onClick={onClose}>
    <div className="flex max-h-[85vh] w-full max-w-md flex-col gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-lg" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">{back && <button onClick={back} aria-label="رجوع"><ArrowRight className="h-4 w-4" /></button>}<h2 className="font-bold">{title}</h2></div>
        <button onClick={onClose} aria-label="إغلاق"><X className="h-4 w-4" /></button>
      </div>
      {err && <p className="text-sm text-destructive">{err}</p>}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
        {openQ ? <QuoteDetail q={openQ} />
        : who ? (quotes === null ? <p className="text-sm text-muted-foreground">جارٍ التحميل...</p>
          : quotes.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد عروض لهذا الشخص بعد.</p>
          : quotes.map((q) => <button key={q.id} onClick={() => setOpenQ(q)} className="block w-full rounded-lg border border-border p-3 text-right hover:bg-muted">
              <div className="flex justify-between gap-2 text-sm font-semibold"><span dir="ltr">{q.quote_no}</span><span>{money(q.total)}</span></div>
              <div className="text-xs text-muted-foreground">{q.customer_name || "بدون اسم عميل"}{q.city ? ` · ${q.city}` : ""} · {new Date(q.created_at).toLocaleDateString("ar")}</div>
            </button>))
        : members === null ? <p className="text-sm text-muted-foreground">جارٍ التحميل...</p>
        : view === "quotes" ? (members.length === 0 ? <p className="text-sm text-muted-foreground">لا يوجد أعضاء في الفريق.</p>
          : members.map((m) => <button key={m.id} onClick={() => setWho(m)} className="flex w-full items-center justify-between rounded-lg border border-border p-3 text-right hover:bg-muted">
              <span><span className="block text-sm font-semibold">{m.name}</span><span dir="ltr" className="text-xs text-muted-foreground">{m.phone}</span></span>
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">{m.quotes} عرض</span>
            </button>))
        : <>
          {edit ? <div className="space-y-2 rounded-lg border border-border p-3">
            <input autoFocus placeholder="الاسم" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} className={inp} />
            <input dir="ltr" inputMode="tel" placeholder="رقم الجوال" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} className={inp} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />مسموح له بالدخول</label>
            <div className="flex gap-2">
              <button disabled={busy || edit.name.trim().length < 2 || !edit.phone.trim()} onClick={submit} className="flex-1 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">حفظ</button>
              <button onClick={() => setEdit(null)} className="flex-1 rounded-lg border border-border px-3 py-2 text-sm">إلغاء</button>
            </div>
          </div> : <button onClick={() => setEdit({ name: "", phone: "", active: true })} className="flex w-full items-center justify-center gap-1 rounded-lg bg-primary px-3 py-2 text-sm font-bold text-primary-foreground"><Plus className="h-4 w-4" />إضافة شخص</button>}
          {members.length === 0 && !edit && <p className="text-sm text-muted-foreground">لا أحد في القائمة؛ لن يستطيع أحد دخول مسار الإدارة حتى تضيف شخصاً.</p>}
          {members.map((m) => <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg border border-border p-3">
            <div className={m.active ? "" : "opacity-50"}><div className="text-sm font-semibold">{m.name}{!m.active && " (موقوف)"}</div><div dir="ltr" className="text-right text-xs text-muted-foreground">{m.phone}</div></div>
            <div className="flex gap-1">
              <button aria-label="تعديل" onClick={() => setEdit({ id: m.id, name: m.name, phone: m.phone, active: m.active })} className="rounded-md p-1.5 hover:bg-muted"><Pencil className="h-4 w-4" /></button>
              <button aria-label="حذف" onClick={() => remove(m)} className="rounded-md p-1.5 text-destructive hover:bg-muted"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>)}
        </>}
      </div>
    </div>
  </div>;
}

export function QuoteDetail({ q }: { q: Pick<Quote, "customer_name" | "phone" | "city" | "created_at" | "items" | "total" | "notes"> }) {
  return <div className="space-y-2 text-sm">
    <div className="rounded-lg bg-muted p-3"><div>العميل: {q.customer_name || "—"}</div><div>الجوال: <span dir="ltr">{q.phone || "—"}</span></div><div>المدينة: {q.city || "—"}</div><div>التاريخ: {new Date(q.created_at).toLocaleString("ar")}</div></div>
    {q.items.map((i, k) => <div key={k} className="flex justify-between gap-2 border-b border-border py-1"><span>{i.name}</span><span className="shrink-0 text-muted-foreground">{i.qty} × {money(i.price)}</span></div>)}
    <div className="flex justify-between font-bold"><span>الإجمالي</span><span>{money(q.total)}</span></div>
    {q.notes && <p className="text-muted-foreground">{q.notes}</p>}
  </div>;
}
