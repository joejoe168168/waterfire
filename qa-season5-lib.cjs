// Headless Season 5 engine for Node: the shipped physics, plus state snapshots and a movement planner that knows the powers.
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const html = read('ember-tide.html');
const at = s => { const i = html.indexOf(s); if (i < 0) throw Error('Missing engine marker: ' + s); return i; };
const here = f => fs.existsSync(path.join(__dirname, f));
const deviceFiles = [2, 3, 4].map(n => `season5-mechanics-${n}.js`).filter(here);
const bossFiles = ['baron', 'copycat', 'mother'].map(n => `season5-${n}.js`).filter(here); // rules of the bosses of Realms II to IV
// Every realm keeps its own clears: qa-season5-plans.cjs and qa-season5-routes.js for Realm I, -2, -3, -4 for the others.
const realmFile = (kind, no) => `qa-season5-${kind}${no > 15 ? '-' + Math.ceil(no / 15) : ''}.${kind === 'plans' ? 'cjs' : 'js'}`;
const merged = kind => Object.assign({}, ...[1, 16, 31, 46].map(n => realmFile(kind, n)).filter(here).map(f => require('./' + f)));
const levelFiles = [1, 2, 3, 4].map(n => `season5-levels-${n}.js`).filter(f => fs.existsSync(path.join(__dirname, f)));

// A fresh engine in its own context. powers:false leaves season5-*.js out, for the "old seasons are untouched" proof.
function boot({ powers = true, extra = '' } = {}) {
  const code = [
    '{ const { Math, Object, Array, Number, Set, Map, JSON, Infinity } = globalThis;', // as block constants: lookups on a sandbox's global object are slow
    html.slice(at('const T = 36'), at('const $ = id')),
    'const Audio = new Proxy({}, { get: () => () => {} });',
    'const UI = { toast(){}, hud(){}, show(){}, hideAll(){} };',
    'const Game = { solo: false, active: "fire", season: 5, level: null, state: "play", fairySel: 0, fairyDrag: null, startLevel(){ this.restarts = (this.restarts || 0) + 1; }, levelComplete(){} };',
    'const Input = { down: {}, pressed: {}, flush(){ this.pressed = {}; } };',
    html.slice(at('/* ------------------------- physics constants'), at('/* ------------------------- input')),
    html.slice(at('const LEVELS = ['), at('/* ------------------------- physics constants')),
    html.slice(at('/* ------------------------- level runtime'), at('/* ------------------------- rendering')),
    read('player-experience.js').match(/const carryPlatform[\s\S]*?^\};/m)[0],
    read('season4-mechanics.js'),
    ...(powers ? [read('season5-powers.js'), ...levelFiles.map(read), read('season5-mechanics.js'), ...deviceFiles.map(read), ...bossFiles.map(read)] : []),
    // sparks and dust have no bearing on play; dropping them keeps the search quick
    'Level.prototype.burst = Level.prototype.spawnAmbient = Level.prototype.updateParticles = () => {};',
    'globalThis.__engine = { T, W, H, COLS, ROWS, Level, Player, Input, Game, overlap, LEVELS' + (powers ? ', POWERS, HOLLOW, SEASON5_LEVELS, S5Kit, CLIFFS' + (deviceFiles.length > 1 ? ', MINES' : '') + (deviceFiles.length > 2 ? ', HEARTLAND' : '') : '') + ' };',
    extra, '}'
  ].join('\n');
  const ctx = vm.createContext({ console, setTimeout: () => { }, clearTimeout: () => { } });
  vm.runInContext(code, ctx, { filename: 'season5-engine' });
  return ctx.__engine;
}
const engine = boot();
const { T, Level, Input, Game } = engine;
const STEP = 1 / 120;
const KEYS = { fire: ['ArrowLeft', 'ArrowRight', 'ArrowUp'], water: ['KeyA', 'KeyD', 'KeyW'] };

function open(i, def = engine.SEASON5_LEVELS[i], E = engine) {
  E.Game.season = 5; E.Game.state = 'play'; E.Game.solo = false; E.Game.active = 'fire'; E.Input.down = {}; E.Input.flush();
  const lv = new E.Level(def, i); E.Game.level = lv; lv.particles = { length: 0, push() { } }; lv.held = {};
  return lv;
}

