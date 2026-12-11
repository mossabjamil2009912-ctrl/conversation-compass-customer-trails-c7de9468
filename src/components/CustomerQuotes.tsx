import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight } from "lucide-react";
import { listCustomerQuotes } from "@/lib/customer-link.functions";
import { QuoteDetail } from "@/components/UserTeamDialog";
import { useBackLayer } from "@/lib/use-back-layer";

type Group = Awaited<ReturnType<typeof listCustomerQuotes>>[number];
type Quote = Group["quotes"][number];
const money = (n: number) => `$${Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** «إرشيف عروض العملاء»: people who made quotes from the customer link, then their quotes. */
export function CustomerQuotes({ pw }: { pw: string }) {
  const list = useServerFn(listCustomerQuotes);
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [who, setWho] = useState<Group | null>(null);
  const [q, setQ] = useState<Quote | null>(null);
  useEffect(() => { list({ data: { pw } }).then(setGroups).catch((e: Error) => setErr(e.message)); }, [pw, list]);
  useBackLayer(who !== null && q === null, () => setWho(null));
  useBackLayer(q !== null, () => setQ(null));
  const back = q ? () => setQ(null) : who ? () => setWho(null) : null;
  return <div dir="rtl" className="space-y-3 p-3">
    <div className="flex items-center gap-2">{back && <button onClick={back} aria-label="رجوع"><ArrowRight className="h-4 w-4" /></button>}
      <h2 className="font-bold">{q ? q.quote_no : who ? `عروض ${who.name}` : "مسار العملاء — عروض الأسعار"}</h2></div>
    {err ? <p className="text-sm text-destructive">{err}</p>
      : !groups ? <p className="text-sm text-muted-foreground">جارٍ التحميل...</p>
      : q ? <QuoteDetail q={q} />
      : who ? who.quotes.map((x) => <button key={x.id} onClick={() => setQ(x)} className="flex w-full items-center justify-between rounded-lg border border-border p-3 text-right hover:bg-muted">
          <span><b>{x.quote_no}</b><span className="block text-xs text-muted-foreground">{new Date(x.created_at).toLocaleString("ar")}</span></span><span className="font-bold">{money(x.total)}</span></button>)
      : groups.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد عروض من رابط العملاء بعد</p>
      : groups.map((g) => <button key={g.key} onClick={() => setWho(g)} className="flex w-full items-center justify-between rounded-lg border border-border p-3 text-right hover:bg-muted">
          <span><b>{g.name}</b>{g.phone && <span dir="ltr" className="block text-xs text-muted-foreground">{g.phone}</span>}</span>
          <span className="rounded-full bg-primary px-2 text-xs text-primary-foreground">{g.quotes.length}</span></button>)}
  </div>;
}
