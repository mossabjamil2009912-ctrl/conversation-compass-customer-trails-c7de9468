import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { QuoteBuilder } from "@/components/QuoteBuilder";
import { FrontendRedirect } from "@/components/FrontendRedirect";
import { getAccess } from "@/lib/quote-access.functions";
import { UserLoginForm } from "@/components/UserLoginForm";
import logo from "@/assets/actes-logo.png";

export const Route = createFileRoute("/user")({
  head: () => ({ meta: [
    { title: "ACTES — إنشاء عرض سعر" },
    { name: "description", content: "إنشاء عرض سعر لمنظومة طاقة شمسية من أكتس." },
    { property: "og:title", content: "ACTES — إنشاء عرض سعر" },
    { property: "og:description", content: "إنشاء عرض سعر لمنظومة طاقة شمسية من أكتس." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: UserPage,
});

// Direct link: always signs in as user (no password), never shows the admin choice.
function UserPage() {
  const access = useServerFn(getAccess);
  const qc = useQueryClient();
  const [state, setState] = useState<"loading" | "login" | "ready">("loading");
  useEffect(() => {
    let active = true;
    localStorage.removeItem("actes_pw");
    void access().then((r) => { if (active) setState(r.mode === "user" ? "ready" : "login"); }).catch(() => { if (active) setState("login"); });
    return () => { active = false; };
  }, [access]);
  return <div dir="rtl" className="flex min-h-screen flex-col bg-background lg:h-screen lg:overflow-hidden">
    <FrontendRedirect />
    <header className="flex shrink-0 items-center justify-center border-b border-border px-4 py-3">
      <span className="logo-fx"><img src={logo} alt="ACTES أكتس" className="h-10 w-auto" /></span>
    </header>
    <div className="min-h-0 flex-1">
      {state === "ready" ? <QuoteBuilder pw="" userMode />
        : state === "login" ? <div className="mx-auto max-w-sm p-6"><h1 className="mb-4 text-center text-lg font-bold">دخول فريق المستخدم</h1><UserLoginForm onOk={() => { qc.clear(); setState("ready"); }} /></div>
        : <p className="p-8 text-center text-sm text-muted-foreground">جارٍ الفتح...</p>}
    </div>
  </div>;
}
