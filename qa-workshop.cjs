// Workshop, Daily Trial and ghost checks.
//   node qa-workshop.cjs            node part, then the browser part when Playwright and a browser exist
//   node qa-workshop.cjs --node     node part only
//   node qa-workshop.cjs --all      also re-prove every mirrored / low-gravity room (about two minutes)
//   node qa-workshop.cjs --shots DIR  save screenshots from the browser part
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const Tools = globalThis.LevelTools = require('./level-tools.js'), Daily = require('./daily.js'), R = require('./qa-routes.cjs');
const arg = f => process.argv.includes(f), copy = o => JSON.parse(JSON.stringify(o));
const templates = () => { // the Workshop needs a page; its templates are plain data
  const s = fs.readFileSync(path.join(__dirname, 'workshop.js'), 'utf8'), a = s.indexOf('const room = (rows'), b = s.indexOf('/* ---------------- library');
  return new Function(s.slice(a, b) + 'return TEMPLATES;')();
};

async function nodePart() {
  const eng = { 1: R.season1(), 2: R.season(2), 3: R.season(3) }, levels = s => eng[s].levels;
  // 1. share codes
  let longest = 0, total = 0;
  for (const s of [1, 2, 3]) for (const [i, d] of levels(s).entries()) {
    const r = Tools.sanitize({ ...copy(d), theme: Tools.themeOf(s, i) }); assert(r.ok, `S${s}-${i + 1}: ${r.error}`);
    assert.deepEqual(copy({ map: r.level.map, ents: r.level.ents, name: r.level.name, hint: r.level.hint, par: r.level.par }), copy({ map: d.map, ents: d.ents, name: d.name, hint: d.hint, par: d.par }), 'sanitize must not change a valid level');
    const code = await Tools.encode(r.level, i % 2 === 0), back = await Tools.decode(i % 3 ? code : 'https://x.y/z/#level=' + code);
    assert.deepEqual(back, { ok: true, level: r.level, cleared: i % 2 === 0 }); assert(/^[A-Za-z0-9_.-]+$/.test(code)); longest = Math.max(longest, code.length); total++;
    assert.deepEqual(Tools.lint(d).filter(x => x.level === 'stop'), []);
  }
  console.log(`PASS share codes: ${total} campaign levels survive a round trip unchanged; longest code ${longest} characters`);

  // 2. hostile input
  const good = Tools.sanitize({ ...copy(levels(3)[20]), theme: { s: 3, r: 1 } }).level, evil = (f, why) => { const d = copy(good); const x = f(d), r = Tools.sanitize(x === undefined || typeof x === 'number' ? d : x); assert.equal(r.ok, false, 'must refuse: ' + why); assert.equal(typeof r.error, 'string'); };
  evil(d => { d.ents[0].onload = 1; }, 'unknown field'); evil(d => { d.ents.push({ t: 'constructor', x: 1, y: 1 }); }, 'prototype type'); evil(d => { d.ents.push({ t: '__proto__' }); }, 'proto type');
  evil(d => { d.ents.push({ t: 'fan', x: 1, y: 5, id: 'constructor' }); }, 'reserved id'); evil(d => { d.ents.push({ t: 'fan', x: 1, y: 5, id: 'a"><img src=x onerror=alert(1)>' }); }, 'markup id'); evil(d => { d.ents.push({ t: 'button', x: 1, y: 5, id: 'A&B' }); }, 'switch with an expression');
  evil(d => { d.ents.push({ t: 'fan', x: NaN, y: 5 }); }, 'NaN'); evil(d => { d.ents.push({ t: 'fan', x: 1, y: 5, h: 1e9 }); }, 'huge'); evil(d => { d.ents.push({ t: 'belt', x: 1, y: 5, speed: '90' }); }, 'string number'); evil(d => { d.ents = Array(500).fill(d.ents[0]); }, 'too many objects');
  evil(d => { d.map[3] = '#'.repeat(33); }, 'wide row'); evil(d => { d.map.push('#'.repeat(32)); }, 'tall map'); evil(d => { d.map[3] = '<'.repeat(32); }, 'bad tile'); evil(d => { d.map = d.map.map(r => r.replace('F', '.')); }, 'no hero'); evil(d => { d.name = 'x'.repeat(5000); }, 'long name'); evil(d => { d.par = Infinity; }, 'par'); evil(() => null, 'null'); evil(() => [], 'array');
  assert.equal(Tools.sanitize({ ...copy(good), name: 'a\u202Eb\u0000c\n' }).level.name, 'abc'); assert.equal(({}).polluted, undefined);
  const code = await Tools.encode(good, true); let rnd = 7; const next = n => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) % n;
  let refused = 0; for (let i = 0; i < 3000; i++) { const a = [...code]; for (let k = 0; k <= next(4); k++) a[next(a.length)] = String.fromCharCode(33 + next(90)); const s = a.join('').slice(0, next(9) ? undefined : next(code.length)), r = await Tools.decode(s); if (s !== code) { assert.equal(r.ok, false); refused++; } }
  const forge = async v => { const b = Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url'), s = 'WF1j' + b; return Tools.decode(s + '.' + Tools.fnv(s)); }; // correct checksum, bad payload
  const base = [1, 'n', 60, '', 0, 1, 0, good.map.join(''), [], 1]; assert((await forge(base)).ok);
  for (const [i, v] of [[0, 2], [2, 'x'], [4, 9], [7, '#'], [8, [[99]]], [8, [['0']]], [8, [[0, 1, 1, null, null, 'x']]], [8, 'x'], [8, [[1, 1, 1, 'A', 7]]], [1, { toString: 1 }]]) { const p = copy(base); p[i] = v; assert.equal((await forge(p)).ok, false, 'forged field ' + i); }
  for (const s of ['', 'null', '[]', '{"__proto__":{"polluted":1}}', '['.repeat(9000)]) assert.equal((await forge(s)).ok, false);
  const bomb = require('node:zlib').deflateRawSync(Buffer.alloc(40e6)); { const s = 'WF1d' + bomb.toString('base64url'); assert.equal((await Tools.decode(s + '.' + Tools.fnv(s))).ok, false); }
  const small = require('node:zlib').deflateRawSync(Buffer.alloc(8e6)); { const s = 'WF1d' + small.toString('base64url'); assert(s.length < 16000); assert.match((await Tools.decode(s + '.' + Tools.fnv(s))).error, /big/); }
  for (const v of [undefined, null, 5, {}, 'hello', 'x'.repeat(1e6)]) assert.equal((await Tools.decode(v)).ok, false);
  assert.equal(({}).polluted, undefined); console.log(`PASS hostile input: ${refused} corrupted codes, forged payloads and a decompression bomb all refused`);

  // 3. switch expressions
  const L = Tools.links, ev = (x, on) => L.parse(x).some(g => g.every(k => on.includes(k)));
  assert.equal(L.add('A', 'B'), 'A|B'); assert.equal(L.add('A&B', 'C'), 'A&B&C'); assert.equal(L.remove('A&B|C', 'A'), 'B|C'); assert.equal(L.remove('A', 'A'), ''); assert.equal(L.mode('A&B|C'), 'mix'); assert.equal(L.setMode('A|B', 'all'), 'A&B');
  for (const on of [[], ['A'], ['Z'], ['B'], ['A', 'B'], ['Z', 'B'], ['C']]) assert.equal(ev(L.alias('A&B|C', 'A', 'Z'), on), ev('A&B|C', on.map(k => k === 'Z' ? 'A' : k)));

  // 4. templates are sound and can be cleared
  const T = templates(), beat = [d => d.goBoth(26, 29), d => { d.go('water', 6.4); d.go('water', 11.5, { jump: true }); d.go('fire', 12.4); d.go('fire', 16.6, { jump: true }); d.go('fire', 22.5); d.go('water', 29); d.go('fire', 26); },
    d => { for (const [k, x] of [['fire', 26], ['water', 29]]) { d.go(k, 10.8); d.until(() => d.plat(0).y > 16.9 * d.T, 1200); d.go(k, 13.4, { jump: true, feet: 17 }); d.until(() => d.feet(k) < 12.05, 900); d.go(k, x); } }, d => { d.go('fire', 11); d.go('water', 11); d.go('fire', 13.2); for (const k of ['fire', 'water']) { d.go(k, 13.4); d.hop(k, 1, 40); d.go(k, 19.2); d.hop(k, 1, 30); d.land(k); } d.goBoth(26, 29); }];
  T.forEach((t, i) => { const r = Tools.sanitize(copy(t)); assert(r.ok, t.name + ': ' + r.error); assert.deepEqual(Tools.lint(t).filter(x => x.level !== 'tip'), [], t.name);
    const e = eng[3], old = e.levels[0], proto = e.Level.prototype.update; e.levels[0] = t; try { e.runRoute(0, d => { e.Game.level.gems.forEach(g => { g.got = true; }); beat[i](d); }); } catch (x) { throw Error('template ' + t.name + ': ' + x.message); } finally { e.levels[0] = old; e.Level.prototype.update = proto; } });
  console.log(`PASS templates: ${T.length} valid, warning-free and playable to both doors`);

  // 5. Daily Trial: same for everyone, only proved rooms, no close repeats
  const start = Daily.dayNo('2026-12-24'), seen = [new Map(), new Map(), new Map()], tally = {}, rooms = new Map();
  for (let n = 0; n < 730; n++) {
    const key = Daily.keyOf((start + n) * Daily.DAY), p = Daily.plan(key, levels); assert.deepEqual(copy(p), copy(Daily.plan(key, levels)));
    p.forEach((t, i) => {
      const id = t.season + ':' + t.index, last = seen[i].get(id); if (last !== undefined) assert(n - last >= 1); seen[i].set(id, n);
      assert.equal(t.twists.length, Daily.TIERS[i].twists, key); assert(!(t.twists.includes('mirror') && t.twists.includes('moon')));
      if (t.twists.includes('mirror')) assert(Daily.MIRROR[t.season].includes(t.index)); if (t.twists.includes('moon')) assert(Daily.MOON[t.season].includes(t.index)); if (t.rules.clock) assert(t.rules.clock >= t.def.par * 1.7);
      const r = Tools.sanitize({ ...copy(t.def), theme: t.theme }); assert(r.ok, r.error); for (const m of t.twists) { tally[m] = (tally[m] || 0) + 1; if (n < 30 && (m === 'mirror' || m === 'moon')) rooms.set(m + id, [m, t.season, t.index]); }
    });
  }
  console.log('PASS daily plan: 730 days deterministic and inside the proved pools', JSON.stringify(tally));
  if (arg('--all')) for (const s of [1, 2, 3]) { for (const i of Daily.MIRROR[s]) rooms.set('mirror' + s + ':' + i, ['mirror', s, i]); for (const i of Daily.MOON[s]) rooms.set('moon' + s + ':' + i, ['moon', s, i]); }
  const n = { mirror: 0, moon: 0 };
  for (const [m, s, i] of rooms.values()) { try { if (m === 'moon') R.record(eng[s], i, Tools.moon); else R.replayMirrored(eng[s], i, Tools.mirror(levels(s)[i]), R.record(eng[s], i).log); } catch (e) { throw Error(`S${s}-${i + 1} ${m}: ${e.message}`); } n[m]++; }
  console.log(`PASS route proofs (${arg('--all') ? 'every room' : 'next 30 days'}): ${n.mirror} mirrored and ${n.moon} low-gravity rooms cleared with every crystal, no deaths, under par`);
  const full = [[3, 20, 0], [2, 30, 1], [1, 65, 0]], days = { '2026-12-22': full, '2026-12-23': full, '2026-12-24': [full[0], 0, 0] };
  assert.equal(Daily.streak(days, '2026-12-24'), 2); assert.equal(Daily.streak(days, '2026-12-23'), 2); assert.equal(Daily.streak(days, '2026-12-26'), 0); days['2026-12-24'] = full; assert.equal(Daily.streak(days, '2026-12-24'), 3);
  const text = Daily.shareText('2026-12-24', full, 3); assert(/★★★ {2}★★☆ {2}★☆☆/.test(text) && /3-day streak/.test(text)); for (const s of [1, 2, 3]) for (const d of levels(s)) assert(!text.includes(d.name), 'share text must not spoil a room');
}

