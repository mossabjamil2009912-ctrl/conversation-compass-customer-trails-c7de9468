import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  maybeSingle: vi.fn(),
  list: vi.fn(),
  download: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({ inputValidator: () => ({ handler: (handler: unknown) => handler }) }),
}));
vi.mock("@/lib/db.server", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }),
      update: mocks.update,
    }),
    storage: { from: () => ({ list: mocks.list, download: mocks.download }) },
  },
}));

import { sendStudySms } from "@/lib/study-sms.functions";
const send = sendStudySms as unknown as (args: {
  data: { code: string; origin: string };
}) => Promise<{ ok: boolean }>;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("study SMS dispatch", () => {
  function prepare() {
    vi.stubEnv("QUICKCONNECT_API_KEY", "test-only-not-a-real-key");
    mocks.maybeSingle.mockResolvedValue({ data: { phone: "+967773903901", status: "pending" } });
    mocks.list.mockResolvedValue({ data: [{ name: "system.pdf" }] });
    const pdf = new Uint8Array(20_000); pdf.set([37, 80, 68, 70, 45]);
    mocks.download.mockResolvedValue({ data: { arrayBuffer: async () => pdf.buffer } });
    mocks.update.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
  }

  it("sends one message: heading and the link after finding the uploaded system PDF", async () => {
    prepare();
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, text: async () => "{}" });
    vi.stubGlobal("fetch", fetchMock);
    expect(await send({ data: { code: "abcdefgh", origin: "https://conversation-compass-customer-trails.lovable.app" } })).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const p = JSON.parse((fetchMock.mock.calls[0]?.[1] as { body: string }).body) as { to: string; body: string; channel: string };
    expect(p.to).toBe("+967773903901");
    expect(p.channel).toBe("sms");
    expect(p.body).toBe("شركة أكتس: ملف منظومتك جاهز\nhttps://acte.lovable.app/s/abcdefgh");
    expect(mocks.update).toHaveBeenCalledWith({ status: "sent", error: null });
  });

  it("never sends a link before the system PDF is uploaded", async () => {
    prepare();
    mocks.list.mockResolvedValue({ data: [] });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(send({ data: { code: "abcdefgh", origin: "https://example.com" } })).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("never sends when the uploaded file is empty or not a PDF", async () => {
    prepare();
    mocks.download.mockResolvedValue({ data: { arrayBuffer: async () => new ArrayBuffer(50) } });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(send({ data: { code: "abcdefgh", origin: "https://example.com" } })).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
