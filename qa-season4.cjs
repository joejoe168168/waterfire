// Season 4 verifier: pure Node, the shipped physics (qa-season4-lib.cjs loads the engine).
//   node qa-season4.cjs            rules, 20 recorded clears, and the "needs both of you" checks
//   node qa-season4.cjs 6-10       just those levels
//   node qa-season4.cjs --solo     also search every move one hero can make alone (slow: minutes)
// Routes in qa-season4-routes.js are recorded inputs: run-length letters, one per 1/60 s for both heroes.
'use strict';
const assert = require('node:assert/strict');
const Q = require('./qa-season4-lib.cjs');
const ROUTES = require('./qa-season4-routes.js');
const { T, COLS, ROWS, SEASON4_LEVELS: LEVELS, Level, Game, STORM, overlap } = Q;

const range = process.argv.slice(2).find(a => /^\d/.test(a));
const [lo, hi = lo] = range ? range.split('-').map(Number) : [1, LEVELS.length];
if (!(lo >= 1 && hi >= lo && hi <= LEVELS.length)) throw Error('Expected a level or range within 1-' + LEVELS.length);
assert.equal(LEVELS.length, 20); assert.equal(ROUTES.length, 20);

/* ---- the rules, one mechanism at a time ---- */
function room(ents, edits = []) {
  const map = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => !x || !y || x === COLS - 1 || y === ROWS - 1 ? '#' : '.'));
  map[18][2] = 'F'; map[18][4] = 'W'; map[18][26] = 'f'; map[18][29] = 'w';
  for (const [x, y, c] of edits) map[y][x] = c;
  return Q.open(0, { name: 'Fixture', par: 60, hint: '', map: map.map(r => r.join('')), ents });
}
const run = (lv, seconds, a) => { for (let i = 0; i < seconds * 60; i++) Q.tick(lv, a); };
const place = (p, x, feet = 19) => { p.x = x * T - p.w / 2; p.y = feet * T - p.h; p.vx = p.vy = 0; };
let rules = 0;
const rule = (name, fn) => { try { fn(); rules++; } catch (e) { e.message = 'Rule "' + name + '": ' + e.message; throw e; } };

