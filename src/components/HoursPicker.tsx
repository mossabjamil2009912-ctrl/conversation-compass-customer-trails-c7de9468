import { Plus, X } from "lucide-react";
import { dailyFromPeriodLoads, formatHourAr, nightPctFromHours, nightPctFromLoads, operatingHoursCount, type HourPeriod } from "@/lib/load-hours";

const FROM_HOURS = Array.from({ length: 24 }, (_, i) => i);
const TO_HOURS = Array.from({ length: 24 }, (_, i) => i + 1);

export function HoursPicker({
  periods,
  onChange,
  compact = false,
  dailyPreview = null,
  withLoads = false,
}: {
  periods: HourPeriod[];
  onChange: (next: HourPeriod[]) => void;
  compact?: boolean;
  dailyPreview?: number | null;
  withLoads?: boolean;
}) {
  const totalHours = operatingHoursCount(periods);
  const nightPct = Math.round(withLoads ? nightPctFromLoads(periods) : nightPctFromHours(periods));
  const loadsDaily = withLoads ? dailyFromPeriodLoads(periods) : 0;
  const dayPct = 100 - nightPct;

  const update = (idx: number, patch: Partial<HourPeriod>) => {
    onChange(periods.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };
  const addPeriod = () => {
    if (periods.length >= 4) return;
    onChange([...periods, { from: 18, to: 23 }]);
  };
  const removePeriod = (idx: number) => {
    if (periods.length <= 1) return;
    onChange(periods.filter((_, i) => i !== idx));
  };

  const selCls = compact
    ? "rounded-md border bg-background px-1.5 py-1 text-xs"
    : "h-10 flex-1 rounded-lg border bg-background px-2 text-sm";

  return (
    <div className={compact ? "flex flex-wrap items-center gap-1.5 rounded-lg border bg-muted/40 px-2 py-1" : "flex flex-col gap-2 rounded-xl border bg-muted/30 p-3 text-right"}>
      {periods.map((p, i) => (
        <div key={i} className={withLoads ? "flex flex-col gap-1.5 rounded-lg border bg-card p-2" : "flex items-center gap-1.5"}>
          {withLoads && <div className="text-xs font-bold text-primary">الفترة {i + 1}</div>}
          <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">من</span>
          <select aria-label={`بداية الفترة ${i + 1}`} value={p.from} onChange={(e) => update(i, { from: Number(e.target.value) })} className={selCls}>
            {FROM_HOURS.map((h) => <option key={h} value={h}>{formatHourAr(h)}</option>)}
          </select>
          <span className="text-xs text-muted-foreground">إلى</span>
          <select aria-label={`نهاية الفترة ${i + 1}`} value={p.to} onChange={(e) => update(i, { to: Number(e.target.value) })} className={selCls}>
            {TO_HOURS.map((h) => <option key={h} value={h}>{formatHourAr(h)}</option>)}
          </select>
          {periods.length > 1 && (
            <button type="button" aria-label="حذف الفترة" onClick={() => removePeriod(i)} className="rounded-md border bg-card p-1 text-muted-foreground hover:text-destructive">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          </div>
          {withLoads && (
            <div className="flex items-center gap-1.5">
              <span className="shrink-0 text-xs text-muted-foreground">الحمل</span>
              <input aria-label={`حمل الفترة ${i + 1}`} inputMode="decimal" value={p.kw ? String(p.kw) : ""} onChange={(e) => { const v = Number(e.target.value.replace(/[^\d.]/g, "")); const { kw: _old, ...rest } = p; onChange(periods.map((q, j) => (j === i ? (v > 0 ? { ...rest, kw: v } : rest) : q))); }} placeholder="كيلووات" className="h-10 min-w-0 flex-1 rounded-lg border bg-background px-2 text-center text-sm" />
              <span className="shrink-0 text-xs text-muted-foreground">ك.و · {operatingHoursCount([p])} ساعة</span>
            </div>
          )}
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {periods.length < 4 && (
          <button type="button" onClick={addPeriod} className="inline-flex items-center gap-1 rounded-md border bg-card px-2 py-1 text-xs font-semibold text-primary hover:bg-primary/5">
            <Plus className="h-3 w-3" />إضافة فترة
          </button>
        )}
        {totalHours > 0 ? (
          <div className="text-xs font-bold text-primary">
            {totalHours} ساعة · نهار {dayPct}% · ليل {nightPct}%
            {withLoads && loadsDaily > 0 && ` · ${Math.round(loadsDaily).toLocaleString("en-US")} ك.و/يوم`}
            {!withLoads && dailyPreview != null && dailyPreview > 0 && ` · ${Math.round(dailyPreview).toLocaleString("en-US")} ك.و/يوم`}
          </div>
        ) : (
          <div className="text-xs font-semibold text-destructive">حدد فترة تشغيل صالحة</div>
        )}
      </div>
    </div>
  );
}