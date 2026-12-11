// Printable 4-page executive RTL HTML feasibility study matching the ACTES reference layout.
import { FEAS, type Feas } from "@/lib/feasibility-calc";
import { simulateDay, type DaySim } from "@/lib/feasibility-day";
import { cashFlowBarChart, coverage24Chart, pvVsLoadChart, socChart } from "@/lib/feasibility-charts";
import { LOGO_B64 } from "@/lib/report-assets/logo";

const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const n = (v: number | null | undefined, d = 0) => v == null || !Number.isFinite(v) ? "—" : v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

export type EquipRow = { component: string; qtyPower: string; spec: string };
export type FeasMeta = {
  company: string;
  city: string;
  reference: string;
  kwp: number;
  panels?: number | undefined;
  panelW?: number | undefined;
  panelLabel?: string | undefined;
  invKw: number;
  invCount?: number | undefined;
  invName?: string | undefined;
  batKwh: number;
  batCount?: number | undefined;
  batName?: string | undefined;
  areaM2?: number | undefined;
  gcrPct?: number | undefined;
  equipment?: EquipRow[] | undefined;
  day?: DaySim | undefined;
};

const CSS = `
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
@page{size:A4;margin:0}
body{margin:0;font-family:"Cairo","Segoe UI",Tahoma,Arial,sans-serif;color:#111827;font-size:8.8pt;background:#f3f4f6}
.page{width:210mm;height:297mm;padding:9mm 11mm 8mm;margin:0 auto 6mm;background:#fff;display:flex;flex-direction:column;page-break-after:always;position:relative;overflow:hidden}
.page:last-child{page-break-after:auto;margin-bottom:0}
.topbar{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e5e7eb;padding-bottom:3mm;margin-bottom:4mm}
.brand{display:flex;align-items:center;gap:3mm}
.brand img{height:10mm;object-fit:contain}
.brand span{font-size:7pt;font-weight:700;letter-spacing:.08em;color:#4b5563}
.pill{display:inline-flex;align-items:center;gap:1.5mm;border:1px solid #e5e7eb;border-radius:999px;padding:1mm 3mm;font-size:7.5pt;font-weight:700;color:#374151;background:#fafafa}
.pill i{width:6px;height:6px;border-radius:50%;background:#15803d;display:inline-block}
.cover{margin:1mm 0 4mm}
.cover h1{margin:0;font-size:21pt;font-weight:800;color:#111827;line-height:1.25}
.cover h2{margin:1.5mm 0 0;font-size:17pt;font-weight:800;color:#c81e1e;line-height:1.25}
.cover p{margin:2mm 0 0;font-size:8.5pt;color:#6b7280}
.card{background:#fff;border:1px solid #e5e7eb;border-top:2.5px solid #c81e1e;border-radius:8px;padding:3.5mm 4.5mm;margin-bottom:3.5mm}
.sec-h{display:flex;align-items:flex-end;justify-content:space-between;gap:4mm;margin:3.5mm 0 2mm}
.sec-h .eyebrow{font-size:7.2pt;font-weight:700;color:#c81e1e;margin-bottom:.5mm}
.sec-h h3{margin:0;font-size:12pt;font-weight:800;color:#111827}
.sec-h .sub{font-size:7.5pt;color:#6b7280;text-align:left}
.kv-row{display:flex;align-items:center;justify-content:space-between;padding:2.2mm 0;border-bottom:1px solid #f1f5f9;font-size:9.5pt}
.kv-row:last-of-type{border-bottom:none}
.kv-row b{font-size:11pt;font-weight:800;color:#111827}
.ltr{direction:ltr;unicode-bidi:isolate;display:inline-block}
.banner-green{margin-top:2.5mm;background:#ecfdf5;color:#166534;border-radius:6px;padding:2.2mm 3mm;text-align:center;font-weight:800;font-size:9pt}
.kpi-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:2.5mm}
.kpi{border:1px solid #e5e7eb;border-radius:7px;padding:2.8mm 2.5mm;text-align:center;position:relative;background:#fff}
.kpi.hl{border-color:#fca5a5;box-shadow:0 0 0 1px #fecaca inset}
.kpi .dot{width:6px;height:6px;border-radius:50%;position:absolute;top:2.2mm;left:2.2mm;background:#374151}
.kpi .dot.red{background:#c81e1e}.kpi .dot.green{background:#15803d}
.kpi .lbl{font-size:7.5pt;color:#4b5563;margin-bottom:1.2mm}
.kpi .val{font-size:11.5pt;font-weight:800;color:#111827}
.kpi .hint{font-size:6.8pt;color:#6b7280;margin-top:1mm}
table.tbl{width:100%;border-collapse:collapse;font-size:8pt;border-top:2.5px solid #c81e1e}
table.tbl th{background:#1e3a5f;color:#fff;padding:2.2mm 2.5mm;font-weight:700;text-align:right;font-size:7.8pt}
table.tbl td{padding:1.9mm 2.5mm;border-bottom:1px solid #e5e7eb;text-align:right;vertical-align:middle}
table.tbl tr:nth-child(even) td{background:#f8fafc}
table.tbl tr.hl td{background:#ecfdf5;font-weight:800;color:#111827}
table.tbl .num{text-align:center;direction:ltr}
.hours-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:1.6mm}
.h-cell{border:1px solid #e5e7eb;border-radius:5px;padding:1.4mm 1mm;text-align:center;background:#f9fafb}
.h-cell.peak{background:#fef2f2;border-color:#fecaca}
.h-cell span{display:block;font-size:6.4pt;color:#6b7280;direction:ltr}
.h-cell b{display:block;font-size:7.5pt;color:#111827;direction:ltr;margin-top:.4mm}
.h-cell.zero b{color:#9ca3af;font-weight:600}
.mini-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:2mm;margin-top:2.5mm}
.mini{border:1px solid #e5e7eb;border-radius:6px;padding:2mm;text-align:center;background:#fafafa}
.mini span{display:block;font-size:7pt;color:#6b7280}
.mini b{display:block;font-size:8.5pt;color:#111827;margin-top:.6mm}
.bar-wrap{margin-top:2.5mm}
.bar-lbl{font-size:7.5pt;font-weight:700;color:#374151;margin:1.8mm 0 .8mm}
.bar-track{height:6.5mm;border-radius:4px;overflow:hidden;display:flex;background:#f3f4f6}
.bar-seg{display:flex;align-items:center;justify-content:center;color:#fff;font-size:7.2pt;font-weight:700}
.legend{display:flex;align-items:center;gap:4mm;font-size:7.4pt;color:#4b5563;margin-top:2mm;flex-wrap:wrap}
.legend i{width:8px;height:8px;border-radius:50%;display:inline-block;margin-left:1mm;vertical-align:middle}
.two-col{display:grid;grid-template-columns:1fr 1fr;gap:5mm}
.std-row{display:flex;justify-content:space-between;padding:1.8mm 0;border-bottom:1px solid #f1f5f9;font-size:8pt}
.std-row:last-child{border-bottom:none}
.std-row b{color:#111827}
.chart-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:1mm}
.chart-head b{font-size:8pt;color:#111827}
.chart-head span{font-size:7pt;color:#6b7280}
.dark-band{margin-top:auto;background:#181c20;color:#fff;border-radius:7px;padding:3mm 4.5mm;display:flex;align-items:center;justify-content:space-between}
.dark-band .logo-box{background:#fff;border-radius:5px;padding:1mm 2.5mm;display:flex;align-items:center}
.dark-band .logo-box img{height:6.5mm}
.foot{margin-top:auto;padding-top:2.5mm;border-top:1px solid #e5e7eb;display:flex;align-items:center;justify-content:space-between;font-size:7.2pt;color:#6b7280}
.dark-band + .foot{margin-top:3mm}
@media print{body{background:#fff}.page{margin:0;box-shadow:none}}
@media screen{body{padding:6mm}.page{box-shadow:0 4px 20px rgba(0,0,0,.08)}}
`;