rule('Jac cannot pass thorns; Jay burns them, connected ones too, and lights a bowl beside them', () => {
  const lv = room([{ t: 'bramble', x: 8, y: 15, w: 4, h: 4 }, { t: 'brazier', x: 12, y: 15, id: 'A' }]);
  place(lv.water, 7); run(lv, 1.5, { water: { dir: 1 } }); assert(lv.water.x + lv.water.w <= 8 * T + .1, 'thorns stopped her'); assert(lv.thorns.every(c => !c.state));
  place(lv.fire, 7); run(lv, .6, { fire: { dir: 1 } }); run(lv, 2); assert(lv.thorns.every(c => c.state === 2)); assert(lv.braziers[0].on && lv.trigger('A'), 'fuse lit the bowl');
});
rule('either bulb regrows thorns, but never inside a body', () => {
  const lv = room([{ t: 'bramble', x: 8, y: 18, w: 3, seed: [{ x: 6, y: 18 }, { x: 14, y: 18 }] }]);
  place(lv.fire, 7.6); run(lv, .3, { fire: { dir: 1 } }); run(lv, 2); place(lv.fire, 9.5); place(lv.water, 14.5); run(lv, .3);
  assert.deepEqual([...lv.thorns].map(c => c.state), [0, 2, 0]); place(lv.fire, 20); run(lv, .2); assert.equal(lv.thorns[1].state, 0);
});
rule('a leaf lifts a rider when Jac waters it, and folds when Jay touches the pot', () => {
  const lv = room([{ t: 'plant', x: 10, y: 18, w: 2, h: 5, id: 'P' }]);
  place(lv.fire, 11, 18); run(lv, .1); assert(!lv.trigger('P')); place(lv.water, 12.5); run(lv, 3); assert(lv.trigger('P')); assert(Math.abs(lv.fire.y + lv.fire.h - 13 * T) < 1, 'rode to the top');
  place(lv.water, 20); place(lv.fire, 11); run(lv, .1); assert(!lv.trigger('P')); place(lv.fire, 6); run(lv, 4); assert(Math.abs(lv.plants[0].slab.y - 18 * T) < 1);
});
rule('bowls answer to each hero once per visit and can be hopped', () => {
  const lv = room([{ t: 'brazier', x: 10, y: 18, id: 'A' }]);
  run(lv, .05); place(lv.water, 10.5); run(lv, .2); assert(!lv.trigger('A')); place(lv.water, 20); place(lv.fire, 10.5); run(lv, .2); assert(lv.trigger('A'));
  place(lv.fire, 3); place(lv.water, 9); run(lv, .12, { water: { dir: 1, jump: true } }); run(lv, 1.2, { water: { dir: 1, jump: true } }); assert(lv.water.x > 11 * T); assert(lv.trigger('A'), 'she cleared the flame');
});
rule('ice melts only for Jay; a basin fills, floats its crate and rider clear of the water, and drains', () => {
  const lv = room([{ t: 'iceblock', x: 20, y: 17, w: 2, h: 2, id: 'M' }, { t: 'basin', x: 9, y: 12, w: 5, h: 7, id: 'M' }, { t: 'box', x: 11, y: 18 }],
    [...Array(7)].flatMap((_, i) => [[8, 12 + i, '#'], [14, 12 + i, '#']]));
  place(lv.water, 19.4); run(lv, 1.5, { water: { dir: 1 } }); assert(!lv.iceblocks[0].melted);
  place(lv.water, 24); place(lv.fire, 19.4); run(lv, 1, { fire: { dir: 1 } }); assert(lv.iceblocks[0].melted);
  place(lv.fire, 11.5, 18.05); run(lv, 6); assert(!lv.fire.dead && lv.deaths === 0, 'the raft keeps him dry'); assert(lv.fire.y + lv.fire.h < 12 * T, 'raft at the brim');
  assert.equal(lv.basins[0].level, 7); lv.iceblocks[0].on = false; lv.sources.length = 0; run(lv, 6); assert.equal(lv.basins[0].level, 0); assert(lv.fire.onGround && lv.deaths === 0);
});
rule('a glacier block refreezes, but not around a hero', () => {
  const lv = room([{ t: 'iceblock', x: 10, y: 17, w: 2, h: 2, back: 2 }]);
  place(lv.fire, 9.4); run(lv, .8, { fire: { dir: 1 } }); place(lv.fire, 11); run(lv, 4); assert(lv.iceblocks[0].melted); place(lv.fire, 4); run(lv, 1); assert(!lv.iceblocks[0].melted && lv.solid(10, 18));
});
rule('obsidian holds Jac, softens under Jay, then sets again', () => {
  const lava = [...Array(6)].map((_, i) => [10 + i, 18, 'L']);
  const lv = room([{ t: 'lever', x: 6, y: 18, id: 'C' }, { t: 'crust', x: 10, y: 18, w: 6, id: 'C' }], lava);
  lv.levers[0].state = 1; run(lv, 1.5); assert(lv.crusts[0].cells.every(c => c.hard)); place(lv.water, 12.5, 18); run(lv, 2); assert(!lv.water.dead);
  place(lv.water, 20); place(lv.fire, 12.5, 18); run(lv, 1); assert(!lv.crusts[0].cells[2].hard && !lv.fire.dead); place(lv.fire, 4); run(lv, STORM.RECAST + .5); assert(lv.crusts[0].cells.every(c => c.hard));
});
rule('a kettle needs water, then fire, and runs dry', () => {
  const lv = room([{ t: 'kettle', x: 10, y: 18, id: 'K', dur: 3 }, { t: 'fan', x: 14, y: 18, w: 2, h: 8, id: 'K' }]);
  place(lv.fire, 10.5); run(lv, .2); assert(!lv.trigger('K')); place(lv.fire, 5); place(lv.water, 10.5); run(lv, .2); assert(lv.kettles[0].full && !lv.trigger('K'));
  place(lv.water, 15); place(lv.fire, 10.5); run(lv, 2); assert(lv.trigger('K')); assert(lv.water.y < 14 * T, 'steam lifts'); run(lv, 2); assert(!lv.trigger('K') && !lv.kettles[0].full);
});
rule('lightning crosses only what conducts, within reach, in a clear line', () => {
  const ents = [{ t: 'rod', x: 8, y: 17 }, { t: 'coil', x: 15, y: 17, id: 'C' }];
  let lv = room(ents); run(lv, .1); assert(!lv.trigger('C')); place(lv.water, 12); run(lv, .1); assert(lv.trigger('C')); place(lv.water, 20); place(lv.fire, 12); run(lv, .1); assert(!lv.trigger('C'), 'Jay does not conduct');
  lv = room([...ents, { t: 'orb', x: 11, y: 18 }]); run(lv, .1); assert(lv.trigger('C'));
  lv = room(ents, [...Array(5)].map((_, i) => [10, 14 + i, '#'])); place(lv.water, 12); run(lv, .1); assert(!lv.trigger('C'), 'stone blocks it');
});
rule('the online snapshot reproduces every element state', () => {
  const ents = [{ t: 'bramble', x: 8, y: 18, w: 2 }, { t: 'plant', x: 12, y: 18, h: 3 }, { t: 'brazier', x: 14, y: 18, id: 'A' }, { t: 'kettle', x: 16, y: 18, id: 'K' }, { t: 'iceblock', x: 18, y: 18, id: 'M' }, { t: 'basin', x: 20, y: 17, w: 3, h: 2, id: 'M' }, { t: 'crust', x: 24, y: 18, w: 1, id: 'M' }];
  const a = room(ents, [[24, 18, 'L']]), b = room(ents, [[24, 18, 'L']]); Game.level = a;
  a.thorns[0].state = 2; a.grid[18][8] = '.'; a.plants[0].on = true; a.braziers[0].on = true; a.kettles[0].full = true; a.thaw(a.iceblocks[0]); run(a, 3);
  Game.level = b; b.applyStorm(JSON.parse(JSON.stringify(a.packStorm()))); assert.deepEqual(JSON.parse(JSON.stringify(b.packStorm())), JSON.parse(JSON.stringify(a.packStorm())));
  assert.deepEqual(b.grid.map(r => r.join('')).join('\n'), a.grid.map(r => r.join('')).join('\n'));
});
rule('online, a late snapshot does not undo the guest\'s own touch, but the host has the last word', () => {
  const ents = [{ t: 'bramble', x: 8, y: 18, w: 1 }, { t: 'plant', x: 12, y: 18, h: 3 }, { t: 'brazier', x: 14, y: 18, id: 'A' }, { t: 'kettle', x: 16, y: 18, id: 'K' }, { t: 'iceblock', x: 18, y: 18, id: 'M' }, { t: 'crust', x: 24, y: 18, w: 1, id: 'A', flip: true }];
  const lv = room(ents, [[24, 18, 'L']]), pack = () => JSON.parse(JSON.stringify(lv.packStorm())), before = pack();
  const hear = (s, seconds) => { for (let t = 0; t < seconds; t += 1 / 30) { lv.time += 1 / 30; lv.applyStorm(s); } };
  const touch = () => { lv.ignite(lv.thorns[0]); lv.plants[0].on = true; lv.setBrazier(lv.braziers[0], true); lv.kettles[0].full = true; lv.thaw(lv.iceblocks[0]); lv.meltCrust(lv.crusts[0].cells[0]); };
  hear(before, .2); touch(); const after = pack(); assert.notDeepEqual(after, before);
  hear(before, .3); assert.deepEqual(pack(), after, 'kept while the host catches up'); hear(after, .1); assert.deepEqual(pack(), after);
  hear(before, .04); assert.deepEqual(pack(), before, 'a change by the host shows at once');
  touch(); hear(before, .7); assert.deepEqual(pack(), before, 'a touch the host never confirms is taken back');
});
console.log(`Element rules: ${rules} passed.`);

