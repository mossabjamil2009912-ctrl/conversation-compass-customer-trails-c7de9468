import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ mode: "user", quoteIds: [] as string[], filter: [] as string[], insertedCustomerId: null as string | null, insertedTeamId: null as string | null, rows: [{ id: "own-quote" }], dbCalls: 0 }));
vi.mock("@/lib/user-team.server", () => ({ teamMemberActive: async (id: string) => id === "verified-team-member" }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  inputValidator: () => ({ handler: (fn: unknown) => fn }), handler: (fn: unknown) => fn,
}) }));
vi.mock("@tanstack/react-start/server", () => ({ useSession: async () => ({
  data: { mode: state.mode, quoteIds: state.quoteIds, teamId: "verified-team-member" },
  update: async (d: { quoteIds: string[] }) => { state.quoteIds = d.quoteIds; },
}) }));
vi.mock("@/lib/db.server", () => ({ supabaseAdmin: { from: () => {
  state.dbCalls++;
  const query = {
    select: () => query, order: () => query, limit: () => query,
    in: (_column: string, ids: string[]) => { state.filter = ids; return query; },
    insert: (d: { customer_id: string | null; created_by_team_id: string | null }) => { state.insertedCustomerId = d.customer_id; state.insertedTeamId = d.created_by_team_id; return query; },
    single: async () => ({ data: { id: "own-quote", quote_no: "Q-1" }, error: null }),
    then: (resolve: (v: unknown) => void) => resolve({ data: state.rows, error: null }),
  };
  return query;
} } }));
import { listCustomers, listQuotes, saveQuote, setKwhPrice, saveCatalogItem, listBotTexts } from "@/lib/crm.functions";

describe("Quote user server permissions", () => {
  beforeEach(() => {
    vi.stubEnv("DASHBOARD_PASSWORD", "test-admin-password");
    vi.stubEnv("QUOTE_SESSION_SECRET", "test-session-encryption-secret-at-least-32-characters");
    state.mode = "user"; state.quoteIds = []; state.filter = []; state.dbCalls = 0; state.insertedCustomerId = null; state.insertedTeamId = null;
  });
  it("denies customer conversations to a quote user before reading the database", async () => {
    await expect(listCustomers({ data: { pw: "" } })).rejects.toThrow();
    expect(state.dbCalls).toBe(0);
  });
  it("denies changes to the shared electricity price", async () => {
    await expect(setKwhPrice({ data: { pw: "", price: 999 } })).rejects.toThrow();
    expect(state.dbCalls).toBe(0);
  });
  it("denies changes to catalog prices", async () => {
    await expect(saveCatalogItem({ data: { pw: "", key: "item", name: "item", price: 999, unit: null, pdf_url: null, active: true } })).rejects.toThrow();
    expect(state.dbCalls).toBe(0);
  });
  it("denies access to the bot path editor", async () => {
    await expect(listBotTexts({ data: { pw: "" } })).rejects.toThrow();
    expect(state.dbCalls).toBe(0);
  });
  it("returns no admin quotes when the user has not created any", async () => {
    expect(await listQuotes({ data: { pw: "" } })).toEqual([]);
  });
  it("filters quote reads to IDs created in this user's verified session", async () => {
    state.quoteIds = ["own-quote"];
    await listQuotes({ data: { pw: "" } });
    expect(state.filter).toEqual(["own-quote"]);
  });
  it("prevents attaching the user's quote to a private CRM customer and records ownership", async () => {
    await saveQuote({ data: { pw: "", customer_id: "private-customer", customer_name: "Quote customer", phone: null, city: null, notes: null,
      items: [{ key: "panel", name: "Panel", unit: null, price: 100, qty: 1, specs: [] }] } });
    expect(state.insertedCustomerId).toBeNull();
    expect(state.insertedTeamId).toBe("verified-team-member");
    expect(state.quoteIds).toEqual(["own-quote"]);
  });
});