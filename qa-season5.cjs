// Season 5 verifier: pure Node, the shipped physics (qa-season5-lib.cjs loads the engine).
//   node qa-season5.cjs            powers and entities, recorded clears, "needs both of you", older seasons, online state
//   node qa-season5.cjs 5          the same, but only room 5 among the rooms
//   node qa-season5.cjs --rooms 16-30   only these rooms
//   node qa-season5.cjs --solo     search much further for what one hero can reach alone (slow: minutes)
//   --rules --rooms --random --old run only those parts, e.g. side by side
// Routes in qa-season5-routes.js (-2, -3, -4 for the later realms) are recorded inputs: run-length letters, one per 1/60 s for both heroes.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const Q = require('./qa-season5-lib.cjs'), ROUTES = Q.routes();
const { T, COLS, ROWS, SEASON5_LEVELS: LEVELS, Game, POWERS: P, HOLLOW: K, overlap } = Q;
// The four independent parts, for running side by side: --rules --rooms --random --old
const PARTS = ['rules', 'rooms', 'random', 'old'], picked = PARTS.filter(p => process.argv.includes('--' + p)), part = p => !picked.length || picked.includes(p);
const range = (process.argv.slice(2).find(a => /^\d+-\d+$/.test(a)) || '1-60').split('-').map(Number); // 16-30: only these rooms, for running side by side
const only = Number(process.argv.slice(2).find(a => /^\d+$/.test(a))) || 0, near = (a, b, d, m) => assert(Math.abs(a - b) <= d, `${m || 'value'}: ${a.toFixed(2)}, expected ${b} ± ${d}`);

/* ---- the rules, one at a time ---- */
function room(ents = [], edits = [], more = {}) {
  const map = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => !x || !y || x === COLS - 1 || y === ROWS - 1 ? '#' : '.'));
  map[18][2] = 'F'; map[18][4] = 'W'; map[18][26] = 'f'; map[18][29] = 'w';
  for (const [x, y, c, w = 1] of edits) for (let i = 0; i < w; i++) map[y][x + i] = c;
  return Q.open(0, { name: 'Fixture', par: 60, hint: '', powers: true, map: map.map(r => r.join('')), ents, ...more });
}
const run = (lv, seconds, a) => { for (let i = 0; i < Math.round(seconds * 60); i++) Q.tick(lv, a); };
const until = (lv, test, a, most = 600) => { for (let i = 0; i < most; i++) { if (test()) return i / 60; Q.tick(lv, a); } throw Error('never happened: ' + test); };
const place = (p, x, feet = 19) => { p.x = x * T - p.w / 2; p.y = feet * T - p.h; p.vx = p.vy = 0; p.onGround = false; };
const R = { dir: 1 }, RJ = { dir: 1, jump: true }, J = { jump: true };
let rules = 0, broken = 0;
const rule = (name, fn) => { if (part('rules')) try { fn(); rules++; } catch (e) { broken++; console.error(`FAIL rule "${name}": ${e.message.split('\n').slice(0, 4).join(' ')} ${(e.stack.match(/qa-season5\.cjs:\d+:\d+/) || [''])[0]}`); } };
// A running jump to the right, the power pressed in the air and held; where does the hero touch down?
function flight(kind, second, edits) {
  const lv = room([], edits), p = lv[kind]; place(lv[kind === 'fire' ? 'water' : 'fire'], 30); place(p, 5); run(lv, .3, { [kind]: R }); const from = p.x;
  run(lv, .35, { [kind]: RJ }); if (second) { Q.tick(lv, { [kind]: R }); run(lv, .02, { [kind]: RJ }); }
  until(lv, () => p.onGround, { [kind]: second ? RJ : R }); return { lv, p, tiles: (p.x - from) / T };
}

