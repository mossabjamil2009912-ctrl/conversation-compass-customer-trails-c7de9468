import { useEffect, useMemo, useRef, useState } from "react";
import { applyAutoRules, type CatItem } from "@/lib/auto-rules";
import { ManualSystemForm } from "@/components/ManualSystemForm";
import { manualDaily, manualLines, panelWatt, type ManualItem } from "@/lib/manual-system";
import { acPanelWarning, applyEquations, pickGridPanel, type EqItem } from "@/lib/formulas";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Search, FilePlus2, Save, Minus, Plus, Trash2, Check, Zap, Battery, Sun, Box, ShieldCheck, Server, Home, Cpu, Cable, Wrench, Printer, History, Share2, X, Download } from "lucide-react";
import { FileActions } from "@/components/FileActions";
import { UserReports, smsSent } from "@/components/UserReports";
import { listCatalog, listCustomers, saveQuote, listQuotes, sendAttachment, ensureCustomerByPhone, uploadQuotePdf, getKwhPrice, setKwhPrice, getFormulas } from "@/lib/crm.functions";
import { offlineQuery } from "@/lib/offline-cache";
import { BOT_PRESETS } from "@/lib/bot-presets";
import { F, applyFormulas, comKey } from "@/lib/formulas";
import { EquationDetails } from "@/components/EquationDetails";
import { HoursPicker } from "@/components/HoursPicker";
import { dailyFromInput, dailyFromPeriodLoads, hourlyProfile, nightPctFromHours, nightPctFromLoads, operatingHoursCount, type HourPeriod, type KwhUnit } from "@/lib/load-hours";
import { inverterOptions, inverterOptionsForLoad, buildSystem, groupBySize, brandOf, BRAND_LABEL, type InvPick } from "@/lib/sizing";
import { markSteppedBack, useBackLayer } from "@/lib/use-back-layer";
import { ExistingSourceStep } from "@/components/ExistingSourceStep";
import { adjustNeed, adjustNightPct, describeSource, type ExistingSource } from "@/lib/existing-source";
import { lvChoices, lvCatalogItem, lvBatOf, lvBatSizes, lvProtectionSwap, LV_BAT_LABELS, LV_SIZE_OF, type LvBatOpt } from "@/lib/lv-battery";
import { applyStorage, hvCapacity, storageAvailable, STORAGE_LABELS, STORAGE_GROUPS, type StorageChoice, type StorageGroup } from "@/lib/storage";
import { extraBundles, isExtraKey, MOUNT_PREFIX, offersExtras, type ExtraSel } from "@/lib/extra-bundles";
import { SYS_PICK, isSoon, soonNotice } from "@/lib/quote-systems";
import { MedicalFlow } from "@/components/MedicalFlow";
import logoClean from "@/assets/actes-logo-clean.png";
import { Button } from "@/components/ui/button";
import { normalizeYemeniPhone } from "@/lib/study-sms";
import { createQuoteAutosaver } from "@/lib/quote-autosave";

type Row = Awaited<ReturnType<typeof listCatalog>>[number];
type Line = { key: string; name: string; unit: string | null; price: number; qty: number; specs: string[]; auto?: boolean };

const TABLES: { k: string; t: string; i: typeof Zap }[] = [
  { k: "inverters", t: "الإنفرترات", i: Zap },
  { k: "batteries", t: "البطاريات", i: Battery },
  { k: "panels", t: "الألواح الشمسية", i: Sun },
  { k: "dc_boxes", t: "صناديق حماية DC", i: Box },
  { k: "ac_panel", t: "لوحات حماية AC", i: ShieldCheck },
  { k: "combiner_panels", t: "لوحات التجميع", i: ShieldCheck },
  { k: "grid_panels", t: "لوحات AC Protection Grid", i: ShieldCheck },
  { k: "racks", t: "راكات وكبائن التخزين", i: Server },
  { k: "stands", t: "استندات المنظومات", i: Home },
  { k: "battery_controls", t: "كنترولات وحماية البطاريات", i: Cpu },
  { k: "cables", t: "الكنشات والكابلات", i: Cable },
  { k: "panel_mounts", t: "قواعد الألواح", i: Home },
  { k: "install_accessories", t: "إكسسوارات تركيب", i: Wrench },
  { k: "custom", t: "أصناف مخصصة وخدمات", i: Wrench },
];

const usd = (n: number) => "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const specsOf = (r: Row) => (Array.isArray(r.specs) ? (r.specs as unknown[]).map(String) : []);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const money = (n: number) => "$ " + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Spec printed verbatim as one continuous line, exactly as stored in the catalog.
const specRow = (s: string) => {
  const i = s.indexOf(":");
  const body = i > 0 && i < 60 ? `<b>${esc(s.slice(0, i + 1))}</b>${esc(s.slice(i + 1))}` : esc(s);
  return `<div class="sl">${body}</div>`;
};

type Preset = { type?: "res" | "com"; group: string; title: string; items: [string, number][]; lines?: Line[]; panels?: number; pw?: number };
// All ready-made systems come verbatim from the bot (names, specs, quantities, prices) — see bot-presets.ts.
export const PRESETS: Preset[] = BOT_PRESETS.map((p) => ({ ...p }));

// Links each bot line to its catalog item so ready-made systems always use live catalog prices.
export const catalogKeyFor = (l: { name: string; price: number; specs: string[] }): string | null => {
  const t = l.name + " " + l.specs.slice(0, 2).join(" ");
  const has = (s: string) => t.includes(s);
  if (has("595")) return "PV_SUNTECH_595";
  if (has("720")) return "PV_SUNTECH_720";
  if (has("ليو باور 1.6")) return "INV_LIPOWER_1_6K";
  if (has("ليو باور 6.2")) return "INV_LIPOWER_6_2K";
  if (has("RV12100")) return "BAT_RV12100";
  if (has("RV12200")) return "BAT_RV12200";
  if (has("NeoPower 4")) return "BAT_HEROEE_4K";
  if (has("UF5000")) return "BAT_UF5000";
  if (has("Fidus")) return "BAT_FIDUS_16K";
  if (has("HeroEE 16")) return "BAT_HITHIUM_16K_LV";
  for (const [m, k] of [["SUN-8K-SG02LP1", "INV_DEYE_8K_1P"], ["SUN-12K-SG01LP1", "INV_DEYE_12K_1P"], ["SUN-16K-SG01LP1", "INV_DEYE_16K_1P"], ["SUN-12K-SG04LP3", "INV_DEYE_12K_3P"], ["SUN-16K-SG05LP3", "INV_DEYE_16K_3P"], ["SUN-20K-SG05LP3", "INV_DEYE_20K_3P"]] as const) if (has(m)) return k;
  if (has("استند 100 أمبير")) return "STAND_100A";
  if (has("استند 200 أمبير")) return "STAND_200A";
  if (has("استند 314 أمبير")) return "STAND_314A";
  if (has("استند منظومة ليثيوم 6")) return "STAND_LITHIUM_6K";
  if (has("MC4")) return "mc4_connector";
  if (has("10 مم") && has("كابل")) return "cable_cu_1500v_10mm";
  if (has("6 مم") && has("كابل")) return "cable_cu_1500v_6mm";
  if (has("صندوق حماية - تيار مستمر") && l.price === 80) return "DCBOX_1000_2";
  if (has("صندوق حماية - تيار مستمر") && l.price === 45) return "DCBOX_1000_4_45";
  if (has("صندوق حماية - تيار مستمر") && l.price === 120) return "DCBOX_1000_4_PRO";
  if ((has("سنجل فاز") && has("لوحة حماية")) && (l.price === 35 || has("2P-63AH"))) return "ac_01";
  if (has("4P-63AH")) return "ac_03";
  if (has("4P-100AH")) return "ac_04";
  return null;
};

// Commercial presets copied from real bot quotes (exact items and quantities). Cable is always 1 m = price per metre.
type Store = { dc: [string, number][]; hv?: number; ctrl?: number; ebc?: number; bdc?: number; other?: [string, number][] };
const com = (inv: string, invQty: number, ac: string, pv: number, mc4: number, s: Store): [string, number][] => [
  ["PV_SUNTECH_720", pv], [inv, invQty],
  ...(s.hv ? [["BAT_HITHIUM_16K_HV", s.hv] as [string, number]] : []),
  ...(s.other ?? []),
  ...s.dc, [ac, 1],
  ...(s.ctrl ? [["ctrl_hithium_hv16", s.ctrl] as [string, number]] : []),
  ...(s.ebc ? [["ctrl_hithium_hv16_ebc", s.ebc] as [string, number]] : []),
  ...(s.bdc ? [["bat_protect_dc1500_250a", s.bdc] as [string, number]] : []),
  ["mc4_connector", mc4], ["cable_cu_1500v_10mm", 1],
];
const S50 = "INV_SOLIS_50K_3P_HV", S80 = "INV_SOLIS_80K_3P_HV", S125 = "INV_SOLIS_125K_3P_HV";
// HV systems = bot BIG_ROWS (kW, inverters, row, panels, DC lines, battery options) — 1:1 so app, ranges screen and bot share keys.
const BIG_ROWS: [number, number, number, number, number, number][] = [
  [50,1,1,75,6,4],[50,1,2,90,6,6],[50,1,3,105,8,8],[50,1,4,120,8,11],[50,2,1,150,10,8],[50,2,2,180,12,12],[50,2,3,210,14,16],[50,2,4,240,16,22],
  [50,3,1,225,16,12],[50,3,2,270,18,18],[50,3,3,315,22,24],[50,3,4,360,24,33],[50,4,1,300,20,16],[50,4,2,360,24,24],[50,4,3,420,28,32],[50,4,4,480,32,44],
  [50,5,1,375,26,20],[50,5,2,450,30,30],[50,5,3,525,36,40],[50,5,4,600,40,55],
  [80,1,1,153,10,12],[80,1,2,187,12,14],[80,1,3,204,12,18],[80,2,1,306,18,24],[80,2,2,374,22,28],[80,2,3,408,24,36],[80,3,1,459,28,36],[80,3,2,561,34,42],[80,3,3,612,36,54],
  [80,4,1,612,36,48],[80,4,2,748,44,56],[80,4,3,816,48,72],[80,5,1,765,46,60],[80,5,2,935,56,70],[80,5,3,1020,60,90],
  [125,1,1,221,14,12],[125,1,2,255,16,14],[125,1,3,289,18,16],[125,1,4,323,20,18],[125,2,1,442,26,24],[125,2,2,510,30,28],[125,2,3,578,34,32],[125,2,4,646,38,36],
  [125,3,1,663,40,36],[125,3,2,765,46,42],[125,3,3,867,52,48],[125,3,4,969,58,54],[125,4,1,884,52,48],[125,4,2,1020,60,56],[125,4,3,1156,68,64],[125,4,4,1292,76,72],
  [125,5,1,1105,66,60],[125,5,2,1275,76,70],[125,5,3,1445,86,80],[125,5,4,1615,96,90],
];
const BIG_INV: Record<number, [string, number, number]> = { 50: [S50, 15, 5], 80: [S80, 17, 10], 125: [S125, 17, 15] };
export const bigGroup = (kw: number, n: number) => `منظومات تجارية ${kw} كيلو · ${n} إنفرتر`;
const COMMERCIAL: Preset[] = [
  ...BIG_ROWS.map(([kw, n, , pv, dc, hv]): Preset => {
    const [inv, str, ac0] = BIG_INV[kw]!, c = Math.ceil(hv / 12);
    return { type: "com", group: bigGroup(kw, n), title: `${n > 1 ? n + "× " : ""}${kw} كيلو · ${pv} لوح · ${hv} بطارية هيثيوم (${hv * 16} كيلو)`,
      items: com(inv, n, `ac_${String(ac0 + n - 1).padStart(2, "0")}`, pv, Math.ceil(pv / str), { dc: [["DCBOX_1500_10", Math.ceil(dc / 10)]], hv, ctrl: c, ebc: hv > 4 ? c : 0, bdc: c }) };
  }),
  { type: "com", group: bigGroup(50, 2), title: "2× 50 كيلو · 180 لوح · كبينة بايلونتك 313 كيلو", items: com(S50, 2, "ac_06", 180, 12, { dc: [["DCBOX_1500_6", 2]], other: [["CAB_PYLON_313", 1]] }) },
  { type: "com", group: bigGroup(50, 2), title: "2× 50 كيلو · 180 لوح · 13 بطارية بايلونتك M5", items: com(S50, 2, "ac_06", 180, 12, { dc: [["DCBOX_1500_6", 2]], other: [["BAT_PYLON_M5_15_68K", 13], ["KIT_M5", 1], ["RACK_M5_16", 1], ["CTRL_M5", 1]] }) },
];
PRESETS.push(...COMMERCIAL);
// Bot formulas (State Machine), fed with daily kWh directly (no ÷30):
// production = panels × panel W × 5 / 1000.
// Ranges mode: an edited commercial range (F.comRanges, same key as the bot's ACTES_COM_RANGES) replaces it.
export const panelsOf = (p: Preset) => p.panels ?? Number((p.title.match(/(\d+) لوح/) ?? [])[1] ?? 0);
// Original items of a ready-made system as [catalog key, qty]; bot lines are linked to catalog keys.
export const defaultPresetItems = (p: Preset): [string, number][] =>
  p.lines ? p.lines.map((l) => [catalogKeyFor(l) ?? l.key, l.qty] as [string, number]) : p.items;
export const comKeyOf = (p: Preset) => comKey(Number((p.group.match(/(\d+(?:\.\d+)?) كيلو/) ?? [])[1] ?? 0), /3 فاز|منظومات تجارية/.test(p.group), panelsOf(p));
export const dailyProduction = (p: Preset) => {
  if (p.type === "com" && F.mode === "ranges") { const r = F.comRanges[comKeyOf(p)]; if (r && r > 0) return r; }
  return p.panels ? p.panels * (p.pw ?? 720) * F.sun / 1000 :
    p.items.reduce((s, [k, q]) => s + (k === "PV_SUNTECH_595" ? q * 595 : k === "PV_SUNTECH_720" ? q * 720 : 0), 0) * F.sun / 1000;
};
// ===== Exact copy of the WhatsApp bot selection rules (State Machine) =====
// Residential: bot RES_TABLE "range" values (Excel), in the same order as the residential presets.
// Preset #6 (6.2 kW, 4 panels) is bot r6 AND r7 (identical systems), so it carries both ranges.