/* ---- snapshots: copy every primitive/reference field of every body and mechanism ---- */
const LISTS = ['players', 'boxes', 'plats', 'gems', 'doors', 'levers', 'buttons', 'timers', 'crumbles', 'fans', 'pulleys', 'bridges', 'belts', 'springs', 'thorns', 'plants', 'braziers', 'iceblocks',
  'jellies', 'swings', 'pips', 'snacks', 'cracks', 'goldenEggs', 'rolls', 'moles', ...engine.S5Kit.lists];
const SCALARS = ['states', 'time', 'done', 'deaths', 'dying', 'hopCd', 'falls', 'saves', ...engine.S5Kit.scalars];
const plain = o => { const c = {}; for (const k in o) { const v = o[k]; if (typeof v !== 'function') c[k] = k === 'near' && typeof v === 'object' ? { ...v } : v; } return c; };
const save = lv => ({ lists: LISTS.map(k => lv[k].map(plain)), grid: lv.grid.map(r => r.join('')), liquids: lv.liquids.slice(), walkers: lv.walkers.slice(), held: { ...lv.held }, flat: SCALARS.map(k => lv[k]) });
function load(lv, s) {
  LISTS.forEach((k, i) => lv[k].forEach((o, j) => { const c = s.lists[i][j]; for (const f in o) if (!(f in c) && typeof o[f] !== 'function') o[f] = undefined; /* marks made since */ for (const f in c) { const d = Object.getOwnPropertyDescriptor(o, f); if (!d || d.writable) o[f] = f === 'near' && typeof c[f] === 'object' ? { ...c[f] } : c[f]; } }));
  s.grid.forEach((r, y) => { const row = lv.grid[y]; for (let x = 0; x < r.length; x++) row[x] = r[x]; });
  lv.liquids.length = 0; lv.liquids.push(...s.liquids); lv.walkers.length = 0; lv.walkers.push(...s.walkers);
  lv.held = { ...s.held }; SCALARS.forEach((k, i) => { lv[k] = s.flat[i]; });
}

// One sixtieth of a second. A jump key that was up a moment ago counts as pressed, on the ground or in the air.
function tick(lv, actions, E = engine) {
  const I = E.Input; I.down = {}; I.pressed = {};
  for (const kind of ['fire', 'water']) {
    const c = (actions && actions[kind]) || {}, k = KEYS[kind];
    if (c.dir > 0) I.down[k[1]] = true; else if (c.dir < 0) I.down[k[0]] = true;
    if (c.jump) { I.down[k[2]] = true; if (!lv.held[kind]) I.pressed[k[2]] = true; }
    lv.held[kind] = !!c.jump;
  }
  lv.update(STEP); I.flush(); lv.update(STEP); I.flush();
}

/* ---- planner: breadth-first over real moves ----
   Each move is a list of [dir, jump, ticks, 'land'?]; 'land' ends the piece on touching ground. A press after a gap in the air is a dash or a glide. */
const GROUND = [], FLY = [], RIDE = [], HELD = [[[0, 1, 24, 'land']], [[-1, 1, 24, 'land']], [[1, 1, 24, 'land']]]; // HELD: keep the jump key down, for a high bounce
for (const d of [-1, 1]) {
  GROUND.push([[d, 0, 5]], [[d, 0, 14]], [[d, 1, 60, 'land']], [[d, 1, 7], [d, 0, 60, 'land']], [[0, 1, 14], [d, 1, 60, 'land']], [[0, 1, 24], [d, 1, 60, 'land']]);
  GROUND.push([[d, 1, 16], [0, 1, 40, 'land']], [[d, 1, 26], [0, 1, 40, 'land']], [[d, 1, 24], [-d, 1, 40, 'land']]);
  for (const n of [14, 24, 38]) GROUND.push([[d, 1, n], [d, 0, 1], [d, 1, 90, 'land']]);
  GROUND.push([[0, 1, 22], [d, 0, 1], [d, 1, 90, 'land']], [[0, 1, 46], [d, 1, 60, 'land']]);
  FLY.push([[d, 0, 8]], [[d, 0, 70, 'land']], [[d, 0, 1], [d, 1, 14, 'land']], [[d, 0, 1], [d, 1, 70, 'land']]);
  RIDE.push([[d, 0, 10]], [[d, 0, 1], [d, 1, 30, 'land']]);
}
GROUND.push([[0, 1, 50, 'land']], [[0, 0, 30]]); FLY.push([[0, 0, 8]]); RIDE.push([[0, 0, 10]], [[0, 0, 1], [0, 1, 12]]);

