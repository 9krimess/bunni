import test from 'node:test';
import assert from 'node:assert/strict';
import { QUOTA, freshUsage, normalizeUsage, recordUsage, usageSnapshot, isQuotaError, createUsageStore } from '../src/usage.mjs';
import { countUnread } from '../src/notifications.js';

test('new visitors do not inherit an unverifiable old shared-key screenshot', () => {
  const meter = usageSnapshot(freshUsage(), 100);
  assert.equal(meter.short.remaining, 50_000);
  assert.equal(meter.week.remaining, 300_000);
  assert.equal(meter.shared, false);
  assert.equal(meter.short.resetAt, null);
});
test('real token usage counts both prompt and completion', () => {
  const state = recordUsage(freshUsage(), [], 'answer', { prompt_tokens: 20, completion_tokens: 8 }, null, 100);
  assert.equal(state.short.used, 28);
  assert.equal(state.week.used, 28);
  assert.equal(state.estimated, false);
});
test('missing usage produces an explicitly estimated count', () => {
  const state = recordUsage(freshUsage(), [{ content: '12345678' }], '1234', null, null, 100);
  assert.equal(state.short.used, 3);
  assert.equal(state.estimated, true);
});
test('either window independently blocks at the limit', () => {
  for (const [key, cap] of [['short', QUOTA.fiveHourCap], ['week', QUOTA.weeklyCap]]) {
    const state = freshUsage(); state[key] = { used: cap, start: 100 };
    assert.equal(usageSnapshot(state, 200).blocked, true);
  }
});
test('five-hour reset does not erase weekly usage', () => {
  const state = freshUsage();
  state.short = { used: 40, start: 100 };
  state.week = { used: 80, start: 100 };
  const after = normalizeUsage(state, QUOTA.fiveHourMs + 101);
  assert.equal(after.short.used, 0);
  assert.equal(after.week.used, 80);
});
test('weekly reset clears the weekly counter', () => {
  const state = freshUsage(); state.week = { used: 123, start: 100 };
  assert.equal(normalizeUsage(state, QUOTA.weeklyMs + 101).week.used, 0);
});
test('authoritative shared quota may also be estimated', () => {
  const state = freshUsage();
  state.remote = { short: { remaining: 43225, resetAt: 9000 },
    week: { remaining: 293225, resetAt: 10000 }, estimated: true };
  const snap = usageSnapshot(state, 100);
  assert.equal(snap.shared, true);
  assert.equal(snap.estimated, true);
  assert.equal(snap.short.remaining, 43225);
});
test('quota and rate-limit errors share the same treatment', () => {
  assert.ok(isQuotaError({ status: 429 }));
  assert.ok(isQuotaError(new Error('Rate limit exceeded')));
  assert.ok(isQuotaError(new Error('quota exhausted')));
  assert.equal(isQuotaError(new Error('network disconnected')), false);
});
test('usage preferences persist between store instances', () => {
  const map = new Map();
  const storage = { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
  const first = createUsageStore(storage);
  first.charge([], '', { total_tokens: 50_000 });
  assert.throws(() => createUsageStore(storage).assert(), /limit/);
});
test('unread counts exclude own messages and the visible channel', () => {
  const next = countUnread({ '2': 4 }, [
    { channel_id: 1, user_id: 'other' }, { channel_id: 2, user_id: 'other' },
    { channel_id: 3, user_id: 'me' },
  ], { userId: 'me', viewing: true, channel: 2 });
  assert.deepEqual(next, { '1': 1, '2': 0 });
});
