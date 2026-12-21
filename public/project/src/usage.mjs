// Deliberately editable: the provider's precise window policy has not been verified.
export const QUOTA = Object.freeze({
  fiveHourCap: 50_000,
  weeklyCap: 300_000,
  fiveHourMs: 5 * 60 * 60 * 1000,
  weeklyMs: 7 * 24 * 60 * 60 * 1000,
  windowRule: 'fixed-from-first-request', // NOT a verified Nook policy.
});
export const USAGE_KEY = 'sugar:nook-usage:v1';
export const estimateTokens = value => Math.max(1, Math.ceil(String(value || '').length / 4));
export function freshUsage() {
  return { short: { used: 0, start: null }, week: { used: 0, start: null },
    estimated: false, blockedUntil: 0, remote: null };
}
export function normalizeUsage(input, now = Date.now()) {
  const s = structuredClone(input || freshUsage());
  for (const [key, ms] of [['short', QUOTA.fiveHourMs], ['week', QUOTA.weeklyMs]]) {
    if (!s[key] || !Number.isFinite(s[key].used)) s[key] = { used: 0, start: null };
    if (s[key].start !== null && now >= s[key].start + ms) s[key] = { used: 0, start: null };
  }
  if (s.remote && (!Number.isFinite(s.remote.short?.resetAt) || !Number.isFinite(s.remote.week?.resetAt))) s.remote = null;
  if (s.remote && (s.remote.short.resetAt <= now || s.remote.week.resetAt <= now)) s.remote = null;
  if (!(s.blockedUntil > now)) s.blockedUntil = 0;
  return s;
}
export function usageSnapshot(input, now = Date.now()) {
  const s = normalizeUsage(input, now);
  const remote = s.remote;
  const short = remote ? remote.short : { remaining: Math.max(0, QUOTA.fiveHourCap - s.short.used), resetAt: s.short.start === null ? null : s.short.start + QUOTA.fiveHourMs };
  const week = remote ? remote.week : { remaining: Math.max(0, QUOTA.weeklyCap - s.week.used), resetAt: s.week.start === null ? null : s.week.start + QUOTA.weeklyMs };
  return { short, week, estimated: remote ? !!remote.estimated : s.estimated,
    shared: !!remote, blocked: !!s.blockedUntil || short.remaining <= 0 || week.remaining <= 0,
    blockedUntil: s.blockedUntil, windowRule: QUOTA.windowRule };
}
export function recordUsage(input, messages, reply, reported, remote, now = Date.now()) {
  const s = normalizeUsage(input, now);
  const exact = Number(reported?.total_tokens ?? ((reported?.prompt_tokens != null && reported?.completion_tokens != null) ? reported.prompt_tokens + reported.completion_tokens : NaN));
  const total = Number.isFinite(exact) && exact >= 0 ? exact :
    estimateTokens(messages.map(m => m.content).join('\n')) + estimateTokens(reply);
  for (const key of ['short', 'week']) {
    s[key].start ??= now;
    s[key].used += total;
  }
  s.estimated ||= !Number.isFinite(exact);
  if (remote?.short && remote?.week) s.remote = remote;
  return normalizeUsage(s, now);
}
export const isQuotaError = e => e?.status === 429 || /quota|rate.?limit|token.?limit|too many requests|resource.?exhausted/i.test(String(e?.message || e));
export function quotaMessage(snapshot) {
  const resets = [
    snapshot.blockedUntil,
    snapshot.short.remaining <= 0 ? snapshot.short.resetAt : 0,
    snapshot.week.remaining <= 0 ? snapshot.week.resetAt : 0,
  ].filter(value => Number.isFinite(value) && value > 0);
  const reset = resets.length ? Math.max(...resets) : null;
  return 'The AI token limit has been reached. ' +
    (reset ? `Try again after ${new Date(reset).toLocaleString()}. ` : 'Please try again when the provider quota resets. ') +
    (snapshot.shared ? 'This limit is shared by everyone using this AI key.' :
      'This browser’s meter is not a shared-key total; another visitor may have used the provider’s remaining quota.');
}
export function createUsageStore(storage = localStorage) {
  let state;
  try { state = normalizeUsage(JSON.parse(storage.getItem(USAGE_KEY))); } catch { state = freshUsage(); }
  const listeners = new Set();
  function save() {
    try { storage.setItem(USAGE_KEY, JSON.stringify(state)); } catch { /* private mode */ }
    listeners.forEach(fn => fn());
  }
  return {
    snapshot: () => usageSnapshot(state),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    assert() {
      state = normalizeUsage(state);
      const snap = usageSnapshot(state);
      if (snap.blocked) { const e = new Error(quotaMessage(snap)); e.status = 429; throw e; }
    },
    charge(messages, reply, reported, remote) {
      state = recordUsage(state, messages, reply, reported, remote);
      save();
    },
    sync(remote) { if (remote?.short && remote?.week) { state.remote = remote; save(); } },
    block(error) {
      state = normalizeUsage(state);
      // The live function does not currently expose Retry-After. Be conservative.
      state.blockedUntil = error?.retryAt || state.remote?.short?.resetAt ||
        (state.short.start === null ? Date.now() + QUOTA.fiveHourMs : state.short.start + QUOTA.fiveHourMs);
      save();
      return quotaMessage(usageSnapshot(state));
    },
    refresh() { state = normalizeUsage(state); save(); },
  };
}
