export type PvLimits = { vdc: number; min: number; max: number; amps: number[]; isc: number[]; inputs: number[] };
export type StringInput = { panels: number; maxPer: number; minPer?: number; inverters?: number; capacities?: number[]; maxPanelsPerInverter?: number; equalLengths?: boolean };
export type StringPlan = { per: number; strings: number; lengths: number[]; connections: { inverter: number; mppt: number; panels: number }[]; valid: boolean; reason: string };

// Pure, self-contained implementation: the very same function is embedded in n8n.
// Different series lengths are NEVER paralleled on one MPPT. Unused MPPTs are allowed.
export function allocateStrings(input: StringInput): StringPlan {
  const { panels } = input;
  const units = Math.max(1, Math.ceil(input.inverters ?? 1));
  const maxPer = Math.floor(input.maxPer), minPer = Math.max(1, Math.ceil(input.minPer ?? 1));
  const bad = (reason: string): StringPlan => ({ per: 0, strings: 0, lengths: [], connections: [], valid: false, reason });
  if (!Number.isInteger(panels) || panels < 1 || maxPer < minPer || panels < units * minPer) return bad("لا يوجد توزيع داخل حدود الجهد وعدد الإنفرترات");
  if (input.equalLengths) {
    const capacities = input.capacities?.map((v) => Math.max(0, Math.floor(v)));
    const capacity = capacities?.reduce((a, b) => a + b, 0) ?? panels;
    for (let strings = Math.max(units, Math.ceil(panels / maxPer)); strings <= Math.min(capacity * units, Math.floor(panels / minPer)); strings++) {
      if (panels % strings) continue;
      const per = panels / strings;
      const most = Math.ceil(strings / units);
      if (most > capacity || most * per > (input.maxPanelsPerInverter ?? panels)) continue;
      const connections: StringPlan["connections"] = [];
      for (let u = 0; u < units; u++) {
        let left = Math.floor(strings / units) + (u < strings % units ? 1 : 0);
        const slots = capacities ?? Array.from({ length: left }, () => 1);
        for (let m = 0; m < slots.length && left; m++) {
          const count = Math.min(left, slots[m] ?? 0);
          for (let j = 0; j < count; j++) connections.push({ inverter: u + 1, mppt: m + 1, panels: per });
          left -= count;
        }
      }
      return { per, strings, lengths: connections.map((c) => c.panels), connections, valid: true, reason: "" };
    }
    return bad("لا يوجد توزيع متساوٍ داخل حدود الإنفرتر");
  }
  if (!input.capacities) {
    const strings = Math.max(units, Math.ceil(panels / maxPer));
    const low = Math.floor(panels / strings), extra = panels % strings;
    if (low < minPer) return bad("جهد الاسترنق أقل من الحد الأدنى للمنظم");
    const lengths = Array.from({ length: strings }, (_, i) => low + (i < extra ? 1 : 0));
    return { per: Math.max(...lengths), strings, lengths, connections: lengths.map((p, i) => ({ inverter: i % units + 1, mppt: Math.floor(i / units) + 1, panels: p })), valid: true, reason: "" };
  }
  const capacities = input.capacities.map((v) => Math.max(0, Math.floor(v)));
  const capacity = capacities.reduce((a, b) => a + b, 0);
  const capPanels = Math.min(panels, Math.floor(input.maxPanelsPerInverter ?? panels), capacity * maxPer);
  if (!capacity || panels > capPanels * units) return bad("عدد المداخل أو تيار المنظمات أو قدرة دخل الألواح لا يكفي");
  type Connection = { mppt: number; panels: number };
  const layouts = new Map<number, Connection[]>();
  for (let p = minPer; p <= capPanels; p++) {
    for (let n = Math.ceil(p / maxPer); n <= Math.min(capacity, Math.floor(p / minPer)); n++) {
      const lo = Math.floor(p / n), hiCount = p % n;
      // Partition the two series-length groups over real trackers, preserving current limits.
      const place = (index: number, high: number, low: number): Connection[] | null => {
        if (!high && !low) return [];
        if (index >= capacities.length) return null;
        const cap = capacities[index] ?? 0;
        const remaining = capacities.slice(index + 1).reduce((a, b) => a + b, 0);
        for (const group of [1, 0]) {
          const count = Math.min(cap, group ? high : low);
          if (!count || high + low - count > remaining) continue;
          const rest = place(index + 1, high - (group ? count : 0), low - (group ? 0 : count));
          if (rest) return [...Array.from({ length: count }, () => ({ mppt: index + 1, panels: lo + group })), ...rest];
        }
        return high + low <= remaining ? place(index + 1, high, low) : null;
      };
      const connections = place(0, hiCount, n - hiCount);
      if (connections) { layouts.set(p, connections); break; }
    }
  }
  type State = { count: number; balance: number; parts: number[] };
  let dp = new Map<number, State>([[0, { count: 0, balance: 0, parts: [] }]]);
  for (let u = 0; u < units; u++) {
    const next = new Map<number, State>();
    for (const [total, state] of dp) {
      for (const [p, layout] of layouts) {
        const sum = total + p;
        if (sum > panels || sum + (units - u - 1) * minPer > panels || sum + (units - u - 1) * capPanels < panels) continue;
        const count = state.count + layout.length, balance = state.balance + (p - panels / units) ** 2;
        const old = next.get(sum);
        if (!old || count < old.count || count === old.count && balance < old.balance) next.set(sum, { count, balance, parts: [...state.parts, p] });
      }
    }
    dp = next;
  }
  const result = dp.get(panels);
  if (!result) return bad("لا يوجد توزيع صالح: راجع الجهد والتيار والمداخل أو غيّر الإنفرتر");
  const connections = result.parts.flatMap((p, i) => (layouts.get(p) ?? []).map((x) => ({ ...x, inverter: i + 1 })));
  const lengths = connections.map((x) => x.panels);
  return { per: Math.max(...lengths), strings: lengths.length, lengths, connections, valid: true, reason: "" };
}

export const layoutText = (lengths: number[]) => [...new Set(lengths)].sort((a, b) => b - a).map((p) => `${lengths.filter((n) => n === p).length} × ${p}`).join(" + ");