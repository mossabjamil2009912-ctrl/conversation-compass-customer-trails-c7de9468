import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Home, UtilityPole, Fuel, Moon, Sun, Zap } from "lucide-react";
import logo from "@/assets/actes-logo.png";
import { batteryBand, flowDirection, flowDuration, flowNumber, flowSummary, isYemenNight, type FlowReadings } from "./station-utils";

import { stationText } from "./station-units";

type P = FlowReadings & { source?: string; state?: number | undefined; alarm?: { message: string; level: number } | undefined; alarmsKnown?: boolean | undefined };
const power = (v: number | null) => stationText(v == null ? null : Math.abs(v), "kW");

function BatteryGauge({ soc }: { soc: number | null }) {
  const band = batteryBand(soc);
  const fill = band === "unknown" ? 0 : Math.min(100, Math.max(0, soc ?? 0));
  return <svg viewBox="0 0 64 36" className={`flow-battery-gauge flow-soc-${band}`} aria-label={`شحن البطارية ${flowNumber(soc)}%`}>
    <rect x="4" y="5" width="53" height="26" rx="4" fill="var(--muted)" stroke="currentColor" strokeWidth="2" />
    <rect x="59" y="13" width="3" height="10" rx="1" fill="currentColor" />
    <rect x="8" y="9" width={45 * fill / 100} height="18" rx="2" fill="currentColor" opacity=".8" />
    {[19, 30, 41].map(x => <path key={x} d={`M${x} 9V27`} stroke="var(--card)" strokeWidth="2" />)}
  </svg>;
}
function PanelNode({ kw, night }: { kw: number | null; night: boolean }) {
  const active = kw != null && kw > 0;
  const strength = Math.min(1, Math.max(0, (kw ?? 0) / 200));
  return <div className={`flow-panel-art ${active ? "flow-panel-active" : ""}`} style={{ "--solar-glow-size": `${3 + strength * 7}px` } as CSSProperties}>
    <svg viewBox="0 0 64 36" aria-hidden="true"><path d="M11 4H53L60 28H4Z" fill="var(--flow-panel)" stroke="var(--flow-solar)" strokeWidth="1.5" />
      <path d="M24 4L21 28M40 4L43 28M8 12H56M6 20H58M25 28V33H39V28" fill="none" stroke="var(--card)" strokeWidth="1" opacity=".7" /></svg>
    {night && !active ? <Moon className="flow-sky-icon" /> : <Sun className="flow-sky-icon" />}
  </div>;
}
function InverterNode({ state, alarm, alarmsKnown }: Pick<P, "state" | "alarm" | "alarmsKnown">) {
  const tone = alarm ? alarm.level >= 3 ? "low" : "warning" : state === 3 ? "warning" : state === 1 && alarmsKnown ? "good" : "unknown";
  const label = alarm || state === 3 ? "تنبيه تشغيلي" : state === 2 ? "غير متصلة" : tone === "good" ? "يعمل" : "—";
  return <div className="flow-inverter-art">
    <div className="flow-device-top"><span className={`flow-led flow-soc-${tone}`} /><span className="flow-device-vents">≡ ≡ ≡</span></div>
    <span className="logo-fx"><img src={logo} alt="ACTES" className="flow-device-logo" /></span>
    <span className="flow-node-label">الإنفرتر</span><span className={`flow-device-status flow-soc-${tone}`}>{label}</span>
  </div>;
}

