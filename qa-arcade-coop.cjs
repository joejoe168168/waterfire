// Browser check for the two co-op arcade games. A bot plays through the shipped physics,
// stepping the session directly instead of waiting for real time.
//   node qa-arcade-coop.cjs            full check
//   node qa-arcade-coop.cjs --shots D  also save screenshots to folder D
// Needs Playwright; set PW_CHROMIUM=/path/to/chrome to use a Chromium build instead of Edge.
'use strict';
const { chromium } = require('playwright');
const path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict');
const http = require('node:http');
const at = process.argv.indexOf('--shots'), shots = at > 0 ? process.argv[at + 1] : null;
const SEEDS = Number(process.env.SEEDS || 12), CLIMB = 170;

// Runs inside the page.
function installBots() {
  const STEP = 1 / 120;
  window.QA = {
    tick(s) { s.update(STEP); Input.flush(); },
    press(p, solo, c) {
      const k = solo || p.kind === 'fire' ? ['ArrowLeft', 'ArrowRight', 'ArrowUp'] : ['KeyA', 'KeyD', 'KeyW'];
      if (!p.onGround && p.vy >= 0) c.jump = false; Input.down[k[0]] = c.dir < 0; Input.down[k[1]] = c.dir > 0; if (c.jump && !Input.down[k[2]]) Input.pressed[k[2]] = true; Input.down[k[2]] = !!c.jump;
    },
    // Follow the generated route with nothing but left, right, jump and swap.
    pilot(run, p, mate) {
      const route = run.shaft.route, cx = p.x + 13, foot = p.y + p.h, b = p.bot || (p.bot = { k: -1 });
      const toward = (x, tol = 5) => Math.abs(x - cx) < tol ? 0 : Math.sign(x - cx);
      if (p.onGround && p.standing) {
        const k = route.findIndex(e => e[p.kind] === p.standing || e.fire === p.standing || e.water === p.standing);
        if (k >= 0) b.k = k; else if (p.standing.type === 'floor' && p.standing.h > 100) b.k = -1; else { const same = route.findIndex(e => e.fire.y === p.standing.y); if (same >= 0) b.k = same; }
      }
      if (p.onGround && !p.standing) b.k = route.findIndex(q => q[p.kind].y < foot - 34) - 1;         // surfing the tide
      const e = route[b.k + 1], after = route[b.k + 2], cur = p.standing || { x: 5 * T, w: 22 * T, y: foot }; if (!e) return { dir: 0 };
      const t = e[p.kind], land = clamp(cx, t.x + 16, t.x + t.w - 16);
      if (!p.onGround) {
        let goal = b.goal || t; if (e.kind === 'hatch' && goal === t) { if (foot > t.y - 2) return { dir: toward(b.lane || cx, 4), jump: true }; }
        if (run.solo && goal.elem && foot < (p.standing || { y: 1e9 }).y - 18) Game.active = goal.elem;
        if (run.solo && goal.elem && p.vy > -60) Game.active = goal.elem;
        const then = goal === t && after && after.kind === 'jump' && after[p.kind], lo = goal.x + 16, hi = goal.x + goal.w - 16;
        const l = clamp(then && t.type === 'crumble' ? clamp(cx + Math.sign(then.x + then.w / 2 - cx) * 60, cx - 60, cx + 60) : cx, lo, hi); return { dir: toward(l, 3), jump: true };
      }
      b.goal = null;
      if (mate && !mate.dead && mate.y - p.y > 330) return { dir: 0 };                 // stay together
      // Hatches: whoever is alone uses the timed plate, partners hold plates for each other.
      const gate = e.kind === 'hatch' ? e : after && after.kind === 'hatch' ? after : null;
      if (gate) {
        const pair = mate && !mate.dead, mateUp = pair && mate.y + 46 <= gate.fire.y + 4;
        if (gate === after) {
          if (!pair) { if (gate.room.left > 4.9 || gate.room.done) b.go = gate; if (!gate.room.left && !gate.room.done) b.go = null; if (b.go !== gate) return { dir: toward(gate.low.x + 26, 6) }; }
          else if (p.kind === "fire" && !mateUp && !gate.room.done) return { dir: toward(gate.low.x + 26, 6) };
        } else {
          const right = t.x > gate.room.door.x, hole = gate.room.door; b.lane = right ? hole.x + hole.w - 20 : hole.x + 20;
          if (Math.abs(cx - b.lane) > 6) return { dir: toward(b.lane, 4) };
          return gate.room.open || gate.room.done ? { dir: 0, jump: true } : { dir: 0 };
        }
      }
      const held = route[b.k]; if (held && held.kind === 'hatch' && mate && !mate.dead && mate.y > held.fire.y) return { dir: toward(held.high.x + 26, 6) };
      if (e.kind === 'boost' && !e.room.open) {
        if (!mate || mate.dead) return { dir: 0 };
        const mid = e.rune.x + 26;
        if (p.kind === 'water') return { dir: mate.standing === p.head || mate.standing === e.base || mate.standing === e.fire ? toward(mid, 5) : 0 };
        if (p.standing === mate.head) { b.goal = t; return { dir: 0, jump: true }; }
        if (mate.standing !== e.base || Math.abs(mate.x + 13 - mid) > 8) return { dir: 0 };
        const side = mid + (cx < mid ? -44 : 44); if (Math.abs(cx - side) > 6) return { dir: toward(side, 4) };
        b.goal = mate.head; return { dir: 0, jump: true };
      }
      if (e.kind === 'boost' && cur !== e.helper) { b.goal = e.helper; const x = clamp(e.helper.x + 54, cur.x + 12, cur.x + cur.w - 12); if (Math.abs(cx - x) > 7) return { dir: toward(x, 5) }; return { dir: 0, jump: true }; }
      if (e.kind === 'spring') return { dir: toward(e.spring.x + 18, 3) };
      if (run.solo && t.elem && cur.elem === t.elem) Game.active = t.elem;
      const w = cur.w || 700, x = clamp(land, cur.x + 12, cur.x + w - 12);
      if (Math.abs(cx - x) > 7) return { dir: toward(x, 5) };
      if (t.gone > 0 || (Math.abs(land - cx) > 95 && (t.amp || cur.amp))) return { dir: 0 };                        // wait for the moving ledge
      return { dir: toward(land, 3), jump: true };
    },
    climb(players, seed, metres, noTide, limit = 700) {
      Arcade.start('ascent', { players, seed, noTide }); const s = Arcade.session, solo = players === 'solo'; let t = 0, stall = 0, best = 0;
      while (t < limit && s.high < metres && !Arcade.over) {
        const [a, b] = s.lv.players;
        for (const p of s.lv.players) if (!p.dead) this.press(p, solo, this.pilot(s, p, p === a ? b : a));
        this.tick(s); t += STEP; if (s.high > best + 0.2) { best = s.high; stall = 0; } else if ((stall += STEP) > 200) break;
      }
      const p = s.lv.players[0], n = s.shaft.route[(p.bot ? p.bot.k : -1) + 1];
      return { high: s.high, t, over: Arcade.over, score: s.score(), stuck: s.high < metres && !Arcade.over ? { next: n && n.kind, type: n && n[p.kind].type, elem: n && n[p.kind].elem, at: s.lv.players.map(q => [q.kind, q.x | 0, q.y | 0, q.bot && q.bot.k, q.dead]) } : null };
    }
  };
  // Crystal Rush: hop between surfaces toward a point.
  Object.assign(window.QA, {
    seek(s, p, goal) {
      const cx = p.x + 13, foot = p.y + 46, b = p.nav || (p.nav = {}), S = s.surfaces, to = (x, tol = 6) => Math.abs(x - cx) < tol ? 0 : Math.sign(x - cx);
      const ends = S.map((q, i) => goal.y < q.y && goal.y > q.y - 135 && goal.x > q.x - 30 && goal.x < q.x + q.w + 30 ? i : -1).filter(i => i >= 0);
      if (!p.onGround) { const n = b.to; if (!n) return { dir: to(goal.x), jump: true }; if (!n.open && b.rise && foot > n.y - 2) return { dir: to(b.at, 3), jump: true }; return { dir: to(clamp(cx, n.x + 14, n.x + n.w - 14), 3), jump: true }; }
      const cur = S.findIndex(q => Math.abs(q.y - foot) < 3 && cx > q.x - 14 && cx < q.x + q.w + 14); b.to = null; b.rise = false;
      const leap = d => foot > 19 * T - 3 && d && [16, 40].some(k => { const c = s.lv.liquidAt(Math.floor((cx + d * k) / T), 18); return c && c !== (p.kind === 'fire' ? 'lava' : 'water'); });
      const walk = (x, tol) => { const d = to(x, tol); return { dir: d, jump: leap(d) || (d && s.lv.solid(Math.floor((cx + d * 26) / T), Math.floor((foot - 8) / T)) && cx > 60 && cx < W - 60) }; };
      if (cur < 0) return walk(goal.x < W / 2 ? cx + 90 : cx - 90);
      if (ends.includes(cur)) { const c = S[cur], x = clamp(goal.x, c.x + 4, c.x + c.w - 4); if (Math.abs(x - cx) < 14 && goal.y < foot - 60) return { dir: to(goal.x), jump: true }; return walk(x); }
      const from = { [cur]: -1 }, queue = [cur]; let end = -1;
      while (queue.length) { const i = queue.shift(); if (ends.includes(i)) { end = i; break; } S.forEach((q, j) => { if (j in from) return; const a = S[i], rise = a.y - q.y, gap = Math.max(0, q.x - a.x - a.w, a.x - q.x - q.w); if ((rise > 0 && rise <= 106 && gap < 88) || (rise <= 0 && gap < 110)) { from[j] = i; queue.push(j); } }); }
      if (end < 0) return { dir: 0 }; while (from[end] !== cur) end = from[end];
      const a = S[cur], n = S[end]; b.to = n;
      if (a.y - n.y <= 0) { const left = cx - a.x, right = a.x + a.w - cx; const mid = clamp(goal.x, n.x, n.x + n.w), edge = mid < a.x ? a.x - 20 : mid > a.x + a.w ? a.x + a.w + 20 : left < right ? a.x - 20 : a.x + a.w + 20; return walk(edge); }
      b.rise = true; let x = clamp(clamp(cx, n.x + 14, n.x + n.w - 14), a.x + 6, a.x + a.w - 6);
      if (!n.open) { const l = n.x - 16, r2 = n.x + n.w + 16, okL = l > a.x - 8, okR = r2 < a.x + a.w + 8; x = b.at = okL && (!okR || Math.abs(l - cx) < Math.abs(r2 - cx)) ? l : r2; }
      if (Math.abs(x - cx) > 7) return walk(x, 5); return { dir: 0, jump: true };
    },
    reach(arena) {                                                                     // every crystal spot, one at a time, hazards off
      Arcade.start('rush', { players: 'solo', seed: 1, arena }); const s = Arcade.session, missed = []; s.ready = 0; s.vents = []; const p = s.lv.players[0];
      const calm = () => { s.left = 60; s.gems = []; s.blobs = []; s.blobT = s.goldT = 99; s.comet = null; p.safe = 9; s.done = 0; };
      for (const q of s.spots) { [p.x, p.y] = p.home; p.vx = p.vy = 0; let ok = false; for (let i = 0; i < 120 * 25 && !ok; i++) { calm(); this.press(p, true, this.seek(s, p, q)); this.tick(s); ok = Math.abs(p.x + 13 - q.x) < 24 && Math.abs(p.y + 23 - q.y) < 34; } if (!ok) missed.push([q.x | 0, q.y | 0]); }
      return { spots: s.spots.length, missed };
    },
    rush(players, seed, arena, skill = 1) {
      Arcade.start('rush', { players, seed, arena }); const s = Arcade.session, solo = players === 'solo'; let n = 0;
      while (!s.over && n++ < 120 * 200) {
        for (const p of s.lv.players) {
          if (p.dead) continue; if (n % Math.round(36 / skill) && p.cmd) { if (skill < 1) { this.press(p, solo, { ...p.cmd, jump: p.cmd.jump }); continue; } }
          const d = g => Math.abs(g.x - p.x) + Math.abs(g.y - p.y) * 1.6, all = s.gems.filter(g => solo || g.kind === p.kind); let g = all.sort((a, b) => d(a) - d(b))[0]; if (s.golden && d(s.golden) < 500) g = s.golden; if (s.comet) g = s.comet;
          if (s.job().id === 'stomp' && s.blobs[0]) { const b = s.blobs[0]; if (Math.abs(b.x - p.x - 13) < 60 && p.y + 46 <= b.y + 2 && p.y + 46 > b.y - 90) { p.cmd = { dir: Math.sign(b.x - p.x - 13), jump: p.onGround }; this.press(p, solo, p.cmd); continue; } g = { x: b.x, y: b.y - 60 }; }
          if (solo && g && g.kind && d(g) < 160) Game.active = g.kind;
          p.cmd = g ? this.seek(s, p, g) : { dir: 0 }; this.press(p, solo, p.cmd);
        }
        this.tick(s);
      }
      return { score: s.score, wave: s.wave, falls: s.falls, best: s.bestMult, t: s.t | 0, over: Arcade.over, medal: s.medal };
    }
  });
}

