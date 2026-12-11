import { useState } from "react";
import { ExistingSourceStep } from "@/components/ExistingSourceStep";
import type { ExistingSource } from "@/lib/existing-source";
import { MANUAL_CATS, manualOptions, manualValid, type ManualItem, type ManualSel } from "@/lib/manual-system";

const sel = "h-12 w-full min-w-0 rounded-lg border bg-card px-2 text-sm";
const num = "h-12 w-20 shrink-0 rounded-lg border bg-card px-2 text-center text-sm [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

function Row({ title, opts, value, qty, none, onKey, onQty }: { title: string; opts: ManualItem[]; value: string; qty: number; none?: string; onKey: (k: string) => void; onQty: (q: number) => void }) {
  return (
    <div className="flex flex-col gap-1.5 text-right">
      <div className="text-sm font-bold">{title}</div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <select aria-label={title} value={value} onChange={(e) => onKey(e.target.value)} className={sel}>
          <option value="">{none ?? "اختر"}</option>
          {opts.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
        </select>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          aria-label={`عدد ${title}`}
          disabled={!value}
          value={qty > 0 ? String(qty) : ""}
          placeholder="0"
          onChange={(e) => onQty(Math.floor(Number(e.target.value) || 0))}
          className={num}
        />
      </div>
    </div>
  );
}

export function ManualSystemForm({ items, onDone }: { items: ManualItem[]; onDone: (s: ManualSel, prev: ExistingSource | null) => void }) {
  const [s, setS] = useState<ManualSel>({ panel: { key: "", qty: 1 }, inverter: { key: "", qty: 1 }, battery: null });
  const [askPrev, setAskPrev] = useState(false);
  if (askPrev) return <ExistingSourceStep prevOnly onDone={(src) => onDone(s, src)} />;
  const bat = s.battery ?? { key: "", qty: 1 };
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card/60 p-3">
      <div className="text-sm font-bold">إدخال المنظومة</div>
      <Row title="الألواح" opts={manualOptions(items, MANUAL_CATS.panel)} value={s.panel.key} qty={s.panel.qty} onKey={(k) => setS({ ...s, panel: { ...s.panel, key: k } })} onQty={(q) => setS({ ...s, panel: { ...s.panel, qty: q } })} />
      <Row title="الإنفرترات" opts={manualOptions(items, MANUAL_CATS.inverter)} value={s.inverter.key} qty={s.inverter.qty} onKey={(k) => setS({ ...s, inverter: { ...s.inverter, key: k } })} onQty={(q) => setS({ ...s, inverter: { ...s.inverter, qty: q } })} />
      <Row title="البطاريات" none="بدون بطاريات" opts={manualOptions(items, MANUAL_CATS.battery)} value={bat.key} qty={bat.qty} onKey={(k) => setS({ ...s, battery: k ? { ...bat, key: k } : null })} onQty={(q) => setS({ ...s, battery: { ...bat, qty: q } })} />
      <button type="button" disabled={!manualValid(s)} onClick={() => onDone(s, null)} className="h-12 rounded-lg bg-primary text-sm font-bold text-primary-foreground disabled:opacity-40">متابعة</button>
      <button type="button" disabled={!manualValid(s)} onClick={() => setAskPrev(true)} className="h-12 rounded-lg border bg-card text-sm font-semibold disabled:opacity-40">لدي منظومة سابقة (إن وجد)</button>
    </div>
  );
}
