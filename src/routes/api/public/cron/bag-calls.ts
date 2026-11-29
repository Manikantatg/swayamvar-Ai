import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Scheduled every 5 minutes by the managed scheduler.
export const Route = createFileRoute("/api/public/cron/bag-calls")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { runBagRecoveryCalls } = await import("@/lib/calls.functions");
        try {
          return Response.json(await runBagRecoveryCalls());
        } catch (e) {
          console.error("bag calls failed", e);
          return Response.json({ error: "failed" }, { status: 500 });
        }
      },
    },
  },
});
