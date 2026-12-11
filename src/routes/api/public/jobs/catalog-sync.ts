import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Hourly: copy new or changed catalogs from the catalog site into the library and assistant.
export const Route = createFileRoute("/api/public/jobs/catalog-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { syncRemoteCatalogs } = await import("@/lib/catalog-sync.server");
        return Response.json(await syncRemoteCatalogs(2));
      },
    },
  },
});
