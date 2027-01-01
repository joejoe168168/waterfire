// Season 5 devices, Realms II to IV: every rule measured in a small test room, with the shipped physics.
//   node qa-season5-devices.cjs             everything
//   node qa-season5-devices.cjs gust cart   only the rules whose name contains one of these words
//   --random                                only random play in the test rooms
'use strict';
const assert = require('node:assert/strict');
const Q = require('./qa-season5-lib.cjs'), { room, ROOMS } = require('./qa-season5-device-rooms.cjs');
const { T, COLS, ROWS, Game, CLIFFS: C, MINES: M, HEARTLAND: HL, S5Kit } = Q;
const words = process.argv.slice(2).filter(a => !a.startsWith('-')), onlyRandom = process.argv.includes('--random');
const near = (a, b, d, m) => assert(Math.abs(a - b) <= d, `${m || 'value'}: ${Number(a).toFixed(2)}, expected ${b} ± ${d}`);
const open = (ents, edits, more) => { const lv = Q.open(15, room(ents, edits, more)); lv.heard = []; lv.cue = (n, x, y) => lv.heard.push([n, +lv.time.toFixed(2)]); return lv; };
const run = (lv, seconds, a) => { for (let i = 0; i < Math.round(seconds * 60); i++) Q.tick(lv, typeof a === 'function' ? a(lv, i) : a); };
const until = (lv, ok, a, most = 900) => { for (let i = 0; i < most; i++) { Q.tick(lv, typeof a === 'function' ? a(lv, i) : a); if (ok(lv)) return i; } throw Error('waited too long'); };
const place = (p, x, feet = 19) => { Object.assign(p, { x: x * T - p.w / 2, y: feet * T - p.h, vx: 0, vy: 0, lastX: undefined, drop: 0 }); return p; };
const mid = p => (p.x + p.w / 2) / T, feet = p => (p.y + p.h) / T, count = (lv, n) => lv.heard.filter(h => h[0] === n).length;
const when = (lv, n) => lv.heard.find(h => h[0] === n)?.[1];
const R = { dir: 1 }, L = { dir: -1 }, J = { jump: true }, RJ = { dir: 1, jump: true }, LJ = { dir: -1, jump: true };
const facts = [], fact = (k, v) => facts.push(k + ' ' + (typeof v === 'number' ? +v.toFixed(2) : v));
let rules = 0, failed = 0;
const rule = (name, fn) => {
  if (onlyRandom || (words.length && !words.some(w => name.includes(w)))) return;
  try { fn(); rules++; } catch (e) { failed++; console.error(`FAIL ${name}: ${e.stack.split('\n').slice(0, 4).join('\n')}`); }
};
const wire = o => JSON.parse(JSON.stringify(o));
const clumsy = seed => { const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; }, hold = {}; return () => { for (const k of ['fire', 'water']) if (!hold[k] || !hold[k].n--) hold[k] = { n: 5 + rnd(30), dir: rnd(5) ? (rnd(2) ? 1 : -1) : 0, jump: !!rnd(2) }; return { fire: { ...hold.fire }, water: { ...hold.water } }; }; };
// how high body p rises from now on, in tiles
const rise = (lv, p, a) => { const from = feet(p); let top = from; until(lv, () => { top = Math.min(top, feet(p)); return p.vy >= 0 && feet(p) > top + .05; }, a); return from - top; };

