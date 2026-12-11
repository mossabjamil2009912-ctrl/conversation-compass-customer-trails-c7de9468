// Quote-derived SLD values; calculated design currents are not live measurements.
import { F, electricalLayout, inverterBatVoltageRange, type Formulas } from "@/lib/formulas";
import { design, cable } from "@/lib/sld-calc";
import type { SystemSpec } from "@/lib/pvsyst-calc";
import type { ReportItems, QuoteLine } from "@/lib/report-items";

export const compact = (n: number) => String(Math.round(n * 100) / 100);
const numbers = (s: string) => (s.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const specValue = (specs: string[], re: RegExp) => specs.find((s) => re.test(s)) ?? "";
// Cable size from a quote line name: "3×10" (cores×mm²) or "2.5*2" (either order); cores = the smaller integer.
export function cableSection(name: string): { cores: number; mm2: number } | undefined {
  const m = name.match(/(\d+(?:\.\d+)?)\s*[×x*]\s*(\d+(?:\.\d+)?)/i);
  if (m) {
    const a = Number(m[1]), b = Number(m[2]);
    const aCore = Number.isInteger(a) && (a <= b || !Number.isInteger(b));
    return aCore ? { cores: a, mm2: b } : { cores: b, mm2: a };
  }
  const single = name.match(/مفرد\s*(\d+(?:\.\d+)?)\s*مم|(\d+(?:\.\d+)?)\s*(?:مم|mm)/i);
  return single ? { cores: 1, mm2: Number(single[1] ?? single[2]) } : undefined;
}
// Only three cables are labelled on the SLD (owner's choice): PV→DC board, inverter→EPS board, earthing sub/main.
export function sldCables(equipment: QuoteLine[], pvAmps: number, acAmps: number, three: boolean) {
  const fmt = (kind: string, c: { cores: number; mm2: number }, calc = false) => `${kind} ${c.cores}×${compact(c.mm2)} mm²${calc ? " ~" : ""}`;
  const pvLine = equipment.find((l) => l.category === "cables" && /DC|1500|مفرد|مجلفن/i.test(l.name) && cableSection(l.name));
  const acLine = equipment.find((l) => l.category === "ac_cables" && cableSection(l.name));
  const gnd = equipment.filter((l) => l.category === "grounding" && /كابل|cable/i.test(l.name)).map((l) => cableSection(l.name)).filter((c): c is { cores: number; mm2: number } => !!c).sort((a, b) => a.mm2 - b.mm2);
  return {
    pv: pvLine ? fmt("PV", cableSection(pvLine.name)!) : fmt("PV", { cores: 1, mm2: Math.max(6, cable(pvAmps)) }, true),
    eps: acLine ? fmt("AC", cableSection(acLine.name)!) : fmt("AC", { cores: three ? 4 : 3, mm2: cable(acAmps) }, true),
    peSub: gnd.length > 1 ? fmt("PE", gnd[0]!) : undefined,
    peMain: gnd.length ? fmt("PE", gnd[gnd.length - 1]!) : undefined,
  };
}
// Electrical ratings are catalog values, not sizing assumptions; a bank voltage needs a known connection.
export function batteryElectrical(items: ReportItems, hv: boolean) {
  const battery = items.battery;
  const specs = battery?.specs ?? [];
  const positive = (value: number | undefined) => value && value > 0 ? value : undefined;
  const nominal = positive(numbers(specValue(specs, /فولتية البطارية|Nominal.*voltage/i))[0]);
  // HV: modules in one rack (one controller) are in series, racks are in parallel; LV modules are all in parallel.
  const count = battery && Number.isInteger(battery.qty) && battery.qty > 0 ? battery.qty : undefined;
  const controllers: Record<string, string> = {
    BAT_HITHIUM_16K_HV: "ctrl_hithium_hv16", BAT_PYLON_M1D_18K: "CTRL_M1D",
    BAT_PYLON_M1_4_74K: "CTRL_M1C", BAT_PYLON_M5_15_68K: "CTRL_M5",
    BAT_PYLON_REEFMAGIC_7_5K: "CTRL_REEFMAGIC",
  };
  const controller = controllers[battery?.key ?? ""];
  const racks = controller ? (items.equipment ?? []).filter((l) => l.key === controller && l.qty > 0).reduce((n, l) => n + l.qty, 0) : 0;
  const hvRacks = hv && count && racks > 0 && racks <= count ? racks : undefined;
  // Modules spread as evenly as possible: the first (count % racks) racks hold one more.
  const perRack = hvRacks && count ? [Math.ceil(count / hvRacks), Math.floor(count / hvRacks)] : undefined;
  const cleanV = (v: number | undefined) => v == null ? undefined : Math.round(v * 100) / 100;
  const bankV = cleanV(nominal && count ? (!hv ? nominal : perRack ? nominal * perRack[1]! : undefined) : undefined);
  const bankVMax = cleanV(nominal && perRack ? nominal * perRack[0]! : bankV);
  const parallel = hv ? hvRacks : count;
  const dod = positive(numbers(specValue(specs, /عمق التفريغ|\bDoD\b/i))[0]);
  const rate = positive(Number(specValue(specs, /القدرة على التفريغ|discharge.*rate|C.?rate/i).match(/(\d+(?:\.\d+)?)\s*C\b/i)?.[1] ?? 0));
  const continuous = specValue(specs, /تيار.*(?:الشحن|charge).*(?:التفريغ|discharge)/i);
  const continuousPart = continuous.split(/؛|;|الحد الأقصى|maximum|max\b/i)[0] ?? "";
  const chargeA = positive(numbers(continuousPart)[0]);
  const dischargeA = positive(Number(continuousPart.match(/\d+(?:\.\d+)?\s*\/\s*(\d+(?:\.\d+)?)/)?.[1] ?? 0)) ?? chargeA;
  const maxLine = specValue(specs, /اعلى تيار|أعلى تيار|الحد الأقصى.*تيار|تيار.*الحد الأقصى|maximum.*current|max.*current/i);
  const maxA = positive(numbers(maxLine.split(/الحد الأقصى|maximum|max\b/i).at(-1) ?? "")[0]);
  const ahLine = specValue(specs, /أمبير\s*ساعة|امبير\s*ساعة|\bAh\b/i);
  const explicitAh = positive(Number(ahLine.match(/(\d+(?:\.\d+)?)\s*(?:أمبير\s*ساعة|امبير\s*ساعة|Ah\b)/i)?.[1] ?? 0));
  const kwhLine = specValue(specs, /سعة البطارية|Nominal.*energy|Capacity/i);
  const modKwh = positive(Number(kwhLine.match(/(\d+(?:\.\d+)?)\s*(?:كيلو|kWh\b)/i)?.[1] ?? 0));
  const moduleAh = explicitAh ?? (nominal && modKwh ? Math.round((modKwh * 1000) / nominal) : undefined);
  const bankAh = moduleAh && parallel ? Math.round(moduleAh * parallel * 100) / 100 : undefined;
  return { nominal, bankV, bankVMax, count, racks: hvRacks, perRack, parallel, moduleAh, bankAh, dod: dod && dod <= 100 ? dod : undefined, rate, chargeA, dischargeA, maxA };
}
export function sldData(spec: SystemSpec, items: ReportItems, f: Formulas = F) {
  const d = design(spec, items.battery?.qty);
  const key = items.inverter?.key ?? "";
  const limits = f.pvLimits[key];
  const hv = /_HV$/.test(key);
  const plan = electricalLayout(spec.panels, hv ? "hv" : spec.three, spec.invCount, f, key, spec.panelW ?? f.panelW);
  const small = spec.panelW === 595;
  const panelImp = small ? 13.83 : f.panelImp;
  const panelVoc = small ? 51.81 : f.panelVoc;
  const panelVmp = small ? 43.02 : f.panelVmp;
  const tracks = limits ? Array.from({ length: spec.invCount }, (_, unit) => limits.amps.map((max, mppt) => {
    const connections = plan.connections.filter((c) => c.inverter === unit + 1 && c.mppt === mppt + 1);
    return { unit: unit + 1, mppt: mppt + 1, strings: connections.length, amps: connections.length * panelImp, max, lengths: connections.map((c) => c.panels) };
  })).flat() : [];
  const maxPv = f.pvMax[key] ? f.pvMax[key] * spec.invCount : undefined;
  const invSpecs = items.inverter?.specs ?? [];
  const invBatRange = hv ? inverterBatVoltageRange(key, invSpecs) : null;
  const battery = batteryElectrical(items, hv);
  const batV = battery.bankV;
  const batCurrent = batV ? spec.kw * spec.invCount * 1000 / batV : undefined;
  const invBatMax = numbers(specValue(invSpecs, /الحد الأقصى لتيار الشحن|Max.*(?:charge|discharge).*current/i))[0];
  const equipment = (items.equipment ?? []).filter((l) => l.qty > 0);
  const has = (l: QuoteLine, re: RegExp) => re.test([l.name, ...(l.specs ?? [])].join(" "));
  const dc = equipment.filter((l) => l.category === "dc_boxes");
  // Combiner panels collect inverter outputs to the loads, so they belong to the EPS Backup Board, not AC Protection.
  const isCombiner = (l: QuoteLine) => l.category === "combiner_panels" || /لوحة تجميع|combiner/i.test(l.name);
  const combiners = equipment.filter(isCombiner);
  const isGrid = (l: QuoteLine) => l.category === "grid_panels" || /Protection Grid/i.test(l.name);
  const grids = equipment.filter(isGrid);
  const ac = equipment.filter((l) => !isCombiner(l) && !isGrid(l) && (/لوحة حماية|حماية كهرباء|AC.*(?:board|panel)/i.test(l.name) || /^(ac_panel|ac_panels)$/.test(l.category ?? "")));
  const spds = equipment.filter((l) => l.category !== "lightning" && l.category !== "grid_panels" && has(l, /\bSPD\b|surge|مانع(?:ات)?\s*(?:ال)?صواعق/i));
  const spdDc = spds.filter((l) => l.category === "dc_boxes" || has(l, /\bDC\b|تيار مستمر/i));
  const spdAc = spds.filter((l) => !spdDc.includes(l) && has(l, /\bAC\b|تيار متردد/i));
  const rcds = equipment.filter((l) => has(l, /\b(?:RCD|RCCB|ELCB)\b|تفاضلي/i));
  const dcCapacity = dc.reduce((a, l) => a + l.qty * (numbers(specValue(l.specs ?? [], /عدد المجموعات|خط دخول|inputs/i))[0] ?? 0), 0);
  const rating = (ls: QuoteLine[], re: RegExp) => [...new Set(ls.flatMap((l) => (l.specs ?? []).filter((s) => re.test(s))))];
  const dcRatings = rating(dc, /\bMCB\b|\bMCCB\b/i);
  const acRatings = rating(ac, /\bMCB\b|\bMCCB\b|\b\d+\s*A\b/i);
  const ascii = (s: string) => s.replace(/[^\x20-\x7e]/g, " ").replace(/\s+/g, " ").trim();
  const protection = (ls: QuoteLine[], label: string) => ls.map((l) => `${label}: ${compact(l.qty)} x ${ascii((l.specs ?? []).find((s) => /\b(?:SPD|RCD|RCCB|ELCB)\b/i.test(s)) ?? l.name) || "—"}`);
  const compare = (a: number, b: number | undefined, unit = "") => `${compact(a)}/${b && b > 0 ? compact(b) : "—"}${unit ? " " + unit : ""}`;
  const worst = tracks.filter((t) => t.strings).sort((a, b) => b.amps / b.max - a.amps / a.max)[0];
  const acV = spec.three ? 400 : f.acSingleV;
  const acI = spec.kw * spec.invCount * 1000 / (spec.three ? Math.sqrt(3) * acV : acV);
  const inverterRows = [items.inverter?.model ?? "—", `${spec.invCount} x ${spec.kw} kW`, `PV: ${compare(d.kwp, maxPv, "kWp")}`, `MPPT: ${tracks.filter((t) => t.strings).length}/${tracks.length || "—"}`, `Str: ${plan.strings}/${limits ? limits.inputs.reduce((a, b) => a + b, 0) * spec.invCount : "—"}`, `Voc: ${compare(plan.per * panelVoc, limits?.vdc, "V")}`, ...(worst ? [`Imp: ${compare(worst.amps, worst.max, "A")} (Inv ${worst.unit} / MPPT ${worst.mppt})`] : []), `Iac~: ${compact(acI)} A @ ${acV} V`];
  const value = (n: number | undefined) => n ? compact(n) : "—";
  const batteryRows = [items.battery?.model ?? "—", `${d.batCount} x ${compact(d.batModule)} = ${compact(spec.batKwh)} kWh`,
    ...(hv && battery.racks && battery.perRack ? [`Racks: ${battery.racks} x ${battery.perRack[0] === battery.perRack[1] ? battery.perRack[0] : `(${battery.perRack[0]} / ${battery.perRack[1]})`}`] : []),
    hv ? `Vbat / Vrack: ${value(battery.nominal)} / ${battery.bankVMax && batV && battery.bankVMax !== batV ? `${compact(battery.bankVMax)}–${compact(batV)}` : value(batV)} V` : `Vbat: ${value(battery.nominal)} V`,
    ...(hv && invBatRange ? [`Vinv range: ${invBatRange.min}–${invBatRange.max} V`] : []),
    `DoD: ${value(battery.dod)}%`,
    ...(battery.rate ? [`C-rate: ${compact(battery.rate)}C`] : []),
    `Ichg / Idis: ${value(battery.chargeA)} / ${value(battery.dischargeA)} A${(battery.parallel ?? 0) > 1 && battery.chargeA ? ` (Total: ${compact(battery.chargeA * battery.parallel!)} / ${compact((battery.dischargeA ?? battery.chargeA) * battery.parallel!)} A)` : ""}`,
    ...(battery.maxA ? [`Imax: ${compact(battery.maxA)} A${(battery.parallel ?? 0) > 1 ? ` (Total: ${compact(battery.maxA * battery.parallel!)} A)` : ""}`] : []),
    ...(batCurrent ? [`Idc~: ${compare(batCurrent, invBatMax ? invBatMax * spec.invCount : undefined, "A")}`] : [])];
  const acRatingA = acRatings.map((s) => Number(s.match(/(\d+)\s*A\b/i)?.[1] ?? 0)).filter((n) => n > 0);
  const dcRatingA = dcRatings.map((s) => Number(s.match(/(\d+)\s*A\b/i)?.[1] ?? 0)).filter((n) => n > 0);
  const dcRows = [`Str: ${compare(plan.strings, dcCapacity || undefined)}`, ...(dcRatingA.length ? [`Imp: ${compare(panelImp, Math.min(...dcRatingA), "A")}`] : []), ...dcRatings.map((s) => ascii(s).replace(/^.*?(MCB|MCCB)/i, "$1")), ...protection(spdDc, "SPD")];
  // AC board breakers split by path: incoming (grid/generator → inverter) vs outgoing (inverter → loads = EPS).
  const outRe = /خروج|output|\bout\b/i;
  const acIn = acRatings.filter((s) => !outRe.test(s)), acOut = acRatings.filter((s) => outRe.test(s));
  const amps = (ls: string[]) => ls.map((s) => Number(s.match(/(\d+)\s*A\b/i)?.[1] ?? 0)).filter((n) => n > 0);
  const brk = (s: string) => ascii(s).replace(/^.*?(MCB|MCCB)/i, "$1");
  const inA = amps(acIn), outA = amps(acOut);
  const acRows = [`Iac~: ${compare(acI, inA.length ? Math.max(...inA) : acRatingA.length ? Math.max(...acRatingA) : undefined, "A")}`, ...acIn.map((s) => `In: ${brk(s)}`), ...protection(spdAc, "SPD"), ...protection(rcds, "RCD")];
  const gSpecs = grids.flatMap((l) => l.specs ?? []);
  const gMain = gSpecs.filter((s) => /رئيسي|main/i.test(s) && /MCCB|MCB/i.test(s));
  const gSub = gSpecs.filter((s) => /فرعي|branch|sub/i.test(s) && /MCCB|MCB/i.test(s)).map((s) => { const n = s.match(/عدد\s*\((\d+)\)/)?.[1]; return `Sub: ${brk(s).replace(/\s*عدد.*$/, "").trim()}${n ? ` (x${n})` : ""}`; });
  const gMainA = amps(gMain);
  const gridRows = grids.length ? [`Iac~: ${compare(acI, gMainA.length ? Math.max(...gMainA) : undefined, "A")}`, ...gMain.map((s) => `Main: ${brk(s)}`), ...gSub, ...gSpecs.filter((s) => /\bSPD\b/i.test(s)).map((s) => `SPD: ${ascii(s)}`)] : [];
  const cbSpecs = combiners.flatMap((l) => l.specs ?? []);
  const sub = cbSpecs.filter((s) => /فرعي|branch|sub/i.test(s) && /MCCB|MCB/i.test(s)).map((s) => { const n = s.match(/عدد\s*\((\d+)\)/)?.[1]; return `Sub: ${brk(s).replace(/\s*عدد.*$/, "").trim()}${n ? ` (x${n})` : ""}`; });
  const main = cbSpecs.filter((s) => /رئيسي|main/i.test(s) && /MCCB|MCB/i.test(s));
  const mainA = amps(main);
  const outMax = [...outA, ...mainA];
  const epsRows = acOut.length || combiners.length ? [`Iac~: ${compare(acI, outMax.length ? Math.max(...outMax) : undefined, "A")}`, ...acOut.map((s) => `Out: ${brk(s)}`), ...sub, ...main.map((s) => `Main: ${brk(s)}`)] : [];
  const minAcBreaker = acI * f.acSafety;
  const warnings: string[] = [];
  if (hv && invBatRange && batV) {
    if (batV < invBatRange.min - 1e-9) warnings.push(`BAT V LOW: ${compact(batV)}V < ${invBatRange.min}V min`);
    const vHigh = battery.bankVMax ?? batV;
    if (vHigh > invBatRange.max + 1e-9) warnings.push(`BAT V HIGH: ${compact(vHigh)}V > ${invBatRange.max}V max`);
  }
  const acBoardMax = inA.length ? Math.max(...inA) : acRatingA.length ? Math.max(...acRatingA) : 0;
  if (ac.length && acBoardMax > 0 && acBoardMax < minAcBreaker - 1e-9) warnings.push(`AC BREAKER LOW: ${acBoardMax}A < ${compact(minAcBreaker)}A req`);
  const combMainMax = mainA.length ? Math.max(...mainA) : 0;
  if (combiners.length && combMainMax > 0 && combMainMax < minAcBreaker - 1e-9) warnings.push(`MAIN BREAKER LOW: ${combMainMax}A < ${compact(minAcBreaker)}A req`);
  const gridMax = gMainA.length ? Math.max(...gMainA) : 0;
  if (grids.length && gridMax > 0 && gridMax < minAcBreaker - 1e-9) warnings.push(`GRID BREAKER LOW: ${gridMax}A < ${compact(minAcBreaker)}A req`);
  return { d, plan, tracks, panelImp, panelVoc, panelVmp, limits, maxPv, acI, minAcBreaker, invBatRange, warnings, batV, batCurrent, inverterRows, batteryRows, dcRows, acRows, epsRows, gridRows, dc, ac, combiners, grids, spdDc, spdAc, rcds, dcCapacity,
    inverterTitle: `${items.inverter?.brand || "PV"} Inverter (${spec.three ? "3PH" : "1PH"})`, batteryTitle: `BAT-${items.battery ? items.battery.brand || "—" : "None"}`,
    cables: sldCables(equipment, panelImp, acI, spec.three),
    grounded: equipment.some((l) => l.category === "grounding"), lightning: equipment.some((l) => l.category === "lightning"),
    meter: equipment.some((l) => has(l, /عداد|smart meter|\bCT\b/i)),
  };
}