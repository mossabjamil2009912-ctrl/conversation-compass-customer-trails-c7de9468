import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { adminLinkCustomer } from "@/lib/monitoring.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBackLayer } from "@/lib/use-back-layer";
import { Phone, X } from "lucide-react";
export function StationCustomerLink({ pw, system, onSaved }: { pw: string; system: { id: string; customer_phone: string; sms_alerts?: boolean; weekly_report?: boolean }; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(system.customer_phone);
  const [alerts, setAlerts] = useState(system.sms_alerts ?? true), [weekly, setWeekly] = useState(system.weekly_report ?? true);
  const save = useServerFn(adminLinkCustomer);
  useBackLayer(open, () => setOpen(false));
  const mutation = useMutation({ mutationFn: () => save({ data: { pw, id: system.id, phone, smsAlerts: alerts, weeklyReport: weekly } }), onSuccess: () => { setOpen(false); onSaved(); } });
  return <><Button variant="outline" onClick={() => { setPhone(system.customer_phone); setAlerts(system.customer_phone ? system.sms_alerts ?? false : true); setWeekly(system.customer_phone ? system.weekly_report ?? false : true); setOpen(true); }}><Phone className="size-4" />{system.customer_phone ? "رقم العميل وإعدادات SMS" : "ربط رقم العميل"}</Button>
    {open && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-foreground/40 p-4" onClick={() => setOpen(false)}><form dir="rtl" className="grid w-full max-w-sm gap-4 rounded-lg border border-border bg-background p-4" onClick={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); mutation.mutate(); }}>
      <div className="flex items-center justify-between"><h2 className="font-bold">رسائل العميل</h2><Button type="button" variant="ghost" size="icon" aria-label="إغلاق إعدادات الرسائل" onClick={() => setOpen(false)}><X className="size-4" /></Button></div>
      <label className="grid gap-2 text-sm">جوال العميل<Input aria-label="جوال العميل للرسائل" dir="ltr" inputMode="tel" required value={phone} onChange={e => setPhone(e.target.value)} /></label>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={alerts} onChange={e => setAlerts(e.target.checked)} />SMS للأعطال وانقطاع الاتصال</label>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={weekly} onChange={e => setWeekly(e.target.checked)} />تقرير أسبوعي برسالة SMS — الجمعة صباحاً</label>
      {mutation.isError && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
      <Button type="submit" disabled={mutation.isPending || !phone}>{mutation.isPending ? "جارٍ الحفظ…" : "حفظ"}</Button>
    </form></div>}
  </>;
}
