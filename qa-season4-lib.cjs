// Headless Season 4 engine for Node: the shipped physics, plus state snapshots and a movement planner.
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const html = read('ember-tide.html');
const at = s => { const i = html.indexOf(s); if (i < 0) throw Error('Missing engine marker: ' + s); return i; };

const code = [
  html.slice(at('const T = 36'), at('const $ = id')),
  'const Audio = new Proxy({}, { get: () => () => {} });',
  'const UI = { toast(){}, hud(){}, show(){}, hideAll(){} };',
  'const Game = { solo: false, active: "fire", season: 4, level: null, state: "play", fairySel: 0, fairyDrag: null, startLevel(){}, levelComplete(){} };',
  'const Input = { down: {}, pressed: {}, flush(){ this.pressed = {}; } };',
  html.slice(at('/* ------------------------- physics constants'), at('/* ------------------------- input')),
  html.slice(at('/* ------------------------- level runtime'), at('/* ------------------------- rendering')),
  read('player-experience.js').match(/const carryPlatform[\s\S]*?^\};/m)[0],
  read('season4-mechanics.js'),
  // sparks and dust have no bearing on play; dropping them keeps the search quick
  'Level.prototype.burst = Level.prototype.spawnAmbient = Level.prototype.updateParticles = () => {};',
  read('season4-levels.js'),
  'globalThis.__engine = { T, COLS, ROWS, Level, Player, Input, Game, STORM, overlap, SEASON4_LEVELS };'
].join('\n');
const ctx = vm.createContext({ console, setTimeout: () => {}, clearTimeout: () => {} });
vm.runInContext(code, ctx, { filename: 'season4-engine' });
const engine = ctx.__engine;
const { T, Level, Input, Game } = engine;
const STEP = 1 / 120;
const KEYS = { fire: ['ArrowLeft', 'ArrowRight', 'ArrowUp'], water: ['KeyA', 'KeyD', 'KeyW'] };

function open(i, def = engine.SEASON4_LEVELS[i]) {
  Game.season = 4; Game.state = 'play'; Game.solo = false; Input.down = {}; Input.flush();
  const lv = new Level(def, i); Game.level = lv; lv.particles = { length: 0, push() {} };
  return lv;
}

/* ---- snapshots: copy every primitive/reference field of every body and mechanism ---- */
const LISTS = ['players', 'boxes', 'plats', 'gems', 'doors', 'levers', 'buttons', 'timers', 'crumbles', 'fans', 'pulleys', 'bridges', 'belts', 'springs', 'mirrors', 'sensors', 'emitters', 'frosts',
  'thorns', 'bulbs', 'plants', 'braziers', 'iceblocks', 'basins', 'crusts', 'kettles', 'rods', 'coils'];
const plain = o => { const c = {}; for (const k in o) { const v = o[k]; if (typeof v !== 'function') c[k] = k === 'near' && typeof v === 'object' ? { ...v } : v; } return c; };
function save(lv) {
  return { lists: LISTS.map(k => lv[k].map(plain)), grid: lv.grid.map(r => r.join('')), liquids: lv.liquids.slice(), states: lv.states,
    crusts: lv.crusts.map(k => k.cells.map(c => ({ ...c }))), time: lv.time, done: lv.done, deaths: lv.deaths, dying: lv.dying };
}
function load(lv, s) {
  LISTS.forEach((k, i) => lv[k].forEach((o, j) => { const c = s.lists[i][j]; for (const f in c) { const d = Object.getOwnPropertyDescriptor(o, f); if (!d || d.writable) o[f] = f === 'near' && typeof c[f] === 'object' ? { ...c[f] } : c[f]; } }));
  s.grid.forEach((r, y) => { const row = lv.grid[y]; for (let x = 0; x < r.length; x++) row[x] = r[x]; });
  lv.liquids.length = 0; for (const l of s.liquids) lv.liquids.push(l);
  lv.crusts.forEach((k, i) => k.cells.forEach((c, j) => Object.assign(c, s.crusts[i][j])));
  lv.states = s.states; lv.time = s.time; lv.done = s.done; lv.deaths = s.deaths; lv.dying = s.dying;
}
// What the room looks like, ignoring where the heroes stand.
const world = lv => lv.thorns.map(c => c.state).join('') + '|' + lv.plants.map(p => +p.on).join('') + lv.braziers.map(b => +b.on).join('') + lv.levers.map(l => l.state).join('') +
  '|' + lv.kettles.map(k => (k.full ? 'f' : '') + Math.ceil(k.boil)).join() + '|' + lv.iceblocks.map(b => +b.melted).join('') + lv.basins.map(b => b.level).join() + '|' + lv.crusts.map(k => k.cells.map(c => +c.hard).join('')).join() +
  '|' + lv.boxes.map(b => Math.round(b.x / 12) + ',' + Math.round(b.y / 12)).join(';') + '|' + lv.plats.map(p => Math.round(p.x / 18) + ',' + Math.round(p.y / 18)).join(';') + '|' + lv.gems.map(g => +g.got).join('') + lv.timers.map(t => Math.ceil(t.left)).join();

