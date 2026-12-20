// Cloudflare Worker: forwards sugar's AI requests to Nook, keeps your key on the server, and allows browser requests (CORS).
// 1. dash.cloudflare.com > Workers & Pages > Create > Hello World > Deploy, then Edit code and paste this file.
// 2. Settings > Variables and Secrets > add a Secret named NOOK_API_KEY with your Nook key. Deploy.
// 3. Copy the worker address and put it in sugar.html as NOOK_PROXY = "https://YOUR-WORKER.workers.dev/v1"
// Optional: add a plain variable ALLOWED_ORIGIN (like https://yoursite.com) to stop other sites from using it.
export default {
  async fetch(req, env) {
    const origin = env.ALLOWED_ORIGIN || "*";
    const cors = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/v1/")) return new Response("Not found", { status: 404, headers: cors });
    const up = await fetch("https://nookaiservices.ridgewoodstem.org" + url.pathname + url.search, {
      method: req.method,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + env.NOOK_API_KEY },
      body: req.method === "POST" ? req.body : undefined,
    });
    const h = new Headers(up.headers);
    for (const k in cors) h.set(k, cors[k]);
    return new Response(up.body, { status: up.status, headers: h });
  },
};
