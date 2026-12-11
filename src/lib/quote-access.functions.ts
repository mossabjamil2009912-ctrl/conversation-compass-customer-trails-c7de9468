import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const loginAccess = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ mode: z.enum(["user", "admin"]), password: z.string().max(200), name: z.string().max(120).optional(), phone: z.string().max(40).optional() }).parse(d))
  .handler(async ({ data }) => {
    const { passwordMatches, quoteSession } = await import("./quote-access.server");
    // User mode: name + phone must match an active «فريق المستخدم» member; admin stays password-protected.
    let teamId: string | undefined;
    if (data.mode === "admin") {
      if (!passwordMatches(data.password, process.env["DASHBOARD_PASSWORD"])) throw new Error("كلمة المرور غير صحيحة");
    } else {
      const { findTeamMember } = await import("./user-team.server");
      const m = await findTeamMember(data.name ?? "", data.phone ?? "");
      if (!m) throw new Error("NOT_ALLOWED");
      teamId = m.id;
    }
    const session = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
    await session.clear();
    await session.update(teamId ? { mode: data.mode, quoteIds: [], teamId } : { mode: data.mode, quoteIds: [] });
    return { mode: data.mode };
  });

export const getAccess = createServerFn({ method: "GET" }).handler(async () => {
  const { quoteSession } = await import("./quote-access.server");
  const session = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
  if (session.data.mode === "user") {
    const { teamMemberActive } = await import("./user-team.server");
    if (!session.data.teamId || !(await teamMemberActive(session.data.teamId))) return { mode: null };
  }
  return { mode: session.data.mode ?? null };
});

export const logoutAccess = createServerFn({ method: "POST" }).handler(async () => {
  const { quoteSession } = await import("./quote-access.server");
  await (await quoteSession(process.env["QUOTE_SESSION_SECRET"])).clear();
  return { ok: true };
});