// Fast pure-Node.js real-physics verifier for all 60 Season 2 levels.
// Extracts the exact physics engine from ember-tide.html and replays full co-op and solo routes
// from qa-season2-routes.js — verifying every level collects all crystals (including white),
// reaches both doors simultaneously with 0 deaths, and finishes under par.
// Usage:
//   node qa-season2.cjs          verify all defined levels & routes
//   node qa-season2.cjs 7        verify just level 7
//   node qa-season2.cjs 1-15     verify range 1..15
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, 'ember-tide.html'), 'utf8');
const s2Src = fs.readFileSync(path.join(__dirname, 'season2-levels.js'), 'utf8');
const routesPath = path.join(__dirname, 'qa-season2-routes.js');
const routesSrc = fs.existsSync(routesPath) ? fs.readFileSync(routesPath, 'utf8') : '[]';

// Extract constants + Level + Platform + Pulley + Player from ember-tide.html
const mConst = html.indexOf('const T = 36');
const mConstEnd = html.indexOf('const $ = id');
const mPhys = html.indexOf('/* ------------------------- physics constants');
const mRender = html.indexOf('/* ------------------------- rendering');
if (mConst < 0 || mPhys < 0 || mRender < 0) throw new Error('Could not locate engine sections in ember-tide.html');

const engineCode = [
  html.slice(mConst, mConstEnd),
  'const Audio = { init(){}, resume(){}, jump(){}, land(){}, gem(){}, lever(){}, button(){}, door(){}, die(){}, win(){}, swap(){}, spring(){}, bridge(){}, click(){} };',
  'const UI = { toast(){}, hud(){}, show(){}, hideAll(){} };',
  'const Game = { solo: false, active: "fire", season: 2, level: null, state: "play", fairySel: 0, fairyDrag: null, startLevel(){}, levelComplete(){} };',
  'const Input = { down: {}, pressed: {}, flush(){ this.pressed = {}; } };',
  html.slice(mPhys, html.indexOf('/* ------------------------- input')),
  html.slice(html.indexOf('/* ------------------------- level runtime'), mRender),
  // Also apply Platform.prototype.carry safety wrapper from player-experience.js (pinning protection)
  fs.readFileSync(path.join(__dirname, 'player-experience.js'), 'utf8').match(/const carryPlatform[\s\S]*?^\};/m)[0],
  s2Src,
  'globalThis.__engine = { T, COLS, ROWS, W, H, Level, Platform, Pulley, Player, Input, Game, SEASON2_LEVELS };'
].join('\n');

const ctx = vm.createContext({ Math, Object, Array, Set, Map, Number, String, Boolean, Error, console, setTimeout: () => {}, clearTimeout: () => {} });
vm.runInContext(engineCode, ctx);
const { T, COLS, ROWS, Level, Input, Game, SEASON2_LEVELS } = ctx.__engine;

