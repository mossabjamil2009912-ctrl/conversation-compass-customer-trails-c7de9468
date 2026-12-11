import { createFileRoute } from "@tanstack/react-router";

// Assistant read-aloud: same-origin only, short text, male voice with pausal (sukun) endings.
export const Route = createFileRoute("/api/public/assistant-speech")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const origin = request.headers.get("origin");
        if (!origin || origin !== new URL(request.url).origin) return new Response("Forbidden", { status: 403 });
        let text = "";
        try { text = String(((await request.json()) as { text?: unknown }).text ?? "").trim(); } catch { /* bad body */ }
        if (!text || text.length > 400) return Response.json({ error: "bad request" }, { status: 400 });
        const { generateSpeech, GatewayError } = await import("@lovable.dev/ai-gateway");
        try {
          const audio = await generateSpeech({
            model: "google/gemini-3.8-flash-tts",
            contents: [{ role: "user", parts: [{ text: `اقرأ النص التالي بصوت رجل عربي هادئ وواضح بالعربية الفصحى، بتشكيل صحيح، مع الوقف بالسكون على آخر كل كلمة دون حركات إعراب، وانطق الأرقام والوحدات بالعربية:\n${text}` }] }],
            generationConfig: { responseModalities: ["AUDIO"], speechConfig: { languageCode: "ar-XA", voiceConfig: { prebuiltVoiceConfig: { voiceName: "Charon" } } } },
          });
          const res = audio.toResponse();
          return new Response(res.body, { headers: { "content-type": res.headers.get("content-type") ?? "audio/wav", "cache-control": "no-store" } });
        } catch (e) {
          console.error("assistant speech", e instanceof GatewayError ? e.code : "application_error");
          return Response.json({ error: "speech failed" }, { status: 502 });
        }
      },
    },
  },
});