/* =========================== Realm II =========================== */
rule('gust: calm, 0.6 s of warning, then wind for `on` seconds, again and again', () => {
  const lv = open([{ t: 'gust', x: 5, y: 12, w: 12, h: 7 }]), g = lv.gusts[0]; place(lv.water, 25); place(lv.fire, 8); run(lv, 9.4);
  near(when(lv, 'gustWarn'), 1.4, .03, 'warning'); near(when(lv, 'gust'), 2, .03, 'wind'); assert.equal(count(lv, 'gust'), 2); near(lv.heard.filter(h => h[0] === 'gust')[1][1], 6.5, .03); assert(!g.blow);
});
rule('gust: pushes walkers 90 px/s and a gliding Jac 180; force 2 beats a runner', () => {
  const drift = (force, a, kind = 'fire', dir = 'right') => { const lv = open([{ t: 'gust', x: 2, y: 2, w: 28, h: 17, off: 0, force, dir }]), p = place(lv[kind], 15); place(lv.mate(p), 29.5, 1.9); run(lv, .3, { [kind]: a }); const x = p.x; run(lv, 1, { [kind]: a }); return p.x - x; };
  near(drift(1), 90, 2, 'standing'); near(drift(1, L), -115, 3, 'against it'); near(drift(1, R), 295, 3, 'with it'); near(drift(2), 230, 3); assert(drift(2, L) > 20, 'nobody walks against force 2'); near(drift(1, null, 'water', 'left'), -90, 2);
  const glide = (force, dir, a = J, feetAt = 8) => { const lv = open([{ t: 'gust', x: 2, y: 2, w: 28, h: 17, off: 0, force, dir }]), p = place(lv.water, 12, feetAt); place(lv.fire, 29.5); run(lv, .1); Q.tick(lv, { water: a }); assert(p.gliding); run(lv, .3, { water: a }); const x = p.x, y = p.y; run(lv, .5, { water: a }); return [(p.x - x) * 2, (y - p.y) * 2]; };
  near(glide(1, 'right')[0], 180, 3, 'gliding'); near(glide(1, 'right', RJ)[0], 330, 4, 'gliding with it'); near(glide(1, 'left')[0], -180, 3); near(glide(1, 'up', J, 15)[1], 150, 4, 'rising'); near(glide(2, 'up', J, 17)[1], 230, 4, 'rising, force 2'); near(glide(2, 'right')[0], 300, 4);
});
rule('gust: a jump and glide with the wind crosses 11 tiles and more, without it 6 to 8', () => {
  const far = wind => { const lv = open(wind ? [{ t: 'gust', x: 2, y: 2, w: 28, h: 17, off: 0 }] : []), p = place(lv.water, 4); place(lv.fire, 29.5, 1.9); run(lv, .2, { water: R }); const x = p.x; run(lv, .35, { water: RJ }); Q.tick(lv, { water: R }); until(lv, () => p.onGround, { water: RJ }); return (p.x - x) / T; };
  const w = far(true), n = far(false); fact('glide with the wind, tiles', w); fact('without', n); assert(w > 11 && n < 8 && n > 6, w + ' / ' + n);
});
rule('gust: a friend, a crate or a wall within 2.5 tiles gives shelter on the same floor', () => {
  const drift = (ents, edits, at, friend) => { const lv = open([{ t: 'gust', x: 2, y: 10, w: 28, h: 9, off: 0 }, ...ents], edits), p = place(lv.water, at); place(lv.fire, friend ?? 29.5); const x = p.x; run(lv, .2); return p.x - x; };
  assert.equal(drift([{ t: 'box', x: 10, y: 18 }], [], 12.5), 0, 'behind a crate'); near(drift([{ t: 'box', x: 10, y: 18 }], [], 14.6), 18, 2, 'too far behind it'); near(drift([{ t: 'box', x: 10, y: 18 }], [], 9), 18, 2, 'in front of it');
  assert.equal(drift([], [[10, 17, '#', 1, 2]], 12), 0, 'behind a wall'); assert(Math.abs(drift([], [], 12, 11)) < 1, 'behind a friend'); near(drift([], [], 4), 18, 2, 'the room wall is outside the box and gives none');
  const lv = open([{ t: 'gust', x: 2, y: 10, w: 28, h: 9, off: 0, dir: 'left', force: 2 }, { t: 'box', x: 14, y: 18 }]), p = place(lv.fire, 13); place(lv.water, 2); run(lv, 1, { fire: R }); assert(mid(p) > 17, 'pushing a crate ahead beats even force 2: ' + mid(p));
});
rule('gust: with `when` it warns first and stops at once; an up gust softens the fall', () => {
  const lv = open([{ t: 'gust', x: 5, y: 12, w: 12, h: 7, off: 0, when: 'A' }, { t: 'lever', x: 24, y: 18, id: 'A' }]), g = lv.gusts[0]; place(lv.water, 28); place(lv.fire, 8); run(lv, 1); assert(!g.blow); lv.levers[0].state = 1; const t = lv.time; until(lv, () => g.blow); near(lv.time - t, .6, .05, 'warning'); run(lv, 4); assert(g.blow); lv.levers[0].state = 0; run(lv, .1); assert(!g.blow);
  const up = open([{ t: 'gust', x: 5, y: 2, w: 12, h: 17, off: 0, dir: 'up' }]); place(up.fire, 8, 4); place(up.water, 25); run(up, .6); near(up.fire.vy, C.GUST.SOFT, 15); const strong = open([{ t: 'gust', x: 5, y: 6, w: 12, h: 13, off: 0, dir: 'up', force: 2 }]); place(strong.fire, 8); place(strong.water, 25); run(strong, .3); const y = strong.fire.y; run(strong, 1); near(y - strong.fire.y, C.GUST.LIFT, 6, 'force 2 lifts anyone');
});
rule('kite: balloon Pip and its rider sail 110 px/s in a gust', () => {
  const lv = open([{ t: 'pip', x: 6, y: 18 }, { t: 'snack', x: 8, y: 18, kind: 'dew', back: 60 }, { t: 'gust', x: 2, y: 2, w: 28, h: 15, off: 0 }]), p = lv.pips[0], w = place(lv.water, 9); place(lv.fire, 2); p.target = w; until(lv, () => p.hero === w && feet(w) < 16); run(lv, .3); const x = w.x, y = w.y; run(lv, 1); near(w.x - x, 110, 3, 'sideways'); near(y - w.y, 30, 4, 'up'); assert(Math.abs(mid(w) - mid(p)) < .3); run(lv, 2, { water: R }); assert(w.x - x > 400, 'steering adds to it');
  const up = open([{ t: 'pip', x: 6, y: 18 }, { t: 'snack', x: 8, y: 18, kind: 'dew', back: 60 }, { t: 'gust', x: 2, y: 2, w: 28, h: 15, off: 0, dir: 'up' }]), q = up.pips[0], h = place(up.water, 9); place(up.fire, 2); q.target = h; until(up, () => q.hero === h && feet(h) < 16); const y0 = h.y; run(up, 1); near(y0 - h.y, 180, 5, 'up in an up gust');
});
const onSeesaw = (w = 7, more = []) => { const lv = open([{ t: 'seesaw', x: 14, y: 18, w }, ...more]); place(lv.water, 28); place(lv.fire, 2); return [lv, lv.seesaws[0]]; };
rule('seesaw: the ends move 1.2 tiles; weight x distance decides; level when balanced', () => {
  let [lv, s] = onSeesaw(); const end = d => s.deck.top({ x: s.px + d * s.half, w: 0 }) / T; near(end(1) - end(-1), -1.2, .01, 'travel'); near(19 - end(-1), .34, .02, 'low end above the floor'); near(19 - end(1), 1.54, .02, 'high end');
  place(lv.fire, 17.4, end(1)); until(lv, () => s.k > .99); assert(lv.fire.onGround); place(lv.water, 11.6, end(-1)); run(lv, 1); near(s.k, 0, .05, 'two heroes level it'); place(lv.water, 13.5, feet(lv.water)); run(lv, 1); assert(s.k > .9, 'the one further out wins');
  [lv, s] = onSeesaw(7, [{ t: 'box', x: 15, y: 15 }]); run(lv, 2); assert(s.k > .9, 'the crate alone'); place(lv.fire, 12.5, end(-.57)); run(lv, 1); near(s.k, 0, .05, 'a crate at 1 tile balances a hero at 2');
});
rule('seesaw: walk on from the low end, over the top and down again, without a stumble', () => {
  for (const w of [3, 5, 7, 9]) { const [lv, s] = onSeesaw(w), p = place(lv.fire, 14 - w / 2 - 1); let air = 0, lost = 0; until(lv, () => { if (p.deck) { air = 0; } else if (Math.abs(mid(p) - 14.5) < w / 2 - .3 && ++air > 3) lost++; return mid(p) > 14.5 + w / 2 + 1; }, { fire: R }); assert(!lost, w + ' wide: lost the plank'); assert(s.k > .9 || w < 5, 'tipped behind the walker'); run(lv, .3); assert(p.onGround && Math.abs(feet(p) - 19) < .01); }
});
rule('seesaw: landing on the high end throws the other up at 1.25 times the speed, 560 to 900', () => {
  const throwFrom = (drop, ents = [], who = l => l.water, set) => { const [lv, s] = onSeesaw(7, ents); const low = s.deck.top({ x: 11.6 * T, w: 0 }) / T; if (set) set(lv, low); else place(lv.water, 11.6, low); run(lv, .2); place(lv.fire, 17.4, 17.4 - drop); let v = 0; until(lv, () => { v = Math.max(v, -who(lv).vy); return v > 100; }); return [v, rise(lv, who(lv)), lv, s]; };
  const [v1, h1] = throwFrom(.4), [v2, h2] = throwFrom(3.2), [v3, h3] = throwFrom(9); near(v1, 560, 15); near(h1, 2.9, .2); near(v2, 1.25 * Math.sqrt(2 * 1500 * 3.2 * T), 40, 'a full jump'); near(h3, 7.5, .3); near(v3, 900, 15); fact('seesaw throw after a jump of 3.2 tiles, tiles', h2); fact('after a fall of 9', h3);
  const [, , lv] = throwFrom(3.2); assert(lv.water.dashOk !== false && count(lv, 'fling') === 1);
  const [vb] = throwFrom(3.2, [{ t: 'box', x: 11, y: 17 }], l => l.boxes[0], l => place(l.water, 28)); near(vb, v2, 20, 'a crate flies as well'); const [vp] = throwFrom(3.2, [{ t: 'pip', x: 11, y: 17 }], l => l.pips[0], l => { place(l.water, 11.4); }); assert(vp > 500, 'and Pip');
});
rule('seesaw: no throw from the low end or beside the pivot; nobody is pressed into the ceiling', () => {
  const [lv, s] = onSeesaw(); place(lv.water, 17.4, 17.3); run(lv, 1); assert(s.k > .9); place(lv.fire, 17, 14); run(lv, 1); assert.equal(count(lv, 'fling'), 0);
  const low = open([{ t: 'seesaw', x: 14, y: 18 }], [[10, 16, '#', 3]]), q = low.seesaws[0]; place(low.water, 11.6, 19); q.k = -1; run(low, .2); place(low.fire, 17.4, 12); run(low, 3); assert(low.roomAt(low.water, low.water.x, low.water.y), 'free'); assert(!low.deaths);
});
rule('bell: a true pendulum; walking pushes it, a dash pushes hard, strong swings ring for 3 s', () => {
  const lv = open([{ t: 'bell', x: 14, y: 11, len: 6.8, id: 'A' }, { t: 'lever', x: 29, y: 18, id: 'Z' }]), b = lv.bells[0], p = place(lv.water, 11); place(lv.fire, 28); let most = 0; run(lv, 1.5, () => { most = Math.max(most, b.a); return { water: R }; }); assert(most > .15 && most < .75, 'one push ' + most); fact('bell, one walking push, rad', most);
  const d = open([{ t: 'bell', x: 14, y: 11, len: 6.8, id: 'A' }]), c = d.bells[0], q = place(d.fire, 9.5); place(d.water, 28); run(d, .3, { fire: R }); run(d, .1, { fire: RJ }); Q.tick(d, { fire: R }); run(d, .25, { fire: RJ }); assert.equal(count(d, 'bellHit'), 1); let top = 0; until(d, () => { top = Math.max(top, c.a); return count(d, 'bell') > 0; }); fact('bell after a dash, rad', top); assert(top > .7, 'dash ' + top); near(c.rings, 3, .05); assert(d.trigger('A') || (Q.tick(d), d.trigger('A'))); place(q, 3); const t = d.time; until(d, () => !c.on, {}, 3000); fact('bell rings after one dash for, s', d.time - t); assert(d.time - t > 3);
  const f = open([{ t: 'bell', x: 14, y: 4, len: 6 }]), e = f.bells[0]; e.a = .3; let turns = 0, was = 0, first = 0; run(f, 6, () => { if (was < 0 && e.v >= 0) { turns++; if (turns === 1) first = f.time; if (turns === 2) near(f.time - first, 2 * Math.PI * Math.sqrt(6 * T / 1500), .08, 'period'); } was = e.v; });
});
rule('bell: its crown carries a hero, and a jump takes the speed along', () => {
  const lv = open([{ t: 'bell', x: 14, y: 5, len: 7 }]), b = lv.bells[0], p = lv.water; place(lv.fire, 28); b.a = -.9; lv.placeCrown(b); place(p, (b.deck.x + b.deck.w / 2) / T, b.deck.y / T); Q.tick(lv); let least = 99; run(lv, 4, () => { assert(p.deck === b.deck, 'fell off at ' + b.a.toFixed(2)); least = Math.min(least, mid(p)); }); assert(least < 10.5);
  until(lv, () => Math.abs(b.a) < .05 && b.v > 0); run(lv, .02); const x = p.x, v = b.deck.vx; assert(v > 200); run(lv, .5, { water: J }); near(p.x - x, Math.min(v, C.DRIFT) * .5, 30, 'flies on'); assert(!lv.deaths);
});
rule('bell: fast, it breaks stone and throws crates; slow, it bounces off', () => {
  const swing = a => { const lv = open([{ t: 'bell', x: 14, y: 5, len: 8 }, { t: 'crack', x: 17, y: 12, h: 2, id: 'S' }]), b = lv.bells[0]; place(lv.water, 28); place(lv.fire, 29); b.a = -a; run(lv, 3); return [lv.cracks[0].on, count(lv, 'clang'), lv]; };
  assert(swing(.9)[0], 'broken'); assert(!swing(.34)[0], 'held');
  const lv = open([{ t: 'bell', x: 14, y: 11, len: 7 }, { t: 'box', x: 15, y: 18 }]), b = lv.bells[0], c = lv.boxes[0], from = c.x; place(lv.water, 28); place(lv.fire, 3); b.a = -1; run(lv, 2); assert(c.x - from > 2 * T, 'crate flew ' + (c.x - from) / T); fact('crate thrown by a bell, tiles', (c.x - from) / T);
  const w = open([{ t: 'bell', x: 14, y: 11, len: 7 }], [[16, 11, '#', 1, 8]]), h = place(w.water, 15.5); place(w.fire, 28); w.bells[0].a = -1; for (let i = 0; i < 400; i++) { Q.tick(w, { water: i % 50 < 25 ? L : R }); assert(w.roomAt(h, h.x, h.y), 'squeezed'); } until(w, () => mid(h) < 12, { water: L }, 600);
});
rule('mill: a turn in `sec` seconds, level arms, riders go all the way round', () => {
  const lv = open([{ t: 'mill', x: 15, y: 9, r: 5 }]), m = lv.mills[0], d = m.arms[0], p = lv.water; place(lv.fire, 28); near((d.x + d.w / 2) / T, 15.5, .01); near(d.y / T, 4.5, .01); place(p, 15.5, 4.5); run(lv, 3.5); near((d.x + d.w / 2) / T, 20.5, .05, 'a quarter after 3.5 s'); run(lv, 10.5); assert(p.deck === d, 'still aboard'); near(feet(p), 4.5, .05); near(mid(p), 15.5, .1); fact('mill r5 sec14, px/s', 2 * Math.PI * 5 * T / 14);
  const s = open([{ t: 'mill', x: 15, y: 9, r: 4, when: 'A', dir: -1 }, { t: 'lever', x: 24, y: 18, id: 'A' }]), q = s.mills[0]; run(s, 1); assert.equal(q.turn, 0); s.levers[0].state = 1; run(s, 2); assert(q.turn < -.5); s.levers[0].state = 0; run(s, 1); const t = q.turn; run(s, 1); assert.equal(q.turn, t);
});
rule('mill and decks: a ceiling or a wall lets the rider off unhurt, never inside stone', () => {
  const lv = open([{ t: 'mill', x: 15, y: 10, r: 5 }], [[13, 4, '#', 5]]), p = lv.water, d = lv.mills[0].arms[3]; place(lv.fire, 28); place(p, mid(d), d.y / T); run(lv, 14, () => { assert(lv.roomAt(p, p.x, p.y), 'inside stone'); }); assert(!lv.deaths && p.onGround);
});
rule('sway: sags 0.9 tiles under one hero, 1.5 at most, and never lets anyone through', () => {
  const lv = open([{ t: 'sway', x: 9, y: 13, w: 9 }], [[1, 13, '#', 8], [18, 13, '#', 13]]), s = lv.sways[0], p = lv.fire; place(lv.water, 28, 13); place(p, 13.5, 13); run(lv, 2); near(s.sag / T, .9, .03, 'one'); fact('rope bridge, one hero, tiles', s.sag / T); place(lv.water, 13.5, 13.5); run(lv, 2); near(s.sag / T, 1.27, .03, 'two'); fact('two heroes', s.sag / T);
  for (const kind of ['fire', 'water']) { place(lv.mate(lv[kind]), 28, 13); const q = place(lv[kind], 7, 13); let i = 0; until(lv, () => mid(q) > 20, l => ({ [kind]: { dir: 1, jump: kind === 'fire' ? i++ % 50 < 20 || i % 50 === 24 : false } })); near(feet(q), 13, 2.9); run(lv, 1); near(feet(q), 13, .01, kind + ' got across'); }
  place(p, 16, 12.5); place(lv.water, 28, 13); run(lv, 2); assert(s.low > .7, 'the low point is under the hero ' + s.low); place(p, 28, 13); run(lv, 2); assert.equal(s.sag, 0);
});
rule('target: needs more than 300 px/s, from a hero, a crate or Pip, and stays hit', () => {
  const lv = open([{ t: 'target', x: 10, y: 12, id: 'A' }]), p = lv.fire, t = lv.targets[0]; place(lv.water, 25); place(p, 10.5, 14.5); p.vy = -290; run(lv, .3); assert(!t.on, 'too slow'); place(p, 10.5, 11); run(lv, .02); assert(!t.on); place(p, 10.5, 9); until(lv, () => t.on, {}, 60); run(lv, 2); assert(lv.trigger('A'));
  const c = open([{ t: 'target', x: 10, y: 14, id: 'A' }, { t: 'box', x: 10, y: 8 }]); run(c, 1); assert(c.targets[0].on); const d = open([{ t: 'target', x: 12, y: 12 }]), q = place(d.fire, 10, 13); place(d.water, 25); Q.tick(d, { fire: RJ }); run(d, .2, { fire: RJ }); assert(d.targets[0].on, 'a dash hits it');
});
rule('storm: starts when someone sets out, 55 px/s, eases off when far behind, crawls beside a waiting hero', () => {
  const lv = open([{ t: 'storm' }]), s = lv.storms[0]; run(lv, 2); assert(!s.going); until(lv, () => s.going, { fire: R }, 120); place(lv.fire, 5); place(lv.water, 6); run(lv, .6); const x = s.x; run(lv, 1, (l, i) => ({ fire: i % 10 < 5 ? L : R, water: i % 10 < 5 ? L : R })); near(s.x - x, 55, 1); place(lv.fire, 20); place(lv.water, 21); run(lv, .5); const y = s.x; run(lv, 1); near(s.x - y, 27.5, 1, 'easy'); s.x = 17.5 * T; run(lv, 1.5); const z = s.x; run(lv, 1); near(s.x - z, 19, 1.5, 'crawl');
  place(lv.water, 25); lv.fire.x = s.x - 30; Q.tick(lv); assert(lv.fire.bubbled && lv.deaths === 1, 'deadly'); run(lv, .3); assert(!lv.dying);
  const w = open([{ t: 'storm', start: 'A', speed: 90 }, { t: 'lever', x: 20, y: 18, id: 'A' }, { t: 'pip', x: 3, y: 18 }]); place(w.water, 25); run(w, 1, { fire: R }); assert(!w.storms[0].going); w.levers[0].state = 1; place(w.fire, 24); run(w, 6); assert(w.storms[0].x > 4 * T && w.pips[0].x > w.storms[0].x, 'Pip keeps ahead');
});

