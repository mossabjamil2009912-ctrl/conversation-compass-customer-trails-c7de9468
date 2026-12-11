// Server-only: reads the public catalog library site (catalog-project-compass) through the same
// server functions its own pages call. Function ids are rediscovered from its current bundle,
// so a rebuild of that site does not break the sync.
import { fromJSON, toJSONAsync } from "seroval";

export const REMOTE_ORIGIN = "https://catalog-project-compass.lovable.app";

export type RemoteCatalog = {
  id: string; title: string; description: string; keywords: string;
  category_id: string | null; language: string; page_count: number; created_at: string; cover_url: string | null;
};
export type RemoteList = { categories: { id: string; name: string }[]; catalogs: RemoteCatalog[] };
export type RemoteFile = { id: string; file_url: string | null; category: string | null };

let ids: { list: string; get: string; at: number } | null = null;

async function discover() {
  if (ids && Date.now() - ids.at < 30 * 60_000) return ids;
  const html = await (await fetch(REMOTE_ORIGIN)).text();
  const path = html.match(/\/assets\/catalog\.functions-[\w-]+\.js/)?.[0];
  if (!path) throw new Error("catalog site bundle not found");
  const js = await (await fetch(REMOTE_ORIGIN + path)).text();
  const gets = [...js.matchAll(/method:`GET`\}\)\.handler\(\w+\(`([a-f0-9]{64})`\)\)/g)].map((m) => m[1] ?? "");
  const [list, get] = gets;
  if (!list || !get) throw new Error("catalog site functions not found");
  ids = { list, get, at: Date.now() };
  return ids;
}

async function call<T>(fnId: string, data: unknown): Promise<T> {
  const payload = encodeURIComponent(JSON.stringify(await toJSONAsync({ data, context: {} })));
  const r = await fetch(`${REMOTE_ORIGIN}/_serverFn/${fnId}?payload=${payload}`, {
    headers: { origin: REMOTE_ORIGIN, "x-tsr-serverFn": "true" },
  });
  if (!r.ok) throw new Error(`catalog site ${r.status}`);
  const out = fromJSON(await r.json()) as { result?: T; error?: unknown };
  if (out.error) throw new Error("catalog site error");
  return out.result as T;
}

export async function remoteList(): Promise<RemoteList> {
  const f = await discover();
  return call<RemoteList>(f.list, undefined);
}

export async function remoteFile(id: string): Promise<RemoteFile | null> {
  const f = await discover();
  return call<RemoteFile | null>(f.get, { id });
}

export const absolute = (u: string) => (u.startsWith("http") ? u : REMOTE_ORIGIN + u);