rule('dash: a press in the air answers in the same step, flat and fast, once per airtime', () => {
  const lv = room(), p = lv.fire; place(lv.water, 25); place(p, 8, 12); p.vy = 300; run(lv, .02); const y = p.y, x = p.x;
  Q.tick(lv, { fire: RJ }); assert(p.dashT > 0, 'starts at once'); assert.equal(p.vx, P.DASH.SPEED); assert.equal(p.vy, 0); near(p.x - x, P.DASH.SPEED / 60, .1, 'moved in the very first frame');
  run(lv, P.DASH.TIME + .02, { fire: RJ }); assert.equal(p.dashT, 0); near(p.y, y, 6, 'flat'); assert(p.vx <= P.DASH.EXIT + 1, 'then back to running speed');
  run(lv, .05, { fire: R }); Q.tick(lv, { fire: RJ }); assert.equal(p.dashT, 0, 'no second dash'); until(lv, () => p.onGround); run(lv, .1);
  run(lv, .3, { fire: J }); Q.tick(lv, {}); Q.tick(lv, { fire: RJ }); assert(p.dashT > 0, 'ready again after landing');
});
rule('dash: without a direction it goes where Jay looks; a wall ends it; a clipped corner does not', () => {
  const lv = room([], [[12, 10, '#'], [12, 11, '#']]), p = lv.fire; place(lv.water, 25); place(p, 8, 13); p.face = -1; Q.tick(lv, { fire: J }); assert(p.vx < 0);
  place(p, 11, 12 - .5); p.dashOk = true; p.dashT = 0; run(lv, .02); Q.tick(lv, { fire: RJ }); run(lv, .1, { fire: RJ }); assert.equal(p.dashT, 0, 'stopped by the wall'); assert(p.x + p.w <= 12 * T + .1);
  place(p, 11, 10 + .25); p.dashOk = true; Q.tick(lv, {}); p.vy = 0; Q.tick(lv, { fire: RJ }); run(lv, .12, { fire: RJ }); assert(p.x > 12 * T, 'slid over the corner');
});
rule('glide: slow fall, slow drift, one second of falling, ends when the key is released', () => {
  const lv = room(), p = lv.water; place(lv.fire, 25); place(p, 8, 4); run(lv, .1); Q.tick(lv, { water: RJ }); assert(p.gliding, 'starts at once'); assert(p.vy <= P.GLIDE.FALL);
  run(lv, .5, { water: RJ }); near(p.vy, P.GLIDE.FALL, .5); near(p.vx, P.GLIDE.MOVE, 1); run(lv, .55, { water: RJ }); assert(!p.gliding, 'used up'); run(lv, .2, { water: RJ }); assert(p.vy > 200);
  place(p, 8, 4); p.refresh(); p.gliding = false; run(lv, .1); Q.tick(lv, { water: J }); assert(p.gliding); run(lv, .2, { water: J }); Q.tick(lv, {}); assert(!p.gliding); run(lv, .1); Q.tick(lv, { water: J }); assert(p.gliding, 'what is left can be used later');
});
rule('reach: a plain jump clears 5 tiles of water, not 6; dash and glide clear 6', () => {
  const jump = flight('fire').tiles, dash = flight('fire', true).tiles, glide = flight('water', true).tiles;
  assert(jump > 4 && jump < 6, 'jump ' + jump); assert(dash > 6.2, 'dash ' + dash); assert(glide > 6.2, 'glide ' + glide);
});
rule('a press just before landing is still a jump', () => {
  for (const kind of ['fire', 'water']) {
    const lv = room(), p = lv[kind]; place(lv.mate(p), 25); place(p, 8, 15); until(lv, () => p.y + p.h > 19 * T - 40); Q.tick(lv, { [kind]: J }); assert(!p.dashT && !p.gliding, kind + ' kept the power'); run(lv, .12, { [kind]: J }); assert(p.vy < -300, kind + ' jumped');
  }
});
rule('a jump pressed just after the edge is a jump, a little later it is the power', () => {
  for (const [late, jumps] of [[.1, true], [.25, false]]) { const lv = room([], [[5, 12, '#', 5]]), p = lv.fire; place(lv.water, 25); place(p, 8, 12); run(lv, .1); until(lv, () => !p.onGround, { fire: R }); run(lv, late, { fire: R }); Q.tick(lv, { fire: RJ }); assert.equal(p.dashT === 0 && p.vy < -400, jumps, late + ' s after the edge'); }
});
rule('a ledge missed by a few pixels still holds the hero, and a head slips past a corner', () => {
  for (const [low, holds] of [[7, true], [16, false]]) { const lv = room([], [[12, 12, '#', 4]]), p = lv.fire; place(lv.water, 25); place(p, 11.6, 12); p.y += low; p.vy = 60; p.vx = 200; run(lv, .15, { fire: R }); assert.equal(p.onGround && p.y + p.h <= 12 * T + 1, holds, low + ' px too low'); }
  const lv = room([], [[12, 10, '#', 4]]), p = lv.water; place(lv.fire, 25); place(p, 12, 13); p.x = 12 * T - p.w + 6; p.vy = -560; run(lv, .2, { water: J }); assert(p.y < 10 * T, 'slipped past the corner');
});
rule('steam hop: from a standing partner, in either role, not while the partner runs, with a pause between', () => {
  for (const kind of ['fire', 'water']) {
    const lv = room(), p = lv[kind], m = lv.mate(p); place(m, 10); place(p, 10.3); run(lv, .1); const from = p.y; Q.tick(lv, { [kind]: J }); near(-p.vy, P.HOP.V, 30, 'speed'); assert.equal(p.hops, 1);
    let top = p.y; Q.tick(lv, {}); assert(-p.vy > 700, 'letting go does not cut it'); until(lv, () => { top = Math.min(top, p.y); return p.onGround; }, {}); assert((from - top) / T > 6.4, 'height ' + (from - top) / T);
    place(m, 10); place(p, 10.3); m.vx = 205; run(lv, .05, { [m.kind]: R }); Q.tick(lv, { [kind]: J, [m.kind]: R }); assert.equal(p.hops, 1, 'not off a running partner'); assert(p.vy < 0 && -p.vy < 600, 'an ordinary jump');
  }
  const lv = room(); place(lv.fire, 10); place(lv.water, 10.3); run(lv, .1); Q.tick(lv, { fire: J }); place(lv.fire, 10); lv.fire.onGround = true; Q.tick(lv, {}); Q.tick(lv, { water: J }); assert.equal(lv.fire.hops + lv.water.hops, 1, 'cooldown');
});
rule('solo: the hero left standing is a launch pad', () => {
  const lv = room(); Game.solo = true; Game.active = 'fire'; place(lv.water, 10); place(lv.fire, 10.3); run(lv, .1); Q.tick(lv, { fire: J }); assert.equal(lv.fire.hops, 1); Game.solo = false;
});
rule('bubble: a fallen hero floats to the partner, comes back at a touch, and the fall still counts', () => {
  const lv = room([], [[8, 19, '~', 4]]); place(lv.water, 14.5); place(lv.fire, 10, 18); until(lv, () => lv.fire.bubbled); assert.equal(lv.deaths, 1); assert.equal(lv.dying, 0, 'play goes on');
  const x = lv.fire.bubX; run(lv, 1); near(lv.fire.bubX - x, P.BUBBLE.SPEED, 4, 'drift'); until(lv, () => !lv.fire.dead); assert(lv.fire.x > 11 * T, 'set down on dry land'); run(lv, 1); assert(!lv.fire.dead && lv.fire.onGround); assert.equal(lv.saves, 1); assert.equal(Game.restarts || 0, 0);
});
rule('bubble: far away it hurries, so nobody waits long', () => { const lv = room(); place(lv.water, 29); place(lv.fire, 3); run(lv, .1); lv.kill(lv.fire, 'goo'); const s = until(lv, () => !lv.fire.dead); assert(s < 3.2 && s > 1, 'back after ' + s); });
rule('bubble: never set down over a deadly pool; both down starts the room again', () => {
  let lv = room([], [[8, 19, '~', 9]]); place(lv.water, 12.5); lv.kill(lv.fire, 'water'); Object.assign(lv.fire, { bubX: 12.5 * T, bubY: 18 * T }); run(lv, 1); assert(lv.fire.bubbled, 'waits while Jac stands in the water'); place(lv.water, 20); until(lv, () => !lv.fire.bubbled, {}, 1200); run(lv, .5); assert(!lv.fire.dead);
  const before = Game.restarts || 0; lv = room(); lv.kill(lv.fire, 'goo'); run(lv, .2); lv.kill(lv.water, 'goo'); assert.equal(lv.deaths, 2); near(lv.dying, P.BUBBLE.BOTH, .01); run(lv, .6); assert.equal(Game.restarts, before + 1);
});
rule('bubble: solo control moves to the hero still standing', () => { const lv = room(); Game.solo = true; Game.active = 'fire'; lv.kill(lv.fire, 'goo'); assert.equal(Game.active, 'water'); Game.solo = false; Game.active = 'fire'; });

