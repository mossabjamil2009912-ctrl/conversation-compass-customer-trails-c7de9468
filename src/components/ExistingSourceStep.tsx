import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useBackLayer } from "@/lib/use-back-layer";
import { OFF_PCTS, type ExistingSource } from "@/lib/existing-source";

// Commercial customer path: «ما هو مصدر الكهرباء الحالي لديك؟» — previous solar system or generator/grid.
export function ExistingSourceStep({ onDone, prevOnly }: { onDone: (src: ExistingSource | null) => void; prevOnly?: boolean }) {
  const [mode, setMode] = useState<"prev" | "gen" | null>(prevOnly ? "prev" : null);
  const [f, setF] = useState({ panelW: "", panels: "", invKw: "", invs: "", batKwh: "", bats: "" });
  useBackLayer(mode !== null && !prevOnly, () => setMode(null));
  const num = (v: string) => Number(v) || 0;
  const field = (k: keyof typeof f, ph: string) => (
    <input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value.replace(/[^\d.]/g, "") })} inputMode="decimal" placeholder={ph} aria-label={ph} className="h-12 w-full min-w-0 rounded-lg border bg-card px-2 text-center text-sm" />
  );
  const okPrev = num(f.panelW) > 0 && num(f.panels) > 0 && num(f.invKw) > 0 && num(f.invs) > 0;
  const donePrev = (withBat: boolean) => onDone({ kind: "prev", sys: { panelW: num(f.panelW), panels: num(f.panels), invKw: num(f.invKw), invs: num(f.invs), batKwh: withBat ? num(f.batKwh) : 0, bats: withBat ? num(f.bats) : 0 } });

  if (mode === "gen") return (
    <div className="flex flex-col gap-3 text-center">
      <div className="text-sm font-bold">كم تريد أن تستغني عن المولد أو الكهرباء؟</div>
      <div className="text-xs text-muted-foreground">نصمم لك المنظومة حسب النسبة التي تريد أن تغطيها الطاقة الشمسية</div>
      <div className="grid gap-2">
        {OFF_PCTS.map((p) => (
          <Button key={p} type="button" variant="outline" className="h-12 text-sm font-bold" onClick={() => onDone({ kind: "gen", pct: p })}>{p === 100 ? "الاستغناء نهائياً (100٪)" : `الاستغناء بنسبة ${p}٪`}</Button>
        ))}
      </div>
    </div>
  );
  if (mode === "prev") return (
    <div className="flex flex-col gap-3 text-center">
      <div className="text-sm font-bold">أدخل بيانات منظومتك السابقة</div>
      <div className="text-xs font-semibold">الألواح</div>
      <div className="grid grid-cols-2 gap-2">{field("panelW", "قدرة اللوح (واط)")}{field("panels", "عدد الألواح")}</div>
      <div className="text-xs font-semibold">الإنفرترات</div>
      <div className="grid grid-cols-2 gap-2">{field("invKw", "قدرة الإنفرتر (كيلو)")}{field("invs", "عدد الإنفرترات")}</div>
      <div className="text-xs font-semibold">البطاريات (اختياري)</div>
      <div className="grid grid-cols-2 gap-2">{field("batKwh", "سعة البطارية (ك.و.س)")}{field("bats", "عدد البطاريات")}</div>
      <Button type="button" disabled={!okPrev} className="h-12 text-base font-bold" onClick={() => donePrev(num(f.batKwh) > 0 && num(f.bats) > 0)}>متابعة</Button>
      <Button type="button" variant="ghost" disabled={!okPrev} className="h-10 text-sm" onClick={() => donePrev(false)}>تخطي البطاريات</Button>
    </div>
  );
  return (
    <div className="flex flex-col gap-3 text-center">
      <div className="text-sm font-bold">ما هو مصدر الكهرباء الحالي لديك؟</div>
      <div className="grid gap-2">
        <Button type="button" variant="outline" className="h-12 text-sm font-bold" onClick={() => setMode("prev")}>لدي منظومة سابقة</Button>
        <Button type="button" variant="outline" className="h-12 text-sm font-bold" onClick={() => setMode("gen")}>لدي مولد أو كهرباء</Button>
        <Button type="button" variant="outline" className="h-12 text-sm font-bold" onClick={() => onDone(null)}>لا يوجد</Button>
      </div>
    </div>
  );
}
