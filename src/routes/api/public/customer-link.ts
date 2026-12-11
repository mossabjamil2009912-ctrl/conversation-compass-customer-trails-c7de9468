import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "crypto";

// Called by the WhatsApp bot: returns the customer quote link that already knows this customer's phone.
export const Route = createFileRoute("/api/public/customer-link")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const got = Buffer.from(request.headers.get("x-bot-secret") ?? "");
        const exp = Buffer.from(process.env["BOT_INGEST_SECRET"] ?? "");
        if (!exp.length || got.length !== exp.length || !timingSafeEqual(got, exp)) return new Response("Unauthorized", { status: 401 });
        let raw: { phone?: unknown };
        try { raw = await request.json(); } catch { return new Response("Bad JSON", { status: 400 }); }
        const { normalizeYemeniPhone } = await import("@/lib/study-sms");
        const phone = normalizeYemeniPhone(String(raw.phone ?? ""));
        if (!phone) return Response.json({ error: "invalid phone" }, { status: 400 });
        const { makeCustomerToken } = await import("@/lib/customer-link.server");
        const url = `${new URL(request.url).origin}/customer?t=${encodeURIComponent(makeCustomerToken(phone, process.env["BOT_INGEST_SECRET"]))}`;
        return Response.json({ url });
      },
    },
  },
});