/* =========================== Realm III =========================== */
const withEcho = (more = [], edits = [], e = {}) => { const lv = open([{ t: 'echo', x: 8, y: 18, sec: 2, ...e }, ...more], edits); place(lv.water, 28); place(lv.fire, 6); return [lv, lv.echoes[0]]; };
rule('echo: records from the step onto the plate, then does exactly the same once, and is gone', () => {
  const [lv, e] = withEcho(), way = []; until(lv, () => e.state === 'rec', { fire: R }); const from = lv.fire.x;
  for (let i = 0; i < 119; i++) { way.push([lv.fire.x, lv.fire.y]); Q.tick(lv, { fire: i < 30 ? R : i < 50 ? RJ : i < 90 ? {} : LJ }); } until(lv, () => e.live); near(lv.time - when(lv, 'echoRec'), 2, .03, 'recording'); near(e.x, from, 4, 'it starts where the hero did'); place(lv.fire, 24);
  let worst = 0; for (let i = 0; i < 116; i++) { worst = Math.max(worst, Math.hypot(e.x - way[i][0], e.y - way[i][1])); Q.tick(lv); } assert(worst < 9, 'strays ' + worst); run(lv, .2); assert.equal(e.state, 'idle'); assert.equal(count(lv, 'echoPlay'), 1); assert(!e.head.on);
});
rule('echo: presses buttons, also those of its hero alone, and pushes a crate; `who` picks the hero', () => {
  for (const only of [undefined, 'fire', 'water']) { const [lv, e] = withEcho([{ t: 'button', x: 12, y: 18, id: 'A', ...only && { only } }]); until(lv, () => e.state === 'rec', { fire: R }); until(lv, () => mid(lv.fire) > 12.5, { fire: R }); until(lv, () => e.live); place(lv.fire, 20); let on = 0; until(lv, () => { on += lv.trigger('A') ? 1 : 0; return e.state === 'idle'; }); assert(only === 'water' ? !on : on > 50, only + ': ' + on); }
  const [lv, e] = withEcho([{ t: 'box', x: 12, y: 18 }]); until(lv, () => e.state === 'rec', { fire: R }); until(lv, () => e.live, { fire: R }); lv.boxes[0].x = 11 * T; place(lv.fire, 25); run(lv, 2.2); assert(lv.boxes[0].x > 14 * T, 'crate at ' + lv.boxes[0].x / T);
  const [l2, e2] = withEcho([], [], { who: 'water' }); run(l2, 1, { fire: R }); assert.equal(e2.state, 'idle');
});
rule('echo: its head carries a hero, it is a partner for the steam hop, and lifts carry it', () => {
  let [lv, e] = withEcho(); until(lv, () => e.state === 'rec', { fire: R }); const at = lv.fire.x; until(lv, () => e.live); place(lv.water, (at + 13) / T, 17.5); place(lv.fire, 22); run(lv, .5); assert(lv.water.onGround); near(feet(lv.water), e.y / T, .01, 'on its head');
  [lv, e] = withEcho(); until(lv, () => e.state === 'rec', { fire: R }); run(lv, .4, { fire: R }); until(lv, () => e.live); place(lv.fire, 22); run(lv, .8); place(lv.water, mid(e) + .2); run(lv, .1); const h = rise(lv, lv.water, { water: J }); near(h, 6.75, .15, 'steam hop'); assert.equal(count(lv, 'hop'), 1);
  [lv, e] = withEcho([{ t: 'plat', x: 7, y: 18.6, w: 3, to: { x: 7, y: 12 }, id: 'A' }, { t: 'lever', x: 25, y: 18, id: 'A' }], [[7, 19, '.', 3]]); e.py = 18.6 * T; place(lv.fire, 8.5, 18.6); until(lv, () => e.live); place(lv.fire, 22); lv.levers[0].state = 1; run(lv, 1.5); assert(feet(e) < 14.7 && e.onGround, 'the lift took it up: ' + feet(e));
  [lv, e] = withEcho(); until(lv, () => e.state === 'rec', { fire: R }); run(lv, .3); until(lv, () => lv.fire.onGround && !(lv.fire.y > 0 && lv.fire.vy), { fire: {} }); const tail = [...Array(40)].map((_, i) => i < 20 ? J : {}); tail.forEach(a => Q.tick(lv, { fire: a })); until(lv, () => e.live); place(lv.fire, 22); place(lv.water, mid(e), e.y / T); let top = 99; until(lv, () => { top = Math.min(top, feet(lv.water)); return e.state === 'idle'; }); assert(top < 15.2, 'rides a jumping echo up to ' + top);
});
rule('echo: a fall ends the recording, a second step starts anew, two plates work side by side', () => {
  const [lv, e] = withEcho(); until(lv, () => e.state === 'rec', { fire: R }); run(lv, .8, { fire: R }); lv.kill(lv.fire, 'goo'); run(lv, .1); assert.equal(e.state, 'play'); near(e.tape.length / 120, .8, .05);
  const [l2, e2] = withEcho([{ t: 'echo', x: 20, y: 18, sec: 2 }]); until(l2, () => e2.state === 'rec', { fire: R }); run(l2, 1, { fire: R }); run(l2, .1); until(l2, () => e2.t < .1, { fire: L }); assert.equal(count(l2, 'echoRec'), 2); place(l2.water, 20.5); run(l2, .2); assert.equal(l2.echoes[1].state, 'rec'); run(l2, 1.95); assert(l2.echoes.every(x => x.live)); assert.equal(l2.echoes[1].kind, 'water');
});
const onRails = (e = {}, more = [], edits = []) => { const lv = open([{ t: 'cart', path: [{ x: 6, y: 18 }, { x: 20, y: 18 }], id: 'A', ...e }, ...more], edits); place(lv.water, 28); place(lv.fire, 2); return [lv, lv.carts[0]]; };
rule('cart: a walker steps in, half a second of bell, then it leaves; speeds 225, 90 and 150', () => {
  const speed = (who, a) => { const [lv, c] = onRails(); for (const k of who) place(lv[k], k === 'fire' ? 6.1 : 6.9, 18.72); until(lv, () => c.mode === 'run'); near(lv.time, .52, .06, 'bell'); run(lv, 1, a); for (const k of who) assert(lv[k].deck === c.deck, k + ' is aboard'); return c.v; };
  near(speed(['fire']), 225, 1); near(speed(['water']), 90, 1); near(speed(['fire', 'water']), 150, 1);
  const [lv, c] = onRails(); until(lv, () => c.aboard, { fire: R }); assert(mid(lv.fire) > 5.5); run(lv, 1.2); assert(c.v > 200 && lv.fire.deck === c.deck, 'walked in');
  const [l2, c2] = onRails(); run(l2, 2.5, { fire: R }); assert(mid(l2.fire) > 12 && c2.mode !== 'run' && c2.s === 0, 'a hero running through does not take it along'); run(l2, 1); assert.equal(c2.mode, 'wait');
});
rule('cart: the sides hold walkers, a jump gets out and keeps the speed; at the end id is true and both may walk out', () => {
  const [lv, c] = onRails(); place(lv.fire, 6.5, 18.72); until(lv, () => c.mode === 'run'); run(lv, 1, { fire: R }); assert(lv.fire.deck === c.deck, 'held at the front'); run(lv, .5, { fire: L }); assert(lv.fire.deck === c.deck, 'held at the back'); const x = lv.fire.x, s = c.s; run(lv, .3, { fire: J }); assert(!lv.fire.deck); near(lv.fire.x - x, c.s - s, 8, 'jumps along with it');
  until(lv, () => c.mode === 'wait'); near(c.x / T, 20.5, .01); assert(c.far.on); run(lv, .05); assert(lv.trigger('A')); run(lv, .8, { fire: R }); assert(mid(lv.fire) > 21.6 && lv.fire.onGround && Math.abs(feet(lv.fire) - 19) < .01, 'walks out'); assert.equal(c.mode, 'wait');
});
rule('cart: Jac brakes it to a stop anywhere, also with Jay aboard; it stays until someone runs forward', () => {
  for (const both of [false, true]) { const [lv, c] = onRails(); place(lv.water, 6.9, 18.72); if (both) place(lv.fire, 6.1, 18.72); until(lv, () => c.mode === 'run'); run(lv, 1.5); const s = c.s; until(lv, () => c.mode === 'halt', { water: L }); assert(c.s - s < 1.6 * T, 'stops within ' + (c.s - s) / T); run(lv, 2); assert.equal(c.v, 0); const at = c.s; until(lv, () => c.mode === 'run', { [both ? 'fire' : 'water']: R }); near(c.s, at, 1); run(lv, 1); assert(c.s > at + 50); }
  const [lv, c] = onRails(); place(lv.fire, 6.5, 18.72); until(lv, () => c.mode === 'run'); run(lv, .5, { fire: L }); assert(c.v > 100, 'Jay cannot brake');
});
rule('cart: comes back when called at an end, goes back with whoever boards there, carries crates, waits at a gate', () => {
  const [lv, c] = onRails(); place(lv.water, 21.2); until(lv, () => c.mode === 'run'); assert(c.call === 1); until(lv, () => c.aboard); run(lv, .2); assert(lv.water.deck === c.deck, 'the caller is taken aboard'); until(lv, () => c.mode === 'run' && c.dir < 0); until(lv, () => c.mode === 'wait'); assert.equal(c.s, 0);
  const [l2, c2] = onRails({}, [{ t: 'box', x: 12, y: 18 }, { t: 'plat', x: 16, y: 15, h: 4, to: { x: 16, y: 10 }, id: 'G' }, { t: 'lever', x: 24, y: 18, id: 'G' }]); place(l2.fire, 6.3, 18.72); run(l2, 4); near(l2.boxes[0].x + 17, c2.x, 20, 'crate aboard'); assert(c2.blocked && c2.x < 16 * T, 'waits at the gate'); assert(l2.fire.deck === c2.deck); l2.levers[0].state = 1; run(l2, 3); assert(c2.far.on && l2.boxes[0].x > 19 * T, 'on it goes');
});
rule('cart: takes along whoever called it, waits for a hero who hops in it, and a hero carried past a lever throws it', () => {
  const lv = open([{ t: 'cart', path: [{ x: 6, y: 18 }, { x: 24, y: 18 }], id: 'A' }, { t: 'lever', x: 14, y: 18, id: 'L' }]), c = lv.carts[0]; place(lv.water, 29); place(lv.fire, 24); until(lv, () => c.x / T > 23.9); until(lv, () => lv.fire.deck === c.deck, null, 120); until(lv, () => c.x / T < 23, null, 120); // called from the far end, scooped up, and off again by itself
  lv.levers[0].state = 1; until(lv, () => c.x / T < 12); assert.equal(lv.levers[0].state, 0, 'thrown in passing');
  const h = open([{ t: 'cart', path: [{ x: 5, y: 18 }, { x: 27, y: 18 }], id: 'A' }]); place(h.water, 29.5); place(h.fire, 5.5, 18.72); until(h, () => h.carts[0].x / T > 9); run(h, .35, { fire: J }); assert(!h.fire.deck); until(h, () => h.fire.onGround); assert(h.fire.deck === h.carts[0].deck, 'the cart is there for the landing');
});
rule('cart: slopes, a branch while `when` is true, and a loop', () => {
  const alt = { at: 1, path: [{ x: 20, y: 14 }], when: 'L', id: 'B' }, def = { path: [{ x: 6, y: 18 }, { x: 12, y: 18 }, { x: 22, y: 18 }], alt }, lever = [{ t: 'lever', x: 25, y: 18, id: 'L' }];
  for (const up of [0, 1]) { const [lv, c] = onRails(def, lever); lv.levers[0].state = up; place(lv.fire, 6.5, 18.72); let most = 0; until(lv, () => { most = Math.max(most, Math.abs(feet(lv.fire) * T + 10 - c.y)); return c.mode === 'wait' && c.s > 0; }); assert(most < 2, 'stands firm on the slope ' + most); near(c.y / T, up ? 15 : 19, .01); assert.equal(c.side.on, !!up); assert.equal(c.far.on, !up); place(lv.fire, 2); place(lv.water, up ? 22.5 : 2); if (up) { until(lv, () => c.far.on); near(c.y / T, 19, .01, 'called over to the other end'); } }
  const [lv, c] = onRails({ loop: true, path: [{ x: 6, y: 18 }, { x: 14, y: 18 }, { x: 14, y: 12 }, { x: 6, y: 12 }] }); place(lv.fire, 6.5, 18.72); until(lv, () => c.laps === 2, null, 1800); assert(c.far.on && lv.fire.deck === c.deck, 'round and round'); place(lv.fire, 25); until(lv, () => c.mode === 'wait', null, 1800); assert.equal(c.s, 0);
});
rule('glow: lights at a touch for sec seconds, warns for one, holds from above, and a new touch starts it again', () => {
  const lv = open([{ t: 'glow', x: 10, y: 15, w: 3 }]), g = lv.glows[0], p = place(lv.fire, 11, 14.5); place(lv.water, 25); run(lv, .3); assert(g.on && p.onGround); near(feet(p), 15, .01); const t = when(lv, 'glow'); until(lv, () => !g.on); near(when(lv, 'glowFade') - t, 3, .05); near(when(lv, 'glowOut') - t, 4, .05); run(lv, .5); assert(feet(p) > 16, 'down it goes');
  place(p, 11, 14.5); run(lv, 2.5); assert(g.on); run(lv, .9, { fire: J }); assert(g.left > 3, 'a hop lights it again'); place(p, 20); run(lv, 4.2); assert(!g.on); place(p, 11); const up = rise(lv, p, { fire: J }); assert(up > 2.9); run(lv, .5); assert(!p.onGround || feet(p) > 15 || g.on);
});
rule('glow: a bowl within 3 tiles and Pip\'s flame keep it lit; a thick one never closes on a hero', () => {
  const lv = open([{ t: 'glow', x: 10, y: 15, w: 3 }, { t: 'glow', x: 20, y: 15, w: 2 }, { t: 'brazier', x: 11, y: 18, id: 'F' }]); place(lv.fire, 2); place(lv.water, 28); lv.braziers[0].on = true; run(lv, 6); assert(lv.glows[0].on && !lv.glows[1].on); lv.braziers[0].on = false; run(lv, 4.1); assert(!lv.glows[0].on);
  const b = open([{ t: 'glow', x: 10, y: 16, w: 2, h: 3 }]), g = b.glows[0], p = place(b.fire, 11); place(b.water, 25); run(b, 1); assert(g.left > 0 && !g.on, 'waits for the hero to leave'); until(b, () => g.on, { fire: R }); assert(p.x >= 12 * T - 1); run(b, .5, { fire: L }); near(p.x, 12 * T, 1, 'a wall now');
  const f = open([{ t: 'glow', x: 9, y: 18, w: 1, h: 2 }, { t: 'pip', x: 6, y: 18 }]); place(f.water, 25); place(f.fire, 4); f.pips[0].face = 1; f.pips[0].flame = 1.5; run(f, .1); assert(f.glows[0].on);
});
rule('glow: with `when` it can be lit only while that switch is on; what glows fades in its own time', () => {
  const lv = open([{ t: 'glow', x: 10, y: 15, w: 3, when: 'A' }, { t: 'button', x: 20, y: 18, id: 'A' }]), g = lv.glows[0], p = lv.fire; place(lv.water, 25); place(p, 11, 14.5); run(lv, .3); assert(!g.on && feet(p) > 15.2, 'asleep: he falls through'); place(lv.water, 20.5); run(lv, .2); assert(g.awake && count(lv, 'glowWake') === 1); place(p, 11, 14.5); run(lv, .3); assert(g.on && p.onGround); place(lv.water, 25); place(p, 2); run(lv, 2); assert(g.on, 'still glowing'); run(lv, 2.2); assert(!g.on && !g.awake);
});
rule('chimes: one sound per step, a song in order opens for good, a mistake starts it over, an echo plays too', () => {
  const ents = [1, 2, 3].map((note, i) => ({ t: 'chime', x: 8 + 3 * i, y: 18, note })).concat([{ t: 'song', notes: [1, 3, 2], id: 'S' }]), lv = open(ents), s = lv.songs[0], step = x => { place(lv.fire, x + .5); run(lv, .4); place(lv.fire, 2); run(lv, .1); }; place(lv.water, 28);
  step(8); assert.equal(s.k, 1); step(11); assert.equal(s.k, 0); assert.equal(count(lv, 'songWrong'), 1); step(8); step(14); assert.equal(s.k, 2); step(8); assert.equal(s.k, 1, 'a wrong note that is also the first'); step(14); step(11); assert(s.on && lv.trigger('S')); step(8); assert(s.on); assert.equal(count(lv, 'chime'), 8);
  const l2 = open([{ t: 'chime', x: 10, y: 18, note: 1 }, { t: 'chime', x: 20, y: 18, note: 2 }, { t: 'song', notes: [2, 1], id: 'S' }, { t: 'echo', x: 8, y: 18, sec: 1 }]); place(l2.water, 19); place(l2.fire, 7); until(l2, () => l2.echoes[0].state === 'rec', { fire: R }); run(l2, .9, { fire: R }); place(l2.fire, 14); run(l2, .2); place(l2.water, 20.5); run(l2, .1); assert.equal(l2.songs[0].k, 1); until(l2, () => l2.songs[0].on);
});

