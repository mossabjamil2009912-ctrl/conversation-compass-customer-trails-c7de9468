// Groups customer-link quotes by the person who made them (phone first, else name).
import { normName, normPhone } from "./user-team";

export type CustomerQuoteRow = { id: string; customer_name: string | null; phone: string | null; created_at: string };
export type CustomerGroup<T extends CustomerQuoteRow> = { key: string; name: string; phone: string | null; quotes: T[] };

export function groupCustomerQuotes<T extends CustomerQuoteRow>(rows: T[]): CustomerGroup<T>[] {
  const map = new Map<string, CustomerGroup<T>>();
  for (const r of rows) {
    const p = r.phone ? normPhone(r.phone) : "";
    const n = normName(r.customer_name ?? "");
    const key = p ? `p:${p}` : `n:${n || "?"}`;
    const g = map.get(key) ?? { key, name: r.customer_name?.trim() || "بدون اسم", phone: r.phone, quotes: [] };
    if (g.name === "بدون اسم" && r.customer_name?.trim()) g.name = r.customer_name.trim();
    g.quotes.push(r);
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => (b.quotes[0]?.created_at ?? "").localeCompare(a.quotes[0]?.created_at ?? ""));
}