const RES_LIST = PRESETS.filter((p) => p.type !== "com");
export const RES_MAX_DAILY = 106.9;
const resMax = () => Math.max(...F.resRanges.flat());
export const DEFAULT_KWH_PRICE = 290;
const E = 0.0001;
export const RES_MIN_COVER = 0.9;
// resNearest: closest range; 8/12 kW never below the need; equal distances are all returned (bot tie buttons).
export const resOptions = (need: number): Preset[] => {
  let best: number | null = null;
  let out: Preset[] = [];
  const big = (p: Preset) => /^إنفرتر (8|12) /.test(p.group);
  const smallMax = Math.max(0, ...RES_LIST.flatMap((p, i) => (big(p) ? [] : F.resRanges[i] ?? [])));
  RES_LIST.forEach((p, i) => {
    for (const range of F.resRanges[i] ?? []) {
      // 8/12 kW: allowed down to 90% coverage (e.g. 9 panels on one string); smaller inverters never once the need exceeds their largest range.
      if (big(p) && range < need * RES_MIN_COVER - E) continue;
      if (!big(p) && need > smallMax + E) continue;
      const d = Math.abs(range - need);
      if (best === null || d < best - E) { best = d; out = [p]; }
      else if (Math.abs(d - best) <= E && !out.includes(p)) out.push(p);
    }
  });
  return out;
};
// Commercial: comInvOptions (inverter sizes whose max output covers the need; small 8–20 kW first, else big)
// then comLookup per size/phase: smallest system whose daily output >= need.
const COM_LIST = PRESETS.filter((p) => p.type === "com");
const kwOf = (p: Preset) => Number((p.group.match(/(\d+(?:\.\d+)?) كيلو/) ?? [])[1] ?? 0);
const COM_SMALL = [8, 12, 16, 20];
export const comOptions = (need: number): Preset[] => {
  const maxDaily = (kw: number) => Math.max(0, ...COM_LIST.filter((p) => kwOf(p) === kw).map(dailyProduction));
  const kws = [...new Set(COM_LIST.map(kwOf))];
  const small = kws.filter((k) => COM_SMALL.includes(k));
  const big = kws.filter((k) => !COM_SMALL.includes(k));
  const smallMax = Math.max(0, ...small.map(maxDaily));
  let use = need <= smallMax && small.length ? small : big;
  if (!use.length) use = small;
  use = use.filter((k) => maxDaily(k) >= need - E).sort((a, b) => a - b);
  const out: Preset[] = [];
  for (const kw of use) {
    const groups = [...new Set(COM_LIST.filter((p) => kwOf(p) === kw).map((p) => p.group))];
    for (const g of groups) {
      const pick = COM_LIST.filter((p) => p.group === g).sort((a, b) => dailyProduction(a) - dailyProduction(b)).find((p) => dailyProduction(p) >= need - E);
      if (pick) out.push(pick);
    }
  }
  return out;
};
// Bot entry paths. Residential bill → need = bill ÷ price ÷ 26; above the largest home range → commercial.
export const optionsForResBill = (bill: number, price = DEFAULT_KWH_PRICE): Preset[] => {
  const need = bill / price / F.days;
  return need > resMax() + E ? comOptions(need) : resOptions(need);
};
export type ComMethod = "bill" | "kwh" | "diesel";
// Commercial (com_1 bill / com_2 kWh per month / com_3 diesel litres ÷ 0.27) → kWh/month ÷ 26.
export const optionsForCom = (m: ComMethod, v: number, price = DEFAULT_KWH_PRICE, unit: KwhUnit = "month", hours = 0): Preset[] => {
  const need = dailyNeed("com", m, v, price, unit, hours);
  // Live bot: a commercial need that fits the home range is treated exactly as residential.
  return need <= resMax() + E ? resOptions(need) : comOptions(need);
};

// Three choices (app + bot): one size smaller / the right system / one size larger.
// Size order: home systems as listed, then business systems by daily production.
const SIZE_ORDER: Preset[] = [...RES_LIST, ...[...COM_LIST].sort((a, b) => dailyProduction(a) - dailyProduction(b))];
export type Tiers = { low?: Preset | undefined; rec: Preset; high?: Preset | undefined };
// Less/more stay on the SAME inverter (size + phase) as the recommended system; a missing side is simply
// omitted. Home 1.6 kW and 6.2 kW systems skip the choice entirely (recommended only).
export const NO_TIER_RES = /^إنفرتر (1\.6|6\.2) /;
export const tiersFrom = (opts: Preset[]): Tiers | null => {
  if (!opts.length) return null;
  const rec = opts[0]!;
  if (rec.type !== "com" && NO_TIER_RES.test(rec.group)) return { rec };
  const skip = new Set(opts.map(dailyProduction));
  const r = dailyProduction(rec);
  const fam = PRESETS.filter((p) => p.group === rec.group && (p.type ?? "res") === (rec.type ?? "res") && !skip.has(dailyProduction(p))).sort((a, b) => dailyProduction(a) - dailyProduction(b));
  return { low: [...fam].reverse().find((p) => dailyProduction(p) < r), rec, high: fam.find((p) => dailyProduction(p) > r) };
};
void SIZE_ORDER;
// Day/night usage (same as bot ACTES_DAY_NIGHT): night 70% → same inverter, next system with more battery;
// day 70% → next with less battery; 50/50 → unchanged. Then less/more are rebuilt around the new pick.
export type DayNight = 30 | 50 | 70;
export const batteryOf = (p: Preset) => Number((p.title.match(/\((\d+(?:\.\d+)?) كيلو\)/) ?? p.title.match(/(?:بطارية|بايلونتك) ([\d.]+)/) ?? [])[1] ?? 0);
// Usable share of battery capacity used to check if it covers the night consumption.
export const BATTERY_USABLE = 0.85; // default; live value is F.dod
// need = daily kWh. Night 70%: keep the system if its battery covers need×70%, else the next system with
// more battery that covers it (largest if none). Day 70%: smaller battery only if it still covers need×30%.
export const shiftDayNight = (rec: Preset, night: DayNight, need?: number, nightPctOverride?: number): Preset => {
  const pct = nightPctOverride ?? F.night[night];
  if (nightPctOverride == null ? night === 50 : Math.abs(pct - 50) < 0.5) return rec;
  const fam = PRESETS.filter((p) => p.group === rec.group && (p.type ?? "res") === (rec.type ?? "res"));
  const more = nightPctOverride == null ? night === 70 : pct > 50, b = batteryOf(rec);
  let cands: Preset[];
  if (rec.type !== "com") {
    const i = fam.indexOf(rec);
    cands = (more ? fam.slice(i + 1) : fam.slice(0, i).reverse()).filter((p) => p.title !== rec.title);
  } else {
    const d = dailyProduction(rec);
    cands = [...fam].sort((x, y) => dailyProduction(x) - dailyProduction(y)).filter((p) => dailyProduction(p) >= d - E && (more ? batteryOf(p) > b : batteryOf(p) < b));
  }
  if (need == null || !(need > 0)) return cands[0] ?? rec;
  const nightNeed = need * pct / 100;
  const covers = (p: Preset) => batteryOf(p) * F.dod >= nightNeed - E;
  if (more) {
    if (covers(rec)) return rec;
    const up = [...cands].sort((x, y) => batteryOf(x) - batteryOf(y));
    return up.find(covers) ?? up[up.length - 1] ?? rec;
  }
  const down = cands.filter(covers).sort((x, y) => batteryOf(x) - batteryOf(y));
  return down[0] ?? rec;
};
export const tiersDayNight = (t: Tiers | null, night: DayNight, need?: number, nightPctOverride?: number): Tiers | null => {
  if (!t) return t;
  if (nightPctOverride == null && night === 50) return t;
  const r = shiftDayNight(t.rec, night, need, nightPctOverride);
  return r === t.rec ? t : tiersFrom([r]);
};
// Daily kWh need from the entered amount (same conversions as the bot).
export const dailyNeed = (path: "res" | "com", m: ComMethod, v: number, price = DEFAULT_KWH_PRICE, unit: KwhUnit = "month", hours = 0) =>
  path === "res" || m === "bill" ? v / price / F.days : m === "kwh" ? dailyFromInput(unit, v, hours, F.days) : v / 0.27 / F.days;
export const tieredOptions = (path: "res" | "com", m: ComMethod, v: number, price = DEFAULT_KWH_PRICE) =>
  tiersFrom(path === "res" ? optionsForResBill(v, price) : optionsForCom(m, v, price));
// Bot-style inverter choice for business systems: sizes that cover the need, then single/three phase.
export const isThreePhase = (p: Preset) => /3 فاز/.test(p.group);
export type InvChoice = { kw: number; single?: Preset; three?: Preset };
// Item keys of a ready-made system (used only as the accessory template for equation sizing).
export const templateOf = (p: Preset): [string, number][] => (p.lines ? p.lines.map((l) => [catalogKeyFor(l) ?? l.key, l.qty] as [string, number]) : p.items);
// 8–125 kW systems are sized fully by the equations (see sizing.ts); smaller home systems stay ready-made.
// Home (residential) systems use only 8 / 12 kW single-phase inverters.
export const RES_INV_KEY = /^INV_[A-Z]+_(8|12)K_1P$/;
export const eqEligible = (p: Preset) => templateOf(p).some(([k]) => /^INV_DEYE_|_HV$/.test(k));
export const inverterChoices = (opts: Preset[]): InvChoice[] => {
  if (!opts.length || !opts.every((p) => p.type === "com")) return [];
  const m = new Map<number, InvChoice>();
  for (const p of opts) { const kw = kwOf(p); const c = m.get(kw) ?? { kw }; if (isThreePhase(p)) c.three ??= p; else c.single ??= p; m.set(kw, c); }
  return [...m.values()].sort((a, b) => a.kw - b.kw);
};

// Quote lines follow the equations order: panels, inverters, storage, DC, AC, cable, MC4, then the rest.
const LINE_ORDER = ["panels", "inverters", "batteries", "racks", "battery_controls", "dc_boxes", "ac_panel", "combiner_panels", "grid_panels", "cables", "stands", "panel_mounts", "install_accessories"];
const lineRank = (l: { key: string; name: string }, cat?: string) => {
  if (cat === "cables" && /MC4|كنش/i.test(`${l.key} ${l.name}`)) return 8.5;
  const i = cat ? LINE_ORDER.indexOf(cat) : -1;
  return i < 0 ? 99 : i;
};
export const orderLines = <T extends { key: string; name: string }>(ls: T[], catOf: (l: T) => string | undefined): T[] =>
  ls.map((l, i) => ({ l, i, r: lineRank(l, catOf(l)) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.l);

function quoteBody(no: string, cust: { name: string; phone: string; city: string }, lines: Line[], notes: string) {
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const o = location.origin;
  const d = new Date();
  const p2 = (n: number) => String(n).padStart(2, "0");
  const date = `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`;
  const h = d.getHours() % 12 || 12;
  const stamp = `${date} ${p2(h)}:${p2(d.getMinutes())} ${d.getHours() >= 12 ? "PM" : "AM"}`;
  const ltr = (s: string) => `<span class="ltr">${esc(s)}</span>`;
  const rows = lines.map((l, i) => `<tr class="it"><td class="c">${i + 1}</td><td class="nm"><div class="t">${esc(l.name)}</div>${l.specs.length ? `<div class="sp">${l.specs.map(specRow).join("")}</div>` : ""}</td>${/تركيب/.test(l.name) ? `<td class="c"></td><td class="c"></td><td class="m"></td>` : `<td class="c">${esc(l.unit ?? "حبة")}</td><td class="c">${l.qty}</td><td class="m">${ltr(money(l.price))}</td>`}<td class="m">${ltr(money(l.price * l.qty))}</td></tr>`).join("");
  const noteList = [
    "الأسعار غير شاملة أعمال التركيب ما لم يُذكر خلاف ذلك.",
    ...(lines.some((l) => /كابل/.test(l.name)) ? ["كمية الكابل (1 متر) لتحديد سعر المتر، ويُحدد الطول الفعلي حسب مسافة الموقع."] : []),
    ...(notes ? [notes] : []),
  ];
  const css = `.qt{font-family:Cairo,sans-serif;color:#1a1a1a;direction:rtl;width:190mm;margin:0 auto;font-size:11px;background:#fff;letter-spacing:0;word-spacing:0}
  .qt *{box-sizing:border-box;letter-spacing:0}
  .qt .ltr{direction:ltr;unicode-bidi:isolate;display:inline-block}
  .qt bdi{unicode-bidi:isolate}
  .qt .hdr{width:100%;display:block}
  .qt .info{width:100%;border-collapse:collapse;margin:8px 0 8px;font-size:11.5px}
  .qt .info td{border:0;padding:2px 4px;vertical-align:middle}
  .qt .info .l{color:#666;width:90px;white-space:nowrap}
  .qt .info .val{font-weight:700}
  .qt .info .gap{width:24px}
  .qt .items{width:100%;border-collapse:collapse;table-layout:fixed}
  .qt .items th{background:#ed1c24;color:#000;font-weight:700;font-size:10px;border:1px solid #c4161d;padding:4px 3px;text-align:center}
  .qt .items td{border:1px solid #bdbdbd;vertical-align:top;padding:4px 4px;font-size:9.5px}
  .qt .items tr.it:nth-child(even) td{background:#fafafa}
  .qt td.c{text-align:center;font-weight:700}
  .qt td.m{text-align:center;font-weight:700;white-space:nowrap}
  .qt .t{font-weight:800;font-size:10.5px;line-height:1.4;margin-bottom:3px;text-align:right}
  .qt .sp{font-size:8.5px;line-height:1.45;text-align:right}
  .qt .sp .sl{padding:1px 0;border-top:1px dotted #e0e0e0;unicode-bidi:plaintext}
  .qt .sp .sl:first-child{border-top:0}
  .qt .sp b{font-weight:700;color:#222}
  .qt tr{page-break-inside:avoid}
  .qt .tot td{font-weight:800;font-size:11px;padding:5px 4px;border:1px solid #bdbdbd}
  .qt .tot .lbl{background:#f1f1f1;text-align:left}
  .qt .tot td.m{color:#ed1c24;background:#fff}
  .qt .notes{font-size:10px;margin-top:10px;line-height:1.8}
  .qt .notes b{color:#ed1c24}
  .qt .ft{width:100%;border-collapse:collapse;margin-top:18px;border-top:1.5px solid #ed1c24;font-size:9px;color:#444}
  .qt .ft td{padding:6px 4px 0;vertical-align:middle}
  .qt .ft img{height:46px;display:block}`;
  const info = (l: string, v: string) => `<td class="l">${l}</td><td class="val">${v}</td>`;
  const html = `<div class="qt"><img class="hdr" src="${o}/quote-header.jpg">
  <table class="info"><tbody>
  <tr>${info("الأخوة:", esc(cust.name || "..........."))}<td class="gap"></td>${info("رقم العرض:", ltr(no))}</tr>
  <tr>${info("الموقع:", esc(cust.city || "—"))}<td class="gap"></td>${info("التاريخ:", ltr(date))}</tr>
  <tr>${info("الموبايل:", cust.phone ? ltr("+" + cust.phone.replace(/^\+/, "")) : "—")}<td class="gap"></td>${info("العملة:", "الدولار الأمريكي")}</tr>
  </tbody></table>
  <table class="items"><colgroup><col style="width:22px"><col><col style="width:40px"><col style="width:38px"><col style="width:70px"><col style="width:76px"></colgroup>
  <thead><tr><th>م</th><th>الصنف والمواصفات</th><th>الوحدة</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead>
  <tbody>${rows}<tr class="tot"><td colspan="5" class="lbl">الإجمالي الكلي</td><td class="m">${ltr(money(total))}</td></tr></tbody></table>
  <table class="ft"><tr><td style="width:56px"><img src="${o}/quote-qr.jpg"></td><td style="text-align:center"><span class="ltr">www.actesgroup.com · info@actesgroup.com</span></td><td style="text-align:left;white-space:nowrap">طبع بواسطة: <span class="ltr">ACTES</span> · <span class="ltr">${stamp}</span></td></tr></table></div>`;
  return { css, html };
}

function quoteHtml(no: string, cust: { name: string; phone: string; city: string }, lines: Line[], notes: string) {
  const { css, html } = quoteBody(no, cust, lines, notes);
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${esc(no)}</title><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;800&display=swap" rel="stylesheet"><style>@page{size:A4;margin:8mm 10mm}body{margin:0}${css}</style></head><body>${html}<script>document.fonts.ready.then(()=>setTimeout(()=>print(),300))</script></body></html>`;
}

const toDataUrl = async (url: string) => {
  const b = await (await fetch(url)).blob();
  return await new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r(f.result as string); f.readAsDataURL(b); });
};
let assetCache: Promise<{ fontCss: string; imgs: Record<string, string> }> | null = null;
// Fonts & images inlined as data URLs so preview and PDF render with identical fonts.
function quoteAssets() {
  if (!assetCache) assetCache = (async () => {
    const o = location.origin;
    const [ar, la, hdr, qr] = (await Promise.all([`${o}/fonts/cairo-ar.woff2`, `${o}/fonts/cairo-la.woff2`, `${o}/quote-header.jpg`, `${o}/quote-qr.jpg`].map(toDataUrl))) as [string, string, string, string];
    const ff = (src: string, range: string) => `@font-face{font-family:Cairo;font-weight:200 1000;font-style:normal;src:url(${src}) format('woff2');unicode-range:${range}}`;
    return {
      fontCss: ff(ar, "U+0600-06FF,U+0750-077F,U+08A0-08FF,U+200C-200E,U+FB50-FDFF,U+FE70-FEFC") + ff(la, "U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122,U+2212"),
      imgs: { [`${o}/quote-header.jpg`]: hdr, [`${o}/quote-qr.jpg`]: qr } as Record<string, string>,
    };
  })().catch((e) => { assetCache = null; throw e; });
  return assetCache!;
}

