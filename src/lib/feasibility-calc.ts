// Economic feasibility & environmental benefit of a quoted system (25-year cash flow) — same math as the ACTES reference app.
export const FEAS = {
  years: 25, degradation: 0.005, omPct: 0.01, discount: 0.06,
  dieselLPerKwh: 0.33, co2KgPerKwh: 0.75, dieselUsdPerL: 1.1, escalation: 0.02,
  batteryReplaceYear: 12, batteryReplacePct: 1,
};

export type FeasInput = {
  capex: number; annualKwh: number; dieselPrice?: number; escalation?: number; factor?: number;
  batteryCapex?: number; batteryReplaceYear?: number; batteryReplacePct?: number;
};
export type FeasYear = {
  year: number; kwh: number; dieselPrice: number; tariff: number; saving: number; om: number; replacement: number;
  net: number; cumulative: number; baselineCumulative: number; solarCumulative: number;
};

function batteryReplacement(i: FeasInput) {
  const year = i.batteryReplaceYear ?? FEAS.batteryReplaceYear;
  const pct = i.batteryReplacePct ?? FEAS.batteryReplacePct;
  const cap = i.batteryCapex ?? 0;
  const cost = cap > 0 && pct > 0 && year >= 1 && year <= FEAS.years ? Math.round(cap * pct) : 0;
  return { year: cost > 0 ? year : null, cost };
}

export function cashFlow(i: FeasInput): FeasYear[] {
  const esc = i.escalation ?? FEAS.escalation, f = i.factor ?? 1, om = i.capex * FEAS.omPct;
  const baseDiesel = i.dieselPrice ?? FEAS.dieselUsdPerL;
  const rep = batteryReplacement(i);
  const out: FeasYear[] = [];
  let cum = -i.capex, base = 0, solar = i.capex;
  for (let y = 1; y <= FEAS.years; y++) {
    const kwh = i.annualKwh * (1 - FEAS.degradation) ** (y - 1);
    const dieselPrice = baseDiesel * f * (1 + esc) ** (y - 1);
    const tariff = FEAS.dieselLPerKwh * dieselPrice;
    const replacement = rep.year === y ? rep.cost : 0;
    const saving = kwh * tariff, net = saving - om - replacement;
    cum += net; base += saving; solar += om + replacement;
    out.push({ year: y, kwh, dieselPrice, tariff, saving, om, replacement, net, cumulative: cum, baselineCumulative: base, solarCumulative: solar });
  }
  return out;
}

/** Years (fractional) until the cumulative balance turns positive; null if never within 25 years. */
export function payback(capex: number, flow: FeasYear[]): number | null {
  let prev = -capex;
  for (const y of flow) {
    if (prev < 0 && y.cumulative >= 0 && y.net > 0) return Math.round((y.year - 1 + Math.abs(prev) / y.net) * 10) / 10;
    prev = y.cumulative;
  }
  return null;
}

/** Months (fractional) until cumulative balance turns positive; null if never within 25 years. */
export function paybackMonths(capex: number, flow: FeasYear[]): number | null {
  let prev = -capex;
  for (const y of flow) {
    if (prev < 0 && y.cumulative >= 0 && y.net > 0) return Math.round((y.year - 1 + Math.abs(prev) / y.net) * 12 * 10) / 10;
    prev = y.cumulative;
  }
  return null;
}

export function feasibility(i: FeasInput) {
  const flow = cashFlow(i);
  const om = i.capex * FEAS.omPct;
  const rep = batteryReplacement(i);
  const dieselPrice = i.dieselPrice ?? FEAS.dieselUsdPerL;
  const tariffUsd = FEAS.dieselLPerKwh * dieselPrice;
  let pvCost = i.capex, pvKwh = 0;
  flow.forEach((y) => { const d = (1 + FEAS.discount) ** y.year; pvCost += (om + y.replacement) / d; pvKwh += y.kwh / d; });
  const lifetimeKwh = flow.reduce((a, y) => a + y.kwh, 0);
  const lifetimeNet = flow[flow.length - 1]!.cumulative;
  const annualSaving = i.annualKwh * tariffUsd * (i.factor ?? 1);
  const saving5y = flow.slice(0, 5).reduce((a, y) => a + y.saving, 0);
  const net5y = flow[4]!.cumulative;
  const co2PerYear = (i.annualKwh * FEAS.co2KgPerKwh) / 1000;
  const dieselL = i.annualKwh * FEAS.dieselLPerKwh;
  const scenarios = [
    { key: "low", label: "متحفظ", note: "سعر الديزل أقل 15% وبدون تصاعد", factor: 0.85, escalation: 0 },
    { key: "base", label: "أساسي", note: "سعر الديزل المعتمد وتصاعد 2%", factor: 1, escalation: i.escalation ?? FEAS.escalation },
    { key: "high", label: "مرتفع", note: "سعر الديزل أعلى 15% وتصاعد 4%", factor: 1.15, escalation: 0.04 },
  ].map((s) => { const f = cashFlow({ ...i, factor: s.factor, escalation: s.escalation }); return { ...s, dieselPrice: dieselPrice * s.factor, tariff: tariffUsd * s.factor, annualSaving: i.annualKwh * tariffUsd * s.factor, payback: payback(i.capex, f), lifetimeNet: f[f.length - 1]!.cumulative }; });
  const dieselScenarios = [0.7, 0.85, 1, 1.15, 1.3].map((factor) => {
    const f = cashFlow({ ...i, factor });
    return {
      factor,
      isBase: factor === 1,
      dieselPrice: dieselPrice * factor,
      annualSaving: i.annualKwh * tariffUsd * factor,
      paybackMonths: paybackMonths(i.capex, f),
      net5y: f[4]!.cumulative,
    };
  });
  return {
    flow, capex: i.capex, annualKwh: i.annualKwh, tariff: tariffUsd, escalation: i.escalation ?? FEAS.escalation, dieselPrice,
    batteryReplaceCost: rep.cost, batteryReplaceYear: rep.year,
    annualSaving, monthlySaving: annualSaving / 12,
    saving5y, net5y,
    paybackYears: payback(i.capex, flow), paybackMonths: paybackMonths(i.capex, flow), lifetimeNet, lifetimeKwh,
    lcoe: pvKwh > 0 ? pvCost / pvKwh : null, roi: i.capex > 0 ? Math.round((lifetimeNet / i.capex) * 100) : null, scenarios, dieselScenarios,
    env: {
      co2PerYear, co2Lifetime: (lifetimeKwh * FEAS.co2KgPerKwh) / 1000, dieselL, dieselCost: dieselL * dieselPrice,
      trees: Math.round((co2PerYear * 1000) / 21), oilBarrels: Math.round(co2PerYear / 0.43), carKm: Math.round((co2PerYear * 1000) / 0.17),
    },
  };
}
export type Feas = ReturnType<typeof feasibility>;