// Structural validation on all Season 2 levels
const seenNames = new Set();
for (let i = 0; i < SEASON2_LEVELS.length; i++) {
  const d = SEASON2_LEVELS[i];
  const tag = `S2 Level ${i + 1} (${d.name})`;
  if (seenNames.has(d.name)) throw new Error(`${tag}: duplicate name`);
  seenNames.add(d.name);
  if (d.map.length !== ROWS) throw new Error(`${tag}: height ${d.map.length} !== ${ROWS}`);
  for (let r = 0; r < ROWS; r++) {
    const row = d.map[r];
    if (row.length !== COLS) throw new Error(`${tag}: row ${r} width ${row.length} !== ${COLS}`);
    if (!/^[#.xiL~GFWfwrb*]+$/.test(row)) throw new Error(`${tag}: invalid char in row ${r}: ${row}`);
  }
  const flat = d.map.join('');
  for (const c of 'FWfw') if (flat.split(c).length - 1 !== 1) throw new Error(`${tag}: must have exactly one '${c}'`);
  if (!(d.par > 0 && d.hint)) throw new Error(`${tag}: par and hint required`);
  // Verify every trigger target id (including A&B parts) has a matching source trigger
  const sources = new Set(d.ents.filter(e => ['button', 'lever', 'timer', 'sensor', 'ring'].includes(e.t)).map(e => e.id));
  for (const e of d.ents) {
    if (['plat', 'fan', 'mirror', 'frost', 'emitter', 'spring', 'bridge', 'belt'].includes(e.t) && e.id) {
      for (const part of e.id.split(/[&|]/)) {
        if (!sources.has(part)) throw new Error(`${tag}: ${e.t} references missing trigger '${part}' (from '${e.id}')`);
      }
    }
  }
  // Safe idle spawn check (180 substeps = 1.5s)
  const lv = new Level(d, i);
  Game.level = lv; Input.down = {}; Input.flush();
  for (let k = 0; k < 180; k++) { lv.update(1 / 120); Input.flush(); }
  const inWall = p => {
    for (let y = Math.floor((p.y + 0.1) / T); y <= Math.floor((p.y + p.h - 0.1) / T); y++)
      for (let x = Math.floor((p.x + 0.1) / T); x <= Math.floor((p.x + p.w - 0.1) / T); x++)
        if (lv.solid(x, y)) return true;
    return false;
  };
  if (lv.players.some(p => p.dead || inWall(p))) throw new Error(`${tag}: unsafe idle spawn!`);
}
console.log(`Structure & idle-spawn OK for ${SEASON2_LEVELS.length} Season 2 level(s).`);

// Parse filter arg
let minL = 1, maxL = SEASON2_LEVELS.length;
if (process.argv[2]) {
  if (process.argv[2].includes('-')) { const [a, b] = process.argv[2].split('-').map(Number); minL = a; maxL = b; }
  else { minL = maxL = Number(process.argv[2]); }
}

// Route DSL (mirrors qa-bonus-levels.cjs + extras for springs/belts/bridges)
let level = null;
const KEYS = { fire: ['ArrowLeft', 'ArrowRight', 'ArrowUp'], water: ['KeyA', 'KeyD', 'KeyW'] };
function pos() {
  return level.players.map(p => `${p.kind}(${((p.x + p.w / 2) / T).toFixed(2)},${((p.y + p.h) / T).toFixed(2)})`).join(' ') + ` t=${level.time.toFixed(1)}`;
}
function tick(actions) {
  if (Game.solo && actions) {
    if (actions.fire && actions.water) throw new Error('Simultaneous movement in solo route');
    const next = actions.fire ? 'fire' : actions.water ? 'water' : Game.active;
    if (Game.active !== next) {
      Game.active = next;
      wait(12); // Allow 200 ms with no inputs for a solo handoff.
    }
  }
  Input.down = {}; Input.pressed = {};
  for (const kind of ['fire', 'water']) {
    const c = actions && actions[kind]; if (!c) continue;
    const k = KEYS[kind];
    if (c.dir > 0) Input.down[k[1]] = true; else if (c.dir < 0) Input.down[k[0]] = true;
    if (c.jump) { Input.down[k[2]] = true; if (level[kind].onGround) Input.pressed[k[2]] = true; }
  }
  level.update(1 / 120); Input.flush();
  level.update(1 / 120); Input.flush();
  if (level.deaths > 0) throw new Error('DEATH at ' + pos());
}
function wait(n = 60, actions) { for (let i = 0; i < n; i++) { if (level.done) return; tick(actions); } }
function until(test, limit = 3600, actions) {
  for (let i = 0; i < limit; i++) { if (level.done || test()) return; tick(actions); }
  const bxs = level.boxes.map((b, i) => `b${i}(${((b.x+b.w/2)/T).toFixed(1)},${((b.y+b.h)/T).toFixed(1)})`).join(' ');
  const st = Object.keys(level.states).join(',');
  throw new Error(`until timed out [${st}] ${bxs} ${pos()}`);
}
function feet(k) { return (level[k].y + level[k].h) / T; }
function cx(k) { return (level[k].x + level[k].w / 2) / T; }
function go(kind, x, o = {}) {
  const { jump = false, feet: f, limit = 1500, tol = 5, other = null } = o;
  const p = level[kind], target = x * T;
  for (let i = 0; i < limit; i++) {
    if (level.done) return;
    const d = target - (p.x + p.w / 2);
    if (Math.abs(d) < tol && (f === undefined || Math.abs((p.y + p.h) / T - f) < 0.15) && p.onGround) {
      wait(6, other ? { [other.kind]: other } : null); return;
    }
    const a = { [kind]: { dir: Math.abs(d) < 3 ? 0 : Math.sign(d), jump } };
    if (other) a[other.kind] = other;
    tick(a);
  }
  throw new Error(`${kind} cannot reach ${x}${f !== undefined ? '@' + f : ''}; ${pos()}`);
}
function goBoth(xf, xw, o = {}) {
  const { jump = false, jumpF, jumpW, ff, fw, limit = 1800 } = o;
  for (let i = 0; i < limit; i++) {
    if (level.done) return;
    const a = {}; let done = true;
    for (const [kind, x, f, j] of [['fire', xf, ff, jumpF === undefined ? jump : jumpF], ['water', xw, fw, jumpW === undefined ? jump : jumpW]]) {
      if (x === undefined || x === null) { a[kind] = { dir: 0 }; continue; }
      const p = level[kind], d = x * T - (p.x + p.w / 2);
      const at = Math.abs(d) < 5 && (f === undefined || Math.abs((p.y + p.h) / T - f) < 0.15) && p.onGround;
      if (!at) done = false;
      a[kind] = { dir: at || Math.abs(d) < 3 ? 0 : Math.sign(d), jump: at ? false : j };
    }
    if (done) { wait(6); return; }
    tick(a);
  }
  throw new Error('goBoth timed out; ' + pos());
}
function hop(kind, dir, n, o = {}) {
  const { hold = n, other = null } = o;
  for (let i = 0; i < n; i++) {
    if (level.done) return;
    const a = { [kind]: { dir, jump: i < hold } };
    if (other) a[other.kind] = other;
    tick(a);
  }
}
function springTo(kind, springX, landX, landFeet, o = {}) {
  // Walk onto spring at springX until launched upward, ascend clear of landFeet, then steer toward landX
  const { limit = 600, other = null } = o;
  const p = level[kind], sx = springX * T, target = landX * T;
  let launched = false;
  for (let i = 0; i < 400; i++) {
    if (level.done) return;
    if (p.vy < -550) { launched = true; break; }
    const d = sx - (p.x + p.w / 2);
    const a = { [kind]: { dir: Math.abs(d) < 2 ? 0 : Math.sign(d), jump: false } };
    if (other) a[other.kind] = other;
    tick(a);
  }
  if (!launched) throw new Error(`${kind} never launched on spring@${springX}; ${pos()}`);
  let cleared = false;
  for (let i = 0; i < limit; i++) {
    if (level.done) return;
    if ((p.y + p.h) / T <= landFeet - 0.15) cleared = true;
    const d = target - (p.x + p.w / 2);
    if (p.onGround && Math.abs((p.y + p.h) / T - landFeet) < 0.25 && Math.abs(d) < 28) {
      go(kind, landX, { feet: landFeet, limit: 300, other });
      return;
    }
    const dir = cleared ? (Math.abs(d) < 4 ? 0 : Math.sign(d)) : 0;
    const a = { [kind]: { dir, jump: false } };
    if (other) a[other.kind] = other;
    tick(a);
  }
  throw new Error(`${kind} springTo(${springX}->${landX}@${landFeet}) failed; ${pos()}`);
}
function fanTo(kind, fanX, landX, landFeet, o = {}) {
  const { limit = 800, other = null } = o;
  const p = level[kind], fx = fanX * T, target = landX * T;
  let cleared = false;
  for (let i = 0; i < limit; i++) {
    if (level.done) return;
    if ((p.y + p.h) / T <= landFeet - 0.25) cleared = true;
    const d = target - (p.x + p.w / 2);
    if (cleared && p.onGround && Math.abs((p.y + p.h) / T - landFeet) < 0.25 && Math.abs(d) < 28) {
      go(kind, landX, { feet: landFeet, limit: 300, other });
      return;
    }
    const goalX = cleared ? target : fx;
    const gd = goalX - (p.x + p.w / 2);
    const a = { [kind]: { dir: Math.abs(gd) < 4 ? 0 : Math.sign(gd), jump: false } };
    if (other) a[other.kind] = other;
    tick(a);
  }
  throw new Error(`${kind} fanTo(${fanX}->${landX}@${landFeet}) failed; ${pos()}`);
}
function ferry(kind, platIdx, landX, o = {}) {
  const { limit = 2400, other = null } = o;
  const p = level[kind], s = level.plats[platIdx];
  const fromLeft = (p.x + p.w / 2) < (s.ax + s.bx + s.w) / 2;
  const startEdge = fromLeft ? s.ax : s.bx;
  const endEdge = fromLeft ? s.bx : s.ax;
  until(() => Math.abs(s.x - startEdge) < 12, 1600, other ? { [other.kind]: other } : null);
  for (let i = 0; i < 160; i++) {
    if (level.restingOn(p, s)) break;
    const d = (s.x + s.w / 2) - (p.x + p.w / 2);
    const a = { [kind]: { dir: Math.sign(d), jump: false } };
    if (other) a[other.kind] = other;
    tick(a);
  }
  for (let i = 0; i < limit; i++) {
    if (level.done) return;
    if (Math.abs(s.x - endEdge) < 14) { go(kind, landX, { other, limit: 400 }); return; }
    const fd = (s.x + s.w / 2) - (p.x + p.w / 2);
    const a = { [kind]: { dir: Math.abs(fd) > 8 ? Math.sign(fd) : 0, jump: false } };
    if (other) a[other.kind] = other;
    tick(a);
  }
  throw new Error(`${kind} ferry(${platIdx}->${landX}) timed out; ${pos()}`);
}
function pushBox(kind, boxIdx, targetX, o = {}) {
  const { limit = 1600, tol = 5, other = null } = o;
  const b = level.boxes[boxIdx], p = level[kind];
  for (let i = 0; i < limit; i++) {
    if (level.done) return;
    const bcx = b.x + b.w / 2, d = targetX * T - bcx;
    if (Math.abs(d) < tol) { wait(6, other ? { [other.kind]: other } : null); return; }
    const dir = Math.sign(d);
    const desiredP = dir > 0 ? b.x - p.w / 2 - 2 : b.x + b.w + p.w / 2 + 2;
    const pd = desiredP - (p.x + p.w / 2);
    const a = { [kind]: { dir: Math.abs(pd) > 36 ? Math.sign(pd) : dir, jump: false } };
    if (other) a[other.kind] = other;
    tick(a);
  }
  throw new Error(`pushBox(${kind}, ${boxIdx} -> ${targetX}) failed; box=${((b.x+b.w/2)/T).toFixed(2)},${((b.y+b.h)/T).toFixed(2)} ${pos()}`);
}
function ride(kind, x, f, o = {}) {
  const { limit = 4200, other = null } = o;
  const p = level[kind];
  const lift = level.plats.find(s => x * T >= s.x - 2 && x * T <= s.x + s.w + 2 && (s.auto || s.pulley || s.by !== s.ay));
  if (lift && !level.restingOn(p, lift)) {
    const fl = (p.y + p.h) / T;
    go(kind, p.x + p.w / 2 < lift.x ? lift.x / T - 0.8 : (lift.x + lift.w) / T + 0.8, { other });
    until(() => Math.abs(lift.y / T - fl) < 0.25, 2400, other ? { [other.kind]: other } : null);
    go(kind, x, { jump: true, other });
  }
  for (let i = 0; i < limit; i++) {
    if (level.done) return;
    if (Math.abs((p.y + p.h) / T - f) < 0.16 && p.onGround) return;
    tick(other ? { [other.kind]: other } : null);
  }
  throw new Error(`${kind} lift to ${f} timed out; ${pos()}`);
}
function portal(kind, i, o = {}) {
  const p = level[kind], pt = level.portals[i], dir = Math.sign(pt.cx - (p.x + p.w / 2)) || 1;
  for (let n = 0; n < (o.limit || 900); n++) {
    if (p.portalLock === pt.to) { wait(4); return; }
    const a = { [kind]: { dir, jump: !!o.jump } };
    if (o.other) a[o.other.kind] = o.other;
    tick(a);
  }
  throw new Error(`${kind} never went through portal ${i}; ${pos()}`);
}
function fairy(i, x, y) { const f = level.fairies[i]; f.tx = x * T; f.ty = y * T; }
function fairyAt(i, limit = 1800) { const f = level.fairies[i]; until(() => Math.hypot(f.x - f.tx, f.y - f.ty) < 1.5, limit); }
function boxAt(i) { const b = level.boxes[i]; return { x: (b.x + b.w / 2) / T, y: (b.y + b.h) / T }; }
function plat(i) { return level.plats[i]; }
function lit(id) { return level.trigger(id); }

const routes = eval(routesSrc);
if (!Array.isArray(routes) || routes.length !== SEASON2_LEVELS.length ||
    !Array.from(routes).every(route => typeof route === 'function')) {
  throw new Error('Every defined Season 2 level needs exactly one playable route.');
}
// Difficulty is not only a shrinking par: the median number of mandatory branch
// seals must step up across the four published realms. Both colored gems stay optional.
const sealsIn = def => def.map.join('').split('*').length - 1;
const bandMedians = [0, 1, 2, 3].map(realm => {
  const band = SEASON2_LEVELS.slice(realm * 15, (realm + 1) * 15).map(sealsIn).sort((a, b) => a - b);
  if (band.length !== 15) throw new Error('Missing an authored realm stage');
  return band[7];
});
if (bandMedians[0] !== 0 || bandMedians.some((m, i) => m < [0, 2, 3, 4][i]))
  throw new Error('Mandatory seals do not follow the teaching-to-mastery curve: ' + bandMedians.join(','));

// Isolate the door rule: both heroes start at their own open-floor exit. The first
// seal of a two-seal puzzle must NOT finish the stage, but the final seal must.
{
  const map = Array.from({ length: 20 }, (_, i) => i === 0 || i === 19 ? '#'.repeat(32) : '#' + '.'.repeat(30) + '#');
  const row = map[18].split(''); row[9] = 'f'; row[10] = 'F'; row[21] = 'w'; row[22] = 'W'; map[18] = row.join('');
  const crystals = map[17].split(''); crystals[2] = '*'; crystals[5] = '*'; map[17] = crystals.join('');
  const probe = new Level({ name: 'Two-seal door fixture', map, ents: [], hint: '', par: 60 }, 0);
  Game.level = probe; Input.down = {}; Input.flush();
  probe.gems[0].got = true;
  for (let t = 0; t < 60; t++) { probe.update(1 / 120); Input.flush(); }
  if (probe.done || probe.doors.some(door => door.occupied)) throw new Error('The first seal unlocked a multi-seal door');
  probe.gems[1].got = true;
  for (let t = 0; t < 6 && !probe.done; t++) { probe.update(1 / 120); Input.flush(); }
  if (!probe.done) throw new Error('The last seal did not unlock the waiting exits');
}

const clearTimes = [];
let passed = 0, failed = 0;
for (let i = minL - 1; i < Math.min(maxL, SEASON2_LEVELS.length, routes.length); i++) {
  const d = SEASON2_LEVELS[i];
  const times = [];
  for (const solo of [false, true]) {
    level = new Level(d, i); Game.level = level; Game.solo = solo; Game.active = 'fire';
    try {
      wait(4);
      routes[i]();
      wait(8);
      if (!level.done) throw new Error('doors not both occupied; ' + pos());
      const missed = level.gems.filter(g => !g.got);
      if (missed.length) throw new Error(`missed ${missed.length} crystal(s): ` + missed.map(g => `${g.kind}(${(g.x/T).toFixed(1)},${(g.y/T).toFixed(1)})`).join(', '));
      if (!(level.time <= d.par)) throw new Error(`over par: ${level.time.toFixed(1)}s / ${d.par}s`);
      times.push(level.time);
    } catch (err) {
      console.error(`FAIL S2-${i + 1} ${d.name} (${solo ? 'solo' : 'co-op'}): ${err.message}`);
    }
  }
  if (times.length !== 2) { failed++; continue; }
  clearTimes.push(times[0]);
  console.log(`PASS S2-${i + 1} ${d.name}: all ${level.gems.length} crystals, both exits, 0 deaths, co-op ${times[0].toFixed(1)}s / solo ${times[1].toFixed(1)}s / par ${d.par}s`);
  passed++;
}
if (!process.argv[2] && !failed) {
  // Circuit count is a structural proxy, not a claim that every switch is
  // mandatory or that every child takes longer than on the preceding level.
  const controls = [], medians = [];
  for (let start = 0; start < 60; start += 10) {
    const band = SEASON2_LEVELS.slice(start, start + 10);
    const counts = band.map(d => new Set(d.ents.filter(e => /^(button|lever|timer|ring|sensor)$/.test(e.t)).map(e => e.id)).size);
    controls.push(counts.reduce((a, b) => a + b, 0) / band.length);
    const times = clearTimes.slice(start, start + 10).sort((a, b) => a - b);
    medians.push((times[4] + times[5]) / 2);
  }
  if (controls.some((n, i) => i > 0 && n <= controls[i - 1])) throw new Error('Flat circuit progression: ' + controls.join('/'));
  if (medians[5] < medians[0] * 1.75) throw new Error('Final ten routes are too short relative to the opening ten.');
  console.log('Per ten levels: mean control IDs ' + controls.join('/') + '; median co-op clear (s) ' + medians.map(t => t.toFixed(1)).join('/'));
  // Counterfactual replays, not shortcuts used by the positive solution: each
  // named control is removed from a fresh test-only level; the same known-good
  // route must then stop instead of walking through a nominal puzzle gate.
  const locks = [
    [11, 'lever', 'H11'], [18, 'lever', 'P18'], [19, 'lever', 'A19'],
    [20, 'lever', 'MB20'], [25, 'lever', 'F25'], [27, 'lever', 'F27'],
    [30, 'lever', 'K30B'], [31, 'lever', 'M31'], [31, 'lever', 'W31'],
    [33, 'button', 'C33'], [35, 'lever', 'W35'], [36, 'lever', 'W36'],
    [37, 'lever', 'W37'], [39, 'lever', 'F39'], [40, 'lever', 'R40'],
    [41, 'button', 'W41'], [42, 'lever', 'F42'], [43, 'lever', 'W43'],
    [44, 'lever', 'G44B'], [45, 'lever', 'C45'], [46, 'lever', 'F46'],
    [47, 'lever', 'S47'], [48, 'ring', 'U48'], [49, 'ring', 'C49'],
    [50, 'ring', 'TW50'], [51, 'ring', 'C51'], [52, 'ring', 'P52'],
    [53, 'lever', 'C53'], [54, 'timer', 'V54'], [55, 'lever', 'D55'],
    [55, 'ring', 'E55'], [56, 'lever', 'G56'], [57, 'ring', 'U57W'],
    [57, 'lever', 'C57'], [58, 'ring', 'L58'], [59, 'ring', 'C59'],
    [59, 'ring', 'D59'], [60, 'ring', 'F60C'], [60, 'button', 'P60'],
    [60, 'button', 'W60'], [60, 'ring', 'W60R']
  ];
  for (const [n, t, id] of locks) {
    const d = SEASON2_LEVELS[n - 1];
    const ents = d.ents.filter(e => e.t !== t || e.id !== id);
    if (ents.length !== d.ents.length - 1) throw new Error('Lost negative-control fixture: ' + id);
    level = new Level({ ...d, ents }, n - 1); Game.level = level; Game.solo = false; Game.active = 'fire';
    try { wait(4); routes[n - 1](); wait(8); }
    catch (err) {
      if (!/DEATH|timed out|cannot reach|never launched|failed|never went/.test(err.message)) throw err;
    }
    if (level.done) throw new Error('S2-' + n + ' still clears the verified path without ' + id);
  }
  console.log('Progression checks: seals ' + bandMedians.join('/') + '; ' + locks.length + '/' + locks.length + ' disabled puzzle controls block their reference route.');
}
console.log(`\nSummary: ${passed} passed, ${failed} failed (of ${SEASON2_LEVELS.length} levels defined).`);
if (failed > 0) process.exitCode = 1;