/* =========================== Realm IV =========================== */
rule('beat: two sets take turns every 4 beats of level time, the last beat warns, and nobody is ever closed in', () => {
  const lv = open([{ t: 'beat', x: 8, y: 15, w: 3, phase: 0 }, { t: 'beat', x: 14, y: 16, w: 2, h: 3, phase: 1 }]), [a, b] = lv.beats, log = []; place(lv.fire, 9.5, 15); place(lv.water, 15); let was = '';
  for (let i = 0; i < 620; i++) { Q.tick(lv); const now = (a.on ? 'A' : '') + (b.on ? 'B' : ''); if (now !== was) log.push([now, +lv.time.toFixed(2)]); was = now; if (i === 118) { assert(lv.fire.onGround); near(feet(lv.fire), 15, .01); assert(a.warn > 0 && !b.on); } if (i === 60) assert(!a.warn); }
  assert.equal(log[0][0], 'A'); assert.equal(log[1][0], '', 'B waits: Jac stands inside'); near(log[1][1], 2.5, .03); assert.equal(log[2][0], 'A'); near(log[2][1], 5, .03); assert(lv.water.x > 0 && !b.on); assert(lv.heard.some(h => h[0] === 'beatWarn' && Math.abs(h[1] - 1.875) < .03));
  until(lv, () => b.on, { water: R }); assert(lv.water.x >= 16 * T - 1 && lv.time % 5 > 2.4); const c = open([{ t: 'beat', x: 8, y: 15, w: 2, phase: 0, bpm: 60, beats: 2 }]); run(c, 2.1); assert(!c.beats[0].on); run(c, 2); assert(c.beats[0].on);
});
rule('shift: a second of rumble, then it slides 160 px/s with everyone on it, and back when the switch is off', () => {
  const lv = open([{ t: 'shift', id: 'A', blocks: [{ x: 8, y: 16, w: 3, h: 1, to: { x: 14, y: 13 } }] }, { t: 'lever', x: 25, y: 18, id: 'A' }]), s = lv.shifts[0], q = s.slabs[0]; place(lv.fire, 9.5, 16); place(lv.water, 28); run(lv, .2); assert.equal(q.h, T); lv.levers[0].state = 1; const t = lv.time; until(lv, () => q.x > 8 * T); near(lv.time - t, 1, .04, 'rumble'); run(lv, .5); near(Math.hypot(q.vx || q.x - 8 * T, q.y - 16 * T), 80, 8, 'speed'); until(lv, () => !q.moving && q.x > 13 * T); near(q.x, 14 * T, .1); near(feet(lv.fire), 13, .02); near(mid(lv.fire), 15.5, .1, 'carried'); lv.levers[0].state = 0; run(lv, 4); near(q.x, 8 * T, .1); near(feet(lv.fire), 16, .02);
  const e = open([{ t: 'shift', every: 4, blocks: [{ x: 8, y: 12, w: 2, h: 2, to: { x: 12, y: 12 } }] }]), p = e.shifts[0].slabs[0]; run(e, 3.5); assert(e.shifts[0].rumble > .4 && p.x === 8 * T); run(e, 1.6); near(p.x, 12 * T, .1); near(when(e, 'slide'), 4, .03); run(e, 4); near(p.x, 8 * T, .1);
});
rule('shift: never crushes; a slab that is blocked by a hero, a crate or a friend on top waits and goes on later', () => {
  const lv = open([{ t: 'shift', id: 'A', blocks: [{ x: 10, y: 13, w: 3, h: 2, to: { x: 10, y: 17 } }] }, { t: 'lever', x: 25, y: 18, id: 'A', }]), q = lv.shifts[0].slabs[0]; place(lv.fire, 11.5); place(lv.water, 28); lv.levers[0].state = 1; run(lv, 3); assert(q.jam && q.y + q.h <= lv.fire.y + .5, 'stops above the head'); assert(!lv.fire.dead && lv.roomAt(lv.fire, lv.fire.x, lv.fire.y)); run(lv, 1, { fire: R }); run(lv, .5); near(q.y, 17 * T, .1, 'goes on');
  const w = open([{ t: 'shift', id: 'A', blocks: [{ x: 24, y: 16, w: 3, h: 3, to: { x: 28, y: 16 } }] }, { t: 'lever', x: 5, y: 18, id: 'A' }, { t: 'box', x: 28, y: 18 }]), r = w.shifts[0].slabs[0]; place(w.fire, 30.5); place(w.water, 3); w.levers[0].state = 1; run(w, 3); assert(r.jam, 'waits at ' + r.x / T); assert(w.roomAt(w.fire, w.fire.x, w.fire.y) && w.roomAt(w.boxes[0], w.boxes[0].x, w.boxes[0].y)); w.levers[0].state = 0; run(w, 3); near(r.x, 24 * T, .1);
  const c = open([{ t: 'shift', id: 'A', blocks: [{ x: 10, y: 14, w: 3, h: 1, to: { x: 10, y: 8 } }] }, { t: 'lever', x: 25, y: 18, id: 'A' }], [[9, 9, '#', 5]]), u = c.shifts[0].slabs[0]; place(c.fire, 11.5, 14); place(c.water, 28); c.levers[0].state = 1; run(c, 3); assert(u.jam && feet(c.fire) > 11.2 && !c.fire.dead, 'a ceiling above the rider');
});
const spout = (more = [], edits = [], e = {}) => { const lv = open([{ t: 'pour', x: 12, y: 9, h: 10, ...e }, ...more], [[6, 19, 'L', 14], ...edits]); place(lv.fire, 2); place(lv.water, 4); return [lv, lv.pours[0]]; };
rule('pour: 0.6 s of trickle, then deadly to Jay alone; stopped by stone, slabs and crates; off at once', () => {
  const lv = open([{ t: 'pour', x: 12, y: 9, h: 10, when: 'A' }, { t: 'lever', x: 25, y: 18, id: 'A' }, { t: 'box', x: 20, y: 18 }]), p = lv.pours[0]; place(lv.fire, 12.5); place(lv.water, 13); run(lv, .5); lv.levers[0].state = 1; run(lv, .55); assert(!lv.fire.dead && p.warn > 0 && p.len === 0, 'only a trickle'); until(lv, () => lv.fire.dead); assert(!lv.water.dead); near(lv.time - .5, 1.15, .15); run(lv, .5); near(p.len, 10 * T, 1); lv.boxes[0].x = 12 * T; lv.boxes[0].y = 14 * T; run(lv, .02); assert(p.len < 6 * T); lv.levers[0].state = 0; run(lv, .05); assert(p.len === 0);
});
rule('cloud: made on lava after 0.6 s, 2.5 tiles wide, rises a tile, carries Jay for 4 s, then a new one', () => {
  const [lv, p] = spout(), c = () => lv.clouds.filter(c => c.life > 0); until(lv, () => c().length); const t = lv.time; near(t, .6 + .55 + .6, .12); const d = c()[0].deck; near(d.w / T, 2.5, .01); near(d.y, 19 * T - 6, 1); place(lv.fire, 13.3, d.y / T); run(lv, 1.2); near(d.y, 18 * T - 6, .5); assert(lv.fire.deck === d && !lv.fire.dead); near(feet(lv.fire), d.y / T, .01); run(lv, 2); assert(lv.fire.deck === d); until(lv, () => !d.on); near(lv.time - t, 4, .05, 'life'); near(when(lv, 'cloudThin') - when(lv, 'cloud'), 3, .05); run(lv, .2); assert(c().length === 1, 'the next one');
});
rule('cloud: a gust blows it 60 px/s (force 2: 120), walls hold it, and the next forms once it is 3 tiles away', () => {
  for (const force of [1, 2]) { const [lv] = spout([{ t: 'gust', x: 4, y: 12, w: 24, h: 8, off: 0, force }]), c = lv.clouds[0]; until(lv, () => c.life > 0); const x = c.deck.x; run(lv, 1); near(c.deck.x - x, 60 * force, 2); place(lv.fire, (c.deck.x + 45) / T, c.deck.y / T); run(lv, .4); near(lv.fire.x + 13, c.deck.x + 45, 4, 'its rider stays put'); place(lv.fire, 2); until(lv, () => lv.clouds[1].life > 0); assert(c.life > 0 && c.deck.x - x > 2.7 * T); }
  const [lv] = spout([{ t: 'gust', x: 4, y: 12, w: 24, h: 8, off: 0, force: 2 }], [[16, 15, '#', 1, 4]]), c = lv.clouds[0]; until(lv, () => c.life > 0); run(lv, 2); near(c.deck.x + 90, 16 * T, 2, 'held by the wall');
  const [up] = spout([{ t: 'gust', x: 4, y: 5, w: 24, h: 15, off: 0, dir: 'up' }]), u = up.clouds[0]; until(up, () => u.life > 0); run(up, 2); near(19 * T - 6 - u.deck.y, 36 + 120, 4, 'lifted by an up gust');
});
const withPip = (more = [], edits = [], x = 7) => { const lv = open([{ t: 'pip', x, y: 18, grown: true }, ...more], edits); place(lv.water, 28); place(lv.fire, x + .5); return [lv, lv.pips[0]]; };
rule('grown Pip: breathes on a bowl, thorns or ice within 3 tiles ahead while it stands, for one second', () => {
  for (const [e, done] of [[{ t: 'brazier', x: 10, y: 18, id: 'F' }, l => l.braziers[0].on], [{ t: 'bramble', x: 10, y: 16, w: 1, h: 3 }, l => l.thorns.some(c => c.state)], [{ t: 'iceblock', x: 10, y: 17, w: 1, h: 2 }, l => l.iceblocks[0].melted]]) {
    const [lv, p] = withPip([e]); assert(p.w === 34 && p.grown); place(lv.fire, 7.9); p.face = 1; until(lv, () => done(lv), null, 240); assert(count(lv, 'inhale') >= 1 && when(lv, 'flame') - when(lv, 'inhale') > .3, e.t); run(lv, 1.5); assert(!p.flame);
  }
  const [far, p] = withPip([{ t: 'brazier', x: 13, y: 18, id: 'F' }]); p.face = 1; run(far, 3); assert(!far.braziers[0].on, 'too far'); const [back, q] = withPip([{ t: 'brazier', x: 4, y: 18, id: 'F' }]); q.face = 1; run(back, 3); assert(!back.braziers[0].on, 'behind it');
});
rule('grown Pip: carries whoever lands on its back for 3 s, 80 px/s up and 170 sideways, then rests 2 s', () => {
  const [lv, p] = withPip(), w = lv.water; until(lv, () => p.onGround); place(w, 7.6, 16); until(lv, () => p.flight > 0); const t = lv.time, y = p.y; run(lv, 1, { water: R }); assert(w.ride === p && p.hero === w); near(feet(w), (p.y + HL.GROWN.SEAT) / T, .02, 'in the saddle'); const x = p.x, y1 = p.y; run(lv, 1, { water: R }); near(p.x - x, 170, 3); near(y1 - p.y, 80, 2); until(lv, () => !w.ride); near(lv.time - t, 3, .05); assert(p.rest > 1.9); fact('grown Pip lifts a hero by, tiles', (y - p.y) / T);
  const top = feet(w); run(lv, .3); assert(!w.ride && feet(w) > top, 'no second ride while it rests'); until(lv, () => p.onGround && w.onGround); run(lv, 2); place(w, (p.x + 17) / T, p.y / T - 1); until(lv, () => w.ride === p); run(lv, .6); const before = w.y; Q.tick(lv, { water: J }); assert(!w.ride && w.vy < -300, 'a jump lets go'); run(lv, .2); assert(w.y < before); assert(p.flight === 0 && p.rest > 1.5);
  const [c, q] = withPip([], [[5, 13, '#', 6]]); until(c, () => q.onGround); place(c.water, 7.6, 16.5); until(c, () => q.flight > 0); run(c, 2.5); assert(c.water.y >= 13.9 * T && c.roomAt(c.water, c.water.x, c.water.y) && c.roomAt(q, q.x, q.y), 'under a ceiling it hovers');
});
rule('heart: one hero alone is not enough, both at once wake it for good; an echo counts as its hero', () => {
  const lv = open([{ t: 'heart', x: 12, y: 18, id: 'A' }]), h = lv.hearts[0]; place(lv.water, 28); place(lv.fire, 12); run(lv, 1); assert(!h.on && h.touch === 1); place(lv.fire, 5); place(lv.water, 13); run(lv, .2); assert(!h.on && h.touch === 2); place(lv.fire, 11.8); run(lv, .1); assert(h.on && lv.trigger('A')); place(lv.fire, 3); place(lv.water, 28); run(lv, 1); assert(h.on);
  const e = open([{ t: 'heart', x: 12, y: 18, id: 'A' }, { t: 'echo', x: 8, y: 18, sec: 2 }]); place(e.water, 28); place(e.fire, 6.5); until(e, () => e.echoes[0].state === 'rec', { fire: R }); run(e, 1.9, i => ({ fire: mid(e.fire) < 12.3 ? R : {} })); place(e.fire, 20); place(e.water, 12.6); until(e, () => e.hearts[0].on);
});
rule('sneeze: 70 px/s, deadly, and past its end it throws both heroes to their own doors', () => {
  const lv = open([{ t: 'sneeze', end: 20, from: 0 }]), s = lv.sneezes[0]; place(lv.fire, 7); place(lv.water, 9); s.from = lv.players.map(p => p.x); run(lv, .2); assert(!s.going); place(lv.fire, 8.8); run(lv, 1.5); near(s.v, 70, .1); place(lv.fire, 12); until(lv, () => !lv.players.every(p => !p.dead)); assert(lv.water.dead && !lv.fire.dead);
  const w = open([{ t: 'sneeze', end: 20 }], [[22, 12, '#', 1, 5]]); place(w.water, 9); place(w.fire, 7); w.fire.x += 60; until(w, () => w.fire.onGround); run(w, .3); w.fire.x += 30; run(w, .1); place(w.fire, 21); run(w, 3); assert(!w.sneezes[0].thrown, 'one alone does not set it off'); place(w.water, 21.4); until(w, () => w.sneezes[0].thrown); near(when(w, 'sneeze') - when(w, 'sneezeIn'), .7, .05, 'it breathes in first'); assert(w.fire.ride && w.water.ride); until(w, () => w.done, null, 200); assert(count(w, 'landed') === 2);
});