export function feasibilityHtml(f: Feas, m: FeasMeta, date = new Date()) {
  const logo = `data:image/png;base64,${LOGO_B64}`;
  const year = date.getFullYear();
  const ds = `${year}/${date.getMonth() + 1}/${date.getDate()}`;
  const day = m.day ?? simulateDay({ dailyPvKwh: f.annualKwh / 365, batKwh: m.batKwh, invKw: m.invKw });

  const pbMoText = f.paybackMonths != null ? `${n(f.paybackMonths, 1)} شهراً` : "—";
  const cleanPct = Math.round(day.cleanPct);
  const dieselCutPct = n(day.cleanPct, 1);
  const dailyLoad = day.dailyLoad;
  const annualLoadKwh = dailyLoad * 365;
  const dailyDieselBase = dailyLoad * FEAS.dieselLPerKwh;
  const annualDieselBase = annualLoadKwh * FEAS.dieselLPerKwh;
  const annualDieselSaved = Math.min(annualDieselBase, f.env.dieselL);
  const annualDieselProp = Math.max(0, annualDieselBase - annualDieselSaved);
  const dailyDieselProp = annualDieselProp / 365;
  const annualCostBase = annualDieselBase * f.dieselPrice;
  const annualCostProp = Math.max(0, annualCostBase - f.annualSaving);

  const topbar = `<div class="topbar"><div class="brand"><img src="${logo}" alt="ACTES" /><span>ENERGY SYSTEMS &amp; SOLUTIONS</span></div><span class="pill"><i></i>دراسة جدوى تنفيذية</span></div>`;
  const footer = (p: number) => `<div class="foot"><span>${esc(m.reference)}</span><span>${ds}</span><span>صفحة ${p} من 4</span></div>`;
  const secHead = (eyebrow: string, title: string, sub = "") =>
    `<div class="sec-h"><div><div class="eyebrow">${esc(eyebrow)}</div><h3>${esc(title)}</h3></div>${sub ? `<div class="sub">${esc(sub)}</div>` : ""}</div>`;

  // Page 1: Sensitivity 5-row table
  const sensRows = f.dieselScenarios
    .map((s) => `<tr${s.isBase ? ' class="hl"' : ""}><td>$${n(s.dieselPrice, 3)}${s.isBase ? " (الحالي)" : ""}</td><td class="num">$${n(s.annualSaving)}</td><td class="num">${s.paybackMonths != null ? `${n(s.paybackMonths, 1)} شهراً` : "—"}</td><td class="num">$${n(s.net5y)}</td></tr>`)
    .join("");

  // Page 2: 24-hour load grid
  const peakThresh = day.peakLoad > 0 ? day.peakLoad * 0.85 : Infinity;
  const hourCells = day.load
    .map((kw, h) => {
      const from = String(h).padStart(2, "0"), to = String((h + 1) % 24).padStart(2, "0");
      const cls = kw >= peakThresh ? "h-cell peak" : kw <= 0.01 ? "h-cell zero" : "h-cell";
      return `<div class="${cls}"><span>${from}:00–${to}:00</span><b>${n(kw, 1)} kW</b></div>`;
    })
    .join("");

  // Page 2: Equipment rows
  const equipRows: EquipRow[] = m.equipment && m.equipment.length > 0
    ? m.equipment
    : [
        { component: "الألواح الشمسية", qtyPower: `${m.panels ? `${n(m.panels)} لوح — ` : ""}${n(m.kwp, 2)} kWp`, spec: m.panelLabel || "ألواح شمسية عالية الكفاءة Tier-1" },
        { component: "الإنفرترات الهجينة", qtyPower: m.invName || `${n(m.invKw, 1)} kW`, spec: "تحويل نقي Pure Sine، تتبع MPPT متعدد، حماية من الغبار والرطوبة، مراقبة عن بعد" },
        ...(m.batKwh > 0 ? [{ component: "سعة التخزين", qtyPower: `${m.batName ? `${m.batName} — ` : ""}${n(m.batKwh)} kWh`, spec: "كيمياء LiFePO4 آمنة، عمق تفريغ 90%، نظام إدارة بطاريات BMS ذكي" }] : []),
      ];
  const equipHtml = equipRows
    .map((r) => `<tr><td><b>${esc(r.component)}</b></td><td>${esc(r.qtyPower)}</td><td>${esc(r.spec)}</td></tr>`)
    .join("");

  const panelArea = m.areaM2 && m.areaM2 > 0 ? m.areaM2 : (m.panels ? Math.round(m.panels * 3.11) : 0);
  const groundArea = panelArea > 0 ? Math.round(panelArea / ((m.gcrPct ?? 65) / 100)) : 0;
  const weightTons = m.panels ? (m.panels * ((m.panelW ?? 720) >= 700 ? 37.5 : 32)) / 1000 : 0;
  const roofLoad = panelArea > 0 && weightTons > 0 ? (weightTons * 1000) / panelArea : 0;

  // Page 3: Day-hour stacked bars
  const activeTot = Math.max(1, day.solarHours + day.batHours + day.remGenHours);
  const sW = (day.solarHours / activeTot) * 100;
  const bW = (day.batHours / activeTot) * 100;
  const gW = (day.remGenHours / activeTot) * 100;
  const baseBarPct = Math.min(100, Math.max(8, (day.baselineGenHours / 24) * 100));

  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(`دراسة الجدوى الاقتصادية — ${m.company}`)}</title>
