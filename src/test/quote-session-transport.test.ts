import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchWithQuoteSession, getQuoteSessionToken, QUOTE_SESSION_HEADER, setQuoteSessionToken } from "@/lib/quote-session-transport";

describe("quote session transport", () => {
  beforeEach(() => setQuoteSessionToken(""));
  afterEach(() => vi.unstubAllGlobals());
  it("carries the refreshed token to subsequent same-origin requests", async () => {
    const request = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response("ok", { headers: { [QUOTE_SESSION_HEADER]: "test-seal" } }));
    vi.stubGlobal("fetch", request);
    await fetchWithQuoteSession("/rpc/login");
    expect(getQuoteSessionToken()).toBe("test-seal");
    await fetchWithQuoteSession("/rpc/catalog", { headers: { Authorization: "Bearer test-cloud-token" } });
    const init = request.mock.calls[1]?.[1] as RequestInit | undefined;
    expect(new Headers(init?.headers).get(QUOTE_SESSION_HEADER)).toBe("test-seal");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer test-cloud-token");
  });
  it("never attaches the token to another origin", async () => {
    setQuoteSessionToken("test-seal");
    const request = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response("ok"));
    vi.stubGlobal("fetch", request);
    await fetchWithQuoteSession("https://external.example/rpc");
    expect(new Headers(request.mock.calls[0]?.[1]?.headers).has(QUOTE_SESSION_HEADER)).toBe(false);
  });
  it("clears the token when logout returns an empty transport header", async () => {
    setQuoteSessionToken("test-seal");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("ok", { headers: { [QUOTE_SESSION_HEADER]: "" } })));
    await fetchWithQuoteSession("/rpc/logout");
    expect(getQuoteSessionToken()).toBe("");
  });
});