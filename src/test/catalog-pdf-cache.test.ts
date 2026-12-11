import { afterEach, describe, expect, it, vi } from "vitest";
import { loadCatalogPdf } from "@/lib/catalog-pdf-cache";

afterEach(() => vi.unstubAllGlobals());

async function text(blob: Blob | null) {
  if (!blob) return null;
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsText(blob);
  });
}

function mockCache(source: string | null) {
  const headers = new Headers();
  if (source) headers.set("X-Catalog-Source", source);
  const hit = new Response("old-pdf", { headers });
  const put = vi.fn(async () => undefined);
  vi.stubGlobal("caches", { open: async () => ({ match: async () => hit, put }) });
  return put;
}

describe("catalog PDF replacement", () => {
  it("downloads the new object instead of returning the previous offline PDF", async () => {
    const put = mockCache("/storage/v1/object/sign/catalogs/files/old.pdf");
    const fetcher = vi.fn(async () => new Response("new-pdf"));
    vi.stubGlobal("fetch", fetcher);
    const blob = await loadCatalogPdf("catalog-1", "https://example.com/storage/v1/object/sign/catalogs/files/new.pdf?token=one");
    expect(await text(blob)).toBe("new-pdf");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledTimes(1);
  });

  it("keeps a matching object cached even when its signed token changes", async () => {
    mockCache("/storage/v1/object/sign/catalogs/files/new.pdf");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const blob = await loadCatalogPdf("catalog-1", "https://example.com/storage/v1/object/sign/catalogs/files/new.pdf?token=two");
    expect(await text(blob)).toBe("old-pdf");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("retains the old offline copy when the replacement cannot be fetched", async () => {
    mockCache(null);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const blob = await loadCatalogPdf("catalog-1", "https://example.com/new.pdf");
    expect(await text(blob)).toBe("old-pdf");
  });
});