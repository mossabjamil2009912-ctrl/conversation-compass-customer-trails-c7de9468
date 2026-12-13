import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MonitoringAdmin } from "@/components/monitoring/MonitoringAdmin";
const api = vi.hoisted(() => ({ public: vi.fn(), admin: vi.fn(), sync: vi.fn(), mutation: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/monitoring.functions", () => ({ publicSystems: api.public, adminSystems: api.admin, adminSyncSolis: api.sync, adminSyncDeye: api.sync,
 adminLinkCustomer: api.mutation, adminRemoveSystem: api.mutation, adminSaveSystem: api.mutation, adminTestSystem: api.mutation }));
vi.mock("@/lib/use-back-layer", () => ({ useBackLayer: () => {} }));
vi.mock("@/components/monitoring/station/StationView", () => ({ StationView: () => null }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
it("password-free entry uses only public readings even when staff data is cached", async () => {
 api.public.mockResolvedValue({ systems: [], latest: [], days: [], alerts: [] });
 const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
 client.setQueryData(["admin-systems"], { systems: [{ customer_phone: "private-phone" }] });
 render(<QueryClientProvider client={client}><MonitoringAdmin pw="" readOnly /></QueryClientProvider>);
 await waitFor(() => expect(api.public).toHaveBeenCalledTimes(1));
 expect(api.public.mock.calls[0]).toEqual([]);
 expect(api.admin).not.toHaveBeenCalled();
 expect(api.sync).not.toHaveBeenCalled();
 expect(api.mutation).not.toHaveBeenCalled();
 client.clear();
});
it("main list shows only working stations; stopped and red ones live in their own lists", async () => {
 const system = (id: string, last_seen_at: string | null) => ({ id, last_seen_at, customer_name: id, customer_phone: "", brand: "solis", station_id: id });
 api.public.mockResolvedValue({
  systems: [system("healthy-first", new Date().toISOString()), system("offline-second", null), system("fault-third", null), system("orange-fourth", new Date().toISOString())],
  latest: [], days: [], alerts: [{ id: "fault", system_id: "fault-third", kind: "fault", detail: "" }, { id: "low", system_id: "orange-fourth", kind: "low_output", detail: "" }],
 });
 const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
 render(<QueryClientProvider client={client}><MonitoringAdmin pw="" readOnly /></QueryClientProvider>); fireEvent.click(await screen.findByRole("button", { name: /Solis/ }));
 const stationOrder = () => screen.getAllByRole("button").filter(b => /healthy-first|offline-second|fault-third|orange-fourth/.test(b.textContent ?? "")).map(b => b.textContent?.match(/healthy-first|offline-second|fault-third|orange-fourth/)?.[0]);
 await waitFor(() => expect(stationOrder()).toEqual(["healthy-first", "orange-fourth"]));
 fireEvent.click(screen.getByRole("button", { name: /متوقفة/ }));
 expect(stationOrder()).toEqual(["offline-second"]);
 fireEvent.click(screen.getByRole("button", { name: /^تنبيه/ }));
 expect(stationOrder()).toEqual(["fault-third"]);
 client.clear();
});
it("shows failure details only under the alert filter", async () => {
 api.public.mockResolvedValue({ systems: [{ id: "f", last_seen_at: null, customer_name: "f", customer_phone: "", brand: "solis", station_id: "f" }], latest: [], days: [], alerts: [{ id: "a", system_id: "f", kind: "fault", detail: "عطل الإنفرتر" }] });
 const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
 render(<QueryClientProvider client={client}><MonitoringAdmin pw="" readOnly /></QueryClientProvider>); fireEvent.click(await screen.findByRole("button", { name: /Solis/ }));
 await screen.findByRole("button", { name: /^تنبيه/ });
 expect(screen.queryByText("عطل الإنفرتر")).toBeNull();
 fireEvent.click(screen.getByRole("button", { name: /^تنبيه/ }));
 expect(screen.getByText("عطل الإنفرتر")).toBeTruthy();
 client.clear();
});
it("refreshes stored readings every minute", async () => {
 api.public.mockResolvedValue({ systems: [], latest: [], days: [], alerts: [] });
 const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
 render(<QueryClientProvider client={client}><MonitoringAdmin pw="" readOnly /></QueryClientProvider>);
 await waitFor(() => expect(api.public).toHaveBeenCalledTimes(1));
 const query = client.getQueryCache().find({ queryKey: ["public-systems"] });
 expect(query?.observers[0]?.options.refetchInterval).toBe(60_000);
 client.clear();
});
it("reads updated measurements after closing a station", async () => {
 const data = (pv_kw: number, soc: number) => ({ systems: [{ id: "s", customer_name: "station", customer_phone: "", brand: "solis", station_id: "s", last_seen_at: new Date().toISOString() }], latest: [{ system_id: "s", pv_kw, soc, day_pv_kwh: 0.1, ts: "2026-12-11T03:11:20.367Z" }], days: [], alerts: [] });
 api.public.mockResolvedValueOnce(data(0, 32)).mockResolvedValue(data(4.4, 29));
 const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
 render(<QueryClientProvider client={client}><MonitoringAdmin pw="" readOnly /></QueryClientProvider>); fireEvent.click(await screen.findByRole("button", { name: /Solis/ }));
 const card = await screen.findByRole("button", { name: /station/ });
 expect(card.textContent).toContain("32 %");
 fireEvent.click(card);
 fireEvent.click(screen.getByRole("button", { name: "إغلاق" }));
 await waitFor(() => expect(screen.getByRole("button", { name: /station/ }).textContent).toContain("4.4 kW"));
 expect(screen.getByRole("button", { name: /station/ }).textContent).toContain("29 %");
 expect(api.public).toHaveBeenCalledTimes(2);
 client.clear();
});
