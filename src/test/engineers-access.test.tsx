import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ActsAdmin } from "@/components/ActsAdmin";

const api = vi.hoisted(() => ({ admin: vi.fn(), public: vi.fn(), mutation: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/acts.functions", () => ({
  actsAdminData: api.admin, actsListEngineers: api.public,
  actsSetEngineer: api.mutation, actsUpdateRequest: api.mutation,
  actsModerate: api.mutation, actsSaveEngineer: api.mutation,
  actsDeleteEngineer: api.mutation, actsDeleteRequest: api.mutation,
}));
vi.mock("@/components/EngineerForm", () => ({ AdminAddEngineer: () => null }));
vi.mock("@/lib/offline-cache", () => ({ offlineQuery: (options: unknown) => options }));
vi.mock("@/lib/use-back-layer", () => ({ useBackLayer: () => {} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe("engineers link access", () => {
  it("loads without a password using only the public read, even with admin data cached", async () => {
    api.public.mockResolvedValue([]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["acts-admin"], { engineers: [], requests: [{ phone: "777123456" }], reviews: [], reports: [] });
    render(<QueryClientProvider client={client}><ActsAdmin /></QueryClientProvider>);
    await waitFor(() => expect(api.public).toHaveBeenCalledTimes(1));
    expect(api.public.mock.calls[0]).toEqual([]);
    expect(api.admin).not.toHaveBeenCalled();
    expect(api.mutation).not.toHaveBeenCalled();
    client.clear();
  });
  it("keeps staff mode behind the existing administrator credential", async () => {
    api.admin.mockResolvedValue({ engineers: [], requests: [], reviews: [], reports: [] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><ActsAdmin pw="test-only-password" /></QueryClientProvider>);
    await waitFor(() => expect(api.admin).toHaveBeenCalledWith({ data: { pw: "test-only-password" } }));
    expect(api.public).not.toHaveBeenCalled();
    client.clear();
  });
});