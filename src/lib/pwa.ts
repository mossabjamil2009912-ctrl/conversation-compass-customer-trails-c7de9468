const PREVIEW_SUFFIXES = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];
const PREVIEW_LABEL_RE = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const WORKBOX_BUCKET_RE = /(^|-)precache-v\d+-|(^|-)runtime-|(^|-)googleAnalytics-/;

export function isEmbeddedOrBypassed(): boolean {
  if (typeof window === "undefined") return false;
  const inIframe = window.self !== window.top;
  const swOff = new URLSearchParams(location.search).get("sw") === "off";
  return inIframe || swOff;
}

function isPreviewHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === "lovableproject.com" || h.endsWith(".lovableproject.com") ||
    h === "lovableproject-dev.com" || h.endsWith(".lovableproject-dev.com") ||
    h === "beta.lovable.dev" || h.endsWith(".beta.lovable.dev")
  ) {
    return true;
  }
  const label = h.split(".")[0] ?? "";
  return PREVIEW_SUFFIXES.some((s) => h.endsWith(s)) && PREVIEW_LABEL_RE.test(label);
}

export function isAppCacheName(name: string, scope: string): boolean {
  if (name === "pages") return true;
  return WORKBOX_BUCKET_RE.test(name) && name.endsWith(scope);
}

// Deletes only this app's own shell/Workbox caches, leaving any unrelated caches intact.
export async function clearAppCaches(scope?: string): Promise<void> {
  if (typeof window === "undefined" || !("caches" in window)) return;
  const targetScope = scope ?? `${location.origin}/`;
  try {
    const names = await caches.keys();
    const targets = names.filter((n) => isAppCacheName(n, targetScope));
    await Promise.allSettled(targets.map((n) => caches.delete(n)));
  } catch {
    /* ignore storage errors in restricted contexts */
  }
}

function isAppSwRegistration(reg: ServiceWorkerRegistration): boolean {
  const url = reg.active?.scriptURL ?? reg.waiting?.scriptURL ?? reg.installing?.scriptURL ?? "";
  return url.endsWith("/sw.js");
}

// The only place that registers the offline service worker; refuses in dev/preview/iframes.
export async function registerOfflineWorker() {
  if (typeof window === "undefined") return;
  const embeddedOrBypassed = isEmbeddedOrBypassed();
  const refused = !import.meta.env.PROD || embeddedOrBypassed || isPreviewHost(location.hostname);
  if (refused) {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
      await Promise.allSettled(regs.filter(isAppSwRegistration).map((r) => r.unregister()));
    }
    if (embeddedOrBypassed) {
      await clearAppCaches();
    }
    return;
  }
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
