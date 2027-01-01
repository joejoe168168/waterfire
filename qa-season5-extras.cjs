// Season 5: wardrobe, boss music, Pip's tips and demonstration, teamwork and silly things, and the proof that none of it touches the rules.
//   node qa-season5-extras.cjs --node      node part only (in npm test)
//   node qa-season5-extras.cjs             both; the browser part needs playwright, express and peer
//   --proof --panels --help --online       one part of the browser checks
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), http = require('node:http');
const Q = require('./qa-season5-lib.cjs'), ROUTES = Q.routes(), { T } = Q;
const arg = a => process.argv.includes(a), PARTS = ['--proof', '--panels', '--help', '--online'], part = a => !PARTS.some(arg) || arg(a);
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const pass = name => console.log('PASS ' + name);
function* inputs(code) {
  for (const [, c, n] of code.matchAll(/([a-\x84])(\d*)/g)) {
    const v = c.charCodeAt(0) - 97, act = k => ({ dir: k % 3 - 1, jump: k >= 3 }), a = { fire: act(Math.floor(v / 6)), water: act(v % 6) };
    for (let i = +(n || 1); i--;) yield a;
  }
}

/* ------------------------- node ------------------------- */
function nodePart() {
  const alike = (a, b, why) => assert.equal(JSON.stringify(a), JSON.stringify(b), why); // values from another context have other prototypes
  // chance only colours the rooms in; the same seed on both sides lets every number be compared
  const chance = '{ let s = 1; globalThis.__engine.seed = n => { s = n; }; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; }\n', extra = chance + read('season5-extras.js') + '\nObject.assign(globalThis.__engine, { Extras, PipLook });', E = Q.boot({ extra }), plain = Q.boot({ extra: chance }), { Extras, PipLook } = E;
  const open = no => { const lv = Q.open(no - 1, E.SEASON5_LEVELS[no - 1], E); return lv; };
  const room = (ents, rows = {}) => { const map = Array.from({ length: 20 }, (_, y) => y >= 18 ? '#'.repeat(32) : rows[y] || '.'.repeat(32)); map[17] = (rows[17] || '.'.repeat(32)).replace(/^../, 'fw').replace(/..$/, 'FW'); return { no: 99, powers: true, name: 'Test', par: 60, hint: '', map, ents }; };
  const made = (ents, rows) => { Extras.places = []; return Q.open(0, room(ents, rows), E); }, steps = (lv, n, a) => { for (; n-- > 0;) { Q.tick(lv, a || {}, E); Extras.look(lv, 1 / 60); } };
  const place = (p, x, feet) => Object.assign(p, { x: x * T - p.w / 2, y: feet * T - p.h, vx: 0, vy: 0 });
  const told = []; let now = null; Extras.tell = (what, o) => told.push([what, o]); Extras.clock = l => now ?? l.time; const names = () => told.map(t => t[0]), clear = () => { told.length = 0; };

  // the wardrobe's table
  const { ITEMS } = PipLook, skins = ITEMS.filter(i => i.kind === 'skin'), hats = ITEMS.filter(i => i.kind === 'hat'), art = vm.runInNewContext(read('season5-pip-art.js') + ';PipArt');
  alike([skins.length, hats.length], [7, 8]); alike([...skins.map(i => i.name), 'mint'].sort(), [...art.SKINS].sort()); alike(hats.map(i => i.name).sort(), [...art.HATS].sort());
  assert.equal(ITEMS[0].eggs, 2); assert(ITEMS.at(-1).eggs >= 48 && ITEMS.at(-1).eggs <= 52); ITEMS.forEach((i, n) => n && assert(i.eggs - ITEMS[n - 1].eggs >= 2 && i.eggs - ITEMS[n - 1].eggs <= 5, 'evenly spread'));
  let store = { eggs: { 0: true, 1: true, 2: 'yes', 3: 1 }, pip: { skin: 'night', hat: 'flowers' } }; PipLook.store = () => store;
  assert.equal(PipLook.eggs(), 2); alike({ ...PipLook.mine() }, { skin: 'mint', hat: 'flowers' }, 'what is not open yet is not worn');
  for (const bad of [null, {}, { eggs: [], pip: [] }, { eggs: 'x', pip: 'x' }, { eggs: null, pip: { skin: {}, hat: 4 } }]) { store = bad; alike({ ...PipLook.mine() }, { skin: 'mint', hat: null }); }
  alike(Array.from(PipLook.between(3, 9), i => i.eggs), [4, 6, 9]); assert.equal(PipLook.next(50), null); assert.equal(PipLook.next(0).eggs, 2);
  PipLook.fromHost({ skin: '<b>', hat: 'crown' }); alike({ ...PipLook.now() }, { skin: 'mint', hat: 'crown' }, 'the host decides, but only names we know'); PipLook.fromHost('x'); PipLook.theirs = null; pass('wardrobe: 7 colours and 8 hats from 2 to 50 eggs, damaged saves and strange messages');

  // tips
  { const lv = open(1); clear(); Extras.enter('5:0', false); const fall = (x, y) => Extras.fell(lv, lv.fire, x * T, y * T);
    fall(10, 17); fall(12, 17); alike(names(), []); fall(25, 4); fall(11, 16); alike(names(), ['tip']); Extras.enter('5:0', true); fall(11, 17); fall(11, 17); alike(names(), ['tip', 'offer'], 'a restart keeps count');
    fall(11, 17); fall(11, 17); assert.equal(told.length, 2); fall(11, 17); alike(names(), ['tip', 'offer', 'offer']); Extras.enter('5:1', false); clear(); fall(11, 17); fall(11, 17); alike(names(), []);
    const l = made([]); clear(); Extras.enter('x', false); for (let i = 0; i < 3; i++) { place(l.fire, 12, 18); l.kill(l.fire, 'water'); steps(l, 2); l.rescue(l.fire, { x: 12 * T, y: 15 * T }); } alike(names().filter(n => n === 'tip'), ['tip'], 'real falls count once each'); pass('tips after 3 falls in one place, an offer after 5'); }

  // teamwork
  { let l = made([], { 13: '.'.repeat(10) + '###' + '.'.repeat(19) }); steps(l, 3); clear(); place(l.fire, 9.4, 18); place(l.water, 9.5, 18); steps(l, 20); steps(l, 1, { fire: { dir: 0, jump: 1 } }); steps(l, 26, { fire: { dir: 0, jump: 1 } }); for (let i = 0; i < 60 && (i < 5 || !l.fire.onGround); i++) steps(l, 1, { fire: { dir: 1 } });
    assert(l.fire.hops === 1 && l.fire.y < 13 * T, 'the hop reached the ledge'); alike(told.map(t => [t[0], t[1].deed?.what, t[1].deed?.hero]), [['good', 'hop', 'fire']]);
    clear(); const best = Extras.note(l).best; now = l.time + 10; Extras.good(l, 'throw', l.water, 1); alike(names(), [], 'quiet for 20 s'); assert.equal(Extras.note(l).best, best, 'the best one stays'); now = l.time + 25; Extras.good(l, 'catch', l.water, 9); alike(names(), ['good']); assert.equal(Extras.note(l).best.what, 'catch'); now = null;
    l = made([]); steps(l, 3); clear(); place(l.fire, 12, 18); place(l.water, 18, 18); steps(l, 5); l.kill(l.fire, 'goo'); steps(l, 150, { water: { dir: -1 } }); assert(l.saves === 1); alike(told.map(t => t[1].deed?.what), ['rescue'], 'running to the bubble counts');
    l = made([]); steps(l, 3); clear(); place(l.fire, 12, 18); place(l.water, 13, 18); steps(l, 5); l.kill(l.fire, 'goo'); steps(l, 200); assert(l.saves === 1); alike(names(), [], 'waiting for the bubble does not');
    l = made([{ t: 'bridge', x: 10, y: 14, w: 4, id: 'A' }, { t: 'button', x: 20, y: 17, id: 'A' }]); place(l.water, 20.5, 18); steps(l, 30); assert(l.buttons[0].pressed); clear(); place(l.fire, 12, 8); steps(l, 90); assert(l.fire.standing); alike(told.map(t => t[1].deed?.what), ['catch']);
    l = made([{ t: 'seesaw', x: 14, y: 17, w: 7 }]); place(l.water, 28, 18); place(l.fire, 11.6, l.seesaws[0].deck.top({ x: 11.6 * T, w: 0 }) / T); steps(l, 20); clear(); place(l.water, 17.4, 12); steps(l, 90); assert(l.seesaws[0].throws >= 1, 'thrown'); assert.equal(told.find(t => t[0] === 'good')?.[1].deed.what, 'throw'); pass('teamwork: steam hop, rescue, catch and seesaw throw; quiet for 20 s; the best is kept'); }

  // petting and mushrooms
  { let l = made([{ t: 'pip', x: 12, y: 17 }]); const pip = l.pips[0]; place(l.water, 28, 18); place(l.fire, 11.3, 18); place(pip, 12.5, 18); l.fire.face = 1; clear(); steps(l, 90); alike(names(), []); steps(l, 60); alike(names(), ['pet']); assert.equal(Extras.petted, pip); assert.equal(PipLook.on(pip).pose, 'happy'); steps(l, 200); assert.equal(Extras.petted, null);
    l.fire.face = -1; steps(l, 1); clear(); l.fire.face = -1; steps(l, 300); alike(names(), [], 'looking away is no petting');
    l = made([{ t: 'jelly', x: 8, y: 17 }, { t: 'jelly', x: 14, y: 17 }, { t: 'jelly', x: 20, y: 17 }].map(e => ({ ...e }))); if (l.jellies.length === 3) { clear(); const on = i => { const j = l.jellies[i]; l.cue('jelly', j.x + j.w / 2, j.y, l.fire); l.time += 1; }; for (const i of [0, 1, 2, 2, 1, 0, 1, 2, 0]) on(i); alike(told.map(t => t[1].step), [0, 1, 2, 2, 3, 4, 5, 6, 7]); assert(told.at(-1)[1].last); l.time += 9; on(1); assert.equal(told.at(-1)[1].step, 0); } else assert.fail('three mushrooms'); pass('petting after 2 s, mushrooms climb a scale'); }

  // The proof: every recorded clear runs the same, step for step, with the extras watching and without them.
  { const lists = ['players', 'boxes', 'pips', 'plats', 'gems', 'levers', 'buttons', 'cracks', 'jellies', 'swings', 'rolls', 'moles', 'snacks', 'goldenEggs', 'bridges', 'barriers', 'thorns', 'braziers', 'doors', ...plain.S5Kit.lists];
    const state = lv => JSON.stringify([lv.time, lv.done, lv.deaths, lv.falls, lv.saves, lv.states, lv.grid.map(r => r.join('')), lists.map(k => (lv[k] || []).map(o => Object.entries(o).filter(([, v]) => typeof v !== 'object' && typeof v !== 'function')))]);
    const deeds = {}; let total = 0; now = null;
    for (const no of Object.keys(ROUTES)) {
      plain.seed(no); E.seed(no); const a = Q.open(no - 1, plain.SEASON5_LEVELS[no - 1], plain), b = open(no); clear(); let n = 0;
      for (const i of inputs(ROUTES[no])) { Q.tick(a, i, plain); Q.tick(b, i, E); Extras.look(b, 1 / 60); if (n++ % 4 === 0 || a.done) assert.equal(state(b), state(a), `room ${no}, step ${n}`); if (a.done) break; }
      assert(a.done && b.done, 'room ' + no); total += n; for (const t of told) { const k = t[1].deed?.what || t[0]; deeds[k] = (deeds[k] || 0) + 1; }
    }
    assert(deeds.hop && deeds.note, 'the extras were awake meanwhile: ' + JSON.stringify(deeds)); pass(`${Object.keys(ROUTES).length} recorded clears are identical with and without the extras (${total} steps; noticed ${JSON.stringify(deeds)})`); }

  // music: four bosses, each with its own tune, in the same rules as the others
  { const ctx = vm.createContext({ clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Bus: { on() { } }, setInterval() { }, Game: { state: 'play', season: 5, seasonLevels: () => Array(60) }, Arcade: {} }); vm.runInContext(read('music.js') + ';globalThis.o = { THEMES, MODES, BANDS, Compose, Music };', ctx);
    const { THEMES, MODES, BANDS, Compose, Music } = ctx.o, tunes = new Set(Object.keys(THEMES).map(k => JSON.stringify(Compose.tune(k)))); assert.equal(tunes.size, Object.keys(THEMES).length);
    for (const k of ['5:15', '5:30', '5:45', '5:60']) { const th = THEMES[k], size = th.steps || 8, key = MODES[th.mode].map(s => (th.root + s) % 12); assert.equal(typeof BANDS[th.style], 'function'); const bars = Compose.tune(k); assert.equal(bars.length, 16);
      for (const [i, b] of bars.entries()) { const pcs = b.pad.map(m => m % 12); for (const n of b.lead) { assert(key.includes(n.midi % 12), `${k}: ${n.midi} is off key`); assert(n.step < size && n.len > 0 && n.midi >= th.range[0] - 3 && n.midi <= th.range[1] + 3); if (n.step % (size / 2) === 0) assert(pcs.includes(n.midi % 12), `${k} bar ${i}: the beat lands in the chord`); } } }
    const at = i => { ctx.Game.level = { index: i, gems: [], hearts: [] }; return Music.key(); }; alike([0, 13, 14, 15, 29, 30, 44, 45, 59].map(at), ['5:0', '5:0', '5:15', '5:1', '5:30', '5:2', '5:45', '5:3', '5:60']);
    Music.deck = { key: '5:60', bar: 0 }; const lit = (on, bar = 0) => { ctx.Game.level.hearts = [0, 1, 2, 3].map(i => ({ on: i < on })); Music.deck.bar = bar; return Music.intensity(); }; alike([0, 1, 2, 3, 4].map(n => lit(n)), [0, 1, 2, 3, 4]); ctx.Game.level.hearts = []; alike([0, 9, 99].map(b => { Music.deck.bar = b; return Music.intensity(); }), [0, 1, 4], 'without hearts it grows with time'); pass('boss music: rooms 15, 30, 45 and 60, and the lullaby grows with every heart'); }

  const demos = vm.runInNewContext(read('season5-demos.js') + ';window.S5Demos', { window: {} }); alike({ ...demos }, { ...ROUTES }, 'season5-demos.js is stale. Run: npm run sync'); assert(!read('sw.js').includes('season5-demos') && !/src="season5-demos/.test(read('ember-tide.html')), 'loaded only on request'); pass('the page’s copy of the recorded clears is current');
}

/* ------------------------- browser ------------------------- */
async function browserPart() {
  const { chromium } = require('playwright'), express = require('express'), { ExpressPeerServer } = require('peer');
  const app = express(), server = http.createServer(app); app.use('/signal', ExpressPeerServer(server, { path: '/' })); app.use(express.static(__dirname)); await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port, origin = `http://127.0.0.1:${port}/`, errors = [];
  const browser = await chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : { channel: 'msedge' }), args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  const open = async (o = {}, prepare) => {
    const context = await browser.newContext({ viewport: { width: 1152, height: 720 }, reducedMotion: 'reduce', serviceWorkers: 'block', ...o }), page = await context.newPage(); page.setDefaultTimeout(12000);
    await context.route('**/*', r => r.request().url().startsWith(origin) ? r.continue() : r.abort()); page.on('pageerror', e => errors.push(e.message)); await prepare?.(page, context);
    await page.goto(origin + 'index.html'); await page.waitForFunction(() => Game.last > 0 && Art.pending === 0 && document.getElementById('btnOnline')); return page;
  };
  const eggs = (p, n, more = {}) => p.evaluate(([n, more]) => { const d = Save.seasonData(5); Object.assign(d, { unlocked: 15, eggs: Object.fromEntries([...Array(n).keys()].map(i => [i, true])) }, more); Save.save(); }, [n, more]);
  const fits = (p, list, label) => p.evaluate(list => list.flatMap(s => [...document.querySelectorAll(s)].filter(e => { const b = e.getBoundingClientRect(); return !b.width || b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1 || !e.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)); }).map(() => s)), list).then(bad => assert.deepEqual(bad, [], label + ': off screen or covered'));
  const PHONES = [['desktop', {}], ['landscape phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }], ['portrait phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]];

  // The whole page, with and without season5-extras.js, plays every recorded clear. Positions, story state and the packet for the other phone must agree.
  async function proof() {
    const run = async without => {
      const page = await open({}, async (p, c) => { if (without) { await c.route('**/season5-extras.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.PipLook = { on: () => ({}) };' })); } });
      const out = await page.evaluate(async routes => {
        Game.loop = () => { }; await new Promise(r => setTimeout(r, 50)); Game.setSeason(5); Game.solo = false; const res = {};
        for (const [no, code] of Object.entries(routes)) {
          Game.startLevel(no - 1); const lv = Game.level, held = {}; let hash = 2166136261, n = 0; const mix = s => { for (let i = 0; i < s.length; i++) hash = Math.imul(hash ^ s.charCodeAt(i), 16777619); };
          outer: for (const [, c, len] of code.matchAll(/([a-\x84])(\d*)/g)) for (let i = +(len || 1); i--;) {
            const v = c.charCodeAt(0) - 97, down = {}, pressed = {};
            for (const [k, a, keys] of [['fire', Math.floor(v / 6), ['ArrowLeft', 'ArrowRight', 'ArrowUp']], ['water', v % 6, ['KeyA', 'KeyD', 'KeyW']]]) { if (a % 3 === 0) down[keys[0]] = true; if (a % 3 === 2) down[keys[1]] = true; if (a >= 3) { down[keys[2]] = true; if (!held[k]) pressed[keys[2]] = true; } held[k] = a >= 3; }
            Input.down = down; Input.pressed = pressed; lv.update(1 / 120); Input.flush(); lv.update(1 / 120); Input.flush(); UI.hud(lv); if (n++ % 40 === 0) Render.frame(lv, 1 / 60);
            mix(JSON.stringify([lv.time, lv.states, lv.deaths, lv.falls, [...lv.players, ...lv.pips, ...lv.boxes].map(p => [p.x, p.y, p.vx, p.vy, p.face])])); if (n % 6 === 0) mix(JSON.stringify(lv.packTale())); if (lv.done) break outer;
          }
          mix(JSON.stringify(NetCoop.buildWorldSnapshot(lv), (k, v) => k === 'round' || k === 'seq' || k === 'ts' ? 0 : v)); res[no] = [lv.done, lv.deaths, n, hash >>> 0]; Input.down = {};
        }
        return { res, extras: typeof Extras !== 'undefined' };
      }, ROUTES); await page.context().close(); return out;
    };
    const [a, b] = await Promise.all([run(false), run(true)]); assert.deepEqual([a.extras, b.extras], [true, false]); assert.deepEqual(a.res, b.res); for (const [no, r] of Object.entries(a.res)) assert.deepEqual(r.slice(0, 2), [true, 0], 'room ' + no);
    pass(`the whole page plays ${Object.keys(a.res).length} recorded clears identically with and without the extras`);
  }

  async function panels() {
    await Promise.all(PHONES.map(async ([name, size]) => { try {
      const p = await open(size), touch = !!size.hasTouch, press = s => touch ? p.tap(s) : p.click(s); await eggs(p, 13, { ranks: { 0: 'A' } });
      await p.evaluate(() => { Game.setSeason(4); Game.toMap(); }); assert.equal(await p.locator('#btnWardrobe').count(), 0, 'only on the Season 5 map');
      await p.evaluate(() => { Game.setSeason(5); Game.toMap(); }); await fits(p, ['#btnWardrobe'], name); assert.match(await p.getAttribute('#btnWardrobe', 'aria-label'), /13 golden eggs, something new/);
      await press('#btnWardrobe'); await p.waitForSelector('#ovWardrobe.show'); await fits(p, ['#ovWardrobe [data-back]', '.ward-mirror canvas', '.ward-next', '[data-name=mint]'], name + ' wardrobe'); assert.match(await p.textContent('.ward-next'), /Sunny yellow: 2 golden eggs to go/);
      const sizes = await p.evaluate(() => [...document.querySelectorAll('.ward-item')].map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); })); assert.equal(sizes.length, 17); assert.equal(await p.locator('.ward-item.new').count(), 5, 'five new things are marked'); assert(Math.min(...sizes) >= 44, 'easy to hit');
      assert.equal(await p.locator('.ward-item[aria-disabled=true]').count(), 10); assert.match(await p.getAttribute('[data-name=crown]', 'aria-label'), /Golden crown, opens at 50 golden eggs/);
      await press('[data-name=rose]'); await p.locator('[data-name=party]').scrollIntoViewIfNeeded(); await press('[data-name=party]'); assert.deepEqual(await p.evaluate(() => ({ ...PipLook.mine() })), { skin: 'rose', hat: 'party' });
      await p.locator('[data-name=crown]').scrollIntoViewIfNeeded(); await p.locator('[data-name=crown]').click({ force: true }); assert.match(await p.textContent('.ward-says'), /37 more to go/); assert.equal(await p.evaluate(() => PipLook.mine().hat), 'party', 'locked things stay in the cupboard');
      assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.ward-item[aria-pressed=true]')].map(b => b.dataset.name)), ['rose', 'party']); assert.match(await p.getAttribute('.ward-mirror canvas', 'aria-label'), /rose pink with a party hat/);
      if (!touch) { // keys: arrows inside a group, over to the next, Home and End, Enter, Escape
        await p.focus('[data-name=rose]'); const at = () => p.evaluate(() => document.activeElement.dataset.name); await p.keyboard.press('ArrowLeft'); assert.equal(await at(), 'sky'); await p.keyboard.press('Home'); assert.equal(await at(), 'mint'); await p.keyboard.press('End'); assert.equal(await at(), 'night'); await p.keyboard.press('ArrowRight'); assert.equal(await at(), 'none');
        await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); assert.equal(await p.evaluate(() => PipLook.mine().hat), 'flowers'); assert.equal(await p.evaluate(() => document.activeElement.dataset.name), 'flowers', 'focus stays'); await p.keyboard.press('Escape');
      } else await press('#ovWardrobe [data-back]');
      await p.waitForSelector('#ovMap.show'); assert.doesNotMatch(await p.getAttribute('#btnWardrobe', 'aria-label'), /new/); const look = await p.evaluate(() => ({ ...PipLook.mine() })); await p.reload(); await p.waitForFunction(() => Game.last > 0); assert.deepEqual(await p.evaluate(() => ({ ...PipLook.mine() })), look, 'saved');
      // worn by both Pips
      const worn = await p.evaluate(() => { const seen = [], draw = PipArt.draw; PipArt.draw = (g, o) => { seen.push([o.skin, o.hat]); draw(g, o); }; Game.setSeason(5); Game.startLevel(7); const lv = Game.level; Render.frame(lv, 0); const small = seen.pop(); seen.length = 0; Object.assign(lv.pips[0], { grown: true, flight: 0, rest: 0, breath: 0 }); Render.frame(lv, 0); const big = seen.pop(); PipArt.draw = draw; return [small, big]; }); assert.deepEqual(worn, [[look.skin, look.hat], [look.skin, look.hat]]);
      // the finish screen: room 2 with its egg, 1 more than before
      await eggs(p, 0, { eggs: { 5: true } }); await p.evaluate(() => { Game.startLevel(1); const l = Game.level; l.gems.forEach(g => g.got = true); l.goldenEggs[0].got = true; l.time = 30; Extras.good(l, 'rescue', l.water, 4); Trophies.award = () => { }; Game.levelComplete(l); });
      await p.waitForSelector('#ovWin.show'); await p.evaluate(() => document.getElementById('trophyPop')?.classList.remove('show')); await p.waitForTimeout(400); await fits(p, ['#btnWinNext', '#btnWinMap', '#winPip button', '#winPip p', '.win-team'], name + ' finish'); assert.equal(await p.textContent('#winPip p'), 'New for Pip: Flower crown!'); assert.match(await p.textContent('.win-team'), /Best teamwork: Jay saved Jac just in time, at 0:30/);
      await press('#winPip button'); assert.equal(await p.evaluate(() => PipLook.mine().hat), 'flowers'); await p.evaluate(() => { Game.startLevel(1); const l = Game.level; l.goldenEggs[0].got = true; Game.levelComplete(l); }); assert(await p.evaluate(() => document.getElementById('winPip').hidden && document.querySelector('.win-team').hidden), 'nothing new the second time'); await p.context().close();
    } catch (e) { console.error('On the ' + name + ':'); throw e; } })); pass('wardrobe by mouse, touch, keys and labels; saved, worn by small and grown Pip, celebrated at the finish, in 3 sizes');
  }

  async function help() {
    await Promise.all(PHONES.map(async ([name, size]) => { try {
      const p = await open(size), fall = (n, k = 'fire') => p.evaluate(([n, k]) => { const l = Game.level; for (; n--;) { const h = l[k]; h.x = 12 * T; h.y = 17 * T - h.h; h.grace = 0; l.kill(h, k === 'fire' ? 'water' : 'lava'); l.rescue(h, { x: 4 * T, y: 15 * T }); } }, [n, k]);
      await eggs(p, 3); await p.evaluate(() => { Game.setSeason(5); Game.startLevel(0); }); await p.waitForTimeout(300); await fall(2); assert.equal(await p.locator('#pipSays').count(), 0); await fall(1); await p.waitForSelector('#pipSays:not([hidden])'); const tip = await p.textContent('#pipSays p'); assert(tip.length > 20 && await p.evaluate(t => t !== Coach.el.textContent, tip), 'a tip that is not on screen already');
      await fits(p, ['#pipSays', '.pip-shut'], name + ' tip'); assert(await p.isHidden('.pip-show')); assert(await p.isHidden('#coach')); size.hasTouch ? await p.tap('.pip-shut') : await p.click('.pip-shut'); assert(await p.isHidden('#pipSays'));
      await fall(2); await p.waitForSelector('.pip-show:not([hidden])'); await fits(p, ['.pip-show', '.pip-shut'], name + ' offer');
      // the demonstration leaves the room, the clock, the medals and the recording alone
      const freeze = () => p.evaluate(() => { const l = Game.level; return JSON.stringify([l.time, l.deaths, l.assisted, l.players.map(h => [h.x, h.y, h.vx, h.vy]), l.gems.map(g => g.got), l.levers.map(x => x.state), Replay.log.steps.length, Ghosts.rec?.n, localStorage.getItem(Save.key)]); });
      size.hasTouch ? await p.tap('.pip-show') : await p.keyboard.press('Enter'); await p.waitForFunction(() => Extras.Demo.now); const before = await freeze(); await p.waitForFunction(() => Extras.Demo.now?.ready); await fits(p, ['#demoBar button'], name + ' demonstration'); assert.equal(await p.evaluate(() => window.S5Demos && Object.keys(S5Demos).length), Object.keys(ROUTES).length);
      await p.waitForFunction(() => { const m = Extras.Demo.now; if (m?.ready && m.lv.at > m.from) window.crossed = Math.max(window.crossed || 0, m.lv.fire.x / T); return window.crossed > 13; }); assert.equal(await freeze(), before, 'nothing in the room has moved');
      if (size.hasTouch) await p.waitForFunction(() => !Extras.Demo.now); else await p.keyboard.press('Escape'); await p.waitForFunction(() => !Extras.Demo.now && Game.state === 'play' && !Game.paused); const t = await p.evaluate(() => Game.level.time); await p.waitForFunction(t => Game.level.time > t, t); assert(!await p.evaluate(() => Game.level.assisted || Audio.maxVoices < 1 || Game.solo), 'everything is back');
      assert.equal(await p.evaluate(() => [UI.toast, Fx.shake, Bus.emit].some(f => String(f) === '() => { }')), false);
      // no recording, no file: words instead
      await p.evaluate(() => { const d = window.S5Demos; window.S5Demos = { 99: '' }; Extras.Helper.offer(Game.level, { x: 400, y: 600, kind: 'fire' }); window.keep = d; }); await p.evaluate(() => Extras.Helper.show()); await p.waitForFunction(() => !Game.paused && !document.getElementById('pipSays').hidden && document.querySelector('.pip-show').hidden); await p.evaluate(() => { window.S5Demos = window.keep; });
      // the way in from the pause menu
      await p.evaluate(() => { Extras.Helper.offer(Game.level, { x: 440, y: 620, kind: 'water' }); Game.togglePause(); }); await p.click('#btnPauseShow'); await p.waitForFunction(() => Extras.Demo.now?.ready); await p.evaluate(() => Game.toMap()); await p.waitForFunction(() => !Extras.Demo.now && Game.state === 'map' && !Game.paused);
      // switched off
      await p.evaluate(() => { Panel.draw('assist'); Screens.open('ovSettings'); }); await p.click('#opt-pipHelp'); await p.evaluate(() => { Screens.back(); Game.startLevel(0); }); await fall(8); assert(await p.isHidden('#pipSays'), 'switched off'); await p.context().close();
    } catch (e) { console.error('On the ' + name + ':'); throw e; } })); pass('tips after 3 falls, the demonstration after 5 leaves the room untouched, words when there is no recording, pause menu, off switch, in 3 sizes');
    // every recording can be shown, wherever the falls were
    const p = await open(), shown = await p.evaluate(async () => { Game.setSeason(5); const D = Extras.Demo, demos = await D.load(), out = []; for (const no of Object.keys(demos)) { Game.startLevel(no - 1); const lv = Game.level; Game.loop = () => { }; const me = D.now = { level: lv, at: { x: (6 + no * 7 % 20) * T, y: 15 * T, kind: no % 2 ? 'fire' : 'water' }, keys: D.read(demos[no]) }; D.bar(true); const ok = await D.search(me); out.push([+no, ok, me.to > me.from && me.to - me.from <= 900 && !me.lv.falls && me.lv.at >= me.from]); D.stop(); } return out; });
    for (const [no, ok, good] of shown) assert(ok && good, 'room ' + no + ' cannot be shown'); pass(`${shown.length} rooms can be shown`); await p.context().close();
    // pictures of the little things
    const q = await open({ reducedMotion: 'no-preference' }); await eggs(q, 3); await q.evaluate(() => { Game.setSeason(5); Game.startLevel(7); const l = Game.level, pip = l.pips[0], f = l.fire; f.x = pip.x - 34; f.y = pip.y + pip.h - f.h; f.face = 1; }); await q.waitForFunction(() => Extras.petted === Game.level.pips[0]); await q.evaluate(() => Extras.good(Game.level, 'catch', Game.level.fire, 3)); assert.match(await q.textContent('#teamSay'), /Jac|Caught/); await q.waitForTimeout(200); await q.context().close(); pass('petting and the teamwork message in a running room');
  }

  async function online() {
    const wire = async (p, c) => c.addInitScript(({ port }) => { let Peer; Object.defineProperty(window, 'Peer', { configurable: true, get: () => Peer, set: P => { Peer = new Proxy(P, { construct(C, a) { const o = { host: '127.0.0.1', port, path: '/signal', secure: false, config: { iceServers: [] } }; return typeof a[0] === 'string' ? new C(a[0], o) : new C(o); } }); } }); }, { port });
    const [host, guest] = await Promise.all([open({}, wire), open({ viewport: { width: 844, height: 390 }, hasTouch: true }, wire)]); await Promise.all([eggs(host, 20), eggs(guest, 20)]); await host.evaluate(() => { PipLook.wear('skin', 'sky'); PipLook.wear('hat', 'pot'); }); await guest.evaluate(() => PipLook.wear('skin', 'sun'));
    await host.click('#ovTitle .s5'); await host.click('#btnOnline'); await host.waitForFunction(() => NetCoop.peer?.open); const code = await host.evaluate(() => NetCoop.code); await guest.click('#btnOnline'); await guest.click('.net-role-tab[data-tab="join"]'); await guest.fill('#netRoomInput', code); await guest.press('#netRoomInput', 'Enter'); await guest.waitForFunction(() => NetCoop.hostLink?.ready && NetCoop.myHero === 'water');
    const look = p => p.evaluate(() => ({ ...PipLook.now() })); assert.deepEqual(await look(guest), { skin: 'sky', hat: 'pot' }, 'the guest sees what the host chose'); await host.evaluate(() => PipLook.wear('hat', 'beanie')); await guest.waitForFunction(() => PipLook.now().hat === 'beanie');
    await host.evaluate(() => Game.startLevel(0)); await guest.waitForFunction(() => Game.state === 'play' && Game.level.time > .2); for (let i = 1; i <= 5; i++) { await host.evaluate(() => { const l = Game.level; l.water.grace = 0; l.water.x = 17 * T; l.water.y = 8 * T; l.kill(l.water, 'lava'); }); await guest.waitForFunction(n => Game.level.falls >= n, i); if (i < 5) { await host.evaluate(() => { const l = Game.level; l.rescue(l.water, { x: 5 * T, y: 15 * T }); }); await guest.waitForFunction(() => !Game.level.water.dead); } }
    for (const p of [host, guest]) { await p.waitForSelector('#pipSays:not([hidden])'); assert(await p.isHidden('.pip-show'), 'a shared room is not stopped'); } assert.deepEqual(await Promise.all([host, guest].map(p => p.evaluate(() => Game.paused))), [false, false]);
    assert.equal(await guest.evaluate(() => PipLook.mine().skin), 'sun', 'the own choice is kept'); await host.evaluate(() => NetCoop.disconnectAll(true)); await guest.waitForFunction(() => !NetCoop.active || PipLook.theirs === null, null, { timeout: 15000 }); await guest.evaluate(() => NetCoop.disconnectAll?.(true)); await guest.waitForFunction(() => PipLook.now().skin === 'sun'); await Promise.all([host, guest].map(p => p.context().close())); pass('both phones see the host’s Pip; tips on both, nothing stops the shared room');
  }
  try { for (const [flag, run] of [['--proof', proof], ['--panels', panels], ['--help', help], ['--online', online]]) if (part(flag)) await run(); assert.deepEqual(errors, []); } finally { await browser.close(); server.close(); server.closeAllConnections?.(); }
}

(async () => { if (!PARTS.some(arg)) nodePart(); if (!arg('--node')) await browserPart(); console.log('Season 5 extras PASSED.'); process.exit(0); })().catch(e => { console.error(e); process.exit(1); });
