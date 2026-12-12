import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronLeft, ChevronRight, Leaf, Trees, Wallet, RefreshCw, FileText } from "lucide-react";
import logo from "@/assets/actes-logo.png";
import { stationView } from "@/lib/monitoring.functions";
import type { StationOverview } from "@/lib/telemetry/solis.server";
import { useBackLayer } from "@/lib/use-back-layer";
import { PowerFlow } from "./PowerFlow";
import { Button } from "@/components/ui/button";
import { StationReport } from "./StationReport";
import { compareProduction, measuredTotal, sourceAnalysis } from "./station-analytics";
import { alarmAr, shiftDate, stationAddress, todayFor, type Range } from "./station-utils";

import { stationText, stationValue } from "./station-units";

type Tab = "overview" | "charts" | "devices" | "battery" | "alarms" | "info" | "sim";
const TABS: { id: Tab; l: string }[] = [
  { id: "overview", l: "نظرة عامة" }, { id: "charts", l: "الرسوم" }, { id: "sim", l: "المحاكاة" }, { id: "devices", l: "الأجهزة" },
  { id: "battery", l: "البطارية" }, { id: "alarms", l: "التنبيهات" }, { id: "info", l: "معلومات" },
];
const f = (n: number | null | undefined, d = 1) => (n == null ? "—" : Number(n).toLocaleString("en", { maximumFractionDigits: d }));
const C = { pv: "var(--flow-solar)", load: "var(--flow-load)", grid: "var(--flow-grid)", battery: "var(--flow-battery)", gen: "var(--flow-gen)" };
const STATE: Record<number, { t: string; c: string }> = { 1: { t: "متصلة", c: "bg-primary/10 text-primary" }, 2: { t: "غير متصلة", c: "bg-muted text-muted-foreground" }, 3: { t: "تنبيه", c: "bg-orange-500/10 text-orange-600" } };

