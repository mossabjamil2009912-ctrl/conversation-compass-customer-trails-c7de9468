import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ active: true, columns: "", calls: 0, brand: "solis" }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  inputValidator: () => ({ handler: (fn: unknown) => fn }), handler: (fn: unknown) => fn,
}) }));
vi.mock("@/lib/customer-link.server", () => ({ validCustomerSettingsPassword: (pw: string) => pw === "staff-only" }));
vi.mock("@/lib/db.server", () => ({ supabaseAdmin: { from: () => {
  state.calls++;
  const q = { select: (columns: string) => { state.columns = columns; return q; }, eq: () => q, order: () => q, limit: () => q,
    maybeSingle: async () => ({ data: { active: state.active, brand: state.brand, station_id: "station", customer_phone: "private-phone" } }),
    then: (resolve: (v: unknown) => void) => resolve({ data: [], error: null }),
  }; return q;
} } }));
vi.mock("@/lib/telemetry/solis.server", () => ({ solisOverview: async () => ({ name: "station", powerKw: 23.9, address: "private-address", lat: 15, lng: 44 }) }));
vi.mock("@/lib/telemetry/deye-view.server", () => ({ deyeView: async () => ({ ok: true, overview: { name: "Deye", powerKw: null } }) }));
import { publicSystems, stationView, adminRemoveSystem, adminSaveSystem, adminSyncSolis, adminSystems } from "@/lib/monitoring.functions";
// The server builder is mocked to expose handler bodies for permission tests.
const invoke = (fn: unknown, data: object = {}) => (fn as (args: { data: object }) => Promise<unknown>)({ data });
beforeEach(() => { state.active = true; state.columns = ""; state.calls = 0; state.brand = "solis"; });
describe("password-free station monitoring", () => {
  it("lists stations without credentials and excludes phone/serial columns", async () => {
    await expect(invoke(publicSystems)).resolves.toEqual({ systems: [], latest: [], days: [], alerts: [] });
    expect(state.columns).not.toContain("customer_phone");
    expect(state.columns).not.toContain("serial");
  });
  it("reads live active-station power without a password and hides precise location", async () => {
    await expect(invoke(stationView, { publicRead: true, systemId: "id", part: "overview" })).resolves.toEqual({ ok: true, overview: { name: "station", powerKw: 23.9, address: "", lat: null, lng: null } });
  });
  it("does not expose inactive stations", async () => {
    state.active = false;
    await expect(invoke(stationView, { publicRead: true, systemId: "id", part: "overview" })).rejects.toThrow("غير مصرح");
  });
  it("routes active Deye stations through the same verified read-only access", async () => {
    state.brand = "deye";
    await expect(invoke(stationView, { publicRead: true, systemId: "id", part: "overview" })).resolves.toEqual({ ok: true, overview: { name: "Deye", powerKw: null } });
  });
  it("rejects inactive Deye stations before reading their data", async () => {
    state.brand = "deye"; state.active = false;
    await expect(invoke(stationView, { publicRead: true, systemId: "id", part: "overview" })).rejects.toThrow("غير مصرح");
  });
  it.each([adminRemoveSystem, adminSaveSystem, adminSyncSolis, adminSystems])("keeps staff operations protected before database access", async (fn) => {
    await expect(invoke(fn, { pw: "" })).rejects.toThrow("كلمة المرور غير صحيحة");
    expect(state.calls).toBe(0);
  });
});