rule('mushroom: bounces grow to the top speed, work from the rim, and refill the powers', () => {
  const lv = room([{ t: 'jelly', x: 10, y: 18 }]), p = lv.fire, tops = []; place(lv.water, 25); place(p, 11, 15); p.dashOk = false;
  for (let i = 0; i < 6; i++) { until(lv, () => p.vy < -600); if (!i) assert(p.dashOk); tops.push(-p.vy); until(lv, () => p.vy > 0); }
  assert(tops[0] >= K.JELLY.MIN - 15 && tops.every((v, i) => !i || v >= tops[i - 1] - 15), tops.join()); near(Math.max(...tops), K.JELLY.MAX, 15, 'top speed');
  place(p, 10 - .3, 15); until(lv, () => p.vy < -600); const b = room([{ t: 'jelly', x: 10, y: 18 }, { t: 'box', x: 10, y: 14 }]); until(b, () => b.boxes[0].vy < -500);
});
rule('mushroom: a jump pressed right at the bounce keeps the bounce and is no dash', () => { const lv = room([{ t: 'jelly', x: 10, y: 18 }]), p = lv.fire; place(lv.water, 25); place(p, 11, 15); until(lv, () => p.vy < -600, {}); Q.tick(lv, { fire: RJ }); assert(!p.dashT && p.vy < -550); run(lv, .2, { fire: RJ }); Q.tick(lv, { fire: R }); Q.tick(lv, { fire: RJ }); assert(p.dashT > 0, 'a moment later it is a dash again'); });
rule('vine: one direction held down builds up a good swing', () => { const lv = room([{ t: 'vine', x: 12, y: 3, len: 7 }]), p = lv.fire, v = lv.swings[0]; place(lv.water, 25); place(p, 12.5, 10); let most = 0; for (let i = 0; i < 420; i++) { Q.tick(lv, { fire: R }); most = Math.max(most, v.a); } assert(most > .5, 'swing ' + most); });
rule('vine: grabbed by touch, pumped by left and right, a jump lets go and flies on', () => {
  const lv = room([{ t: 'vine', x: 12, y: 3, len: 7 }]), p = lv.fire, v = lv.swings[0]; place(lv.water, 25); place(p, 12.5, 10); Q.tick(lv, {}); assert.equal(p.ride, v);
  let most = 0; for (let i = 0; i < 480; i++) { Q.tick(lv, { fire: { dir: v.v >= 0 ? 1 : -1 } }); most = Math.max(most, Math.abs(v.a)); assert(!p.dead && p.ride === v); } assert(most > .8 && most <= K.VINE.MAX + .001, 'swing ' + most);
  until(lv, () => v.a > .1 && v.v > 1, { fire: R }); const x = p.x; Q.tick(lv, { fire: RJ }); assert(!p.ride && !v.hero); assert(p.vx > 205 && p.vy < -300, 'thrown forward and up'); assert(p.dashOk, 'powers are whole again'); until(lv, () => p.onGround, { fire: R }); assert((p.x - x) / T > 7, 'flew ' + (p.x - x) / T);
  const still = Q.open(0, { name: 'Pendulum', par: 60, hint: '', powers: true, map: lv.def.map, ents: [{ t: 'vine', x: 12, y: 3, len: 7 }] }), w = still.swings[0]; w.a = .3; let turns = 0, was = w.v; for (let i = 0; i < 1200 && turns < 2; i++) { Q.tick(still, {}); if (was < 0 && w.v >= 0) turns++; else if (was > 0 && w.v <= 0) turns++; was = w.v; if (turns === 2) near(i / 60, 2 * Math.PI * Math.sqrt(7 * T / 1500), .25, 'a true pendulum period'); }
});
rule('Pip follows the nearer hero, climbs three tiles, crosses a gap, and waits at a pool', () => {
  const lv = room([{ t: 'pip', x: 6, y: 18 }], [[12, 18, '#', 4], [12, 17, '#', 4], [12, 16, '#', 4]]), p = lv.pips[0]; place(lv.fire, 30); place(lv.water, 14.5, 16); run(lv, 5, {}); near(p.y + p.h, 16 * T, 1, 'climbed up'); place(lv.water, 30); place(lv.fire, 9); run(lv, 4); near(p.x / T, 9, 3, 'changed to the nearer hero');
  const g = room([{ t: 'pip', x: 6, y: 18 }], [[10, 19, 'L', 8]]), q = g.pips[0]; place(g.fire, 20); place(g.water, 20); run(g, 6); assert(q.x + q.w <= 10 * T + 4 && q.onGround, 'waits at the edge'); assert(q.waiting);
});
rule('Pip weighs down a button, and a pool only sends it back', () => {
  const lv = room([{ t: 'pip', x: 6, y: 18 }, { t: 'button', x: 9, y: 18, id: 'P' }]), p = lv.pips[0]; place(lv.fire, 10.3); place(lv.water, 10.4); run(lv, 2); assert(lv.trigger('P'), 'pressed by Pip at ' + p.x / T);
  const g = room([{ t: 'pip', x: 6, y: 18 }], [[10, 19, 'L', 4]]), q = g.pips[0]; run(g, .6); q.x = 11 * T; q.y = 18 * T; q.vy = 100; q.onGround = false; run(g, .5); assert(q.x < 9 * T, 'popped back to ' + q.x / T); assert.equal(g.deaths, 0);
});
rule('Pip stays on a button at the edge, however far below his friends are', () => { const lv = room([{ t: 'pip', x: 11, y: 9 }, { t: 'button', x: 12, y: 9, id: 'P' }], [[8, 10, '#', 5]]), p = lv.pips[0]; place(lv.fire, 20); place(lv.water, 21); run(lv, 12); assert(lv.trigger('P') && p.y < 10 * T); });
rule('Pip goes along with the friend who moves, and leaves the one who stands about', () => { const lv = room([{ t: 'pip', x: 6, y: 18 }]), p = lv.pips[0]; place(lv.fire, 6); place(lv.water, 9); run(lv, 3); assert.equal(p.target, lv.fire); until(lv, () => lv.water.x > 20 * T, { water: R }); run(lv, 1, { water: R }); assert.equal(p.target, lv.water); });
rule('hidden Pip: giggles, comes out when the stone beside him breaks, and follows from then on', () => { const lv = room([{ t: 'pip', x: 6, y: 18, hide: true }, { t: 'crack', x: 8, y: 15, h: 4 }]), p = lv.pips[0], heard = []; lv.cue = n => heard.push(n); place(lv.fire, 14); place(lv.water, 25); const x = p.x; run(lv, 8); assert(p.hide && p.x === x && heard.includes('giggle')); lv.smash(lv.cracks[0]); run(lv, 5); assert(!p.hide && heard.includes('found') && p.x > 9 * T, 'Pip at ' + p.x / T); });
rule('balloon Pip and thorns: Jay above burns through, Jac only bumps into them', () => {
  for (const kind of ['fire', 'water']) { const lv = room([{ t: 'pip', x: 8, y: 18 }, { t: 'bramble', x: 7, y: 11, w: 4, h: 1 }], [[1, 11, '#', 6], [11, 11, '#', 20]]), p = lv.pips[0], h = lv[kind]; place(lv.mate(h), 25); place(h, 9); Object.assign(p, { balloon: 6, column: 9 * T, x: 9 * T - p.w / 2, y: 18.4 * T - p.h }); run(lv, 5); assert.equal(h.y < 10 * T, kind === 'fire', kind + ' at ' + h.y / T); }
});