/* =========================== room 45: the Copycat =========================== */
const catRoom = (o = {}) => { const lv = (o.open || open)([{ t: 'copycat', x: 15, y: 13, id: 'K', plates: [{ x: 8, y: 18, phase: 1 }, { x: 23, y: 18, phase: 2, on: 'B' }] }, { t: 'button', x: 5, y: 18, id: 'B' }], [[13, 14, '#', 5]]); place(lv.fire, 11); place(lv.water, 27); return [lv, lv.copycats[0], ...lv.kittens]; };
const copying = (lv, c) => until(lv, () => c.state === 'copy'); // through the nap
const roundOn = (lv, c, hits) => { c.hits = hits; lv.catTo(c, 'copy'); };
rule('copycat: naps 2 s, then does exactly what Jay did 6 s ago, every step of the way', () => {
  const [lv, c, k] = catRoom(); near(copying(lv, c) + 1, 120, 1.1); const way = [], play = clumsy(3), t0 = lv.time; let worst = 0, seen = 0;
  for (let i = 0; i < 1100; i++) { const a = play().fire; if (mid(lv.fire) < 10 && a.dir < 0) a.dir = 1; if (k.mode === 'run') a.dir = a.jump = 0; Q.tick(lv, { fire: a }); way.push([mid(lv.fire), feet(lv.fire)]); if (k.mode === 'run') { const q = way[Math.max(0, i - 360)]; worst = Math.max(worst, Math.hypot(k.x / T - q[0], k.y / T - q[1])); seen++; } if (seen > 340) break; }
  assert(seen > 340); fact('Copycat, largest distance from the way 6 s ago, tiles', worst); assert(worst < .2, 'off by ' + worst); near(when(lv, 'catRing') - t0, 4, .05, 'the ring'); near(when(lv, 'catHop') - t0, 5.2, .05, 'the hop'); near(when(lv, 'catLand') - t0, 6, .05, 'the landing');
});
rule('copycat: a plate of this round stops it, the chandelier needs 0.7 s, then it is dizzy for 3 s and harmless', () => {
  const [lv, c, k] = catRoom(); copying(lv, c); until(lv, () => mid(lv.fire) < 7, { fire: L }); until(lv, () => mid(lv.fire) > 11, { fire: R }); until(lv, () => c.state === 'fall'); near(k.x / T, 8.5, .01, 'on the plate'); const t = lv.time; until(lv, () => c.state === 'dizzy'); near(lv.time - t, .7, .03); assert.equal(c.hits, 1);
  run(lv, .2); until(lv, () => mid(lv.fire) < 8.5, { fire: L }); assert(!lv.fire.dead, 'harmless'); until(lv, () => c.state === 'nap'); near(lv.time - t, 3.7, .05); assert(!lv.trigger('K')); until(lv, () => c.state === 'copy'); assert(!lv.kittens[0].live && lv.kittens[1].live, 'now it copies Jac');
  place(lv.fire, 14); until(lv, () => mid(lv.water) < 22, { water: L }); until(lv, () => mid(lv.water) > 27, { water: R }); run(lv, 6); assert.equal(c.state, 'copy', 'the second plate is asleep without the button'); roundOn(lv, c, 1); place(lv.fire, 5.5); place(lv.water, 27); until(lv, () => mid(lv.water) < 22, { water: L }); until(lv, () => mid(lv.water) > 27, { water: R }); until(lv, () => c.hits === 2);
});
rule('copycat: touching it while moving costs a bubble, a hero who stands still is a statue', () => {
  const [lv, c, k] = catRoom(); copying(lv, c); run(lv, 6.5); assert(k.mode === 'run' && !lv.fire.dead, 'it lands on a statue'); until(lv, () => mid(lv.fire) > 14, { fire: R }); assert(!lv.fire.dead, 'and lets him go'); run(lv, .4); until(lv, () => lv.fire.dead, { fire: L }, 200); assert(lv.fire.bubbled && !lv.water.dead && lv.falls === 1 && lv.dying <= 0);
  const len = k.len; run(lv, .5); near(k.len, len, .02, 'no tape from a bubble'); lv.fire.bubT = 9; until(lv, () => !lv.fire.dead, null, 1500); const q = []; until(lv, () => { q.push([k.x, k.y]); return k.x / T > 24; }, null, 900); assert(q.every((p, i) => !i || Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) < 45), 'it hops over, it does not jump about');
});
rule('copycat: both down costs only the round', () => {
  const [lv, c, k] = catRoom(), home = lv.starts.map(p => p.x); copying(lv, c); roundOn(lv, c, 1); if (lv.gems[0]) lv.gems[0].got = true; run(lv, 6.2); until(lv, () => mid(lv.water) < 20, { water: L }); run(lv, .4); until(lv, () => lv.water.dead, { water: R }, 200); const j = lv.kittens[1]; lv.fire.x = j.x - lv.fire.w / 2 - 40; lv.fire.y = j.y - lv.fire.h; lv.water.bubT = -99;
  until(lv, () => c.again === 1, { fire: R }, 200); assert(c.hits === 1 && c.state === 'nap' && lv.players.every(p => !p.dead) && lv.dying <= 0); lv.players.forEach((p, i) => near(p.x, home[i], 2)); run(lv, .7); run(lv, .2, { fire: R }); assert(lv.fire.x > home[0] + 5, 'in control again'); copying(lv, c);
});
rule('copycat: two kittens must be on both plates; one waits 1.5 s, shrugs, and never falls further behind', () => {
  const [lv, c, k, j] = catRoom(); copying(lv, c); roundOn(lv, c, 2); assert(k.live && j.live); until(lv, () => mid(lv.fire) < 7, { fire: L }); until(lv, () => mid(lv.fire) > 11, { fire: R }); until(lv, () => k.plate); const t = lv.time; until(lv, () => count(lv, 'catShrug')); near(lv.time - t, 1.7, .2, 'it waits'); assert.equal(c.state, 'copy'); run(lv, 9); near(k.lag, 0, .02, 'made up for');
  roundOn(lv, c, 2); lv.kittens.forEach(q => Object.assign(q, { tail: null, len: 0, lag: 0, plate: 0, wait: 0, spent: false })); place(lv.fire, 8.5); place(lv.water, 23.5); run(lv, 1); until(lv, () => mid(lv.fire) > 12 && mid(lv.water) > 27, { fire: R, water: R }); until(lv, () => c.state === 'fall'); until(lv, () => c.state === 'friend'); assert(c.hits === 3 && lv.trigger('K')); run(lv, 1);
  place(lv.fire, 15.5, 11); run(lv, .05); let top = 99; until(lv, () => { top = Math.min(top, feet(lv.fire)); return lv.fire.vy > 0 && top < 11; }); fact('a bounce on the friendly Copycat, tiles', 12.7 - top); assert(12.7 - top > 5.5); run(lv, 8); assert(!lv.fire.dead && !lv.water.dead, 'a friend hurts nobody');
});
rule('copycat: the same inputs give the same run, also from a state saved halfway', () => {
  const go = lv => { const play = clumsy(41); return s => run(lv, s, () => play()); }, [a] = catRoom(), [b] = catRoom(), pa = go(a), pb = go(b), all = l => JSON.stringify([l.packTale(), l.players.map(p => [p.x, p.y]), l.kittens.map(k => [k.x, k.y, k.len, k.lag])]); Game.level = a; pa(22); Game.level = b; pb(13); const kept = Q.save(b); run(b, 3, { fire: R, water: LJ }); Q.load(b, kept); pb(9); assert.equal(all(b), all(a));
});

