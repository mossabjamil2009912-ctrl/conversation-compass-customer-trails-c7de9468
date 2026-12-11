import { beforeEach, describe, expect, it, vi } from "vitest";
import { enterRememberedUser, forgetUser, rememberedUser, rememberUser } from "@/lib/remembered-user";

describe("returning user entry", () => {
  beforeEach(() => localStorage.clear());
  const identity = { name: "مستخدم اختبار", phone: "770000001" };

  it("enters without collecting name and phone again after server validation", async () => {
    rememberUser(identity);
    const login = vi.fn().mockResolvedValue({ mode: "user" });
    expect(await enterRememberedUser(login)).toBe(true);
    expect(login).toHaveBeenCalledWith(identity);
  });
  it("requires first-time entry when no identity exists", async () => {
    const login = vi.fn();
    expect(await enterRememberedUser(login)).toBe(false);
    expect(login).not.toHaveBeenCalled();
  });
  it("does not restore a member rejected by the server", async () => {
    rememberUser(identity);
    expect(await enterRememberedUser(async () => { throw new Error("NOT_ALLOWED"); })).toBe(false);
    expect(rememberedUser()).toBeNull();
  });
  it("keeps identity on network failure but never grants access", async () => {
    rememberUser(identity);
    await expect(enterRememberedUser(async () => { throw new Error("Failed to fetch"); })).rejects.toThrow();
    expect(rememberedUser()).toEqual(identity);
  });
  it("explicit logout requires a new identity and preserves admin storage", async () => {
    localStorage.setItem("actes_pw", "test-password");
    rememberUser(identity); forgetUser();
    const login = vi.fn();
    expect(await enterRememberedUser(login)).toBe(false);
    expect(login).not.toHaveBeenCalled();
    expect(localStorage.getItem("actes_pw")).toBe("test-password");
  });
  it("ignores corrupt saved identities", async () => {
    localStorage.setItem("actes_user_ident", '{"name":12,"phone":null}');
    const login = vi.fn();
    expect(await enterRememberedUser(login)).toBe(false);
    expect(login).not.toHaveBeenCalled();
  });
});