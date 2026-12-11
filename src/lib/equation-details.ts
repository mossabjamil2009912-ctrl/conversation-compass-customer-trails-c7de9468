// Explains, with the live values from the "المعادلات" screen, how each equation-driven line was computed.
// Uses the same functions as applyEquations / sizing, so the shown numbers always match the quote.
import { F, HV_BAT_MODULE_V, acPanelSpecsInfo, acPanelWarning, hvRackSeries, inverterBatVoltageRange, maxPerString, quoteStringLayout, dcBoxes, acBreakerAmps, hvAccessories, standardBreaker, type Formulas, type EqItem, type Phase } from "@/lib/formulas";
import { layoutText } from "./string-layout";
import { kwpOf, pvUnits, proposedPanels, rawPanels } from "@/lib/sizing";

export type DetailLine = { key: string; name: string; qty: number };
export type DetailRow = { title: string; item?: string | undefined; steps: string[]; result: string; breaker?: { kind: "branch" | "main"; qty: number; amps: number }; storage?: { qty: number; unitKwh?: number; totalKwh?: number } };
const n = (x: number, d = 2) => String(Math.round(x * 10 ** d) / 10 ** d);

export function explainEquations(lines: DetailLine[], items: EqItem[], opts: { need?: number | null; nightPct?: number | null; loadKw?: number | null } = {}, f: Formulas = F): DetailRow[] {
  const byKey = (k: string) => items.find((i) => i.key === k);
  const cat = lines.map((l) => byKey(l.key));
  const sum = (c: string) => lines.reduce((s, l, i) => s + (cat[i]?.category === c ? l.qty : 0), 0);
  const invQty = sum("inverters"), panels = sum("panels");
  const invLines = lines.filter((_, i) => cat[i]?.category === "inverters");
  const invText = invLines.map((l) => `${l.name} ${l.key}`).join(" ");
  const hv = /جهد عالي|_HV\b|\bHV\b/i.test(invText);
  const three: Phase = hv ? "hv" : /ثري|3\s*فاز|three|LP3|_3P/i.test(invText);
  const invItem = invLines[0] ? byKey(invLines[0].key) : undefined;
  const invSpecs = Array.isArray(invItem?.specs) ? (invItem.specs as unknown[]).map(String) : undefined;
  const invRange = hv && invLines[0] ? inverterBatVoltageRange(invLines[0].key, invSpecs) : null;
  const rows: DetailRow[] = [];
  const need = opts.need ?? null;

  if (need && need > 0) {
    const kwpNeed = kwpOf(need, f);
    rows.push({ title: "قدرة الألواح المطلوبة", steps: [`kWp = الاستهلاك اليومي ÷ ساعات الشمس`, `= ${n(need)} ÷ ${f.sun}`], result: `${n(kwpNeed)} kWp` });
    const pp = panels || proposedPanels(need, hv, f), kwp = (pp * f.panelW) / 1000;
    const raw = rawPanels(need, f);
    rows.push({ title: "عدد الألواح", item: lines.find((_, i) => cat[i]?.category === "panels")?.name, steps: [
      `الاحتياج الدقيق = kWp × 1000 ÷ قدرة اللوح = ${n(kwpNeed * 1000 / f.panelW)} لوح`,
      `التقريب لأقرب عدد صحيح مع تغطية لا تقل عن 90% = ${raw}`,
      `يسمح بإنقاص لوح واحد فقط إذا قلّ عدد الاسترنقات وبقيت التغطية ≥ 90% ضمن الحدود الكهربائية`,
      `يُرفع العدد لتغطية 100% إذا لم يزد عدد الاسترنقات وبقي ضمن حدود الإنفرتر`,
      `العدد الفعلي المعتمد في العرض = ${pp}؛ الإنتاج التقديري = ${n(kwp * f.sun)} ك.و.س/يوم؛ التغطية = ${n(kwp / kwpNeed * 100)}%`,
    ], result: `${pp} لوح` });
    rows.push({ title: "القدرة المقترحة", steps: [`عدد الألواح الفعلي × قدرة اللوح`, `= ${pp} × ${f.panelW} ÷ 1000`, `(الإنفرترات تُحسب على هذه القدرة)`], result: `${n(kwp)} kWp` });
    if (invLines[0]) {
      const kw = Number((invLines[0].key.match(/_(\d+)K_/) ?? [])[1] ?? 0);
      const pm = f.pvMax?.[invLines[0].key], use = (pm || kw) * f.pvSafety;
      if (kw) {
        const byPv = pvUnits(kwp, pm || kw, f.pvSafety), byPvSafe = Math.ceil(kwp / use - 1e-9), load = opts.loadKw ?? 0, byLoad = load > 0 ? Math.ceil(load / kw - 1e-9) : 0;
        rows.push({ title: "عدد الإنفرترات", item: invLines[0].name, steps: [
          `دخل الألواح المسموح = أقصى دخل PV × معامل الأمان = ${pm || kw} × ${f.pvSafety} = ${n(use)} kWp`,
          `حسب الألواح = ⌈قدرة الألواح ÷ دخل الألواح المسموح⌉ = ⌈${n(kwp)} ÷ ${n(use)}⌉ = ${byPvSafe}`,
          ...(byPv < byPvSafe ? [`لا يتجاوز الحد الحقيقي: ${n(kwp)} ≤ ${byPv} × ${pm || kw} = ${n(byPv * (pm || kw))} kWp → ${byPv} يكفي`] : []),
          ...(byLoad ? [`حسب الحمل = ⌈أقصى حمل تشغيلي ÷ قدرة الإنفرتر⌉ = ⌈${n(load)} ÷ ${kw}⌉ = ${byLoad}`, `العدد = max(${byLoad}، ${byPv})`] : []),
          hv ? `القدرة > ${f.lvMaxKw} kW → جهد عالي HV` : `القدرة ≤ ${f.lvMaxKw} kW → جهد منخفض LV`], result: `${invQty} إنفرتر` });
      }
    }
  }

  // Always show the actual quote quantity, including manually edited/preset quantities.
  lines.forEach((line, i) => {
    if (cat[i]?.category !== "batteries") return;
    const key = line.key;
    const cabinet = /^CAB_/.test(key);
    const pylon = /BAT_PYLON_(M1|M5|M1D|REEFMAGIC)_/.test(key);
    const hithium = /BAT_(HITHIUM_16K|FIDUS_16K)/.test(key);
    const kwh = /BAT_PYLON_M1D_/.test(key) ? f.m1dKwh : /BAT_PYLON_REEFMAGIC_/.test(key) ? f.reefKwh : /BAT_PYLON_M1_/.test(key) ? f.m1Kwh : /BAT_PYLON_M5_/.test(key) ? f.m5Kwh
      : key === "CAB_HITHIUM_112" ? f.cabKwh : key === "CAB_PYLON_261" ? 261 : key === "CAB_PYLON_313" ? 313
      : key === "BAT_FIDUS_16K" ? 16.1 : hithium ? f.batKwh : /BAT_UF5000|فيدوس برو|fidus\s*pro/i.test(`${key} ${line.name}`) ? 5.12 : null;
    const unit = cabinet ? "كبينة" : "بطارية";
    const steps = [`العدد المعتمد في العرض = ${line.qty} ${unit}`];
    if (kwh && kwh > 0) {
      steps.push(`سعة ${cabinet ? "الكبينة" : "البطارية"} الواحدة = ${n(kwh)} kWh`);
      const night = need && need > 0 && opts.nightPct != null ? need * opts.nightPct / 100 : null;
      if (night != null) {
        steps.push(`استهلاك الليل = ${n(need ?? 0)} × ${opts.nightPct}% = ${n(night)} kWh`);
        if (cabinet) {
          steps.push(`العدد حسب السعة = تقريب(${n(night)} ÷ ${n(kwh)}) = ${Math.round(night / kwh)}`, `سماحية فرق سعة الكبائن = ±${f.cabTol} kWh`);
        } else if (pylon) {
          const m1d = /BAT_PYLON_M1D_/.test(key), reef = /BAT_PYLON_REEFMAGIC_/.test(key);
          const hwMin = m1d ? f.m1dMinBat : reef ? f.reefMinBat : /BAT_PYLON_M1_/.test(key) ? f.m1MinBat : f.m5MinBat;
          const hwMax = m1d ? f.m1dMaxBat : reef ? f.reefMaxBat : /BAT_PYLON_M1_/.test(key) ? f.m1MaxBat : f.m5MaxBat;
          const mod = HV_BAT_MODULE_V[key];
          const lim = invRange && mod ? hvRackSeries(invRange, mod.nom, mod.max, hwMin, hwMax) : { min: hwMin, max: hwMax };
          const byCap = Math.ceil(night / kwh - 1e-9);
          steps.push(`العدد حسب السعة = ⌈${n(night)} ÷ ${n(kwh)}⌉ = ${byCap}`);
          if (invRange && mod) {
            steps.push(`مدى جهد بطارية الإنفرتر = ${invRange.min}–${invRange.max} V (الوحدة ${mod.nom}V / أقصى ${mod.max}V) → لكل راك ${lim.min}–${lim.max} بطارية`);
            if (byCap < lim.min) steps.push(`رُفع العدد من ${byCap} إلى ${lim.min} ليبقى جهد البنك داخل مدى الإنفرتر`);
          } else {
            steps.push(`الحد الأدنى لهذا النوع = ${hwMin} بطارية`);
          }
          if (m1d || reef) steps.push(`عدد الكنترولات = ⌈${line.qty} ÷ ${lim.max}⌉ = ${Math.ceil(line.qty / lim.max)} (كنترول لكل ${lim.max} بطارية)`);
        } else if (hithium) {
          // Brand swaps preserve the conservative shared sizing count; report the actual Fidus energy separately.
          const designKwh = key === "BAT_FIDUS_16K" ? f.batKwh : kwh;
          const c = Math.max(1, Math.ceil(night / (designKwh * f.dod) - 1e-9));
          const mod = HV_BAT_MODULE_V["BAT_HITHIUM_16K_HV"]!;
          const lim = hv && invRange ? hvRackSeries(invRange, mod.nom, mod.max, f.hvMinBat, f.hvBatPerBcu) : { min: f.hvMinBat, max: f.hvBatPerBcu };
          steps.push(`عدد البطاريات = ⌈استهلاك الليل ÷ (سعة البطارية × DoD)⌉ = ⌈${n(night)} ÷ (${n(designKwh)} × ${f.dod})⌉ = ${c}`);
          if (hv && invRange) {
            steps.push(`مدى جهد بطارية الإنفرتر = ${invRange.min}–${invRange.max} V (الوحدة ${mod.nom}V / أقصى ${mod.max}V) → لكل راك ${lim.min}–${lim.max} بطارية`);
            if (c < lim.min) steps.push(`رُفع العدد من ${c} إلى ${lim.min} ليبقى جهد البنك ≥ ${invRange.min}V`);
          } else if (hv) {
            steps.push(`الحد الأدنى لبطاريات HV = ${f.hvMinBat}`);
          }
        }
      }
      steps.push(`إجمالي سعة التخزين = العدد × سعة ${cabinet ? "الكبينة" : "البطارية"} = ${line.qty} × ${n(kwh)} = ${n(line.qty * kwh)} kWh`);
    }
    rows.push({ title: cabinet ? "سعة التخزين الليلي — عدد الكبائن" : "سعة التخزين الليلي — عدد البطاريات", item: line.name, steps, result: `${line.qty} ${unit}`, storage: { qty: line.qty, ...(kwh && kwh > 0 ? { unitKwh: kwh, totalKwh: line.qty * kwh } : {}) } });
  });

  if (!invQty || !panels) return rows;
  const vmax = three === "hv" ? f.vmaxHV : three ? f.vmaxThree : f.vmaxSingle;
  const max = maxPerString(three, f), plan = quoteStringLayout(lines, items, f), { strings } = plan;
  rows.push({ title: "السترنجات", steps: [
    `حد الجهد العام = ⌊${vmax} ÷ (${f.panelVoc} × ${f.coldFactor})⌋ = ${max}`,
    "تُطبّق أيضاً حدود MPPT الساخن والبارد والتيار وعدد المداخل للموديل المختار",
    "نختار أقل عدد استرنقات صالح، دون اشتراط القسمة أو تشغيل جميع MPPT",
    ...(plan.valid ? [`التوزيع الفعلي = ${layoutText(plan.lengths)} = ${panels} لوح`, ...plan.connections.map((c, i) => `استرنق ${i + 1}: ${c.panels} لوح — إنفرتر ${c.inverter} / MPPT ${c.mppt}`)] : [plan.reason]),
    "لا تُوصل استرنقات مختلفة الطول بالتوازي على نفس MPPT",
  ], result: plan.valid ? `${strings} سترنج` : "توزيع غير صالح — يحتاج مراجعة" });
  if (!plan.valid) return rows;

  lines.forEach((l, i) => {
    const r = cat[i]; if (!r) return;
    if (r.category === "dc_boxes") {
      const b = dcBoxes(strings, f);
      rows.push({ title: "صندوق DC", item: l.name, steps: [`الكمية = ⌈السترنجات ÷ أكبر صندوق⌉ = ⌈${strings} ÷ ${f.dcMaxLines}⌉ = ${b.qty}`, `المداخل = ⌈(${strings} ÷ ${b.qty}) ÷ ${f.dcStep}⌉ × ${f.dcStep} = ${b.lines}`], result: `${b.qty} × صندوق ${b.lines} مدخل` });
    } else if (/mc4/i.test(r.key)) {
      rows.push({ title: "موصلات MC4", item: l.name, steps: [`الكمية = السترنجات × أطقم لكل سترنج`, `= ${strings} × ${f.mc4PerString}`], result: `${l.qty}` });
    } else if (r.category === "cables") {
      rows.push({ title: "كابل DC", item: l.name, steps: [`الكمية = السترنجات × أمتار لكل سترنج`, `= ${strings} × ${f.dcCablePerString}`], result: `${l.qty}` });
    } else if (/^AC_CABLE_/.test(r.key)) {
      const mm = (r.key.match(/_(\d+x\d+)$/i) ?? [])[1] ?? "";
      rows.push({ title: "كابل AC", item: l.name, steps: [`الكمية = عدد الإنفرترات × أمتار لكل إنفرتر = ${invQty} × ${f.acCablePerInv}`, three !== false ? `تيار التصميم = واط الإنفرتر ÷ (√3 × 380) × 1.25` : `تيار التصميم = واط الإنفرتر ÷ 220 × 1.25`, `المقطع من جدول المقاطع حسب قدرة الإنفرتر = ${mm.replace("x", "×")} مم`], result: `${l.qty} م` });
    } else if (r.category === "grid_panels") {
      const divisor = f.acThreeDiv;
      const kw = invLines.reduce((s, x) => s + Number((x.key.match(/_(\d+)K_/) ?? [])[1] ?? 0) * x.qty, 0);
      const unitKw = invLines.reduce((m, x) => Math.max(m, Number((x.key.match(/_(\d+)K_/) ?? [])[1] ?? 0)), 0);
      const mainA = kw ? acBreakerAmps(kw * 1000, true, f) : 0;
      const branchA = unitKw ? acBreakerAmps(unitKw * 1000, true, f) : 0;
      rows.push({ title: "لوحة AC Protection Grid", item: l.name, steps: [
        `بين الكهرباء العمومية/المولد والإنفرترات · قاطع فرعي لكل إنفرتر = ${invQty}`,
        ...(kw ? [`القاطع الرئيسي = ${kw * 1000} ÷ ${divisor} × ${f.acSafety} = ${n(mainA, 1)} A ← ${standardBreaker(mainA)} A`, `القاطع الفرعي = ${unitKw * 1000} ÷ ${divisor} × ${f.acSafety} = ${n(branchA, 1)} A ← ${standardBreaker(branchA)} A`] : []),
      ], result: kw ? `1 × ${standardBreaker(mainA)} A + ${invQty} × ${standardBreaker(branchA)} A` : "1 لوحة" });
    } else if (r.category === "ac_panel" || r.category === "combiner_panels") {
      const kw = invLines.reduce((s, x) => s + Number((x.key.match(/_(\d+)K_/) ?? [])[1] ?? 0) * x.qty, 0);
      const amps = kw ? acBreakerAmps(kw * 1000, three !== false, f) : 0;
      const divisor = three !== false ? f.acThreeDiv : f.acSingleV;
      if (invQty >= 2) {
        rows.push({ title: "لوحة تجميع (Combiner)", item: l.name, steps: [`عدد القواطع الفرعية = عدد الإنفرترات = ${invQty} (قاطع لكل إنفرتر)`, "عدد القواطع الرئيسية = 1"], result: `${invQty} فرعي + 1 رئيسي` });
        invLines.forEach((inv) => {
          const unitKw = Number((inv.key.match(/_(\d+)K_/) ?? [])[1] ?? 0);
          const branchAmps = acBreakerAmps(unitKw * 1000, three !== false, f);
          rows.push({ title: "القواطع الفرعية", item: inv.name, steps: [
            `عدد القواطع = ${inv.qty} (قاطع لكل إنفرتر)`,
            ...(unitKw ? [`قدرة الإنفرتر الواحد = ${unitKw} kW`, `أمبير كل قاطع = قدرة إنفرتر واحد بالواط ÷ ${divisor} × ${f.acSafety}`, `= ${unitKw * 1000} ÷ ${divisor} × ${f.acSafety} = ${n(branchAmps, 1)} A`] : ["قدرة الإنفرتر غير متاحة لحساب الأمبير"]),
          ], result: unitKw ? `${inv.qty} × ${n(branchAmps, 1)} A` : `${inv.qty} قاطع`, ...(unitKw ? { breaker: { kind: "branch" as const, qty: inv.qty, amps: branchAmps } } : {}) });
        });
      }
      rows.push({ title: invQty >= 2 ? "القاطع الرئيسي للوحة التجميع" : "قاطع لوحة AC", item: l.name, steps: [
        "عدد القواطع = 1",
        ...(kw ? [
          `إجمالي قدرة الإنفرترات = ${invLines.map((inv) => `${Number((inv.key.match(/_(\d+)K_/) ?? [])[1] ?? 0)} × ${inv.qty}`).join(" + ")} = ${kw} kW`,
          `أمبير القاطع = مجموع قدرة الإنفرترات بالواط ÷ ${divisor} × ${f.acSafety}`,
          `= ${kw * 1000} ÷ ${divisor} × ${f.acSafety} = ${n(amps, 1)} A ← أقرب قاطع قياسي ≥ ${standardBreaker(amps)} A`,
          ...(() => {
            const info = acPanelSpecsInfo(r);
            const actual = r.category === "combiner_panels" ? info.mainA : info.amps;
            return actual > 0 && actual < amps - 1e-9 ? [`تحذير: قاطع اللوحة المختارة (${actual}A) أصغر من المطلوب (${standardBreaker(amps)}A)`] : [];
          })(),
        ] : ["قدرة الإنفرترات غير متاحة لحساب الأمبير"]),
      ], result: kw ? `1 × ${standardBreaker(amps)} A (${n(amps, 1)} A)` : "1 قاطع", ...(kw ? { breaker: { kind: "main" as const, qty: 1, amps } } : {}) });
    }
  });
  const acWarn = acPanelWarning(lines, items, f);
  if (acWarn && !lines.some((_, i) => cat[i]?.category === "ac_panel" || cat[i]?.category === "combiner_panels")) {
    rows.push({ title: "لوحة حماية AC", steps: [acWarn], result: "غير متوفرة بالكتالوج" });
  }

  if (hv) {
    const bat = lines.reduce((s, l, i) => s + (cat[i]?.category === "batteries" && /HV|هاي فولتج/i.test(`${l.key} ${cat[i]?.name}`) ? l.qty : 0), 0);
    if (bat) {
      const a = hvAccessories(bat, f, invRange);
      const mod = HV_BAT_MODULE_V["BAT_HITHIUM_16K_HV"]!;
      const lim = invRange ? hvRackSeries(invRange, mod.nom, mod.max, f.hvMinBat, f.hvBatPerBcu) : { min: f.hvMinBat, max: f.hvBatPerBcu };
      rows.push(
        { title: "الكنترول الرئيسي للبطاريات (BCU)", steps: [
          "وحدة التحكم والربط الرئيسية لمجموعة بطاريات الجهد العالي HV",
          `عدد البطاريات = max(${lim.min}، ${bat}) = ${a.bat}`,
          `عدد البطاريات لكل راك مسموح = ${lim.min}–${lim.max} بطارية`,
          `عدد الكنترولات الرئيسية (الراكات) = ⌈${a.bat} ÷ ${lim.max}⌉ = ${a.bcu}`,
        ], result: `${a.bcu} كنترول` },
        { title: "كنترول الربط الإضافي للبطاريات (EBC)", steps: [
          `وحدة ربط تُضاف لكل كنترول رئيسي يربط أكثر من ${f.ebcOver} بطاريات في المجموعة الواحدة`,
          `كل مجموعة تتجاوز ${f.ebcOver} بطاريات ← يُضاف لها 1 كنترول ربط EBC`,
          `عدد المجموعات التي تتجاوز ${f.ebcOver} بطاريات = ${a.ebc}`,
        ], result: `${a.ebc} كنترول ربط` },
        { title: "قاطع حماية البطاريات (DC)", steps: [
          "قاطع لفصل وحماية دائرة البطاريات ذات التيار المستمر DC",
          "قاطع حماية بطاريات واحد لكل كنترول رئيسي BCU حسب المعادلة المعتمدة",
          `عدد قواطع حماية البطاريات = عدد الكنترولات الرئيسية = ${a.bcu}`,
        ], result: `${a.bdc} قاطع` },
      );
    }
  }
  // Every other line gets its own row so each item in the quote shows how its quantity came about.
  const shown = new Set(rows.map((r) => r.item).filter(Boolean));
  lines.forEach((l, i) => {
    if (shown.has(l.name)) return;
    const r = cat[i], k = l.key, batQty = sum("batteries");
    let title = "صنف", steps: string[];
    if (/^RACK_/.test(k)) { title = "راك البطاريات"; steps = [`عدد الراكات = ⌈عدد البطاريات ÷ أقصى بطاريات للراك⌉`, `البطاريات = ${batQty}`, `حجم الراك حسب عدد البطاريات في كل راك`]; }
    else if (/^KIT_/.test(k)) { title = "طقم توصيل البطاريات"; steps = [`الكمية = عدد الكنترولات (طقم لكل كنترول)`]; }
    else if (/^CTRL_/.test(k)) { title = "كنترول البطاريات"; steps = [`الكمية = ⌈عدد البطاريات ÷ أقصى بطاريات للكنترول⌉`, `البطاريات = ${batQty}`]; }
    else if (r?.category === "inverters") { title = "الإنفرتر"; steps = [`العدد المعتمد في العرض = ${l.qty}`]; }
    else steps = [`الكمية المعتمدة في العرض = ${l.qty}${r?.unit ? ` ${r.unit}` : ""}`, `(صنف ثابت في المنظومة أو مضاف تلقائياً/يدوياً)`];
    rows.push({ title, item: l.name, steps, result: `${l.qty}` });
  });
  return rows;
}
