'use strict';
// Browser checks for behaviour that crosses modules: replays, custom runs, assists, saves and the offline cache.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
(async () => {
  let stamp = 0; // simulates a second deploy while the first is still fresh in the HTTP cache
  const server = http.createServer((q, s) => {
    const name = decodeURIComponent(q.url.split('?')[0]).replace(/^\/waterfire\//, '/').replace(/\/$/, '/index.html'), file = path.join(__dirname, name);
    if (!file.startsWith(__dirname) || !fs.existsSync(file)) { s.writeHead(404); return s.end(); }
    let body = fs.readFileSync(file);
    if (stamp && name === '/sw.js') body = body.toString().replace(/waterfire-[0-9a-f]+/, 'waterfire-deploy2');
    if (stamp && name === '/vendor/qrcode.js') body = body + '\n/* deploy2 */';
    s.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream', 'cache-control': name === '/sw.js' ? 'no-cache' : 'max-age=600' }); s.end(body);
  });
  await new Promise(r => server.listen(0, r)); const url = `http://localhost:${server.address().port}/waterfire/`;
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : { channel: 'msedge' });
  const errors = [];
  const open = async (save, sw = 'block') => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: sw }); await c.route(/fonts\.g/, r => r.abort());
    if (save) await c.addInitScript(v => { if (!localStorage.getItem('ember-tide-v1')) localStorage.setItem('ember-tide-v1', v); }, JSON.stringify(save));
    const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.goto(url); await p.waitForFunction(() => window.NetCoop && $('btnOnline')); return p;
  };
  const until = async (page, fn) => { for (let i = 0; i < 100; i++) { if (await page.evaluate(fn)) return; await page.waitForTimeout(100); } throw new Error('timed out: ' + fn); };
  const check = async (name, fn) => { await fn(); console.log('PASS ' + name); };
  try {
    let p = await open();
    await check('Season 4 replay repeats the room, thorns included', async () => {
      const r = await p.evaluate(() => {
        Game.loop = () => {}; Game.setSeason(4); Game.startLevel(0); const a = Game.level;
        for (let i = 0; i < 700; i++) { Input.down = { ArrowRight: true, KeyD: i > 90 && i < 400 }; if (i % 90 === 50) Input.pressed = { ArrowUp: true }; a.update(1 / 120); Input.flush(); }
        Replay.log.done = true; const burnt = JSON.stringify(a.thorns), at = a.players.map(q => [q.x, q.y]);
        Replay.play(() => {}); const b = Replay.now.lv; for (let i = 0; i < 700; i++) { b.update(1 / 120); b.at++; }
        const fresh = JSON.stringify(new Level(a.def, 0).thorns), out = { same: JSON.stringify(b.thorns) === burnt, changed: fresh !== burnt, at, bt: b.players.map(q => [q.x, q.y]) }; Replay.stop(); return out;
      });
      assert(r.changed, 'the run must burn thorns'); assert(r.same, 'replayed thorns differ'); assert.deepEqual(r.bt, r.at);
    });
    await p.context().close(); p = await open();
    await check('custom runs leave Continue, tips and the online button alone', async () => {
      const r = await p.evaluate(async () => {
        Game.setSeason(2); Game.startLevel(4); Game.toMap(); const before = JSON.stringify(Save.data.stats.last);
        const def = { name: 'Room', par: 60, hint: '', map: LEVELS[3].map, ents: [] };
        CustomRun.start({ def, theme: { s: 1, r: 0 }, back: 'Daily', onBack() { Menu.backToTitle(); }, onWin: res => { window.__won = res; return { title: 'x', buttons: [{ label: 'ok', act() {}, main: true }] }; } });
        await new Promise(f => setTimeout(f, 200)); const coach = !$('coach').hidden; Game.togglePause(); const online = getComputedStyle($('btnPauseOnline')).display; Game.togglePause();
        const same = JSON.stringify(Save.data.stats.last) === before; Game.level.win(); $('btnMenu').click(); return { coach, online, same, won: !!window.__won, state: Game.state };
      });
      assert.deepEqual(r, { coach: false, online: 'none', same: true, won: true, state: 'customEnd' });
    });
    await check('level 1 tips stop when an arcade game starts', async () => {
      const r = await p.evaluate(async () => { CustomRun.leave(); Game.setSeason(1); Game.startLevel(0); await new Promise(f => setTimeout(f, 150)); const on = !$('coach').hidden; Game.toMap(); Arcade.start('rush', { players: 'coop' }); await new Promise(f => setTimeout(f, 150)); const off = $('coach').hidden; Arcade.open(); return { on, off }; });
      assert.deepEqual(r, { on: true, off: true });
    });
    await check('assisted runs set no daily, ghost or replay records', async () => {
      const r = await p.evaluate(() => {
        Daily.open(); Daily.play(0); Game.level.assisted = true; Game.level.win(); Game.levelComplete(Game.level); const day = Object.values(Save.data.daily.days || {}).flat().some(Array.isArray); CustomRun.leave();
        Game.setSeason(1); Game.startLevel(2); Game.level.assisted = true; Game.level.hits = 1; Replay.log.done = true; Replay.log.steps.length = 100; const ready = Replay.ready(); Game.levelComplete(Game.level);
        return { day, ghost: !!Ghosts.store.runs['1:2'], ready };
      });
      assert.deepEqual(r, { day: false, ghost: false, ready: false });
    });
    await check('replays do not add to lifetime crystals', async () => {
      const r = await p.evaluate(() => { const n = Save.data.stats.gems, l = new Level(LEVELS[0], 0); l.replay = {}; Bus.emit('level:gem', { level: l, gem: { kind: 'white' } }); return Save.data.stats.gems - n; });
      assert.equal(r, 0);
    });
    await p.context().close();
    await check('a damaged save costs only the damaged part', async () => {
      const q = await open({ unlocked: 9, ranks: { 0: 'A' }, times: { 0: 20 }, settings: { keys: null, music: 'loud', sfx: 0.3 }, arcade: 'x', stats: [], daily: 3 });
      await q.click('#btnSettings'); assert(await q.locator('#tab-save').isVisible());
      assert.deepEqual(await q.evaluate(() => [Save.data.unlocked, Save.data.ranks[0], Settings.get('music'), Settings.get('sfx'), Keys.keyOf('KeyA')]), [9, 'A', 0.6, 0.3, 'KeyA']); await q.context().close();
    });
    await check('a new deploy replaces every cached file, and only the game is the offline page', async () => {
      const q = await open(null, 'allow'); await q.evaluate(() => navigator.serviceWorker.ready); await until(q, async () => (await caches.keys()).length === 1 && !!await caches.match('assets/s3-heroes.webp'));
      stamp = 1; await q.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update()); await until(q, async () => { const k = await caches.keys(); return k.length === 1 && k[0] === 'waterfire-deploy2'; });
      assert.match(await q.evaluate(async () => (await (await caches.match('vendor/qrcode.js')).text()).slice(-60)), /deploy2/, 'stale vendor file');
      await q.goto(url + 'title-preview.png'); await q.goto(url); await q.context().setOffline(true); await q.goto(url); assert.equal(await q.title(), 'Water Jac and Fire Jay'); await q.context().close();
    });
    assert.deepEqual(errors, []); console.log('All cross-module checks passed.');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
