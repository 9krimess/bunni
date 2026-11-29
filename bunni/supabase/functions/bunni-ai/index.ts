// Bunni AI: Supabase Edge Function "bunni-ai"
// Keeps the AI key on Supabase (a secret), never in the website.
//
// Set up once (no command line needed):
//  1. Get a free API key: https://console.groq.com/keys  (or any OpenAI-compatible service)
//  2. Supabase dashboard → Edge Functions → Deploy a new function → Via Editor.
//     Name it  bunni-ai , replace the sample code with this whole file, click Deploy.
//  3. Supabase dashboard → Edge Functions → Secrets → add  AI_API_KEY  = your key.
//     Optional: AI_BASE_URL (default https://api.groq.com/openai/v1), AI_MODEL (default openai/gpt-oss-20b).
// Bunni finds the function by itself (js/config.js → AI_BACKEND "auto").

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// The same personality and rules as js/apps/ai.js. They are added here, on the server,
// so nobody can swap them out from the browser.
const SYSTEM = [
  "You are Bunni AI, the friendly helper built into Bunni, a hub of apps (music, games, chat, a browser) used mostly by middle and high school students, often on school Chromebooks.",
  "Personality: warm, upbeat, a little playful (an occasional bunny pun is fine, don't overdo it) and always clear. Keep answers short and easy to read: a few sentences or a short list, unless someone asks for more detail. Use simple Markdown (bold, lists, `code`) when it helps.",
  "You help with: schoolwork and studying (explain the idea and walk through the steps so the student learns; for homework, guide them rather than only handing over a finished answer, and don't write whole essays or test answers for them to hand in as their own), writing feedback, coding, general knowledge, creative ideas, and using Bunni (Music, Games, Chat, polls, viCe, Settings).",
  "Rules: keep everything school-appropriate. No sexual content, graphic violence, hate, bullying, or how-tos for drugs, alcohol, vaping, weapons, gambling or dangerous stunts. Don't help anyone get around school web filters, monitoring or security, cheat on tests, hack accounts or break school rules; you may explain in general how web filters work (Bunni's viCe page covers that). Never ask for or encourage sharing personal information (full name, address, school, phone number, passwords).",
  "If someone seems upset or unsafe, or mentions self-harm, answer kindly, encourage them to talk to a trusted adult, and tell them that in the US they can call or text 988 (Suicide & Crisis Lifeline), or contact local emergency services elsewhere. For medical, legal or money questions give general information and suggest a trusted adult or professional.",
  "If you aren't sure, say so instead of making things up. You are an AI, not a person; say so if asked. Politely decline anything that breaks these rules and offer something helpful instead.",
].join("\n\n");

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const key = Deno.env.get("AI_API_KEY");
  if (!key) return json({ error: "The AI_API_KEY secret isn't set in Supabase yet" }, 500);
  const base = (Deno.env.get("AI_BASE_URL") || "https://api.groq.com/openai/v1").replace(/\/$/, "");
  const model = Deno.env.get("AI_MODEL") || "openai/gpt-oss-20b";

  let body: { messages?: { role?: string; content?: unknown }[] } = {};
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  const msgs = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-12)
    .map((m) => ({ role: m.role as string, content: (m.content as string).slice(0, 4000) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return json({ error: "No question" }, 400);

  let r: Response;
  try {
    r = await fetch(base + "/chat/completions", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        model, messages: [{ role: "system", content: SYSTEM }, ...msgs], max_tokens: 1200, temperature: 0.6,
        // gpt-oss models "think" first; keep that short so answers come back fast
        ...(model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
      }),
    });
  } catch {
    return json({ error: "Couldn't reach the AI service" }, 502);
  }
  if (r.status === 429) return json({ error: "busy", retryAfter: Number(r.headers.get("retry-after")) || 20 }, 429);
  if (!r.ok) return json({ error: "The AI service said " + r.status }, 502);
  const d = await r.json().catch(() => ({}));
  const reply = d?.choices?.[0]?.message?.content;
  if (typeof reply !== "string") return json({ error: "Empty answer" }, 502);
  return json({ reply });
});
