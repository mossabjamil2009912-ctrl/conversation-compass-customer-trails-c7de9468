import { describe, it, expect, vi, beforeEach } from "vitest";
import { clearAppCaches, isAppCacheName, isEmbeddedOrBypassed, registerOfflineWorker } from "@/lib/pwa";

describe("pwa iframe & sw=off cache cleanup", () => {
  const scope = "https://conversation-compass-customer-trails.lovable.app/";

  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState({}, "", "/");
  });

  it("matches only app shell and Workbox caches for this scope", () => {
    expect(isAppCacheName("pages", scope)).toBe(true);
    expect(isAppCacheName(`workbox-precache-v2-${scope}`, scope)).toBe(true);
    expect(isAppCacheName(`workbox-runtime-${scope}`, scope)).toBe(true);
    expect(isAppCacheName("firebase-messaging-cache", scope)).toBe(false);
    expect(isAppCacheName("workbox-precache-v2-https://other.example/", scope)).toBe(false);
  });

  it("detects ?sw=off as bypassed", () => {
    expect(isEmbeddedOrBypassed()).toBe(false);
    window.history.replaceState({}, "", "/?sw=off");
    expect(isEmbeddedOrBypassed()).toBe(true);
  });

  it("clearAppCaches removes app caches and preserves unrelated caches", async () => {
    const deleted: string[] = [];
    const mockCaches = {
      keys: vi.fn(async () => [
        "pages",
        `workbox-precache-v2-${scope}`,
        "firebase-messaging-cache",
      ]),
      delete: vi.fn(async (name: string) => {
        deleted.push(name);
        return true;
      }),
    };
    Object.defineProperty(window, "caches", { value: mockCaches, configurable: true });

    await clearAppCaches(scope);
    expect(deleted).toEqual(["pages", `workbox-precache-v2-${scope}`]);
  });

  it("registerOfflineWorker unregisters /sw.js and clears caches when ?sw=off is set", async () => {
    window.history.replaceState({}, "", "/?sw=off");
    const unregisterApp = vi.fn(async () => true);
    const unregisterOther = vi.fn(async () => true);
    const mockSw = {
      getRegistrations: vi.fn(async () => [
        { active: { scriptURL: `${window.location.origin}/sw.js` }, unregister: unregisterApp },
        { active: { scriptURL: `${window.location.origin}/firebase-messaging-sw.js` }, unregister: unregisterOther },
      ]),
      register: vi.fn(),
    };
    const deleted: string[] = [];
    const mockCaches = {
      keys: vi.fn(async () => ["pages", `workbox-precache-v2-${window.location.origin}/`, "other-cache"]),
      delete: vi.fn(async (name: string) => {
        deleted.push(name);
        return true;
      }),
    };
    Object.defineProperty(navigator, "serviceWorker", { value: mockSw, configurable: true });
    Object.defineProperty(window, "caches", { value: mockCaches, configurable: true });

    await registerOfflineWorker();
    expect(unregisterApp).toHaveBeenCalledTimes(1);
    expect(unregisterOther).not.toHaveBeenCalled();
    expect(mockSw.register).not.toHaveBeenCalled();
    expect(deleted).toEqual(["pages", `workbox-precache-v2-${window.location.origin}/`]);
  });
});