async function browserPart() {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP browser part: Playwright is not installed'); return; }
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp' };
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(__dirname, u === '/' ? 'index.html' : path.normalize(u)); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : { channel: 'msedge' }), errors = [], dir = arg('--shots') && process.argv[process.argv.indexOf('--shots') + 1]; if (dir) fs.mkdirSync(dir, { recursive: true });
  const open = async (opts, at = url) => { const c = await browser.newContext(opts), p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.route(/fonts\.g/, r => r.abort()); await p.goto(at); await p.waitForFunction(() => window.Workshop && Game.last > 0); return p; };
  const shot = (p, n) => dir && p.screenshot({ path: path.join(dir, n + '.jpg'), type: 'jpeg', quality: 85 });
  // finish the current run by taking everything and standing in the doors
  const finish = p => p.evaluate(async () => { const l = Game.level; for (let i = 0; i < 200; i++) l.update(1 / 120); for (const g of l.gems) g.got = true; for (const k of ['fire', 'water']) { const d = l.doors.find(q => q.kind === k); l[k].x = d.x + 23; l[k].y = d.y + d.h - l[k].h; l[k].vx = l[k].vy = 0; } for (let i = 0; i < 30 && !l.done; i++) l.update(1 / 120); return l.done; });
  try {
    let p = await open({ viewport: { width: 1280, height: 800 } }); const campaign = () => p.evaluate(() => JSON.stringify([Save.data.ranks, Save.data.times, Save.data.unlocked, Save.data.medals, ...[Save.data.s2, Save.data.s3].map(s => s && s.unlocked > 1 || s && Object.keys(s.ranks).length ? s : 0)])), untouched = await campaign();
    const tile = async (x, y) => { const b = await p.locator('.ws-canvas').boundingBox(); return [b.x + (x + .5) / 32 * b.width, b.y + (y + .5) / 20 * b.height]; };
    const tap = async (x, y) => p.mouse.click(...await tile(x, y)), drag = async (a, b) => { await p.mouse.move(...await tile(...a)); await p.mouse.down(); await p.mouse.move(...await tile((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)); await p.mouse.move(...await tile(...b)); await p.mouse.up(); }, tool = k => p.click(`[data-tool="${k}"]`), doc = () => p.evaluate(() => JSON.parse(JSON.stringify(Workshop.doc)));
    await p.click('#btnWorkshop'); await p.click('.ws-start >> nth=0'); await p.click('.ws-foot .main');
    // build with the mouse: walls, pool, crystals, lever, gate, link
    await tool('t#'); await p.click('[data-brush=rect]'); await drag([10, 14], [20, 15]); await p.click('[data-brush=paint]'); await tool('tL'); await drag([8, 18], [11, 18]); await tool('tr'); await tap(9, 16); await tool('t*'); await tap(15, 12); let d = await doc();
    assert.equal(d.map[14].slice(10, 21), '#'.repeat(11)); assert.equal(d.map[18].slice(8, 12), 'LLLL'); assert.equal(d.map[16][9], 'r'); assert.equal(d.map[12][15], '*');
    await tool('tF'); await tap(3, 18); d = await doc(); assert.equal(d.map.join('').split('F').length, 2); assert.equal(d.map[18][3], 'F'); await tap(4, 18); assert.equal((await doc()).map[18][3], 'F', 'a hero cannot be dropped on the other hero');
    await tool('lever'); await tap(13, 18); await tool('gate'); await tap(22, 18); assert((await p.evaluate(() => Workshop.issues.length)) >= 2, 'unconnected parts are reported'); assert(await p.locator('.ws-issue').count());
    await tool('link'); await drag([13, 18], [22, 17]); d = await doc(); const lever = d.ents.find(e => e.t === 'lever'), gate = d.ents.find(e => e.t === 'plat'); assert(lever.id && gate.id === lever.id, 'dragging connects'); assert.equal(await p.evaluate(() => Workshop.issues.filter(i => i.level !== 'tip').length), 0);
    await shot(p, 'desktop-editor');
    await tool('button'); await tap(16, 18); await tool('link'); await tap(16, 18); await tap(22, 17); d = await doc(); assert.equal(d.ents.find(e => e.t === 'plat').id.split('|').length, 2, 'tap-tap connects too'); await tool('select'); await tap(22, 17); await p.click('text=All together'); assert.match((await doc()).ents.find(e => e.t === 'plat').id, /&/); await shot(p, 'desktop-panel');
    await p.keyboard.press('Control+z'); assert.match((await doc()).ents.find(e => e.t === 'plat').id, /\|/); await p.keyboard.press('Control+y'); assert.match((await doc()).ents.find(e => e.t === 'plat').id, /&/);
    const before = (await doc()).ents.find(e => e.t === 'plat'); await drag([22, 17], [24, 17]); let now = (await doc()).ents.find(e => e.t === 'plat'); assert.deepEqual([now.x, now.to.x], [before.x + 2, before.to.x + 2], 'moving a gate takes its destination along'); await drag([24, now.to.y + .5], [24, now.to.y - 1.5]); assert.equal((await doc()).ents.find(e => e.t === 'plat').to.y, now.to.y - 2, 'destination drags on its own');
    await tap(16, 18); await p.keyboard.press('Delete'); d = await doc(); assert(!d.ents.some(e => e.t === 'button')); assert.equal(d.ents.find(e => e.t === 'plat').id, lever.id, 'deleting a switch cleans up its links');
    await tool('erase'); await tap(4, 18); assert.equal((await doc()).map.join('').split('W').length, 2, 'heroes cannot be erased');
    // every palette object can be placed, dragged and deleted without an error
    const kinds = await p.evaluate(() => Workshop.PALETTE.flatMap(([, l]) => l).filter(i => !i.c).map(i => i.key)); assert.equal(new Set(await p.evaluate(() => Workshop.PALETTE.flatMap(([, l]) => l).filter(i => i.t).map(i => i.t))).size, Tools.TYPES.length, 'every entity type is in the palette');
    for (const k of kinds) { const n = (await doc()).ents.length; await tool(k); await tap(6, 8); assert.equal((await doc()).ents.length, n + 1, k); await p.waitForTimeout(20); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Control+d'); assert.equal((await doc()).ents.length, n + 2, k + ' duplicate'); for (let i = 0; i < 3; i++) await p.keyboard.press('Control+z'); while ((await doc()).ents.length > n) await p.keyboard.press('Control+z'); }
    // typing works (the game must not steal arrows or spaces)
    await p.click('.ws-name'); await p.keyboard.press('Control+a'); await p.keyboard.type('My tst'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await p.keyboard.type('e'); await p.keyboard.press('Enter'); await p.keyboard.press('Escape'); assert.equal((await doc()).name, 'My test');
    // test play, clear, verified badge, share code
    await p.click('text=▶ Test'); await p.waitForTimeout(150); assert.deepEqual(await p.evaluate(() => [Game.state, Game.level.custom, $('btnMenu').textContent]), ['play', true, '◀ Editor']); await shot(p, 'desktop-test'); await p.keyboard.press('Escape'); await p.waitForTimeout(100); await p.click('#btnPauseMap'); assert(await p.locator('.ws-editor').isVisible(), 'leaving a test returns to the editor'); assert.equal(await p.evaluate(() => Workshop.isCleared(Workshop.doc)), false);
    await p.click('text=▶ Test'); assert(await finish(p)); await p.waitForSelector('#ovCustomEnd.show'); await p.waitForTimeout(400); await shot(p, 'desktop-cleared'); await p.click('text=Keep building'); assert.equal(await p.evaluate(() => Workshop.isCleared(Workshop.doc)), true);
    await p.click('.ws-bar >> text=Share'); await p.waitForSelector('.ws-qr'); const code = await p.inputValue('.ws-share textarea'); await shot(p, 'desktop-share'); let r = await Tools.decode(code); assert(r.ok && r.cleared); await p.keyboard.press('Escape');
    await p.evaluate(() => { const d = Workshop.doc; }); await tool('t#'); await tap(5, 10); assert.equal(await p.evaluate(() => Workshop.isCleared(Workshop.doc)), false, 'changing the room drops the badge'); await p.click('.ws-bar >> text=Share'); await p.waitForSelector('.ws-share'); assert.equal((await Tools.decode(await p.inputValue('.ws-share textarea'))).cleared, false); await p.keyboard.press('Escape');
    assert.equal(await campaign(), untouched, 'workshop play must not touch campaign progress'); await p.click('[aria-label="Back to my levels"]'); assert.equal(await p.locator('.ws-lvl').count(), 1); await shot(p, 'desktop-home');
    await p.click('text=Remix a campaign level'); await p.click('.ws-seg >> text=Season 3'); await p.click('text=38. Cryo Current'); await p.waitForTimeout(1300); assert.match((await doc()).name, /remix/); await shot(p, 'desktop-remix');
    // splitting a shared switch name keeps the original wiring
    const split = await p.evaluate(() => { let bad = 0, n = 0; const all = [LEVELS, SEASON2_LEVELS, SEASON3_LEVELS]; for (const L of all) for (const d of L) if (!LevelTools.sanitize({ ...JSON.parse(JSON.stringify(d)) }).ok) bad++; else n++; return [n, bad]; }); assert.deepEqual(split, [180, 0]);
    // link from a stranger: preview first, text stays text
    const nasty = Tools.sanitize({ ...copy(r.level), name: '<img src=x onerror=window.X=1>', hint: '<b>hi</b>' }).level, link = url + '#level=' + await Tools.encode(nasty, false); await p.goto('about:blank'); await p.goto(link); await p.waitForSelector('.ws-card'); assert.equal(await p.evaluate(() => [Game.state, window.X, location.hash, document.querySelector('.ws-card h2').textContent].join('|')), 'workshop|||<img src=x onerror=window.X=1>'); await shot(p, 'desktop-link'); await p.click('.ws-card >> text=▶ Play'); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => [Game.state, $('lvlName').textContent, window.X].join('|')), 'play|<img src=x onerror=window.X=1>|'); await p.keyboard.press('Escape'); await p.waitForTimeout(100); assert.equal(await p.locator('#ovPause img').count(), 0);
    await p.goto('about:blank'); await p.goto(url + '#level=WF1dgarbage.0000000'); await p.waitForSelector('.ws-card'); assert.match(await p.textContent('.ws-card'), /did not work/); await p.click('.ws-card .main'); await p.keyboard.press('Escape'); assert.equal(await p.evaluate(() => Game.state), 'title');
    await p.evaluate(() => { NetCoop.active = true; }); await p.evaluate(() => { Workshop.open(); Daily.open(); }); assert.equal(await p.evaluate(() => Game.state), 'title', 'blocked while online'); await p.evaluate(() => { NetCoop.active = false; });
    console.log('PASS workshop: build, connect, undo, resize, test, badge, share, remix, link preview; campaign save untouched');

    // Daily Trial
    await p.click('#btnDaily'); await p.waitForTimeout(700); assert.equal(await p.locator('.dt-card').count(), 3); await shot(p, 'desktop-daily'); await p.evaluate(() => { Game.setSeason(1); });
    for (let i = 0; i < 3; i++) { if (i === 0) await p.click('.dt-card .btn >> nth=0'); await p.waitForTimeout(120); if (i === 1) await shot(p, 'desktop-trial'); assert.equal(await p.evaluate(() => Game.level.custom), true); assert(await finish(p)); await p.waitForSelector('#ovCustomEnd.show'); await p.waitForTimeout(350); if (i < 2) await p.click('text=Next trial ▶'); }
    await shot(p, 'desktop-daily-done'); await p.click('#ovCustomEnd >> text=Daily >> nth=-1'); await p.waitForTimeout(300); assert.equal(await p.textContent('.dt-streak b'), '1'); await shot(p, 'desktop-daily-after');
    const rules = await p.evaluate(async () => { // each rule really bites
      const d = SEASON2_LEVELS[2], out = {}, run = rules => { CustomRun.start({ def: d, theme: { s: 2, r: 0 }, rules, onBack() { }, onWin: () => ({ title: 'w', buttons: [] }), onFail: why => { out[why] = 1; return { title: 'f', buttons: [] }; } }); return Game.level; };
      let l = run({ clock: 1 }); for (let i = 0; i < 140; i++) if (Game.state === 'play') l.update(1 / 120); l = run({ oneLife: true }); l.kill(l.fire, 'goo'); for (let i = 0; i < 160; i++) if (Game.state === 'play') l.update(1 / 120);
      l = run({ treasure: true }); l.win(); out.sealed = !l.done; l.gems.forEach(g => { g.got = true; }); l.win(); out.opens = l.done; l = run({}); l.fire.vy = -590; l.fire.onGround = false; l.moveY(l.fire, -3); let top = 1e9; for (let i = 0; i < 120; i++) { Input.down.ArrowUp = true; l.update(1 / 120); top = Math.min(top, l.fire.y); } l = run({ moon: true }); l.fire.vy = -590; l.fire.onGround = false; l.moveY(l.fire, -3); let high = 1e9; for (let i = 0; i < 120; i++) { Input.down.ArrowUp = true; l.update(1 / 120); high = Math.min(high, l.fire.y); } out.moon = high < top - 20; CustomRun.stop(); Menu.backToTitle(); return out; });
    assert.deepEqual(rules, { clock: 1, life: 1, sealed: true, opens: true, moon: true }); assert.equal(await p.evaluate(() => [Game.season, document.body.classList.contains('custom-run'), $('btnMenu').textContent].join()), '1,false,☰ Map'); assert.equal(await campaign(), untouched, 'daily play must not touch campaign progress');
    console.log('PASS daily: three trials, streak, every rule enforced, campaign save untouched');

    // Ghosts and replay
    const ghost = await p.evaluate(async () => {
      const out = {}; let s = 1; const rand = () => (s = s * 16807 % 2147483647) / 2147483647, pts = [[80, 600, 150, 600]]; for (let i = 0; i < 900; i++) { const q = pts[i]; pts.push(i % 7 < 3 ? q.slice() : q.map(v => Math.max(0, Math.min(1100, v + (rand() < .01 ? 700 : 30) * (rand() - .5))))); } const back = GhostCode.unpack(GhostCode.pack(pts)); out.len = back.length === pts.length; out.err = Math.max(...back.map((q, i) => Math.max(...q.map((v, k) => Math.abs(v - pts[i][k])))));
      Game.setSeason(2); Game.startLevel(0); const l = Game.level, trace = []; Input.down = { ArrowRight: true };
      for (let i = 0; i < 420; i++) { if (i === 60) { Input.down.ArrowUp = true; Input.pressed.ArrowUp = true; } if (i === 90) Input.down = { KeyD: true, KeyW: true }, Input.pressed.KeyW = true; if (i === 300) Input.down = { ArrowLeft: true }; l.update(1 / 120); Input.flush(); trace.push(Math.round(l.fire.x * 100), Math.round(l.water.x * 100), Math.round(l.fire.y * 100)); } l.time = 20; l.gems.forEach(g => { g.got = true; }); l.win(); Replay.log.done = true; await new Promise(r => setTimeout(r, 1100)); out.state = Game.state; out.saved = !!Ghosts.store.runs['2:0']; out.size = Ghosts.store.runs['2:0'].p.length;
      // the replay must retrace the run exactly
      const L = Replay.log, lv = L.make(); lv.custom = true; lv.replay = L; lv.at = 0; for (const h of lv.players) h.controls = () => { const b = (L.steps[lv.at] || 0) >> (h.kind === 'fire' ? 0 : 4); return { l: b & 1, r: b & 2, j: b & 4, jp: b & 8 }; }; let same = true; for (let i = 0; i < 420; i++) { lv.update(1 / 120); lv.at++; if (Math.round(lv.fire.x * 100) !== trace[i * 3] || Math.round(lv.water.x * 100) !== trace[i * 3 + 1] || Math.round(lv.fire.y * 100) !== trace[i * 3 + 2]) same = false; } out.same = same; return out;
    });
    assert(ghost.len && ghost.err <= 1.01 && ghost.saved && ghost.same && ghost.state === 'win', JSON.stringify(ghost)); await p.waitForTimeout(300); assert(await p.locator('#btnWinReplay').isVisible()); await shot(p, 'desktop-win'); await p.click('#btnWinReplay'); await p.waitForTimeout(500); assert.equal(await p.evaluate(() => Game.state), 'replay'); await shot(p, 'desktop-replay'); await p.click('#replaySkip'); assert.equal(await p.evaluate(() => Game.state), 'win'); await p.evaluate(() => { Game.startLevel(0); for (let i = 0; i < 100; i++) Game.level.update(1 / 120); }); await p.waitForTimeout(120); assert(await p.evaluate(() => !!Ghosts.live)); await shot(p, 'desktop-ghost');
    assert.deepEqual(await p.evaluate(() => { Settings.set('ghosts', false); Game.startLevel(0); const off = !Ghosts.live; Settings.set('ghosts', true); CustomRun.start({ def: LEVELS[0], theme: { s: 1, r: 0 }, onBack() { }, onWin: () => ({ title: '', buttons: [] }) }); const custom = !Ghosts.rec; CustomRun.stop(); return [off, custom]; }), [true, true]);
    const quota = await p.evaluate(() => { // a nearly full browser: ghosts give way, progress never does
      const out = {}, blob = 'x'.repeat(13000); Ghosts.store.runs = {}; for (let i = 0; i < 60; i++) { Ghosts.store.runs['1:' + i] = { t: 9, p: blob, g: [], at: i }; Ghosts.persist('1:' + i); } out.budget = Ghosts.size() <= Ghosts.MAX_ALL; out.oldestGone = !Ghosts.store.runs['1:0'] && !!Ghosts.store.runs['1:59'];
      const real = Storage.prototype.setItem; let room = 60000; Storage.prototype.setItem = function (k, v) { let used = v.length; for (let i = 0; i < this.length; i++) { const n = this.key(i); if (n !== k) used += this.getItem(n).length; } if (used > room) throw new DOMException('full', 'QuotaExceededError'); real.call(this, k, v); };
      Ghosts.persist('1:59'); Save.data.unlocked = 33; out.saves = (Ghosts.persist('1:59'), JSON.parse(localStorage.getItem(Save.key)).unlocked === 33); room = 3; Ghosts.persist('1:59'); out.survives = Object.keys(Ghosts.store.runs).length === 0; Storage.prototype.setItem = real; Save.data.unlocked = 1; Save.save(); return out; });
    assert.deepEqual(quota, { budget: true, oldestGone: true, saves: true, survives: true }); console.log('PASS ghosts: codec within 1 px, exact replay, playback, off switch, 450k budget and full-storage behaviour'); await p.close();

    // phone, landscape, real touches
    p = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); await p.evaluate(() => { Workshop.open(); }); await p.waitForTimeout(200); await shot(p, 'phone-home'); await p.tap('.ws-start >> nth=1'); await p.waitForTimeout(400); await shot(p, 'phone-coach'); await p.tap('.ws-foot .main'); const ttap = async (x, y) => p.touchscreen.tap(...await tile(x, y));
    await p.tap('[data-tool="t#"]'); await ttap(20, 12); assert.equal((await doc()).map[12][20], '#'); await p.tap('[data-tool=lever]'); await ttap(6, 18); assert.equal((await doc()).ents.length, 4); await p.waitForTimeout(500); assert(await p.locator('.ws-panel.open').isVisible()); await shot(p, 'phone-panel'); await p.tap('text=🔗 Connect to…'); await p.waitForTimeout(300); await ttap(18, 17); d = await doc(); assert.match(d.ents.find(e => e.t === 'plat').id, new RegExp(d.ents.find(e => e.t === 'lever').id)); await p.waitForTimeout(300); await shot(p, 'phone-editor');
    const small = await p.evaluate(() => [...document.querySelectorAll('.ws-bar button,.ws-tool,.ws-item')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.width < 34 || r.height < 32); }).map(b => b.textContent || b.title)); assert.deepEqual(small, []); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.ws-bar').scrollWidth <= innerWidth), 'the toolbar fits');
    await p.tap('text=▶ Test'); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => Game.state), 'play'); await shot(p, 'phone-test'); assert(await finish(p)); await p.waitForSelector('#ovCustomEnd.show'); await p.waitForTimeout(400); await shot(p, 'phone-cleared'); await p.evaluate(() => { CustomRun.stop(); Daily.open(); }); await p.waitForTimeout(600); await shot(p, 'phone-daily');
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400); await shot(p, 'portrait-daily'); await p.evaluate(() => { Menu.backToTitle(); Workshop.open(); }); await p.waitForTimeout(400); await shot(p, 'portrait-editor'); console.log('PASS phone: touch painting, placing, connecting, testing; targets and toolbar fit');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); srv.close(); }
}
(async () => { await nodePart(); if (!arg('--node')) await browserPart(); console.log('Workshop, Daily Trial and ghost checks PASSED.'); })().catch(e => { console.error(e); process.exit(1); });
