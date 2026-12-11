import { createFileRoute } from "@tanstack/react-router";
import { readStationReport } from "@/lib/station-report.functions";
export const Route = createFileRoute("/r/$code")({
  head: () => ({ meta: [
    { title: "أكتس — تقرير أداء المنظومة الأسبوعي" },
    { name: "description", content: "تقرير أداء المنظومة الأسبوعي من القراءات المقاسة لدى أكتس." },
    { property: "og:title", content: "أكتس — تقرير أداء المنظومة الأسبوعي" },
    { property: "og:description", content: "ملخص إنتاج المنظومة والتنبيهات خلال الأسبوع." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex,nofollow" }, { name: "referrer", content: "no-referrer" },
  ] }),
  loader: ({ params }) => /^[a-f0-9]{32}$/.test(params.code) ? readStationReport({ data: { code: params.code } }) : Promise.resolve(null),
  component: WeeklyReport,
});
function WeeklyReport() {
  const r = Route.useLoaderData();
  if (!r) return <main dir="rtl" className="min-h-screen bg-background p-6 text-foreground"><h1 className="text-xl font-bold">التقرير غير متاح</h1><p className="mt-3 text-muted-foreground">الرابط غير صالح أو انتهت صلاحيته.</p></main>;
  const value = (n: number | null) => n == null ? "—" : n.toLocaleString("ar-YE", { maximumFractionDigits: 2 });
  return <div className="min-h-screen bg-background"><main dir="rtl" className="mx-auto max-w-2xl space-y-6 p-4 text-foreground">
    <header className="border-b border-border pb-4"><p className="font-bold text-primary">أكتس ACTES</p><h1 className="mt-2 break-words text-xl font-bold">تقرير أداء {r.name || "المنظومة"}</h1><p className="mt-2 text-sm text-muted-foreground">الأسبوع من {r.start} إلى {new Date(Date.parse(r.end) - 86400000).toISOString().slice(0, 10)}</p></header>
    <section className="grid grid-cols-2 gap-4"><div><p className="text-sm text-muted-foreground">الإنتاج المسجل</p><b>{value(r.totalKwh)} kWh</b></div><div><p className="text-sm text-muted-foreground">أعلى قدرة مسجلة</p><b>{value(r.peakKw)} kW</b></div></section>
    <section><h2 className="font-bold">الإنتاج اليومي</h2><p className="my-2 text-sm text-muted-foreground">البيانات المتاحة: {r.measuredDays} من 7 أيام؛ الأيام الناقصة غير محسوبة، والقيم آخر إجمالي مقاس لكل يوم.</p><table className="w-full text-sm"><thead><tr className="border-b border-border"><th className="py-2 text-start">اليوم</th><th className="text-end">kWh</th></tr></thead><tbody>{r.days.map(d => <tr key={d.day} className="border-b border-border"><td className="py-3">{d.day}</td><td className="text-end">{value(d.kwh)}</td></tr>)}</tbody></table>{!r.days.length && <p className="py-3 text-muted-foreground">لا تتوفر قياسات إنتاج لهذا الأسبوع.</p>}</section>
    <section><h2 className="font-bold">تنبيهات الأسبوع</h2>{r.alerts.length ? r.alerts.map((a, i) => <div key={i} className="border-b border-border py-3 text-sm"><p className="break-words">{a.detail || a.kind}</p><p className="mt-1 text-muted-foreground">{new Date(a.opened_at).toLocaleString("ar-YE", { timeZone: "Asia/Aden" })} · {a.resolved_at ? "انتهى" : "قائم"}</p></div>) : <p className="mt-2 text-sm text-muted-foreground">لا توجد تنبيهات مسجلة خلال الأسبوع.</p>}</section>
  </main></div>;
}