async function quoteDoc(no: string, cust: { name: string; phone: string; city: string }, lines: Line[], notes: string) {
  const { css, html } = quoteBody(no, cust, lines, notes);
  const { fontCss, imgs } = await quoteAssets();
  let h = html;
  for (const [u, d] of Object.entries(imgs)) h = h.split(u).join(d);
  return { css: fontCss + css, html: h };
}

async function quotePdfBase64(no: string, cust: { name: string; phone: string; city: string }, lines: Line[], notes: string) {
  const { css, html } = await quoteDoc(no, cust, lines, notes);
  // Real vector PDF (selectable, sharp text) laid out by the browser — see dom-pdf.ts.
  const { vectorFlowPdf } = await import("@/lib/dom-pdf");
  const bytes = await vectorFlowPdf(
    `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><style>body{margin:0;background:#fff}${css}</style></head><body>${html}</body></html>`,
    { width: 760, root: ".qt", breakAt: ".qt tr", mx: 5, my: 6 },
  );
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// User-mode choice buttons show the item's key specs straight from its catalog specs.
const SPEC_PICK: [RegExp, string][] = [
  [/^سعة البطارية\s*:/, "السعة"], [/عمق التفريغ/, "عمق التفريغ"], [/عدد الدورات/, "الدورات"],
  [/^(القدرة|القدرة الاسمية|قدرة الإنفرتر)\s*:/, "القدرة"], [/^(الكفاءة|كفاءة)/, "الكفاءة"], [/^عدد MPPT/i, "MPPT"], [/^(فولتية البطاري|مدى جهد البطارية|جهد البطارية)/, "جهد البطارية"], [/ضمان/, "الضمان"],
];
function keySpecs(r: { specs?: unknown } | undefined): string[] {
  const sp = Array.isArray(r?.specs) ? (r!.specs as unknown[]).map(String) : [];
  const out: string[] = [];
  for (const [re, label] of SPEC_PICK) {
    const line = sp.find((x) => re.test(x)); if (!line) continue;
    const v = line.includes(":") ? line.slice(line.indexOf(":") + 1).trim() : line;
    if (v) out.push(`${label}: ${v.replace(/\s*\(.*?\)\s*/g, " ").trim()}`);
    if (out.length >= 4) break;
  }
  return out;
}
const STORAGE_KEY_RE: Record<string, RegExp> = { h112s: /HITHIUM_16K_HV/, m1: /PYLON_M1_/, m5: /PYLON_M5/, m1d: /PYLON_M1D/, reef: /REEFMAGIC/, cab261: /261/, cab313: /313/, cab112: /112C/i };
const Specs = ({ r }: { r: { specs?: unknown } | undefined }) => { const l = keySpecs(r); return l.length ? <div className="mt-0.5 text-[11px] font-normal leading-snug text-muted-foreground">{l.join(" · ")}</div> : null; };

// User mode: the customer's Yemeni mobile is asked before the quote/study buttons; the files' links are then sent by SMS.
function PhoneGate({ onDone, onSkip }: { onDone: (p: string) => void; onSkip?: (() => void) | undefined }) {
  const [v, setV] = useState(""); const [bad, setBad] = useState(false);
  const go = () => { const p = normalizeYemeniPhone(v); if (!p) { setBad(true); return; } onDone(p); };
  return <form onSubmit={(e) => { e.preventDefault(); go(); }} className="flex flex-col gap-3 py-8">
    <div className="text-center text-sm font-bold">أدخل رقم جوالك ليصلك ملف المنظومة برسالة نصية</div>
    <input dir="ltr" inputMode="tel" autoFocus value={v} onChange={(e) => { setV(e.target.value); setBad(false); }} placeholder="77xxxxxxx" aria-label="رقم الجوال" className="h-12 rounded-xl border bg-background px-3 text-center text-lg font-bold tracking-wider" />
    {bad && <p className="text-center text-xs font-semibold text-destructive">أدخل رقماً يمنياً صحيحاً من 9 أرقام يبدأ بـ 77 أو 78 أو 73 أو 71 أو 70</p>}
    <button type="submit" className="rounded-xl bg-primary px-3 py-3 text-sm font-bold text-primary-foreground">متابعة</button>
    {onSkip && <button type="button" onClick={onSkip} className="rounded-xl border px-3 py-3 text-sm font-bold">تخطي</button>}
  </form>;
}

// Customer link: the customer's name is asked before the quote opens; it is printed on the quote.
function CustomerNameGate({ initial, onDone, onCancel }: { initial: string; onDone: (name: string) => Promise<void>; onCancel: () => void }) {
  const [v, setV] = useState(initial); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    const n = v.trim(); if (n.length < 2) { setErr("اكتب اسمك"); return; }
    setBusy(true); setErr(null);
    try { await onDone(n); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4" onClick={() => !busy && onCancel()}>
    <form role="dialog" aria-label="اسم العميل" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); void go(); }} className="flex w-full max-w-sm flex-col gap-3 rounded-xl bg-card p-5 shadow-xl">
      <b className="text-center text-base">عرض السعر</b>
      <div className="text-center text-sm font-bold">اكتب اسمك ليظهر في عرض السعر</div>
      <input autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder="الاسم" aria-label="الاسم" className="h-12 rounded-xl border bg-background px-3 text-center text-base font-bold" />
      {err && <p className="text-center text-xs font-semibold text-destructive">{err}</p>}
      <button type="submit" disabled={busy} className="rounded-xl bg-primary px-3 py-3 text-sm font-bold text-primary-foreground disabled:opacity-50">{busy ? "جارٍ التجهيز..." : "عرض السعر"}</button>
    </form>
  </div>;
}

