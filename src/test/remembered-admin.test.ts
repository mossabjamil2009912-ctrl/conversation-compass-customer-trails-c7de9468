import { beforeEach, describe, expect, it, vi } from "vitest";
import { enterRememberedAdmin, forgetAdmin, rememberAccess, rememberedAdmin } from "@/lib/remembered-admin";

describe("remember administrator on the same device", () => {
  beforeEach(() => localStorage.clear());

  it("remembers the first successful admin password and validates it on subsequent entry", async () => {
    rememberAccess("admin", "test-admin-password");
    const login = vi.fn().mockResolvedValue({ mode: "admin" });
    expect(await enterRememberedAdmin(login)).toBe("test-admin-password");
    expect(login).toHaveBeenCalledWith("test-admin-password");
  });

  it("entering user mode preserves the remembered administrator", () => {
    rememberAccess("admin", "test-admin-password");
    rememberAccess("user", "");
    expect(rememberedAdmin()).toBe("test-admin-password");
  });

  it("forget-device requires a fresh password without attempting a saved login", async () => {
    rememberAccess("admin", "test-admin-password");
    forgetAdmin();
    const login = vi.fn();
    expect(await enterRememberedAdmin(login)).toBeNull();
    expect(login).not.toHaveBeenCalled();
  });

  it("a changed password clears the invalid saved credential", async () => {
    rememberAccess("admin", "old-test-password");
    expect(await enterRememberedAdmin(async () => { throw new Error("كلمة المرور غير صحيحة"); })).toBeNull();
    expect(rememberedAdmin()).toBeNull();
  });

  it("connection errors do not forget the device or grant access", async () => {
    rememberAccess("admin", "test-admin-password");
    await expect(enterRememberedAdmin(async () => { throw new Error("Failed to fetch"); })).rejects.toThrow("Failed to fetch");
    expect(rememberedAdmin()).toBe("test-admin-password");
  });
});