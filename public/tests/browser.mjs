// npm run dev in a separate terminal, then: node tests/browser.mjs
// Uses controlled provider/media fixtures. Never creates a real account or posts
// chat messages; TMDB artwork/catalogue checks use the actual existing API.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const shots = process.env.SHOTS_DIR || 'verification/browser-shots';
await mkdir(shots, { recursive: true });
let mode = 'success', calls = 0, aborted = false;
const fixture = createServer((request, response) => {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Headers', '*');
  if (request.method === 'OPTIONS') { response.writeHead(204); response.end(); return; }
  calls++;
  if (mode === 'stream' || mode === 'wait') {
    response.writeHead(200, { 'Content-Type': 'text/event-stream' });
    response.write('data: {"choices":[{"delta":{"content":"Hi"}}]}\n\n');
    const timer = setTimeout(() => {
      if (response.destroyed) return;
      response.write('data: {"choices":[{"delta":{"content":" **friend**"}}]}\n\n');
      response.write('data: {"choices":[],"usage":{"total_tokens":11}}\n\ndata: [DONE]\n\n');
      response.end();
    }, mode === 'wait' ? 15_000 : 1300);
    response.on('close', () => { if (!response.writableEnded) aborted = true; clearTimeout(timer); });
    return;
  }
  response.setHeader('Content-Type', 'application/json');
  if (mode === 'error') { response.writeHead(503); response.end(JSON.stringify({ error: 'Fixture provider unavailable' })); return; }
  if (mode === 'quota') { response.writeHead(429); response.end(JSON.stringify({ error: 'Rate limit: quota exhausted' })); return; }
  response.end(JSON.stringify({ choices: [{ message: { content: '**Hi**\n\n`ok`' } }], usage: { total_tokens: 12 } }));
});
await new Promise(resolve => fixture.listen(4174, '127.0.0.1', resolve));
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const results = [];
const contexts = [];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function open(path = '') {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  contexts.push(context);
  await context.addInitScript(() => { localStorage.setItem('sugar:tour', '1'); localStorage.setItem('sugar:effects-mode:v1', 'full'); });
  const page = await context.newPage();
  await page.goto(base + path, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('html[data-sugar-ready=true]');
  await page.evaluate(() => { window.AI_URL = 'http://127.0.0.1:4174/ai'; });
  return { page, context };
}
async function navigate(page, label) {
  await page.locator('#islw').hover(); await page.waitForTimeout(800);
  await page.locator(`#nav button[aria-label="${label}"]`).click();
  await page.mouse.move(1380, 960); await page.waitForTimeout(650);
}
async function send(page, text, enter = true) {
  await page.waitForFunction(() => !document.querySelector('.fold-send') ||
    ['ready', 'error'].includes(document.querySelector('.fold-send').dataset.state));
  await page.locator('#ai-in').fill(text);
  if (enter) await page.locator('#ai-in').press('Enter');
  else await page.locator('.fold-send').click();
}
async function test(name, run) {
  if (process.env.TEST_FILTER && !name.includes(process.env.TEST_FILTER)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log('PASS', name); }
  catch (error) { results.push({ name, status: 'FAIL', error: error.message.replace(/[A-Za-z0-9_-]{45,}/g, '[redacted]') }); console.log('FAIL', name, error.message.split('\n')[0]); }
}

const { page } = await open();
await navigate(page, 'AI');
await test('Enter-to-send: FoldSend pending/success, TextType Markdown, real usage accounting', async () => {
  mode = 'stream';
  await send(page, 'Say hi.');
  await page.waitForSelector('.fold-send[aria-busy=true]');
  await page.waitForSelector('#ai-msgs .thought-line[data-working]');
  // Streaming text is buffered: no TextType is restarted for individual tokens.
  assert.equal(await page.locator('#ai-msgs .ai-m.a .text-type').count(), 0);
  await page.waitForFunction(() => window.sugarBridge.snapshot().working === false);
  await page.waitForSelector('.fold-send[data-state=done]');
  await page.waitForSelector('#ai-msgs .ai-m.a b .text-type');
  await page.waitForSelector('#ai-msgs .text-type__char');
  const firstChar = await page.locator('#ai-msgs .ai-m.a .text-type__char').first().boundingBox();
  const historyBox = await page.locator('#ai-hist').boundingBox();
  assert.ok(firstChar.x >= historyBox.x + historyBox.width + 8, 'Pinned history must not cover the animated reply');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sugar:nook-usage:v1')).short.used), 11);
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll('#ai-msgs .ai-m.a b .text-type__char'), node => node.textContent).join('') === 'friend');
  await page.locator('.sugar-quota summary').click();
  assert.ok((await page.locator('.sugar-quota').innerText()).includes('49,989 / 50,000 left'));
  await page.screenshot({ path: `${shots}/ai-stream-success.png` });
});
await test('Mobile voice/send controls clear the original fixed corner buttons', async () => {
  const { page: mobile, context } = await open('/#ai');
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.waitForTimeout(600);
  const controls = await mobile.locator('#sugar-ai-controls').boundingBox();
  const corner = await mobile.locator('#pet-fab').boundingBox();
  assert.ok(controls.y + controls.height < corner.y, 'Voice/send controls must remain above the floating pet control');
  assert.ok(controls.x >= 0 && controls.x + controls.width <= 390);
  await context.close();
});
await test('Provider failure animates and FoldSend shows retry; retry uses the actual send path', async () => {
  mode = 'error';
  await send(page, 'Fail once.');
  await page.waitForSelector('.fold-send[data-state=error]');
  const last = page.locator('#ai-msgs .ai-m.a').last();
  assert.ok(await last.locator('.text-type').count());
  assert.ok((await last.textContent()).includes('Fixture provider unavailable'));
  await page.waitForFunction(() => Array.from(document.querySelectorAll('#ai-msgs .ai-m.a')).at(-1).querySelectorAll('.text-type__char').length > 5);
  await page.screenshot({ path: `${shots}/ai-error-animated.png` });
  const before = calls;
  mode = 'success';
  await page.locator('.fold-send').click();
  await page.waitForSelector('.fold-send[data-state=done]');
  assert.equal(calls, before + 1);
  await page.screenshot({ path: `${shots}/ai-retry-success.png` });
});
await test('Disconnected/no-model explanations also animate', async () => {
  await page.waitForSelector('.fold-send[data-state=ready]');
  await page.evaluate(() => { window.__providerForTest = window.sugar.ai.provider; window.sugar.ai.provider = null; });
  await send(page, 'Is a model connected?');
  await page.waitForSelector('.fold-send[data-state=error]');
  const last = page.locator('#ai-msgs .ai-m.a').last();
  assert.ok((await last.textContent()).includes('not connected'));
  assert.ok(await last.locator('.text-type').count());
  await page.evaluate(() => { window.sugar.ai.provider = window.__providerForTest; delete window.__providerForTest; });
});
await test('Stop generation aborts the actual in-flight provider request', async () => {
  mode = 'wait'; aborted = false;
  await send(page, 'Keep talking.');
  await page.waitForSelector('button[aria-label="Stop generation"]');
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'Stop generation' }).click();
  await page.waitForFunction(() => !window.sugarBridge.snapshot().working);
  await delay(200);
  assert.equal(aborted, true);
  assert.ok(await page.locator('#ai-msgs .ai-m.a').last().locator('.text-type').count());
});
await test('Switches control real settings and persist without replacing range inputs', async () => {
  await navigate(page, 'Settings');
  const proximity = page.getByRole('switch', { name: 'VariableProximity title', exact: true });
  await proximity.click();
  assert.equal(await proximity.getAttribute('aria-checked'), 'false');
  assert.equal(await page.evaluate(() => window.cfg.variableProximity), false);
  const blur = page.locator('#page-settings input.ks[data-k=blur]');
  await blur.fill('25'); await blur.dispatchEvent('input');
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--blur').trim()), '25px');
  await page.reload(); await page.waitForSelector('html[data-sugar-ready=true]');
  assert.equal(await page.getByRole('switch', { name: 'VariableProximity title', exact: true }).getAttribute('aria-checked'), 'false');
  assert.equal(await page.locator('.brand .variable-proximity').count(), 0);
});
await test('Real TMDB orbit and LiquidDrag stay synchronized; shader, keyboard, arrows and drag work', async () => {
  await navigate(page, 'Movies');
  await page.waitForSelector('.sugar-featured h2[data-selected-movie]', { timeout: 20000 });
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.liquid-drag__canvas')).visibility === 'visible', null, { timeout: 20000 });
  const original = await page.locator('[data-selected-movie]').getAttribute('data-selected-movie');
  await page.locator('[data-orbit-item="1"]').focus();
  await page.locator('[data-orbit-item="1"]').press('Enter');
  await page.waitForTimeout(450);
  const orbitSelected = await page.locator('[data-selected-movie]').getAttribute('data-selected-movie');
  assert.notEqual(orbitSelected, original);
  assert.equal(await page.locator('[data-orbit-item="1"]').getAttribute('aria-pressed'), 'true');
  assert.ok((await page.locator('.liquid-drag__status').textContent()).startsWith('2 of'));
  await page.locator('.liquid-drag').focus(); await page.locator('.liquid-drag').press('ArrowRight');
  await page.waitForTimeout(1100);
  assert.equal(await page.locator('[data-orbit-item="2"]').getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: 'Next slide' }).click(); await page.waitForTimeout(1100);
  assert.equal(await page.locator('[data-orbit-item="3"]').getAttribute('aria-pressed'), 'true');
  const box = await page.locator('.liquid-drag').boundingBox();
  await page.mouse.move(box.x + box.width * .75, box.y + box.height * .65);
  await page.mouse.down(); await page.mouse.move(box.x + box.width * .2, box.y + box.height * .6, { steps: 10 });
  await page.screenshot({ path: `${shots}/movies-liquid-drag.png` });
  await page.mouse.up(); await page.waitForTimeout(1100);
  assert.notEqual(await page.locator('[data-selected-movie]').getAttribute('data-selected-movie'), orbitSelected);
  assert.equal(await page.locator('#mv-list .poster').count() > 20, true);
  await page.getByRole('button', { name: 'Movie details', exact: true }).click();
  await page.waitForFunction(() => !document.getElementById('mv-detail').hidden);
  assert.equal(await page.locator('#sugar-movie-hero .sugar-featured').count(), 0);
});
await test('WakeSlider changes a real audio element through the existing volume controller and persists', async () => {
  await navigate(page, 'Music');
  // A real HTMLAudioElement is the deterministic media fixture. No song is
  // downloaded or autoplay claim made; the exact MMODE/youtube command path is used.
  await page.evaluate(() => {
    const audio = document.createElement('audio');
    document.getElementById('m-player').append(audio);
    window.MM = audio; window.MMODE = true; document.getElementById('mp').hidden = false;
    document.getElementById('mp-t').textContent = 'Local audio volume verification';
  });
  const slider = page.getByRole('slider', { name: 'Music volume', exact: true });
  await slider.focus(); await slider.press('Home'); await slider.press('ArrowRight');
  assert.equal(await slider.getAttribute('aria-valuenow'), '1');
  assert.equal(await page.evaluate(() => document.querySelector('#m-player audio').volume), .01);
  assert.equal(await page.evaluate(() => localStorage.getItem('sugar:volume')), '1');
  await page.evaluate(() => { document.querySelector('#m-player audio').volume = .37; });
  await page.waitForFunction(() => document.querySelector('[aria-label="Music volume"]').getAttribute('aria-valuenow') === '37');
  await page.screenshot({ path: `${shots}/music-volume-fixture.png` });
  await page.reload(); await page.waitForSelector('html[data-sugar-ready=true]');
  assert.equal(await page.evaluate(() => window.sugarBridge.volume()), 37);
});
await test('History SwipeRow archives/restores/deletes the real persisted conversation', async () => {
  const { page: history, context: historyContext } = await open();
  mode = 'success';
  await navigate(history, 'AI');
  await send(history, 'Remember this chat.');
  await history.waitForSelector('.fold-send[data-state=done]');
  await history.locator('.swipe-row__toggle').first().focus();
  await history.locator('.swipe-row__toggle').first().press('ArrowLeft');
  await history.waitForTimeout(450);
  await history.getByRole('button', { name: 'Archive', exact: true }).click();
  await history.waitForFunction(() => JSON.parse(localStorage.getItem('sugar:aihist'))[0]?.archived === true);
  await history.reload(); await history.waitForSelector('html[data-sugar-ready=true]');
  await history.locator('.sugar-archive-filter').click();
  assert.equal(await history.locator('.swipe-row').count(), 1);
  await history.locator('.sugar-history-open').click();
  await history.waitForSelector('#ai-msgs .ai-m.u');
  assert.ok((await history.locator('#ai-msgs').textContent()).includes('Remember this chat.'));
  await history.locator('.swipe-row__toggle').first().focus();
  await history.locator('.swipe-row__toggle').first().press('ArrowLeft');
  await history.waitForTimeout(400);
  await history.getByRole('button', { name: 'Restore', exact: true }).click();
  await history.waitForFunction(() => JSON.parse(localStorage.getItem('sugar:aihist'))[0]?.archived === false);
  await history.locator('.sugar-archive-filter').click();
  const row = history.locator('.swipe-row').first();
  const rect = await row.boundingBox();
  await history.mouse.move(rect.x + rect.width * .95, rect.y + rect.height / 2);
  await history.mouse.down(); await history.mouse.move(Math.max(1, rect.x - 40), rect.y + rect.height / 2, { steps: 12 }); await history.mouse.up();
  await history.waitForFunction(() => JSON.parse(localStorage.getItem('sugar:aihist')).length === 0);
  await historyContext.close();
});
await test('VoicePill inserts recognized text for review, stops, and cancels without sending (recognizer fixture)', async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, permissions: ['microphone'] });
  contexts.push(context);
  await context.addInitScript(() => {
    localStorage.setItem('sugar:tour', '1');
    localStorage.setItem('sugar:effects-mode:v1', 'full');
    window.__voiceTest = { started: 0, stopped: 0, aborted: 0 };
    window.SpeechRecognition = class {
      start() {
        window.__voiceTest.started++;
        setTimeout(() => this.onresult?.({ results: [[{ transcript: 'review this voice input' }]] }), 150);
      }
      stop() { window.__voiceTest.stopped++; setTimeout(() => this.onend?.(), 0); }
      abort() { window.__voiceTest.aborted++; setTimeout(() => this.onend?.(), 0); }
    };
  });
  const voicePage = await context.newPage();
  await voicePage.goto(base + '/#ai'); await voicePage.waitForSelector('html[data-sugar-ready=true]');
  const before = calls;
  await voicePage.getByRole('button', { name: 'Dictate', exact: true }).click();
  await voicePage.waitForFunction(() => document.getElementById('ai-in').value.includes('review this voice input'));
  assert.equal(calls, before);
  await voicePage.screenshot({ path: `${shots}/voice-recognizer-fixture.png` });
  await voicePage.getByRole('button', { name: 'Dictate', exact: true }).click();
  await voicePage.waitForFunction(() => window.__voiceTest.stopped > 0);
  await voicePage.waitForSelector('.voice-pill[data-state=idle]');
  await voicePage.locator('#ai-in').fill('Keep this draft');
  const pill = voicePage.getByRole('button', { name: 'Dictate', exact: true });
  const box = await pill.boundingBox();
  await voicePage.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await voicePage.mouse.down();
  await voicePage.mouse.move(box.x - 90, box.y + box.height / 2, { steps: 10 });
  await voicePage.mouse.up();
  await voicePage.waitForFunction(() => window.__voiceTest.aborted > 0);
  assert.equal(await voicePage.locator('#ai-in').inputValue(), 'Keep this draft');
  assert.equal(calls, before);
  await context.close();
});
await test('BellToggle persists per-server preferences and counts actual unread schema messages (account/API fixtures)', async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, permissions: ['notifications'] });
  contexts.push(context);
  await context.addInitScript(() => {
    localStorage.setItem('sugar:tour', '1');
    localStorage.setItem('sugar:effects-mode:v1', 'full');
    localStorage.setItem('sugar:ses', JSON.stringify({ uid: 'fixture-user', at: 'fixture-access', rt: 'fixture-refresh', exp: Math.floor(Date.now() / 1000) + 3600 }));
    localStorage.setItem('sugar:acct', JSON.stringify({ id: 'fixture-user', user: 'fixture', name: 'Fixture', status: 'on', color: '#6aa8ff', role: 'member' }));
  });
  let incoming = false;
  await context.route('**/rest/v1/**', async route => {
    const url = new URL(route.request().url());
    const table = url.pathname.split('/').at(-1);
    let body = [];
    if (table === 'profiles') body = [{ id: 'fixture-user', username: 'fixture', display: 'Fixture', role: 'member', color: '#6aa8ff', status: 'on' },
      { id: 'fixture-other', username: 'other', display: 'Other', role: 'member', color: '#ff7ab8' }];
    if (table === 'channels') body = [{ id: 1, name: 'general', topic: 'Fixture channel', position: 1 }, { id: 2, name: 'movies', topic: '', position: 2 }];
    if (table === 'messages') {
      if (url.searchParams.get('channel_id')) body = [];
      else if (url.searchParams.get('id') === 'gt.100' && incoming) body = [{ id: 101, user_id: 'fixture-other', channel_id: 2, content: 'An unread message', created_at: new Date().toISOString() }];
      else if (!url.searchParams.get('id')) body = [{ id: 100, user_id: 'fixture-other', channel_id: 2, content: 'Baseline', created_at: new Date().toISOString() }];
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  const chat = await context.newPage();
  await chat.goto(base + '/#chat'); await chat.waitForSelector('html[data-sugar-ready=true]');
  await chat.waitForSelector('.bell-toggle__button');
  await chat.locator('.bell-toggle__button').click();
  assert.equal(await chat.locator('.bell-toggle__button').getAttribute('aria-pressed'), 'true');
  assert.equal(await chat.evaluate(() => JSON.parse(localStorage.getItem('sugar:server-notifications:v1')).prefs['sugar-hq']), true);
  await chat.waitForFunction(() => JSON.parse(localStorage.getItem('sugar:server-notifications:v1')).cursor === 100);
  incoming = true;
  await navigate(chat, 'Home');
  await navigate(chat, 'Chat');
  await chat.waitForFunction(() => JSON.parse(localStorage.getItem('sugar:server-notifications:v1')).unread['2'] === 1);
  assert.equal((await chat.locator('.bell-toggle__badge').textContent()).trim(), '1');
  await chat.screenshot({ path: `${shots}/chat-notification-fixture.png` });
  await chat.reload(); await chat.waitForSelector('html[data-sugar-ready=true]');
  await chat.waitForSelector('.bell-toggle__button[aria-pressed=true]');
  await chat.locator('.bell-toggle__button').click();
  assert.equal(await chat.evaluate(() => JSON.parse(localStorage.getItem('sugar:server-notifications:v1')).prefs['sugar-hq']), false);
  await context.close();
});
await test('Provider 429 and exhausted local allowance block sends with animated limit messages', async () => {
  const { page: quota, context: quotaContext } = await open();
  await navigate(quota, 'AI');
  mode = 'quota';
  await send(quota, 'Check allowance.');
  await quota.waitForSelector('.fold-send[data-state=error]');
  assert.ok((await quota.locator('#ai-msgs .ai-m.a').last().textContent()).includes('token limit'));
  assert.ok(await quota.locator('#ai-msgs .ai-m.a').last().locator('.text-type').count());
  const before = calls;
  await quota.locator('.fold-send').click(); await quota.waitForTimeout(650);
  assert.equal(calls, before);
  await quota.screenshot({ path: `${shots}/ai-provider-limit.png` });
  await quota.evaluate(() => {
    const now = Date.now();
    localStorage.setItem('sugar:nook-usage:v1', JSON.stringify({ short: { used: 50000, start: now },
      week: { used: 50000, start: now }, estimated: true, blockedUntil: 0, remote: null }));
  });
  await quota.reload(); await quota.waitForSelector('html[data-sugar-ready=true]');
  await send(quota, 'Must not reach server.');
  await quota.waitForSelector('.fold-send[data-state=error]');
  assert.equal(calls, before);
  assert.ok(await quota.locator('#ai-msgs .ai-m.a').last().locator('.text-type').count());
  await quotaContext.close();
});
await test('Working routes, invalid hash/path, and homepage return are distinct', async () => {
  const { page: routing, context: routingContext } = await open('/not-a-route');
  assert.equal(await routing.evaluate(() => document.body.dataset.page), '404');
  assert.ok(await routing.locator('.sugar-404-content canvas').count());
  await routing.getByRole('button', { name: 'Back to home' }).click();
  assert.equal(await routing.evaluate(() => document.body.dataset.page), 'home');
  await routing.goto(base + '/#definitely-not-real');
  await routing.waitForSelector('html[data-sugar-ready=true]');
  assert.equal(await routing.evaluate(() => document.body.dataset.page), '404');
  await routing.goto(base + '/ai');
  await routing.waitForSelector('html[data-sugar-ready=true]');
  assert.equal(await routing.evaluate(() => document.body.dataset.page), 'ai');
  await routingContext.close();
});
await writeFile(`${shots}/results.json`, JSON.stringify(results, null, 2));
for (const context of contexts) await context.close().catch(() => {});
await browser.close();
fixture.closeAllConnections();
await new Promise(resolve => fixture.close(resolve));
if (results.some(result => result.status !== 'PASS')) process.exitCode = 1;
