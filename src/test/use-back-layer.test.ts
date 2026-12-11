import { describe, expect, it, vi } from "vitest";
import { createBackStack, subscribeToBackLayers, type BackWindowLike } from "@/lib/use-back-layer";

function makeMockWindow(initialHref = "https://app.example/acts") {
  const entries: unknown[] = [{ initial: true }];
  let index = 0;
  const listeners = new Set<() => void>();
  let href = initialHref;

  const firePop = () => {
    for (const fn of [...listeners]) fn();
  };

  const win: BackWindowLike = {
    get location() {
      return { href };
    },
    history: {
      pushState(data) {
        entries.splice(index + 1);
        entries.push(data);
        index = entries.length - 1;
      },
      replaceState(data) {
        entries[index] = data;
      },
      go(delta = 0) {
        index = Math.max(0, Math.min(entries.length - 1, index + delta));
        firePop();
      },
    },
    addEventListener(_type, fn) {
      listeners.add(fn);
    },
    removeEventListener(_type, fn) {
      listeners.delete(fn);
    },
  };

  return {
    win,
    setHref: (next: string) => { href = next; },
    pressBack: () => win.history.go(-1),
    historyIndex: () => index,
    historyLength: () => entries.length,
  };
}

describe("createBackStack", () => {
  it("closes only the topmost layer on each hardware Back press (LIFO)", () => {
    const mock = makeMockWindow();
    const stack = createBackStack(mock.win);
    const closed: string[] = [];

    stack.push(() => closed.push("step"));
    stack.push(() => closed.push("pdf-modal"));
    expect(stack.size()).toBe(2);
    expect(mock.historyIndex()).toBe(2);

    mock.pressBack();
    expect(closed).toEqual(["pdf-modal"]);
    expect(stack.size()).toBe(1);
    expect(mock.historyIndex()).toBe(1);

    mock.pressBack();
    expect(closed).toEqual(["pdf-modal", "step"]);
    expect(stack.size()).toBe(0);
    expect(mock.historyIndex()).toBe(0);
  });

  it("ignores synthetic popstate when a layer closes via an in-app button", async () => {
    const mock = makeMockWindow();
    const stack = createBackStack(mock.win);
    const onLowerBack = vi.fn();
    const onUpperBack = vi.fn();

    stack.push(onLowerBack);
    const upperId = stack.push(onUpperBack);

    stack.remove(upperId);
    await Promise.resolve();

    expect(onUpperBack).not.toHaveBeenCalled();
    expect(onLowerBack).not.toHaveBeenCalled();
    expect(stack.size()).toBe(1);
    expect(mock.historyIndex()).toBe(1);

    mock.pressBack();
    expect(onLowerBack).toHaveBeenCalledTimes(1);
    expect(stack.size()).toBe(0);
  });

  it("reuses the history slot when one modal closes and another opens in the same commit", async () => {
    const mock = makeMockWindow();
    const stack = createBackStack(mock.win);
    const onSecondBack = vi.fn();

    const firstId = stack.push(vi.fn());
    stack.remove(firstId);
    stack.push(onSecondBack);
    await Promise.resolve();

    expect(stack.size()).toBe(1);
    expect(mock.historyIndex()).toBe(1);

    mock.pressBack();
    expect(onSecondBack).toHaveBeenCalledTimes(1);
    expect(mock.historyIndex()).toBe(0);
  });

  it("does not roll back history if the route href changed before unmount cleanup", async () => {
    const mock = makeMockWindow("https://app.example/acts");
    const stack = createBackStack(mock.win);

    const id = stack.push(vi.fn());
    expect(mock.historyIndex()).toBe(1);

    mock.setHref("https://app.example/user");
    stack.remove(id);
    await Promise.resolve();

    expect(mock.historyIndex()).toBe(1);
  });

  it("tells subscribers the live layer count so a screen can show its own Back button", () => {
    const mock = makeMockWindow("https://app.example/customer");
    const stack = createBackStack(mock.win);
    const seen: number[] = [];
    const unsubscribe = subscribeToBackLayers(() => seen.push(stack.size()));

    const first = stack.push(vi.fn());
    const second = stack.push(vi.fn());
    expect(seen).toEqual([1, 2]);

    mock.pressBack();
    expect(seen).toEqual([1, 2, 1]);

    stack.remove(first);
    expect(seen).toEqual([1, 2, 1, 0]);

    unsubscribe();
    stack.push(vi.fn());
    expect(seen).toEqual([1, 2, 1, 0]);
    expect(stack.size()).toBe(1);
    void second;
  });
});