(async () => {
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : { channel: 'msedge' });
  const errors = [];
  // Served over HTTP so the canvas can be read back when timing frames.
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp' };
  const server = http.createServer((q, a) => { const f = path.join(__dirname, path.normalize(decodeURIComponent(q.url.split('?')[0]))); fs.readFile(f, (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); a.end(e ? '' : d); }); });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const open = async options => {
    const page = await browser.newPage(options); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load/.test(m.text())) errors.push(m.text()); });
    await page.route(/fonts\.g/, r => r.abort()); await page.goto(`http://127.0.0.1:${server.address().port}/index.html`); await page.waitForTimeout(700);
    await page.evaluate(installBots); return page;
  };
  try {
    const page = await open({ viewport: { width: 1280, height: 800 } });
    /* ---- Rising Tide: construction ---- */
    const built = await page.evaluate(n => {
      const def = Arcade.games.find(g => g.id === 'ascent'), kinds = {}; let steps = 0;
      for (let seed = 1; seed <= n; seed++) for (const solo of [false, true]) {
        const s = new def.Shaft(seed * 7919, solo); while (s.metres() < 700) s.grow();
        for (let i = 1; i < s.route.length; i++) for (const k of ['fire', 'water']) {
          const a = s.route[i - 1][k], b = s.route[i][k], kind = s.route[i].kind, dy = a.y - b.y; kinds[kind] = (kinds[kind] || 0) + 1; steps++;
          if (b.bx < 5 * T - 1 || b.bx + b.w > 27 * T + 1) return 'ledge outside shaft, seed ' + seed;
          if (b.elem && b.elem !== k && !solo) return 'ladder on the wrong element';
          if (kind !== 'jump') continue;
          const gap = Math.max(0, b.bx - (a.bx + a.w), a.bx - (b.bx + b.w)) ;
          if (dy > 100 || dy < 40 || gap > def.reach(dy) + 1) return `seed ${seed} step ${i} ${k}: rise ${dy | 0} gap ${gap | 0} > ${def.reach(dy) | 0}`;
        }
      }
      return { steps, kinds };
    }, 150);
    assert.equal(typeof built, 'object', String(built)); console.log('Rising Tide: ' + built.steps + ' route steps over 300 shafts are inside jump reach', JSON.stringify(built.kinds));
    /* ---- Rising Tide: a bot climbs it for real ---- */
    for (const mode of ['solo', 'coop']) {
      if (process.argv.includes('--rush')) break;
      const runs = await page.evaluate(([m, n, c]) => Array.from({ length: n }, (_, i) => QA.climb(m, 100 + i * 31, c, true)), [mode, SEEDS, CLIMB]);
      const bad = runs.map((r, i) => r.stuck && { seed: 100 + i * 31, ...r }).filter(Boolean);
      assert.equal(bad.length, 0, mode + ' bot stuck: ' + JSON.stringify(bad.slice(0, 4)));
      console.log(`Rising Tide ${mode}: bot climbed ${CLIMB} m on ${SEEDS}/${SEEDS} seeds, ${(runs.reduce((a, r) => a + r.t, 0) / SEEDS).toFixed(0)} s average`);
    }
    for (const mode of ['solo', 'coop']) {
      if (process.argv.includes('--rush')) break;
      const runs = await page.evaluate(m => Array.from({ length: 5 }, (_, i) => QA.climb(m, 900 + i * 17, 1e9, false, 600)), mode);
      runs.forEach(r => assert(r.over && r.score > 0, mode + ' run with tide must end with a score: ' + JSON.stringify(r)));
      console.log(`Rising Tide ${mode} with tide: ` + runs.map(r => `${r.high | 0} m in ${r.t | 0} s = ${r.score}`).join(', '));
    }
    if (process.argv.includes('--ascent')) { console.log('errors', errors); return; }
    /* ---- Crystal Rush ---- */
    const arenas = await page.evaluate(() => Arcade.games.find(g => g.id === 'rush').arenas);
    for (let a = 0; a < arenas; a++) { const r = await page.evaluate(i => QA.reach(i), a); assert.equal(r.missed.length, 0, `arena ${a}: unreachable spots ${JSON.stringify(r.missed)}`); console.log(`Crystal Rush arena ${a + 1}: bot reached all ${r.spots} crystal spots`); }
    for (const mode of ['solo', 'coop']) {
      const runs = await page.evaluate(([m, n]) => Array.from({ length: n * 2 }, (_, i) => QA.rush(m, 50 + i, i % n)), [mode, arenas]);
      runs.forEach(r => assert(r.over && r.score > 0 && r.t >= 60 && r.t <= 151, mode + ' rush must finish: ' + JSON.stringify(r))); console.log(`Crystal Rush ${mode} bot: ` + runs.map(r => `${r.score} (wave ${r.wave}, ×${r.best}, ${r.falls} falls)`).join(', '));
    }

    /* ---- both games: menu, pause, quit, restart, end ---- */
    await page.evaluate(() => { Game.setSeason(2); Arcade.open(); });
    const before = await page.evaluate(() => [document.body.className, Game.season, $('creditLine').style.visibility].join('|'));
    for (const id of ['ascent', 'rush']) for (const mode of ['solo', 'coop']) {
      await page.click(`[data-arcade=${id}][data-players=${mode}]`); await page.waitForTimeout(250); await page.keyboard.press('Escape'); await page.waitForTimeout(120);
      const held = await page.evaluate(async () => { const t = Arcade.session.t; await new Promise(r => setTimeout(r, 200)); return Arcade.paused && Arcade.session.t === t; }); assert(held, id + ' must freeze while paused');
      await page.click('#btnArcRestart'); await page.waitForTimeout(150); assert.equal(await page.evaluate(() => Arcade.session.score instanceof Function ? Arcade.session.score() : Arcade.session.score), 0, id + ' restart must start from zero');
      await page.evaluate(() => { const s = Arcade.session; if (s.lv.rush) { s.ready = 0; s.left = 0.05; } else { s.hearts = 1; s.tide.kind = 'goo'; s.tide.y = -900; } }); await page.waitForFunction(() => $('ovArcadeEnd').classList.contains('show'), null, { timeout: 6000 });
      await page.click('#btnArcAgain'); await page.waitForTimeout(150); assert(await page.evaluate(() => Game.state === 'arcade' && !Arcade.over), id + ' play again');
      await page.keyboard.press('Escape'); await page.click('#btnArcQuit'); await page.waitForTimeout(80);
      assert.equal(await page.evaluate(() => [document.body.className, Game.season, $('creditLine').style.visibility].join('|')), before, id + ' must leave no trace'); assert(await page.evaluate(() => Arcade.session === null && Game.level === null));
    }
    // The campaign still plays normally afterwards.
    await page.evaluate(() => { Game.setSeason(1); Game.startLevel(0); }); await page.waitForFunction(() => Game.level.time > 0, null, { timeout: 15000 }); assert(await page.evaluate(() => Game.state === 'play' && Game.level.time > 0 && !Game.level.rush && Game.level.players.length === 2));
    console.log('Both games: pause freezes, restart resets, rounds end with results, quit restores the menus and campaign');
    const cost = await page.evaluate(async () => { const out = {}; for (const id of ['ascent', 'rush']) { Arcade.start(id, { players: 'coop', seed: 5 }); const s = Arcade.session; s.ready = 0; for (let i = 0; i < 400; i++) s.update(1 / 120); Arcade.frame(0.001); await new Promise(r => setTimeout(r, 400)); const t = performance.now(); for (let i = 0; i < 30; i++) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); s.draw(ctx, 1 / 60); } ctx.getImageData(0, 0, 1, 1); out[id] = +((performance.now() - t) / 30).toFixed(1); const u = performance.now(); for (let i = 0; i < 600 && !s.dead; i++) s.update(1 / 120); out[id + ' step'] = +((performance.now() - u) / 600).toFixed(3); } Arcade.open(); Game.setSeason(3); Game.startLevel(2); await new Promise(r => setTimeout(r, 400)); const t = performance.now(); for (let i = 0; i < 30; i++) Render.frame(Game.level, 1 / 60); ctx.getImageData(0, 0, 1, 1); out.campaign = +((performance.now() - t) / 30).toFixed(1); return out; });
    console.log('Frame cost in ms, software rendering: ' + JSON.stringify(cost)); for (const k of ['ascent', 'rush']) { assert(cost[k] < cost.campaign * 3 + 8, k + ' draws much slower than a campaign level'); assert(cost[k + ' step'] < 1.5, k + ' step too slow'); }
    await page.close();

    /* ---- phone landscape with touch pads, and reduced motion ---- */
    const phone = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    for (const [id, mode] of [['ascent', 'solo'], ['ascent', 'coop'], ['rush', 'solo'], ['rush', 'coop']]) {
      await phone.evaluate(([g, m]) => { Arcade.start(g, { players: m, seed: 5, arena: 1 }); Arcade.session.ready = 0; }, [id, mode]); await phone.waitForTimeout(300);
      const x = await phone.evaluate(() => Arcade.session.lv.players[0].x), pad = phone.locator('#touch [data-k=ArrowRight]'), box = await pad.boundingBox(); assert(box && box.width >= 40 && box.y + box.height <= 392, 'pads visible');
      await phone.evaluate(b => { const el = document.querySelector('#touch [data-k=ArrowRight]'); el.setPointerCapture = () => {}; el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, bubbles: true, clientX: b.x + 9, clientY: b.y + 9 })); }, box); await phone.waitForFunction(was => Arcade.session.lv.players[0].x > was + 20, x, { timeout: 5000 });
      assert(await phone.evaluate(was => Arcade.session.lv.players[0].x > was + 20, x), id + ' touch pad must move the hero');
      await phone.locator('#arcHud button').tap(); assert(await phone.evaluate(() => Arcade.paused), 'touch pause button'); await phone.evaluate(() => Arcade.togglePause());
      if (mode === 'solo') { await phone.evaluate(() => { const el = document.querySelector('#touch [data-k=ShiftLeft]'); el.setPointerCapture = () => {}; el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, bubbles: true })); el.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2, bubbles: true })); }); await phone.waitForFunction(() => Arcade.session.lv.players[0].kind === 'water', null, { timeout: 5000 }); }
      if (shots) { fs.mkdirSync(shots, { recursive: true }); await phone.screenshot({ path: path.join(shots, `phone-${id}-${mode}.jpg`), type: 'jpeg', quality: 80 }); }
    }
    console.log('Phone landscape: touch pads move and swap heroes in both games, reduced motion on');
    assert.deepEqual(errors, []); console.log('PASS: Rising Tide and Crystal Rush');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
