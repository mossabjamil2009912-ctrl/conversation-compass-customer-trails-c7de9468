const PW_KEY = "actes_pw";

// Called only from client effects/events. Keep the existing storage key for installs.
export function rememberedAdmin(): string | null {
  try { return localStorage.getItem(PW_KEY); } catch { return null; }
}

export function rememberAccess(mode: "user" | "admin", password: string): void {
  if (mode !== "admin" || !password) return;
  try { localStorage.setItem(PW_KEY, password); } catch { /* Storage can be unavailable. */ }
}

export function forgetAdmin(): void {
  try { localStorage.removeItem(PW_KEY); } catch { /* Storage can be unavailable. */ }
}

export async function enterRememberedAdmin(
  login: (password: string) => Promise<{ mode: "user" | "admin" }>,
): Promise<string | null> {
  const password = rememberedAdmin();
  if (!password) return null;
  try {
    const result = await login(password);
    return result.mode === "admin" ? password : null;
  } catch (error) {
    // An interrupted connection must not forget a valid device.
    if (error instanceof Error && error.message.includes("كلمة المرور غير صحيحة")) {
      forgetAdmin();
      return null;
    }
    throw error;
  }
}