<style>${CSS}</style></head><body>

<div class="page">
  ${topbar}
  <div class="cover">
    <h1>${esc(m.company)}</h1>
    <h2>دراسة الجدوى الاقتصادية</h2>
    <p>دراسة فنية ومالية تنفيذية مقدمة من ACTES • إصدار ${year}${m.city ? ` • ${esc(m.city)}` : ""}</p>
  </div>

  <div class="card">
    <div style="font-size:8pt;color:#6b7280;margin-bottom:1.5mm">ملخص الاستثمار</div>
    <div class="kv-row"><span>الاستثمار المطلوب</span><b class="ltr">$${n(f.capex)}</b></div>
    <div class="kv-row"><span>التوفير في 5 سنوات</span><b class="ltr">$${n(f.saving5y)}</b></div>
    <div class="kv-row"><span>صافي الوفر التراكمي</span><b class="ltr">$${n(f.net5y)}</b></div>
    <div class="banner-green">خفض فاتورة الديزل الحالية بنسبة ${dieselCutPct}%</div>
  </div>

  ${secHead("01 — لوحة المؤشرات", "الأثر التنفيذي", "المؤشرات الأساسية للمنظومة، محسوبة على أساس التشغيل السنوي الكامل.")}
  <div class="card">
    <div class="kpi-grid">
      <div class="kpi hl"><i class="dot red"></i><div class="lbl">إجمالي القدرة الشمسية</div><div class="val"><span class="ltr">${n(m.kwp, 2)} kWp</span></div><div class="hint">${esc(m.panelLabel || (m.panels ? `${n(m.panels)} لوح × ${m.panelW ?? 720}W` : "قدرة شمسية مركبة"))}</div></div>
      <div class="kpi"><i class="dot"></i><div class="lbl">سعة التخزين المركبة</div><div class="val"><span class="ltr">${n(m.batKwh)} kWh</span></div><div class="hint">${esc(m.batName || (m.batKwh > 0 ? "بطاريات LiFePO4" : "بدون تخزين"))}</div></div>
      <div class="kpi"><i class="dot"></i><div class="lbl">التكلفة الاستثمارية</div><div class="val"><span class="ltr">$ ${n(f.capex)}</span></div><div class="hint">CAPEX</div></div>
      <div class="kpi hl"><i class="dot"></i><div class="lbl">التوفير المالي السنوي</div><div class="val"><span class="ltr">$ ${n(f.annualSaving)}</span></div><div class="hint">عند <span class="ltr">$${n(f.dieselPrice, 3)}</span>/لتر</div></div>
      <div class="kpi hl"><i class="dot green"></i><div class="lbl">فترة الاسترداد</div><div class="val">${pbMoText}</div><div class="hint">${f.paybackYears != null ? `${n(f.paybackYears, 1)} سنة` : "—"}</div></div>
      <div class="kpi"><i class="dot"></i><div class="lbl">صافي التوفير خلال 5 سنوات</div><div class="val"><span class="ltr">$ ${n(f.net5y)}</span></div><div class="hint">توفير تراكمي</div></div>
      <div class="kpi"><i class="dot"></i><div class="lbl">إيقاف المولد</div><div class="val">${day.offGenHours} ساعة/يوم</div><div class="hint">${n(day.offGenHours * 365)} ساعة سنوياً</div></div>
      <div class="kpi"><i class="dot green"></i><div class="lbl">التغطية النظيفة</div><div class="val"><span class="ltr">${cleanPct} %</span></div><div class="hint">من حمل يومي <span class="ltr">${n(dailyLoad)} kWh</span></div></div>
    </div>
  </div>

  ${secHead("01 ب — تحليل الحساسية", "أثر تغيّر سعر الديزل على الجدوى", "مصفوفة السيناريوهات عند أسعار ديزل مختلفة بنفس المنظومة والحمل.")}
  <table class="tbl">
    <thead><tr><th>سعر اللتر</th><th class="num">التوفير السنوي</th><th class="num">فترة الاسترداد</th><th class="num">صافي 5 سنوات</th></tr></thead>
    <tbody>${sensRows}</tbody>
  </table>
  ${footer(1)}