/* ---- Grumble ---- */
const burrow = (more = []) => { const lv = room([{ t: 'mole', x: 18, y: 18 }, { t: 'crack', x: 10, y: 17, h: 2, id: 'K' }, { t: 'barrier', x: 28, y: 15, h: 4, id: 'mole', flip: true }, ...more]), heard = []; lv.cue = (n, x, y, o) => heard.push(n === 'mole' ? o.state : n); return { lv, m: lv.moles[0], heard }; };
rule('Grumble sleeps until somebody comes near, and always warns before he strikes', () => {
  const { lv, m, heard } = burrow(); place(lv.water, 3); place(lv.fire, 5); run(lv, 3); assert.equal(m.state, 'sleep'); place(lv.fire, 14); until(lv, () => m.state === 'dig'); until(lv, () => m.state === 'rumble', { fire: R });
  const warn = until(lv, () => m.state === 'pop', { fire: R }); assert(warn > .6, 'rumbles for ' + warn); const huff = until(lv, () => m.state === 'charge'); assert(huff > .5, 'huffs for ' + huff); assert.deepEqual(heard.filter(n => K.MOLE && ['wake', 'dig', 'rumble', 'pop', 'charge'].includes(n)), ['wake', 'dig', 'rumble', 'pop', 'charge']); assert(!lv.deaths, 'running away was enough');
});
rule('Grumble: a cracked stone makes him dizzy, only a steam hop takes a hat, three hats make a friend', () => {
  const { lv, m } = burrow(), f = lv.fire, w = lv.water;
  const stun = () => { place(w, 4); place(f, 7); Object.assign(m, { state: 'charge', t: 0, x: 13 * T, y: 19 * T - m.h, face: -1, vx: 0, vy: 0 }); until(lv, () => m.state === 'dizzy'); };
  stun(); assert(lv.cracks[0].on, 'the stone is gone'); place(f, 1 + m.x / T, 15); until(lv, () => f.vy < -500); assert.equal(m.hats, 3, 'a plain jump only bounces');
  for (let hats = 2; hats >= 0; hats--) {
    if (hats < 2) { lv.mend(lv.cracks[0]); stun(); } assert(lv.solid(28, 16) || lv.barriers[0].active, 'the gate is shut'); const side = m.x / T + 2.6; place(w, side); place(f, side + .1); run(lv, .1); Q.tick(lv, { fire: J }); assert(f.hopAir); for (let i = 0; i < 180 && m.hats > hats; i++) { const dx = m.x + 36 - f.x - 13; Q.tick(lv, { fire: { dir: f.y + f.h < m.y && Math.abs(dx) > 6 ? Math.sign(dx) : 0, jump: true } }); } assert.equal(m.hats, hats); assert(!lv.deaths);
  }
  until(lv, () => m.state === 'friend'); run(lv, .1); assert(lv.trigger('mole') && !lv.barriers[0].active, 'the gate opens'); place(w, 4); place(f, 1 + m.x / T, 12); until(lv, () => f.vy < -600); let top = -f.vy; until(lv, () => f.vy > 0); until(lv, () => f.vy < -600); assert(-f.vy > top, 'a good trampoline'); run(lv, 6); assert.equal(m.state, 'friend');
});
rule('Grumble: broken stones grow back while he is cross, but never into somebody', () => { const { lv, m } = burrow(), c = lv.cracks[0]; place(lv.water, 3); place(lv.fire, 5); lv.smash(c); place(lv.water, 10.5); run(lv, K.MOLE.REGROW + 2); assert(c.on, 'not onto Jac'); place(lv.water, 3); run(lv, 1); assert(!c.on && lv.solid(10, 18)); m.state = 'friend'; lv.smash(c); run(lv, K.MOLE.REGROW + 2); assert(c.on, 'friends leave the way open'); });
rule('Grumble alone with one player: he only hunts the hero being played', () => { const { lv, m } = burrow(); Game.solo = true; Game.active = 'fire'; place(lv.water, 21); place(lv.fire, 14); until(lv, () => m.state === 'dig'); place(lv.fire, 5); run(lv, 2); assert(m.mound < 16 * T, 'digs after Jay'); Game.solo = false; });
rule('Pip flutters down after a while when its friends are far below', () => {
  const lv = room([{ t: 'pip', x: 10, y: 9 }], [[8, 10, '#', 5]]), p = lv.pips[0]; place(lv.fire, 18); place(lv.water, 19); run(lv, 2); assert(p.y < 10 * T, 'not at once'); run(lv, 8); assert(p.y > 17 * T, 'down safely');
});
rule('fire snack: two seconds of flame light a bowl, burn thorns and melt ice; the snack grows back', () => {
  const lv = room([{ t: 'pip', x: 6, y: 18 }, { t: 'snack', x: 8, y: 18, kind: 'fire', back: 3 }, { t: 'brazier', x: 11, y: 18, id: 'A' }]), p = lv.pips[0]; place(lv.fire, 2); place(lv.water, 9.5); p.target = lv.water; until(lv, () => p.flame > 0); near(p.flame, K.PIP.FLAME, .05); assert(lv.snacks[0].left > 2.9); run(lv, 1); assert(lv.trigger('A')); run(lv, 1.2); assert.equal(p.flame, 0); place(lv.water, 20); place(lv.fire, 21); run(lv, 2); assert.equal(lv.snacks[0].left, 0);
  for (const [e, gone] of [[{ t: 'bramble', x: 11, y: 17, w: 1, h: 2 }, l => l.thorns.every(c => c.state === 2)], [{ t: 'iceblock', x: 11, y: 17, w: 2, h: 2 }, l => l.iceblocks[0].melted]]) { const l = room([{ t: 'pip', x: 6, y: 18 }, { t: 'snack', x: 8, y: 18, kind: 'fire' }, e]); place(l.fire, 2); place(l.water, 9.8); l.pips[0].target = l.water; run(l, 4); assert(gone(l), e.t); }
});
rule('dew snack: Pip floats up with one hero for six seconds, then both come down', () => {
  const lv = room([{ t: 'pip', x: 6, y: 18 }, { t: 'snack', x: 8, y: 18, kind: 'dew', back: 60 }]), p = lv.pips[0], w = lv.water; place(lv.fire, 2); place(w, 9); p.target = w; until(lv, () => p.balloon > 0); until(lv, () => p.hero === w); run(lv, 2); const y = w.y; run(lv, 1); near(y - w.y, K.PIP.RISE, 4, 'rise per second'); assert(!lv.fire.ride, 'one hero only');
  Q.tick(lv, { water: J }); assert(!w.ride && !p.hero && w.vy < 0, 'jump lets go'); run(lv, 1); assert(!w.ride && w.y > p.y + 50, 'and does not catch Pip again at once'); run(lv, 8); assert(p.onGround && p.balloon === 0 && !w.dead);
});
rule('cracked stone: solid, broken by a dash, a switch if it has an id', () => {
  const lv = room([{ t: 'crack', x: 12, y: 15, w: 1, h: 4, id: 'A' }]), p = lv.fire; place(lv.water, 25); place(p, 9); run(lv, 1.5, { fire: R }); assert(p.x + p.w <= 12 * T + .1 && !lv.trigger('A')); place(p, 9); run(lv, .2, { fire: R }); run(lv, .2, { fire: RJ }); Q.tick(lv, { fire: R }); run(lv, .3, { fire: RJ }); assert(lv.cracks[0].on && lv.trigger('A')); assert(p.x > 11.6 * T, 'and straight on through'); assert(!lv.solid(12, 17));
  const g = room([{ t: 'crack', x: 12, y: 15, h: 4 }]); place(g.fire, 25); place(g.water, 10); run(g, .3, { water: RJ }); Q.tick(g, { water: R }); run(g, .5, { water: RJ }); assert(!g.cracks[0].on, 'Jac cannot');
});
rule('a kept lamp stays lit when Jac passes; an ordinary one does not', () => { for (const keep of [true, false]) { const lv = room([{ t: 'snack', x: 28, y: 3, kind: 'fire' }, { t: 'brazier', x: 9, y: 18, id: 'A', ...(keep ? { keep } : {}) }]); place(lv.water, 20); place(lv.fire, 9.5); run(lv, .2); assert(lv.braziers[0].on); place(lv.fire, 5); place(lv.water, 7); run(lv, 1, { water: R }); assert.equal(lv.braziers[0].on, keep); } });
rule('a crate lost in a pool or against the edge comes back to its place', () => {
  const lv = room([{ t: 'egg', x: 28, y: 3 }, { t: 'box', x: 8, y: 18 }], [[14, 19, '~', 3]]), b = lv.boxes[0], x = b.x; lv.grid[18][0] = '.'; place(lv.fire, 25); place(lv.water, 27); run(lv, 3); assert.equal(b.x, x); b.x = 15 * T; b.y = 19 * T; run(lv, .5); assert(b.x > 10 * T, 'not at once'); run(lv, 2); assert.equal(b.x, x);
  b.x = 1; run(lv, .5); place(lv.fire, 8.5); run(lv, 3); assert(b.x < 2 * T, 'not onto a hero'); place(lv.fire, 25); run(lv, .5); assert.equal(b.x, x);
});
rule('golden egg: taken by either hero, never needed', () => { const lv = room([{ t: 'egg', x: 8, y: 18 }]); place(lv.water, 8.5); run(lv, .1); assert(lv.goldenEggs[0].got); });
rule('rolling egg: starts at a touch, waits at a shut gate without harm, goes on when it opens, then hatches Pip', () => {
  const lv = room([{ t: 'roll', path: [{ x: 6, y: 18 }, { x: 20, y: 18 }], id: 'N' }, { t: 'pip', x: 6, y: 18, egg: true }, { t: 'plat', x: 12, y: 15, w: 1, h: 4, to: { x: 12, y: 10 }, id: 'G' }, { t: 'lever', x: 24, y: 18, id: 'G' }]), r = lv.rolls[0]; place(lv.water, 28); place(lv.fire, 2); run(lv, 1); assert(!r.going); place(lv.fire, 5.2); run(lv, .2, { fire: R }); assert(r.going); place(lv.fire, 25); run(lv, 6); assert(r.x + r.rad <= 12 * T + 6 && !r.on && r.stuck, 'waits'); assert.equal(lv.deaths, 0); lv.levers[0].state = 1; until(lv, () => r.on, {}, 1500); run(lv, .1); assert(lv.trigger('N')); assert(!lv.pips[0].egg, 'hatched');
  const slow = room([{ t: 'roll', path: [{ x: 6, y: 18 }, { x: 20, y: 18 }] }]), a = slow.rolls[0]; place(slow.fire, 5.4); place(slow.water, 28); run(slow, 2, { fire: R }); const pushed = a.s; const b = room([{ t: 'roll', path: [{ x: 6, y: 18 }, { x: 20, y: 18 }] }]); b.rolls[0].going = true; place(b.fire, 2); place(b.water, 28); run(b, 2); assert(pushed > b.rolls[0].s + 20, 'pushing helps');
});
rule('boulder: waits for its switch, follows slopes and drops, breaks stone and knocks a hero into a bubble', () => {
  const lv = room([{ t: 'lever', x: 24, y: 18, id: 'B' }, { t: 'roll', kind: 'boulder', start: 'B', speed: 150, path: [{ x: 3, y: 10 }, { x: 9, y: 10 }, { x: 9, y: 18 }, { x: 22, y: 18 }] }, { t: 'crack', x: 16, y: 15, h: 4 }], [[1, 11, '#', 7]]), r = lv.rolls[0]; place(lv.water, 28); place(lv.fire, 13); run(lv, 1); assert.equal(r.s, 0); lv.levers[0].state = 1; until(lv, () => lv.fire.bubbled, {}, 1500); assert.equal(lv.deaths, 1); until(lv, () => r.on, {}, 1500); assert(lv.cracks[0].on);
});
rule('a later realm can add its own ride without touching the powers', () => { const lv = room([{ t: 'vine', x: 9, y: 3, len: 5 }, { t: 'pip', x: 6, y: 18 }]); for (const s of lv.rides) assert.equal(typeof lv[s.carry], 'function'); });

