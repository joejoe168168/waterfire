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
    await check('Season 5 replay repeats the egg, Pip, the mole and every move; golden eggs are saved; Next goes on to the next room', async () => {
      for (const no of [5, 15]) { const r = await p.evaluate(([code, at]) => {
        const frames = []; for (const [, c, n] of code.matchAll(/([a-\x84])(\d*)/g)) for (let i = +(n || 1); i--;) frames.push(c.charCodeAt(0) - 97);
        Game.loop = () => {}; Game.setSeason(5); Game.startLevel(at); const a = Game.level, held = {}, tale = l => JSON.stringify([l.packTale(), l.players.map(q => [q.x, q.y]), l.pips.map(q => [q.x, q.y])]); let n = 0;
        for (const f of frames) {
          Input.down = {}; Input.pressed = {};
          [[Math.floor(f / 6), 'ArrowLeft', 'ArrowRight', 'ArrowUp'], [f % 6, 'KeyA', 'KeyD', 'KeyW']].forEach(([k, l, r, j]) => { if (k % 3 === 0) Input.down[l] = true; if (k % 3 === 2) Input.down[r] = true; if (k > 2) { Input.down[j] = true; if (!held[j]) Input.pressed[j] = true; } held[j] = k > 2; });
          for (let s = 0; s < 2 && !a.done; s++) { a.update(1 / 120); Input.flush(); n++; } if (a.done) break;
        }
        const was = tale(a), next = at === 4 ? Game.nextLevel(4) : 5; Game.levelComplete(a); Replay.play(() => {}); const b = Replay.now.lv; for (let i = 0; i < n && !b.done; i++) { b.update(1 / 120); b.at++; } const out = { done: a.done, same: tale(b) === was, next };
        Replay.stop(); return { ...out, egg: Save.data.s5.eggs[at], rank: Save.data.s5.ranks[at], s4: Object.keys(Save.data.s4?.ranks || {}).length };
      }, [require('./qa-season5-lib.cjs').routes()[no], no - 1]);
      assert.deepEqual(r, { done: true, same: true, next: 5, egg: true, rank: r.rank, s4: 0 }); assert(r.rank); }
    });
    await p.context().close(); p = await open();
    await check('Season 5 moves work on a gamepad, on touch buttons and in solo; tips name the player\'s own key', async () => {
      await p.evaluate(() => { window.__pad = null; Object.defineProperty(navigator, 'getGamepads', { value: () => window.__pad ? [window.__pad] : [] }); Game.setSeason(5); Game.startLevel(0); });
      assert.match(await p.textContent('#coach p'), /dash.*↑/s);
      const air = key => p.evaluate(() => 0).then(() => p.evaluate(async k => { // jump, then the power, through whatever input `key` stands for
        const wait = sec => new Promise(f => { const end = Game.level.time + sec, g = () => Game.level.time < end ? requestAnimationFrame(g) : f(); g(); }), btn = document.querySelector('#touch [data-k="KeyW"]');
        const set = on => { if (k === 'pad') { window.__pad.buttons[0] = { pressed: on, value: +on }; } else btn.dispatchEvent(new PointerEvent(on ? 'pointerdown' : 'pointerup', { pointerId: 7, bubbles: true, clientX: btn.getBoundingClientRect().x + 5, clientY: btn.getBoundingClientRect().y + 5 })); };
        set(true); await wait(.2); set(false); await wait(.04); set(true); await wait(.06); const l = Game.level, out = [l.fire.dashT > 0 || !l.fire.dashOk, l.water.gliding]; set(false); return out;
      }, key));
      await p.evaluate(() => { window.__pad = { index: 0, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; });
      await until(p, () => Pads.slots.length === 1); assert.deepEqual(await air('pad'), [true, false], 'dash on the gamepad');
      await p.evaluate(() => { window.__pad = null; }); await until(p, () => !Pads.slots.length); await p.evaluate(() => { if (Game.paused) Game.togglePause(); Game.startLevel(0); }); await p.evaluate(() => { $('touch').style.display = 'block'; document.querySelector('#touch [data-k="KeyW"]').setPointerCapture = () => {}; });
      assert.equal((await air('touch'))[1], true, 'glide on the touch buttons');
      // solo: bring both heroes to one spot with the swap key, then hop
      const solo = await p.evaluate(async () => {
        Game.solo = true; Game.startLevel(0); const l = Game.level, wait = n => new Promise(f => { const g = () => n-- ? requestAnimationFrame(g) : f(); g(); }); l.water.x = l.fire.x; await wait(4);
        const key = (c, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true })); key('ShiftLeft', true); key('ShiftLeft', false); await wait(2); const who = Game.active; key('ArrowUp', true); await wait(4); key('ArrowUp', false); const hop = l[who].hops;
        l.kill(l[who], 'goo'); await wait(2); const now = Game.active; key('ShiftLeft', true); key('ShiftLeft', false); await wait(1); const out = { who, hop, now, kept: Game.active === now, deaths: l.deaths, playing: Game.level === l }; Game.solo = false; return out;
      });
      assert.deepEqual(solo, { who: 'water', hop: 1, now: 'fire', kept: true, deaths: 1, playing: true });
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
    await check('Daily player buttons pick Solo or Co-op and leave the season alone', async () => {
      const q = await open(), state = () => q.evaluate(() => [Save.data.daily.solo, Game.season, $('btnDailySolo').classList.contains('active'), $('btnDailyCoop').classList.contains('active')]);
      await q.click('#ovTitle .season-tab.s3'); await q.click('#btnDaily'); await q.click('#btnDailySolo'); assert.deepEqual(await state(), [true, 3, true, false]);
      await q.locator('#ovDaily .dt-grid button').first().click(); await q.waitForFunction(() => Game.state === 'play'); assert.equal(await q.evaluate(() => Game.solo), true);
      await q.evaluate(() => CustomRun.leave()); await q.click('#btnDailyCoop'); assert.deepEqual(await state(), [false, 3, false, true]); await q.context().close();
    });
    await check('Ctrl and Alt cannot be bound, and an old binding to them falls back', async () => {
      const q = await open({ unlocked: 1, settings: { keys: { KeyW: 'ControlRight' } } });
      assert.equal(await q.evaluate(() => Keys.keyOf('KeyW')), 'KeyW');
      await q.click('#btnSettings'); await q.click('#tab-keys'); await q.click('[data-code="ArrowUp"]');
      for (const key of ['ControlLeft', 'AltLeft']) { await q.keyboard.press(key); assert.match(await q.textContent('#keyNote'), /reserved/); }
      await q.keyboard.press('KeyT'); assert.equal(await q.evaluate(() => Keys.keyOf('ArrowUp')), 'KeyT'); await q.context().close();
    });
    await check('an old save with clashing keys still gives every action a key of its own', async () => {
      const q = await open({ unlocked: 1, settings: { keys: { KeyW: 'ControlLeft', KeyR: 'KeyW' } } });
      await q.evaluate(() => { Game.startLevel(0); window.__lv = Game.level; });
      await q.keyboard.down('KeyW'); assert.deepEqual(await q.evaluate(() => [!!Input.down.KeyW, Game.level === window.__lv]), [true, true], 'W must jump, not restart'); await q.keyboard.up('KeyW');
      await q.keyboard.press('KeyR'); assert(await q.evaluate(() => Game.level !== window.__lv), 'R must restart');
      const settle = keys => q.evaluate(keys => {
        Settings.set('keys', keys); Keys.rebuild(); const codes = Keys.groups.flatMap(([, rows]) => rows.map(([code]) => code)), used = codes.map(c => Keys.keyOf(c)); Panel.draw('keys');
        const works = codes.every((c, i) => Keys.translate(used[i]) === c && !Keys.reserved.test(used[i]) && $('ovSettings').querySelector(`[data-code="${c}"]`).textContent === keyFor(c));
        const spareKeys = [...codes, ...Object.values(keys), 'ShiftRight'].filter(k => !used.includes(k) && codes.includes(Keys.translate(k)));
        return { works, distinct: new Set(used).size === codes.length, spareKeys, map: Object.fromEntries(codes.map((c, i) => [c, used[i]]).filter(([c, k]) => c !== k)) };
      }, keys);
      const cases = [
        [{ KeyW: 'ControlLeft', KeyR: 'KeyW' }, {}, ['ShiftRight']],
        [{ KeyW: 'ControlLeft', KeyR: 'KeyW', KeyP: 'KeyR' }, { KeyR: 'KeyT', KeyP: 'KeyR' }, ['ShiftRight']], // R's default is in use
        [{ KeyW: 'AltLeft', KeyA: 'ControlLeft', KeyR: 'KeyW', KeyP: 'KeyA', KeyH: 'KeyR', KeyM: 'KeyP', KeyU: 'KeyT' }, { KeyR: 'KeyY', KeyP: 'KeyG', KeyH: 'KeyR', KeyM: 'KeyP', KeyU: 'KeyT' }, ['ShiftRight']],
        [{ KeyI: 'KeyT', KeyR: 'KeyT' }, { KeyR: 'KeyT' }, ['ShiftRight']], // two actions on one key
        [{ ShiftLeft: 'ControlLeft', KeyR: 'ShiftLeft', KeyH: 'ShiftRight' }, { KeyH: 'ShiftRight' }, []],
        [{ ShiftLeft: 'KeyT', KeyR: 'ShiftLeft' }, { ShiftLeft: 'KeyT', KeyR: 'ShiftLeft' }, []], // Right Shift follows the swap key
        [{ KeyW: 'KeyR', KeyR: 'KeyW', ArrowUp: 'Space' }, { KeyW: 'KeyR', KeyR: 'KeyW', ArrowUp: 'Space' }, ['ShiftRight']]
      ];
      for (const [keys, map, spareKeys] of cases) assert.deepEqual(await settle(keys), { works: true, distinct: true, spareKeys, map }, JSON.stringify(keys));
      await settle(cases[1][0]); // changing a key afterwards swaps from what the panel shows
      assert.deepEqual(await q.evaluate(() => [Keys.bind('KeyW', 'KeyT'), Settings.get('keys'), Keys.translate('KeyW'), Keys.reset(), Keys.keyOf('KeyP')]), ['KeyR', { KeyW: 'KeyT', KeyR: 'KeyW', KeyP: 'KeyR' }, 'KeyR', undefined, 'KeyP']); await q.context().close();
    });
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