/* ---- recorded clears ---- */
function* inputs(code) {
  for (const [, c, n] of code.matchAll(/([a-\x84])(\d*)/g)) {
    const v = c.charCodeAt(0) - 97, act = k => ({ dir: k % 3 - 1, jump: k >= 3 }), a = { fire: act(Math.floor(v / 6)), water: act(v % 6) };
    for (let i = +(n || 1); i--;) yield a;
  }
}
// tamper(action) may take a player's hands off the keys; inert names an element that keeps its opening state.
function replay(i, { tamper, inert } = {}) {
  const lv = Q.open(i);
  if (inert) {
    const reset = FREEZE[inert](lv), rules = lv.updateStorm;
    lv.updateStorm = function (dt) { rules.call(this, dt); reset(); };
  }
  for (const a of inputs(ROUTES[i])) { const b = { ...a }; if (tamper) tamper(b); Q.tick(lv, b); if (lv.deaths || lv.done) break; }
  return lv;
}
const held = (list, key) => { const was = list.map(o => o[key]); return () => list.forEach((o, i) => { o[key] = was[i]; }); };
const FREEZE = {
  bramble: lv => () => { for (const c of lv.thorns) if (c.state === 1) { c.state = 0; c.t = 0; } },
  plant: lv => held(lv.plants, 'on'), brazier: lv => held(lv.braziers, 'on'), coil: lv => held(lv.coils, 'on'),
  iceblock: lv => () => { for (const b of lv.iceblocks) b.heat = 0; },
  basin: lv => { const was = lv.basins.map(b => b.depth); return () => lv.basins.forEach((b, i) => { if (b.depth !== was[i]) lv.setDepth(b, was[i]); }); },
  crust: lv => { const was = lv.crusts.map(k => k.cells.map(c => c.hard)); return () => lv.crusts.forEach((k, i) => k.cells.forEach((c, j) => { if (c.hard !== was[i][j]) c.hard ? lv.meltCrust(c) : lv.hardenCrust(c); })); },
  kettle: lv => () => { for (const k of lv.kettles) { k.full = k.on = false; k.boil = 0; } }
};
let failed = 0;
for (const [i, d] of LEVELS.entries()) {
  const lv = Q.open(i), at = lv.players.map(p => p.x + ',' + p.y);
  for (const p of lv.players) assert(!lv.solidsFor(p).some(s => overlap(p, s)), `S4-${i + 1} ${d.name}: ${p.kind} starts inside a platform or crate`);
  run(lv, 2); assert.deepEqual(lv.players.map(p => p.x + ',' + p.y), at, `S4-${i + 1}: someone moved without input`);
}
for (let i = lo - 1; i < hi; i++) {
  const d = LEVELS[i], tag = `S4-${i + 1} ${d.name}`;
  try {
    const lv = replay(i), missed = lv.gems.filter(g => !g.got).length;
    assert(!lv.deaths, 'died'); assert(lv.done, 'did not finish'); assert.equal(missed, 0, 'missed crystals'); assert(lv.time <= d.par, `over par: ${lv.time.toFixed(1)} / ${d.par}`);
    // same inputs, one player gone: the other must not get home
    for (const k of ['fire', 'water']) { const r = replay(i, { tamper: a => { a[k] = null; } }); assert(!r.done, `finished without ${k}`); const other = k === 'fire' ? 'water' : 'fire'; assert(!r.doors.find(x => x.kind === other).occupied, `${other} got home alone`); }
    // same inputs, one element inert: the room must not open
    const used = [...new Set(d.ents.map(e => e.t))].filter(t => FREEZE[t]);
    for (const t of used) assert(!replay(i, { inert: t }).done, `cleared with ${t} inert`);
    console.log(`PASS ${tag}: ${lv.gems.length} crystals, 0 deaths, ${lv.time.toFixed(1)}s / par ${d.par}s; needs both heroes and ${used.join(', ')}`);
  } catch (e) { failed++; console.error(`FAIL ${tag}: ${e.message}`); }
}