export function QuoteBuilder({ pw, initialCustomerId, userMode = false, customerMode = false, presetPhone = null }: { pw: string; initialCustomerId?: string | null; userMode?: boolean; customerMode?: boolean; presetPhone?: string | null }) {
  const listC = useServerFn(listCatalog), listCu = useServerFn(listCustomers), save = useServerFn(saveQuote), sendA = useServerFn(sendAttachment), listQ = useServerFn(listQuotes), ensureC = useServerFn(ensureCustomerByPhone), upPdf = useServerFn(uploadQuotePdf);
  const [sharePhone, setSharePhone] = useState("");
  const [smsPhone, setSmsPhone] = useState<string | null>(presetPhone);
  const { data: rows = [] } = useQuery(offlineQuery({ queryKey: userMode ? ["user-quote", "catalog"] : ["catalog"], queryFn: () => listC({ data: { pw } }) }));
  const { data: customers = [], refetch: refetchCu } = useQuery(offlineQuery({ queryKey: userMode ? ["user-quote", "customers"] : ["quote-customers"], queryFn: () => userMode ? Promise.resolve([]) : listCu({ data: { pw } }) }));
  const { data: quotes = [], refetch: refetchQ } = useQuery(offlineQuery({ queryKey: userMode ? ["user-quote", "quotes"] : ["quotes"], queryFn: () => listQ({ data: { pw } }) }));

  const [active, setActive] = useState("inverters");
  const [q, setQ] = useState("");
  const [lines, setLines] = useState<Record<string, Line>>({});
  const [custId, setCustId] = useState<string | null>(initialCustomerId ?? null);
  const [cust, setCust] = useState({ name: "", phone: "", city: "" });
  const [notes, setNotes] = useState("");
  const [custom, setCustom] = useState({ name: "", price: "", unit: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showHist, setShowHist] = useState(false);
  const [presetTab, setPresetTab] = useState<"res" | "com">("res");
  const [daily, setDaily] = useState("");
  const [path, setPath] = useState<"res" | "com" | null>(null);
  const [soon, setSoon] = useState<"ind" | "agr" | null>(null);
  const [med, setMed] = useState<"flow" | "sized" | null>(null); // medical path: own steps, then the commercial kWh/day flow
  const [medLoad, setMedLoad] = useState("");
  const [comM, setComM] = useState<ComMethod | null>(null);
  const [manualSys, setManualSys] = useState(false);
  const [kwhUnit, setKwhUnit] = useState<KwhUnit>("month");
  const [tiers, setTiers] = useState<Tiers | null>(null);
  const [dn, setDn] = useState<DayNight>(50);
  const [dnMode, setDnMode] = useState<"preset" | "hours">("preset");
  const [periods, setPeriods] = useState<HourPeriod[]>([{ from: 8, to: 22 }]);
  // User mode follows the bot: value → day/night → result; the day/night button runs the quote.
  const [dnPicked, setDnPicked] = useState(false);
  // Commercial customer path: existing source (previous solar or generator/grid) asked right after the consumption value.
  const [srcInfo, setSrcInfo] = useState<ExistingSource | null>(null);
  const [srcDone, setSrcDone] = useState(false);
  const [srcAfter, setSrcAfter] = useState<(() => void) | null>(null);
  const srcNote = userMode && path === "com" && srcDone ? describeSource(srcInfo) : "";
  const qNotes = [notes, srcNote].filter(Boolean).join("\n");
  const [dnChosen, setDnChosen] = useState<number | "hours" | null>(null);
  const [go, setGo] = useState(0);
  const [presetTitle, setPresetTitle] = useState("");
  const [batDone, setBatDone] = useState(false);
  const [extrasDone, setExtrasDone] = useState(false); // user mode: grounding / lightning / mounts step answered
  const [extraSel, setExtraSel] = useState<ExtraSel>({ gnd: false, lp: false, mount: null, grid: false }); // user mode: quote shows only after the battery / storage step
  const formRef = useRef<HTMLFormElement>(null);
  const [valOk, setValOk] = useState(false); // user mode: value entered → next step (day/night)
  const [dnLate, setDnLate] = useState(false); // user mode: equation-sized system → day/night comes after the inverter
  const [pendPick, setPendPick] = useState<InvPick | null>(null); // inverter waiting for the day/night answer
  const [invMode, setInvMode] = useState<"load" | "pick" | null>(null); // user mode: bot sz_mode_ask (max load or pick inverter)
  useEffect(() => { if (go) formRef.current?.requestSubmit(); }, [go]);
  const [invs, setInvs] = useState<InvChoice[] | null>(null);
  const [invKw, setInvKw] = useState<InvChoice | null>(null);
  const [eq, setEq] = useState<{ need: number; three: boolean; template: [string, number][]; type: "res" | "com" } | null>(null);
  const [lastEq, setLastEq] = useState<typeof eq>(null); // user mode: lets "رجوع" return from battery/quote to the inverter step
  const [loadKw, setLoadKw] = useState("");
  const [brandPick, setBrandPick] = useState<InvPick[] | null>(null);
  const [brandSel, setBrandSel] = useState<string | null>(null);
  // Commercial: the customer picks Low/High Voltage before the inverter list. Bot port: sz_volt_ask.
  const [volt, setVolt] = useState<"lv" | "hv" | null>(null);
  const hvPrefOf = (t: "res" | "com") => (t === "com" && volt ? volt === "hv" : undefined);
  const [loadOpts, setLoadOpts] = useState<InvPick[] | null>(null);
  const [hvBase, setHvBase] = useState<Line[] | null>(null); // HV system before the storage choice
  const [storage, setStorage] = useState<StorageChoice>("h112s");
  const [stGroup, setStGroup] = useState<StorageGroup>("bat");
  const [nightNeed, setNightNeed] = useState<number | null>(null); // customer night kWh — cabinets/Pylontech compare to this
  const getKwh = useServerFn(getKwhPrice);
  const saveKwh = useServerFn(setKwhPrice);
  const { data: kwhData, refetch: refetchKwh } = useQuery(offlineQuery({ queryKey: userMode ? ["user-quote", "kwh_price"] : ["kwh_price"], queryFn: () => getKwh({ data: { pw } }) }));
  const getF = useServerFn(getFormulas);
  const { data: fData } = useQuery(offlineQuery({ queryKey: userMode ? ["user-quote", "formulas"] : ["formulas"], queryFn: () => getF({ data: { pw } }) }));
  if (fData?.formulas) applyFormulas(fData.formulas);
  const kwhPrice = kwhData?.kwh_price ?? DEFAULT_KWH_PRICE;
  const opHours = operatingHoursCount(periods);
  const periodLoads = periods.every((p) => (p.kw ?? 0) > 0);
  const hoursNightPct = periodLoads ? nightPctFromLoads(periods) : nightPctFromHours(periods);
  const hrLoads = userMode && path === "com" && comM === "kwh" && kwhUnit === "hour";
  const useHours = path === "com" && (dnMode === "hours" || (comM === "kwh" && kwhUnit === "hour"));
  const effectiveNightPct = useHours ? hoursNightPct : F.night[dn];
  const currentDaily = Number(daily) > 0 ? dailyNeed(path ?? "res", comM ?? "bill", Number(daily), kwhPrice, kwhUnit, opHours) : 0;
  const [kwhEdit, setKwhEdit] = useState<string | null>(null);
  const saveKwhPrice = async () => {
    const v = Number(kwhEdit);
    if (!(v > 0)) return setMsg("سعر غير صحيح");
    try { await saveKwh({ data: { pw, price: v } }); await refetchKwh(); setKwhEdit(null); setMsg(`تم حفظ سعر الكيلووات: ${v} ريال (البوت والتطبيق)`); }
    catch (e) { setMsg((e as Error).message); }
  };
  const [share, setShare] = useState(false);
  const [shareQ, setShareQ] = useState("");

  const items = useMemo(() => rows.filter((r) => r.kind === "item" && r.active), [rows]);
  const byCat = useMemo(() => {
    const m: Record<string, Row[]> = {};
    for (const r of items) (m[r.category] ??= []).push(r);
    return m;
  }, [items]);
  const list = (active === "custom" ? [] : byCat[active] ?? []).filter((r) => !q || (r.name + r.key).toLowerCase().includes(q.toLowerCase()));
  const catOfLine = (l: Line) => { const k = items.some((r) => r.key === l.key) ? l.key : catalogKeyFor(l); return items.find((r) => r.key === k)?.category; };
  const chosen = orderLines(Object.values(lines), catOfLine);
  const total = chosen.reduce((s, l) => s + l.price * l.qty, 0);
  const countIn = (k: string) => chosen.filter((l) => (k === "custom" ? l.key.startsWith("CUSTOM_") : byCat[k]?.some((r) => r.key === l.key))).length;

  const toggle = (r: Row) => setLines((p) => {
    const n = { ...p };
    if (n[r.key]) delete n[r.key];
    else n[r.key] = { key: r.key, name: r.name, unit: r.unit, price: Number(r.price ?? 0), qty: 1, specs: specsOf(r) };
    return n;
  });
  const setQty = (k: string, qty: number) => setLines((p) => (p[k] ? { ...p, [k]: { ...p[k], qty: Math.max(1, qty || 1), auto: false } } : p));
  // Auto-add rules from the catalog: matching items join the quote; a deleted auto item stays out of this quote.
  const [quoteType, setQuoteType] = useState<"res" | "com" | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const withAuto = (ls: Line[], t = quoteType, skip = dismissed) => applyAutoRules(ls, rows as CatItem[], catalogKeyFor, t, skip);
  useEffect(() => {
    if (!rows.length) return;
    const cur = Object.values(lines), next = withAuto(cur);
    const sig = (ls: Line[]) => ls.filter((l) => l.auto).map((l) => l.key + ":" + l.qty).sort().join("|");
    if (sig(cur) !== sig(next) || cur.filter((l) => !l.auto).length !== next.filter((l) => !l.auto).length) setLines(Object.fromEntries(next.map((l) => [l.key, l])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, rows, quoteType, dismissed]);
  const [swapKey, setSwapKey] = useState<string | null>(null);
  const [editNote, setEditNote] = useState(false);
  const chosenRef = useRef<HTMLHeadingElement>(null);
  const [showEqD, setShowEqD] = useState(false);
  const [eqNeed, setEqNeed] = useState<number | null>(null);
  const reportDaily = eqNeed ?? (currentDaily > 0 ? currentDaily : null);
  const reportLoads = useHours && reportDaily ? hourlyProfile(periods, reportDaily) : null;
  const setPriceLocal = (k: string, price: number) => setLines((p) => (p[k] ? { ...p, [k]: { ...p[k], price: Math.max(0, price || 0) } } : p));
  const catOfKey = (k: string) => items.find((r) => r.key === k)?.category;
  const swapLine = (oldKey: string, r: Row) => setLines((p) => {
    const old = p[oldKey]; if (!old) return p;
    const n: Record<string, Line> = {};
    for (const [k, v] of Object.entries(p)) {
      if (k === oldKey) n[r.key] = { key: r.key, name: r.name, unit: r.unit, price: Number(r.price ?? 0), qty: old.qty + (r.key !== oldKey ? (p[r.key]?.qty ?? 0) : 0), specs: specsOf(r) };
      else if (k !== r.key) n[k] = v;
    }
    return n;
  });
  const closePreview = () => { if (userMode) { setPreview(null); setShownOnce(true); return; } setPreview(null); setEditNote(true); setTimeout(() => chosenRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); };
  const remove = (k: string) => { if (lines[k]?.auto) setDismissed((s) => new Set(s).add(k)); setLines((p) => { const n = { ...p }; delete n[k]; return n; }); };
  const addCustom = () => {
    const price = Number(custom.price);
    if (!custom.name.trim() || !(price >= 0)) return;
    const key = "CUSTOM_" + Date.now();
    setLines((p) => ({ ...p, [key]: { key, name: custom.name.trim(), unit: custom.unit || null, price, qty: 1, specs: [] } }));
    setCustom({ name: "", price: "", unit: "" });
  };
  const pickCustomer = (id: string) => {
    setCustId(id || null);
    const c = customers.find((x) => x.id === id);
    if (c) setCust({ name: c.name ?? "", phone: c.phone, city: c.city ?? "" });
  };
  if (custId && !cust.phone) { const c = customers.find((x) => x.id === custId); if (c) setCust({ name: c.name ?? "", phone: c.phone, city: c.city ?? "" }); }

  const [no, setNo] = useState<string | null>(null);
  const [generated, setGenerated] = useState(false);
  const [preview, setPreview] = useState<{ url: string; name: string; html: string } | null>(null);
  const [previewPdf, setPreviewPdf] = useState<Blob | null>(null);
  const [previewErr, setPreviewErr] = useState<string | null>(null);
  const teamAutosave = useRef(createQuoteAutosaver<Awaited<ReturnType<typeof saveQuote>>>());
  const ensureTeamQuote = async (src: Line[]) => {
    const data = { pw, customer_id: null, customer_name: cust.name || null, phone: cust.phone || smsPhone || null, city: cust.city || null, notes: qNotes || null, items: src };
    const saved = await teamAutosave.current.ensure(userMode && !customerMode, JSON.stringify(data), () => save({ data }));
    if (saved) { setNo(saved.quote_no); void refetchQ(); }
    return saved;
  };
  // User mode: finishing the steps shows the buttons screen first; the quote opens only from «عرض السعر».
  const generate = async (src: Line[] = chosen, open: boolean = !userMode) => {
    if (!src.length) return setMsg("اختر صنفا واحدا على الأقل");
    if (!open) { setShownOnce(true); setMsg(null); return; }
    src = orderLines(src, catOfLine);
    setBusy(true); setMsg("جارٍ إنشاء ملف PDF...");
    try {
      const saved = await ensureTeamQuote(src);
      const num = saved?.quote_no ?? no ?? "ACTES-Q-" + Date.now().toString().slice(-6);
      const url = "";
      const { css, html } = await quoteDoc(num, cust, src, qNotes);
      const doc = `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=760"><style>body{margin:0;background:#fff;padding:6mm 0}${css}</style></head><body>${html}<style>body{touch-action:pan-x pan-y}.zb{position:fixed;bottom:10px;left:10px;display:flex;gap:6px;z-index:9}.zb button{width:38px;height:38px;border-radius:50%;border:0;background:#1f1f21;color:#fff;font:bold 18px sans-serif;opacity:.85}@media print{.zb{display:none}}</style><div class="zb"><button data-z="in">+</button><button data-z="out">−</button><button data-z="fit">⤢</button></div><script>(function(){var q=document.querySelector(".qt"),s=1,b=1;function fit(){q.style.zoom="";var r=document.documentElement.clientWidth/q.offsetWidth;b=r<1?r:1}function ap(){s=Math.min(5,Math.max(1,s));q.style.zoom=String(b*s)}function f(){fit();ap()}f();addEventListener("resize",f);document.querySelector(".zb").addEventListener("click",function(e){var z=e.target.getAttribute("data-z");if(z==="in")s*=1.25;else if(z==="out")s/=1.25;else if(z==="fit")s=1;ap()});var d0=0,s0=1;function dist(t){return Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)}addEventListener("touchstart",function(e){if(e.touches.length===2){d0=dist(e.touches);s0=s}},{passive:true});addEventListener("touchmove",function(e){if(e.touches.length===2&&d0){e.preventDefault();s=s0*dist(e.touches)/d0;ap()}},{passive:false});addEventListener("touchend",function(e){if(e.touches.length<2)d0=0})})()</script></body></html>`;
            setPreview({ url, name: `عرض سعر ${num} - ${cust.name || "عميل"}.pdf`, html: doc });
      if (userMode) {
        setPreviewPdf(null); setPreviewErr(null);
        quotePdfBase64(num, cust, src, qNotes).then((b64) => setPreviewPdf(new Blob([Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))], { type: "application/pdf" })))
          .catch((e: Error) => setPreviewErr("تعذر تجهيز الملف: " + e.message));
      }
      setGenerated(true); setMsg(null);
    } catch (e) { setMsg("تعذر إنشاء PDF: " + (e as Error).message); } finally { setBusy(false); }
  };
  // Browser print engine → "Save as PDF" keeps real vector text & exact preview layout.
  const printIt = async () => {
    if (!preview) return;
    const f = document.createElement("iframe");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(f);
    const d = f.contentDocument!;
    d.open();
    d.write(preview.html.replace("<head>", `<head><title>${esc(preview.name.replace(/\.pdf$/, ""))}</title>`).replace("</style>", "@page{size:A4;margin:8mm 6mm}@media print{body{padding:0!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style>"));
    d.close();
    await d.fonts.ready;
    await Promise.all([...d.images].map((im) => (im.complete ? null : new Promise((r) => { im.onload = im.onerror = r; }))));
    setTimeout(() => { f.contentWindow!.focus(); f.contentWindow!.print(); setTimeout(() => f.remove(), 60000); }, 200);
  };
  const download = printIt;
  void quoteHtml;
  const doShare = async (toId: string) => {
    setBusy(true); setMsg(null);
    try {
      const num = no ?? "ACTES-Q-" + Date.now().toString().slice(-6);
      const b64 = await quotePdfBase64(num, cust, chosen, qNotes);
      const to = customers.find((c) => c.id === toId);
      await sendA({ data: { pw, id: toId, text: `عرض سعر ${num}`, file_name: `عرض سعر ${num} - ${cust.name || "..........."}.pdf`, mime: "application/pdf", b64 } });
      setShare(false); setMsg(`تم إرسال عرض السعر إلى ${to?.name || to?.phone}`);
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  const shareToPhone = async () => {
    let p = sharePhone.replace(/\D/g, "").replace(/^00/, "");
    if (/^0?7\d{8}$/.test(p)) p = "967" + p.replace(/^0/, "");
    if (!/^\d{9,15}$/.test(p)) return setMsg("رقم غير صحيح");
    setBusy(true);
    try {
      const r = await ensureC({ data: { pw, phone: p, name: cust.name || undefined } });
      setBusy(false); await doShare(r.id); setSharePhone(""); void refetchCu?.();
    } catch (e) { setMsg((e as Error).message); setBusy(false); }
  };
  const openWhatsApp = async () => {
    if (!chosen.length) return setMsg("اختر صنفا واحدا على الأقل");
    let ph = (sharePhone || cust.phone).replace(/\D/g, "").replace(/^00/, "");
    if (/^0?7\d{8}$/.test(ph)) ph = "967" + ph.replace(/^0/, "");
    if (ph && !/^\d{9,15}$/.test(ph)) return setMsg("رقم غير صحيح");
    // Open the tab synchronously so the browser doesn't block it after the upload.
    const tab = ph ? window.open("about:blank", "_blank") : null;
    setBusy(true); setMsg(null);
    try {
      const num = no ?? "ACTES-Q-" + Date.now().toString().slice(-6);
      const b64 = await quotePdfBase64(num, cust, chosen, qNotes);
      if (ph) {
        const { url } = await upPdf({ data: { pw, file_name: `عرض سعر ${num}.pdf`, b64 } });
        const wa = `https://wa.me/${ph}?text=${encodeURIComponent(`عرض سعر ${num} — ACTES\n${url}`)}`;
        if (tab) tab.location.href = wa; else window.location.href = wa;
        return;
      }
      const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
      const file = new File([bin], `عرض سعر ${num}.pdf`, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `عرض سعر ${num}` });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file); a.download = file.name; a.click();
        let p = (sharePhone || cust.phone).replace(/\D/g, "").replace(/^00/, "");
        if (/^0?7\d{8}$/.test(p)) p = "967" + p.replace(/^0/, "");
        window.open(`https://wa.me/${p}`, "_blank");
        setMsg("تم تنزيل الملف — أرفقه في محادثة واتساب");
      }
    } catch (e) { if ((e as Error).name !== "AbortError") setMsg((e as Error).message); } finally { setBusy(false); }
  };
  const doSave = async () => {
    if (!chosen.length) return setMsg("اختر صنفا واحدا على الأقل");
    setBusy(true); setMsg(null);
    try {
      const r = await save({ data: { pw, customer_id: custId, customer_name: cust.name || null, phone: cust.phone || null, city: cust.city || null, notes: notes || null, items: chosen } });
      setNo(r.quote_no); setMsg(`تم الحفظ: ${r.quote_no}`); void refetchQ();
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  // Only the recommended system → load it straight away (no independence step).
  const showTiers = (t0: Tiers | null) => {
    const nd = currentDaily > 0 ? currentDaily : undefined;
    setNightNeed(nd ? (nd * effectiveNightPct) / 100 : null);
    const t = tiersDayNight(t0, dn, nd, useHours ? hoursNightPct : undefined);
    setTiers(null);
    if (t) loadPreset(t.rec);
  };
  const pickInv = (p: InvPick, nightPctOverride?: number) => {
    if (!eq) return;
    // User mode: day/night is asked after the inverter, right before battery/storage.
    if (userMode && dnLate && !dnPicked && nightPctOverride == null && !pendPick) { setPendPick(p); return; }
    setPendPick(null);
    const pct0 = nightPctOverride ?? effectiveNightPct;
    const pct = userMode && eq.type === "com" ? adjustNightPct(eq.need, pct0, srcInfo) : pct0;
    const sys = buildSystem(eq.template, items as EqItem[], eq.need, pct, p);
    setNightNeed((eq.need * pct) / 100); setEqNeed(eq.need);
    setLastEq(eq); setEq(null);
    loadPreset({ type: eq.type, group: `${p.kw} كيلو`, title: `${p.units > 1 ? `${p.units}× ` : ""}${p.kw} كيلو`, items: sys });
  };
  const clearResult = () => { setLines({}); setPresetTitle(""); setHvBase(null); setBatDone(false); setExtrasDone(false); setExtraSel({ gnd: false, lp: false, mount: null, grid: false }); };
  function loadPreset(p0: Preset) {
    const ed = F.mode === "ranges" ? F.presetItems[p0.title] : undefined; // edits apply only when ranges is the active (✓) system
    const p: Preset = ed ? (({ lines: _l, ...r }) => ({ ...r, items: ed }))(p0) : p0;
    // Like the bot: every linked line takes name, specs, unit and price live from the catalog.
    const out: Line[] = p.lines ? p.lines.map((l) => {
      const k = catalogKeyFor(l), r = k ? items.find((x) => x.key === k) : null;
      return r ? { key: l.key, name: r.name, unit: r.unit ?? l.unit, price: Number(r.price ?? l.price), qty: l.qty, specs: specsOf(r).length ? specsOf(r) : l.specs } : { ...l };
    }) : [];
    if (!p.lines) for (const [key, qty] of p.items) {
      const r = items.find((x) => x.key === key);
      if (r) out.push({ key: r.key, name: r.name, unit: r.unit, price: Number(r.price ?? 0), qty, specs: specsOf(r) });
    }
    if (!out.length) return setMsg("أصناف هذه المنظومة غير متوفرة في قائمة الأصناف");
    const t = p.type ?? "res", full = withAuto(applyEquations(out, items as EqItem[], catalogKeyFor, undefined, t), t, new Set());
    setQuoteType(t); setDismissed(new Set());
    setHvBase(hvCapacity(full, items as EqItem[]) > 0 ? full : null); setStorage("h112s"); setStGroup("bat");
    setLines(Object.fromEntries(full.map((l) => [l.key, l])));
    setShowHist(false); setPresetTitle(p0.title); setBatDone(false);
    void generate(full);
  }
  const pickStorage = (c: StorageChoice) => {
    if (!hvBase) return;
    const next = applyStorage(hvBase, c, items as EqItem[], F, nightNeed ?? undefined);
    setStorage(c); setLines(Object.fromEntries(next.map((l) => [l.key, l]))); void generate(next);
  };
  // 8–20 kW Low Voltage: battery size options (5.12 / 16 kWh) follow the night need — rule in lv-battery.ts.
  const lvSizing = nightNeed && Object.values(lines).some((l) => /^INV_[A-Z]+_(8|12|16|20)K_(1P|3P)$/.test(l.key)) ? lvBatSizes(nightNeed, F.dod) : null;
  const lvBat = lvChoices(Object.values(lines), items, lvSizing?.sizes);
  const pickLvBat = (o: LvBatOpt) => {
    const r = lvCatalogItem(o, items); if (!r) return;
    const size = LV_SIZE_OF[o];
    let next = Object.values(lines).map((l) => { const c = lvBatOf(l.key, l.name); if (!c) return l;
      const qty = lvSizing && LV_SIZE_OF[c] !== size ? lvSizing.count[size] : l.qty;
      return { ...l, key: r.key, name: r.name, unit: r.unit ?? l.unit, price: Number(r.price ?? 0), specs: specsOf(r), qty }; });
    // Swap only the 6.2 kW preset's protection; larger inverters retain their own AC panel.
    const swap = (isOld: (l: Line) => boolean, newKey: string) => {
      const ni = items.find((i) => i.key === newKey); if (!ni || !next.some(isOld)) return;
      next = next.map((l) => isOld(l) ? { key: ni.key, name: ni.name, unit: ni.unit ?? l.unit, price: Number(ni.price ?? 0), qty: 1, specs: specsOf(ni) } : l);
    };
    const protection = lvProtectionSwap(next, o);
    if (protection) swap((l) => l.key === protection.from, protection.to);
    setLines(Object.fromEntries(next.map((l) => [l.key, l]))); void generate(next);
  };
  const loadQuote = (qt: (typeof quotes)[number]) => {
    // Saved quotes keep their items as they were: auto lines become ordinary lines.
    const its = ((qt.items as unknown as Line[]) ?? []).map((l) => ({ ...l, auto: false }));
    setQuoteType(null); setDismissed(new Set(its.map((l) => l.key)));
    setLines(Object.fromEntries(its.map((l) => [l.key, l])));
    setCustId(qt.customer_id); setCust({ name: qt.customer_name ?? "", phone: qt.phone ?? "", city: qt.city ?? "" });
    setNotes(qt.notes ?? ""); setNo(qt.quote_no); setShowHist(false);
  };

  // User mode wizard (bot order): type → (method) → value → day/night → (voltage) → max load / pick inverter → battery/storage → quote.
  const hasExtras = offersExtras(chosen);
  const pastBat = userMode && !!path && dnPicked && chosen.length > 0 && (batDone || (!lvBat && !hvBase));
  const uQuote = pastBat && (extrasDone || !hasExtras);
  const uExtra = pastBat && !uQuote;
  const uBat = userMode && !pastBat && chosen.length > 0 && !!(lvBat || hvBase);
  const mountItems = items.filter((r) => r.key.startsWith(MOUNT_PREFIX));
  // AC Protection Grid: optional extra for HV with 2+ inverters, sized by pickGridPanel (Formulas.gridPanel hides it).
  const gridFor = (base: Line[]) => {
    const inv = base.filter((l) => /^INV_.*_HV$/.test(l.key)).map((l) => ({ key: l.key, qty: l.qty }));
    if (!F.gridPanel || inv.reduce((n, l) => n + l.qty, 0) < 2) return undefined;
    return pickGridPanel((items as EqItem[]).filter((i) => i.active !== false && (i.kind ?? "item") === "item"), inv, F).item;
  };
  const gridItem = gridFor(Object.values(lines).filter((l) => !isExtraKey(l.key, items)));
  const applyExtras = (sel: ExtraSel, show: boolean) => {
    const base = Object.values(lines).filter((l) => !isExtraKey(l.key, items));
    const nInv = base.reduce((n, l) => n + (/^INV_/.test(l.key) ? l.qty : 0), 0);
    const nPan = base.reduce((n, l) => n + (catOfKey(l.key) === "panels" ? l.qty : 0), 0);
    const next = [...base, ...extraBundles(sel, nInv, nPan, items, gridFor(base))];
    setExtraSel(sel); setLines(Object.fromEntries(next.map((l) => [l.key, l])));
    if (show) void generate(next);
  };
  const [shownOnce, setShownOnce] = useState(false);
  const unPick = () => { setDnPicked(false); if (!(path === "com" && comM === "kwh" && kwhUnit === "hour")) setDnMode(dnChosen === "hours" ? "hours" : "preset"); };
  const uBack = () => {
    markSteppedBack(); setMsg(null);
    if (uQuote || uBat || uExtra) {
      if (uQuote && hasExtras) { applyExtras({ gnd: false, lp: false, mount: null, grid: false }, false); return setExtrasDone(false); }
      if (uExtra || (uQuote && (lvBat || hvBase))) return setBatDone(false);
      clearResult();
      if (lastEq && dnLate) { unPick(); setEq(lastEq); setBrandPick(null); return; }
      if (lastEq) { setEq(lastEq); setBrandPick(null); return; }
      unPick(); return;
    }
    if (pendPick) { setPendPick(null); return; }
    if (srcAfter && !srcDone) { if (srcInfo === null) { setSrcAfter(null); setDnPicked(false); setValOk(false); return; } }
    if (manualSys) { setManualSys(false); setDnPicked(false); setValOk(false); return; }
    if (eq) {
      if (brandPick) return setBrandPick(null);
      if (brandSel) return setBrandSel(null);
      if (loadOpts) return setLoadOpts(null);
      if (invMode) return setInvMode(null);
      if (eq.type === "com" && volt) return setVolt(null);
      setEq(null); unPick(); if (dnLate) { setDnLate(false); setValOk(false); if (srcAfter) { setSrcDone(false); setSrcInfo(null); setValOk(true); setDnPicked(true); } } return;
    }
    if (invs) { if (invKw) return setInvKw(null); setInvs(null); unPick(); return; }
    if (dnPicked) return unPick();
    if (dnMode === "hours" && dnChosen !== "hours" && !(path === "com" && comM === "kwh" && kwhUnit === "hour")) return setDnMode("preset");
    if (valOk && srcAfter && srcDone) { setSrcDone(false); setSrcInfo(null); setDnPicked(true); return; }
    if (valOk) { setSrcAfter(null); return setValOk(false); }
    if (path === "com" && comM && med === "sized") { setPath(null); setComM(null); setKwhUnit("month"); setDnMode("preset"); setDaily(""); setValOk(false); setMed("flow"); return; }
    if (path === "com" && comM) { setComM(null); setKwhUnit("month"); setDnMode("preset"); setDaily(""); return; }
    setPath(null); setComM(null); setKwhUnit("month"); setDnMode("preset"); setDaily("");
  };
  // Customer link: the quote is saved under the customer's name before it opens (and before «متابعة الشراء»).
  const [cQuote, setCQuote] = useState<{ id: string; no: string; sig: string } | null>(null);
  const [askName, setAskName] = useState(false);
  const [openAfterSave, setOpenAfterSave] = useState(false);
  const chosenSig = JSON.stringify(chosen.map((l) => [l.key, l.qty, l.price]));
  const ensureCustomerQuote = async (name: string) => {
    if (cQuote && cQuote.sig === chosenSig) return cQuote.id;
    const r = await save({ data: { pw, customer_id: null, customer_name: name, phone: cust.phone || presetPhone || null, city: cust.city || null, notes: notes || null, items: chosen, via: "customer" } });
    setCQuote({ id: r.id, no: r.quote_no, sig: chosenSig }); setNo(r.quote_no);
    return r.id;
  };
  useEffect(() => { if (openAfterSave && no) { setOpenAfterSave(false); void generate(chosen, true); } }, [openAfterSave, no]); // eslint-disable-line react-hooks/exhaustive-deps
  useBackLayer(askName, () => setAskName(false));
  const startOver = () => {
    teamAutosave.current.reset(); setNo(null);
    setCQuote(null);
    setShownOnce(false); setMsg(null); clearResult(); setBatDone(false); setPendPick(null); setExtrasDone(false); setExtraSel({ gnd: false, lp: false, mount: null, grid: false });
    setEq(null); setBrandPick(null); setBrandSel(null); setLoadOpts(null); setInvMode(null); setVolt(null);
    setInvs(null); setInvKw(null); setDnPicked(false); setDnChosen(null); setDnLate(false); setValOk(false);
    setMed(null); setPath(null); setComM(null); setKwhUnit("month"); setDnMode("preset"); setPeriods([{ from: 8, to: 22 }]); setDaily("");
  };
  useBackLayer(Boolean(userMode && (path || soon || med)), () => { if (soon) { setSoon(null); return; } if (med === "flow") { setMed(null); return; } uBack(); });
  useEffect(() => { if (med === "sized" && invMode === "load" && !loadKw && medLoad) setLoadKw(medLoad); }, [med, invMode, loadKw, medLoad]);
  const medDone = (r: { inverterKw: number; dailyKwh: number; solarKwh: number; backupKwh: number; nightPct: 30 | 50 | 70 }) => { setMed("sized"); setMedLoad(String(r.inverterKw)); setPath("com"); setComM("kwh"); setKwhUnit("day"); setDnMode("preset"); setDnPicked(false); setDnChosen(null); setValOk(false); clearResult(); setLastEq(null); setTiers(null); setInvs(null); setInvKw(null); setEq(null); setDn(r.nightPct); const n = Math.max(r.solarKwh, r.backupKwh, 1); setDaily(String(n));
    // Skip the kWh/day question: go straight to the inverter choice with the medical night ratio preselected.
    const o = optionsForCom("kwh", n, kwhPrice, "day", opHours); const late = !!o[0] && F.mode === "eq" && eqEligible(o[0]);
    setValOk(true); setDnLate(late); setPendPick(null); setDnChosen(r.nightPct); setDnPicked(true); setGo((g) => g + 1); };
  useBackLayer(showHist, () => setShowHist(false));
  useBackLayer(showEqD, () => setShowEqD(false));
  useBackLayer(share, () => { if (!busy) setShare(false); });
  useBackLayer(Boolean(preview), closePreview);
  const uBig = "rounded-xl border px-3 py-3 text-sm font-bold";

  // Wheel anywhere on the screen scrolls the items table (desktop layout locks outer scroll);
  // mouse click-and-drag on the table scrolls it too, without selecting the row under the drag.
  const rootRef = useRef<HTMLDivElement>(null);
  const tableBoxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current; if (!root) return;
    const canScroll = (el: HTMLElement | null, dy: number) => {
      for (; el && el !== root; el = el.parentElement) {
        const oy = getComputedStyle(el).overflowY;
        if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) {
          if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
        }
      }
      return false;
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || getComputedStyle(root).overflowY !== "hidden") return;
      const box = tableBoxRef.current;
      if (!box || canScroll(e.target as HTMLElement, e.deltaY)) return;
      e.preventDefault(); box.scrollTop += e.deltaY;
    };
    let drag: { y: number; top: number; moved: boolean } | null = null;
    let suppress = false;
    const onDown = (e: PointerEvent) => {
      const box = tableBoxRef.current;
      if (e.pointerType !== "mouse" || e.button !== 0 || !box || !box.contains(e.target as Node)) return;
      if ((e.target as HTMLElement).closest("input,button,select,textarea")) return;
      drag = { y: e.clientY, top: box.scrollTop, moved: false };
    };
    const onMove = (e: PointerEvent) => {
      const box = tableBoxRef.current; if (!drag || !box) return;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dy) < 6) return;
      drag.moved = true; e.preventDefault(); box.scrollTop = drag.top - dy;
    };
    const onUp = () => { if (drag?.moved) suppress = true; drag = null; };
    const onClick = (e: MouseEvent) => { if (suppress) { suppress = false; e.stopPropagation(); e.preventDefault(); } };
    root.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    root.addEventListener("click", onClick, true);
    return () => {
      root.removeEventListener("wheel", onWheel); root.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp);
      root.removeEventListener("click", onClick, true);
    };
  }, []);

  return (
    <div ref={rootRef} className={`grid grid-cols-[minmax(0,1fr)] gap-3 p-3 lg:h-full ${userMode ? "mx-auto w-full max-w-md overflow-y-auto" : "lg:overflow-hidden lg:grid-cols-[minmax(0,1fr)_360px]"}`}>
      <section className={`flex min-h-0 min-w-0 flex-col gap-3 ${userMode ? "pt-4" : ""}`}>
        <div className={userMode ? "flex flex-col items-stretch gap-4 text-center" : "flex flex-wrap items-center gap-2"}>
          <h2 className={`flex items-center gap-2 text-lg font-bold ${userMode ? "justify-center" : ""}`}><FilePlus2 className="h-5 w-5 text-primary" />إنشاء عرض سعر</h2>
          <div className={userMode ? "flex flex-col gap-3" : "mr-auto flex flex-wrap items-center gap-1"}>
            {userMode && med && <div className={med === "flow" ? "" : "hidden"}><MedicalFlow m={F.medical} active={med === "flow"} onExit={() => setMed(null)} onDone={medDone} /></div>}
            {userMode && med === "flow" ? null : userMode ? (!path && !soon ? <><div className="text-sm font-bold">اختر نوع النظام:</div><div className="flex flex-col gap-3">{SYS_PICK.map(({ k, label }) => (
              <Button key={k} type="button" variant="outline" onClick={() => { if (isSoon(k)) { setSoon(k); return; } if (k === "med") { setMed("flow"); return; } setPath(k); setDnPicked(false); setDnChosen(null); setValOk(false); clearResult(); setLastEq(null); if (k === "res" && dn === 30) setDn(50); setDnMode("preset"); setKwhUnit("month"); setComM(null); setManualSys(false); setTiers(null); setInvs(null); setInvKw(null); setEq(null); setDaily(""); }} className="h-14 text-base font-bold">{label}</Button>
            ))}</div></> : soon ? <div className="rounded-xl border bg-card p-5 text-center"><div className="text-base font-bold">{soonNotice(soon).title}</div><div className="mt-2 text-sm font-bold text-primary">{soonNotice(soon).status}</div><p className="mt-2 text-xs leading-6 text-muted-foreground">{soonNotice(soon).body}</p><button type="button" onClick={() => setSoon(null)} className="mt-4 rounded-lg bg-muted px-3 py-1.5 text-xs font-bold">→ رجوع</button></div> : <button type="button" onClick={uBack} className="self-start rounded-lg bg-muted px-3 py-1.5 text-xs font-bold">→ رجوع</button>) : (["res", "com"] as const).map((k) => (
              <Button key={k} type="button" size="sm" variant={path === k ? "default" : "secondary"} onClick={() => { setPath(path === k ? null : k); if (k === "res" && dn === 30) setDn(50); setDnMode("preset"); setKwhUnit("month"); setComM(null); setManualSys(false); setTiers(null); setInvs(null); setInvKw(null); setEq(null); setDaily(""); }} className="font-bold">{k === "res" ? "سكني" : "تجاري"}</Button>
            ))}
            {userMode && path === "com" && !comM && !manualSys && <div className="text-sm font-bold">ما متوسط استهلاكك للطاقة؟</div>}
            {path === "com" && (!userMode || !comM) && !manualSys && <div className={userMode ? "grid grid-cols-1 gap-2" : "contents"}>{(["bill", "kwh", "diesel"] as const).map((m) => (
              <button key={m} type="button" onClick={() => { setComM(m); setKwhUnit("month"); setDnMode("preset"); setDaily(""); setDnPicked(false); setDnChosen(null); setValOk(false); clearResult(); }} className={`rounded-lg border font-semibold ${userMode ? "h-12 text-sm" : "px-2 py-1.5 text-xs"} ${comM === m ? "border-primary bg-primary/10 text-primary" : "bg-card"}`}>{userMode ? (m === "bill" ? "فاتورة شهرية (ريال)" : m === "kwh" ? "استهلاك (كيلووات)" : "استهلاك الديزل (لتر)") : m === "bill" ? "فاتورة" : m === "kwh" ? "استهلاك (ك.و)" : "الديزل"}</button>
            ))}{userMode && <button type="button" onClick={() => { setManualSys(true); setComM(null); clearResult(); }} className="h-12 rounded-lg border bg-card text-sm font-semibold">إدخال المنظومة</button>}</div>}
            {userMode && path === "com" && manualSys && chosen.length === 0 && <ManualSystemForm items={items as ManualItem[]} onDone={(sel, prev) => {
              setSrcInfo(prev); setSrcDone(!!prev);
              const pr = items.find((i) => i.key === sel.panel.key);
              setEqNeed(manualDaily(sel.panel.qty, panelWatt(pr?.name ?? "", F.panelW), F.sun)); setNightNeed(null); setLastEq(null);
              setDnPicked(true); setValOk(true);
              loadPreset({ type: "com", group: "", title: "منظومة مُدخلة", items: manualLines(sel) });
              setBatDone(true);
            }} />}
            {!userMode && path === "com" && comM === "kwh" && (
              <div className="flex items-center gap-1">
                {([["month", "شهري"], ["day", "يومي"], ["hour", "بالساعة"]] as const).map(([u, l]) => (
                  <button key={u} type="button" onClick={() => { setKwhUnit(u); if (u === "hour") setDnMode("hours"); }} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold ${kwhUnit === u ? "border-primary bg-primary/10 text-primary" : "bg-card"}`}>{l}</button>
                ))}
              </div>
            )}
            {!userMode && (path === "res" || (path === "com" && comM)) && ([[30, "نهار 70 / ليل 30"], [50, "50 / 50"], [70, "ليل 70 / نهار 30"]] as const).filter(([v]) => !(path === "res" && v === 30)).map(([v, label]) => (
              <button key={v} type="button" disabled={comM === "kwh" && kwhUnit === "hour"} onClick={() => { setDnMode("preset"); setDn(v); }} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold disabled:opacity-40 ${!useHours && dn === v ? "border-primary bg-primary/10 text-primary" : "bg-card"}`}>{label}</button>
            ))}
            {!userMode && path === "com" && comM && (
              <button type="button" onClick={() => setDnMode("hours")} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold ${useHours ? "border-primary bg-primary/10 text-primary" : "bg-card"}`}>حسب ساعات التشغيل</button>
            )}
            {(path === "res" || (path === "com" && comM)) && (
              <form ref={formRef} onSubmit={(e) => { e.preventDefault(); const n0 = Number(daily); if (!(n0 > 0)) return; if (useHours && opHours === 0) return setMsg("حدد فترة تشغيل صالحة"); const askSrc = userMode && path === "com"; const need0 = dailyNeed(path ?? "res", comM ?? "bill", n0, kwhPrice, kwhUnit, opHours); const need1 = askSrc ? adjustNeed(need0, srcInfo, F.sun) : need0; if (askSrc && srcInfo && !(need1 > 0.01)) { setEq(null); setInvs(null); setTiers(null); return setMsg("منظومتك الحالية تكفي احتياجك — يُحوّل للموظف المختص للتوسعة"); } const n = need0 > 0 ? n0 * need1 / need0 : n0; setInvKw(null); const opts = path === "res" ? optionsForResBill(n, kwhPrice) : optionsForCom(comM ?? "bill", n, kwhPrice, kwhUnit, opHours); setEq(null); const rec0 = opts[0]; if (rec0 && F.mode === "eq" && eqEligible(rec0)) { setTiers(null); setInvs(null); setLoadKw(""); setVolt(null); setLoadOpts(null); setBrandSel(null); setBrandPick(null); setInvMode(null); setLastEq(null); return setEq({ need: dailyNeed(path ?? "res", comM ?? "bill", n, kwhPrice, kwhUnit, opHours), three: path === "com" || (rec0.type === "com" && templateOf(rec0).some(([k]) => /_3P/.test(k))), template: templateOf(rec0), type: path === "com" ? "com" : rec0.type ?? "res" }); } const ic = F.mode === "eq" ? inverterChoices(opts) : []; if (ic.length) { setTiers(null); setInvs(ic); return; } setInvs(null); const t = tiersFrom(opts); if (!t) { setTiers(null); return setMsg("لا توجد منظومة مناسبة — يُحوّل للموظف المختص"); } showTiers(t); }} className={userMode ? (dnPicked || (dnLate && valOk) ? "hidden" : "flex flex-col gap-3") : "flex items-center gap-1"}>
                {userMode && !valOk && path === "com" && comM === "kwh" && (
                  <div className="grid grid-cols-3 gap-2">
                    {([["month", "شهري (ك.و/شهر)"], ["day", "يومي (ك.و/يوم)"], ["hour", "بالساعة (ك.و حمل)"]] as const).map(([u, l]) => (
                      <button key={u} type="button" onClick={() => { setKwhUnit(u); if (u === "hour") setDnMode("hours"); }} className={`rounded-lg border px-2 py-2 text-xs font-bold ${kwhUnit === u ? "border-primary bg-primary/10 text-primary" : "bg-card"}`}>{l}</button>
                    ))}
                  </div>
                )}
                {userMode && !valOk && <div className="text-sm font-bold">{path === "res" || comM === "bill" ? "كم تدفع الفاتورة الشهرية بالريال اليمني؟" : comM === "kwh" ? (kwhUnit === "month" ? "كم استهلاكك الشهري بالكيلووات؟" : kwhUnit === "day" ? "كم استهلاكك اليومي بالكيلووات؟" : "حدد فترات التشغيل وحمل كل فترة بالكيلووات") : "كم لتر ديزل تستهلك شهرياً؟"}</div>}
                {!(userMode && valOk) && !hrLoads && <input autoFocus onKeyDown={(e) => { if (userMode && !valOk && e.key === "Enter") { e.preventDefault(); e.currentTarget.form?.querySelector<HTMLButtonElement>("[data-continue]")?.click(); } }} value={daily} onChange={(e) => { setDaily(e.target.value.replace(/[^\d.]/g, "")); if (userMode) { setDnPicked(false); setDnChosen(null); clearResult(); setEq(null); setInvs(null); } }} inputMode="decimal" placeholder={path === "res" || comM === "bill" ? "الفاتورة الشهرية (ريال)" : comM === "kwh" ? (kwhUnit === "month" ? "الاستهلاك الشهري (كيلووات)" : kwhUnit === "day" ? "الاستهلاك اليومي (كيلووات)" : "الحمل في الساعة (كيلووات)") : "الديزل الشهري (لتر)"} className={userMode ? "h-14 w-full rounded-lg border bg-card px-3 text-center text-base" : "w-40 rounded-lg border bg-card px-2 py-1.5 text-xs"} />}
                {userMode && !valOk && path === "com" && comM === "kwh" && kwhUnit === "hour" && (
                  <HoursPicker withLoads periods={periods} onChange={(n) => { setPeriods(n); const h = operatingHoursCount(n); const d = dailyFromPeriodLoads(n); setDaily(h > 0 && d > 0 && n.every((q) => (q.kw ?? 0) > 0) ? String(d / h) : ""); setDnPicked(false); setDnChosen(null); clearResult(); setEq(null); setInvs(null); }} />
                )}
                {userMode && !valOk && <Button data-continue type="button" disabled={!(Number(daily) > 0) || (path === "com" && comM === "kwh" && kwhUnit === "hour" && opHours === 0)} onClick={() => { const cont = () => { setValOk(true); const n = Number(daily); const isHr = path === "com" && comM === "kwh" && kwhUnit === "hour"; const o = path === "res" ? optionsForResBill(n, kwhPrice) : optionsForCom(comM ?? "bill", n, kwhPrice, kwhUnit, opHours); const late = !!o[0] && F.mode === "eq" && eqEligible(o[0]); setDnLate(late); setPendPick(null); if (isHr) { setDnMode("hours"); setDnPicked(true); setGo((g) => g + 1); } else if (late) setGo((g) => g + 1); }; if (path === "com") { setSrcDone(false); setSrcInfo(null); setSrcAfter(() => cont); setValOk(true); setDnPicked(true); return; } cont(); }} className="h-12 text-base font-bold">متابعة</Button>}
                {userMode ? valOk && <>
                  <div className="text-sm font-bold">اختر نسبة الاستهلاك</div>
                  <div className="text-xs text-muted-foreground">اختر النسبة الأقرب لاستخدامك بين النهار والليل (إذا استخدامك بالليل أكثر، نقترح لك منظومة ببطاريات أكبر)</div>
                  <div className="grid gap-2">{([[30, "☀️ نهار 70٪ / ليل 30٪"], [50, "⚖️ نهار 50٪ / ليل 50٪"], [70, "🌙 نهار 30٪ / ليل 70٪"]] as const).filter(([v]) => !(path === "res" && v === 30)).map(([v, label]) => (
                    <Button key={v} type="button" variant={!useHours && dnChosen === v ? "default" : "outline"} aria-pressed={!useHours && dnChosen === v} className="h-12 text-sm font-bold" onClick={() => { setDnMode("preset"); setDn(v); setDnChosen(v); setDnPicked(true); setGo((g) => g + 1); }}>{label}</Button>
                  ))}
                  {path === "com" && (
                    <Button type="button" variant={dnMode === "hours" ? "default" : "outline"} className="h-12 text-sm font-bold" onClick={() => setDnMode("hours")}>🕒 حسب ساعات التشغيل</Button>
                  )}</div>
                  {path === "com" && dnMode === "hours" && (
                    <div className="flex flex-col gap-2">
                      <HoursPicker periods={periods} onChange={setPeriods} />
                      <Button type="button" disabled={opHours === 0} className="h-12 text-sm font-bold" onClick={() => { setDnChosen("hours"); setDnPicked(true); setGo((g) => g + 1); }}>متابعة بالساعات المحددة</Button>
                    </div>
                  )}
                </> : <button type="submit" className="rounded-lg bg-primary px-2 py-1.5 text-xs font-bold text-primary-foreground">عرض</button>}
              </form>
            )}
          </div>
          {!userMode && useHours && (
            <div className="w-full">
              <HoursPicker compact periods={periods} onChange={setPeriods} dailyPreview={comM === "kwh" && kwhUnit === "hour" && Number(daily) > 0 ? Number(daily) * opHours : null} />
            </div>
          )}
          <div className={`flex items-center gap-1 text-xs ${userMode ? "justify-center" : ""}`}>
            <span className="text-muted-foreground">سعر الكيلووات:</span>
            {userMode ? <span className="font-bold">{kwhPrice} ريال</span> : kwhEdit === null
              ? <button type="button" onClick={() => setKwhEdit(String(kwhPrice))} className="rounded-lg border bg-card px-2 py-1 font-bold">{kwhPrice} ريال</button>
              : <><input autoFocus value={kwhEdit} onChange={(e) => setKwhEdit(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" className="w-16 rounded-lg border bg-card px-2 py-1" />
                <button type="button" onClick={saveKwhPrice} className="rounded-lg bg-primary px-2 py-1 font-bold text-primary-foreground">حفظ</button>
                <button type="button" onClick={() => setKwhEdit(null)} className="rounded-lg bg-muted px-2 py-1">إلغاء</button></>}
          </div>
        </div>
        {userMode && path === "com" && srcAfter && !srcDone && (
          <ExistingSourceStep onDone={(src) => { setSrcInfo(src); setSrcDone(true); const f = srcAfter; setDnPicked(false); f?.(); }} />
        )}
        {userMode && path === "com" && srcDone && srcInfo && <div className="rounded-lg bg-muted/40 p-2 text-center text-xs text-muted-foreground">{describeSource(srcInfo)}</div>}
        {userMode && pendPick && !dnPicked && (
          <div className="flex flex-col gap-3 text-center">
            <div className="text-sm font-bold">اختر نسبة الاستهلاك</div>
            <div className="text-xs text-muted-foreground">اختر النسبة الأقرب لاستخدامك بين النهار والليل (إذا استخدامك بالليل أكثر، نقترح لك منظومة ببطاريات أكبر)</div>
            <div className="grid gap-2">{([[30, "☀️ نهار 70٪ / ليل 30٪"], [50, "⚖️ نهار 50٪ / ليل 50٪"], [70, "🌙 نهار 30٪ / ليل 70٪"]] as const).filter(([v]) => !(eq?.type !== "com" && v === 30)).map(([v, label]) => (
              <Button key={v} type="button" variant="outline" className="h-12 text-sm font-bold" onClick={() => { setDnMode("preset"); setDn(v); setDnChosen(v); setDnPicked(true); pickInv(pendPick, F.night[v]); }}>{label}</Button>
            ))}
            {eq?.type === "com" && (
              <Button type="button" variant={dnMode === "hours" ? "default" : "outline"} className="h-12 text-sm font-bold" onClick={() => setDnMode("hours")}>🕒 حسب ساعات التشغيل</Button>
            )}</div>
            {eq?.type === "com" && dnMode === "hours" && (
              <div className="flex flex-col gap-2">
                <HoursPicker periods={periods} onChange={setPeriods} />
                <Button type="button" disabled={opHours === 0} className="h-12 text-sm font-bold" onClick={() => { setDnChosen("hours"); setDnPicked(true); pickInv(pendPick, hoursNightPct); }}>متابعة بالساعات المحددة</Button>
              </div>
            )}
          </div>
        )}
        {eq && !(userMode && pendPick) && (
          <div className="space-y-2 rounded-xl border bg-muted/30 p-2">
            <div className="text-xs text-muted-foreground">الاحتياج اليومي: {eq.need.toFixed(1)} كيلووات ساعة</div>
            {eq.type === "com" && (!userMode || !volt) && (
              <div className="space-y-1">
                <div className={userMode ? "text-center text-sm font-bold" : "text-xs font-bold"}>ما نوع نظام التشغيل والبطاريات المطلوب لمنظومتك؟</div>
                <div className={userMode ? "grid gap-2" : "flex flex-wrap gap-1"}>
                  {([["hv", "⚡ 1 — نظام جهد عالي (High Voltage - HV)"], ["lv", "🔹 2 — نظام جهد منخفض (Low Voltage - 48V)"]] as const).map(([v, label]) => (
                    <button key={v} type="button" onClick={() => { setVolt(v); setLoadOpts(null); setBrandSel(null); setBrandPick(null); }} className={userMode ? `${uBig} bg-card` : `rounded-lg border px-3 py-1.5 text-right text-xs font-bold ${volt === v ? "border-primary bg-primary/10 text-primary" : "bg-card hover:bg-muted"}`}>{label}</button>
                  ))}
                </div>
              </div>
            )}
            {(eq.type !== "com" || volt) && userMode && !invMode && (
              <div className="space-y-2">
                <div className="text-center text-sm font-bold">كيف تحب نحدد الإنفرتر؟</div>
                <div className="grid gap-2">
                  <button type="button" onClick={() => setInvMode("load")} className={`${uBig} bg-card`}>⚡ أقصى حمل تشغيلي (تكتب الكيلووات)</button>
                  <button type="button" onClick={() => { setLoadOpts(null); setInvMode("pick"); }} className={`${uBig} bg-card`}>🔧 اختيار الإنفرتر بنفسك</button>
                </div>
              </div>
            )}
            {(eq.type !== "com" || volt) && (!userMode || invMode) && (<>
            {(!userMode || (invMode === "load" && !loadOpts)) && <form onSubmit={(e) => { e.preventDefault(); const kw = Number(loadKw); if (!(kw > 0)) return; const o = inverterOptionsForLoad(items as EqItem[], eq.need, kw, eq.three, F, hvPrefOf(eq.type)).filter((x) => eq.type === "com" || RES_INV_KEY.test(x.key)); if (!o.length) return setMsg("الحمل أكبر من 5 إنفرترات — يُحوّل للموظف المختص"); setBrandPick(null); setBrandSel(null); setLoadOpts(o); }} className="flex flex-wrap items-center gap-1">
              <span className="text-xs font-bold">{userMode ? "أدخل حمل الذروة (kW) لتحديد قدرة الإنفرتر المناسب:" : "1) أقصى حمل تشغيلي (kW):"}</span>
              <input value={loadKw} onChange={(e) => setLoadKw(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" placeholder="كيلووات (مثال 10)" className="w-32 rounded-lg border bg-card px-2 py-1.5 text-xs" />
              <button type="submit" className="rounded-lg bg-primary px-2 py-1.5 text-xs font-bold text-primary-foreground">متابعة</button>
            </form>}
            {(!userMode || invMode === "pick" || loadOpts) && <>
            <div className="text-xs font-bold">{loadOpts ? `الإنفرترات التي تغطي حمل ${loadKw} kW — اختر القدرة والعدد:` : userMode ? "اختر الإنفرتر:" : "2) أو اختر الإنفرتر:"}{loadOpts && !userMode && <button type="button" onClick={() => { setLoadOpts(null); setBrandPick(null); setBrandSel(null); }} className="ms-2 rounded bg-muted px-2 py-0.5 font-normal">كل الإنفرترات</button>}</div>
            <div className={userMode ? "flex flex-col gap-2" : "flex flex-wrap gap-1"}>
              {(() => {
                // Brand first (with unit price per size), then size + count. Bot port: sz_brand_first.
                const all = (loadOpts ?? inverterOptions(items as EqItem[], eq.need, eq.three, F, hvPrefOf(eq.type))).filter((o) => eq.type === "com" || RES_INV_KEY.test(o.key));
                if (!all.length) return <div className="text-xs text-muted-foreground">لا يوجد إنفرتر مناسب بهذا النوع لهذا الاستهلاك — اختر النوع الآخر أو يُحوّل للموظف المختص</div>;
                const brands = [...new Set(all.map((o) => brandOf(o.key)))];
                if (brands.length > 1 && !brandSel) return (<>
                  <div className="w-full text-xs font-bold">اختر ماركة الإنفرتر:</div>
                  {brands.map((b) => (
                    <button key={b} type="button" onClick={() => setBrandSel(b)} className={`rounded-lg border bg-card text-right hover:bg-muted ${userMode ? "w-full px-3 py-3 text-base font-bold" : "px-3 py-1.5 text-xs"}`}>
                      {BRAND_LABEL[b] ?? b}
                    </button>))}
                </>);
                const shown = brandSel ? all.filter((o) => brandOf(o.key) === brandSel) : all;
                return (<>
                {brandSel && brands.length > 1 && <button type="button" onClick={() => { setBrandSel(null); setBrandPick(null); }} className="w-full rounded bg-muted px-2 py-0.5 text-right text-xs">الماركة: {BRAND_LABEL[brandSel] ?? brandSel} — تغيير</button>}
              {!brandPick ? groupBySize(shown).map((g) => { const p = g.brands[0]!; return (
                <button key={`${g.kw}-${g.three}-${g.hv}`} type="button" onClick={() => (g.brands.length > 1 ? setBrandPick(g.brands) : pickInv(p))} className="rounded-lg border bg-card px-3 py-1.5 text-right text-xs hover:bg-muted">
                  <div className="font-bold">{p.units > 1 ? `${p.units} × ` : ""}{p.kw}kw إنفرتر {p.hv ? "هاي فولتج" : p.three ? "ثري فاز" : "سنجل فاز"}</div>
                  <div className="text-muted-foreground">{`${usd(p.price)} للوحدة — الإجمالي ${usd(p.cost)}`}</div>
                </button>
              ); }) : (<>
                <div className="w-full text-xs font-bold">إنفرتر {brandPick[0]!.kw} كيلو — اختر الماركة:</div>
                {brandPick.map((p) => (
                  <button key={p.key} type="button" onClick={() => { setBrandPick(null); pickInv(p); }} className="rounded-lg border bg-card px-3 py-1.5 text-right text-xs hover:bg-muted">
                    <div className="font-bold">{BRAND_LABEL[brandOf(p.key)] ?? brandOf(p.key)}{p.units > 1 ? ` (${p.units} ×)` : ""}</div>
                    <div className="text-muted-foreground">{usd(p.cost)}</div>
                  </button>
                ))}
                <button type="button" onClick={() => setBrandPick(null)} className="rounded-lg bg-muted px-3 py-1.5 text-xs">رجوع</button>
              </>)}
                </>);
              })()}
            </div>
            </>}
            </>)}
          </div>
        )}
        {invs && !tiers && (
          <div className="rounded-xl border bg-muted/30 p-2">
            {!invKw ? (<>
              <div className="mb-1 text-xs font-bold">اختر قدرة الإنفرتر:</div>
              <div className="flex flex-wrap gap-1">
                {invs.map((c) => <button key={c.kw} type="button" onClick={() => { const only = c.single && c.three ? null : (c.single ?? c.three)!; if (only) { setInvs(null); showTiers(tiersFrom([only])); } else setInvKw(c); }} className="rounded-lg border bg-card px-3 py-1.5 text-xs font-bold hover:bg-muted">{c.kw} كيلو</button>)}
              </div>
            </>) : (<>
              <div className="mb-1 text-xs font-bold">إنفرتر {invKw.kw} كيلو — سنجل أو ثري فاز؟</div>
              <div className="flex flex-wrap gap-1">
                {([["single", "سنجل فاز"], ["three", "ثري فاز"]] as const).map(([k, label]) => { const p = invKw[k]; return p ? <button key={k} type="button" onClick={() => { setInvs(null); setInvKw(null); showTiers(tiersFrom([p])); }} className="rounded-lg border bg-card px-3 py-1.5 text-xs font-bold hover:bg-muted">{label}</button> : null; })}
                {invs.length > 1 && <button type="button" onClick={() => setInvKw(null)} className="rounded-lg bg-muted px-3 py-1.5 text-xs">رجوع</button>}
              </div>
            </>)}
          </div>
        )}
        {tiers && (
          <div className="rounded-xl border bg-muted/30 p-2">
            <div className="mb-1 text-xs font-bold">اختر مستوى الاستقلالية:</div>
            <div className="grid gap-1 sm:grid-cols-3">
              {([["low", "أقل استقلالية"], ["rec", "موصى به"], ["high", "أكثر استقلالية"]] as const).map(([k, label]) => { const p = tiers[k]; return p ? (
                <button key={k} type="button" onClick={() => { setTiers(null); loadPreset(p); }} className={`rounded-lg border px-2 py-1.5 text-right text-xs hover:bg-muted ${k === "rec" ? "border-primary bg-primary/10" : "bg-card"}`}><div className="font-bold">{label}</div><div className="text-muted-foreground">{p.title}</div></button>
              ) : null; })}
            </div>
          </div>
        )}
        {lvBat && (!userMode || uBat) && (
          <div className="rounded-xl border border-primary/30 bg-card p-2">
            <div className={userMode ? "mb-2 text-center text-sm font-bold" : "mb-1 text-xs font-bold"}>اختر نوع البطارية:</div>
            <div className={userMode ? "flex flex-col gap-1.5" : "flex flex-wrap gap-1"}>
              {lvBat.opts.map((o) => (
                <button key={o} type="button" onClick={() => { pickLvBat(o); setBatDone(true); }} aria-pressed={lvBat.current === o} className={`rounded-lg border font-semibold ${userMode ? "w-full px-2.5 py-1.5 text-right text-xs" : "px-2 py-1 text-xs"} ${lvBat.current === o ? "border-primary bg-primary text-primary-foreground [&_.text-muted-foreground]:text-primary-foreground/85" : "bg-card hover:bg-muted"}`}><div>{lvBat.current === o ? "✓ " : ""}{LV_BAT_LABELS[o]}</div>{userMode && <Specs r={lvCatalogItem(o, items as EqItem[]) as { specs?: unknown } | undefined} />}</button>
              ))}
            </div>
          </div>
        )}
        {hvBase && (!userMode || uBat) && (
          <div className="rounded-xl border border-primary/30 bg-card p-2">
            <div className={userMode ? "mb-2 text-center text-sm font-bold" : "mb-1 text-xs font-bold"}>اختر نظام تخزين الطاقة:</div>
            {(() => { const cap = nightNeed ?? hvCapacity(hvBase, items as EqItem[]); const groups = STORAGE_GROUPS.map((g) => ({ ...g, opts: g.opts.filter((c) => storageAvailable(c, cap)) })).filter((g) => g.opts.length); const cur = groups.find((g) => g.g === stGroup) ?? groups[0]; return (<>
            <div className={userMode ? "flex flex-col gap-1.5" : "flex flex-wrap gap-1"}>
              {groups.map((g) => (
                <button key={g.g} type="button" onClick={() => { setStGroup(g.g); if (g.opts.length === 1 || g.g === "bat") { pickStorage(g.opts[0]!); setBatDone(true); } }} aria-pressed={cur?.g === g.g} className={`rounded-lg border font-semibold ${userMode ? "w-full px-2.5 py-1.5 text-right text-xs" : "px-2 py-1 text-xs"} ${cur?.g === g.g ? "border-primary bg-primary text-primary-foreground [&_.text-muted-foreground]:text-primary-foreground/85" : "bg-card hover:bg-muted"}`}><div>{cur?.g === g.g ? "✓ " : ""}{g.label}</div>{userMode && g.opts.length === 1 && <Specs r={items.find((i) => STORAGE_KEY_RE[g.opts[0]!]?.test(i.key) && i.category === "batteries")} />}</button>
              ))}
            </div>
            {cur && cur.opts.length > 1 && <div className={`mt-1 border-t pt-1 ${userMode ? "flex flex-col gap-1.5" : "flex flex-wrap gap-1"}`}>
              {cur.opts.map((c) => (
                <button key={c} type="button" onClick={() => { pickStorage(c); setBatDone(true); }} aria-pressed={storage === c} className={`rounded-lg border font-semibold ${userMode ? "w-full px-2.5 py-1.5 text-right text-xs" : "px-2 py-1 text-xs"} ${storage === c ? "border-primary bg-primary/15" : "bg-card hover:bg-muted"}`}><div>{storage === c ? "✓ " : ""}{STORAGE_LABELS[c]}</div>{userMode && <Specs r={items.find((i) => STORAGE_KEY_RE[c]?.test(i.key))} />}</button>
              ))}
            </div>}
            </>); })()}
          </div>
        )}
        {hasExtras && (!userMode || uExtra) && (
          <div className="rounded-xl border border-primary/30 bg-card p-2">
            <div className={userMode ? "mb-2 text-center text-sm font-bold" : "mb-1 text-xs font-bold"}>هل تريد إضافة هذه البنود إلى عرض السعر؟</div>
            <div className={userMode ? "flex flex-col gap-2" : "flex flex-wrap gap-1"}>
              {([["gnd", "بند التأريض"], ["lp", "بند مانعات الصواعق"]] as const).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={extraSel[k]} onClick={() => applyExtras({ ...extraSel, [k]: !extraSel[k] }, !userMode)} className={`rounded-lg border px-3 ${userMode ? "py-3 text-sm" : "py-1 text-xs"} font-semibold ${extraSel[k] ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`}>{extraSel[k] ? "✓ " : ""}{label}</button>
              ))}
              {gridItem && <button type="button" aria-pressed={!!extraSel.grid} onClick={() => applyExtras({ ...extraSel, grid: !extraSel.grid }, !userMode)} className={`rounded-lg border px-3 ${userMode ? "py-3 text-sm" : "py-1 text-xs"} font-semibold ${extraSel.grid ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`}>{extraSel.grid ? "✓ " : ""}بند لوحة AC Protection Grid</button>}
              {mountItems.length > 0 && <button type="button" aria-pressed={!!extraSel.mount} onClick={() => applyExtras({ ...extraSel, mount: extraSel.mount ? null : mountItems[0]!.key }, !userMode)} className={`rounded-lg border px-3 ${userMode ? "py-3 text-sm" : "py-1 text-xs"} font-semibold ${extraSel.mount ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`}>{extraSel.mount ? "✓ " : ""}بند قواعد الألواح</button>}
            </div>
            {extraSel.mount && <div className="mt-2 flex flex-col gap-1 border-t pt-2">
              <div className="text-center text-xs font-bold">اختر نوع القاعدة (السعر للوح الواحد):</div>
              {mountItems.map((r) => (
                <button key={r.key} type="button" aria-pressed={extraSel.mount === r.key} onClick={() => applyExtras({ ...extraSel, mount: r.key }, !userMode)} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold ${extraSel.mount === r.key ? "border-primary bg-primary/15" : "bg-card hover:bg-muted"}`}>{extraSel.mount === r.key ? "✓ " : ""}<bdi>{r.name}</bdi> — <bdi>{usd(Number(r.price ?? 0))}</bdi></button>
              ))}
            </div>}
            {userMode && <button type="button" onClick={() => { setExtrasDone(true); void generate(); }} disabled={busy} className="mt-3 w-full rounded-xl bg-primary px-3 py-3 text-sm font-bold text-primary-foreground disabled:opacity-50">متابعة</button>}
          </div>
        )}
        {!userMode && <>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {[...TABLES.slice(0, -1), ...Object.keys(byCat).filter((k) => !TABLES.some((t) => t.k === k)).map((k) => ({ k, t: byCat[k]?.[0]?.category_title ?? k, i: Box })), TABLES[TABLES.length - 1]!].map((t) => { const n = countIn(t.k), all = t.k === "custom" ? 0 : byCat[t.k]?.length ?? 0; return (
            <button key={t.k} onClick={() => { setActive(t.k); setQ(""); }}
              className={`group relative flex items-center gap-1.5 rounded-lg border px-2 py-1 text-right transition-all duration-200 hover:shadow-md ${active === t.k ? "border-primary bg-primary text-primary-foreground shadow" : "bg-card"}`}>
              <t.i className={`h-3.5 w-3.5 shrink-0 ${active === t.k ? "" : "text-primary"}`} />
              <span className="truncate text-[11px] font-bold leading-tight">{t.t}</span>
              <span className="mr-auto shrink-0 text-[9px] opacity-70">{t.k === "custom" ? "حر" : all}</span>
              {n > 0 && <span className="absolute -top-1.5 -left-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-destructive-foreground animate-in zoom-in">{n}</span>}
            </button>); })}
        </div>

        <div key={active} className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="flex items-center gap-2 border-b bg-muted/40 p-2.5">
            <span className="font-bold">{TABLES.find((t) => t.k === active)?.t ?? byCat[active]?.[0]?.category_title}</span>
            {active !== "custom" && <label className="mr-auto flex items-center gap-1 rounded-lg border bg-background px-2"><Search className="h-4 w-4 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث..." className="w-36 bg-transparent py-1 text-sm outline-none" /></label>}
          </div>
          {active === "custom" ? (
            <div className="grid gap-2 p-3 sm:grid-cols-[1fr_110px_90px_auto]">
              <input value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder="اسم الصنف أو الخدمة (مثل أجور التركيب)" className="rounded-lg border bg-background px-3 py-2 text-sm" />
              <input value={custom.price} onChange={(e) => setCustom({ ...custom, price: e.target.value })} type="number" min={0} placeholder="السعر $" className="rounded-lg border bg-background px-3 py-2 text-sm" />
              <input value={custom.unit} onChange={(e) => setCustom({ ...custom, unit: e.target.value })} placeholder="الوحدة" className="rounded-lg border bg-background px-3 py-2 text-sm" />
              <button onClick={addCustom} className="flex items-center justify-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"><Plus className="h-4 w-4" />إضافة</button>
            </div>
          ) : (
            <div ref={tableBoxRef} className="min-h-0 flex-1 cursor-grab select-none overflow-auto overscroll-contain active:cursor-grabbing" style={{ touchAction: "pan-x pan-y" }}>
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-card text-xs text-muted-foreground"><tr className="border-b"><th className="w-10 p-2" /><th className="p-2 text-right">الصنف</th><th className="p-2 text-right">السعر</th><th className="w-40 p-2 text-right">الكمية</th></tr></thead>
                <tbody>
                  {list.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">لا توجد أصناف</td></tr>}
                  {list.map((r) => { const l = lines[r.key]; const sp = specsOf(r); return (
                    <tr key={r.key} onClick={() => toggle(r)} className={`cursor-pointer border-b transition-colors ${l ? "bg-primary/10" : "hover:bg-muted/50"}`}>
                      <td className="p-2"><span className={`flex h-5 w-5 items-center justify-center rounded-md border-2 transition-all ${l ? "border-primary bg-primary text-primary-foreground scale-110" : "border-muted-foreground/40"}`}>{l && <Check className="h-3.5 w-3.5" />}</span></td>
                      <td className="p-2"><div className="font-semibold">{r.name}</div>{sp.length > 0 && <div className="line-clamp-1 text-[11px] text-muted-foreground">{sp.slice(0, 3).join(" · ")}</div>}</td>
                      <td className="whitespace-nowrap p-2 font-bold text-primary">{r.price != null ? usd(Number(r.price)) : "-"}{r.unit && <span className="text-[10px] font-normal text-muted-foreground"> / {r.unit}</span>}</td>
                      <td className="p-2" onClick={(e) => l && e.stopPropagation()}>
                        {l && (
                          <div className="flex items-center gap-1 animate-in fade-in zoom-in-95 duration-200">
                            <button onClick={() => setQty(r.key, l.qty - 1)} className="rounded-md bg-muted p-1"><Minus className="h-3.5 w-3.5" /></button>
                            <input type="number" min={1} value={l.qty} onChange={(e) => setQty(r.key, Number(e.target.value))} autoFocus className="w-14 rounded-md border bg-background px-1 py-0.5 text-center text-sm font-bold" />
                            <button onClick={() => setQty(r.key, l.qty + 1)} className="rounded-md bg-muted p-1"><Plus className="h-3.5 w-3.5" /></button>
                          </div>)}
                      </td>
                    </tr>); })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        </>}
      </section>

      {(!userMode || uQuote) && <aside className="flex min-h-0 min-w-0 flex-col gap-1.5 rounded-xl border bg-card p-2 shadow-sm">
        {userMode && shownOnce && !preview ? <div className="flex flex-col gap-3 py-8">
          {askName && <CustomerNameGate initial={cust.name} onCancel={() => setAskName(false)} onDone={async (name) => { setCust((c) => ({ ...c, name })); await ensureCustomerQuote(name); setAskName(false); setOpenAfterSave(true); }} />}
          {(customerMode || smsPhone !== null) &&           <button type="button" onClick={() => { if (customerMode && !(cQuote && cQuote.sig === chosenSig && cust.name.trim())) { setAskName(true); return; } void generate(chosen, true); }} disabled={busy} className="rounded-xl bg-primary px-3 py-3 text-sm font-bold text-primary-foreground disabled:opacity-50">{busy ? "جارٍ الإنشاء..." : "عرض السعر"}</button>}
          {msg && <p role="status" className="text-center text-xs font-semibold text-primary">{msg}</p>}
          <UserReports manual={manualSys} pw={pw} ensureQuote={customerMode ? ensureCustomerQuote : undefined} presetName={cust.name} gate={!customerMode && smsPhone === null ? <PhoneGate onDone={(ph) => { smsSent.phone = null; setSmsPhone(ph); }} onSkip={customerMode ? undefined : () => setSmsPhone("")} /> : undefined} customerMode={customerMode} smsPhone={smsPhone} quotePdf={async () => { const src = orderLines(chosen, catOfLine); const saved = await ensureTeamQuote(src); return Uint8Array.from(atob(await quotePdfBase64(saved?.quote_no ?? no ?? "ACTES-Q-" + Date.now().toString().slice(-6), cust, src, qNotes)), (ch) => ch.charCodeAt(0)); }} lines={chosen.map((l) => ({ key: l.key, name: l.name, qty: l.qty, price: l.price, category: catOfKey(l.key), specs: l.specs }))} total={total} dailyKwh={reportDaily} loads={reportLoads} city={cust.city} customer={cust.name} />
          {(customerMode || smsPhone !== null) && <button type="button" onClick={startOver} className="rounded-xl border px-3 py-3 text-sm font-bold">الرجوع للبداية</button>}
        </div> : <>
        {!userMode && <select value={custId ?? ""} onChange={(e) => pickCustomer(e.target.value)} className="rounded-md border bg-background px-2 py-1 text-xs">
          <option value="">— العميل: جديد / بدون —</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name || c.phone} {c.name ? `(${c.phone})` : ""}</option>)}
        </select>}
        <div className="grid grid-cols-3 gap-1">
          <input value={cust.name} onChange={(e) => setCust({ ...cust, name: e.target.value })} placeholder="الاسم" className="min-w-0 rounded-md border bg-background px-1.5 py-1 text-xs" />
          <input value={cust.city} onChange={(e) => setCust({ ...cust, city: e.target.value })} placeholder="المدينة" className="min-w-0 rounded-md border bg-background px-1.5 py-1 text-xs" />
          <input dir="ltr" value={cust.phone} onChange={(e) => setCust({ ...cust, phone: e.target.value })} placeholder="الهاتف" className="min-w-0 rounded-md border bg-background px-1.5 py-1 text-xs" />
        </div>
        {userMode && <div className="py-2 text-center"><div className="text-sm font-bold">عرض السعر</div>{presetTitle && <div className="text-xs text-muted-foreground">{presetTitle}</div>}</div>}
        {!userMode && editNote && chosen.length > 0 && <p className="rounded-md bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary">تقدر تعدّل هذا العرض قبل الحفظ أو الإرسال — التعديل على هذه النسخة فقط، والمنظومة الجاهزة وقائمة الأصناف لا تتغير. لإضافة صنف اختره من الجداول.</p>}
        {!userMode && <><h3 ref={chosenRef} className="flex items-center justify-between text-sm font-bold">الأصناف المختارة <span className="rounded-full bg-primary px-2 text-xs text-primary-foreground">{chosen.length}</span></h3>
        <ul className="min-h-40 flex-1 space-y-1 overflow-y-auto">
          {chosen.length === 0 && <li className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">اضغط على أي صنف من الجداول لإضافته</li>}
          {chosen.map((l) => (
            <li key={l.key} className="flex items-center gap-2 rounded-md bg-muted/50 px-2 py-1 text-xs animate-in fade-in slide-in-from-left-2">
              <div className="min-w-0 flex-1"><div className="font-semibold">{l.name}{l.auto && <span className="mr-1 rounded bg-primary/15 px-1 text-[9px] font-bold text-primary">تلقائي</span>}</div>{l.specs.length > 0 && <ul className="my-0.5 space-y-0.5 border-r-2 border-primary/40 pr-1.5 text-[10px] leading-snug text-muted-foreground">{l.specs.map((s, i) => { const k = s.indexOf(":"); return <li key={i}>{k > 0 && k < 60 ? <><b className="text-foreground">{s.slice(0, k + 1)}</b>{s.slice(k + 1)}</> : s}</li>; })}</ul>}<div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                <button type="button" aria-label="إنقاص" onClick={() => setQty(l.key, l.qty - 1)} className="rounded bg-card p-0.5"><Minus className="h-3 w-3" /></button>
                <input type="number" min={1} value={l.qty} onChange={(e) => setQty(l.key, Number(e.target.value))} className="w-11 rounded border bg-background px-1 text-center font-bold" />
                <button type="button" aria-label="زيادة" onClick={() => setQty(l.key, l.qty + 1)} className="rounded bg-card p-0.5"><Plus className="h-3 w-3" /></button>
                <span>×</span>
                <input type="number" min={0} step="0.01" value={l.price} onChange={(e) => setPriceLocal(l.key, Number(e.target.value))} className="w-16 rounded border bg-background px-1 text-center" aria-label="السعر لهذا العرض" />
                <span>$ {l.unit ? `/ ${l.unit}` : ""}</span>
                {catOfKey(l.key) && <button type="button" onClick={() => setSwapKey(swapKey === l.key ? null : l.key)} className="rounded border border-primary/40 px-1.5 font-semibold text-primary">تغيير</button>}
              </div>
              {swapKey === l.key && (
                <div className="mt-1 max-h-40 space-y-0.5 overflow-y-auto rounded border bg-card p-1">
                  {(byCat[catOfKey(l.key) ?? ""] ?? []).filter((r) => r.key !== l.key).map((r) => (
                    <button key={r.key} type="button" onClick={() => { swapLine(l.key, r); setSwapKey(null); }} className="block w-full rounded px-1 py-0.5 text-right hover:bg-muted">{r.name} <b className="text-primary">{usd(Number(r.price ?? 0))}</b></button>))}
                </div>)}
              </div>
              <b className="text-primary">{usd(l.qty * l.price)}</b>
              <button onClick={() => remove(l.key)} className="rounded p-0.5 text-destructive hover:bg-destructive/10"><Trash2 className="h-3.5 w-3.5" /></button>
            </li>))}
        </ul>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="ملاحظات على العرض (اختياري)" className="rounded-md border bg-background px-2 py-1 text-xs" /></>}
        <div className="flex items-center justify-between rounded-lg bg-ink px-3 py-1.5 text-ink-foreground">
          <span className="text-xs">الإجمالي</span><span className="text-base font-extrabold text-primary">{usd(total)}</span>
        </div>
        {!userMode && F.mode === "eq" && chosen.length > 0 && <button type="button" onClick={() => setShowEqD(true)} className="rounded-md border border-primary/50 py-1 text-xs font-bold text-primary hover:bg-primary/10">التفاصيل — كيف حُسب كل صنف</button>}
        {showEqD && <EquationDetails lines={chosen} items={items as EqItem[]} need={reportDaily} nightPct={effectiveNightPct} loadKw={Number(loadKw) > 0 ? Number(loadKw) : null} onClose={() => setShowEqD(false)} />}
        {(() => { const w = acPanelWarning(chosen, items as EqItem[], F); return w ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-center text-xs font-semibold text-destructive">{w}</p> : null; })()}
        {msg && <p className="text-center text-xs font-semibold text-primary">{msg}</p>}
        <div className="grid grid-cols-2 gap-1.5">
          <button onClick={() => generate()} disabled={busy} className="flex items-center justify-center gap-1 rounded-md bg-primary py-1.5 text-xs font-bold text-primary-foreground shadow transition hover:opacity-90 disabled:opacity-50"><Printer className="h-3.5 w-3.5" />{busy && !share ? "جارٍ الإنشاء..." : "إنشاء عرض السعر"}</button>
          <button onClick={() => (chosen.length ? setShare(true) : setMsg("اختر صنفا واحدا على الأقل"))} disabled={busy} className="flex items-center justify-center gap-1 rounded-md bg-ink py-1.5 text-xs font-bold text-ink-foreground transition hover:opacity-90 disabled:opacity-50"><Share2 className="h-3.5 w-3.5" />{busy && share ? "جارٍ الإرسال..." : "مشاركة مع عميل"}</button>
        </div>
        {share && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4" onClick={() => !busy && setShare(false)}>
            <div className="flex max-h-[80vh] w-full max-w-md flex-col gap-2 rounded-xl bg-card p-3 shadow-xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between"><b>إرسال عرض السعر PDF إلى</b><button onClick={() => setShare(false)}><X className="h-4 w-4" /></button></div>
              <form onSubmit={(e) => { e.preventDefault(); void (userMode ? openWhatsApp() : shareToPhone()); }} className="flex gap-1.5 rounded-lg border-2 border-primary/40 p-2">
                <input dir="ltr" value={sharePhone} onChange={(e) => setSharePhone(e.target.value.replace(/[^\d+]/g, ""))} inputMode="tel" placeholder="رقم واتساب مثل 77XXXXXXX" className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm" />
                <button type="submit" disabled={busy} className="rounded-md bg-primary px-3 text-sm font-bold text-primary-foreground disabled:opacity-50">إرسال</button>
              </form>
              <button type="button" disabled={busy} onClick={() => void openWhatsApp()} className="flex items-center justify-center gap-1.5 rounded-lg bg-primary py-2 text-sm font-bold text-primary-foreground disabled:opacity-50">إرسال ملف PDF عبر واتساب (بدون قيود)</button>
              {!userMode && <>
              <p className="text-center text-[11px] text-muted-foreground">أو اختر من المحادثات</p>
              <input value={shareQ} onChange={(e) => setShareQ(e.target.value)} placeholder="بحث بالاسم أو الرقم" className="rounded-lg border bg-background px-3 py-2 text-sm" />
              <div className="min-h-0 flex-1 overflow-y-auto">
                {customers.filter((c) => !shareQ || ((c.name ?? "") + c.phone).includes(shareQ)).map((c) => (
                  <button key={c.id} disabled={busy} onClick={() => doShare(c.id)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-right text-sm hover:bg-muted disabled:opacity-50">
                    <span className="font-semibold">{c.name || "بدون اسم"}</span><span dir="ltr" className="text-xs text-muted-foreground">{c.phone}</span>
                  </button>))}
              </div>
              </>}
              {busy && <p className="text-center text-xs text-primary">جارٍ إنشاء الملف وإرساله...</p>}
            </div>
          </div>
        )}
        {preview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-2 animate-in fade-in" onClick={closePreview}>
            <div className="flex h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-card shadow-2xl animate-in zoom-in-95" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-2 border-b p-2">
                <b className="flex-1 truncate text-sm">{preview.name}</b>
                {!userMode && <button onClick={download} className="flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"><Download className="h-4 w-4" />حفظ PDF</button>}
                <button onClick={closePreview} className="rounded-md p-1.5 hover:bg-muted"><X className="h-4 w-4" /></button>
              </div>
              <iframe title="معاينة عرض السعر" srcDoc={preview.html} className="min-h-0 w-full flex-1 bg-background" />
              {userMode ? <FileActions blob={previewPdf} name={preview.name} error={previewErr} /> : <div className="grid grid-cols-3 gap-2 border-t p-2">
                <button onClick={download} className="flex items-center justify-center gap-1 rounded-md bg-primary py-2 text-sm font-bold text-primary-foreground"><Download className="h-4 w-4" />حفظ PDF</button>
                <button onClick={printIt} className="flex items-center justify-center gap-1 rounded-md bg-muted py-2 text-sm font-bold"><Printer className="h-4 w-4" />طباعة</button>
                <button onClick={() => { setPreview(null); setShare(true); }} className="flex items-center justify-center gap-1 rounded-md bg-ink py-2 text-sm font-bold text-ink-foreground"><Share2 className="h-4 w-4" />إرسال</button>
              </div>}
            </div>
          </div>
        )}
        {generated && !userMode && (
          <button onClick={doSave} disabled={busy} className="flex items-center justify-center gap-1 rounded-md border-2 border-primary py-1 text-xs font-bold text-primary transition hover:bg-primary/10 disabled:opacity-50 animate-in fade-in"><Save className="h-3.5 w-3.5" />{busy ? "جارٍ الحفظ..." : "حفظ عرض السعر"}</button>
        )}
        </>}
      </aside>}
    </div>
  );
}
