import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supportUnseen } from "@/lib/customer-support.functions";
import { getSupportSeen, shouldNotify } from "@/lib/support-notify";

/** In-app alert (toast + short tone) for support replies while the customer is outside the chat. */
export function SupportAlerts({ chatOpen, onOpen, onCount }: { chatOpen: boolean; onOpen: () => void; onCount: (n: number) => void }) {
  const unseen = useServerFn(supportUnseen);
  const q = useQuery({ queryKey: ["support-unseen"], queryFn: () => unseen({ data: { after: getSupportSeen() } }), refetchInterval: chatOpen ? false : 10000, enabled: !chatOpen });
  const alerted = useRef<string | null>(null);
  useEffect(() => { onCount(chatOpen ? 0 : q.data?.count ?? 0); }, [q.data, chatOpen, onCount]);
  useEffect(() => {
    const m = q.data?.latest;
    if (!m || alerted.current === m.id || !shouldNotify(m, getSupportSeen(), chatOpen)) return;
    alerted.current = m.id;
    beep();
    toast("رد جديد من الدعم الفني", { description: m.text.slice(0, 120), action: { label: "فتح", onClick: onOpen }, duration: 8000 });
  }, [q.data, chatOpen, onOpen]);
  // A tapped phone notification (service worker) or a ?support=1 link opens the chat.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("support") === "1") onOpen();
    const h = (e: MessageEvent) => { if ((e.data as { type?: string } | null)?.type === "actes-open-support") onOpen(); };
    navigator.serviceWorker?.addEventListener("message", h);
    return () => navigator.serviceWorker?.removeEventListener("message", h);
  }, [onOpen]);
  return null;
}

function beep() {
  try {
    const ctx = new AudioContext(), o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 880; g.gain.setValueAtTime(0.15, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.4);
  } catch { /* sound blocked until the user taps; the toast still shows */ }
}
