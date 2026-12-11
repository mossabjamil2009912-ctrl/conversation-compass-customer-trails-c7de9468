import { useState } from "react";
import { Download, Share2 } from "lucide-react";
import { downloadBlob, shareBlob } from "@/lib/file-share";

/** The only two end-of-window buttons: download the file, or share the file itself. */
export function FileActions({ blob, name, error }: { blob: Blob | null | undefined; name: string; error?: string | null | undefined }) {
  const [msg, setMsg] = useState<string | null>(null);
  const ready = !!blob;
  const cls = "flex flex-1 items-center justify-center gap-1 rounded-md py-2.5 text-sm font-bold disabled:opacity-50";
  return <div className="flex flex-col gap-1 border-t p-2">
    <div className="grid grid-cols-2 gap-2">
      <button type="button" disabled={!ready} onClick={() => { if (blob) { downloadBlob(blob, name); setMsg(null); } }} className={`${cls} bg-primary text-primary-foreground`}><Download className="h-4 w-4" />تحميل</button>
      <button type="button" disabled={!ready} onClick={async () => { if (!blob) return; const r = await shareBlob(blob, name); setMsg(r === "downloaded" ? "تم تحميل الملف — أرفقه في التطبيق الذي تريده" : null); }} className={`${cls} bg-ink text-ink-foreground`}><Share2 className="h-4 w-4" />مشاركة</button>
    </div>
    {error ? <p className="text-center text-xs font-semibold text-destructive">{error}</p>
      : !ready ? <p className="text-center text-xs text-muted-foreground">جارٍ تجهيز الملف...</p>
      : msg && <p className="text-center text-xs font-semibold text-primary">{msg}</p>}
  </div>;
}
