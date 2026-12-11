// Per-builder, memory-only cache: reopening the same quote must not insert it again.
export function createQuoteAutosaver<T>() {
  const saves = new Map<string, Promise<T>>();
  return {
    async ensure(enabled: boolean, signature: string, save: () => Promise<T>): Promise<T | null> {
      if (!enabled) return null;
      const existing = saves.get(signature);
      if (existing) return existing;
      const pending = Promise.resolve().then(save);
      saves.set(signature, pending);
      try {
        return await pending;
      } catch (error) {
        if (saves.get(signature) === pending) saves.delete(signature);
        throw error;
      }
    },
    reset() { saves.clear(); },
  };
}