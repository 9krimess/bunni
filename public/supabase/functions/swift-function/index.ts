// OPTIONAL replacement for the current function. Nothing is deployed automatically.
// Requires an OpenAI-compatible upstream chat-completions URL.
import { createClient } from 'npm:@supabase/supabase-js@2';

const FIVE_HOUR_CAP = 50_000;
const WEEKLY_CAP = 300_000; // Also configured in the SQL migration and src/usage.mjs.
const MAX_OUTPUT = Number(Deno.env.get('UPSTREAM_MAX_OUTPUT_TOKENS') || 2048);
const QUOTA_KEY = Deno.env.get('SUGAR_QUOTA_KEY') || 'sugar-shared-ai-key';
const upstreamURL = Deno.env.get('UPSTREAM_URL') || '';
const upstreamKey = Deno.env.get('UPSTREAM_API_KEY') || '';
const acceptedKey = Deno.env.get('SUGAR_CLIENT_APIKEY') || Deno.env.get('SUPABASE_ANON_KEY') || '';
const allowedOrigins = (Deno.env.get('SUGAR_ALLOWED_ORIGINS') || '').split(',').map(s => s.trim()).filter(Boolean);
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const encode = new TextEncoder();

Deno.serve(async (request: Request) => {
  const origin = request.headers.get('origin') || '';
  const headers = {
    'Access-Control-Allow-Origin': allowedOrigins.length ? (allowedOrigins.includes(origin) ? origin : 'null') : '*',
    'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
    'Vary': 'Origin',
  };
  const json = (value: unknown, status = 200, extra = {}) =>
    new Response(JSON.stringify(value), { status, headers: { ...headers, ...extra } });
  if (allowedOrigins.length && origin && !allowedOrigins.includes(origin)) return json({ error: 'Origin not allowed' }, 403);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return json({ error: 'POST required' }, 405);
  if (!acceptedKey || request.headers.get('apikey') !== acceptedKey) return json({ error: 'Unauthorized' }, 401);
  if (!upstreamURL || !upstreamKey) return json({ error: 'AI upstream is not configured' }, 503);
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 200_000) return json({ error: 'Message history is too large' }, 413);
    body = JSON.parse(raw);
  } catch { return json({ error: 'Invalid JSON' }, 400); }
  if (!Array.isArray(body.messages) || !body.messages.length ||
      body.messages.some((m: { role?: string; content?: unknown }) =>
        !['user', 'assistant', 'system'].includes(m.role || '') || typeof m.content !== 'string')) {
    return json({ error: 'messages must contain role/content strings' }, 400);
  }
  const messages = [
    ...(typeof body.system === 'string' && body.system ? [{ role: 'system', content: body.system }] : []),
    ...body.messages,
  ];
  const maxOutput = Math.max(1, Math.min(MAX_OUTPUT, Number(body.max_tokens) || MAX_OUTPUT));
  // Conservative UTF-8-byte bound plus message overhead for reservation. The
  // completed request uses real provider usage when present; otherwise it remains
  // a conservative estimate. Adapt this tokenizer for a non-OpenAI-compatible API.
  const inputBound = messages.reduce((n: number, m: { role: string; content: string }) =>
    n + encode.encode(m.content).length + encode.encode(m.role).length + 16, 64);
  const reservationTokens = inputBound + maxOutput;
  if (reservationTokens > FIVE_HOUR_CAP) return json({ error: 'Message history is too large for the five-hour allowance. Start a new chat or use a shorter prompt.' }, 413);
  const reservation = await db.rpc('sugar_ai_quota_reserve', { p_key: QUOTA_KEY, p_tokens: reservationTokens });
  if (reservation.error) return json({ error: 'Quota service unavailable; no upstream request was sent' }, 503);
  const reserved = reservation.data;
  if (!reserved.allowed) {
    const retryAt = reserved.quota.short.remaining < reservationTokens
      ? reserved.quota.short.resetAt : reserved.quota.week.resetAt;
    return json({ error: `The shared AI token limit (${FIVE_HOUR_CAP.toLocaleString()} per five hours / ${WEEKLY_CAP.toLocaleString()} per week) has been reached.`,
      quota: reserved.quota, retryAt }, 429, { 'Retry-After': String(Math.max(1, Math.ceil((retryAt - Date.now()) / 1000))) });
  }
  let finalized = false;
  async function finish(actual: number, estimated: boolean) {
    const response = await db.rpc('sugar_ai_quota_finish', {
      p_key: QUOTA_KEY, p_reservation: reserved.reservation, p_actual: actual, p_estimated: estimated,
    });
    if (response.error) throw new Error('Quota reconciliation failed');
    finalized = true;
    return response.data;
  }
  try {
    const response = await fetch(upstreamURL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${upstreamKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: body.model, messages, max_tokens: maxOutput, stream: false }),
      signal: AbortSignal.timeout(110_000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const quota = await finish(0, false);
      return json({ error: response.status === 429 ? 'The AI provider’s shared quota or rate limit has been reached.' :
        'The AI provider could not complete the request.', quota,
        ...(response.status === 429 ? { retryAt: Date.now() + Number(response.headers.get('retry-after') || 300) * 1000 } : {}) },
        response.status === 429 ? 429 : 502);
    }
    const usage = data.usage;
    const measured = Number(usage?.total_tokens ??
      (usage?.prompt_tokens !== undefined && usage?.completion_tokens !== undefined
        ? usage.prompt_tokens + usage.completion_tokens : NaN));
    const exact = Number.isFinite(measured) && measured >= 0;
    const text = data.choices?.[0]?.message?.content;
    if (typeof text !== 'string') {
      await finish(reservationTokens, true);
      return json({ error: 'Unexpected upstream response; verify UPSTREAM_URL is OpenAI compatible' }, 502);
    }
    const conservative = inputBound + Math.min(maxOutput, encode.encode(text).length);
    const quota = await finish(exact ? measured : conservative, !exact);
    return json({ choices: data.choices, ...(usage ? { usage } : {}), quota });
  } catch {
    // Unknown upstream outcomes keep the reservation charged (estimated), rather
    // than making a connection interruption a quota bypass.
    if (!finalized) await finish(reservationTokens, true).catch(() => {});
    return json({ error: 'Could not reach the AI provider. Please try again later.' }, 502);
  }
});
