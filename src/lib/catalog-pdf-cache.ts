// Keeps every opened catalog PDF on the device (Cache Storage), keyed by catalog id,
// so it reopens instantly and works with no internet.
const CACHE = "catalog-pdfs";
const keyOf = (id: string) => `/__catalog-pdf/${id}`;

export async function loadCatalogPdf(id: string, remoteUrl: string | null): Promise<Blob | null> {
  if (typeof caches === "undefined") return remoteUrl ? fetchBlob(remoteUrl) : null;
  try {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(keyOf(id));
    // Signed tokens rotate; the object path changes only when the PDF is replaced.
    const source = remoteUrl ? new URL(remoteUrl, window.location.origin).pathname : null;
    if (hit && (!source || hit.headers.get("X-Catalog-Source") === source)) return await hit.blob();
    if (!remoteUrl) return null;
    let res: Response;
    try { res = await fetch(remoteUrl); } catch { return hit ? await hit.blob() : null; }
    if (!res.ok) return hit ? await hit.blob() : null;
    const blob = await res.blob();
    await cache.put(keyOf(id), new Response(blob, { headers: { "Content-Type": "application/pdf", "X-Catalog-Source": source ?? "" } }));
    return blob;
  } catch {
    return remoteUrl ? fetchBlob(remoteUrl) : null;
  }
}

async function fetchBlob(url: string) {
  try { const r = await fetch(url); return r.ok ? await r.blob() : null; } catch { return null; }
}
