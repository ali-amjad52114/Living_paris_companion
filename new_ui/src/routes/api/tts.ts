import { createFileRoute } from "@tanstack/react-router";

// Uses Lovable AI Gateway for TTS (openai/gpt-4o-mini-tts).
const MODEL = process.env.TTS_MODEL ?? "openai/gpt-4o-mini-tts";
const VOICE = process.env.TTS_VOICE ?? "alloy";

export const Route = createFileRoute("/api/tts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env.LOVABLE_API_KEY;
        if (!key) {
          return Response.json({ fallback: true, reason: "no-key" }, { status: 200 });
        }

        let body: { text: string; voice?: string };
        try { body = await request.json(); } catch {
          return Response.json({ fallback: true, reason: "bad-body" }, { status: 200 });
        }
        if (!body.text) return Response.json({ fallback: true, reason: "no-text" }, { status: 200 });

        try {
          const r = await fetch("https://ai.gateway.lovable.dev/v1/audio/speech", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${key}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: MODEL,
              input: body.text,
              voice: body.voice ?? VOICE,
              response_format: "mp3",
            }),
          });

          if (!r.ok) {
            const txt = await r.text().catch(() => "");
            console.error("Lovable AI tts", r.status, txt.slice(0, 200));
            return Response.json({ fallback: true, reason: `gateway-${r.status}` }, { status: 200 });
          }

          const ct = r.headers.get("Content-Type") ?? "audio/mpeg";
          if (!ct.startsWith("audio")) {
            return Response.json({ fallback: true, reason: "non-audio-response" }, { status: 200 });
          }
          return new Response(r.body, {
            headers: { "Content-Type": ct, "Cache-Control": "no-store" },
          });
        } catch (e) {
          console.error("tts handler error", e);
          return Response.json({ fallback: true, reason: "exception" }, { status: 200 });
        }
      },
    },
  },
});
