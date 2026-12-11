import { useEffect, useRef, useState } from "react";
import { ArrowUp, Download, Eye, FileText, Loader2, Mic, Square, Volume2, X } from "lucide-react";
import type { ReactNode } from "react";
import { PdfView } from "@/components/PdfView";
import { findCatalogFile } from "@/lib/catalogs.functions";
import { useBackLayer } from "@/lib/use-back-layer";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import logo from "@/assets/actes-logo.png";
import { fixVoiceText } from "@/lib/voice-fix";
import { spokenText, pickMaleVoice } from "@/lib/speech-voice";
import { fetchWithQuoteSession } from "@/lib/quote-session-transport";
import { rememberedAdmin } from "@/lib/remembered-admin";
import { Button } from "@/components/ui/button";

type Msg = { role: "user" | "assistant"; content: string; file?: { title: string; url: string | null; media_type: string } };

export const OPEN_ASSISTANT_EVENT = "actes:open-assistant";

const SUGGEST = ["كم سعر سوليس 50؟", "ما حالة محطتي الآن؟", "كيف أربط رقم العميل بالمحطة؟"];

/** Floating smart assistant for the catalogs: short, direct answers from the catalogs. */
export function CatalogAssistant({ launcher, side = "left" }: { launcher?: (open: () => void) => ReactNode; side?: "left" | "right" } = {}) {
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState<{ title: string; url: string; media_type: string } | null>(null);
  useBackLayer(open, closeAssistant);
  useBackLayer(Boolean(open && viewing), () => setViewing(null));
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [rec, setRec] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [playing, setPlaying] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const srRef = useRef<{ stop: () => void } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);
  useEffect(() => { if ("speechSynthesis" in window) window.speechSynthesis.getVoices(); }, []);
  // The corner bubble's instance can also be opened from elsewhere (customer «المساعد الذكي» button).
  useEffect(() => {
    if (!launcher) return;
    const on = () => setOpen(true);
    window.addEventListener(OPEN_ASSISTANT_EVENT, on);
    return () => window.removeEventListener(OPEN_ASSISTANT_EVENT, on);
  }, [launcher]);

  function stopAudio() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    audioRef.current?.pause();
    audioRef.current = null;
    setPlaying(null);
  }
  function closeAssistant() {
    stopAudio();
    const recognition = srRef.current;
    srRef.current = null;
    recognition?.stop();
    setRec(false);
    setVoiceError("");
    setViewing(null);
    setOpen(false);
  }
  async function speak(text: string, idx: number) {
    stopAudio();
    setPlaying(idx);
    const done = () => setPlaying((p) => (p === idx ? null : p));
    try {
      const r = await fetch("/api/public/assistant-speech", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: spokenText(text) }) });
      if (!r.ok) throw new Error("speech");
      const url = URL.createObjectURL(await r.blob());
      const a = new Audio(url);
      audioRef.current = a;
      a.onended = () => { URL.revokeObjectURL(url); done(); };
      a.onerror = done;
      await a.play();
      return;
    } catch { /* fall back to the device voice */ }
    if (!("speechSynthesis" in window)) { done(); return; }
    const { voice, pitch } = pickMaleVoice(window.speechSynthesis.getVoices());
    const u = new SpeechSynthesisUtterance(spokenText(text));
    if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = "ar-SA";
    u.pitch = pitch;
    u.rate = 0.95;
    u.onend = () => setPlaying((p) => (p === idx ? null : p));
    u.onerror = () => setPlaying((p) => (p === idx ? null : p));
    setPlaying(idx);
    window.speechSynthesis.speak(u);
  }

  // Device speech recognition: talk instead of typing (where the browser supports it).
  function toggleRec() {
    if (rec) { srRef.current?.stop(); return; }
    stopAudio();
    setVoiceError("");
    const W = window as unknown as Record<string, unknown>;
    const SR = (W["SpeechRecognition"] || W["webkitSpeechRecognition"]) as
      | (new () => { lang: string; interimResults: boolean; continuous: boolean;
          onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          onend: () => void; onerror: (e: { error: string }) => void; start: () => void; stop: () => void })
      | undefined;
    if (!SR) { setVoiceError("هذا المتصفح لا يدعم الإدخال الصوتي؛ جرّب Chrome أو Edge، أو اكتب سؤالك."); return; }
    const r = new SR();
    r.lang = "ar-YE"; r.interimResults = false; r.continuous = false;
    let got = "";
    r.onresult = (e) => { got = Array.from(e.results).map((x) => x[0]?.transcript ?? "").join(" "); };
    r.onerror = (e) => {
      if (srRef.current !== r) return;
      got = "";
      setRec(false);
      const errors: Record<string, string> = {
        "not-allowed": "الميكروفون محظور؛ اسمح به من إعدادات الموقع بجانب شريط العنوان، وتحقق من إذن الميكروفون في إعدادات الجهاز.",
        "service-not-allowed": "خدمة الإدخال الصوتي غير مسموحة؛ تحقق من أذونات المتصفح أو جرّب Chrome أو Edge.",
        "audio-capture": "لم يتم العثور على ميكروفون متاح؛ تحقق من توصيله واختياره في إعدادات الجهاز.",
        "network": "تعذر الاتصال بخدمة الصوت؛ تحقق من الإنترنت وحاول مجدداً.",
        "no-speech": "لم أسمع صوتاً؛ اقترب من الميكروفون وحاول مجدداً.",
        "language-not-supported": "خدمة الصوت لا تدعم العربية في هذا المتصفح؛ جرّب متصفحاً آخر أو اكتب سؤالك.",
      };
      if (e.error !== "aborted") setVoiceError(errors[e.error] ?? "تعذر تشغيل الميكروفون؛ تحقق من الأذونات وحاول مجدداً.");
    };
    r.onend = () => {
      if (srRef.current !== r) return;
      setRec(false); srRef.current = null;
      if (got.trim()) void send(fixVoiceText(got), true);
    };
    srRef.current = r;
    try { r.start(); setRec(true); } catch {
      srRef.current = null; setRec(false);
      setVoiceError("تعذر بدء الميكروفون؛ تحقق من إذن الموقع والميكروفون في إعدادات الجهاز، ثم حاول مجدداً.");
    }
  }

  async function send(text: string, voice = false) {
    const q = text.trim();
    if (!q || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: q }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    try {
      const previous = msgs.filter((m) => m.role === "user").at(-1)?.content;
      const f = await findCatalogFile({ data: { text: q, ...(previous ? { previous } : {}) } });
      if (f) {
        const reply: Msg = f.kind === "one"
          ? { role: "assistant", content: f.url ? `تفضل، **${f.title}**:` : `**${f.title}** — الملف غير متاح حالياً.`, file: { title: f.title, url: f.url, media_type: f.media_type } }
          : f.kind === "ask"
            ? { role: "assistant", content: `حدد الموديل أو القدرة المطلوبة. المتوفر:\n${f.options.slice(0, 12).map((o) => `- ${o}`).join("\n")}` }
            : { role: "assistant", content: f.options.length ? `لا يوجد ملف مطابق${f.kw ? ` للقدرة ${f.kw}` : ""}. المتوفر:\n${f.options.slice(0, 12).map((o) => `- ${o}`).join("\n")}` : "لا يوجد ملف من النوع المطلوب لهذه العلامة حالياً." };
        setMsgs((m) => [...m, reply]);
        return;
      }
      const password = rememberedAdmin();
      const r = await fetchWithQuoteSession("/api/public/catalog-assistant", {
        method: "POST",
        headers: { "content-type": "application/json", ...(password ? { "x-actes-assistant-password": password } : {}) },
        body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })) }),
      });
      if (voice) {
        const at = next.length - 1;
        void fetch("/api/public/catalog-fix-question", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q }) })
          .then((x) => x.json() as Promise<{ q?: string }>)
          .then((j) => { const f = j.q?.trim(); if (f) setMsgs((m) => m.map((x, i) => (i === at && x.role === "user" ? { ...x, content: f } : x))); })
          .catch(() => {});
      }
      if (!r.ok || !r.body) throw new Error();
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let out = "";
      setMsgs((m) => [...m, { role: "assistant", content: "" }]);
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        out += dec.decode(value, { stream: true });
        const t = out;
        setMsgs((m) => { const c = [...m]; c[c.length - 1] = { role: "assistant", content: t }; return c; });
      }
      if (voice && out) speak(out, next.length);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: navigator.onLine ? "عذراً، حدث خطأ. حاول مرة أخرى." : "المساعد يحتاج اتصالاً بالإنترنت." }]);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    if (launcher) return <>{launcher(() => setOpen(true))}</>;
    return (
      <button onClick={() => setOpen(true)} aria-label="المساعد الذكي"
        className="fixed bottom-5 left-5 z-40 flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-[3px] border-foreground bg-card p-1.5 shadow-lg ring-2 ring-primary/40 ring-offset-2 ring-offset-background transition-transform hover:scale-105">
        <span className="logo-fx h-full w-full"><img src={logo} alt="ACTES" className="h-full w-full object-contain" /></span>
      </button>
    );
  }

  return (
    <div dir="rtl" className={`fixed inset-x-[40px] bottom-3 z-50 flex h-[min(calc(78vh+76px),calc(100dvh-24px))] flex-col overflow-hidden rounded-2xl border-[3px] border-[#d71920] [border-block-end-color:#1d4ed8] [border-inline-start-color:#1d4ed8] bg-background text-foreground shadow-2xl sm:inset-x-auto ${side === "right" ? "sm:right-5" : "sm:left-5"} sm:w-[324px]`}>
      <div className="flex shrink-0 items-center justify-between gap-2 bg-ink px-3 py-2 text-ink-foreground">
        <div className="flex min-w-0 flex-1 items-center gap-2 font-semibold">
          <span className="logo-fx shrink-0"><img src={logo} alt="" className="h-7 w-7 rounded-full bg-card object-contain p-0.5" /></span>
          <span className="truncate">المساعد الذكي</span>
        </div>
        <Button type="button" variant="ghost" size="icon" onClick={closeAssistant} aria-label="إغلاق المساعد" title="إغلاق المساعد" className="shrink-0 border border-ink-foreground/30 bg-ink-foreground/10 text-ink-foreground hover:bg-ink-foreground/20 hover:text-ink-foreground">
          <X />
        </Button>
      </div>
      {viewing && (
        <div className="flex shrink-0 items-center gap-2 border-b border-border bg-muted px-3 py-1.5">
          <FileText className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 truncate text-xs font-semibold" title={viewing.title}>{viewing.title}</span>
          <Button type="button" variant="outline" size="icon" onClick={() => setViewing(null)} aria-label="إغلاق الملف والعودة للمحادثة" title="إغلاق الملف والعودة للمحادثة" className="shrink-0"><X /></Button>
        </div>
      )}
      {viewing && <div className="flex min-h-0 flex-1 flex-col">{viewing.media_type === "youtube" ? <iframe src={viewing.url} title={viewing.title} allowFullScreen className="aspect-video w-full border-0" /> : viewing.media_type === "video" ? <video src={viewing.url} controls playsInline className="aspect-video w-full" /> : <PdfView url={viewing.url} autoRotate={false} />}</div>}
      <div className={`flex-1 space-y-3 overflow-y-auto p-3 ${viewing ? "hidden" : ""}`}>
        {msgs.length === 0 && (
          <div className="space-y-3 pt-4 text-center">
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGEST.map((s) => (
                <button key={s} onClick={() => void send(s)} className="rounded-full border border-border bg-card px-3 py-1.5 text-xs hover:border-primary">{s}</button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-start" : "justify-end"}`}>
            <div className={`max-w-[88%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${m.role === "user" ? "bg-primary text-primary-foreground" : "border border-border bg-card"}`}>
              {m.role === "assistant" ? (
                <>
                  <div className="prose-sm [&_strong]:font-bold [&_table]:my-1 [&_table]:w-full [&_td]:border [&_td]:border-border [&_td]:px-1.5 [&_th]:border [&_th]:border-border [&_th]:px-1.5 [&_ul]:list-disc [&_ul]:pr-4">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content || "…"}</ReactMarkdown>
                  </div>
                  {m.file && (
                    <div className="mt-2 rounded-xl border border-border bg-background p-2">
                      <div className="mb-2 flex items-center gap-2 text-xs font-semibold"><FileText className="h-4 w-4 shrink-0 text-primary" /><span className="line-clamp-2">{m.file.title}</span></div>
                      {m.file.url ? (
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => { const file = m.file; if (file?.url) setViewing({ title: file.title, url: file.url, media_type: file.media_type }); }} className="flex-1 gap-1"><Eye className="h-3.5 w-3.5" />فتح</Button>
                          {m.file.media_type !== "youtube" && <a href={m.file.url} download={`${m.file.title}.${m.file.media_type === "video" ? "mp4" : "pdf"}`} className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-border px-2 py-1.5 text-xs"><Download className="h-3.5 w-3.5" />تحميل</a>}
                        </div>
                      ) : <p className="text-xs text-muted-foreground">الملف غير مرفوع بعد</p>}
                    </div>
                  )}
                  {m.content && (
                    <button onClick={() => (playing === i ? stopAudio() : speak(m.content, i))} aria-label="استماع" className="mt-1 text-muted-foreground hover:text-primary">
                      {playing === i ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                    </button>
                  )}
                </>
              ) : m.content}
            </div>
          </div>
        ))}
        {busy && <div className="flex justify-end"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>}
        <div ref={endRef} />
      </div>
      {!viewing && voiceError && <p role="alert" className="shrink-0 border-t border-border bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive">{voiceError}</p>}
      <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className={`${viewing ? "hidden" : "flex"} shrink-0 items-center gap-2 border-t border-border p-2`}>
        <Button type="button" size="icon" variant={rec ? "destructive" : "secondary"} onClick={toggleRec} aria-label={rec ? "إيقاف التسجيل" : "تحدث"} title={rec ? "إيقاف التسجيل" : "تحدث"} className="shrink-0 rounded-full">
          {rec ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </Button>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={rec ? "أستمع…" : "اكتب سؤالك…"}
          className="min-w-0 flex-1 rounded-full border border-border bg-card px-4 py-2.5 text-sm outline-none focus:border-primary" />
        <button type="submit" disabled={!input.trim() || busy} aria-label="إرسال" className="rounded-full bg-primary p-2.5 text-primary-foreground disabled:opacity-40">
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