function tick(lv, actions) {
  Input.down = {}; Input.pressed = {};
  for (const kind of ['fire', 'water']) {
    const c = actions && actions[kind]; if (!c) continue;
    const k = KEYS[kind];
    if (c.dir > 0) Input.down[k[1]] = true; else if (c.dir < 0) Input.down[k[0]] = true;
    if (c.jump) { Input.down[k[2]] = true; if (lv[kind].onGround) Input.pressed[k[2]] = true; }
  }
  lv.update(STEP); Input.flush(); lv.update(STEP); Input.flush();
}

/* ---- planner: breadth-first over real moves from standing positions ----
   Each move is a list of [dir, jump, ticks]; afterwards the hero coasts until standing (or hovering in steam). */
const MOVES = [];
for (const d of [-1, 1]) {
  MOVES.push([[d, 0, 5]], [[d, 0, 14]]);
  MOVES.push([[d, 1, 60, 'land']], [[d, 1, 7], [d, 0, 60, 'land']], [[0, 1, 14], [d, 1, 60, 'land']], [[0, 1, 24], [d, 1, 60, 'land']]);
  MOVES.push([[d, 1, 16], [0, 1, 40, 'land']], [[d, 1, 26], [0, 1, 40, 'land']], [[d, 1, 24], [-d, 1, 40, 'land']]);
}
MOVES.push([[0, 1, 50, 'land']], [[0, 0, 30]]);
const AIR = []; for (const d of [-1, 0, 1]) AIR.push([[d, 0, 10]]);
AIR.push([[-1, 0, 60, 'land']], [[1, 0, 60, 'land']]);

function perform(lv, kind, move, trace) {
  const p = lv[kind];
  for (const [dir, jump, n, land] of move) {
    const a = { [kind]: { dir, jump: !!jump } };
    for (let i = 0; i < n; i++) {
      tick(lv, a); if (trace) trace.push(a);
      if (lv.deaths || lv.done) return;
      if (land && i > 2 && p.onGround) break;
    }
  }
  for (let i = 0; i < 40 && !p.onGround && !lv.deaths; i++) { tick(lv); if (trace) trace.push(null); }
}
const spot = p => Math.round((p.x + p.w / 2) / 9) + ',' + Math.round((p.y + p.h) / 9) + (p.onGround ? '' : '~' + Math.round(p.vy / 160) + ',' + Math.sign(p.vx));

// Search outward from the current state. goal(lv) true -> returns the trace; otherwise null. `seen` counts states.
function search(lv, kind, goal, o = {}) {
  const { limit = 6000, visit = null, worldKey = false, wait = true } = o;
  const start = save(lv), key = () => spot(lv[kind]) + (worldKey ? world(lv) : '');
  if (goal(lv)) return [];
  const seen = new Set([key()]); const queue = [{ s: start, prev: null, trace: [] }];
  let head = 0, found = null;
  while (head < queue.length && head < limit) {
    const node = queue[head]; queue[head++] = null;
    load(lv, node.s);
    const moves = lv[kind].onGround ? MOVES : AIR;
    for (const m of moves) {
      if (!wait && m.length === 1 && !m[0][0] && !m[0][1]) continue;
      load(lv, node.s);
      const trace = []; perform(lv, kind, m, trace);
      if (lv.deaths || lv.dying > 0) continue;
      const here = { s: null, prev: node, trace };
      if (goal(lv)) { found = here; break; }
      const k = key(); if (seen.has(k)) continue; seen.add(k);
      if (visit) visit(lv);
      here.s = save(lv); queue.push(here);
    }
    if (found) break;
    node.s = null;
  }
  load(lv, start);
  search.states = seen.size; search.full = !found && head >= queue.length;
  if (!found) return null;
  const parts = []; for (let n = found; n; n = n.prev) parts.push(n.trace);
  return parts.reverse().flat();
}
module.exports = { ...engine, open, save, load, world, tick, search, spot, STEP };
