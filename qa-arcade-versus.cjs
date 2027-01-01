// Browser check for Splash Clash and Guardians. Steps sessions directly, so a match takes about a second.
//   node qa-arcade-versus.cjs [clash|boss] [screenshot-folder]
'use strict';
const { chromium } = require('playwright'); const assert = require('node:assert/strict'); const path = require('node:path'); const fs = require('node:fs'); const { pathToFileURL } = require('node:url');
const only = process.argv.find(a => a === 'clash' || a === 'boss'), shots = process.argv.slice(2).find(a => a !== only);
// A scripted player: routes over the nav graph toward the current objective and looks 0.9 s ahead to dodge.
function installBossBot() {
  const FLOOR = 19 * T, box = p => ({ x: p.x + 4, y: p.y + 5, w: PW - 8, h: PH - 7 });
  function threats(s) {
    const b = s.boss, list = []; const add = f => list.push(f);
    for (const q of s.shots) add(t => ({ x: q.x + q.vx * t - q.r * 0.8, y: q.y + q.vy * t + q.g * t * t / 2 - q.r * 0.8, w: q.r * 1.6, h: q.r * 1.6 }));
    for (const w of s.waves) add(t => ({ x: w.x + w.d * w.v * t - 14, y: FLOOR - 32, w: 28, h: 32 }));
    for (const q of s.strikes) add(t => q.t + t >= q.warn - 0.04 && q.t + t < q.warn + q.live ? (q.kind === 'sky' ? { x: q.x - q.w / 2 - 4, y: 36, w: q.w + 8, h: 700 } : { x: q.x - 24, y: FLOOR - 44, w: 48, h: 44 }) : null);
    for (const q of s.puddles) add(t => q.t + t < q.life ? { x: q.x - 18, y: q.y - 9, w: 36, h: 9 } : null);
    if (b.sweeping !== undefined) { const h = b.hands[b.sweeping], d = b.spin; add(t => ({ x: h.x + d * 735 * t - 40, y: h.y - 30, w: 80, h: 64 })); }
    else if (b.spin && s.lane) { const left = s.lane.dur - s.lane.t, d = b.spin; add(t => t > left ? { x: (d > 0 ? 70 : W - 70) + d * 735 * (t - left) - 40, y: FLOOR - 64, w: 80, h: 64 } : null); }
    if (b.hands) for (const m of s.marks) if (m.r === 62) add(t => Math.abs(m.t + t - m.dur) < 0.08 ? { x: m.x - 66, y: m.y - 78, w: 132, h: 78 } : null);
    if (b.valves && b.mode !== 'flipped') { const v = b.mode === 'charge' ? b.vx : b.mode === 'stalk' ? b.vx : 0, left = s.lane ? s.lane.dur - s.lane.t : 9; for (const m of s.marks) if (m.r === 105) add(t => Math.abs(m.t + t - m.dur) < 0.12 ? { x: m.x - 106, y: FLOOR - 92, w: 212, h: 92 } : null); if (b.mode !== 'leap') add(t => ({ x: b.x + v * t + (b.mode === 'paw' && t > left ? b.dir * 540 * (t - left) : 0) - 98, y: b.y - 80, w: 196, h: 80 })); }
    if (b.head && b.mode !== 'down' && b.mode !== 'coil') { const q = b.path; if (q) { const left = q.dur - q.t, dur = 1.5 - b.phase * 0.12; add(t => { const u = (t - left) / dur; if (u < 0 || u > 1.3) return null; const x = (q.d > 0 ? -110 : W + 110) + q.d * (W + 260) * u; return { x: q.d > 0 ? x - 400 : x - 30, y: q.y - 56, w: 430, h: 112 }; }); } else add(() => ({ x: b.head.x - 34, y: b.head.y - 30, w: 68, h: 60 })); }
    return list;
  }
  // How long does this plan survive?
  function survive(s, nav, p, dir, jump, list) {
    let x = p.x, y = p.y, vx = p.vx, vy = p.vy, g = p.onGround; if (jump && g) { vy = -JUMP_V; g = false; }
    const dt = 1 / 40, solid = (a, b) => nav.solid[clamp(Math.floor(b / T), 0, 19) * COLS + clamp(Math.floor(a / T), 0, 31)];
    for (let k = 0; k < 40; k++) {
      const d = k < (jump ? 34 : 26) ? dir : 0; vx = d ? clamp(vx + d * ACCEL * dt, -MOVE, MOVE) : Math.abs(vx) < FRICTION * dt ? 0 : vx - Math.sign(vx) * FRICTION * dt; if (!jump && vy < -200) vy = -200; vy = Math.min(MAX_FALL, vy + GRAV * dt);
      let nx = x + vx * dt; const e = vx > 0 ? nx + PW : nx; if (solid(e, y + 2) || solid(e, y + PH / 2) || solid(e, y + PH - 2)) { nx = x; vx = 0; } x = nx; let ny = y + vy * dt;
      if (vy > 0 && (solid(x + 1, ny + PH) || solid(x + PW - 1, ny + PH))) { ny = Math.floor((ny + PH) / T) * T - PH; vy = 0; } else if (vy < 0 && (solid(x + 1, ny) || solid(x + PW - 1, ny))) { ny = y; vy = 0; } y = ny;
      const r = box({ x, y }); for (const f of list) { const q = f((k + 1) * dt); if (q && overlap(r, q)) return k * dt; }
    }
    return 1;
  }
  let bots = null, level = null, skill = true;
  window.bossBind = on => { skill = on; level = null; };
  function goals(s) {
    const b = s.boss, { fire, water } = s.level, at = (x, y) => [x * T + 18, y * T], G = { fire: null, water: null, act: Game.active };
    if (b.hands) {
      const need = b.mode === 'ice' ? 'fire' : 'water', o = s.orbs.find(q => !q.fly); G.fire = at(8, 12); G.water = at(23, 12); G[need] = o ? [o.x, o.y] : at(need === 'fire' ? 8 : 23, 12); G.act = need;
      if (b.mode === 'stone') { G.fire = G.water = [b.headX(), FLOOR]; G.stomp = b.slump > 0.8 ? b.headX() : null; G.act = Game.active; }
    } else if (b.valves) {
      G.fire = [b.x > W / 2 ? 330 : W - 330, FLOOR]; const across = (fire.x - W / 2) * (b.x - W / 2) < 0; G.water = at(across || s.solo ? 15.4 : 17.6, 10); const held = s.level.buttons.some(q => q.pressed); G.act = held && water.onGround && Math.abs(water.y + PH - 11 * T) < 4 ? 'fire' : 'water';
      if (b.mode === 'flipped') { G.water = b.valves.fire ? [b.valve('fire'), FLOOR] : at(15.4, 10); G.fire = [b.valves.water ? b.valve('water') : 330, FLOOR]; G.act = b.valves.water ? 'fire' : 'water'; }
    } else {
      G.fire = at(4, 16); G.water = at(27, 16); if (b.pads) { for (const q of b.pads) G[q.kind] = [q.x, q.y]; const f = b.pads.find(q => q.kind === 'fire'), w = b.pads.find(q => q.kind === 'water'); G.act = !f.on && !w.on ? Game.active : f.on ? 'water' : 'fire'; }
      if (b.path) { const low = b.path.y > 560; G.fire = low ? at(4, 16) : [6 * T, FLOOR]; G.water = low ? at(27, 16) : [26 * T, FLOOR]; if (b.path.y > 470 && b.path.y <= 560) { G.fire = [10 * T, FLOOR]; G.water = [22 * T, FLOOR]; } }
      if (b.mode === 'down') { G.fire = G.water = [b.fallX, FLOOR]; G.stomp = b.thud ? b.head.x : null; }
    }
    return G;
  }
  window.bossStep = s => {
    if (skill && s.boss && s.state === 'fight') {
      if (level !== s.level) { level = s.level; const nav = new ArcNav(level); bots = level.players.map(p => { const b = { p, nav, d: new ArcDriver(p, nav), out: {}, n: 0, plan: 0 }; const base = p.controls; p.controls = () => s.idle(p) || s.state !== 'fight' ? { l: 0, r: 0, j: 0, jp: 0 } : b.out; return b; }); }
      const G = goals(s), list = threats(s); if (s.solo && G.act !== Game.active && level[Game.active].onGround) Game.active = G.act;
      for (const b of bots) {
        const { p, nav, d } = b; if (s.idle(p)) { d.route = []; d.edge = null; d.air = -1; continue; } const goal = G[p.kind], cx = p.x + 13, node = nav.of(p); b.plan -= 1 / 120; let want;
        if (G.stomp && Math.abs(cx - G.stomp) < 66) want = { l: cx > G.stomp + 6 ? 1 : 0, r: cx < G.stomp - 6 ? 1 : 0, j: 1, jp: p.onGround ? 1 : 0 };
        else {
          if (goal && node !== null && !d.busy && (b.plan <= 0 || !d.edge)) { let best = null, bd = 1e9; const map = nav.explore(node); for (const n of map.cost.keys()) { const q = Math.hypot((n % COLS) * T + 18 - goal[0], ((Math.floor(n / COLS) + 1) * T - goal[1]) * 1.5); if (q < bd) { bd = q; best = n; } } d.go(best === node ? [] : map.route(best)); b.plan = 0.4; }
          d.step(1 / 120, s.t); want = d.out; if (!d.edge && !d.route.length && goal && Math.abs(goal[0] - cx) > 9 && Math.abs(goal[0] - cx) < 60) want = { l: goal[0] < cx ? 1 : 0, r: goal[0] > cx ? 1 : 0, j: 0, jp: 0 };
        }
        const dir = (want.r ? 1 : 0) - (want.l ? 1 : 0); let out = want;
        if (survive(s, nav, p, dir, !!want.j, list) < 0.55) { let bs = -1; for (const dd of [dir, 0, 1, -1]) for (const j of p.onGround ? [0, 1] : [want.j ? 1 : 0, 1]) { const v = survive(s, nav, p, dd, !!j, list) + (dd === dir ? 0.02 : 0) - (j ? 0.01 : 0); if (v > bs) { bs = v; out = { l: dd < 0 ? 1 : 0, r: dd > 0 ? 1 : 0, j, jp: j && p.onGround ? 1 : 0 }; } } d.route = []; d.edge = null; d.air = -1; b.plan = 0; }
        d.still = 0; b.out = out;
      }
    }
    s.update(1 / 120);
  };
  window.bossRun = (players, stage, on, full) => {
    const t = performance.now(); Arcade.start('guardians', full ? { players } : { players, stage }); const s = Arcade.session; bossBind(on); let n = 0;
    while (!Arcade.over && n++ < 120 * (full ? 900 : 420)) { bossStep(s); if (n % 37 === 0) s.draw(ctx, 1 / 60); if (!full && s.stage !== stage) break; }
    return { won: full ? s.splits.length === 3 : s.splits.length > 0, over: Arcade.over, phase: s.boss.phase, time: s.time, hits: s.stats.hits, used: s.used, splits: s.splits.map(x => Math.round(x)), ms: Math.round(performance.now() - t) };
  };
}
(async () => {
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : { channel: 'msedge' });
  try {
    const page = await browser.newPage({ viewport: { width: 1152, height: 720 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message)); await page.route(/^https:/, r => r.abort());
    await page.goto(pathToFileURL(path.join(__dirname, 'index.html')).href); await page.waitForTimeout(700);
    // Drive time by hand, silently.
    await page.evaluate(() => { Audio.tone = Audio.noise = () => {}; window.requestAnimationFrame = () => 0; window.realNow = () => performance.now(); });
    // The bots draw on Math.random as well as the match seed. Number the rounds and seed each one, so every run of this file plays the same games.
    await page.evaluate(() => {
      let state = 1, round = 0; const start = Arcade.start;
      Math.random = () => { state = (state + 0x6D2B79F5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      Arcade.start = function (...args) { state = Math.imul(++round, 0x9E3779B1); return start.apply(this, args); };
    });
    const snap = async name => { if (!shots) return; fs.mkdirSync(shots, { recursive: true }); await page.evaluate(() => { for (let i = 0; i < 4; i++) Arcade.frame(1 / 60); }); await page.screenshot({ path: path.join(shots, name + '.jpg'), type: 'jpeg', quality: 80 }); };
    if (only !== 'boss') {
      const nav = await page.evaluate(() => ArcClash.ARENAS.map((spec, i) => { Arcade.start('clash', { players: 'cpu', arena: i, seed: 1 }); const t = performance.now(), n = new ArcNav(Arcade.session.level), ms = performance.now() - t;
        const start = n.of({ onGround: true, x: spec.fire[0] * T + 5, y: (spec.fire[1] + 1) * T - PH, w: PW, h: PH }); const seen = n.explore(start).cost; const lost = [...n.nodes].filter(q => !seen.has(q)).map(q => [q % COLS, Math.floor(q / COLS)]);
        // every reached node must also be able to leave again
        const stuck = [...seen.keys()].filter(q => n.explore(q).cost.size < 30).length; return { arena: spec.name, nodes: n.nodes.size, reached: seen.size, lost, stuck, ms: Math.round(ms) }; }));
      for (const n of nav) { console.log(`nav ${n.arena}: ${n.reached}/${n.nodes} ledges, ${n.ms} ms${n.lost.length ? ' unreached ' + JSON.stringify(n.lost) : ''}`); assert.equal(n.stuck, 0); assert(n.reached > n.nodes * 0.85, n.arena + ' has unreachable ledges'); }
      const wins = { hi: 0, lo: 0 };
      for (let arena = 0; arena < 5; arena++) for (const [seed, tiers] of [[1, [4, 4]], [2, [4, 0]], [3, [0, 3]]]) {
        const r = await page.evaluate(([arena, seed, tiers]) => {
          Arcade.start('clash', { players: 'cpu', auto: true, arena, seed, tiers }); const s = Arcade.session; let guard = 0, far = [0, 0], spot = s.level.players.map(p => [p.x, p.y]), idle = [0, 0], worst = 0; const t = performance.now(); let shares = [];
          while (!s.sent && guard++ < 120 * 270) { s.update(1 / 120); if (guard % 97 === 0) s.draw(ctx, 1 / 60); if (s.phase === 'play') s.level.players.forEach((p, i) => { if (Math.hypot(p.x - spot[i][0], p.y - spot[i][1]) > 40) { spot[i] = [p.x, p.y]; idle[i] = 0; } else if (!(p.stun > 0) && !(p.ice > 0) && !(p.bot.rest > 0)) worst = Math.max(worst, idle[i] += 1 / 120); }); else idle = [0, 0]; }
          return { arena: s.spec.name, sent: !!s.sent, champ: s.champ, wins: s.wins, turf: s.shares.fire.map((f, i) => Math.round(f * 100) + '/' + Math.round(s.shares.water[i] * 100)), covered: s.shares.fire.map((f, i) => f + s.shares.water[i]), worst: +worst.toFixed(1), stomps: s.stats.fire.stomps + s.stats.water.stomps, picks: s.stats.fire.picks + s.stats.water.picks, shakes: s.bots.map(b => b.drive.unstuck), ms: Math.round(performance.now() - t) };
        }, [arena, seed, tiers]);
        console.log(`match ${r.arena} L${tiers[0] + 1}vL${tiers[1] + 1}: ${r.champ} ${r.wins.fire}-${r.wins.water} turf ${r.turf.join(' ')} still ${r.worst}s stomps ${r.stomps} picks ${r.picks} shakes ${r.shakes} (${r.ms} ms)`);
        assert(r.sent, 'match never finished'); assert(r.worst < 2.5, 'a bot got stuck'); assert(r.covered.every(c => c > 0.4), 'too little paint');
        if (tiers[0] !== tiers[1]) (r.champ === (tiers[0] > tiers[1] ? 'fire' : 'water')) ? wins.hi++ : wins.lo++;
      }
      console.log('stronger bot won', wins.hi, 'of', wins.hi + wins.lo); assert(wins.hi >= 8, 'difficulty levels do not separate');
      if (shots) for (let arena = 0; arena < 5; arena++) { await page.evaluate(a => { Arcade.start('clash', { players: 'cpu', auto: true, arena: a, seed: 5, tiers: [3, 3] }); document.querySelector('#toast').classList.remove('show'); for (let i = 0; i < 120 * (22 + a * 10); i++) Arcade.session.update(1 / 120); }, arena); await snap('clash-' + arena); }
      if (shots) { await page.evaluate(() => { const s = Arcade.session; while (s.phase !== 'count' || s.t < 3) s.update(1 / 120); }); await snap('clash-count'); await page.evaluate(() => { const s = Arcade.session; while (s.phase !== 'party' || s.t < 1.5) s.update(1 / 120); }); await snap('clash-party'); }
      const cost = await page.evaluate(() => { Arcade.start('clash', { players: 'cpu', auto: true, arena: 1, tiers: [3, 3] }); for (let i = 0; i < 4000; i++) Arcade.session.update(1 / 120); const t = performance.now(); for (let i = 0; i < 60; i++) Arcade.frame(1 / 60); return (performance.now() - t) / 60; });
      console.log('clash frame', cost.toFixed(1), 'ms (software rendering)');
      // Both seats, restart, quit, and the result card.
      const flow = await page.evaluate(() => {
        const out = {}; Arcade.start('clash', { players: 'versus', seed: 4 }); let s = Arcade.session; for (let i = 0; i < 480; i++) s.update(1 / 120);
        const [f, w] = s.level.players, x = [f.x, w.x]; Input.down = { ArrowRight: true, KeyA: true }; for (let i = 0; i < 60; i++) s.update(1 / 120); out.moved = [f.x > x[0] + 40, w.x < x[1] - 40]; Input.down = {};
        w.guard = 0; w.stun = 0; f.x = w.x; f.y = w.y - 60; f.vy = 200; f.onGround = false; for (let i = 0; i < 40; i++) s.update(1 / 120); out.stunned = w.stun > 0;
        Arcade.togglePause(); out.paused = Arcade.paused; const left = s.left; Arcade.frame(0.05); out.held = s.left === left; Arcade.togglePause();
        while (!s.sent) s.update(1 / 120); out.over = Arcade.over; $('btnArcAgain').click(); out.again = Arcade.session !== s && !Arcade.over; Arcade.open(); out.clean = !Arcade.session && !document.body.classList.contains('arc-onepad');
        Arcade.start('clash', { players: 'cpu', seed: 9 }); s = Arcade.session; for (let i = 0; i < 480; i++) s.update(1 / 120); const px = s.level.fire.x; Input.down = { KeyD: true }; for (let i = 0; i < 50; i++) s.update(1 / 120); out.anyKeys = s.level.fire.x > px + 30; Input.down = {}; const tier = s.tier; while (!s.sent) s.update(1 / 120); out.idleLoses = s.champ === 'water'; out.eased = Save.data.arcade.clashTier <= tier; Arcade.open(); return out;
      });
      console.log(JSON.stringify(flow)); assert.deepEqual(flow.moved, [true, true]); for (const k of ['stunned', 'paused', 'held', 'over', 'again', 'clean', 'anyKeys', 'idleLoses', 'eased']) assert(flow[k], 'clash ' + k);
    }
    if (only !== 'clash') {
      await page.evaluate(installBossBot);
      for (const players of ['coop', 'solo']) for (let stage = 0; stage < 3; stage++) {
        let wins = 0; for (let n = 0; n < 3; n++) { const r = await page.evaluate(([players, stage]) => bossRun(players, stage, true), [players, stage]); if (r.won) wins++; console.log(`guardian ${stage + 1} ${players}: ${r.won ? 'felled' : 'LOST in phase ' + (r.phase + 1)} in ${r.time.toFixed(0)}s, ${r.hits} hits, ${r.used} revivals (${r.ms} ms)`); }
        assert(wins >= 2, 'competent bot must beat guardian ' + (stage + 1) + ' ' + players);
        const idle = await page.evaluate(([players, stage]) => bossRun(players, stage, false), [players, stage]); console.log(`   idle player: ${idle.won ? 'WON' : 'loses'} after ${idle.time.toFixed(0)}s`); assert(!idle.won && idle.over, 'idle player must lose');
      }
      const rush = await page.evaluate(() => { let r; for (let i = 0; i < 4; i++) { r = bossRun('coop', 0, true, true); if (r.won) break; } return { ...r, saved: Save.data.arcade['guardians:coop'] }; }); console.log('full gauntlet', JSON.stringify(rush)); assert(rush.won && rush.saved && rush.saved.score > 60);
      const flow = await page.evaluate(() => { const out = {}; $('btnArcAgain').click(); out.again = !!Arcade.session && !Arcade.over; for (let i = 0; i < 500; i++) Arcade.session.update(1 / 120); Arcade.togglePause(); const t = Arcade.session.time; Arcade.frame(0.05); out.held = Arcade.session.time === t; Arcade.togglePause(); const old = Arcade.session; Arcade.open(); out.clean = !Arcade.session && old.boss === null && Game.level === null; Game.setSeason(1); Game.startLevel(0); for (let i = 0; i < 60; i++) Game.level.update(1 / 120); Render.frame(Game.level, 1 / 60); out.campaign = Game.state === 'play' && !Game.level.fire.dead; return out; });
      console.log(JSON.stringify(flow)); for (const k in flow) assert(flow[k], 'guardians ' + k);
      const cost = await page.evaluate(() => [0, 1, 2].map(stage => { Arcade.start('guardians', { players: 'coop', stage }); for (let i = 0; i < 900; i++) Arcade.session.update(1 / 120); const t = performance.now(); for (let i = 0; i < 60; i++) { Arcade.session.draw(ctx, 1 / 60); } return +((performance.now() - t) / 60).toFixed(1); })); console.log('guardian frames', cost, 'ms');
      if (shots) for (let stage = 0; stage < 3; stage++) for (const [name, stop] of [['intro', 's.t > 1.4'], ['fight', 's.time > 9 && (s.waves.length || s.strikes.some(q => q.t < q.warn) || s.boss.path || s.lane)'], ['weak', "['stone','flipped','down'].includes(s.boss.mode) && s.boss.t && (s.boss.roll > .95 || s.boss.slump > .95 || s.boss.thud)"], ['late', 's.boss.phase === 2 && s.split > 40 && (s.shots.length > 1 || s.strikes.length > 2)'], ['dead', "s.state === 'won' && s.t > 1.2"]]) { await page.evaluate(([stage, stop, name]) => { if (name === 'intro') { Arcade.start('guardians', { players: 'coop', stage }); bossBind(true); } const s = Arcade.session, f = new Function('s', 'return ' + stop); s.sparks = 2; let n = 0; while (!f(s) && n++ < 120 * 240 && !Arcade.over) bossStep(s); Fx.power = Fx.flashA = 0; }, [stage, stop, name]); await snap('boss-' + stage + '-' + name); }
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => { for (const [id, players] of [['clash', 'cpu'], ['guardians', 'solo']]) for (let stage = 0; stage < 3; stage++) { Arcade.start(id, { players, stage, arena: stage + 2, seed: 2 }); for (let i = 0; i < 1500; i++) { Arcade.session.update(1 / 120); if (i % 60 === 0) Arcade.session.draw(ctx, 1 / 60); } } Arcade.open(); });
    assert.deepEqual(errors, []); console.log('PASS arcade versus checks');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