</div>

<div class="page">
  ${topbar}
  ${secHead("02 — المقارنة", "الوضع بدون منظومة مقابل المنظومة المقترحة", "مقارنة تفصيلية بين التشغيل على المولدات فقط والمنظومة الهجينة المقترحة.")}
  <table class="tbl">
    <thead><tr><th>بند المقارنة</th><th class="num">بدون منظومة</th><th>المنظومة المقترحة (Solar + BESS)</th></tr></thead>
    <tbody>
      <tr><td><b>نوع المنظومة</b></td><td class="num">مولدات ديزل فقط</td><td>منظومة هجينة متكاملة Solar + BESS</td></tr>
      <tr><td><b>الألواح الشمسية</b></td><td class="num">لا يوجد</td><td>${m.panels ? `${n(m.panels)} لوح — ` : ""}${n(m.kwp, 2)} kWp</td></tr>
      <tr><td><b>الإنفرترات</b></td><td class="num">لا يوجد</td><td>${esc(m.invName || `${n(m.invKw, 1)} kW`)} (${n(m.invKw, 1)} kW)</td></tr>
      <tr><td><b>سعة التخزين</b></td><td class="num">لا يوجد</td><td>${m.batKwh > 0 ? `${n(m.batKwh)} kWh (${n(day.usableBatKwh)} kWh عند DoD 90%)` : "لا يوجد"}</td></tr>
      <tr><td><b>ساعات تشغيل المولد</b></td><td class="num">${day.baselineGenHours} ساعة/يوم</td><td>${day.remGenHours} ساعة/يوم</td></tr>
      <tr><td><b>استهلاك الديزل اليومي</b></td><td class="num">${n(dailyDieselBase)} لتر/يوم</td><td>${n(dailyDieselProp)} لتر/يوم</td></tr>
      <tr><td><b>استهلاك الديزل السنوي</b></td><td class="num">${n(annualDieselBase)} لتر</td><td>${n(annualDieselProp)} لتر (توفير ${n(annualDieselSaved)} لتراً)</td></tr>
      <tr><td><b>التكلفة التشغيلية السنوية</b></td><td class="num">$${n(annualCostBase)}</td><td>$${n(annualCostProp)} (توفير $${n(f.annualSaving)})</td></tr>
      <tr><td><b>نسبة التغطية النظيفة</b></td><td class="num">0%</td><td>${cleanPct}% (${Math.round(day.solarPct)}% شمسي + ${Math.round(day.batPct)}% بطاريات)</td></tr>
      <tr><td><b>الاستثمار المطلوب</b></td><td class="num">$0</td><td>$${n(f.capex)} — استرداد خلال ${pbMoText}</td></tr>
    </tbody>
  </table>

  ${secHead("03 ب — ملف الأحمال", "متوسط الأحمال بالساعة", `إجمالي ${n(dailyLoad, 1)} kWh/يوم • الذروة ${n(day.peakLoad, 1)} kW • المتوسط ${n(day.avgLoad, 1)} kW`)}
  <div class="card"><div class="hours-grid">${hourCells}</div></div>

  ${secHead("03 — المواصفات الفنية", "مواصفات المعدات المقترحة", "المواصفات العامة لفئة المعدات المعتمدة؛ تثبت الموديلات النهائية في عرض السعر.")}
  <table class="tbl">
    <thead><tr><th>المكوّن</th><th>الكمية / القدرة</th><th>المواصفة الفنية</th></tr></thead>
    <tbody>${equipHtml}</tbody>
  </table>
  ${panelArea > 0 ? `<div class="mini-grid">
    <div class="mini"><span>المساحة الإجمالية المطلوبة</span><b>~ ${n(groundArea)} م²</b></div>
    <div class="mini"><span>مساحة الألواح الصافية</span><b>~ ${n(panelArea)} م²</b></div>
    <div class="mini"><span>وزن الألواح التقديري</span><b>~ ${n(weightTons, 1)} طن</b></div>
    <div class="mini"><span>الحمل على السطح</span><b>~ ${n(roofLoad, 1)} كجم/م²</b></div>
  </div>` : ""}
  ${footer(2)}