/* ---- online ---- */
const wire = o => JSON.parse(JSON.stringify(o));
const everything = [{ t: 'vine', x: 12, y: 3, len: 7 }, { t: 'pip', x: 6, y: 18 }, { t: 'snack', x: 16, y: 18, kind: 'fire' }, { t: 'snack', x: 20, y: 18, kind: 'dew' }, { t: 'crack', x: 18, y: 15, h: 4, id: 'A' }, { t: 'roll', path: [{ x: 21, y: 18 }, { x: 24, y: 18 }], id: 'N' }, { t: 'egg', x: 8, y: 14 }, { t: 'jelly', x: 27, y: 18 }];
rule('the online snapshot reproduces every new state, and its size stays small', () => {
  const a = room(everything), b = room(everything); Game.level = a; place(a.water, 10); place(a.fire, 12.5, 10); run(a, .5, { fire: R }); a.kill(a.water, 'goo'); a.smash(a.cracks[0]); a.snacks[0].left = 3; a.rolls[0].going = true; a.goldenEggs[0].got = true; a.pips[0].flame = 1.2; run(a, .6, { fire: R });
  const sent = wire(a.packTale()); assert(JSON.stringify(sent).length < 420, 'bytes: ' + JSON.stringify(sent).length);
  Game.level = b; b.time = a.time; for (let i = 0; i < 40; i++) { b.time += .05; b.applyTale(sent, b.fire, [[a.fire.x, a.fire.y], [a.water.x, a.water.y]]); } const got = wire(b.packTale());
  assert.deepEqual(got[0][1][0], 1, 'Jac is in a bubble there too'); near(got[0][1][1], sent[0][1][1], 3, 'bubble'); assert.deepEqual([got[1], got[2], got[5], got[6], got[8]], [sent[1], sent[2], sent[5], sent[6], sent[8]]); assert.deepEqual(got[7].map(r => r.slice(2)), sent[7].map(r => r.slice(2)));
  near(got[4][0][1], sent[4][0][1], 12, 'Pip'); near(got[4][0][6], sent[4][0][6], .5, 'flame'); near(got[3][0][0], sent[3][0][0], .07, 'vine'); assert.equal(b.deaths, 0, 'the count of falls travels separately'); assert.equal(b.solid(18, 17), false);
  const up = wire(sent); up[0][1][0] = 0; up[2]++; b.applyTale(up, b.fire, [[0, 0], [300, 400]]); assert(!b.water.dead && b.water.x === 300, 'rescued where the host says'); b.applyTale(sent, b.fire); assert(!b.water.dead, 'an older snapshot cannot undo a rescue');
});
rule('online, a guest\'s own touch survives late snapshots; the host has the last word', () => {
  const lv = room(everything), pack = () => wire([lv.packTale()[5], lv.packTale()[6], lv.packTale()[8]]), before = wire(lv.packTale()), start = pack();
  const hear = (s, seconds) => { for (let t = 0; t < seconds; t += 1 / 30) { lv.time += 1 / 30; lv.applyTale(s, lv.fire); } }, touch = () => { lv.smash(lv.cracks[0]); lv.goldenEggs[0].got = true; };
  hear(before, .2); touch(); const after = pack(), sent = wire(lv.packTale()); hear(before, .3); assert.deepEqual(pack(), after, 'kept while the host catches up'); hear(sent, .1); hear(before, .04); assert.deepEqual(pack(), start, 'a change by the host shows at once'); touch(); hear(before, .7); assert.deepEqual(pack(), start, 'never confirmed, so taken back');
});
rule('online, a hero\'s own powers travel with the hero', () => {
  const a = room(everything), b = room(everything); for (const [set, same] of [
    [l => { l.fire.dashT = .1; l.fire.dashDir = -1; }, l => l.fire.dashT > 0 && l.fire.dashDir === -1], [l => { l.fire.dashT = 0; l.fire.hops = 2; }, l => !l.fire.dashT && l.fire.hops === 2],
    [l => { l.grabVine(l.fire, l.swings[0], 200); l.swings[0].a = .5; }, l => l.fire.ride === l.swings[0] && l.swings[0].hero === l.fire && Math.abs(l.swings[0].a - .5) < .01], [l => l.fire.letGo(100, -100), l => !l.fire.ride && !l.swings[0].hero]
  ]) { set(a); b.fire.takePower(wire(a.fire.packPower(a)), b); assert(same(b), String(set)); }
  a.water.gliding = true; b.water.takePower(wire(a.water.packPower(a)), b); assert(b.water.gliding); for (const bad of [null, [1], Array(8).fill('x'), [0, 1, 0, 0, 99, 0, 0, 0], [0, 1, 0, 0, -5, 9, 9, 9]]) b.fire.takePower(bad, b); assert(!b.fire.ride);
});
rule('online, Grumble is the same on both phones, and an older message cannot bring a hat back', () => {
  const { lv: a, m } = burrow(), { lv: b, m: n } = burrow(); const talk = s => { for (let i = 0; i < 12; i++) { b.time += .05; b.applyTale(s, b.fire); } };
  for (const set of [{ state: 'wake', t: .5 }, { state: 'dig', mound: 9 * T }, { state: 'rumble', t: .6 }, { state: 'pop', t: .5, x: 8 * T, face: 1 }, { state: 'charge', x: 9 * T }, { state: 'dizzy', t: 4, hats: 2 }, { state: 'giggle', t: 1, hats: 1 }, { state: 'dizzy', t: 4, hats: 1 }, { state: 'giggle', t: .8, hats: 0 }, { state: 'friend', t: 0, on: true }]) {
    Object.assign(m, set); b.time = a.time += 1; const sent = wire(a.packTale()); assert(JSON.stringify(sent).length < 260, 'bytes ' + JSON.stringify(sent).length); talk(sent); assert.deepEqual([n.state, n.hats, n.face, n.on], [m.state, m.hats, m.face, m.on], set.state); near(n.mound, m.mound, 8, 'mound'); near(n.x, m.x, 8, 'place');
  }
  Q.tick(b, {}); assert(b.trigger('mole'), 'the way home opens on the guest\'s phone too');
});
rule('online, balloon Pip in the guest\'s hands settles to where the host has it', () => {
  const a = room([{ t: 'pip', x: 6, y: 18 }]), b = room([{ t: 'pip', x: 6, y: 18 }]); for (const [l, feet] of [[a, 12], [b, 13.5]]) { const p = l.pips[0], h = l.fire; place(l.water, 25); place(h, 8, feet); Object.assign(p, { balloon: 5, column: 8 * T, x: h.x, y: h.y + 8 - p.h, hero: h }); h.ride = p; Q.tick(l, {}); }
  Game.level = b; for (let i = 0; i < 60; i++) { Q.tick(a, {}); Q.tick(b, {}); if (i % 2) b.applyTale(wire(a.packTale()), b.fire); } near(a.fire.y - b.fire.y, 0, 15, 'height difference, 54 at first'); assert.equal(b.fire.ride, b.pips[0]);
});
if (part('rules')) console.log(`Season 5 rules: ${rules} passed${broken ? `, ${broken} FAILED` : ''}.`);

