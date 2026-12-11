import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SupportAlerts } from '@/components/SupportAlerts';
import { useServerFn } from '@tanstack/react-start';
import { QuoteBuilder } from '@/components/QuoteBuilder';
import { CustomerVisLayer } from '@/components/CustomerVisLayer';
import { enterCustomer, getCustomerVisibility, saveCustomerVisibility } from '@/lib/customer-link.functions';
import { toggleHidden } from '@/lib/customer-link';
import { CustomerStart } from '@/components/CustomerSupportChat';
import { useBackLayer } from '@/lib/use-back-layer';
import { enterCustomerMode } from '@/lib/customer-mode';

/** Public entry creates a customer session; CRM previews never replace the admin session. */
export function CustomerExperience({ pw = '', editing = false, publicEntry = false }: { pw?: string; editing?: boolean; publicEntry?: boolean }) {
  const enter = useServerFn(enterCustomer), getVis = useServerFn(getCustomerVisibility), saveVis = useServerFn(saveCustomerVisibility);
  const [ready, setReady] = useState<{ phone: string | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const [error, setError] = useState('');
  const hiddenSet = useMemo(() => new Set(hidden), [hidden]);
  const pending = useRef(Promise.resolve());
  const [systems, setSystems] = useState(false);
  const [chatOpen, setChatOpen] = useState(false), [openReq, setOpenReq] = useState(0), [unseen, setUnseen] = useState(0);
  const openSupport = useCallback(() => { setSystems(false); setOpenReq((n) => n + 1); }, []);
  useBackLayer(systems, () => setSystems(false));
  useEffect(() => enterCustomerMode(), []);
  useEffect(() => {
    let active = true;
    const t = new URLSearchParams(window.location.search).get('t');
    // Sequential: a parallel call would return an empty session token and overwrite the new one.
    void (publicEntry ? enter({ data: t ? { t } : {} }) : Promise.resolve({ phone: null })).then(async (r) => [r, await getVis()] as const)
      .then(([r, v]) => { if (active) { setHidden(v.hidden); setReady(r); } })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [publicEntry, enter, getVis]);
  const toggle = (id: string, show: boolean) => {
    if (!editing) return;
    const next = toggleHidden({ hidden }, id, show).hidden;
    setHidden(next); setError('');
    pending.current = pending.current.then(async () => {
      try { await saveVis({ data: { pw, hidden: next } }); }
      catch { setError('تعذر حفظ الإعدادات، حاول مجدداً'); const v = await getVis(); setHidden(v.hidden); }
    }).catch(() => setError('تعذر حفظ الإعدادات، تحقق من الاتصال'));
  };
  if (!ready) return <p role="status" className="p-8 text-center text-sm text-muted-foreground">{failed ? 'تعذر الفتح؛ تحقق من الاتصال' : 'جارٍ الفتح...'}</p>;
  return <div className="flex h-full min-h-0 flex-col">
    {publicEntry && <SupportAlerts chatOpen={chatOpen} onOpen={openSupport} onCount={setUnseen} />}
    {error && <p role="alert" className="p-2 text-sm text-destructive">{error}</p>}
    <div className="min-h-0 flex-1"><CustomerVisLayer editing={editing} hidden={hiddenSet} onToggle={toggle}>
      {systems || editing ? <QuoteBuilder pw={pw} userMode customerMode presetPhone={ready.phone} /> : <CustomerStart canChat={publicEntry} openReq={openReq} unseen={unseen} onChatChange={setChatOpen} previewPw={publicEntry ? undefined : pw || undefined} onSystems={() => setSystems(true)} />}
    </CustomerVisLayer></div>
  </div>;
}