/* ---- two clumsy players: seeded random play must never wedge anyone in a wall, lose a crate or break the rules ---- */
{
  let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };
  let ticks = 0, deaths = 0;
  for (let i = lo - 1; i < hi; i++) for (let round = 0; round < 6; round++) {
    const lv = Q.open(i), hold = {};
    const stuck = { fire: 0, water: 0 };
    for (let n = 0; n < 2400 && !lv.deaths && !lv.done; n++) {
      for (const k of ['fire', 'water']) if (!hold[k] || !hold[k].n--) hold[k] = { n: 8 + rnd(40), dir: rnd(5) ? (rnd(2) ? 1 : -1) : 0, jump: !rnd(3) };
      Q.tick(lv, hold); ticks++;
      for (const p of lv.players) {
        let inside = false;
        for (let y = Math.floor((p.y + 1) / T); y <= Math.floor((p.y + p.h - 1) / T); y++) for (let x = Math.floor((p.x + 1) / T); x <= Math.floor((p.x + p.w - 1) / T); x++) if (lv.solid(x, y)) inside = true;
        stuck[p.kind] = inside ? stuck[p.kind] + 1 : 0;
        assert(stuck[p.kind] < 30, `S4-${i + 1}: ${p.kind} wedged in stone at ${(p.x / T).toFixed(1)},${(p.y / T).toFixed(1)}`);
      }
      for (const b of lv.boxes) assert(b.x >= T - 1 && b.x + b.w <= (COLS - 1) * T + 1 && b.y > 0 && b.y + b.h <= (ROWS - 1) * T + 1, `S4-${i + 1}: crate left the room`);
    }
    deaths += lv.deaths;
  }
  console.log(`Random play: ${Math.round(ticks / 60)} s across ${hi - lo + 1} levels, nobody wedged (${deaths} ordinary deaths).`);
}

if (process.argv.includes('--solo')) for (let i = lo - 1; i < hi; i++) for (const k of ['fire', 'water']) {
  const lv = Q.open(i); for (let j = 0; j < 30; j++) Q.tick(lv);
  const d = lv.doors.find(d => d.kind === k);
  const found = Q.search(lv, k, l => { const p = l[k], c = p.x + p.w / 2; return p.onGround && c > d.x + 8 && c < d.x + d.w - 8 && p.y + p.h > d.y + 20 && p.y + p.h <= d.y + d.h + 2; }, { limit: 6000, worldKey: true });
  console.log(`S4-${i + 1} ${k} alone: ${found ? 'REACHES THE DOOR' : 'cannot reach the door'} (${Q.search.states} states${Q.search.full ? ', all of them' : ', search limit'})`);
  if (found) failed++;
}
console.log(`\nSummary: ${hi - lo + 1 - failed} passed, ${failed} failed.`);
if (failed) process.exit(1);