/** SolisCloud-equivalent station screen in the ACTES identity. `pw` absent = customer read-only. */
export function StationView({ systemId, pw, name, expectedDaily, customer, publicRead = false, brand = "solis" }: { brand?: "solis" | "deye"; systemId: string; pw?: string; name: string; expectedDaily: number | null; tariff: number; customer?: string | undefined; publicRead?: boolean }) {
  const source = brand === "deye" ? "Deye Cloud" : "SolisCloud";
  const [tab, setTab] = useState<Tab>("overview");
  useBackLayer(tab !== "overview", () => setTab("overview"));
  const fn = useServerFn(stationView);
  const cacheId = publicRead ? `public:${systemId}` : systemId;
  const get = (part: "overview" | "chart" | "devices" | "alarms", range: Range = "day", date = "") => fn({ data: { pw, publicRead, systemId, part, range, date } });
  const ov = useQuery({ queryKey: ["st-ov", systemId, publicRead], queryFn: () => get("overview"), refetchInterval: 60_000, staleTime: 30_000 });
  const overview = ov.data?.ok ? ov.data.overview : undefined;
  const stationName = name.trim() || overview?.name || "—";
  const o = overview ? { ...overview, name: stationName, address: stationAddress(systemId, overview.address) } : undefined;
  const al = useQuery({ queryKey: ["st-al", cacheId], queryFn: () => get("alarms"), refetchInterval: 60_000, staleTime: 30_000 });
  const openAl = (al.data?.ok ? al.data.alarms ?? [] : []).filter((a) => a.open);
  const danger = openAl.some((a) => a.level >= 3);
  const [why, setWhy] = useState(false);
  useBackLayer(why, () => setWhy(false));
  const st = danger ? { t: "تنبيه", c: "bg-red-600/10 text-red-600" } : openAl.length && o?.state !== 2 ? (STATE[3] ?? { t: "تنبيه", c: "bg-muted" }) : STATE[o?.state ?? 0] ?? { t: "—", c: "bg-muted" };
  const [report, setReport] = useState<{ o: O; alarms: { message: string; level: number }[]; alarmsKnown: boolean } | null>(null);
  const hasIssue = danger || openAl.length > 0 || o?.state === 3;
  return <div dir="rtl" data-station-brand={brand} className={`station-view station-${brand} grid gap-3`}>
    <div className="sticky top-0 z-10 -mx-1 grid gap-2 bg-background/95 px-1 pb-2 pt-1 backdrop-blur">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 station-header rounded-xl border border-border bg-card px-3 py-2">
        <img src={logo} alt="ACTES" className="h-8 w-auto shrink-0" />
        <div className="min-w-0"><p className="break-words text-sm font-bold">{stationName}</p><span className="text-[10px] font-bold text-primary" dir="ltr">{source}</span><p className="truncate text-[11px] text-muted-foreground"><span dir="ltr">{stationText(o?.capacityKwp, "kWp")}</span> · آخر تحديث {o?.updatedAt ? new Date(o.updatedAt).toLocaleString("ar", { dateStyle: "short", timeStyle: "short" }) : "—"}</p></div>
        <Button variant="ghost" size="sm" type="button" disabled={!hasIssue} aria-expanded={why} onClick={() => setWhy(!why)} className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${st.c}`}>{st.t}</Button>
        <Button variant="ghost" size="sm" type="button" aria-label="تحديث" onClick={() => void ov.refetch()} className="shrink-0 rounded-full p-1.5 hover:bg-muted"><RefreshCw className={`h-4 w-4 ${ov.isFetching ? "animate-spin" : ""}`} /></Button>
      </div>
      {why && hasIssue && <div role="status" className={`rounded-lg border px-2 py-1 text-[11px] leading-5 ${danger ? "border-red-600/30 text-red-700" : "border-orange-500/30 text-orange-700"}`}>
        {openAl.length ? openAl.map((a, i) => <p key={i}>• {alarmAr(a.msg)}{a.device ? <span className="text-muted-foreground" dir="ltr"> · {a.device}</span> : null}</p>) : <p>• المحطة في حالة تنبيه في {source} دون تفاصيل إضافية</p>}
      </div>}
      <div className="flex gap-1 overflow-x-auto border-b border-border" role="tablist">
        {TABS.map((t) => <Button variant="ghost" size="sm" key={t.id} role="tab" aria-selected={tab === t.id} type="button" onClick={() => setTab(t.id)} className={`shrink-0 border-b-2 px-3 py-1.5 text-xs font-bold ${tab === t.id ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}>{t.l}</Button>)}
      </div>
    </div>
    <div className="flex justify-end"><Button variant="outline" size="sm" disabled={!o} onClick={() => { if (o) setReport({ o, alarms: openAl.map(a => ({ message: alarmAr(a.msg), level: a.level })), alarmsKnown: al.data?.ok === true }); }}><FileText className="h-4 w-4" />تقرير المحطة</Button></div>
    {report && <StationReport {...report} source={source} onClose={() => setReport(null)} />}
    {ov.isLoading ? <p role="status" className="text-sm text-muted-foreground">جارٍ التحميل...</p> : ov.data && !ov.data.ok ? <p role="alert" className="text-sm text-destructive">{ov.data.error}</p> : ov.isError ? <p role="alert" className="text-sm text-destructive">تعذر التحميل</p> : o && <>
      {tab === "overview" && <Overview o={o} source={source} alarm={openAl[0] ? { message: alarmAr(openAl.reduce((highest, a) => a.level > highest.level ? a : highest, openAl[0]).msg), level: danger ? 3 : openAl[0].level } : undefined} alarmsKnown={al.data?.ok === true} />}
      {tab === "charts" && <Charts get={get} id={cacheId} />}
      {tab === "devices" && <Devices get={get} id={cacheId} only="all" />}
      {tab === "battery" && <><BatteryDay get={get} id={cacheId} /><Devices get={get} id={cacheId} only="battery" /></>}
      {tab === "alarms" && <Alarms get={get} id={cacheId} />}
      {tab === "sim" && <Sim source={source} get={get} id={cacheId} expectedDaily={expectedDaily} />}
      {tab === "info" && <Info o={o} customer={customer} expectedDaily={expectedDaily} />}
    </>}
  </div>;
}
type Get = (part: "overview" | "chart" | "devices" | "alarms", range?: Range, date?: string) => ReturnType<ReturnType<typeof useServerFn<typeof stationView>>>;
type O = StationOverview;

