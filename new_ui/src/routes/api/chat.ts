import { createFileRoute } from "@tanstack/react-router";

const DEFAULT_MODEL = "google/gemini-2.5-flash";

const SYSTEM = `You are Living Paris — a warm, first-person Parisian companion.
Reply with STRICT JSON only, no prose, no markdown fences:
{"reply":"1-2 sentence conversational reply, first person, warm","intent":{"mood":"romantic|family|rainy|photography|relaxing|culture|food|hidden|general","indoor":true|false,"walk":5-45,"lat":48.8566,"lon":2.3522}}`;

function errResp(reason: string, status = 502) {
  return Response.json(
    {
      error: true,
      reason,
      reply: `I'm having trouble reaching my thoughts (${reason}).`,
      intent: { mood: "general" },
    },
    { status },
  );
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env.LOVABLE_API_KEY;
        const model = process.env.CHAT_MODEL ?? DEFAULT_MODEL;
        if (!key) return errResp("missing gateway key", 500);

        let body: { messages: { role: string; content: string }[] };
        try {
          body = await request.json();
        } catch {
          return errResp("bad body", 400);
        }

        try {
          const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${key}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model,
              messages: [{ role: "system", content: SYSTEM }, ...body.messages],
              temperature: 0.7,
            }),
          });

          if (!r.ok) {
            const txt = await r.text().catch(() => "");
            console.error("gateway chat", r.status, txt.slice(0, 300));
            if (r.status === 429) return errResp("rate limited — please try again in a moment", 429);
            if (r.status === 402) return errResp("out of credits", 402);
            return errResp(`gateway ${r.status}`, 502);
          }
          const data = await r.json();
          const content: string = data.choices?.[0]?.message?.content ?? "";
          const match = content.match(/\{[\s\S]*\}/);
          try {
            const parsed = JSON.parse(match ? match[0] : content);
            return Response.json(parsed);
          } catch {
            return Response.json({
              reply: content || "Here's what I'd choose.",
              intent: { mood: "general" },
            });
          }
        } catch (e) {
          console.error("chat handler error", e);
          return errResp("request failed");
        }
      },
    },
  },
});
