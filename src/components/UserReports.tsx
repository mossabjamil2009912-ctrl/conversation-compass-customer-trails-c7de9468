import { HoursPicker } from "@/components/HoursPicker";
import { dailyFromPeriodLoads, hourlyProfile, type HourPeriod } from "@/lib/load-hours";
import { toast } from "sonner";
import { PdfView } from "@/components/PdfView";
import { HtmlZoomView } from "@/components/HtmlZoomView";
// User-mode study buttons shown after the quote: PVsyst, SLD diagram, economic feasibility.
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { prepareStudySms, sendStudySms } from "@/lib/study-sms.functions";
import { normalizeYemeniPhone } from "@/lib/study-sms";
import { createCustomerOrder } from "@/lib/customer-link.functions";
import { BUY_TEXT, PAY_METHODS, type PayMethod } from "@/lib/customer-buy";
import { useServerFn } from "@tanstack/react-start";
import type React from "react";
import { X, Sun, Moon, RotateCw, FolderOpen } from "lucide-react";
import { FileActions } from "@/components/FileActions";
import { mergePdfs, pdfBlob } from "@/lib/file-share";
import { itemsFromLines, itemLabel } from "@/lib/report-items";
import { getStudySite } from "@/lib/user-reports.functions";
import { CITY_AR, DIR_LABEL, simulate, SANAA_SITE, type Direction, type SystemSpec } from "@/lib/pvsyst-calc";
import type { SldOrientation, SldTheme } from "@/lib/sld-pdf";
import { useBackLayer } from "@/lib/use-back-layer";

export type ReportLine = { key: string; name: string; qty: number; price?: number | undefined; category?: string | null | undefined; specs?: string[] | undefined };
const digits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
const num = (s: string, re: RegExp) => { const m = digits(s).match(re); return m?.[1] ? parseFloat(m[1]) : 0; };

export function specFromLines(lines: ReportLine[]): SystemSpec | null {
  const inv = lines.filter((l) => l.category === "inverters");
  const pv = lines.filter((l) => l.category === "panels");
  const bat = lines.filter((l) => l.category === "batteries");
  const kw = inv.length ? num(inv[0]!.name, /(\d+(?:\.\d+)?)\s*كيلو/) : 0;
  const panels = pv.reduce((a, l) => a + l.qty, 0);
  if (!kw || !panels) return null;
  return {
    kw, invCount: inv.reduce((a, l) => a + l.qty, 0) || 1,
    three: inv.some((l) => /_3P/.test(l.key) || /3\s*فاز/.test(l.name)),
    panels, panelW: num(pv[0]!.name, /(\d{3,4})\s*وات/) || 720,
    batKwh: bat.reduce((a, l) => a + l.qty * num(l.name, /(\d+(?:\.\d+)?)\s*كيلو/), 0),
  };
}

type View = { title: string; url?: string; html?: string; file: string; isSld?: boolean; pdf?: Blob | null; pdfErr?: string };
const big = "rounded-xl border px-3 py-3 text-sm font-bold";
const chip = (on: boolean) => `rounded-lg border px-2 py-2 text-xs font-bold ${on ? "border-primary bg-primary/10 text-primary" : "bg-card"}`;

/** Last phone the system file was texted to; survives the results screen remounting. */
export const smsSent: { phone: string | null } = { phone: null };
// Merged «ملف المنظومة» cache, kept outside the component so a prebuild started on the phone screen
// and an SMS job keep running when the screen closes (back / leaving the results).
let sysCache: { sig: string; p: Promise<Uint8Array> } | null = null;
async function runSms(phone: string, customer: string, file: () => Promise<Uint8Array>) {
  try {
    const prep = await prepareStudySms({ data: { phone, customer } });
    if (prep.skipped) return;
    const bin = await file();
    for (const sl of prep.slots) {
      const { error } = await supabase.storage.from("study-files").uploadToSignedUrl(sl.path, sl.token, pdfBlob(bin), { contentType: "application/pdf" });
      if (error) throw error;
    }
    await sendStudySms({ data: { code: prep.code, origin: window.location.origin } }); // link only after the file is uploaded
  } catch { toast.error("تعذر إرسال الرسالة النصية، يمكنك تحميل الملف من زر «ملف المنظومة»", { duration: 4000, position: "top-center" }); }
}

