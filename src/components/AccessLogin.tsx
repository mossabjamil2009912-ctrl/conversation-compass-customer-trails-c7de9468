import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Archive, Settings, Users, Lock, Headphones, Activity, ShieldCheck, ShoppingCart, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sectionLabels, type CrmSection } from "@/lib/crm-sections";
import { FrontendRedirect } from "@/components/FrontendRedirect";
import { loginAccess } from "@/lib/quote-access.functions";
import { UserLoginForm } from "@/components/UserLoginForm";
import logo from "@/assets/actes-logo.png";
import { enterRememberedAdmin, rememberedAdmin } from "@/lib/remembered-admin";
import { markCustomerPathFromApp } from "@/lib/customer-path";
import { useBackLayer } from "@/lib/use-back-layer";
import { MonitoringAdmin } from "@/components/monitoring/MonitoringAdmin";

const HUB_ITEMS: [string, string][] = [["adminQuotes", "إرشيف عروض الإدارة"], ["customerQuotes", "إرشيف عروض العملاء"], ["team", "فريق الإدارة"], ["customerSettings", "إعدادات مسار العملاء"], ["monitoring", "متابعة محطات العملاء"]];
const PATH_CARD_CLASS = "h-12 min-w-0 justify-start gap-2 whitespace-normal px-3 py-2 text-xs leading-4 text-start";

