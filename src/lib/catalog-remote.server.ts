// Server-only: use the source library's stable public export, never its private RPC protocol.
import { z } from "zod";

export const REMOTE_ORIGIN = "https://catalog-project-compass.lovable.app";

export type RemoteCatalog = {
  id: string; title: string; description: string; keywords: string;
  category_id: string | null; language: string; page_count: number; created_at: string; cover_url: string | null;
};
export type RemoteList = { categories: { id: string; name: string }[]; catalogs: RemoteCatalog[] };
export type RemoteFile = { id: string; file_url: string | null; category: string | null };

const schema = z.object({
  categories: z.array(z.object({ id: z.string(), name: z.string() })),
  catalogs: z.array(z.object({
    id: z.string().uuid(), title: z.string(), description: z.string().default(""), keywords: z.string().default(""),
    category_id: z.string().nullable().default(null), language: z.string().default("en"),
    page_count: z.number().default(0), created_at: z.string(), cover_url: z.string().nullable().default(null),
    file_url: z.string().url(),
  })),
});
let cached: { at: number; value: z.infer<typeof schema> } | null = null;
async function readExport() {
  if (cached && Date.now() - cached.at < 60_000) return cached.value;
  const response = await fetch(`${REMOTE_ORIGIN}/api/public/library-export`, { signal: AbortSignal.timeout(20_000), redirect: "manual" });
  if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) throw new Error("التحديث التلقائي يحتاج نشر تصدير المكتبة في حسابها الأصلي؛ الملفات المنقولة متاحة هنا.");
  const value = schema.parse(await response.json());
  cached = { at: Date.now(), value };
  return value;
}

export async function remoteList(): Promise<RemoteList> {
  return readExport();
}

export async function remoteFile(id: string): Promise<RemoteFile | null> {
  const list = await readExport();
  const entry = list.catalogs.find((c) => c.id === id);
  return entry ? { id: entry.id, file_url: entry.file_url, category: entry.category_id } : null;
}

export const absolute = (u: string) => (u.startsWith("http") ? u : REMOTE_ORIGIN + u);