export function UserReports({ lines, total, dailyKwh, loads, city, customer, quotePdf, smsPhone, gate, customerMode = false, ensureQuote, presetName = "", pw = "", manual = false }: { manual?: boolean; pw?: string; customerMode?: boolean; ensureQuote?: ((name: string) => Promise<string>) | undefined; presetName?: string; lines: ReportLine[]; total: number; dailyKwh: number | null; loads?: number[] | null | undefined; city: string; customer: string; quotePdf?: (() => Promise<Uint8Array>) | undefined; smsPhone?: string | null | undefined; gate?: React.ReactNode }) {
  const siteFn = useServerFn(getStudySite);
  const spec = specFromLines(lines);
  const items = itemsFromLines(lines);
  const [dlg, setDlg] = useState<"pv" | "fe" | null>(null);
  const [tilt, setTilt] = useState("15"); const [dir, setDir] = useState<Direction>("s"); const [pitch, setPitch] = useState("5");
  const [cty, setCty] = useState<string>(Object.entries(CITY_AR).find(([, l]) => city && city.includes(l.split(" ")[0]!))?.[0] ?? "sanaa");
  const [company, setCompany] = useState(customer); const [diesel, setDiesel] = useState("1.1");
  const [repYear, setRepYear] = useState("12"); const [repPct, setRepPct] = useState("100");
  const [lm, setLm] = useState<"day" | "hour">("day"); const [dk, setDk] = useState(dailyKwh ? String(Math.round(dailyKwh)) : "");
  const [per, setPer] = useState<HourPeriod[]>([{ from: 8, to: 17 }]); const [cost, setCost] = useState(String(Math.round(total)));
  const ld = (): { d: number | null; l: number[] | null } => {
    if (!manual) return { d: dailyKwh, l: loads ?? null };
    if (lm === "day") { const d = Number(digits(dk)); if (!(d > 0)) throw new Error("أدخل الاستهلاك اليومي"); return { d, l: null }; }
    const d = dailyFromPeriodLoads(per); if (!(d > 0) || per.some((x) => !((x.kw ?? 0) > 0))) throw new Error("أدخل حملاً لكل فترة");
    return { d, l: hourlyProfile(per, d) };
  };
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [sldTheme, setSldTheme] = useState<SldTheme>("light");
  const [sldOrient, setSldOrient] = useState<SldOrientation>("landscape");
  const who = (customer || company || "Customer").trim();
  const batteryCapex = lines.filter((l) => l.category === "batteries").reduce((s, l) => s + (l.price ?? 0) * l.qty, 0);

  const pdfView = (title: string, bin: Uint8Array, file: string, isSld = false) => setView((prev) => {
    if (prev?.url) URL.revokeObjectURL(prev.url);
    const pdf = pdfBlob(bin);
    return { title, url: URL.createObjectURL(pdf), file, isSld, pdf };
  });
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn(); setDlg(null); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };

  const pvsyst = () => run(async () => {
    const t = Number(digits(tilt)); if (!(t >= 0 && t <= 60)) throw new Error("الميلان بين 0 و 60 درجة");
    const p = Number(digits(pitch)); if (!(p > 2.38 && p <= 30)) throw new Error("التباعد بين الصفوف يجب أن يكون بين 2.5 و 30 متر");
    pdfView("دراسة الأداء السنوي", await pvBytes(t, dir, p, ld()), `${who}_دراسة_الأداء_السنوي.pdf`);
  });
  const pvBytes = async (t: number, d: Direction, p: number, L: { d: number | null; l: number[] | null } = { d: dailyKwh, l: loads ?? null }) => {
    const site = await siteFn({ data: { city: cty, tilt: t, dir: d } });
    const { buildReport } = await import("@/lib/pvsyst-pdf");
    return buildReport(who, { ...spec!, dailyKwh: L.d, loads: L.l, pitch: p }, site, new Date(), items);
  };
  const sld = () => run(async () => {
    setSldTheme("light"); setSldOrient("landscape");
    const { buildSld } = await import("@/lib/sld-pdf");
    pdfView("مخطط SLD", await buildSld(who, spec!, new Date(), items, { theme: "light", orientation: "landscape" }), `${who}_SLD.pdf`, true);
  });
  const updateSld = (nextTheme: SldTheme, nextOrient: SldOrientation) => run(async () => {
    setSldTheme(nextTheme); setSldOrient(nextOrient);
    const { buildSld } = await import("@/lib/sld-pdf");
    const bin = await buildSld(who, spec!, new Date(), items, { theme: nextTheme, orientation: nextOrient });
    setView((prev) => {
      if (!prev) return prev;
      if (prev.url) URL.revokeObjectURL(prev.url);
      const pdf = pdfBlob(bin);
      return { ...prev, url: URL.createObjectURL(pdf), pdf };
    });
  });
  const feas = () => run(async () => {
    if (!company.trim()) throw new Error("أدخل اسم الشركة");
    const dp = Number(digits(diesel)); if (!(dp > 0)) throw new Error("أدخل سعر لتر الديزل");
    const ry = Number(digits(repYear)); const rp = Number(digits(repPct));
    if (batteryCapex > 0 && (!(ry >= 0 && ry <= 25) || !(rp >= 0 && rp <= 200))) throw new Error("تحقق من سنة ونسبة استبدال البطاريات");
    const L = ld(); const cx = manual ? Number(digits(cost)) : total; if (!(cx > 0)) throw new Error("أدخل تكلفة المنظومة");
    const html = await feasHtml(company.trim(), dp, ry, rp, L, cx);
    const file = `دراسة جدوى - ${company.trim()}.pdf`;
    setView({ title: "دراسة الجدوى الاقتصادية", html, file, pdf: null });
    import("@/lib/html-pdf").then(({ htmlPagesToPdf }) => htmlPagesToPdf(html))
      .then((bin) => setView((prev) => prev && prev.html === html ? { ...prev, pdf: pdfBlob(bin) } : prev))
      .catch((e: Error) => setView((prev) => prev && prev.html === html ? { ...prev, pdfErr: "تعذر تجهيز الملف: " + e.message } : prev));
  });
  const feasHtml = async (name: string, dp: number, ry: number, rp: number, L: { d: number | null; l: number[] | null } = { d: dailyKwh, l: loads ?? null }, capex = total) => {
    const dailyKwh = L.d, loads = L.l;
    const [{ feasibility }, { simulateDay }, { feasibilityHtml }] = await Promise.all([
      import("@/lib/feasibility-calc"),
      import("@/lib/feasibility-day"),
      import("@/lib/feasibility-report"),
    ]);
    const site = await siteFn({ data: { city: cty, tilt: 15, dir: "s" } }).catch(() => SANAA_SITE);
    const sim = simulate({ ...spec!, dailyKwh, loads: loads ?? null }, site);
    const annualKwh = Math.round(dailyKwh ? Math.min(sim.produced, dailyKwh * 365) : sim.produced);
    const f = feasibility({ capex, annualKwh, dieselPrice: dp, batteryCapex, batteryReplaceYear: ry, batteryReplacePct: rp / 100 });
    const day = simulateDay({ dailyPvKwh: sim.produced / 365, batKwh: spec!.batKwh, invKw: spec!.kw * spec!.invCount, loads: loads ?? null, dailyLoadKwh: dailyKwh });
    const pos = lines.filter((l) => l.qty > 0);
    const firstSpecs = (cats: string[], fallback: string) => pos.filter((l) => l.category && cats.includes(l.category)).flatMap((l) => l.specs ?? []).slice(0, 3).join(" • ") || fallback;
    const hasCat = (cats: string[]) => pos.some((l) => l.category && cats.includes(l.category));
    const panelBrand = items.panel?.brand ? `${items.panel.brand} ` : "";
    const equipment = [
      { component: "الألواح الشمسية", qtyPower: `${spec!.panels} لوح ${panelBrand}${spec!.panelW}W — ${sim.kwp.toFixed(2)} kWp`, spec: firstSpecs(["panels"], "ألواح شمسية عالية الكفاءة Tier-1 ثنائية الوجه") },
      { component: "الإنفرترات الهجينة", qtyPower: itemLabel(items.inverter) || `${spec!.invCount} × ${spec!.kw} kW`, spec: firstSpecs(["inverters"], "تحويل نقي Pure Sine، تتبع MPPT متعدد، حماية من الغبار والرطوبة، مراقبة عن بعد") },
      ...(spec!.batKwh > 0 ? [{ component: "سعة التخزين", qtyPower: `${items.battery?.qty ? `${items.battery.qty} بطارية ` : ""}${itemLabel(items.battery)} — ${spec!.batKwh} kWh`, spec: firstSpecs(["batteries"], "كيمياء LiFePO4 آمنة، عمق تفريغ 90%، نظام إدارة بطاريات BMS ذكي") }] : []),
      ...(hasCat(["cables", "ac_cables"]) ? [{ component: "كابلات DC/AC", qtyPower: "حسب التصميم الهندسي", spec: firstSpecs(["cables", "ac_cables"], "كابلات شمسية مقاومة للأشعة فوق البنفسجية، مقاطع محسوبة لفاقد جهد أقل من 2%") }] : []),
      ...(hasCat(["dc_boxes", "ac_panels", "grounding", "lightning"]) ? [{ component: "الحمايات", qtyPower: "لوحات DC و AC", spec: firstSpecs(["dc_boxes", "ac_panels", "grounding", "lightning"], "قواطع وفيوزات DC، مانعات صواعق SPD، تأريض كامل للمنظومة") }] : []),
      ...(hasCat(["mounts"]) ? [{ component: "الهياكل", qtyPower: "هياكل تثبيت", spec: firstSpecs(["mounts"], "حديد مجلفن أو ألمنيوم مقاوم للصدأ وبزاوية ميل مثالية") }] : []),
    ];
    return feasibilityHtml(f, {
        company: name,
        city: CITY_AR[cty] ?? "صنعاء",
        reference: `ACT-FS-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
        kwp: sim.kwp,
        panels: spec!.panels,
        panelW: spec!.panelW,
        panelLabel: `${spec!.panels} لوح ${panelBrand}${spec!.panelW}W`,
        invKw: spec!.kw * spec!.invCount,
        invCount: spec!.invCount,
        invName: itemLabel(items.inverter),
        batKwh: spec!.batKwh,
        batCount: items.battery?.qty,
        batName: itemLabel(items.battery),
        areaM2: sim.area,
        gcrPct: sim.gcr,
        equipment,
        day,
      });
  };
  // «ملف المنظومة»: quote + PVsyst + feasibility + SLD (portrait, white) merged into one PDF, default study settings.
  // The four parts are built in parallel and the result is reused by the SMS upload and the button.
  const buildSystem = async (
    buildSld: typeof import("@/lib/sld-pdf").buildSld,
    htmlPagesToPdf: typeof import("@/lib/html-pdf").htmlPagesToPdf,
  ) => {
    const [q, pv, fe, sl] = await Promise.all([
      quotePdf ? quotePdf() : Promise.resolve(null),
      pvBytes(15, "s", 5),
      feasHtml(who, 1.1, 12, 100).then(htmlPagesToPdf),
      buildSld(who, spec!, new Date(), items, { theme: "light", orientation: "portrait" }),
    ]);
    return mergePdfs([q, pv, fe, sl].filter((x): x is Uint8Array => !!x));
  };
  const [sysBusy, setSysBusy] = useState(false);
  const systemFile = async () => {
    setSysBusy(true); setErr(null);
    try {
      const pdf = pdfBlob(await getSys());
      setView((prev) => { if (prev?.url) URL.revokeObjectURL(prev.url); return { title: "ملف المنظومة", url: URL.createObjectURL(pdf), file: `ملف المنظومة - ${who}.pdf`, pdf }; });
    } catch (e) { setErr("تعذر تجهيز ملف المنظومة: " + (e as Error).message); } finally { setSysBusy(false); }
  };
  const sig = JSON.stringify([lines, total, dailyKwh, loads, city, customer]);
  const getSys = () => {
    if (sysCache?.sig !== sig) {
      const c = { sig, p: (async () => {
        const [{ buildSld }, { htmlPagesToPdf }] = await Promise.all([import("@/lib/sld-pdf"), import("@/lib/html-pdf")]);
        return buildSystem(buildSld, htmlPagesToPdf);
      })() };
      c.p.catch(() => { if (sysCache === c) sysCache = null; });
      sysCache = c;
    }
    return sysCache.p;
  };
  // Prebuild as soon as the phone screen (or results) shows, so the SMS goes out fast.
  useEffect(() => { if (spec && !customerMode) void getSys().catch(() => {}); }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (customerMode || !smsPhone || !spec || smsSent.phone === smsPhone) return;
    smsSent.phone = smsPhone;
    toast("سيصلك ملف المنظومة إلى جوالك خلال لحظات...", { duration: 3000, position: "top-center" });
    void runSms(smsPhone, who, getSys);
  }, [smsPhone]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { if (view?.url) URL.revokeObjectURL(view.url); setView(null); };
  useBackLayer(dlg !== null, () => { if (!busy) setDlg(null); });
  useBackLayer(view !== null, close);

  if (gate) return <>{gate}</>;
  if (customerMode) return <CustomerStudies hasSpec={!!spec} pw={pw} big={big} phone={smsPhone ?? ""} customer={who} presetName={presetName || customer} ensureQuote={ensureQuote}
    build={async (kind) => {
      if (kind === "pvsyst") return pvBytes(15, "s", 5);
      if (kind === "sld") { const { buildSld } = await import("@/lib/sld-pdf"); return buildSld(who, spec!, new Date(), items, { theme: "light", orientation: "portrait" }); }
      const { htmlPagesToPdf } = await import("@/lib/html-pdf"); return htmlPagesToPdf(await feasHtml(who, 1.1, 12, 100));
    }} />;
  if (!spec) return null;
  return <>
    <button type="button" onClick={() => setDlg("pv")} className={big}>دراسة الأداء السنوي</button>
    <button type="button" disabled={busy} onClick={() => void sld()} className={big}>{busy && !dlg ? "جارٍ الإنشاء..." : "مخطط SLD"}</button>
    <button type="button" onClick={() => setDlg("fe")} className={big}>دراسة الجدوى الاقتصادية</button>
    <button type="button" disabled={sysBusy} onClick={() => void systemFile()} className={`${big} flex items-center justify-center gap-1.5 border-s-blue bg-card text-s-blue disabled:opacity-60`}><FolderOpen className="h-4 w-4" />{sysBusy ? "جارٍ تجهيز ملف المنظومة..." : "ملف المنظومة"}</button>
    {err && !dlg && <p className="text-center text-xs font-semibold text-destructive">{err}</p>}
    {dlg && <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4" onClick={() => !busy && setDlg(null)}>
      <div className="flex w-full max-h-[90vh] max-w-sm flex-col gap-3 overflow-y-auto rounded-xl bg-card p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><b>{dlg === "pv" ? "دراسة الأداء السنوي" : "دراسة الجدوى الاقتصادية"}</b><button type="button" aria-label="إغلاق" onClick={() => setDlg(null)}><X className="h-4 w-4" /></button></div>
        {manual && <>
          <div className="text-xs font-bold">الأحمال</div>
          <div className="grid grid-cols-2 gap-1">{([["day", "يومي"], ["hour", "بالساعة"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => setLm(k)} className={chip(lm === k)}>{l}</button>)}</div>
          {lm === "day" ? <input value={dk} onChange={(e) => setDk(e.target.value.replace(/[^\d.٠-٩]/g, ""))} inputMode="decimal" aria-label="الاستهلاك اليومي" placeholder="الاستهلاك اليومي (ك.و/يوم)" className="h-10 rounded-lg border bg-background px-3 text-center text-sm" />
            : <HoursPicker periods={per} onChange={setPer} withLoads />}
          {dlg === "fe" && <label className="flex items-center justify-between gap-2 text-xs font-bold">تكلفة المنظومة بالدولار<input value={cost} onChange={(e) => setCost(e.target.value.replace(/[^\d.٠-٩]/g, ""))} inputMode="decimal" aria-label="تكلفة المنظومة" className="h-9 w-28 rounded-lg border bg-background px-2 text-center text-sm" /></label>}
        </>}
        {dlg === "pv" ? <>
          <div className="text-xs font-bold">الميلان (درجة)</div>
          <div className="grid grid-cols-5 gap-1">{["5", "10", "15", "20", "25"].map((v) => <button key={v} type="button" onClick={() => setTilt(v)} className={chip(tilt === v)}>{v}°</button>)}</div>
          <input value={tilt} onChange={(e) => setTilt(e.target.value.replace(/[^\d.٠-٩]/g, ""))} inputMode="decimal" aria-label="ميلان آخر" placeholder="ميلان آخر" className="h-10 rounded-lg border bg-background px-3 text-center text-sm" />
          <div className="text-xs font-bold">الاتجاه</div>
          <div className="grid grid-cols-3 gap-1">{(Object.keys(DIR_LABEL) as Direction[]).map((d) => <button key={d} type="button" onClick={() => setDir(d)} className={chip(dir === d)}>{DIR_LABEL[d]}</button>)}</div>
          <div className="text-xs font-bold">التباعد بين الصفوف (متر)</div>
          <div className="grid grid-cols-4 gap-1">{["3", "4", "5", "6"].map((v) => <button key={v} type="button" onClick={() => setPitch(v)} className={chip(pitch === v)}>{v} م</button>)}</div>
          <input value={pitch} onChange={(e) => setPitch(e.target.value.replace(/[^\d.٠-٩]/g, ""))} inputMode="decimal" aria-label="التباعد بين الصفوف" placeholder="التباعد بالمتر" className="h-10 rounded-lg border bg-background px-3 text-center text-sm" />
        </> : <>
          <input value={company} onChange={(e) => setCompany(e.target.value)} aria-label="اسم الشركة" placeholder="اسم الشركة" className="h-11 rounded-lg border bg-background px-3 text-center text-sm" />
          <label className="flex items-center justify-between gap-2 text-xs font-bold">سعر لتر الديزل بالدولار<input value={diesel} onChange={(e) => setDiesel(e.target.value.replace(/[^\d.٠-٩]/g, ""))} inputMode="decimal" className="h-9 w-24 rounded-lg border bg-background px-2 text-center text-sm" /></label>
          {batteryCapex > 0 && <>
            <label className="flex items-center justify-between gap-2 text-xs font-bold">سنة استبدال البطاريات (0 = بدون)<input value={repYear} onChange={(e) => setRepYear(e.target.value.replace(/[^\d٠-٩]/g, ""))} inputMode="numeric" className="h-9 w-24 rounded-lg border bg-background px-2 text-center text-sm" /></label>
            <label className="flex items-center justify-between gap-2 text-xs font-bold">نسبة تكلفة الاستبدال (%)<input value={repPct} onChange={(e) => setRepPct(e.target.value.replace(/[^\d.٠-٩]/g, ""))} inputMode="decimal" className="h-9 w-24 rounded-lg border bg-background px-2 text-center text-sm" /></label>
          </>}
        </>}
        <label className="flex flex-col gap-1 text-xs font-bold">المحافظة
          <select value={cty} onChange={(e) => setCty(e.target.value)} className="h-10 rounded-lg border bg-background px-2 text-sm">{Object.entries(CITY_AR).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        {err && <p className="text-center text-xs font-semibold text-destructive">{err}</p>}
        <button type="button" disabled={busy} onClick={() => void (dlg === "pv" ? pvsyst() : feas())} className="rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground disabled:opacity-50">{busy ? "جارٍ الإنشاء..." : "إنشاء الدراسة"}</button>
      </div>
    </div>}
    {view && <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-2" onClick={close}>
      <div className="flex h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-card shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-1.5 border-b p-2">
          <b className="flex-1 truncate text-sm">{view.title}</b>
          {view.isSld && <>
            <button type="button" disabled={busy} onClick={() => void updateSld(sldTheme === "dark" ? "light" : "dark", sldOrient)} className="flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs font-semibold hover:bg-muted disabled:opacity-50" aria-label={sldTheme === "dark" ? "تغيير الخلفية إلى أبيض" : "تغيير الخلفية إلى أزرق"}>
              {sldTheme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{sldTheme === "dark" ? "خلفية بيضاء" : "خلفية زرقاء"}</span>
            </button>
            <button type="button" disabled={busy} onClick={() => void updateSld(sldTheme, sldOrient === "landscape" ? "portrait" : "landscape")} className="flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs font-semibold hover:bg-muted disabled:opacity-50" aria-label={sldOrient === "landscape" ? "تحويل إلى طولي" : "تحويل إلى عرضي"}>
              <RotateCw className="h-3.5 w-3.5" />
              <span>{sldOrient === "landscape" ? "طولي" : "عرضي"}</span>
            </button>
          </>}
          <button type="button" aria-label="إغلاق" onClick={close} className="rounded-md p-1.5 hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex min-h-0 w-full flex-1 flex-col bg-background">
          {view.url ? <PdfView url={view.url} autoRotate={!view.isSld} /> : <HtmlZoomView title={view.title} html={view.html ?? ""} />}
        </div>
        <FileActions blob={view.pdf} name={view.file} error={view.pdfErr} />
      </div>
    </div>}
  </>;
}

/** Customer link: a study/diagram is requested with a phone number, built here, and texted 3 minutes later; plus «متابعة الشراء». */
type CustKind = "pvsyst" | "sld" | "feas";
const CUST_STUDIES: { k: CustKind; t: string }[] = [{ k: "pvsyst", t: "دراسة الأداء السنوي" }, { k: "sld", t: "مخطط SLD" }, { k: "feas", t: "دراسة الجدوى الاقتصادية" }];
async function requestStudy(phone: string, customer: string, kind: CustKind, build: () => Promise<Uint8Array>) {
  const prep = await prepareStudySms({ data: { phone, customer, kind, delayed: true } });
  if (prep.skipped) return;
  const bin = await build();
  for (const sl of prep.slots) {
    const { error } = await supabase.storage.from("study-files").uploadToSignedUrl(sl.path, sl.token, pdfBlob(bin), { contentType: "application/pdf" });
    if (error) throw error;
  }
}
function CustomerStudies({ hasSpec, pw, big, phone: phone0, customer, presetName, build, ensureQuote }: { hasSpec: boolean; pw: string; big: string; phone: string; customer: string; presetName: string; build: (k: CustKind) => Promise<Uint8Array>; ensureQuote?: ((name: string) => Promise<string>) | undefined }) {
  const [open, setOpen] = useState<CustKind | null>(null);
  const [phone, setPhone] = useState(phone0);
  const [bad, setBad] = useState(false);
  const [sent, setSent] = useState(false);
  const [buy, setBuy] = useState(false);
  const close = () => { setOpen(null); setSent(false); setBad(false); };
  useBackLayer(open !== null, close);
  const send = () => {
    const p = normalizeYemeniPhone(phone); if (!p || !open) { setBad(true); return; }
    const kind = open;
    setSent(true);
    void requestStudy(p, customer, kind, () => build(kind)).catch(() => toast.error("تعذر تسجيل الطلب، حاول مجدداً", { duration: 4000, position: "top-center" }));
  };
  const title = CUST_STUDIES.find((x) => x.k === open)?.t ?? "";
  return <>
    {hasSpec && CUST_STUDIES.map(({ k, t }) => <button key={k} type="button" onClick={() => setOpen(k)} className={big}>{t}</button>)}
    <button type="button" onClick={() => setBuy(true)} className={`${big} border-primary bg-primary/10 text-primary`}>متابعة الشراء</button>
    {buy && <CustomerBuy pw={pw} phone0={phone} presetName={presetName} ensureQuote={ensureQuote} onClose={() => setBuy(false)} />}
    {open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4" onClick={close}>
      <form role="dialog" aria-label={title} onSubmit={(e) => { e.preventDefault(); send(); }} className="flex w-full max-w-sm flex-col gap-3 rounded-xl bg-card p-5 text-center shadow-xl" onClick={(e) => e.stopPropagation()}>
        <b className="text-base">{title}</b>
        {sent ? <>
          <p className="text-sm leading-7">شكراً لثقتكم بأكتس. يقوم مهندس أكتس الآن بإعداد الدراسة الخاصة بمنظومتكم، وسيتم إرسالها إليكم برسالة نصية (SMS) خلال 3 دقائق تقريباً.</p>
          <button type="button" onClick={close} className="rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground">حسناً</button>
        </> : <>
          <div className="text-sm font-bold">أدخل رقم جوالك ليصلك الطلب برسالة نصية</div>
          <input dir="ltr" inputMode="tel" autoFocus value={phone} onChange={(e) => { setPhone(e.target.value); setBad(false); }} placeholder="77xxxxxxx" aria-label="رقم الجوال" className="h-12 rounded-xl border bg-background px-3 text-center text-lg font-bold tracking-wider" />
          {bad && <p className="text-xs font-semibold text-destructive">أدخل رقماً يمنياً صحيحاً من 9 أرقام يبدأ بـ 77 أو 78 أو 73 أو 71 أو 70</p>}
          <button type="submit" className="rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground">إرسال الطلب</button>
        </>}
      </form>
    </div>}
  </>;
}

/** «متابعة الشراء»: invoice name → payment method → network/wallet name → phone → confirmation (bot steps). */
function CustomerBuy({ pw, phone0, presetName, ensureQuote, onClose }: { pw: string; phone0: string; presetName: string; ensureQuote?: ((name: string) => Promise<string>) | undefined; onClose: () => void }) {
  const order = useServerFn(createCustomerOrder);
  const [step, setStep] = useState<"name" | "pay" | "detail" | "phone" | "done">("name");
  const [name, setName] = useState(presetName); const [method, setMethod] = useState<PayMethod | null>(null);
  const [detail, setDetail] = useState(""); const [phone, setPhone] = useState(phone0);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const back = () => { setErr(null); if (step === "pay") setStep("name"); else if (step === "detail") setStep("pay"); else if (step === "phone") setStep(method === "cod" ? "pay" : "detail"); else onClose(); };
  useBackLayer(true, () => { if (!busy) { if (step === "name" || step === "done") onClose(); else back(); } });
  const submit = async () => {
    const p = normalizeYemeniPhone(phone); if (!p) { setErr("أدخل رقماً يمنياً صحيحاً"); return; }
    if (!ensureQuote || !method) return;
    setBusy(true); setErr(null);
    try {
      const quote_id = await ensureQuote(name.trim());
      await order({ data: { pw, quote_id, name: name.trim(), method, detail, phone: p } });
      setStep("done");
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const inp = "h-12 rounded-xl border bg-background px-3 text-center text-base font-bold";
  const primary = "rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground disabled:opacity-50";
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4" onClick={() => !busy && onClose()}>
    <form role="dialog" aria-label="متابعة الشراء" onClick={(e) => e.stopPropagation()} onSubmit={(e) => {
      e.preventDefault(); setErr(null);
      if (step === "name") { if (name.trim().length < 2) return setErr("اكتب الاسم"); setStep("pay"); }
      else if (step === "detail") { if (detail.trim().length < 2) return setErr("اكتب الاسم المطلوب"); setStep("phone"); }
      else if (step === "phone") void submit();
    }} className="flex w-full max-w-sm flex-col gap-3 rounded-xl bg-card p-5 text-center shadow-xl">
      <div className="flex items-center justify-between"><b className="text-base">{step === "pay" ? "اتمام الشراء" : step === "detail" ? (method === "wallet" ? "المحافظ الإلكترونية" : "حوالات الشبكات المحلية") : step === "done" ? "تأكيد الطلب" : "متابعة الشراء"}</b><button type="button" aria-label="إغلاق" onClick={onClose}><X className="h-4 w-4" /></button></div>
      {step === "name" && <><p className="text-sm leading-7">{BUY_TEXT.name}</p><input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم العميل" aria-label="اسم العميل" className={inp} /><button type="submit" className={primary}>متابعة</button></>}
      {step === "pay" && <><p className="text-sm leading-7">{BUY_TEXT.pay}</p>{PAY_METHODS.map((m) => <button key={m.k} type="button" onClick={() => { setMethod(m.k); setDetail(""); setStep(m.k === "cod" ? "phone" : "detail"); }} className="rounded-xl border py-3 text-sm font-bold">{m.label}</button>)}</>}
      {step === "detail" && <><p className="text-sm leading-7">{method === "wallet" ? BUY_TEXT.wallet : BUY_TEXT.network}</p><input autoFocus value={detail} onChange={(e) => setDetail(e.target.value)} aria-label={method === "wallet" ? "اسم المحفظة" : "اسم الشبكة"} className={inp} /><button type="submit" className={primary}>متابعة</button></>}
      {step === "phone" && <><p className="text-sm leading-7">{BUY_TEXT.phone}</p><input dir="ltr" inputMode="tel" autoFocus value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="77xxxxxxx" aria-label="رقم الجوال" className={`${inp} tracking-wider`} /><button type="submit" disabled={busy} className={primary}>{busy ? "جارٍ الإرسال..." : "تأكيد الطلب"}</button></>}
      {step === "done" && <><p className="text-sm leading-7">{BUY_TEXT.done}</p><button type="button" onClick={onClose} className={primary}>حسناً</button></>}
      {err && <p className="text-xs font-semibold text-destructive">{err}</p>}
      {step !== "name" && step !== "done" && <button type="button" onClick={back} className="rounded-xl border py-2 text-sm font-bold">العودة خطوة</button>}
    </form>
  </div>;
}
