import { useEffect, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FileActions } from "@/components/FileActions";
import { PdfView } from "@/components/PdfView";
import { useBackLayer } from "@/lib/use-back-layer";
import { pdfBlob } from "@/lib/file-share";
import type { StationOverview } from "@/lib/telemetry/solis.server";
import { PowerFlow } from "./PowerFlow";
import logo from "@/assets/actes-logo.png";

import { stationText } from "./station-units";

type Alarm = { message: string; level: number };
const fmt = stationText;

function ReportBody({ o, alarms, alarmsKnown, source }: { source: string; o: StationOverview; alarms: Alarm[]; alarmsKnown: boolean }) {
  const top = [...alarms].sort((a, b) => b.level - a.level)[0];
  const section = (title: string, rows: [string, string][]) => <section className="report-block"><h2>{title}</h2><div className="report-grid">{rows.map(([label, value]) => <div key={label}><span>{label}</span><b dir="auto">{value}</b></div>)}</div></section>;
  return <article className="station-report" dir="rtl">
    <header className="report-block"><img src={logo} alt="ACTES" /><div><h1>تقرير متابعة المحطة</h1><h2>{o.name}</h2><p>{o.address || "—"}</p><p>وقت قراءة {source}: {o.updatedAt ? new Date(o.updatedAt).toLocaleString("ar", { timeZone: "Asia/Aden" }) : "—"}</p></div></header>
    <section className="report-block"><PowerFlow source={source} pvKw={o.powerKw} loadKw={o.loadKw} gridKw={o.gridKw} batteryKw={o.batteryKw} genKw={o.genKw} soc={o.soc} state={o.state} alarm={top} alarmsKnown={alarmsKnown} /></section>
    {section("الإنتاج", [["اليوم", fmt(o.dayKwh, "kWh")], ["الشهر", fmt(o.monthKwh, "kWh")], ["السنة", fmt(o.yearKwh, "kWh")], ["الإجمالي", fmt(o.totalKwh, "kWh")]])}
    {section("الطاقة اليوم", [["الاستهلاك", fmt(o.dayLoadKwh, "kWh")], ["شراء من الشبكة", fmt(o.dayGridBuyKwh, "kWh")], ["تصدير للشبكة", fmt(o.dayGridSellKwh, "kWh")], ["شحن البطارية", fmt(o.dayBatChargeKwh, "kWh")], ["تفريغ البطارية", fmt(o.dayBatDischargeKwh, "kWh")], ["مستوى شحن البطارية", fmt(o.soc, "%")]])}
    {section(`البيئة والدخل المسجل في ${source}`, [["تجنّب CO₂", fmt(o.co2Ton, "طن")], ["أشجار مكافئة", fmt(o.trees, "")], ["دخل الشهر", fmt(o.monthIncome, o.currency)], ["الدخل الكلي", fmt(o.totalIncome, o.currency)]])}
    <section className="report-block"><h2>التنبيهات النشطة</h2>{!alarmsKnown ? <p>تفاصيل التنبيهات غير متاحة</p> : alarms.length === 0 ? <p>لا توجد تنبيهات نشطة</p> : alarms.map((a, i) => <p key={i}>{a.message}</p>)}</section>
    <footer className="report-block">ACTES · قراءات فعلية من {source} · «—» تعني أن القيمة غير متاحة · وقت إعداد التقرير {new Date().toLocaleString("ar", { timeZone: "Asia/Aden" })}</footer>
  </article>;
}