/* =========================== rooms 55 and 60: the mother dragon =========================== */
const chaseRoom = () => { const lv = open([{ t: 'sneeze', from: 0, speed: 36, hurry: 60, warn: 3, start: 'A', end: 24 }, { t: 'timer', x: 10, y: 18, id: 'A', dur: 60 }, { t: 'bridge', x: 12, y: 14, w: 2, id: 'A' }]); run(lv, .2); return [lv, lv.sneezes[0]]; };
rule('the chase: sleeps until the rune, 3 s of warning, faster from afar, holds its breath, and a catch is no fall', () => {
  const [lv, s] = chaseRoom(), home = lv.players.map(p => p.x); place(lv.water, 14); run(lv, 2); assert(!s.ah && !s.going); place(lv.fire, 10.5); run(lv, .3); place(lv.fire, 16); assert(s.ah > 0); const t0 = when(lv, 'ah'); until(lv, () => s.going); near(lv.time - t0, 3, .1, 'warning'); assert.equal(count(lv, 'ah'), 3);
  const x0 = s.x; run(lv, 1); near(s.v, 60, .5); assert(s.x - x0 > 30); until(lv, () => s.breath); run(lv, .6); near(s.v, 0, .5); until(lv, () => 14 - s.x / T < 8 && !s.breath); run(lv, .7); near(s.v, 36, .5);
  const gem = lv.gems[0]; if (gem) gem.got = true; until(lv, () => s.puffs === 1, null, 1500); assert(!s.going && !s.ah && lv.falls === 0 && lv.players.every(p => !p.dead)); run(lv, .7); assert(!lv.trigger('A'), 'the rune rests'); lv.players.forEach((p, i) => near(p.x, home[i], 2, 'back at the start')); run(lv, .3, { fire: R }); assert(lv.fire.x > home[0] + 20, 'in control again'); if (gem) assert(gem.got);
  s.puffs = 3; place(lv.fire, 10.5); run(lv, .2); place(lv.fire, 22); place(lv.water, 22); until(lv, () => s.going); run(lv, 1); near(s.v, 36, .5, 'it no longer hurries');
});
rule('the mother dragon: every heart, two seconds, then both on her back for one second', () => {
  const lv = open([{ t: 'heart', x: 6, y: 18, id: 'H' }, { t: 'heart', x: 9, y: 18, id: 'K' }, { t: 'mother', x: 15, y: 17, id: 'M', back: { x: 12, y: 18, w: 7 } }, { t: 'shift', id: 'M', blocks: [{ x: 12, y: 18, w: 7, h: 1, to: { x: 12, y: 9 } }] }]), m = lv.mothers[0];
  place(lv.fire, 6.2); place(lv.water, 7); run(lv, .3); assert(lv.hearts[0].on && !m.state); place(lv.fire, 9.2); place(lv.water, 10); run(lv, .2); assert.equal(m.state, 1); run(lv, 2); assert.equal(m.state, 2);
  place(lv.fire, 14, 18); run(lv, 2); assert.equal(m.state, 2, 'one is not enough'); place(lv.water, 16, 18); run(lv, .5); assert.equal(m.state, 3); place(lv.water, 22); run(lv, .3); assert.equal(m.state, 2, 'the second starts again'); place(lv.water, 16, 18); run(lv, 1.4); assert(m.on && lv.trigger('M'));
  until(lv, () => lv.plats.find(p => p.slab).y <= 9 * T + .5, null, 600); near(feet(lv.fire), 9, .05); near(feet(lv.water), 9, .05);
});
rule('rooms 55 and 60 online: the other phone hears of the catch, the warning and her waking', () => {
  const [a, s] = chaseRoom(), [b, q] = chaseRoom(); for (const l of [a, b]) { l.fire.x = l.water.x = 12 * T; } b.guestSide = () => true; const tell = () => b.applyTale(wire(a.packTale()), b.water, a.players.map(p => [p.x, p.y]));
  s.ah = .5; run(a, .1); tell(); assert(q.ah > 0, 'warning'); q.going = true; q.x = 13 * T; run(b, .2); assert.equal(q.puffs, 0, 'the guest does not decide'); a.puffBack(s); tell(); assert(q.puffs === 1 && !q.going && q.puff > 0); run(b, 1); near(b.water.x, b.starts[1].x, 2);
  q.going = true; for (const p of b.players) p.x = 26 * T; run(b, 1.5); assert(!q.thrown, 'nor the sneeze'); q.thrown = true; a.puffBack(s); tell(); assert(!q.thrown && q.puffs === 2, 'a catch takes it back'); a.throwOut(s); tell(); assert(q.thrown && b.players.every(p => p.ride), 'the sneeze on both');
  const two = [0, 1].map(() => open([{ t: 'mother', x: 15, y: 17, id: 'M', back: { x: 12, y: 18, w: 7 } }])); two[1].guestSide = () => true; for (const n of [1, 2, 3, 2, 3, 4]) { two[0].motherState(two[0].mothers[0], n); two[1].applyTale(wire(two[0].packTale()), two[1].fire, two[0].players.map(p => [p.x, p.y])); assert.equal(two[1].mothers[0].state, n); } run(two[1], .05); assert(two[1].trigger('M'));
});

