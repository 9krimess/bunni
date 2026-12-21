import test from 'node:test';
import assert from 'node:assert/strict';
import { decideEffectsMode as decide, readEffectsMode, persistEffectsMode, EFFECTS_MODE_KEY } from '../src/effects-mode.js';

test('capable/default and unknown capabilities retain real effects', () => {
  assert.deepEqual(decide(), { mode: 'auto', light: false, reasons: [] });
  assert.equal(decide({ deviceMemory: 8, cores: 8 }).light, false);
  assert.equal(decide({ deviceMemory: 0, cores: undefined }).light, false);
  assert.equal(decide({ deviceMemory: NaN, cores: -1 }).light, false);
});
test('auto responds to every environmental signal', () => {
  for (const [input, reason] of [
    [{ webgl: false }, 'webgl-unavailable'], [{ contextLost: true }, 'webgl-context-lost'],
    [{ reducedMotion: true }, 'reduced-motion'], [{ deviceMemory: 4 }, 'low-memory'],
    [{ cores: 2 }, 'low-cores'], [{ lowFps: true }, 'low-fps'],
  ]) {
    assert.equal(decide(input).light, true);
    assert.deepEqual(decide(input).reasons, [reason]);
  }
  assert.equal(decide({ cores: 3, deviceMemory: 4.1 }).light, false);
});
test('manual choices override soft signals only', () => {
  assert.equal(decide({ mode: 'light' }).light, true);
  const full = { mode: 'full', reducedMotion: true, cores: 2, deviceMemory: 2, lowFps: true };
  assert.equal(decide(full).light, false);
  assert.equal(decide({ ...full, webgl: false }).light, true);
  assert.equal(decide({ ...full, contextLost: true }).light, true);
  assert.equal(decide({ mode: 'typo' }).mode, 'auto');
});
test('restore clears hard safety only when underlying context signal recovers', () => {
  assert.equal(decide({ mode: 'full', contextLost: true }).light, true);
  assert.equal(decide({ mode: 'full', contextLost: false }).light, false);
  assert.equal(decide({ lowFps: true, contextLost: false }).light, true);
});
test('mode persistence accepts only versioned plain enum values', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  assert.equal(readEffectsMode(storage), 'auto');
  for (const mode of ['auto', 'light', 'full']) {
    assert.equal(persistEffectsMode(storage, mode), true);
    assert.equal(values.get(EFFECTS_MODE_KEY), mode);
    assert.equal(readEffectsMode(storage), mode);
  }
  assert.equal(persistEffectsMode(storage, 'wrong'), false);
  assert.equal(readEffectsMode(storage), 'full');
  values.set(EFFECTS_MODE_KEY, '{"mode":"light"}');
  assert.equal(readEffectsMode(storage), 'auto');
});
test('unavailable/throwing storage never throws', () => {
  const blocked = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } };
  assert.equal(readEffectsMode(blocked), 'auto');
  assert.equal(persistEffectsMode(blocked, 'light'), false);
  assert.equal(readEffectsMode(undefined), 'auto');
  assert.equal(persistEffectsMode(undefined, 'full'), false);
});