</div>

<div class="page">
  ${topbar}
  ${secHead("05 — ساعات التغطية", "كم تكفي المنظومة نهاراً وليلاً؟")}
  <div class="card">
    <div class="kv-row"><span>ساعات التغطية النهارية (شمس مباشرة)</span><b>${day.solarHours} ساعات — <span class="ltr">${n(m.kwp, 1)} kWp</span></b></div>
    <div class="kv-row"><span>ساعات التغطية الليلية (تفريغ البطاريات)</span><b>${day.batHours} ساعات — <span class="ltr">${n(day.usableBatKwh)} kWh</span> صافي</b></div>
    <div class="kv-row"><span>ساعات الاستغناء التام عن المولد</span><b>${day.offGenHours} ساعة/يوم</b></div>
    <div class="kv-row"><span>ساعات تشغيل المولد المتبقية</span><b>${day.remGenHours} ساعة/يوم</b></div>
    <div class="kv-row"><span>نسبة الاستغناء عن المولد من اليوم</span><b class="ltr">${n(day.offGenPct, 1)}%</b></div>
    <div class="kv-row"><span>ساعات إراحة المولد سنوياً</span><b>${n(day.offGenHours * 365)} ساعة/سنة</b></div>
    <div class="bar-wrap">
      <div class="bar-lbl">توزيع ساعات اليوم حسب المصدر — بدون منظومة</div>
      <div class="bar-track"><div class="bar-seg" style="width:${baseBarPct}%;background:#8b3a3a">${day.baselineGenHours}h</div></div>
      <div class="bar-lbl">المنظومة المقترحة</div>
      <div class="bar-track">
        ${day.solarHours > 0 ? `<div class="bar-seg" style="width:${sW}%;background:#f5a623">${day.solarHours}h</div>` : ""}
        ${day.batHours > 0 ? `<div class="bar-seg" style="width:${bW}%;background:#2e8b57">${day.batHours}h</div>` : ""}
        ${day.remGenHours > 0 ? `<div class="bar-seg" style="width:${gW}%;background:#8b3a3a">${day.remGenHours}h</div>` : ""}
      </div>
      <div class="legend">
        <span><i style="background:#f5a623"></i>شمس نهاراً</span>
        <span><i style="background:#2e8b57"></i>بطاريات ليلاً</span>
        <span><i style="background:#8b3a3a"></i>تشغيل المولد</span>
      </div>
    </div>
  </div>

  ${secHead("06 — التدفق النقدي", "التدفق النقدي التراكمي ولحظة استرداد رأس المال", `نقطة التعادل بعد ${pbMoText} • مع الصيانة وتدهور الأداء (${FEAS.degradation * 100}%/سنة)`)}
  <div class="card">
    ${cashFlowBarChart(f)}
    <div class="legend" style="justify-content:center">
      <span><i style="background:#c81e1e"></i>رأس مال غير مسترد</span>
      <span><i style="background:#1b8a4c"></i>أرباح صافية بعد الاسترداد</span>
      <span><i style="background:#166534"></i>لحظة استرداد رأس المال</span>
    </div>
  </div>

  ${secHead("06 ب — البيئة والمعايير", "الأثر البيئي والمطابقة الهندسية")}
  <div class="card">
    <div class="two-col">
      <div>
        <div class="std-row"><span>خفض انبعاثات CO₂ سنوياً</span><b>${n(f.env.co2PerYear)} طن</b></div>
        <div class="std-row"><span>خفض الانبعاثات خلال 25 سنة</span><b>${n(f.env.co2Lifetime)} طن</b></div>
        <div class="std-row"><span>مكافئ براميل النفط الموفّرة سنوياً</span><b>${n(f.env.oilBarrels)} برميل</b></div>
        <div class="std-row"><span>خفض تقديري لعمرات وزيوت وفلاتر المولد</span><b>${cleanPct}%</b></div>
      </div>
      <div>
        <div class="std-row"><span>الألواح الشمسية</span><b class="ltr">IEC 61215 / IEC 61730</b></div>
        <div class="std-row"><span>الإنفرترات</span><b class="ltr">IEC 62109 / IEC 62116</b></div>
        <div class="std-row"><span>بطاريات الليثيوم</span><b class="ltr">IEC 62619 / UN38.3</b></div>
        <div class="std-row"><span>الكابلات والحمايات</span><b class="ltr">IEC 62930 / IEC 61643</b></div>
        <div class="std-row"><span>مراقبة الأداء</span><b class="ltr">IEC 61724</b></div>
      </div>
    </div>
  </div>
  ${footer(3)}