/* =========================== all realms: online, saved states, random play =========================== */
const REALMS = [['gusts seesaws bells mills sways targets storms', [{ t: 'gust', x: 2, y: 2, w: 9, h: 5 }, { t: 'seesaw', x: 9, y: 18, w: 5 }, { t: 'bell', x: 16, y: 11, len: 6.5, id: 'B' }, { t: 'mill', x: 24, y: 8, r: 3 }, { t: 'sway', x: 3, y: 10, w: 6 }, { t: 'target', x: 12, y: 5, id: 'A' }, { t: 'storm', start: 'A' }, { t: 'pip', x: 12, y: 18 }, { t: 'box', x: 20, y: 18 }, { t: 'egg', x: 28, y: 14 }]],
  ['echoes carts glows chimes songs', [{ t: 'echo', x: 3, y: 18, sec: 2 }, { t: 'echo', x: 24, y: 18, sec: 3 }, { t: 'cart', path: [{ x: 7, y: 18 }, { x: 15, y: 18 }, { x: 20, y: 15 }], id: 'A', alt: { at: 1, path: [{ x: 21, y: 18 }], when: 'L', id: 'B' } }, { t: 'lever', x: 22, y: 18, id: 'L' }, { t: 'glow', x: 4, y: 15, w: 3 }, { t: 'glow', x: 26, y: 15, w: 2, h: 2 }, { t: 'chime', x: 5, y: 18, note: 1 }, { t: 'chime', x: 23, y: 18, note: 4 }, { t: 'song', notes: [1, 4], id: 'S' }, { t: 'box', x: 12, y: 18 }, { t: 'pip', x: 10, y: 18 }]],
  ['beats shifts pours clouds hearts sneezes blows', [{ t: 'beat', x: 6, y: 15, w: 2, phase: 0 }, { t: 'beat', x: 10, y: 16, w: 2, h: 2, phase: 1 }, { t: 'shift', every: 5, blocks: [{ x: 13, y: 16, w: 3, h: 1, to: { x: 17, y: 14 } }] }, { t: 'shift', id: 'A', blocks: [{ x: 20, y: 16, w: 1, h: 3, to: { x: 20, y: 11 } }] }, { t: 'heart', x: 9, y: 18, id: 'A' }, { t: 'pour', x: 15, y: 4, h: 15 }, { t: 'gust', x: 12, y: 13, w: 12, h: 6 }, { t: 'pip', x: 5, y: 18, grown: true }, { t: 'brazier', x: 7, y: 18, id: 'F' }, { t: 'box', x: 18, y: 18 }, { t: 'sneeze', start: 'F', speed: 30 }], [[14, 19, 'L', 3]]]];
