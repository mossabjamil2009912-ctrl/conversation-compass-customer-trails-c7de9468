import { Toaster } from "@/components/ui/sonner";
import { AssistantBubble } from "@/components/AssistantBubble";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { get as idbGet, set as idbSet, del as idbDel } from "idb-keyval";
import { isEmbeddedOrBypassed, registerOfflineWorker } from "../lib/pwa";
import { UpdateGate } from "../components/UpdateGate";
import { saveShell } from "../lib/offline-shell";
import { markAppReady } from "../lib/manual-update";
import { clearQuerySnapshots } from "../lib/offline-cache";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import watermarkLogo from "@/assets/actes-logo-clean.png";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => { void markAppReady(); }, []);
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
    // Stale page chunk after an update: reload once to fetch the current build.
    if (/dynamically imported module|Importing a module script failed/i.test(String((error as Error | undefined)?.message)) && navigator.onLine) {
      const last = Number(sessionStorage.getItem("actes-chunk-reload") ?? 0);
      if (Date.now() - last > 30_000) { sessionStorage.setItem("actes-chunk-reload", String(Date.now())); window.location.reload(); }
    }
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" },
      { name: "theme-color", content: "#1f1f21" },
      { title: "ACTES — إدارة العملاء والمبيعات" },
      { name: "description", content: "منصة ACTES لإدارة العملاء والمبيعات: المحادثات، عروض الأسعار، الطلبات والمتابعة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "ACTES" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" style={{ backgroundColor: "#1f1f21" }}>
      <head>
        <style>{"html,body{background-color:#1f1f21;}"}</style>
        <HeadContent />
      </head>
      <body style={{ backgroundColor: "#1f1f21" }}>
        {children}
        <div className="app-watermark" aria-hidden="true">
          <img src={watermarkLogo} alt="" draggable={false} />
        </div>
        <Toaster position="top-center" dir="rtl" />
        <Scripts />
      </body>
    </html>
  );
}

const persister = createAsyncStoragePersister({
  storage: {
    getItem: (k) => isEmbeddedOrBypassed() ? Promise.resolve(null) : idbGet(k),
    setItem: (k, v) => isEmbeddedOrBypassed() ? Promise.resolve() : idbSet(k, v),
    removeItem: (k) => idbDel(k),
  },
  key: "actes-crm-cache",
  throttleTime: 2000,
});

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useEffect(() => {
    void registerOfflineWorker();
    const embedded = isEmbeddedOrBypassed();
    const onOnline = () => {
      if (embedded) void queryClient.invalidateQueries();
      else void saveShell();
    };
    const onVis = () => {
      if (embedded && document.visibilityState === "visible" && navigator.onLine) {
        void queryClient.invalidateQueries();
      }
    };
    if (embedded) {
      void clearQuerySnapshots();
      if (navigator.onLine) void queryClient.invalidateQueries();
      document.addEventListener("visibilitychange", onVis);
    } else {
      void saveShell();
    }
    window.addEventListener("online", onOnline);
    // A page chunk from an older build/edit can vanish; reload once (per 30s) instead of a blank screen.
    const onPreload = (e: Event) => {
      if (!navigator.onLine) return;
      const last = Number(sessionStorage.getItem("actes-chunk-reload") ?? 0);
      if (Date.now() - last < 30_000) return;
      sessionStorage.setItem("actes-chunk-reload", String(Date.now()));
      e.preventDefault();
      window.location.reload();
    };
    window.addEventListener("vite:preloadError", onPreload);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("vite:preloadError", onPreload);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [queryClient]);

  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 30 * 24 * 60 * 60_000, buster: __APP_VERSION__ }}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <AssistantBubble />
      <UpdateGate />
    </PersistQueryClientProvider>
  );
}
