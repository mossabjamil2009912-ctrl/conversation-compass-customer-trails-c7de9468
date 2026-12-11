import { useState } from "react";
import { Activity, ArrowRight, Archive, Settings, Users } from "lucide-react";
import { MonitoringAdmin } from "@/components/monitoring/MonitoringAdmin";
import { Button } from "@/components/ui/button";
import { CustomerExperience } from "@/components/CustomerExperience";
import { CustomerQuotes } from "@/components/CustomerQuotes";
import { UserTeamDialog } from "@/components/UserTeamDialog";
import { useBackLayer } from "@/lib/use-back-layer";
import logo from "@/assets/actes-logo.png";

type HubView = "adminQuotes" | "customerQuotes" | "customerSettings" | "team" | "monitoring";
const items: { k: HubView; l: string; i: typeof Users }[] = [
  { k: "adminQuotes", l: "إرشيف عروض الإدارة", i: Archive },
  { k: "customerQuotes", l: "إرشيف عروض العملاء", i: Archive },
  { k: "customerSettings", l: "إعدادات مسار العملاء", i: Settings },
  { k: "team", l: "فريق الإدارة", i: Users },
  { k: "monitoring", l: "متابعة محطات العملاء", i: Activity },
];

/** «إدارة المسارات» after the administrator password: archives, customer-path settings and the team. */
export function PathsHub({ pw, onBack }: { pw: string; onBack: () => void }) {
  const [view, setViewRaw] = useState<HubView | null>(() => (typeof window !== "undefined" ? sessionStorage.getItem("actes_hub_view") as HubView | null : null) ?? "adminQuotes");
  const setView = (v: HubView | null) => { if (v === null) { sessionStorage.removeItem("actes_hub_view"); onBack(); } else setViewRaw(v); };
  const [edit, setEdit] = useState(false);
  const page = view === "customerQuotes" || view === "customerSettings" || view === "monitoring";
  useBackLayer(page, () => setView(null));
  const title = view ? items.find(x => x.k === view)!.l : "إدارة المسارات";
  return <div dir="rtl" className="flex min-h-screen flex-col bg-background lg:h-screen">
    <header className="flex items-center justify-between gap-2 border-b border-border p-3">
      <Button variant="ghost" size="icon" aria-label="الرجوع" className="ms-[2cm]" onClick={page ? () => setView(null) : onBack}><ArrowRight /></Button>
      <h1 className="text-base font-bold">{page ? title : "إدارة المسارات"}</h1>
      <span className="logo-fx"><img src={logo} alt="أكتس" className="h-9 w-auto" /></span>
    </header>
    {view === "monitoring" ? <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto"><MonitoringAdmin pw={pw} /></div>
      : view === "customerQuotes" ? <div className="m-3 rounded-xl border border-border bg-card lg:min-h-0 lg:flex-1 lg:overflow-y-auto"><CustomerQuotes pw={pw} /></div>
      : view === "customerSettings" ? <div className="flex min-h-0 flex-1 flex-col gap-2 p-3">
        <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2">
          <span className="text-sm text-muted-foreground">{edit ? "وضع التحكم: أزل علامة الصح لإخفاء العنصر" : "معاينة كما يراها العميل"}</span>
          <button type="button" aria-label="إظهار علامات التحكم" aria-pressed={edit} onClick={() => setEdit(v => !v)} className={`rounded-full p-2 ${edit ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}><Settings className="h-5 w-5" /></button>
        </div>
        <CustomerExperience pw={pw} editing={edit} />
      </div>
      : <main className="mx-auto grid w-full max-w-md gap-3 p-6">
        {items.map(({ k, l, i: Icon }) => <Button key={k} variant="outline" className="h-16 justify-start" onClick={() => setView(k)}><Icon />{l}</Button>)}
      </main>}
    {(view === "team" || view === "adminQuotes") && <UserTeamDialog pw={pw} view={view === "team" ? "team" : "quotes"} onClose={() => setView(null)} />}
  </div>;
}
