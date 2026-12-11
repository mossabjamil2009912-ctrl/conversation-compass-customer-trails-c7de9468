import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
export const Route = createFileRoute("/api/public/jobs/station-weekly")({ server: { handlers: {
  POST: async ({ request }) => {
    const failure = await authenticateCronRequest(request);
    if (failure) return failure;
    const { prepareWeeklyReports } = await import("@/lib/telemetry/customer-sms.server");
    return Response.json(await prepareWeeklyReports());
  },
} } });
