// Re-record Season 5 clears after editing a room: node qa-season5-record.cjs 5   (room numbers, or nothing for all)
// With --solo it only checks that the same steps work with one hero moving at a time.
// Follows the steps in qa-season5-plans.cjs (-2, -3, -4) with the movement planner, then rewrites qa-season5-routes.js (-2, -3, -4).
'use strict';
const fs = require('node:fs'), path = require('node:path');
const Q = require('./qa-season5-lib.cjs'), plans = Q.plans();
const { T, search, tick, open, save, load, SEASON5_LEVELS: LEVELS } = Q;
const code = c => c ? (c.dir || 0) + 1 + (c.jump ? 3 : 0) : 1;
const encode = t => t.map(a => String.fromCharCode(97 + code(a && a.fire) * 6 + code(a && a.water))).join('').replace(/(.)\1+/g, (s, c) => c + s.length);
const TOP = 815; // about the best a mushroom gives after two bounces
const cx = b => (b.x + b.w / 2) / T, feet = b => (b.y + b.h) / T;
function dump(lv) {
  const g = lv.grid.map(r => r.slice()), put = (x, y, c) => { x = Math.floor(x); y = Math.floor(y); if (g[y] && g[y][x] !== undefined) g[y][x] = c; };
  for (const p of [...lv.plats, ...lv.bridges.filter(b => b.active)]) for (let i = 0; i < p.w / T; i++) put(p.x / T + i, p.y / T, '-');
  for (const q of lv.gems) if (!q.got) put(q.x / T, q.y / T, q.kind === 'fire' ? 'r' : 'b');
  for (const p of lv.pips) put(cx(p), feet(p) - .5, 'P'); for (const r of lv.rolls) put(r.x / T, r.y / T, 'O');
  put(cx(lv.fire), feet(lv.fire) - .5, 'F'); put(cx(lv.water), feet(lv.water) - .5, 'W');
  return '    ' + [...Array(32)].map((_, i) => i % 10).join('') + '\n' + g.map((r, y) => String(y).padStart(3) + ' ' + r.join('')).join('\n') +
    `\nF(${cx(lv.fire).toFixed(2)},${feet(lv.fire).toFixed(2)}) W(${cx(lv.water).toFixed(2)},${feet(lv.water).toFixed(2)}) t=${lv.time.toFixed(1)} deaths=${lv.deaths}`;
}
class Fail extends Error { }
function player(i, verbose, solo) {
  const no = i + 1; // room 8 alone: Jac goes to the dew drop first, or Pip floats off without her
  const lv = open(i), trace = [];
  const run = t => { for (const a of t) { if (lv.done) return; tick(lv, a); trace.push(a); if (lv.deaths) throw new Fail('died\n' + dump(lv)); } };
  const plan = (kind, x, y, o = {}) => {
    const goal = typeof x === 'function' ? x : l => { const p = l[kind]; return p.onGround && Math.abs(cx(p) - x) < (o.tol || .25) && (y === undefined || Math.abs(feet(p) - y) < .3); };
    const t0 = Date.now(), r = search(lv, kind, l => l.done || goal(l), { limit: 500, to: typeof x === 'number' ? [x, y ?? feet(lv[kind])] : null, ...o });
    if (verbose) console.log(`   ${kind} ${typeof x === 'function' ? 'goal' : x + ',' + y} ${r ? r.length + 't' : 'NONE'} ${search.states} states ${Date.now() - t0}ms`);
    if (!r) throw new Fail(`${kind} cannot reach ${typeof x === 'function' ? x : x + ',' + y}\n` + dump(lv));
    return r;
  };
  const api = {
    lv, trace, T, cx, feet, run, dump: () => console.log(dump(lv)),
    f: (x, y, o) => run(plan('fire', x, y, o)), w: (x, y, o) => run(plan('water', x, y, o)),
    both: (a, b) => { if (solo) { const two = [['fire', a], ['water', b]]; if (no === 8) two.reverse(); for (const [k, q] of two) run(plan(k, ...q)); return; } const A = plan('fire', ...a), B = plan('water', ...b), n = Math.max(A.length, B.length); run(Array.from({ length: n }, (_, i) => ({ fire: A[i]?.fire, water: B[i]?.water }))); },
    wait: n => run(Array(n).fill(null)), hold: (a, n) => run(Array(n).fill(a)),
    until: (c, n = 1500, act) => { for (let j = 0; j < n; j++) { if (lv.done || c(lv)) return; run([act ? act(lv) : null]); } throw new Fail('waited in vain for ' + c + '\n' + dump(lv)); },
    gem: (kind, x, y, o) => { const j = lv.gems.findIndex(g => Math.floor(g.x / T) === x && Math.floor(g.y / T) === y); if (j < 0) throw new Fail(`no crystal at ${x},${y}`); if (!lv.gems[j].got) run(plan(kind, l => l.gems[j].got && (l[kind].onGround || o?.air), 0, { to: [x + .5, y + 1], ...o })); },
    // On a vine: hold one direction so the swing builds up, let go at the first moment that leads to the goal, steer on, use the air power if that helps.
    // goal: a test, or [x, y] to land on. from: let go no earlier than this many ticks. Counts how many moments would have worked.
    fling: (kind, dir, goal, o = {}) => {
      const hit = typeof goal === 'function' ? goal : l => { const q = l[kind]; return q.onGround && Math.abs(cx(q) - goal[0]) < (o.tol || 1) && Math.abs(feet(q) - goal[1]) < .3; };
      const hold = [], act = (d, j) => ({ [kind]: { dir: d, jump: j } }), start = save(lv); let best = null, good = 0;
      for (let t = 0; t < (o.most || 420); t += 2) {
        if (t >= (o.from || 0) && lv[kind].ride && lv[kind].ride.v * dir > 0) { const at = save(lv); // letting go on the way back never helps
          for (const n of o.power === false ? [0] : [0, 8, 16, 26, 38, 50]) for (const d of [dir, 0]) {
            load(lv, at); const tail = []; let ok = false;
            for (let i = 0; i < 130 && !ok; i++) { const a = act(i < 3 || d ? dir : 0, n ? i < n - 1 || i >= n : true); tick(lv, a); tail.push(a); if (lv.deaths) break; ok = hit(lv); if (!ok && i > 3 && (lv[kind].onGround || lv[kind].ride)) break; }
            if (ok) { good++; if (!best) best = [...hold, ...tail]; break; }
          }
          load(lv, at); if (best && !o.count) break; }
        for (let i = 0; i < 2; i++) { const a = act(dir, false); tick(lv, a); hold.push(a); } if (!lv[kind].ride) break;
      }
      load(lv, start); if (verbose) console.log(`   ${kind} lets go: ${best ? best.length + 't' : 'NONE'}${o.count ? ', ' + good + ' moments work' : ''}`);
      if (!best) throw new Fail(`${kind} finds no moment to let go for ${goal}\n` + dump(lv)); run(best);
    },
    grab: (kind, n, o) => { const v = lv.swings[n]; if (v.hero !== lv[kind]) run(plan(kind, l => l.swings[n].hero === l[kind], 0, { to: [v.x / T, v.y / T + 6], limit: 1500, ...o })); },
    // Jump on mushroom n, bounce in place with the jump key held until it throws at speed `o.v`, then steer dir until landing (or until the goal).
    bounce: (kind, n, dir, goal, o = {}) => {
      const q = lv[kind], j = lv.jellies[n], mid = j.x / T + .5, want = o.v || TOP, act = d => run([{ [kind]: { dir: d, jump: true } }]); let i = 0;
      run(plan(kind, l => l[kind].vy < -Q.HOLLOW.JELLY.MIN + 30 && Math.abs(cx(l[kind]) - mid) < .9, 0, { to: [mid, j.y / T + .2], limit: 1500 }));
      while (q.vy > -want && i++ < 900) act(Math.abs(cx(q) - mid) < .2 ? 0 : Math.sign(mid - cx(q)));
      for (i = 0; i < 240; i++) { if (i > 3 && (goal ? goal(lv) : q.onGround || q.ride)) return; act(typeof dir === 'function' ? dir(q) : dir); }
      throw new Fail(`${kind} bounced on mushroom ${n} in vain\n` + dump(lv));
    },
    // Simply walk or fall that way: off a ledge, until landing below (row: at least this far down).
    drift: (kind, dir, x) => { const q = lv[kind], y0 = q.y; for (let i = 0; i < 400; i++) { if (q.onGround && q.y > y0 + T) return; run([{ [kind]: { dir: x !== undefined && (cx(q) - x) * dir > 0 ? 0 : dir } }]); } throw new Fail(kind + ' did not land\n' + dump(lv)); },
    got: (x, y) => { const j = lv.gems.findIndex(g => Math.floor(g.x / T) === x && Math.floor(g.y / T) === y); if (j < 0) throw new Fail(`no crystal at ${x},${y}`); return Object.assign(l => l.gems[j].got, { toString: () => `crystal ${x},${y}` }); },
    golden: (kind, o) => { const g = lv.goldenEggs[0]; run(plan(kind, l => l.goldenEggs[0].got && (l[kind].onGround || o?.air), 0, { to: [g.x / T, g.y / T + .5], ...o })); },
    lever: (kind, n, o) => { const v = lv.levers[n], on = () => !!v.state !== v.flip; if (!on()) run(plan(kind, l => on() && l[kind].onGround, 0, { to: [v.x / T + .5, v.y / T + 1], ...o })); }
  };
  return api;
}
module.exports = { player, encode, dump };
if (require.main !== module) return;
const recorded = {};
const solo = process.argv.includes('--solo'); // one hero at a time, as with a single player: checks, writes nothing
const want = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(Number), verbose = process.argv.includes('-v');
let failed = 0;
for (const i of Object.keys(LEVELS).map(Number)) {
  const no = i + 1; if (want.length && !want.includes(no)) continue;
  try {
    const p = player(i, verbose, solo); plans[no](p); p.wait(10);
    const missed = p.lv.gems.filter(g => !g.got).length;
    if (!p.lv.done || missed) throw new Fail((p.lv.done ? `missed ${missed} crystals` : 'the doors did not open') + '\n' + dump(p.lv));
    (recorded[Q.realmFile('routes', no)] ||= {})[no] = encode(p.trace); console.log(`S5-${no} ${LEVELS[i].name}: ${p.lv.time.toFixed(1)}s of ${LEVELS[i].par}s, golden egg ${p.lv.goldenEggs.some(g => g.got) ? 'found' : 'left'}`);
  } catch (e) { failed++; console.error(`S5-${no} ${LEVELS[i].name}: ${e instanceof Fail ? e.message : e.stack}`); }
}
if (solo) process.exit(failed ? 1 : 0);
for (const [name, fresh] of Object.entries(recorded)) {
const file = path.join(__dirname, name);
const lock = file + '.lock'; for (let k = 0; ; k++) try { fs.mkdirSync(lock); break; } catch { if (k > 200) throw new Error('remove ' + lock); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50); } // several rooms may be recorded side by side
delete require.cache[file]; const now = { ...(fs.existsSync(file) ? require(file) : {}), ...fresh }; // other rooms may have been recorded meanwhile
const text = `'use strict';
// One recorded clear per room: every crystal, no falls, under par. Each letter is a pair of inputs held for (number) sixtieths
// of a second: (fire * 6 + water) from 'a', where each hero is 0 left, 1 still, 2 right, +3 with jump held. A jump that was up
// a moment before counts as a new press, in the air as well: that is a dash or a glide.
// Made by qa-season5-record.cjs, which mostly moves one hero at a time, so real pairs should beat these times comfortably.
module.exports = {
${Object.keys(now).map(n => `  /* ${LEVELS[n - 1]?.name} */\n  ${n}: '${now[n]}'`).join(',\n')}
};
`;
fs.writeFileSync(file, text); fs.rmdirSync(lock);
}
if (failed) process.exit(1);
