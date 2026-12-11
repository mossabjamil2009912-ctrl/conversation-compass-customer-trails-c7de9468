import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CustomerExperience } from "@/components/CustomerExperience";
import { useBackLayerCount } from "@/lib/use-back-layer";
import { customerPathFromApp, requestPathsHub } from "@/lib/customer-path";
import logo from "@/assets/actes-logo.png";

export const Route = createFileRoute("/customer")({
  head: () => ({ meta: [
    { title: "أكتس — احسب عرض سعر منظومتك" },
    { name: "description", content: "احسب عرض سعر منظومة الطاقة الشمسية المناسبة لك من أكتس." },
    { property: "og:title", content: "أكتس — احسب عرض سعر منظومتك" },
    { property: "og:description", content: "احسب عرض سعر منظومة الطاقة الشمسية المناسبة لك من أكتس." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: CustomerPage,
});

type InstallEvt = Event & { prompt: () => Promise<void> };

function CustomerPage() {
  const [evt, setEvt] = useState<InstallEvt | null>(null);
  const [ios, setIos] = useState(false);
  const layers = useBackLayerCount();
  const [fromApp, setFromApp] = useState(false);
  useEffect(() => { setFromApp(customerPathFromApp()); }, []);
  const showBack = layers > 0 || fromApp;
  // One tap = one step: close the open layer, or leave the customer path for the paths hub.
  const backOneStep = () => {
    if (layers === 0 && fromApp) requestPathsHub();
    window.history.back();
  };
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const prev = link?.getAttribute("href");
    link?.setAttribute("href", "/customer.webmanifest");
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    setIos(!standalone && /iPhone|iPad/i.test(navigator.userAgent));
    const on = (e: Event) => { e.preventDefault(); setEvt(e as InstallEvt); };
    window.addEventListener("beforeinstallprompt", on);
    return () => { window.removeEventListener("beforeinstallprompt", on); if (link && prev) link.setAttribute("href", prev); };
  }, []);
  return <div dir="rtl" className="flex min-h-screen flex-col bg-background lg:h-screen lg:overflow-hidden">
    <header className="relative z-[60] flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-3">
      {showBack
        ? <Button variant="ghost" size="icon" aria-label="الرجوع" className="ms-[2cm]" onClick={backOneStep}><ArrowRight /></Button>
        : <span className="h-9 w-9 shrink-0" aria-hidden="true" />}
      <span className="logo-fx"><img src={logo} alt="ACTES أكتس" className="h-10 w-auto" /></span>
      <span className="h-9 w-9 shrink-0" aria-hidden="true" />
    </header>
    {evt && <button type="button" onClick={() => { void evt.prompt(); setEvt(null); }} className="mx-auto mt-2 rounded-md border border-primary px-3 py-1 text-xs font-semibold text-primary">📱 تثبيت التطبيق</button>}
    {!evt && ios && <p className="mt-2 text-center text-xs text-muted-foreground">لتثبيت التطبيق: مشاركة ← إضافة إلى الشاشة الرئيسية</p>}
    <div className="min-h-0 flex-1"><CustomerExperience publicEntry /></div>
  </div>;
}
