// Server-only: copies new or changed catalogs from the catalog site into this app's library
// (file + cover in the private bucket, searchable page text, assistant spec sheet).
import { absolute, remoteFile, remoteList, type RemoteCatalog } from "./catalog-remote.server";
import { planSync } from "./catalog-sync-plan";

const BUCKET = "catalogs";
const revOf = (c: RemoteCatalog) => `${c.created_at}|${c.page_count}|${c.cover_url ?? ""}`;

async function sha256(buf: ArrayBuffer) {
  const h = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function pageText(buf: ArrayBuffer) {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  return { totalPages, pages: text.map((content, i) => ({ page: i + 1, content })) };
}

function chunks(id: string, pages: { page: number; content: string }[]) {
  const rows: { catalog_id: string; page: number; content: string }[] = [];
  for (const p of pages) {
    const t = p.content.replace(/\s+/g, " ").replace(/\u0000/g, "").trim();
    for (let i = 0; i < t.length; i += 1200) rows.push({ catalog_id: id, page: p.page, content: t.slice(Math.max(0, i - 150), i + 1200) });
  }
  return rows;
}

export type SyncResult = { remote: number; imported: string[]; updated: string[]; linked: string[]; skipped: string[]; failed: string[] };

export async function syncRemoteCatalogs(max = 2): Promise<SyncResult> {
  const { supabaseAdmin: db } = await import("@/lib/db.server");
  const list = await remoteList();
  const [{ data: local }, { data: skips }, { data: cats }] = await Promise.all([
    db.from("catalogs").select("id,source_id,source_rev,file_sha256,title"),
    db.from("catalog_sync_skips").select("source_id,source_rev"),
    db.from("catalog_categories").select("id,name"),
  ]);
  const skipped = new Map((skips ?? []).map((s) => [s.source_id, s.source_rev]));
  const byId = new Map(list.catalogs.map((c) => [c.id, c]));
  const plan = planSync(list.catalogs.map((c) => ({ id: c.id, rev: revOf(c) })), local ?? [], skipped, max);
  const res: SyncResult = { remote: list.catalogs.length, imported: [], updated: [], linked: [], skipped: [], failed: [] };
  const catNames = new Map((cats ?? []).map((c) => [c.name, c.id]));
  const remoteCat = new Map(list.categories.map((c) => [c.id, c.name]));

  async function categoryId(c: RemoteCatalog) {
    const name = c.category_id ? remoteCat.get(c.category_id) : undefined;
    if (!name) return null;
    const have = catNames.get(name);
    if (have) return have;
    const { data } = await db.from("catalog_categories").insert({ name }).select("id").single();
    if (data) catNames.set(name, data.id);
    return data?.id ?? null;
  }

  for (const a of plan) {
    const c = byId.get(a.sourceId);
    if (!c) continue;
    try {
      const f = await remoteFile(c.id);
      if (!f?.file_url) throw new Error("no file");
      const fr = await fetch(absolute(f.file_url));
      if (!fr.ok) throw new Error(`file ${fr.status}`);
      const buf = await fr.arrayBuffer();
      const hash = await sha256(buf);
      const rev = revOf(c);

      if (a.kind === "import") {
        const same = (local ?? []).find((l) => l.file_sha256 === hash);
        if (same && !same.source_id) {
          await db.from("catalogs").update({ source_id: c.id, source_rev: rev }).eq("id", same.id);
          same.source_id = c.id;
          res.linked.push(c.title); continue;
        }
        if (same) {
          await db.from("catalog_sync_skips").upsert({ source_id: c.id, source_rev: rev, reason: `duplicate of ${same.id}` });
          res.skipped.push(c.title); continue;
        }
      }

      const id = a.localId ?? crypto.randomUUID();
      const stamp = Date.now().toString().slice(-8);
      const filePath = `files/${id}-${stamp}.pdf`;
      const up = await db.storage.from(BUCKET).upload(filePath, buf, { contentType: "application/pdf", upsert: true });
      if (up.error) throw new Error(up.error.message);
      let coverPath: string | null = null;
      if (c.cover_url) {
        const cr = await fetch(absolute(c.cover_url));
        if (cr.ok) {
          coverPath = `covers/${id}-${stamp}.jpg`;
          const cu = await db.storage.from(BUCKET).upload(coverPath, await cr.arrayBuffer(), { contentType: cr.headers.get("content-type") ?? "image/jpeg", upsert: true });
          if (cu.error) coverPath = null;
        }
      }
      const { totalPages, pages } = await pageText(buf);
      const rows = chunks(id, pages);
      const fields = {
        title: c.title, description: c.description ?? "", keywords: c.keywords ?? "", category_id: await categoryId(c),
        language: c.language === "ar" ? "ar" : "en", file_path: filePath, cover_path: coverPath,
        page_count: totalPages || c.page_count, source_id: c.id, source_rev: rev, file_sha256: hash,
      };
      if (a.kind === "update" && a.localId) {
        const { data: old } = await db.from("catalogs").select("file_path,cover_path").eq("id", a.localId).maybeSingle();
        const { error } = await db.from("catalogs").update(fields).eq("id", a.localId);
        if (error) throw new Error(error.message);
        await db.from("catalog_chunks").delete().eq("catalog_id", a.localId);
        const stale = [old?.file_path, old?.cover_path].filter((p): p is string => !!p && p !== filePath && p !== coverPath);
        if (stale.length) await db.storage.from(BUCKET).remove(stale);
      } else {
        const { error } = await db.from("catalogs").insert({ id, ...fields });
        if (error) throw new Error(error.message);
      }
      for (let i = 0; i < rows.length; i += 300) await db.from("catalog_chunks").insert(rows.slice(i, i + 300));
      const { buildProfile } = await import("@/lib/catalog-assistant.server");
      await buildProfile(id);
      (a.kind === "update" ? res.updated : res.imported).push(c.title);
    } catch (e) {
      console.error("catalog sync failed", c.id, e);
      res.failed.push(c.title);
    }
  }
  return res;
}
