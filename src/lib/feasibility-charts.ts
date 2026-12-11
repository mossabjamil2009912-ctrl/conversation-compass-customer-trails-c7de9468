// Executive SVG charts for the 4-page feasibility report (Pages 3 & 4).
import type { Feas } from "@/lib/feasibility-calc";
import type { DaySim } from "@/lib/feasibility-day";

const fmtK = (v: number) => {
  const k = Math.round(v / 1000);
  return `${k.toLocaleString("en-US")}k $`;
};

const niceMax = (v: number) => {
  if (v <= 0) return 100;
  const exp = 10 ** Math.floor(Math.log10(v));
  const norm = v / exp;
  const step = norm <= 1.5 ? 1.5 : norm <= 2 ? 2 : norm <= 3 ? 3 : norm <= 5 ? 5 : norm <= 6 ? 6 : 10;
  return step * exp;
};

/** Page 3 — 10-year cumulative cash flow bar + trendline chart with payback marker. */
export function cashFlowBarChart(f: Feas) {
  const W = 720, H = 225, P = { t: 18, r: 22, b: 30, l: 68 };
  const pts = [-f.capex, ...f.flow.slice(0, 10).map((y) => y.cumulative)];
  const maxV = Math.max(...pts, 1000);
  const minV = Math.min(...pts, 0);
  const range = Math.max(1, maxV - minV);
  const plotW = W - P.l - P.r, plotH = H - P.t - P.b;
  const Y = (v: number) => P.t + plotH * (1 - (v - minV) / range);
  const zeroY = Y(0);
  const step = plotW / pts.length;
  const barW = Math.min(34, step * 0.54);
  const cx = (i: number) => P.l + step * i + step / 2;

  const yTicks = [minV, 0, maxV / 2, maxV];
  const grid = yTicks
    .map((v) => {
      const y = Y(v);
      return `<line x1="${P.l}" y1="${y}" x2="${W - P.r}" y2="${y}" stroke="${v === 0 ? "#374151" : "#e5e7eb"}" stroke-width="${v === 0 ? 1.2 : 0.8}"/>` +
        `<text x="${P.l - 8}" y="${y + 3}" text-anchor="end" font-size="9" fill="#6b7280" direction="ltr" unicode-bidi="isolate">${fmtK(v)}</text>`;
    })
    .join("");

  const bars = pts
    .map((v, i) => {
      const yTop = v >= 0 ? Y(v) : zeroY;
      const h = Math.max(1, Math.abs(Y(v) - zeroY));
      const fill = v >= 0 ? "#1b8a4c" : "#c81e1e";
      return `<rect x="${cx(i) - barW / 2}" y="${yTop}" width="${barW}" height="${h}" rx="2" fill="${fill}"/>` +
        `<text x="${cx(i)}" y="${H - 12}" text-anchor="middle" font-size="9" fill="#4b5563">${i}</text>`;
    })
    .join("");

  const line = pts.map((v, i) => `${i === 0 ? "M" : "L"} ${cx(i)} ${Y(v)}`).join(" ");
  const pbY = f.paybackYears;
  const pbMark =
    pbY !== null && pbY <= 10
      ? (() => {
          const x = cx(0) + pbY * step;
          const mo = f.paybackMonths != null ? f.paybackMonths.toFixed(1) : (pbY * 12).toFixed(1);
          return `<line x1="${x}" y1="${P.t}" x2="${x}" y2="${H - P.b}" stroke="#166534" stroke-width="1.3" stroke-dasharray="4 3"/>` +
            `<text x="${Math.min(x + 6, W - 110)}" y="${P.t + 12}" font-size="9.5" font-weight="700" fill="#166534">Payback ${mo} mo</text>`;
        })()
      : "";

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" direction="ltr">
    ${grid}
    ${bars}
    <path d="${line}" fill="none" stroke="#111827" stroke-width="2"/>
    ${pbMark}
    <text x="${P.l + plotW / 2}" y="${H - 1}" text-anchor="middle" font-size="8.5" fill="#6b7280">Year</text>
  </svg>`;
}

function stepPath(vals: number[], X: (h: number) => number, Y: (v: number) => number) {
  const parts: string[] = [];
  for (let h = 0; h < 24; h++) {
    const v = vals[h]!;
    parts.push(`${h === 0 ? "M" : "L"} ${X(h)} ${Y(v)}`, `L ${X(h + 1)} ${Y(v)}`);
  }
  return parts.join(" ");
}

/** Page 4 — Section 07: 24-hour stacked load coverage (Solar + Battery + Generator + Load outline). */
export function coverage24Chart(d: DaySim) {
  const W = 720, H = 195, P = { t: 14, r: 16, b: 26, l: 48 };
  const plotW = W - P.l - P.r, plotH = H - P.t - P.b;
  const maxV = niceMax(Math.max(d.peakLoad, 10));
  const X = (h: number) => P.l + (plotW * h) / 24;
  const Y = (v: number) => P.t + plotH * (1 - v / maxV);
  const colW = plotW / 24;

  const yGrid = [0, 0.25, 0.5, 0.75, 1]
    .map((t) => {
      const v = maxV * t, y = Y(v);
      return `<line x1="${P.l}" y1="${y}" x2="${W - P.r}" y2="${y}" stroke="#e5e7eb" stroke-width="0.8"/>` +
        `<text x="${P.l - 6}" y="${y + 3}" text-anchor="end" font-size="9" fill="#6b7280">${Math.round(v)}</text>`;
    })
    .join("");

  const rects = Array.from({ length: 24 }, (_, h) => {
    const s = d.solarDirect[h]!, b = d.batUsed[h]!, g = d.genUsed[h]!;
    const x = X(h);
    const out: string[] = [];
    if (s > 0) out.push(`<rect x="${x}" y="${Y(s)}" width="${colW}" height="${Math.max(0, Y(0) - Y(s))}" fill="#f5a623"/>`);
    if (b > 0) out.push(`<rect x="${x}" y="${Y(s + b)}" width="${colW}" height="${Math.max(0, Y(s) - Y(s + b))}" fill="#2e8b57"/>`);
    if (g > 0) out.push(`<rect x="${x}" y="${Y(s + b + g)}" width="${colW}" height="${Math.max(0, Y(s + b) - Y(s + b + g))}" fill="#8b3a3a"/>`);
    return out.join("");
  }).join("");

  const xTicks = [0, 3, 6, 9, 12, 15, 18, 21]
    .map((h) => `<text x="${X(h)}" y="${H - 8}" text-anchor="middle" font-size="9" fill="#6b7280">${String(h).padStart(2, "0")}:00</text>`)
    .join("");

  return `<svg viewBox="0 0 ${W} ${H}" width="100%">
    ${yGrid}
    ${rects}
    <path d="${stepPath(d.load, X, Y)}" fill="none" stroke="#c81e1e" stroke-width="1.8"/>
    <line x1="${P.l}" y1="${Y(0)}" x2="${W - P.r}" y2="${Y(0)}" stroke="#9ca3af" stroke-width="1"/>
    ${xTicks}
  </svg>`;
}

/** Page 4 — Section 08: 24-hour Battery State of Charge (SOC %) with 10% DoD floor. */
export function socChart(d: DaySim) {
  const W = 720, H = 185, P = { t: 14, r: 16, b: 26, l: 48 };
  const plotW = W - P.l - P.r, plotH = H - P.t - P.b;
  const X = (h: number) => P.l + (plotW * h) / 24;
  const Y = (v: number) => P.t + plotH * (1 - v / 100);

  const yGrid = [0, 25, 50, 75, 100]
    .map((v) => {
      const y = Y(v);
      return `<line x1="${P.l}" y1="${y}" x2="${W - P.r}" y2="${y}" stroke="#e5e7eb" stroke-width="0.8"/>` +
        `<text x="${P.l - 6}" y="${y + 3}" text-anchor="end" font-size="9" fill="#6b7280">${v}%</text>`;
    })
    .join("");

  const linePts = d.soc.map((v, i) => `${i === 0 ? "M" : "L"} ${X(i)} ${Y(v)}`).join(" ");
  const areaPts = `${linePts} L ${X(24)} ${Y(0)} L ${X(0)} ${Y(0)} Z`;
  const dodY = Y(10);
  const xTicks = [0, 4, 8, 12, 16, 20]
    .map((h) => `<text x="${X(h)}" y="${H - 8}" text-anchor="middle" font-size="9" fill="#6b7280">${String(h).padStart(2, "0")}:00</text>`)
    .join("");

  return `<svg viewBox="0 0 ${W} ${H}" width="100%">
    ${yGrid}
    <path d="${areaPts}" fill="#15803d" fill-opacity="0.14"/>
    <path d="${linePts}" fill="none" stroke="#15803d" stroke-width="2"/>
    <line x1="${P.l}" y1="${dodY}" x2="${W - P.r}" y2="${dodY}" stroke="#8b3a3a" stroke-width="1.3" stroke-dasharray="4 3"/>
    <text x="${W - P.r - 4}" y="${dodY - 4}" text-anchor="end" font-size="8.5" font-weight="700" fill="#8b3a3a">10%</text>
    ${xTicks}
  </svg>`;
}

/** Page 4 — Section 09: Solar production vs Load with shaded charging surplus. */
export function pvVsLoadChart(d: DaySim) {
  const W = 720, H = 185, P = { t: 14, r: 16, b: 26, l: 48 };
  const plotW = W - P.l - P.r, plotH = H - P.t - P.b;
  const maxV = niceMax(Math.max(d.peakLoad, d.peakPv, 10));
  const X = (h: number) => P.l + (plotW * h) / 24;
  const Y = (v: number) => P.t + plotH * (1 - v / maxV);
  const colW = plotW / 24;

  const yGrid = [0, 0.25, 0.5, 0.75, 1]
    .map((t) => {
      const v = maxV * t, y = Y(v);
      return `<line x1="${P.l}" y1="${y}" x2="${W - P.r}" y2="${y}" stroke="#e5e7eb" stroke-width="0.8"/>` +
        `<text x="${P.l - 6}" y="${y + 3}" text-anchor="end" font-size="9" fill="#6b7280">${Math.round(v)}</text>`;
    })
    .join("");

  const surplusRects = Array.from({ length: 24 }, (_, h) => {
    const p = d.pv[h]!, l = d.load[h]!;
    if (p <= l) return "";
    return `<rect x="${X(h)}" y="${Y(p)}" width="${colW}" height="${Math.max(0, Y(l) - Y(p))}" fill="#2e8b57" fill-opacity="0.38"/>`;
  }).join("");

  const xTicks = [0, 3, 6, 9, 12, 15, 18, 21]
    .map((h) => `<text x="${X(h)}" y="${H - 8}" text-anchor="middle" font-size="9" fill="#6b7280">${String(h).padStart(2, "0")}:00</text>`)
    .join("");

  return `<svg viewBox="0 0 ${W} ${H}" width="100%">
    ${yGrid}
    ${surplusRects}
    <path d="${stepPath(d.pv, X, Y)}" fill="none" stroke="#f5a623" stroke-width="1.8"/>
    <path d="${stepPath(d.load, X, Y)}" fill="none" stroke="#c81e1e" stroke-width="1.8"/>
    <line x1="${P.l}" y1="${Y(0)}" x2="${W - P.r}" y2="${Y(0)}" stroke="#9ca3af" stroke-width="1"/>
    ${xTicks}
  </svg>`;
}