const exact = lv => JSON.stringify([lv.packTale(), lv.players.map(p => [p.x, p.y, p.vx, p.vy, p.dead]), lv.boxes.map(b => [b.x, b.y]), lv.pips.map(p => [p.x, p.y]), lv.decks.map(d => [d.x, d.y, d.on])]);
const spots = (lv, fn) => { for (const p of lv.players.filter(p => !p.dead)) fn(p); };
REALMS.forEach(([lists, ents, edits], n) => {
  rule(`online realm ${n + 2}: a phone that hears the host ends up with the same room, in few bytes`, () => {
    const a = open(ents, edits), b = open(ents, edits), play = clumsy(5 + n); let size = 0; Game.level = a; for (const k of lists.split(' ')) assert(a[k].length, k);
    run(a, 9, l => { if (l.dying) l.dying = 0; return play(); }); const sent = wire(a.packTale()); size = JSON.stringify(sent).length; fact(`snapshot realm ${n + 2}, characters`, size); assert(size < 900, 'size ' + size);
    b.time = a.time; for (let i = 0; i < 90; i++) { b.time += .05; b.applyTale(wire(sent), null, [[a.fire.x, a.fire.y], [a.water.x, a.water.y]]); }
    const x = sent.at(-1).kit[n], y = wire(b.packTale()).at(-1).kit[n], flat = v => [v].flat(9).flatMap(q => typeof q === 'string' ? [...q].map(Number) : [q]); flat(x).forEach((v, i) => assert(Math.abs(v - flat(y)[i]) < (Math.abs(v) > 20 ? 8 : .8), `realm ${n + 2} #${i}: ${v} / ${flat(y)[i]}\n${JSON.stringify(x)}\n${JSON.stringify(y)}`));
    for (const bad of [{ kit: [[], [], []] }, { kit: [null] }, { kit: [[1, 2, 3, 4, 5, 6, 7, 8, 9]] }]) b.applyTale([...wire(sent).slice(0, 9), bad], b.fire);
  });
  rule(`saved realm ${n + 2}: the same inputs give the same run, also from a state saved halfway and after a restart`, () => {
    const go = l => { const play = clumsy(77 + n); return s => run(l, s, () => { const a = play(); return l.done || l.dying ? {} : a; }); };
    const a = open(ents, edits), b = open(ents, edits), c = open(ents, edits), pa = go(a), pb = go(b); Game.level = a; pa(12);
    Game.level = b; c.replay = {}; go(c)(12); assert.equal(exact(c), exact(a), 'the instant replay'); pb(5); const kept = Q.save(b); run(b, 2, { fire: R, water: LJ }); Q.load(b, kept); pb(7); assert.equal(exact(b), exact(a));
  });
});
rule('every test room uses fields of the schema only; the rules know no wall clock, chance or play mode', () => {
  const { SCHEMAS, check } = require('./qa-season5-device-schema.cjs'), fs = require('node:fs'), used = new Set();
  for (const e of [...Object.values(ROOMS).flatMap(r => r.def.ents), ...REALMS.flatMap(r => r[1])]) { const s = SCHEMAS[e.t]; if (!s) continue; used.add(e.t); check(e, assert); for (const k of s.req) assert(k in e, e.t + ' needs ' + k); for (const k in e) assert(s.req.includes(k) || s.opt.includes(k), e.t + ' has an unknown ' + k); }
  assert.deepEqual([...used].sort(), Object.keys(SCHEMAS).filter(t => t !== 'baron').sort(), 'every device has a test room (the boss: qa-season5-baron.cjs)');
  for (const n of ['mechanics-2', 'mechanics-3', 'mechanics-4', 'copycat', 'mother']) { const f = __dirname + `/season5-${n}.js`; if (fs.existsSync(f)) assert(!/Game\.(solo|active)|Math\.random|\brnd\(|Date\b|performance|Audio\.|Render\./.test(fs.readFileSync(f, 'utf8')), f); }
});
rule('a hero on a moving floor is packed by its place on that floor', () => {
  const ents = [{ t: 'mill', x: 15, y: 9, r: 5 }], a = open(ents), b = open(ents); for (const l of [a, b]) { place(l.fire, 28); place(l.water, 15.5, 4.5); } Game.level = a; run(a, 1); Game.level = b; run(b, .5);
  const pkt = wire({ x: a.water.x, y: a.water.y, pw: a.water.packPower(a) }); b.water.takePower(pkt.pw, b); b.onDeck(b.water, pkt); near(pkt.x, b.water.x, 1, 'x'); near(pkt.y, b.water.y, .1, 'y'); assert(Math.abs(a.water.x - b.water.x) > 10); for (const bad of [[99, 0], [-1, 0], [0, NaN], [.5, 1]]) { const q = { x: 1, y: 2, pw: [0, 1, 0, 0, -1, 0, 0, 0, ...bad] }; b.onDeck(b.water, q); assert.equal(q.x, 1); }
});

/* Two engines, one per phone. Each moves its own hero at once and hears of the other 0.1 s later, 20 times a second,
   with the corrections online-coop.js makes. Jay plays on the host, Jac on the guest. */
const phones = (ents, edits) => {
  const def = room(ents, edits), E = Q.boot(), host = Q.open(15, def), guest = Q.open(15, def, E), LAG = 6, keys = { fire: [], water: [] }, mail = []; let n = 0;
  for (const l of [host, guest]) for (const k of ['fire', 'water']) l[k].far = () => l[k] === (l === host ? host.water : guest.fire);
  const pull = (l, p, q) => { if (p.dead) return; l.onDeck(p, q); p.takePower(q.pw, l); if (p.ride) return; const far = Math.hypot(q.x - p.x, q.y - p.y); if (far > 190) return; const f = far > 48 ? 1 : .72; if (!l.roomAt(p, p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f)) return; p.x += (q.x - p.x) * f; p.y += (q.y - p.y) * f; p.vx = q.vx; p.vy = q.vy; };
  const say = (l, p) => wire({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, pw: p.packPower(l) });
  const step = a => {
    for (const k of ['fire', 'water']) keys[k].push(a?.[k]); const late = k => keys[k][keys[k].length - 1 - LAG];
    Game.level = host; Q.tick(host, { fire: a?.fire, water: late('water') }); E.Game.level = guest; Q.tick(guest, { fire: late('fire'), water: a?.water }, E);
    if (n++ % 3 === 0) mail.push({ at: n + LAG, up: say(guest, guest.water), down: say(host, host.fire), tale: wire(host.packTale()), spots: host.players.map(p => [p.x, p.y]) });
    while (mail.length && mail[0].at <= n) { const m = mail.shift(); pull(host, host.water, m.up); pull(guest, guest.fire, m.down); guest.applyTale(m.tale, guest.water, m.spots); }
  };
  return { host, guest, both: fn => { fn(host); fn(guest); }, play: (s, a) => { for (let i = 0; i < Math.round(s * 60); i++) step(typeof a === 'function' ? a(i) : a); } };
};
rule('solo by switching: one player gets both into a cart, wakes a heart, and hops off an echo of the hero in hand', () => {
  const as = (lv, kind, a, ok) => { Game.active = kind; until(lv, ok, { [kind]: a }); }; Game.solo = true;
  try {
    const lv = open([{ t: 'cart', path: [{ x: 8, y: 18 }, { x: 22, y: 18 }], id: 'A' }, { t: 'heart', x: 26, y: 18, id: 'H' }]), c = lv.carts[0]; Game.solo = true; place(lv.fire, 8); place(lv.water, 5); lv.fire.x = 11 * T;
    as(lv, 'water', R, () => lv.water.deck === c.deck); as(lv, 'water', {}, () => c.mode === 'run'); as(lv, 'water', L, () => c.mode === 'halt'); as(lv, 'fire', { dir: lv.fire.x < c.x ? 1 : -1 }, () => lv.fire.deck === c.deck); assert(c.aboard === 3); as(lv, 'fire', R, () => c.mode === 'run'); as(lv, 'fire', {}, () => c.far.on);
    as(lv, 'fire', R, () => mid(lv.fire) > 26); as(lv, 'water', R, () => lv.hearts[0].on);
    const e = open([{ t: 'echo', x: 8, y: 18, sec: 3 }]); Game.solo = true; place(e.water, 28); place(e.fire, 6.5); as(e, 'fire', R, () => mid(e.fire) > 10.5); as(e, 'fire', {}, () => e.echoes[0].live); as(e, 'fire', {}, () => Math.abs(e.fire.x - e.echoes[0].x) < 20 && e.echoes[0].onGround && e.echoes[0].t > 1.5); as(e, 'fire', J, () => e.fire.vy < -700);
  } finally { Game.solo = false; }
});
rule('two phones: heroes in the same cart stay in it on both, also when Jac brakes; echoes record alike', () => {
  const { host, guest, both, play } = phones([{ t: 'cart', path: [{ x: 6, y: 18 }, { x: 24, y: 18 }], id: 'A' }]); both(l => { place(l.fire, 6.1, 18.72); place(l.water, 6.9, 18.72); }); let worst = 0;
  const watch = (s, a) => { for (let i = 0; i < s * 60; i++) { play(1 / 60, a); worst = Math.max(worst, Math.abs(host.carts[0].s - guest.carts[0].s)); both(l => { assert(l.fire.deck && l.water.deck, 'someone fell out at ' + host.time.toFixed(2)); }); } };
  watch(2); watch(1.2, { water: L }); watch(1); both(l => assert.equal(l.carts[0].mode, 'halt')); near(host.carts[0].s, guest.carts[0].s, 3, 'halted'); watch(.5, { water: R }); watch(4); both(l => assert(l.carts[0].far.on)); near(host.water.x, guest.water.x, 2); fact('cart, two phones with 0.1 s delay: largest difference, px', worst); assert(worst < 40, worst);
  const e = phones([{ t: 'echo', x: 8, y: 18, sec: 2 }, { t: 'echo', x: 20, y: 18, sec: 2 }, { t: 'button', x: 11, y: 18, id: 'A' }]); e.both(l => { place(l.fire, 7); place(l.water, 23); }); e.play(3, i => ({ fire: i < 50 ? R : {}, water: i < 40 ? L : i < 60 ? LJ : {} })); let apart = 0, seen = 0;
  for (let i = 0; i < 110; i++) { e.play(1 / 60); e.host.echoes.forEach((x, j) => { const y = e.guest.echoes[j]; if (x.live && y.live) { seen++; apart = Math.max(apart, Math.hypot(x.x - y.x, x.y - y.y)); } }); } fact('echo, two phones: largest difference, px', apart); assert(seen > 80 && apart < 70, seen + ' / ' + apart); e.play(1.5); e.both(l => assert(l.echoes.every(x => x.state === 'idle')));
});
rule('two phones: heroes keep their place on a windmill, a seesaw throws both alike', () => {
  const { host, guest, both, play } = phones([{ t: 'mill', x: 15, y: 9, r: 5 }]); both(l => { place(l.fire, 15.3, 4.5); place(l.water, 15.8, 4.5); }); for (let i = 0; i < 300; i++) { play(1 / 60); if (i > 20) both(l => assert(l.fire.deck && l.water.deck, 'fell off')); } near(host.water.x, guest.water.x, 12); near(host.water.y, guest.water.y, 12); // 0.1 s of turning
  const s = phones([{ t: 'seesaw', x: 14, y: 18 }]); s.both(l => { place(l.water, 11.6, 18.6); place(l.fire, 17.4, 12); }); let a = 99, b = 99; for (let i = 0; i < 150; i++) { s.play(1 / 60); a = Math.min(a, feet(s.host.water)); b = Math.min(b, feet(s.guest.water)); } assert(a < 14 && Math.abs(a - b) < .8, `thrown to ${a} and ${b}`);
});
rule('two phones: a sliding slab, a cloud and grown Pip carry the heroes alike', () => {
  const { host, guest, both, play } = phones([{ t: 'shift', every: 3, blocks: [{ x: 6, y: 16, w: 4, h: 1, to: { x: 16, y: 13 } }] }]); both(l => { place(l.fire, 7.5, 16); place(l.water, 8.6, 16); }); let worst = 0;
  for (let i = 0; i < 500; i++) { play(1 / 60); both(l => { const q = l.shifts[0].slabs[0]; for (const p of l.players) assert(Math.abs(p.y + p.h - q.y) < 6 && mid(p) * T > q.x, 'left behind at ' + l.time.toFixed(2)); }); worst = Math.max(worst, Math.abs(host.water.x - guest.water.x)); } fact('slab, two phones: largest difference, px', worst); assert(worst < 40);
  const c = phones([{ t: 'pour', x: 12, y: 9, h: 10 }, { t: 'gust', x: 4, y: 12, w: 24, h: 8, off: 0 }], [[6, 19, 'L', 20]]); c.both(l => { place(l.fire, 2); place(l.water, 4); }); while (!c.host.clouds[0].life || !c.guest.clouds[0].life) c.play(1 / 60); c.both(l => { const d = l.clouds[0].deck; place(l.fire, (d.x + 75) / T, d.y / T); place(l.water, (d.x + 30) / T, d.y / T); }); for (let i = 0; i < 190; i++) { c.play(1 / 60); c.both(l => assert(l.fire.deck && l.water.deck && !l.fire.dead && !l.water.dead, 'fell off the cloud at ' + l.time.toFixed(2) + JSON.stringify([l === c.host, !!l.fire.deck, !!l.water.deck, l.fire.x, l.fire.y, l.water.x, l.water.y, l.clouds.map(c => [c.life, c.deck.x, c.deck.y])]))); } near(c.host.water.x, c.guest.water.x, 12);
  const g = phones([{ t: 'pip', x: 9, y: 18, grown: true }]); g.both(l => { place(l.fire, 9); place(l.water, 22); }); g.play(.5); g.both(l => place(l.water, l.pips[0].x / T + .5, 16)); g.play(.6); g.play(1, { water: R }); g.both(l => assert(l.water.ride === l.pips[0] && l.pips[0].flight > 0)); near(g.host.water.x, g.guest.water.x, 30); near(g.host.water.y, g.guest.water.y, 16); g.play(3); g.both(l => assert(!l.water.ride && l.water.onGround && l.pips[0].flight === 0)); near(g.host.pips[0].x, g.guest.pips[0].x, 30);
});
rule('two phones: the Copycat runs the same way on both, the host decides, a late phone catches up', () => {
  const net = phones([{ t: 'copycat', x: 15, y: 13, id: 'K', plates: [{ x: 8, y: 18, phase: 1 }, { x: 23, y: 18, phase: 2, on: 'B' }] }, { t: 'button', x: 5, y: 18, id: 'B' }], [[13, 14, '#', 5]]), { host, guest, both, play } = net; guest.guestSide = () => true; both(l => { place(l.fire, 11); place(l.water, 27); }); let worst = 0;
  const go = (s, a) => { for (let i = 0; i < s * 60; i++) { play(1 / 60, a); host.kittens.forEach((k, j) => { const q = guest.kittens[j]; if (k.live && q.live && k.mode === 'run' && q.mode === 'run') worst = Math.max(worst, Math.hypot(k.x - q.x, k.y - q.y)); }); } };
  go(2.3); go(.7, { fire: L }); go(.7, { fire: R }); go(6.2); both(l => assert(l.copycats[0].hits === 1 && !l.players.some(p => p.dead))); go(4.9); both(l => assert(l.copycats[0].state === 'copy' && l.kittens[1].live)); go(.9, { water: L }); go(.3); go(.9, { water: { dir: 1, jump: true } }); go(6); fact('Copycat, two phones with 0.1 s delay: largest difference, px', worst); assert(worst < 75, worst);
  const gl = guest.kittens[1]; Object.assign(gl, { tail: null, len: 0, lag: 0, mode: 'sit' }); go(3); near(gl.x, host.kittens[1].x, 60, 'a lost tape'); host.copycats[0].hits = 2; host.catTo(host.copycats[0], 'dizzy', .5); host.copycats[0].hits = 3; go(1.5); both(l => assert(l.copycats[0].state === 'friend' && l.trigger('K')));
  const two = phones([{ t: 'copycat', x: 15, y: 13, id: 'K', plates: [{ x: 8, y: 18, phase: 1 }, { x: 23, y: 18, phase: 2 }] }], [[13, 14, '#', 5]]); two.guest.guestSide = () => true; two.play(3); two.host.catAgain(two.host.copycats[0]); two.play(.4); two.both(l => assert(l.copycats[0].again === 1 && l.copycats[0].state === 'nap')); near(two.guest.water.x, two.guest.starts[1].x, 3);
});
rule('two phones: the sneeze blows each hero to the own door, once, on both', () => {
  const { host, guest, both, play } = phones([{ t: 'sneeze', from: -2, speed: 36, hurry: 60, warn: 3, start: 'A', end: 20 }, { t: 'timer', x: 21, y: 18, id: 'A', dur: 60 }]); both(l => { l.landed = []; l.cue = (n, x) => { if (n === 'landed') l.landed.push(x / T); }; place(l.fire, 21.4); place(l.water, 23); });
  play(3.3); play(5); both(l => { near(mid(l.fire), 26.9, 1.2, 'Jay'); near(mid(l.water), 29.9, 1.2, 'Jac'); assert(l.sneezes[0].thrown && l.done); assert(l.landed.length <= 3, 'landed ' + l.landed.length); });
});
if (!words.length) {
  let seconds = 0, falls = 0;
  const all = [...Object.entries(ROOMS).map(([k, r]) => [k, r.def]), ...REALMS.map(([, e, m], i) => ['all of realm ' + (i + 2), room(e, m)])];
  for (const [name, def] of all) for (let round = 0; round < 6; round++) {
    const lv = Q.open((ROOMS[name]?.no || 16) - 1, def), play = clumsy(round * 991 + name.length), wedged = {}, still = {};
    try {
      for (let n = 0; n < 2700 && !lv.dying && !lv.done; n++) {
        Q.tick(lv, play()); seconds += 1 / 60;
        for (const p of [...lv.players.filter(p => !p.dead), ...lv.pips.filter(p => !p.egg), ...lv.boxes]) {
          assert(Number.isFinite(p.x + p.y + p.vx + p.vy), 'a number went bad'); const k = p.kind || 'crate' + lv.boxes.indexOf(p), inside = p.isBox ? !S5Kit.fits(lv, { x: p.x + 2, w: p.w - 4, h: p.h - 4 }, p.y + p.h - 2) : !lv.roomAt({ ...p, w: p.w - 4, h: p.h - 4 }, p.x + 2, p.y + 2);
          wedged[k] = inside ? (wedged[k] || 0) + 1 : 0; assert(wedged[k] < 40, `${k} wedged at ${(p.x / T).toFixed(1)},${(p.y / T).toFixed(1)}`);
        }
        for (const d of lv.decks) assert(Number.isFinite(d.x + d.y), 'a deck went bad');
      }
      // whatever happened: with the keys free again each hero can still move
      if (!lv.dying && !lv.done) for (const p of lv.players) if (!p.dead) { const x = p.x; let most = 0; for (let i = 0; i < 150 && !p.dead && !lv.dying && !lv.done; i++) { Q.tick(lv, { [p.kind]: { dir: i < 75 ? 1 : -1, jump: i % 30 < 15 } }); most = Math.max(most, Math.abs(p.x - x)); } assert(most > 12 || p.dead || lv.dying || lv.done, `${p.kind} cannot move at ${(p.x / T).toFixed(1)},${(p.y / T).toFixed(1)}`); }
    } catch (e) { failed++; console.error(`FAIL random play, ${name}, round ${round} at ${lv.time.toFixed(1)} s: ${e.message}`); break; }
    falls += lv.falls;
  }
  console.log(`Random play in ${all.length} device rooms: ${Math.round(seconds)} s, ${falls} falls.`);
}
console.log(facts.map(f => '  ' + f).join('\n'));
console.log(`\nSeason 5 devices: ${rules} rules passed, ${failed} failed.`);
if (failed) process.exit(1);
