import { createFileRoute } from "@tanstack/react-router";

// App assistant stream: private retrieval is scoped by server-verified access, never caller claims.
export const Route = createFileRoute("/api/public/catalog-assistant")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const origin = request.headers.get("origin");
        if (origin && origin !== new URL(request.url).origin) return new Response("Forbidden", { status: 403 });
        if (Number(request.headers.get("content-length") ?? 0) > 24000) return new Response("Too large", { status: 413 });
        let body: unknown;
        try {
          const text = await request.text();
          if (text.length > 24000) return new Response("Too large", { status: 413 });
          body = JSON.parse(text);
        } catch { return Response.json({ error: "bad request" }, { status: 400 }); }
        const { cleanMsgs, streamAnswer } = await import("@/lib/catalog-assistant.server");
        const messages = cleanMsgs(body);
        if (!messages.length) return Response.json({ error: "empty" }, { status: 400 });
        const { assistantAccess } = await import("@/lib/assistant-knowledge.server");
        const access = await assistantAccess(request);
        const stream = await streamAnswer(messages, access);
        return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
      },
    },
  },
});