/* ---- recorded clears ---- */
function* inputs(code) {
  for (const [, c, n] of code.matchAll(/([a-\x84])(\d*)/g)) {
    const v = c.charCodeAt(0) - 97, act = k => ({ dir: k % 3 - 1, jump: k >= 3 }), a = { fire: act(Math.floor(v / 6)), water: act(v % 6) };
    for (let i = +(n || 1); i--;) yield a;
  }
}
const mark = lv => [...lv.players, ...lv.pips, ...lv.boxes].map(p => p.x.toFixed(3) + ',' + p.y.toFixed(3)).join(' ') + lv.rolls.map(r => r.s.toFixed(2)) + lv.swings.map(v => v.a.toFixed(4));
function replay(no, tamper, each) {
  const lv = Q.open(no - 1);
  for (const a of inputs(ROUTES[no])) { const b = { ...a }; if (tamper) tamper(b); Q.tick(lv, b); each?.(lv); if (lv.deaths || lv.done) break; }
  return lv;
}
const rooms = Object.keys(LEVELS).map(i => +i + 1).filter(no => only ? no === only : no >= range[0] && no <= range[1]);
if (!rooms.length) throw Error('No such room: ' + only);
const door = (lv, k) => { const d = lv.doors.find(d => d.kind === k); return l => { const p = l[k], c = p.x + p.w / 2; return p.onGround && c > d.x + 8 && c < d.x + d.w - 8 && p.y + p.h > d.y + 20 && p.y + p.h <= d.y + d.h + 2; }; };
let failed = 0;
if (part('rooms')) for (const no of rooms) {
  const d = LEVELS[no - 1], tag = `S5-${no} ${d.name}`;
  try {
    assert(ROUTES[no], 'no recorded clear: run node qa-season5-record.cjs ' + no);
    const still = Q.open(no - 1), at = still.players.map(p => p.x + ',' + p.y); run(still, 2); assert.deepEqual(still.players.map(p => p.x + ',' + p.y), at, 'someone moved without input');
    const first = [], again = [], lv = replay(no, null, l => first.push(mark(l))), missed = lv.gems.filter(g => !g.got).length;
    assert(!lv.deaths, 'someone fell'); assert(lv.done, 'did not finish'); assert.equal(missed, 0, 'missed crystals'); assert(lv.time <= d.par, `over par: ${lv.time.toFixed(1)} / ${d.par}`);
    replay(no, null, l => again.push(mark(l))); assert.deepEqual(again, first, 'a replay must repeat exactly');
    // saving and loading the whole state halfway changes nothing
    const half = [...inputs(ROUTES[no])], cut = half.length >> 1, s = Q.open(no - 1); half.slice(0, cut).forEach(a => Q.tick(s, a)); const kept = Q.save(s); run(s, 1, { fire: R }); Q.load(s, kept); half.slice(cut).forEach(a => s.done || Q.tick(s, a)); assert(s.done && !s.deaths && Math.abs(s.time - lv.time) < .001, 'state saved halfway');
    const alone = [];
    for (const k of ['fire', 'water']) {
      const other = k === 'fire' ? 'water' : 'fire', r = replay(no, a => { a[k] = null; }); assert(!r.done, `finished without ${k}`); assert(!r.doors.find(x => x.kind === other).occupied, `${other} got home alone`);
      // and with any moves at all: one hero, the other standing still where they start
      const l = Q.open(no - 1); for (let j = 0; j < 30; j++) Q.tick(l); const at = l.doors.find(d => d.kind === other), deep = process.argv.includes('--solo');
      const found = Q.search(l, other, door(l, other), { limit: deep ? 4000 : 250, worldKey: true, to: [(at.x + at.w / 2) / T, (at.y + at.h) / T] }); // looks toward the door first
      assert(!found, `${other} reaches the door alone`); alone.push(`${other} alone ${Q.search.states}${Q.search.full ? ' (all)' : ''}`);
    }
    console.log(`PASS ${tag}: ${lv.gems.length} crystals, 0 falls, ${lv.time.toFixed(1)}s / par ${d.par}s; needs both heroes (states searched: ${alone.join(', ')})`);
  } catch (e) { failed++; console.error(`FAIL ${tag}: ${e.message}`); }
}

