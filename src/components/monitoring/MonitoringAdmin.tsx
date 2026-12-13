import { isCriticalAlert } from "@/lib/telemetry/alerts";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminSyncDeye, adminSyncSolis, adminRemoveSystem, adminSaveSystem, adminSystems, adminTestSystem, publicSystems } from "@/lib/monitoring.functions";
import { BRANDS, type Brand } from "@/lib/telemetry/types";
import { useBackLayer } from "@/lib/use-back-layer";
import { StationCustomerLink } from "./StationCustomerLink";
import { StationView } from "./station/StationView";
import { measuredTotal } from "./station/station-analytics";

import { stationText } from "./station/station-units";
import zhamranPhoto from "@/assets/zhamran-center-logo.jpg.asset.json";

import emiratesPhoto from "@/assets/emirates-university-logo.png.asset.json";
import tunticPhoto from "@/assets/tuntic-university-logo.png.asset.json";
import aljabaliPhoto from "@/assets/aljabali-plastics-logo.png.asset.json";
import oceanPhoto from "@/assets/ocean-gas-logo.png.asset.json";
import nasserPhoto from "@/assets/alnasser-university-logo.png.asset.json";

/** Stations without a logo get a brand-coloured circle (Deye blue, Solis orange) with the name initial. */
const stationInitial = (n: string) => (n.replace(/[^\p{L}\p{N}]/gu, "")[0] ?? "?").toUpperCase();
const StationMark = ({ id, name, brand, size }: { id: string; name: string; brand: string; size: "sm" | "lg" }) => STATION_PHOTOS[id]
  ? <img src={STATION_PHOTOS[id]} alt={`شعار ${name}`} width={size === "sm" ? 56 : 64} height={size === "sm" ? 56 : 64} className={`${size === "sm" ? "h-14 w-14 rounded-full" : "h-16 w-16 rounded-lg"} shrink-0 border border-border object-contain`} />
  : <span aria-hidden className={`${size === "sm" ? "h-14 w-14 rounded-full text-2xl" : "h-16 w-16 rounded-lg text-3xl"} flex shrink-0 items-center justify-center font-bold text-white ${brand === "deye" ? "bg-blue-600" : "bg-orange-500"}`}>{stationInitial(name)}</span>;

const STATION_PHOTOS: Record<string, string> = {
  "667af24a-6de6-4916-88fc-b1447798adec": zhamranPhoto.url,
  "ea7febec-befb-4674-abb2-4f882914a8ba": emiratesPhoto.url,
  "e198637c-19cd-4a0b-88f5-c3fac7767338": tunticPhoto.url,
  "df2c1e48-7b02-4b2d-9505-0bc5c0ee9aeb": aljabaliPhoto.url,
  "6d1e5153-6719-4404-9b0d-1380e50c861a": oceanPhoto.url,
  "102804ae-1d22-4953-bd5d-b2a4ab20d969": emiratesPhoto.url,
  "7f14c18d-3b31-4918-aec7-0373ae794e38": nasserPhoto.url,
};

type Filter = "all" | "ok" | "alert" | "offline";

