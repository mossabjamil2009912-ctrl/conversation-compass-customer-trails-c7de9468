import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { X } from "lucide-react";
import { mySystems } from "@/lib/monitoring.functions";
import { useBackLayer } from "@/lib/use-back-layer";
import { StationView } from "./station/StationView";

export function useMySystems(enabled: boolean) {
  const fn = useServerFn(mySystems);
  return useQuery({ queryKey: ["my-systems"], queryFn: () => fn(), enabled, refetchInterval: 5 * 60_000 });
}

/** «منظومتي»: the customer's live system screen. */
export function MySystem({ onClose }: { onClose: () => void }) {
  const q = useMySystems(true);
  useBackLayer(true, onClose);
  return <div dir="rtl" className="fixed inset-0 z-50 overflow-y-auto bg-background p-4">
    <div className="mx-auto grid max-w-md gap-3">
      <div className="flex items-center justify-between"><h2 className="text-lg font-bold">منظومتي</h2>
        <button type="button" aria-label="إغلاق" onClick={onClose} className="rounded-full p-2 hover:bg-muted"><X className="h-5 w-5" /></button></div>
      {q.isLoading ? <p role="status" className="text-center text-sm text-muted-foreground">جارٍ التحميل...</p>
        : q.isError ? <p role="alert" className="text-center text-sm text-destructive">تعذر التحميل، تحقق من الاتصال</p>
        : (q.data?.systems ?? []).map((s, i) => <section key={s.id} className="grid gap-2">
          {(q.data?.systems.length ?? 0) > 1 && <h3 className="font-bold">منظومة {i + 1}</h3>}
          <StationView brand={s.brand === "deye" ? "deye" : "solis"} systemId={s.id} name="منظومتي" tariff={Number(s.tariff_per_kwh)} expectedDaily={s.expected_daily_kwh == null ? null : Number(s.expected_daily_kwh)} />
        </section>)}
    </div>
  </div>;
}
