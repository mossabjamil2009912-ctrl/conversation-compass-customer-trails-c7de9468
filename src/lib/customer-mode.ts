import { useSyncExternalStore } from "react";

// Counts mounted customer screens (public /customer or the CRM copy) so the
// assistant bubble applies customer behaviour on both.
let count = 0;
const subs = new Set<() => void>();
export function enterCustomerMode() { count++; subs.forEach((f) => f()); return () => { count--; subs.forEach((f) => f()); }; }
export function useCustomerMode() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => count > 0, () => false);
}