function perform(lv, kind, move, trace, other) {
  const p = lv[kind], mate = kind === 'fire' ? 'water' : 'fire';
  for (const [dir, jump, n, land] of move) for (let i = 0; i < n; i++) {
    const a = { [kind]: { dir, jump: !!jump }, [mate]: other };
    const was = p.vy; tick(lv, a); if (trace) trace.push(a);
    if (lv.deaths || lv.done) return;
    if (land && ((i > 2 && (p.onGround || p.ride)) || (was > 60 && p.vy < -300))) break; // or a mushroom has thrown it up again
  }
}
const spot = p => Math.round((p.x + p.w / 2) / 9) + ',' + Math.round((p.y + p.h) / 9) + (p.onGround ? '' : '~' + Math.round(p.vy / 160) + ',' + Math.round(p.vx / 120) + (p.dashOk ? 'd' : '') + Math.ceil(p.glideT * 3) + (p.ride ? 'r' + Math.round(p.ride.v) : ''));
const world = lv => lv.levers.map(l => l.state).join('') + '|' + lv.braziers.map(b => +b.on).join('') + lv.cracks.map(c => +c.on).join('') + lv.buttons.map(b => +b.pressed).join('') + '|' + lv.thorns.map(c => c.state).join('') +
  '|' + lv.pips.map(p => Math.round(p.x / 18) + ',' + Math.round(p.y / 18) + Math.ceil(p.flame) + Math.ceil(p.balloon)).join(';') + '|' + lv.plats.map(p => Math.round(p.x / 18) + ',' + Math.round(p.y / 18)).join(';') + '|' + lv.boxes.map(b => Math.round(b.x / 12) + ',' + Math.round(b.y / 12)).join(';') +
  '|' + lv.rolls.map(r => Math.round(r.s / 36)).join() + lv.gems.map(g => +g.got).join('');

// Search outward from the current state. goal(lv) true -> the trace; otherwise null. `visit` sees every state reached.
// With to: [x, surface row] the search looks toward that spot first; without it, it goes breadth-first and covers everything.
function search(lv, kind, goal, o = {}) {
  const { limit = 6000, visit = null, worldKey = false, other = null, to = null } = o;
  const p = lv[kind], guess = () => to ? Math.max(Math.abs((p.x + p.w / 2) / T - to[0]) * 10, Math.abs((p.y + p.h) / T - to[1]) * 14) : 0;
  const start = save(lv), key = () => spot(p) + (worldKey ? world(lv) : '');
  if (goal(lv)) return [];
  const heap = []; // smallest estimate first; equal estimates in order of discovery
  const less = (a, b) => a.f < b.f || (a.f === b.f && a.n < b.n);
  const push = v => { let i = heap.push(v) - 1; while (i) { const j = (i - 1) >> 1; if (!less(heap[i], heap[j])) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && less(heap[c], heap[m])) m = c; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
  const seen = new Set([key()]); let n = 0, done = 0, found = null;
  push({ s: start, prev: null, trace: [], len: 0, f: 0, n });
  while (heap.length && done < limit && !found) {
    const node = pop(); done++; load(lv, node.s);
    const moves = p.ride ? RIDE : p.onGround ? GROUND : lv.held[kind] ? [...HELD, ...FLY] : FLY;
    for (const m of moves) {
      load(lv, node.s);
      const trace = []; perform(lv, kind, m, trace, other);
      if (lv.deaths || lv.dying > 0) continue;
      const here = { s: null, prev: node, trace, len: node.len + trace.length, n: ++n };
      if (goal(lv)) { found = here; break; }
      const k = key(); if (seen.has(k)) continue; seen.add(k);
      if (visit) visit(lv);
      here.f = to ? here.len * .6 + guess() : done; here.s = save(lv); push(here);
    }
    node.s = null;
  }
  const full = !found && !heap.length;
  load(lv, start);
  search.states = seen.size; search.full = full;
  if (!found) return null;
  const parts = []; for (let n = found; n; n = n.prev) parts.push(n.trace);
  return parts.reverse().flat();
}
module.exports = { ...engine, plans: () => merged('plans'), routes: () => merged('routes'), realmFile, boot, open, save, load, world, tick, search, spot, STEP };
