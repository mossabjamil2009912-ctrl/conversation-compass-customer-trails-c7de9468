import { createHash, timingSafeEqual } from "node:crypto";
import { sealSession, useSession } from "@tanstack/react-start/server";

export type AccessMode = "user" | "admin";
type QuoteSession = { mode?: AccessMode; quoteIds?: string[]; teamId?: string; customer?: boolean; phone?: string; supportSince?: string; name?: string };

export function passwordMatches(input: string, expected: string | undefined): boolean {
  if (!expected) return false;
  return timingSafeEqual(createHash("sha256").update(input).digest(), createHash("sha256").update(expected).digest());
}

function quoteSessionConfig(secret: string | undefined) {
  if (!secret || secret.length < 32) throw new Error("تعذر الدخول الآن");
  return {
    name: "actes-quote-access", password: secret, maxAge: 60 * 60 * 24 * 7,
    cookie: { httpOnly: true, secure: true, sameSite: "none" as const, path: "/" },
  };
}

export function quoteSession(secret: string | undefined) {
  return useSession<QuoteSession>(quoteSessionConfig(secret));
}

// Only the passwordless quote-user session may leave the httpOnly cookie.
export async function sealQuoteUserSession(secret: string | undefined) {
  const session = await quoteSession(secret);
  return session.data.mode === "user" && (session.data.teamId || session.data.customer) ? sealSession(quoteSessionConfig(secret)) : "";
}

export async function requireQuoteAccess(pw: string, adminPassword: string | undefined, secret: string | undefined) {
  if (passwordMatches(pw, adminPassword)) return { mode: "admin" as const, session: null };
  const session = await quoteSession(secret);
  if (session.data.mode === "user" && session.data.customer) return { mode: "user" as const, session };
  if (session.data.mode !== "user" || !session.data.teamId) throw new Error("غير مصرح بالدخول");
  const { teamMemberActive } = await import("./user-team.server");
  if (!(await teamMemberActive(session.data.teamId))) { await session.clear(); throw new Error("غير مصرح بالدخول"); }
  return { mode: "user" as const, session };
}