/** Staff: link customers' inverters and see every system's state. */
export function MonitoringAdmin({ pw, readOnly = false }: { pw: string; readOnly?: boolean }) {
  const qc = useQueryClient();
  const list = useServerFn(adminSystems), test = useServerFn(adminTestSystem), save = useServerFn(adminSaveSystem), remove = useServerFn(adminRemoveSystem), sync = useServerFn(adminSyncSolis), syncDeye = useServerFn(adminSyncDeye);
  const [syncMsg, setSyncMsg] = useState("");
  const publicList = useServerFn(publicSystems);
  const q = useQuery({ queryKey: [readOnly ? "public-systems" : "admin-systems"], queryFn: () => readOnly ? publicList() : list({ data: { pw } }), refetchInterval: 60_000, staleTime: 30_000, placeholderData: (prev) => prev });
  const [adding, setAdding] = useState(false), [open, setOpen] = useState<string | null>(null), [filter, setFilter] = useState<Filter>("all"), [brandF, setBrandF] = useState<Brand | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", brand: "deye" as Brand, stationId: "", serial: "", expected: "", tariff: "" });
  const [msg, setMsg] = useState(""), [search, setSearch] = useState("");
  const closeStation = () => { setOpen(null); void qc.invalidateQueries({ queryKey: [readOnly ? "public-systems" : "admin-systems"] }); };
  useBackLayer(adding || open !== null, () => { setAdding(false); if (open !== null) closeStation(); });
  useBackLayer(brandF !== null && open === null && !adding, () => setBrandF(null));
  const link = { pw, brand: form.brand, stationId: form.stationId, serial: form.serial };
  const tryIt = useMutation({ mutationFn: () => test({ data: link }), onSuccess: (r) => setMsg(r.ok ? `تم الاتصال ✓ — الإنتاج الآن ${stationText(r.reading.pvKw, "kW")}، البطارية ${r.reading.soc ?? "—"}٪` : `فشل الاتصال: ${r.error}`) });
  const keep = useMutation({
    mutationFn: () => save({ data: { ...link, phone: form.phone, name: form.name, expectedDailyKwh: form.expected ? Number(form.expected) : null, tariff: Number(form.tariff) || 0 } }),
    onSuccess: () => { setAdding(false); setMsg(""); void qc.invalidateQueries({ queryKey: ["admin-systems"] }); },
    onError: (e) => setMsg(e instanceof Error ? e.message : "تعذر الحفظ"),
  });
  const del = useMutation({ mutationFn: (id: string) => remove({ data: { pw, id } }), onSuccess: () => { setOpen(null); void qc.invalidateQueries({ queryKey: ["admin-systems"] }); } });
  // Auto-sync SolisCloud and Deye Cloud stations every 3 minutes while this screen is open (owner removed the manual button).
  useQuery({ queryKey: ["solis-autosync"], enabled: !readOnly, queryFn: async () => { const [r, rd] = await Promise.all([sync({ data: { pw } }), syncDeye({ data: { pw } })]); setSyncMsg(r.ok ? "" : r.error); if ((r.ok && r.added) || (rd.ok && rd.added)) void qc.invalidateQueries({ queryKey: ["admin-systems"] }); return r.ok; }, refetchInterval: 180_000, staleTime: 170_000 });
  const d = q.data;
  const stateOf = (id: string, seen: string | null): Filter => d?.alerts.some((a) => a.system_id === id && isCriticalAlert(a.kind)) ? "alert" : seen && Date.now() - Date.parse(seen) < 6 * 3.6e6 ? "ok" : "offline";
  const warnOf = (id: string) => (d?.alerts ?? []).some((a) => a.system_id === id && !isCriticalAlert(a.kind));
  const label: Record<Filter, string> = { all: "الكل", ok: "تعمل", alert: "تنبيه", offline: "غير متصلة" };
  const rows = (d?.systems ?? []).filter((s) => (filter === "all" ? stateOf(s.id, s.last_seen_at) === "ok" : stateOf(s.id, s.last_seen_at) === filter) && s.brand === brandF && (!search || `${s.customer_name} ${s.customer_phone} ${s.station_id}`.includes(search.trim()))).sort((a, b) => Number(stateOf(a.id, a.last_seen_at) === "offline") - Number(stateOf(b.id, b.last_seen_at) === "offline"));
  const bs = (d?.systems ?? []).filter((s) => s.brand === brandF);
  const totalDay = measuredTotal(bs.map(s => d?.latest.find(r => r.system_id === s.id)?.day_pv_kwh));
  const value = stationText;
  const sel = d?.systems.find((s) => s.id === open);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  return <div dir="rtl" className="mx-auto grid w-full max-w-2xl gap-3 p-3">
    {brandF === null ? <div role="group" aria-label="الماركة" className="grid grid-cols-1 gap-4 py-6 sm:grid-cols-2">
      {(["solis", "deye"] as Brand[]).map((b) => { const n = (d?.systems ?? []).filter((s) => s.brand === b).length; return <Button variant="outline" key={b} type="button" onClick={() => { setBrandF(b); setFilter("all"); setSearch(""); }} className={`station-${b} station-brand-filter !grid h-36 place-content-center gap-2 rounded-3xl border-2 shadow-md transition-transform active:scale-[0.98]`}><span dir="ltr" className="text-4xl font-extrabold tracking-wide">{b === "solis" ? "Solis" : "Deye"}</span><span className="station-brand-count mx-auto rounded-full px-3 py-0.5 text-sm font-bold">{n} محطة</span></Button>; })}
    </div> : <>
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
      <Button variant="ghost" type="button" onClick={() => setBrandF(null)}>→ رجوع</Button>
      <span dir="ltr" className={`station-${brandF} station-brand-label text-end text-xl font-extrabold`}>{brandF === "solis" ? "Solis" : "Deye"}</span>
    </div>
    <Input aria-label="بحث" placeholder={readOnly ? "بحث باسم المحطة" : "بحث باسم المحطة أو الجوال"} value={search} onChange={(e) => setSearch(e.target.value)} />
    {d && <div className="grid grid-cols-5 gap-1.5 text-center">
      {([["المحطات", bs.length, "all"], ["تعمل", bs.filter((s) => stateOf(s.id, s.last_seen_at) === "ok").length, "ok"], ["تنبيه", bs.filter((s) => stateOf(s.id, s.last_seen_at) === "alert").length, "alert"], ["متوقفة", bs.filter((s) => stateOf(s.id, s.last_seen_at) === "offline").length, "offline"]] as const).map(([l, n, k]) => <Button key={k} variant="outline" type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={`grid h-auto gap-0 rounded-xl px-1 py-1 ${filter === k ? "border-primary" : "border-border"}`}><span className="text-[10px] font-normal text-muted-foreground">{l}</span><b className="text-xs">{n}</b></Button>)}
      <div className="min-w-0 rounded-xl border border-border px-1 py-1.5"><p className="text-[11px] text-muted-foreground">إنتاج اليوم</p><b className="block break-words text-xs" dir="ltr">{value(totalDay, "kWh")}</b></div>
    </div>}
    {syncMsg && <p role="status" className="text-sm">{syncMsg}</p>}
    {q.isLoading ? <p role="status" className="text-sm text-muted-foreground">جارٍ التحميل...</p> : q.isError ? <p role="alert" className="text-sm text-destructive">تعذر التحميل</p>
      : rows.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد منظومات مربوطة بعد</p>
      : rows.map((s) => { const st = stateOf(s.id, s.last_seen_at), r = d?.latest.find(x => x.system_id === s.id), alerts = (d?.alerts ?? []).filter(x => x.system_id === s.id && isCriticalAlert(x.kind)); return <div key={s.id} className={`station-${s.brand} station-list-card overflow-hidden rounded-lg border border-border bg-card`}>
        <Button variant="ghost" onClick={() => setOpen(s.id)} className="!grid h-auto w-full grid-cols-1 justify-items-stretch gap-3 whitespace-normal rounded-none p-3 text-start">
          <span className="flex w-full items-start justify-between gap-2"><span className="flex min-w-0 items-center gap-2"><StationMark id={s.id} name={s.customer_name || s.station_id} brand={s.brand} size="sm" /><span className="min-w-0"><span className="block break-words text-sm font-bold">{s.customer_name || s.customer_phone}</span><span className="block text-xs text-muted-foreground"><span className="station-brand-label font-bold">{s.brand === "deye" ? "Deye" : "Solis"}</span> · {s.station_id}</span></span></span><span className={`shrink-0 rounded-md px-2 py-1 text-[11px] ${st === "alert" ? "text-destructive bg-destructive/10" : st === "ok" && warnOf(s.id) ? "text-orange-700 bg-orange-500/15" : st === "ok" ? "text-primary bg-primary/10" : "text-muted-foreground bg-muted"}`}>{st === "ok" && warnOf(s.id) ? "تعمل · تنبيه" : label[st]}</span></span>
          <span className="grid w-full grid-cols-3 gap-2 border-t border-border pt-3">{[["إنتاج اليوم", value(r?.day_pv_kwh, "kWh")], ["التوليد اللحظي", value(r?.pv_kw, "kW")], ["شحن البطارية", value(r?.soc, "%")]].map(([l, v]) => <span key={l} className="min-w-0"><span className="block text-[11px] font-normal text-muted-foreground">{l}</span><b className="block text-right text-sm"><bdi dir="ltr">{v}</bdi></b></span>)}</span>
        </Button>
        {filter === "alert" && alerts.length > 0 && <div className="border-t border-border px-3 py-2 text-xs text-destructive">{alerts.map(a => <p key={a.id} className="break-words">{a.detail || a.kind}</p>)}</div>}
      </div>; })}
    </>}
    {adding && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => setAdding(false)}>
      <div className="grid w-full max-w-sm gap-2 rounded-2xl bg-background p-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-bold">ربط منظومة عميل</h2>
        <Input aria-label="اسم العميل" placeholder="اسم العميل" value={form.name} onChange={set("name")} />
        <Input aria-label="جوال العميل" placeholder="جوال العميل (77xxxxxxx)" inputMode="tel" value={form.phone} onChange={set("phone")} />
        <select aria-label="ماركة الإنفرتر" value={form.brand} onChange={set("brand")} className="h-9 rounded-md border border-input bg-background px-2 text-sm">{BRANDS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select>
        <Input aria-label="رقم المحطة" placeholder={form.brand === "deye" ? "رقم المحطة في Deye Cloud" : "رقم المحطة في Soliscloud"} value={form.stationId} onChange={set("stationId")} />
        {form.brand === "solis" && <Input aria-label="الرقم التسلسلي للإنفرتر" placeholder="الرقم التسلسلي للإنفرتر (SN)" value={form.serial} onChange={set("serial")} />}
        <Input aria-label="الإنتاج المتوقع يومياً" placeholder="الإنتاج المتوقع يومياً kWh (من دراسة الأداء)" inputMode="decimal" value={form.expected} onChange={set("expected")} />
                {msg && <p role="status" className="text-sm">{msg}</p>}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" disabled={!form.stationId || tryIt.isPending} onClick={() => tryIt.mutate()}>{tryIt.isPending ? "جارٍ..." : "اختبار الربط"}</Button>
          <Button disabled={!form.stationId || !form.phone || keep.isPending} onClick={() => keep.mutate()}>حفظ</Button>
        </div>
      </div>
    </div>}
    {sel && d && <div className="fixed inset-0 z-50 overflow-y-auto bg-background p-4">
      <div className="mx-auto grid max-w-2xl gap-3">
        <div className="flex items-center justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><StationMark id={sel.id} name={sel.customer_name || sel.station_id} brand={sel.brand} size="lg" /><h2 className="min-w-0 break-words font-bold">{sel.customer_name || sel.customer_phone}</h2></div><Button variant="ghost" className="shrink-0" onClick={closeStation}>إغلاق</Button></div>
        <StationView brand={sel.brand === "deye" ? "deye" : "solis"} systemId={sel.id} pw={pw} publicRead={readOnly} name={sel.customer_name || sel.station_id} customer={sel.customer_phone || undefined} tariff={Number(sel.tariff_per_kwh)} expectedDaily={sel.expected_daily_kwh == null ? null : Number(sel.expected_daily_kwh)} />
        {!readOnly && <StationCustomerLink key={sel.id} pw={pw} system={sel} onSaved={() => { void q.refetch(); }} />}
        {!readOnly && <Button variant="destructive" onClick={() => { if (confirm("إلغاء ربط هذه المنظومة؟")) del.mutate(sel.id); }}>إلغاء الربط</Button>}
      </div>
    </div>}
  </div>;
}