/** Resolve semantic browser colors into RGB supported by the existing vector renderer. */
function reportCss() {
  const canvas = document.createElement("canvas"); canvas.width = 1; canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("تعذر تجهيز ألوان التقرير");
  const vars = ["background", "foreground", "card", "muted", "muted-foreground", "border", "primary", "destructive", "flow-solar", "flow-battery", "flow-grid", "flow-load", "flow-gen", "flow-panel", "flow-warning", "flow-low"];
  // Read the project's light tokens synchronously, restoring the screen before any paint.
  const root = document.documentElement, wasDark = root.classList.contains("dark");
  let tokens = "";
  try {
    root.classList.remove("dark");
    const style = getComputedStyle(root);
    tokens = vars.map(key => {
      ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = style.getPropertyValue(`--${key}`).trim(); ctx.fillRect(0, 0, 1, 1);
      const p = ctx.getImageData(0, 0, 1, 1).data;
      return `--${key}:rgb(${p[0]},${p[1]},${p[2]});`;
    }).join("");
  } finally { if (wasDark) root.classList.add("dark"); }
  const flow: string[] = [];
  for (const sheet of document.styleSheets) {
    try { for (const rule of sheet.cssRules) if (rule instanceof CSSStyleRule && /(?:^|[ ,])\.(?:flow-|energy-flow)/.test(rule.selectorText)) flow.push(rule.cssText); } catch { /* cross-origin sheets are optional */ }
  }
  return `:root{${tokens}--flow-glass:var(--card);--flow-shadow:none}*{box-sizing:border-box;animation:none!important}body{margin:0;color:var(--foreground);background:var(--background);font-family:Cairo,sans-serif;letter-spacing:0}${flow.join("\n")} .station-report{width:700px;padding:12px}.report-block{margin-bottom:20px}header{display:flex;gap:22px;align-items:center;border-bottom:2px solid var(--primary);padding-bottom:16px}header img{width:110px;height:65px;object-fit:contain}h1{font-size:24px;margin:0 0 8px}h2{font-size:16px;margin:0 0 10px}p{font-size:12px;line-height:1.8;margin:4px 0;overflow-wrap:anywhere}.report-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.report-grid>div{padding:10px;border:1px solid var(--border);border-radius:6px}.report-grid span{display:block;font-size:12px;color:var(--muted-foreground)}.report-grid b{display:block;font-size:17px;margin-top:4px}.flow-scene{max-width:360px;margin-top:0}.flow-heading-note{font-size:12px}.flow-particle{display:none}.flow-summary{margin-top:8px}footer{font-size:10px;border-top:1px solid var(--border);padding-top:10px;color:var(--muted-foreground)}`;
}

export function StationReport({ o, alarms, alarmsKnown, onClose, source = "SolisCloud" }: { source?: string; o: StationOverview; alarms: Alarm[]; alarmsKnown: boolean; onClose: () => void }) {
  useBackLayer(true, onClose);
  const [file, setFile] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let dead = false, url = "";
    void (async () => {
      try {
        const { cairoFontCss, vectorFlowPdf } = await import("@/lib/dom-pdf");
        const markup = renderToStaticMarkup(<ReportBody source={source} o={o} alarms={alarms} alarmsKnown={alarmsKnown} />).replace(/<animateMotion[^>]*><\/animateMotion>/g, "");
        const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>${cairoFontCss()}${reportCss()}</style></head><body>${markup}</body></html>`;
        const blob = pdfBlob(await vectorFlowPdf(html, { width: 700, root: ".station-report", breakAt: ".report-block", mx: 12, my: 12 }));
        if (dead) return;
        url = URL.createObjectURL(blob); setFile({ blob, url });
      } catch { if (!dead) setError("تعذر تجهيز التقرير، أغلق النافذة وأعد المحاولة"); }
    })();
    return () => { dead = true; if (url) URL.revokeObjectURL(url); };
  }, [o, alarms, alarmsKnown, source]);
  return <div className="fixed inset-0 z-[70] flex flex-col bg-background" dir="rtl" role="dialog" aria-modal="true" aria-label="تقرير المحطة">
    <div className="flex items-center justify-between gap-2 border-b border-border p-3"><h2 className="text-sm font-bold">تقرير المحطة</h2><Button variant="ghost" size="icon" aria-label="إغلاق التقرير" onClick={onClose}><X className="h-5 w-5" /></Button></div>
    {file ? <PdfView url={file.url} autoRotate={false} /> : <div className="grid flex-1 place-items-center p-4" role="status">{error || "جارٍ تجهيز تقرير المحطة..."}</div>}
    <FileActions blob={file?.blob} name={`تقرير ${o.name.replace(/[\\/]/g, "-")}.pdf`} error={error} />
  </div>;
}