export function PowerFlow({ state, alarm, alarmsKnown, source = "SolisCloud", ...r }: P) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);
  const night = now != null && isYemenNight(now);
  const summary = flowSummary(r);
  const genVisible = r.genKw != null && Number.isFinite(r.genKw);
  const lines = [
    { k: "solar" as const, d: "M210 106V178", v: r.pvKw },
    { k: "load" as const, d: "M268 228H316", v: r.loadKw },
    { k: "grid" as const, d: "M104 228H152", v: r.gridKw },
    { k: "battery" as const, d: "M210 278V348", v: r.batteryKw },
    ...(genVisible ? [{ k: "gen" as const, d: "M52 348V332Q52 318 68 318H154Q172 318 172 300V278", v: r.genKw }] : []),
  ];
  const node = (x: number, y: number, label: string, value: number | null, art: ReactNode, tone: string, sub?: ReactNode, width = 104, height = 106) => <foreignObject x={x} y={y} width={width} height={height}>
    <div className={`flow-node flow-tone-${tone} ${value === 0 ? "flow-idle" : ""}`}>
      {art}<span className="flow-node-label">{label}</span><b className="flow-node-value" dir="ltr">{power(value)}</b>{sub && <span className="flow-node-sub">{sub}</span>}
    </div>
  </foreignObject>;
  return <figure aria-label="تدفق الطاقة الآن" className="energy-flow">
    <div className="flow-heading"><span><Zap size={14} /> تدفق الطاقة</span><span className="flow-heading-note">قراءات {source}</span></div>
    <svg viewBox="0 0 420 466" className="flow-scene" role="img" aria-label="مسارات الطاقة اللحظية">
      {lines.map(l => {
        const dir = flowDirection(l.k, l.v);
        const color = l.k === "grid" && dir === -1 ? "var(--flow-battery)" : `var(--flow-${l.k})`;
        return <g key={l.k}>
          <path d={l.d} stroke={dir === 0 ? "var(--border)" : color} strokeWidth="2" strokeOpacity={dir === 0 ? 1 : .3} strokeLinecap="round" fill="none" />
          {dir !== 0 && <>
            {[0, 1].map(n => <circle key={n} className="flow-particle" r="2.2" fill={color}>
              <animateMotion dur={`${flowDuration(l.v ?? 0)}s`} begin={`${-n * flowDuration(l.v ?? 0) / 2}s`} repeatCount="indefinite" path={l.d} keyPoints={dir === -1 ? "1;0" : "0;1"} keyTimes="0;1" calcMode="linear" />
            </circle>)}
          </>}
        </g>;
      })}
      {node(152, 0, "الألواح", r.pvKw, <PanelNode kw={r.pvKw} night={night} />, "solar", r.pvKw === 0 ? night ? "لا يوجد توليد · ليلاً" : "لا يوجد توليد الآن" : undefined, 116)}
      <foreignObject x="152" y="178" width="116" height="100"><InverterNode state={state} alarm={alarm} alarmsKnown={alarmsKnown} /></foreignObject>
      {node(316, 175, "الأحمال", r.loadKw, <Home className="flow-node-icon" />, "load")}
      {node(0, 175, "الشبكة", r.gridKw, <UtilityPole className="flow-node-icon" />, "grid", r.gridKw == null ? undefined : r.gridKw < 0 ? "شراء من الشبكة" : r.gridKw > 0 ? "تصدير للشبكة" : "خاملة")}
      {node(152, 348, "البطارية", r.batteryKw, <BatteryGauge soc={r.soc} />, "battery", <><span className={`flow-charge-level flow-soc-${batteryBand(r.soc)}`}>مستوى الشحن <b dir="ltr">{flowNumber(r.soc)}{r.soc != null && Number.isFinite(r.soc) ? "%" : ""}</b></span>{r.batteryKw != null && Number.isFinite(r.batteryKw) && <span>{r.batteryKw < 0 ? "تفريغ" : r.batteryKw > 0 ? "شحن" : "خمول"}</span>}</>, 116, 112)}
      {genVisible && node(0, 348, "المولد", r.genKw, <Fuel className="flow-node-icon" />, "gen", r.genKw === 0 ? "خامل" : undefined)}
    </svg>
    {alarm && <p className={`flow-alarm flow-soc-${alarm.level >= 3 ? "low" : "warning"}`}>{alarm.message}</p>}
    <figcaption className="flow-summary">
      <p>{summary.text}</p>
      {summary.sources.length > 0 && <div className="flow-source-list" aria-label="قدرة مصادر التغذية المقاسة">{summary.sources.map(s => <span key={s.key} className={`flow-tone-${s.key}`}><i />{s.label} <b dir="ltr">{power(s.kw)}</b></span>)}</div>}
      <div className="flow-readings"><span>قدرة البطارية <b dir="ltr">{power(r.batteryKw)}</b></span><span>استهلاك الأحمال <b dir="ltr">{power(r.loadKw)}</b></span></div>
    </figcaption>
  </figure>;
}
