/** Convert display units only; preserve the original measured value and sign. */
export function stationValue(n: number | null | undefined, unit: string, digits = 2): { v: string; u: string } {
  if (n == null || !Number.isFinite(n)) return { v: "—", u: "" };
  const mega: Record<string, string> = { kW: "MW", kWh: "MWh", kWp: "MWp" };
  const converted = Math.abs(n) >= 1000 ? mega[unit] : undefined;
  return { v: (converted ? n / 1000 : n).toLocaleString("en", { maximumFractionDigits: converted ? 2 : digits }), u: converted ?? unit };
}
export function stationText(n: number | null | undefined, unit: string, digits = 2): string {
  const { v, u } = stationValue(n, unit, digits);
  return u ? `${v} ${u}` : v;
}
