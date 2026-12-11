const KEY = "actes_user_ident";
export type UserIdentity = { name: string; phone: string };

// Client effects/events only. Stored identity is never authorization.
export function rememberedUser(): UserIdentity | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!value || typeof value !== "object" || !("name" in value) || !("phone" in value)) return null;
    if (typeof value.name !== "string" || typeof value.phone !== "string" || value.name.trim().length < 2 || !value.phone.trim()) return null;
    return { name: value.name, phone: value.phone };
  } catch { return null; }
}

export function rememberUser(identity: UserIdentity): void {
  try { localStorage.setItem(KEY, JSON.stringify(identity)); } catch { /* Storage can be unavailable. */ }
}

export function forgetUser(): void {
  try { localStorage.removeItem(KEY); } catch { /* Storage can be unavailable. */ }
}

export async function enterRememberedUser(login: (identity: UserIdentity) => Promise<{ mode: "user" | "admin" }>): Promise<boolean> {
  const identity = rememberedUser();
  if (!identity) return false;
  try { return (await login(identity)).mode === "user"; }
  catch (error) {
    if (error instanceof Error && error.message.includes("NOT_ALLOWED")) { forgetUser(); return false; }
    throw error;
  }
}