/* ---- two clumsy players ---- */
if (part('random')) {
  let seed = 11; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; }; let ticks = 0, falls = 0, saves = 0;
  for (const no of rooms) for (let round = 0; round < 8; round++) {
    const lv = Q.open(no - 1), hold = {}, stuck = { fire: 0, water: 0, pip: 0 }, from = {};
    for (let n = 0; n < 2400 && !lv.dying && !lv.done; n++) {
      for (const k of ['fire', 'water']) if (!hold[k] || !hold[k].n--) hold[k] = { n: 5 + rnd(30), dir: rnd(5) ? (rnd(2) ? 1 : -1) : 0, jump: !!rnd(2) };
      Q.tick(lv, hold); ticks++;
      for (const p of [...lv.players.filter(p => !p.dead), ...lv.pips.filter(p => !p.egg)]) {
        assert(Number.isFinite(p.x + p.y + p.vx + p.vy), 'a number went bad'); const k = p.kind, body = { ...p, x: p.x + 2, y: p.y + 2, w: p.w - 4, h: p.h - 4 }, lets = lv.barriers.filter(b => b.pass?.has(p)); // a gate that closed on a hero lets that hero walk out
        for (const b of lets) b.pass.add(body); const inside = !lv.roomAt(body, p.x + 2, p.y + 2); for (const b of lets) b.pass.delete(body);
        if (!inside) { stuck[k] = 0; from[k] = null; } else { stuck[k]++; from[k] ||= { x: p.x, y: p.y }; } assert(stuck[k] < 40 || Math.hypot(p.x - from[k].x, p.y - from[k].y) > T / 2, /* a slow glide down through a slab is fine */ `S5-${no}: ${k} wedged at ${(p.x / T).toFixed(1)},${(p.y / T).toFixed(1)}`);
      }
      for (const p of lv.players) if (p.bubbled) assert(p.bubX >= 0 && p.bubX <= COLS * T && p.bubY >= 0 && p.bubY <= ROWS * T);
    }
    falls += lv.falls; saves += lv.saves;
  }
  console.log(`Random play: ${Math.round(ticks / 60)} s, nobody wedged (${falls} falls, ${saves} rescues).`);
}

