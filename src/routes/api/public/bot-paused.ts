import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "crypto";

// Called by the WhatsApp bot before auto-replying: if staff took over this customer in the CRM, the bot stays silent.
export const Route = createFileRoute("/api/public/bot-paused")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const got = Buffer.from(request.headers.get("x-bot-secret") ?? "");
        const exp = Buffer.from(process.env["BOT_INGEST_SECRET"] ?? "");
        if (!exp.length || got.length !== exp.length || !timingSafeEqual(got, exp)) {
          return new Response("Unauthorized", { status: 401 });
        }
        let raw: { phone?: unknown; text?: unknown };
        try { raw = await request.json(); } catch { return new Response("Bad JSON", { status: 400 }); }
        const tail = String(raw.phone ?? "").replace(/\D/g, "").slice(-9);
        if (tail.length < 9) return Response.json({ paused: false });
        const { supabaseAdmin } = await import("@/lib/db.server");
        const { data } = await supabaseAdmin.from("customers").select("id, bot_paused, support_mode").like("phone", `%${tail}`).limit(1);
        const c = data?.[0];
        // Customer sends 0 / ٠ / خروج during support: leave support and return to sales + bot.
        const t = String(raw.text ?? "").trim();
        if (c?.support_mode && /^(0|٠|خروج)$/.test(t)) {
          await supabaseAdmin.from("customers").update({ support_mode: false, app_chat: false }).eq("id", c.id);
          await supabaseAdmin.from("support_tickets").update({ status: "resolved", resolved_at: new Date().toISOString() }).eq("customer_id", c.id).neq("status", "resolved");
          return Response.json({ paused: !!c.bot_paused, left_support: true });
        }
        return Response.json({ paused: !!c?.bot_paused || !!c?.support_mode });
      },
    },
  },
});
