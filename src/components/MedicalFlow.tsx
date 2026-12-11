import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useBackLayer } from "@/lib/use-back-layer";
import { MED_DEVICES, sizeMedical, type MedDeviceKey, type MedGoal, type MedicalFormulas, type MedResult } from "@/lib/medical-sizing";

const big = "rounded-xl border bg-card px-3 py-3 text-sm font-bold";
const sel = "border-primary bg-primary/10 text-primary";

// Step-by-step medical imaging path (user/customer mode). Calls onDone with the sizing, then the commercial quote flow continues.
export function MedicalFlow({ m, active, onExit, onDone }: { m: MedicalFormulas; active: boolean; onExit: () => void; onDone: (r: MedResult) => void }) {
  const [step, setStep] = useState(0);
  const [facility, setFacility] = useState<string | null>(null);
  const [counts, setCounts] = useState<Partial<Record<MedDeviceKey, number>>>({});
  const [hours, setHours] = useState<Partial<Record<MedDeviceKey, number>>>({});
  const [source, setSource] = useState<string | null>(null);
  const [outage, setOutage] = useState(String(m.outageHours));
  const [goal, setGoal] = useState<MedGoal | null>(null);
  const [extra, setExtra] = useState("");
  const back = () => (step === 0 ? onExit() : setStep((s) => s - 1));
  useBackLayer(active && step > 0, () => setStep((s) => Math.max(0, s - 1)));
  const chosen = MED_DEVICES.filter(({ k }) => (counts[k] ?? 0) > 0);
  const res = sizeMedical({ counts, hours, extraKw: Number(extra) || 0, outageHours: source === "none" ? 24 : Number(outage) || 0, goal: goal ?? "partial" }, m);
  const next = () => setStep((s) => s + 1);
  const Q = ({ t }: { t: string }) => <div className="text-sm font-bold">{t}</div>;
  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={back} className="self-start rounded-lg bg-muted px-3 py-1.5 text-xs font-bold">→ رجوع</button>
      {step === 0 && <><Q t="نوع المنشأة:" /><div className="grid gap-2">{["مستشفى", "مركز أشعة", "عيادة"].map((f) => (
        <button key={f} type="button" onClick={() => { setFacility(f); next(); }} className={`${big} ${facility === f ? sel : ""}`}>{f}</button>))}</div></>}
      {step === 1 && <><Q t="اختر أجهزة الأشعة وعددها:" />
        {(["mri", "ct"] as const).map((g) => <div key={g} className="space-y-2"><div className="text-xs font-bold text-muted-foreground">{g === "mri" ? "الرنين المغناطيسي MRI" : "الأشعة المقطعية CT"}</div>
          {MED_DEVICES.filter((d) => d.group === g).map(({ k, label }) => { const n = counts[k] ?? 0; return (
            <div key={k} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 ${big} ${n ? sel : ""}`}>
              <span className="min-w-0">{label}<span className="block text-[11px] font-normal text-muted-foreground">أقصى {m.devices[k].peak} kW · انتظار {m.devices[k].standby} kW</span></span>
              <span className="flex shrink-0 items-center gap-2"><button type="button" aria-label="إنقاص" onClick={() => setCounts({ ...counts, [k]: Math.max(0, n - 1) })} className="h-8 w-8 rounded-lg bg-muted">−</button><span className="w-5 text-center">{n}</span><button type="button" aria-label="زيادة" onClick={() => setCounts({ ...counts, [k]: n + 1 })} className="h-8 w-8 rounded-lg bg-muted">+</button></span>
            </div>); })}</div>)}
        <Button type="button" disabled={!chosen.length} onClick={next} className="h-12 text-base font-bold">متابعة</Button></>}
      {step === 2 && <><Q t="ساعات تشغيل كل جهاز يومياً:" />
        {chosen.map(({ k, label }) => <label key={k} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm"><span className="min-w-0">{label}</span>
          <input inputMode="decimal" value={hours[k] ?? m.devices[k].hours} onChange={(e) => setHours({ ...hours, [k]: Math.min(24, Number(e.target.value.replace(/[^\d.]/g, "")) || 0) })} className="h-11 w-20 shrink-0 rounded-lg border bg-card text-center" /></label>)}
        <p className="text-[11px] text-muted-foreground">جهاز الرنين يبقى يعمل 24 ساعة بحمل الانتظار لحماية المغناطيس.</p>
        <Button type="button" onClick={next} className="h-12 text-base font-bold">متابعة</Button></>}
      {step === 3 && <><Q t="مصدر الكهرباء الحالي:" /><div className="grid gap-2">{([["grid", "كهرباء حكومية"], ["gen", "مولد"], ["none", "لا يوجد"]] as const).map(([v, l]) => (
        <button key={v} type="button" onClick={() => { setSource(v); if (v === "none") setStep(5); }} className={`${big} ${source === v ? sel : ""}`}>{l}</button>))}</div>
        {source && source !== "none" && <><Q t="كم ساعة انقطاع يومياً؟" /><input inputMode="decimal" value={outage} onChange={(e) => setOutage(e.target.value.replace(/[^\d.]/g, ""))} className="h-14 w-full rounded-lg border bg-card text-center text-base" />
          <Button type="button" disabled={!(Number(outage) >= 0)} onClick={next} className="h-12 text-base font-bold">متابعة</Button></>}</>}
      {step === 4 && <><Q t="هدف المنظومة:" /><div className="grid gap-2">{([["protect", "🛡️ حماية فقط — بطاريات تمنع الانقطاع المفاجئ"], ["partial", "⚖️ تشغيل جزئي بالطاقة الشمسية مع الشبكة/المولد"], ["full", "☀️ تشغيل كامل بالطاقة الشمسية"]] as const).map(([v, l]) => (
        <button key={v} type="button" onClick={() => { setGoal(v); next(); }} className={`${big} ${goal === v ? sel : ""}`}>{l}</button>))}</div></>}
      {step === 5 && <><Q t="أحمال إضافية (تكييف غرفة الجهاز، إضاءة، أجهزة مساندة) بالكيلووات — اختياري:" />
        <input inputMode="decimal" value={extra} onChange={(e) => setExtra(e.target.value.replace(/[^\d.]/g, ""))} placeholder="مثال: 10" className="h-14 w-full rounded-lg border bg-card text-center text-base" />
        <Button type="button" onClick={() => { if (source === "none") setGoal("full"); next(); }} className="h-12 text-base font-bold">متابعة</Button></>}
      {step === 6 && <><Q t="ملخص الاحتياج:" />
        <div className="space-y-1 rounded-xl border bg-card p-4 text-sm">
          <div>المنشأة: <b>{facility}</b></div>
          {chosen.map(({ k, label }) => <div key={k}>{label} × <b>{counts[k]}</b></div>)}
          <div>أقصى حمل: <b>{res.peakKw} kW</b> — الإنفرتر المقترح ≥ <b>{res.inverterKw} kW</b></div>
          <div>الاستهلاك اليومي: <b>{res.dailyKwh} kWh</b></div>
          <div>طاقة البطاريات للانقطاع: <b>{res.backupKwh} kWh</b></div>
        </div>
        <p className="text-[11px] text-muted-foreground">الأرقام تقديرية، والدراسة النهائية تتم بعد زيارة فنية للموقع.</p>
        <Button type="button" onClick={() => onDone(res)} className="h-12 text-base font-bold">متابعة لعرض السعر</Button></>}
    </div>
  );
}
