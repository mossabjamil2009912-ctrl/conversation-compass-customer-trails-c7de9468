import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Every minute: text the customer-link study requests whose 3-minute wait has passed.
export const Route = createFileRoute("/api/public/jobs/study-sms")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin: sb } = await import("@/lib/db.server");
        const { deliverStudySms } = await import("@/lib/study-sms.server");
        const { data: due } = await sb.from("study_sms").select("code,created_at").eq("status", "pending").not("send_after", "is", null).lte("send_after", new Date().toISOString()).limit(20);
        let sent = 0;
        for (const r of due ?? []) {
          try {
            if (await deliverStudySms(sb, r.code)) sent++;
            else if (Date.now() - new Date(r.created_at).getTime() > 30 * 60 * 1000) await sb.from("study_sms").update({ status: "failed", error: "file never uploaded" }).eq("code", r.code);
          } catch (e) { console.error("study sms", r.code, (e as Error).message); }
        }
        return Response.json({ due: due?.length ?? 0, sent });
      },
    },
  },
});