export function AccessLogin({ onOk, directTitle }: { onOk: (mode: "user" | "admin", password: string, section: CrmSection) => void; directTitle?: string }) {
  const login = useServerFn(loginAccess);
  const [section, setSection] = useState<CrmSection | null>(directTitle ? 'service' : null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [userPath, setUserPath] = useState<"admin" | "customer" | null>(null);
  const [hubView, setHubView] = useState<string | null>(null);
  const [holding, setHolding] = useState(false);
  const [monitoring, setMonitoring] = useState(false);
  const [monitoringPassword, setMonitoringPassword] = useState("");
  useBackLayer(monitoring, () => setMonitoring(false));
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const WRONG = "تعذر الدخول؛ تحقق من كلمة المرور والاتصال";
  const openMonitoring = async () => {
    setBusy(true); setError(""); setMonitoringPassword("");
    try {
      const saved = await enterRememberedAdmin((p) => login({ data: { mode: "admin", password: p } }));
      setMonitoringPassword(saved ?? "");
      setMonitoring(true);
    } catch { setError(WRONG); }
    finally { setBusy(false); }
  };
  const submit = async (sec: CrmSection) => {
    setBusy(true); setError("");
    try { const result = await login({ data: { mode: "admin", password } }); if (sec === "user" && hubView) sessionStorage.setItem("actes_hub_view", hubView); onOk(result.mode, password, sec); }
    catch { setError(WRONG); }
    finally { setBusy(false); }
  };
  const cancelHold = () => { if (holdTimer.current) clearTimeout(holdTimer.current); holdTimer.current = null; setHolding(false); };
  const backToSections = () => {
    cancelHold(); setSection(null); setUserPath(null); setHubView(null); setError(''); setPassword('');
  };
  const backToPaths = () => {
    cancelHold(); setUserPath(null); setHubView(null); setError('');
  };
  useBackLayer(section === 'user', backToSections);
  useBackLayer(section === 'user' && (userPath !== null || hubView !== null), backToPaths);
  useEffect(() => () => { if (holdTimer.current) clearTimeout(holdTimer.current); }, []);
  useEffect(() => {
    if (!directTitle) return;
    let active = true;
    setBusy(true);
    void enterRememberedAdmin((p) => login({ data: { mode: 'admin', password: p } }))
      .then((saved) => { if (active && saved) onOk('admin', saved, 'service'); })
      .catch(() => { if (active) setError(WRONG); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [directTitle, login]);
  const startHold = () => {
    if ((section !== "admin" && section !== "user") || !password || busy) return;
    cancelHold(); setHolding(true);
    holdTimer.current = setTimeout(() => { holdTimer.current = null; setHolding(false); void submit(section); }, 3000);
  };
  if (monitoring) return <main dir="rtl" className="min-h-screen bg-background">
    <header className="flex items-center gap-3 border-b border-border p-3">
      <Button variant="ghost" size="icon" aria-label="الرجوع" onClick={() => setMonitoring(false)}><ArrowRight /></Button>
      <h1 className="text-base font-bold">متابعة محطات العملاء</h1>
      <span className="logo-fx ms-auto"><img src={logo} alt="أكتس" className="h-9 w-auto" /></span>
    </header>
    <MonitoringAdmin pw={monitoringPassword} readOnly={!monitoringPassword} />
  </main>;
  return <main dir="rtl" className="flex min-h-screen items-center justify-center bg-background p-6">
    <FrontendRedirect />
    <div className="w-full max-w-sm space-y-6">
      <div className="flex flex-col items-center gap-3">
        <span className="logo-fx"><img src={logo} alt="ACTES أكتس" className="h-20 w-auto" /></span>
        {directTitle && <h1 className="text-lg font-bold">{directTitle}</h1>}
      </div>
      {section === 'user' && <header className="flex items-center gap-3">
        <Button variant="ghost" size="icon" aria-label="الرجوع" className="ms-[2cm]" disabled={busy} onClick={userPath || hubView ? backToPaths : backToSections}><ArrowRight /></Button>
        <h1 className="text-lg font-bold">إدارة المسارات</h1>
      </header>}
      {!directTitle && section !== 'user' && <div className="grid gap-3">
        {(['sales', 'service', 'user'] as const).map((item) => {
          const Icon = item === 'sales' ? ShoppingCart : item === 'service' ? Headphones : item === 'user' ? User : ShieldCheck;
          return <Button key={item} variant={section === item ? 'default' : 'outline'} className="h-14 justify-start px-5" aria-pressed={section === item} disabled={busy} onClick={async () => {
            setSection(item); setPassword(item === 'user' ? (rememberedAdmin() ?? '') : ''); setUserPath(null); setHubView(null); setError('');
            if (item === 'user') return;
            setBusy(true);
            try {
              const saved = await enterRememberedAdmin((p) => login({ data: { mode: 'admin', password: p } }));
              if (saved) onOk('admin', saved, item);
            } catch { setError('تعذر الدخول؛ تحقق من الاتصال ثم حاول مجدداً'); }
            finally { setBusy(false); }
          }}><Icon />{sectionLabels[item]}</Button>;
        })}
        <Button variant="outline" className="h-14 justify-start px-5" disabled={busy} onClick={() => void openMonitoring()}><Activity />متابعة محطات العملاء</Button>
        <Button variant={section === 'admin' ? 'default' : 'outline'} className="h-14 justify-start px-5" aria-pressed={section === 'admin'} disabled={busy} onClick={() => { setSection('admin'); setPassword(rememberedAdmin() ?? ''); setUserPath(null); setHubView(null); setError(''); }}><ShieldCheck />{sectionLabels.admin}</Button>
      </div>}
      {section === 'user' && !userPath && !hubView && !busy && <div className="grid grid-cols-2 gap-2">
        <span className="px-3 pb-1 text-xs font-semibold text-muted-foreground">الإدارة</span>
        <span className="px-3 pb-1 text-xs font-semibold text-muted-foreground">العملاء</span>
        <Button variant="outline" className={PATH_CARD_CLASS} onClick={() => { setUserPath('admin'); setHubView(null); }}><User className="text-primary" /><span>مسار الإدارة</span></Button>
        <Button variant="outline" className={PATH_CARD_CLASS} asChild><Link to="/customer" onClick={markCustomerPathFromApp}><Users className="text-primary" /><span>مسار العملاء</span></Link></Button>
        {HUB_ITEMS.map(([k, l]) => {
          const Icon = k === 'monitoring' ? Activity : k === 'team' ? Users : k === 'customerSettings' ? Settings : Archive;
          return <Button key={k} variant="outline" className={PATH_CARD_CLASS} onClick={() => { if (k === 'monitoring') { void openMonitoring(); return; } setHubView(k); setUserPath(null); setError(''); }}><Icon className="text-muted-foreground" /><span>{l}</span></Button>;
        })}
      </div>}
      {section === 'user' && userPath === 'admin' && !busy && <UserLoginForm onOk={() => onOk('user', '', 'user')} />}
      {section && !(section === 'user' && !hubView) && !busy && <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        // Administrator entry opens only with a 3-second press on the button.
        if (section === "admin" || section === "user") { setError(WRONG); return; }
        await submit(section);
      }}>
        <label htmlFor="access-password" className="block text-sm font-semibold">{section === "user" && hubView ? `${HUB_ITEMS.find(x => x[0] === hubView)?.[1] ?? ''} — كلمة مرور المسؤول` : "كلمة مرور المسؤول"}</label>
        <div className="relative"><Lock className="absolute right-3 top-3 h-4 w-4 text-muted-foreground" /><input id="access-password" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background pr-9 pl-3 outline-none focus:ring-2 focus:ring-ring" /></div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="relative w-full overflow-hidden select-none" disabled={busy || !password}
          onPointerDown={startHold} onPointerUp={cancelHold} onPointerLeave={cancelHold} onPointerCancel={cancelHold} onContextMenu={(e) => e.preventDefault()}>
          {holding && <span aria-hidden="true" className="absolute inset-y-0 right-0 bg-primary-foreground/25 animate-[actes-hold_3s_linear_forwards]" />}
          <span className="relative">{busy ? "جاري الدخول..." : "دخول"}</span>
        </Button>
      </form>}
      {error && !section && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {busy && <p role="status" className="text-center text-sm text-muted-foreground">جاري الدخول...</p>}
    </div>
  </main>;
}