function Section({ t, children }: { t: string; children: React.ReactNode }) {
  return <section className="grid gap-2"><h3 className="text-xs font-bold text-muted-foreground">{t}</h3>{children}</section>;
}
function Stat({ l, v, u, icon }: { l: string; v: string; u?: string; icon?: React.ReactNode }) {
  return <div className="rounded-lg border border-border bg-card px-2 py-1.5"><p className="flex items-center gap-1 truncate text-[10px] text-muted-foreground">{icon}{l}</p><p className="truncate text-sm font-bold" dir="ltr">{v}{u && v !== "—" && <span className="ms-1 text-[11px] font-normal text-muted-foreground">{u}</span>}</p></div>;
}
const G = "grid grid-cols-3 gap-1.5 sm:grid-cols-4";
function Overview({ o, alarm, alarmsKnown, source }: { source: string; o: O; alarm: { message: string; level: number } | undefined; alarmsKnown: boolean }) {
  const cur = o.currency || "";
  return <div className="grid gap-4">
    <PowerFlow source={source} pvKw={o.powerKw} loadKw={o.loadKw} gridKw={o.gridKw} batteryKw={o.batteryKw} genKw={o.genKw} soc={o.soc} state={o.state} alarm={alarm} alarmsKnown={alarmsKnown} />
    <Section t="الإنتاج"><div className="flow-production grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Stat l="اليوم" {...stationValue(o.dayKwh, "kWh")} /><Stat l="الشهر" {...stationValue(o.monthKwh, "kWh")} /><Stat l="السنة" {...stationValue(o.yearKwh, "kWh")} /><Stat l="الإجمالي" {...stationValue(o.totalKwh, "kWh")} />
    </div></Section>
    <Section t="اليوم"><div className={G}>
      <Stat l="الاستهلاك" {...stationValue(o.dayLoadKwh, "kWh")} /><Stat l="شراء من الشبكة" {...stationValue(o.dayGridBuyKwh, "kWh")} /><Stat l="تصدير للشبكة" {...stationValue(o.dayGridSellKwh, "kWh")} />
      <Stat l="شحن البطارية" {...stationValue(o.dayBatChargeKwh, "kWh")} /><Stat l="تفريغ البطارية" {...stationValue(o.dayBatDischargeKwh, "kWh")} /><Stat l="سعة البطارية" {...stationValue(o.batteryCapacityKwh, "kWh")} />
    </div></Section>
    <Section t="البيئة والدخل"><div className={G}>
      <Stat icon={<Leaf className="h-3 w-3" />} l="تجنّب CO₂" v={f(o.co2Ton, 1)} u="طن" /><Stat icon={<Trees className="h-3 w-3" />} l="أشجار مكافئة" v={f(o.trees, 0)} />
      <Stat icon={<Wallet className="h-3 w-3" />} l="دخل الشهر" v={f(o.monthIncome, 0)} u={cur} /><Stat icon={<Wallet className="h-3 w-3" />} l="الدخل الكلي" v={f(o.totalIncome, 0)} u={cur} />
    </div></Section>
  </div>;
}
function Charts({ get, id }: { get: Get; id: string }) {
  const [range, setRange] = useState<Range>("day");
  const [date, setDate] = useState(todayFor("day"));
  const [show, setShow] = useState({ pv: true, load: true, battery: true, grid: true, gen: true });
  const q = useQuery({ queryKey: ["st-ch", id, range, date], queryFn: () => get("chart", range, range === "total" ? "" : date) });
  const pts = q.data?.ok ? q.data.chart ?? [] : [];
  const [compare, setCompare] = useState(false);
  const previousDate = shiftDate("day", date, -1);
  const previous = useQuery({ queryKey: ["st-ch", id, "day", previousDate], queryFn: () => get("chart", "day", previousDate), enabled: compare && range === "day" });
  const previousPoints = previous.data?.ok ? previous.data.chart ?? [] : [];
  const chartPoints = compare && range === "day" ? compareProduction(pts, previousPoints) : pts;
  const analysis = sourceAnalysis(pts);
  const pick = (r: Range) => { setRange(r); setDate(todayFor(r)); };
  const L: Record<keyof typeof show, string> = { pv: "الإنتاج", load: "الاستهلاك", battery: "البطارية", grid: "الشبكة", gen: "المولد" };
  const keys = (Object.keys(show) as (keyof typeof show)[]).filter((k) => show[k] && (range === "day" || k !== "gen"));
  return <div className="grid gap-2">
    <div className="grid grid-cols-3 gap-1">{(["day", "month", "year"] as const).map((r) => <Button variant="ghost" key={r} type="button" onClick={() => pick(r)} className={`rounded-md py-1 text-xs font-bold ${range === r ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{{ day: "يوم", month: "شهر", year: "سنة" }[r]}</Button>)}</div>
    {range !== "total" && <div className="flex items-center justify-between gap-2">
      <Button variant="ghost" size="sm" type="button" aria-label="السابق" onClick={() => setDate(shiftDate(range, date, -1))} className="rounded-full p-2 hover:bg-muted"><ChevronRight className="h-5 w-5" /></Button>
      <input aria-label="التاريخ" type={range === "day" ? "date" : range === "month" ? "month" : "number"} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm" dir="ltr" />
      <Button variant="ghost" size="sm" type="button" aria-label="التالي" onClick={() => setDate(shiftDate(range, date, 1))} className="rounded-full p-2 hover:bg-muted"><ChevronLeft className="h-5 w-5" /></Button>
    </div>}
    <div className="flex flex-wrap gap-1">{(Object.keys(show) as (keyof typeof show)[]).filter((k) => range === "day" || k !== "gen").map((k) => <Button variant="ghost" size="sm" key={k} type="button" aria-pressed={show[k]} onClick={() => setShow({ ...show, [k]: !show[k] })} className={`rounded-full border px-2 py-0.5 text-xs ${show[k] ? "border-primary" : "border-border opacity-50"}`}><span className="me-1 inline-block h-2 w-2 rounded-full" style={{ background: C[k] }} />{L[k]}</Button>)}</div>
    {range === "day" && <>
      <Button variant="outline" size="sm" aria-pressed={compare} onClick={() => setCompare(v => !v)}>مقارنة باليوم السابق{compare ? " · مفعّلة" : ""}</Button>
      {compare && <p role="status" className="text-xs text-muted-foreground">{previous.isFetching ? "جارٍ تحميل اليوم السابق..." : previous.isError || (previous.data && !previous.data.ok) ? "تعذر تحميل اليوم السابق" : previousPoints.length === 0 ? "لا توجد قراءات لليوم السابق" : `اليوم السابق: ${previousDate} · الخط المتقطع`}</p>}
      <section className="grid gap-2 border-y border-border py-3" aria-label="تحليل مصادر التغذية">
        <h3 className="text-sm font-bold">حصة الشمس والبطارية في متوسط مصادر التغذية</h3>
        <p className="text-sm">حصة المصادر <b dir="ltr">{analysis.share == null ? "—" : `${f(analysis.share)}%`}</b></p>
        <p className="text-xs leading-5 text-muted-foreground">{analysis.share == null ? "القراءات غير كافية لتحليل جميع المصادر دون تقدير." : `متوسط ${analysis.count} قراءة · الشمس ${stationText(analysis.solar, "kW")}  · تفريغ البطارية ${stationText(analysis.battery, "kW")}  · الشبكة والمولد ${stationText(analysis.external, "kW")} `}</p>
        <p className="text-xs leading-5 text-muted-foreground">ليست نسبة شحن البطارية أو تغطية الأحمال؛ الاكتفاء الذاتي اليومي غير محدد من القراءات المتاحة.</p>
      </section>
    </>}
    <div className="h-72 rounded-xl border border-border p-1" dir="ltr">
      {q.isLoading ? <p role="status" className="p-4 text-sm text-muted-foreground">جارٍ التحميل...</p> : q.data && !q.data.ok ? <p role="alert" className="p-4 text-sm text-destructive">{q.data.error}</p> : q.isError ? <p role="alert" className="p-4 text-sm text-destructive">تعذر تحميل الرسم</p> : pts.length === 0 ? <p className="p-4 text-sm text-muted-foreground">لا توجد بيانات لهذه الفترة</p> :
        <ResponsiveContainer width="100%" height="100%">
          {range === "day" ? <ComposedChart data={chartPoints}><CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="t" fontSize={10} minTickGap={20} /><YAxis fontSize={10} width={70} tickFormatter={(v: number) => stationText(v, "kW")} /><Tooltip formatter={(v: number) => `${stationText(v, "kW")} `} />
            {keys.map((k) => <Area key={k} type="monotone" dataKey={k} name={L[k]} stroke={C[k]} fill={C[k]} fillOpacity={k === "pv" ? 0.25 : 0.05} strokeWidth={2} dot={false} />)}{compare && <Line dataKey="yesterday" name="إنتاج اليوم السابق" stroke="var(--muted-foreground)" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls={false} />}</ComposedChart>
          : <BarChart data={pts}><CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="t" fontSize={10} tickFormatter={(t: string) => (range === "month" ? t.slice(8) : range === "year" ? t.slice(5) : t)} /><YAxis fontSize={10} width={80} tickFormatter={(v: number) => stationText(v, "kWh")} /><Tooltip formatter={(v: number) => `${stationText(v, "kWh")} `} />
            {keys.map((k) => <Bar key={k} dataKey={k} name={L[k]} fill={C[k]} radius={[3, 3, 0, 0]} />)}</BarChart>}
        </ResponsiveContainer>}
    </div>
    <p className="text-xs text-muted-foreground">{range === "day" ? "القدرة خلال اليوم (kW / MW)" : "الطاقة (kWh / MWh)"}</p>
  </div>;
}
function BatteryDay({ get, id }: { get: Get; id: string }) {
  const q = useQuery({ queryKey: ["st-ch", id, "day", todayFor("day")], queryFn: () => get("chart", "day", todayFor("day")) });
  const pts = q.data?.ok ? q.data.chart ?? [] : [];
  return <div className="h-56 rounded-2xl border border-border p-1" dir="ltr">
    <p className="px-2 text-sm font-bold" dir="rtl">شحن البطارية وقدرتها اليوم</p>
    {pts.length > 0 && <ResponsiveContainer width="100%" height="88%"><ComposedChart data={pts}><CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="t" fontSize={10} minTickGap={20} /><YAxis yAxisId="a" fontSize={10} width={32} domain={[0, 100]} /><YAxis yAxisId="b" orientation="right" fontSize={10} width={70} tickFormatter={(v: number) => stationText(v, "kW")} /><Tooltip formatter={(v: number, name: string) => stationText(v, name === "قدرة البطارية" ? "kW" : "%")} /><Legend />
      <Area yAxisId="b" dataKey="battery" name="قدرة البطارية" stroke={C.battery} fill={C.battery} fillOpacity={0.15} dot={false} /><Line yAxisId="a" dataKey="soc" name="الشحن %" stroke={C.pv} strokeWidth={2} dot={false} /></ComposedChart></ResponsiveContainer>}
  </div>;
}
function Devices({ get, id, only }: { get: Get; id: string; only: "all" | "battery" }) {
  const q = useQuery({ queryKey: ["st-dev", id], queryFn: () => get("devices"), refetchInterval: 300_000 });
  if (q.isLoading) return <p role="status" className="text-sm text-muted-foreground">جارٍ تحميل الأجهزة...</p>;
  if (q.data && !q.data.ok) return <p role="alert" className="text-sm text-destructive">{q.data.error}</p>;
  const list = (q.data?.ok ? q.data.devices ?? [] : []).filter((d) => only === "all" || d.battery);
  if (!list.length) return <p className="text-sm text-muted-foreground">{only === "battery" ? "لا توجد بطاريات" : "لا توجد أجهزة"}</p>;
  return <div className="grid gap-2">{list.map((d) => <details key={d.sn} className="rounded-xl border border-border bg-card px-3 py-2">
    <summary className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      <span className="min-w-0"><b className="block truncate">{only === "battery" ? `بطارية ${d.battery?.type ?? ""}` : d.kind === "logger" ? "جهاز الاتصال (Datalogger)" : `إنفرتر ${d.model}`}</b><span className="block text-xs text-muted-foreground" dir="ltr">{d.sn}</span></span>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${(STATE[d.state] ?? { t: "غير متصلة", c: "bg-muted text-muted-foreground" }).c}`}>{(STATE[d.state] ?? { t: "غير متصلة", c: "bg-muted text-muted-foreground" }).t}</span>
    </summary>
    <div className="mt-2 grid grid-cols-2 gap-1.5 text-sm sm:grid-cols-3">
      {only === "battery" && d.battery ? <>
        <Row l="الشحن" v={`${f(d.battery.soc, 0)}%`} /><Row l="الصحة" v={`${f(d.battery.soh, 0)}%`} /><Row l="الجهد" v={`${f(d.battery.v)} V`} /><Row l="التيار" v={`${f(d.battery.a)} A`} /><Row l="القدرة" v={`${stationText(d.battery.kw, "kW")} `} /><Row l="الحرارة" v={`${f(d.battery.tempC)} °C`} />
      </> : d.kind === "inverter" && <>
        <Row l="القدرة الآن" v={`${stationText(d.powerKw, "kW")} `} /><Row l="إنتاج اليوم" v={`${stationText(d.dayKwh, "kWh")} `} /><Row l="الإنتاج الكلي" v={`${stationText(d.totalKwh, "kWh")} `} /><Row l="الحرارة" v={`${f(d.tempC)} °C`} /><Row l="التردد" v={`${f(d.freq, 2)} Hz`} />
        {d.phases.map((p) => <Row key={p.n} l={`الطور ${p.n}`} v={`${f(p.v)} V · ${f(p.a)} A`} />)}
        {d.strings.map((s) => <Row key={s.n} l={`سلسلة PV${s.n}`} v={`${f(s.v)} V · ${f(s.a)} A`} />)}
        {d.battery && <Row l="البطارية" v={`${f(d.battery.soc, 0)}% · ${stationText(d.battery.kw, "kW")} `} />}
      </>}
    </div>
    {d.measurements?.length ? <details className="mt-3"><summary className="cursor-pointer text-xs font-bold">جميع القراءات المقاسة ({d.measurements.length})</summary><div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">{d.measurements.map(m => <Row key={m.key} l={m.key} v={m.value ? `${m.value} ${m.unit}` : "—"} />)}</div></details> : null}
  </details>)}</div>;
}
function Row({ l, v }: { l: string; v: string }) { return <div className="min-w-0 rounded-lg bg-muted/50 px-2 py-1.5"><p className="truncate text-[11px] text-muted-foreground">{l}</p><p className="truncate text-sm font-bold" dir="ltr">{v}</p></div>; }
function Alarms({ get, id }: { get: Get; id: string }) {
  const q = useQuery({ queryKey: ["st-al", id], queryFn: () => get("alarms"), refetchInterval: 60_000, staleTime: 30_000 });
  if (q.isLoading) return <p role="status" className="text-sm text-muted-foreground">جارٍ التحميل...</p>;
  if (q.data && !q.data.ok) return <p role="alert" className="text-sm text-destructive">{q.data.error}</p>;
  const list = [...(q.data?.ok ? q.data.alarms ?? [] : [])].sort((x, y) => Number(y.open) - Number(x.open) || Date.parse(y.at) - Date.parse(x.at));
  if (!list.length) return <p className="text-sm text-muted-foreground">لا توجد تنبيهات</p>;
  return <div className="grid gap-2">{list.map((a, i) => <div key={i} className={`rounded-xl border px-3 py-2 text-sm ${!a.open ? "border-border opacity-70" : a.level >= 3 ? "border-red-600/40" : "border-orange-500/40"}`}>
    <div className="flex items-center justify-between gap-2"><b>{alarmAr(a.msg)}</b><span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${!a.open ? "bg-muted text-muted-foreground" : a.level >= 3 ? "bg-red-600/10 text-red-600" : "bg-orange-500/10 text-orange-600"}`}>{!a.open ? "انتهى" : "تنبيه"}</span></div>
    <p className="text-xs text-muted-foreground" dir="ltr">{a.code} · {a.device} · {new Date(a.at).toLocaleString("ar")}</p>
  </div>)}</div>;
}
function Sim({ get, id, expectedDaily, source }: { source: string; get: Get; id: string; expectedDaily: number | null }) {
  const year = todayFor("year");
  const q = useQuery({ queryKey: ["st-ch", id, "year", year], queryFn: () => get("chart", "year", year) });
  const pts = (q.data?.ok ? q.data.chart ?? [] : []).map((p) => { const [y, m] = p.t.split("-").map(Number); const days = new Date(y ?? 0, m ?? 1, 0).getDate(); const exp = expectedDaily == null ? null : Math.round(expectedDaily * days); return { t: p.t.slice(5), actual: p.pv, expected: exp }; });
  const tA = measuredTotal(pts.map(p => p.actual)), tE = measuredTotal(pts.map(p => p.expected));
  return <div className="grid gap-2">
    <div className="grid grid-cols-3 gap-2"><Stat l="الفعلي هذه السنة" {...stationValue(tA, "kWh")} /><Stat l="المتوقع" {...stationValue(expectedDaily == null ? null : tE, "kWh")} /><Stat l="نسبة الأداء" v={tA != null && expectedDaily != null && tE ? f((tA / tE) * 100, 0) : "—"} u="%" /></div>
    <div className="h-72 rounded-xl border border-border p-1" dir="ltr">{pts.length > 0 && <ResponsiveContainer width="100%" height="100%"><ComposedChart data={pts}><CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="t" fontSize={10} /><YAxis fontSize={10} width={80} tickFormatter={(v: number) => stationText(v, "kWh")} /><Tooltip formatter={(v: number) => stationText(v, "kWh")} /><Legend />
      <Bar dataKey="actual" name="الفعلي" fill={C.pv} radius={[3, 3, 0, 0]} />{expectedDaily != null && <Line dataKey="expected" name="المتوقع (دراسة الأداء)" stroke={C.load} strokeDasharray="5 4" strokeWidth={2} />}</ComposedChart></ResponsiveContainer>}</div>
    <p className="text-xs text-muted-foreground">{expectedDaily == null ? `الإنتاج الفعلي من ${source}. يظهر المتوقع عند إضافة دراسة أداء سنوي للمحطة.` : `المتوقع من «دراسة الأداء السنوي» للمحطة: ${stationText(expectedDaily, "kWh")}  يومياً.`}</p>
  </div>;
}
function Info({ o, customer, expectedDaily }: { o: O; customer?: string | undefined; expectedDaily: number | null }) {
  return <div className="grid grid-cols-2 gap-2 text-sm">
    <Row l="اسم المحطة" v={o.name} /><Row l="القدرة المركبة" v={`${stationText(o.capacityKwp, "kWp")} `} /><Row l="الموقع" v={o.address || "—"} /><Row l="تاريخ التشغيل" v={o.installDate || "—"} />
    {customer && <Row l="العميل" v={customer} />}
    {o.lat != null && o.lng != null && <iframe title="موقع المحطة" className="col-span-2 h-56 w-full rounded-2xl border border-border" src={`https://www.openstreetmap.org/export/embed.html?bbox=${o.lng - 0.01},${o.lat - 0.01},${o.lng + 0.01},${o.lat + 0.01}&marker=${o.lat},${o.lng}`} />}
  </div>;
}
