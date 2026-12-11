import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AccessLogin } from "@/components/AccessLogin";
const api = vi.hoisted(() => ({ login: vi.fn(), monitoring: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("@/lib/quote-access.functions", () => ({ loginAccess: api.login }));
vi.mock("@/components/FrontendRedirect", () => ({ FrontendRedirect: () => null }));
vi.mock("@/components/UserLoginForm", () => ({ UserLoginForm: () => null }));
vi.mock("@/lib/use-back-layer", () => ({ useBackLayer: () => {} }));
vi.mock("@/components/monitoring/MonitoringAdmin", () => ({ MonitoringAdmin: (props: unknown) => { api.monitoring(props); return null; } }));
beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });
afterEach(cleanup);
it("restores full administrator monitoring only after the server validates the saved credential", async () => {
  localStorage.setItem("actes_pw", "test-staff-credential");
  api.login.mockResolvedValue({ mode: "admin" });
  render(<AccessLogin onOk={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "متابعة محطات العملاء" }));
  await waitFor(() => expect(api.monitoring).toHaveBeenCalledWith({ pw: "test-staff-credential", readOnly: false }));
  expect(api.login).toHaveBeenCalledWith({ data: { mode: "admin", password: "test-staff-credential" } });
});
it("keeps a device without credentials in public read-only mode without asking for a password", async () => {
  render(<AccessLogin onOk={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "متابعة محطات العملاء" }));
  await waitFor(() => expect(api.monitoring).toHaveBeenCalledWith({ pw: "", readOnly: true }));
  expect(api.login).not.toHaveBeenCalled();
});
it("does not grant administrator monitoring to an invalid saved credential", async () => {
  localStorage.setItem("actes_pw", "invalid-test-credential");
  api.login.mockRejectedValue(new Error("كلمة المرور غير صحيحة"));
  render(<AccessLogin onOk={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "متابعة محطات العملاء" }));
  await waitFor(() => expect(api.monitoring).toHaveBeenCalledWith({ pw: "", readOnly: true }));
  expect(localStorage.getItem("actes_pw")).toBeNull();
});