</div>

<div class="page">
  ${topbar}
  ${secHead("07 — تغطية الأحمال", "تغطية الحمل على مدار 24 ساعة", `طاقة نظيفة ${cleanPct}% • المولد ${day.remGenHours} ساعة/يوم`)}
  <div class="card">
    ${coverage24Chart(day)}
    <div class="legend">
      <span><i style="background:#f5a623"></i>شمس مباشرة</span>
      <span><i style="background:#2e8b57"></i>البطاريات</span>
      <span><i style="background:#8b3a3a"></i>المولد</span>
      <span><i style="background:#c81e1e"></i>الحمل (kW)</span>
    </div>
  </div>

  ${secHead("08 — أداء البطاريات", "حالة شحن البطاريات", "منحنى شحن وتفريغ البطاريات خلال 24 ساعة")}
  <div class="card">
    <div class="chart-head"><b>حالة شحن البطاريات — يوم متوسط</b><span>السعة المركبة ${n(m.batKwh)} kWh • عمق تفريغ 90% • السعة القابلة للاستخدام ${n(day.usableBatKwh)} kWh</span></div>
    ${socChart(day)}
  </div>

  ${secHead("09 — الإنتاج الشمسي", "الإنتاج الشمسي مقابل الحمل")}
  <div class="card">
    <div class="chart-head"><b>الإنتاج الشمسي مقابل الحمل</b><span>المساحة المظللة = فائض الإنتاج الشمسي لشحن البطاريات • ذروة الإنتاج ${n(day.peakPv)} kW • ذروة الحمل ${n(day.peakLoad)} kW</span></div>
    ${pvVsLoadChart(day)}
    <div class="legend">
      <span><i style="background:#f5a623"></i>الإنتاج الشمسي</span>
      <span><i style="background:#c81e1e"></i>حمل المنشأة</span>
      <span><i style="background:#2e8b57"></i>فائض للشحن</span>
    </div>
  </div>

  <div class="dark-band">
    <div style="font-size:8.5pt;font-weight:700">من إعداد شركة أكتس لأنظمة الطاقة وحلولها</div>
    <div style="display:flex;align-items:center;gap:3mm">
      <span style="font-size:7.5pt;color:#d1d5db">ACTES Energy Systems &amp; Solutions</span>
      <div class="logo-box"><img src="${logo}" alt="ACTES" /></div>
    </div>
  </div>
  ${footer(4)}
</div>

</body></html>`;
}
