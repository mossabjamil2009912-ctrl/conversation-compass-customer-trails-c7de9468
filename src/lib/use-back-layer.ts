import { useEffect, useRef, useState, useSyncExternalStore } from "react";

export interface BackWindowLike {
  history: Pick<History, "pushState" | "replaceState" | "go">;
  location: Pick<Location, "href">;
  addEventListener: (type: "popstate", fn: () => void) => void;
  removeEventListener: (type: "popstate", fn: () => void) => void;
}

interface LayerEntry {
  id: number;
  href: string;
  onBack: () => void;
  onPopped: () => void;
}

export interface BackStack {
  push: (onBack: () => void, onPopped?: () => void) => number;
  remove: (id: number) => void;
  size: () => number;
  dispose: () => void;
}

const layerListeners = new Set<() => void>();
let lastBackAt = 0;

/** Records that the user just stepped back (Back button or an in-app back control). */
export function markSteppedBack(): void { lastBackAt = Date.now(); }

/** True right after a back step, so auto-advancing screens step back past themselves instead. */
export function steppedBackRecently(ms = 1000): boolean { return Date.now() - lastBackAt < ms; }

/** Subscribes to open/closed changes of any back layer; returns the unsubscribe function. */
export function subscribeToBackLayers(fn: () => void): () => void {
  layerListeners.add(fn);
  return () => { layerListeners.delete(fn); };
}

function notifyBackLayers() {
  for (const fn of [...layerListeners]) fn();
}

/**
 * Manages a LIFO stack of dismissible UI layers backed by browser history entries,
 * so the mobile hardware/gesture Back button closes one layer or step at a time
 * and only leaves the app from the root screen.
 */
export function createBackStack(win: BackWindowLike): BackStack {
  const stack: LayerEntry[] = [];
  let nextId = 1;
  let pendingBacks = 0;
  let pendingHref: string | null = null;
  let ignorePopCount = 0;
  let flushScheduled = false;
  let listening = false;

  const onPopState = () => {
    if (ignorePopCount > 0) {
      ignorePopCount -= 1;
      return;
    }
    const top = stack.pop();
    if (!top) return;
    markSteppedBack();
    top.onBack();
    top.onPopped();
    notifyBackLayers();
  };

  const ensureListener = () => {
    if (listening) return;
    listening = true;
    win.addEventListener("popstate", onPopState);
  };

  const scheduleFlush = () => {
    if (flushScheduled) return;
    flushScheduled = true;
    queueMicrotask(() => {
      flushScheduled = false;
      const count = pendingBacks;
      const href = pendingHref;
      pendingBacks = 0;
      pendingHref = null;
      if (count > 0 && href === win.location.href) {
        ignorePopCount += 1;
        win.history.go(-count);
      }
    });
  };

  return {
    push(onBack, onPopped = () => {}) {
      ensureListener();
      const id = nextId++;
      const href = win.location.href;
      if (pendingBacks > 0 && pendingHref === href) {
        pendingBacks -= 1;
        win.history.replaceState({ __actesLayer: id }, "");
      } else {
        win.history.pushState({ __actesLayer: id }, "");
      }
      stack.push({ id, href, onBack, onPopped });
      notifyBackLayers();
      return id;
    },
    remove(id) {
      const idx = stack.findIndex((e) => e.id === id);
      if (idx === -1) return;
      const [entry] = stack.splice(idx, 1);
      notifyBackLayers();
      if (entry && win.location.href === entry.href) {
        pendingBacks += 1;
        pendingHref = entry.href;
        scheduleFlush();
      }
    },
    size: () => stack.length,
    dispose() {
      stack.length = 0;
      pendingBacks = 0;
      pendingHref = null;
      ignorePopCount = 0;
      if (listening) {
        listening = false;
        win.removeEventListener("popstate", onPopState);
      }
      notifyBackLayers();
    },
  };
}

let defaultStack: BackStack | null = null;

function getDefaultBackStack(): BackStack {
  if (!defaultStack) defaultStack = createBackStack(window);
  return defaultStack;
}

/**
 * Registers an active UI layer (modal, drawer, sub-tab, or wizard step > 0)
 * so pressing the phone Back button runs `onBack` instead of exiting the app.
 */
export function useBackLayer(active: boolean, onBack: () => void): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  const [rev, setRev] = useState(0);

  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const stack = getDefaultBackStack();
    const id = stack.push(
      () => onBackRef.current(),
      () => setRev((r) => r + 1),
    );
    return () => {
      stack.remove(id);
    };
  }, [active, rev]);
}

/**
 * Live count of open back layers, so a screen can show its own Back button only
 * while there is a step inside the app to return to.
 */
export function useBackLayerCount(): number {
  return useSyncExternalStore(
    subscribeToBackLayers,
    () => (typeof window === "undefined" ? 0 : getDefaultBackStack().size()),
    () => 0,
  );
}