/* ---- seasons 1 to 4 play exactly as they did without these files ---- */
if (!only && part('old')) {
  const packs = ['levels-pack.js', 'season2-levels.js', 'season3-levels.js', 'season4-levels.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n') + '\n__engine.PACKS = [LEVELS, SEASON2_LEVELS, SEASON3_LEVELS, SEASON4_LEVELS];';
  const A = Q.boot({ extra: packs }), B = Q.boot({ powers: false, extra: packs }); let n = 0, steps = 0;
  A.PACKS.forEach((list, s) => list.forEach((def, i) => {
    let seed = 1000 * s + i; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % k; };
    const pair = [A, B].map(E => { E.Game.season = s + 1; E.Game.state = 'play'; E.Input.down = {}; const lv = new E.Level(E.PACKS[s][i], i); E.Game.level = lv; lv.held = {}; return [lv, E]; }), hold = {};
    assert(!pair[0][0].powers);
    for (let t = 0; t < 420; t++) {
      for (const k of ['fire', 'water']) if (!hold[k] || !hold[k].n--) hold[k] = { n: 6 + rnd(30), dir: rnd(5) ? (rnd(2) ? 1 : -1) : 0, jump: !!rnd(2) };
      const seen = pair.map(([lv, E]) => { Q.tick(lv, hold, E); return lv.players.map(p => [p.x, p.y, p.vx, p.vy, p.dead].join()).join(';') + lv.boxes.map(b => b.x + ',' + b.y) + lv.deaths + lv.dying; }); steps++;
      assert.equal(seen[0], seen[1], `S${s + 1}-${i + 1} ${def.name} differs at step ${t}`); if (pair[0][0].dying > 0) break;
    }
    n++;
  }));
  console.log(`Seasons 1-4: ${n} levels, ${steps} steps of play, identical with and without Season 5.`);
}
console.log(part('rooms') ? `\nSummary: ${rooms.length - failed} rooms passed, ${failed} failed.` : '\nDone.');
if (failed || broken) process.exit(1);
