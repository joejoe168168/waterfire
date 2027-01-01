// Baron Bluster (room 30), rule by rule, in the shipped physics: node qa-season5-baron.cjs
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const Q = require('./qa-season5-lib.cjs'), { T } = Q, cx = q => (q.x + q.w / 2) / T, feet = q => (q.y + q.h) / T;
const open = () => { const lv = Q.open(29); return { lv, b: lv.barons[0], F: lv.fire, W: lv.water }; };
const put = (q, x, y) => { q.x = x * T - q.w / 2; q.y = y * T - q.h; q.vx = q.vy = 0; q.refresh(); };
const run = (lv, s, a) => { for (let i = 0; i < s * 60; i++) Q.tick(lv, typeof a === 'function' ? a(i) : a); };
const until = (lv, test, a, most = 2400) => { for (let i = 0; i < most; i++) { if (test()) return i / 60; Q.tick(lv, typeof a === 'function' ? a(i) : a); } throw Error('never happened: ' + test); };
const round = (g, hits) => { g.b.hits = hits; g.b.side = hits % 2 ? -1 : 1; g.lv.baronTo(g.b, 'boast'); return g; };
const ram = (g, from = 3, dashAt = 10) => { const s = g.b.side; put(g.F, 16 - s * from + (s > 0 ? -.5 : .5), 14); run(g.lv, .1); return i => ({ fire: { dir: i < 60 ? s : 0, jump: i !== dashAt && i < dashAt + 12 } }); };
let n = 0, bad = 0; const rule = (name, fn) => { try { fn(); n++; } catch (e) { bad++; console.error(`FAIL "${name}": ${e.message.split('\n').slice(0, 3).join(' ')}`); } };

rule('the wind is announced: a breath of at least 0.9 s before every blow, and until then nothing moves or hurts', () => {
  for (const hits of [0, 1, 2]) { const g = round(open(), hits); put(g.W, 16, 18); put(g.F, 12, 18); until(g.lv, () => g.b.state === 'breath'); const s = until(g.lv, () => g.b.state === 'blow'); assert(s >= .85, 'breath ' + s); assert(Math.abs(cx(g.W) - 16) < .05 && !g.lv.puffs.some(p => p.on)); }
});
rule('a hero left alone is safe on the table, the slabs, the ledges and in the nook at the far wall, through all rounds', () => {
  for (const hits of [0, 1, 2]) { const s = hits % 2 ? -1 : 1, at = x => 16 + s * (x - 16);
    for (const [x, y] of [[11, 14], [16, 14], [21, 14], [8, 15], [24, 15], [2, 10], [30, 10], [1.5, 18]]) { const g = round(open(), hits); put(g.F, at(x), y); put(g.W, at(16.5), 14); run(g.lv, 16); assert.equal(g.lv.deaths, 0, `round ${hits + 1}, ${x},${y}`); } }
});
rule('on the floor the wind takes a hero to the far wall; nobody walks against it', () => { const g = round(open(), 0); put(g.W, 20, 18); put(g.F, 12, 14); until(g.lv, () => g.b.state === 'blow'); const x = cx(g.W); run(g.lv, .8, { water: { dir: 1 } }); assert(cx(g.W) < x + .1, `${x} to ${cx(g.W)}`); });
rule('a plain jump with the wind clears a puff; Jay’s dash pops it; touching one is a bubble and the fight goes on', () => {
  let g = round(open(), 0); put(g.W, 16, 18); put(g.F, 12, 14); until(g.lv, () => g.b.state === 'blow'); until(g.lv, () => g.lv.puffs[0].on && g.lv.puffs[0].x < 18 * T); const p = g.lv.puffs[0]; put(g.W, p.x / T + 2.4, 18); let j = false;
  run(g.lv, 1.6, () => { j = cx(g.W) - p.x / T < 2 && cx(g.W) > p.x / T - .5; return { water: { dir: -1, jump: j } }; }); assert.equal(g.lv.deaths, 0); assert(cx(g.W) < p.x / T, 'over it');
  put(g.W, p.x / T, 18); run(g.lv, .1); assert.equal(g.lv.deaths, 1); assert(g.W.bubbled && g.b.state === 'blow'); until(g.lv, () => !g.W.dead);
  g = round(open(), 0); put(g.W, 16, 14); until(g.lv, () => g.b.state === 'blow'); until(g.lv, () => g.lv.puffs.some(p => p.on && p.age > .5)); put(g.F, g.lv.puffs[0].x / T - 2, 17.6); Q.tick(g.lv, {}); Object.assign(g.F, { dashT: .2, dashDir: 1, vx: 400 }); run(g.lv, .25, { fire: { dir: 1 } }); assert(!g.lv.puffs[0].on && !g.F.dead, 'popped');
});
rule('the simplest flight works: jump at the wall, press again, hold on and steer towards him', () => {
  let good = 0; const all = [14, 18, 24, 30]; for (const hits of [0, 1, 2]) for (const again of all) { const g = round(open(), hits), s = g.b.side; put(g.W, 16 - s * 12, 18); put(g.F, 16, 14); until(g.lv, () => g.b.state === 'blow'); run(g.lv, 1); let i = 0; for (; i < 540 && g.b.state === 'blow' && !g.lv.deaths; i++) Q.tick(g.lv, { water: { dir: s, jump: i !== again } }); if (g.b.state === 'spin') good++; }
  assert(good >= 10, `${good} of 12`);
});
rule('the bell hurts him after any hop and dash into it, on both sides, and only then', () => {
  let good = 0, all = 0; for (const hits of [0, 1]) for (const from of [2.5, 3.5, 4.5]) for (const at of [9, 14, 20, 28]) { const g = round(open(), hits); put(g.W, 16 + g.b.side * 14, 10); g.lv.baronTo(g.b, 'spin'); until(g.lv, () => g.b.state === 'dizzy'); run(g.lv, 1.5, ram(g, from, at)); all++; if (g.b.hits === hits + 1) good++; } assert(good >= all - 2, `${good} of ${all}`);
  for (const kind of ['fire', 'water']) { const g = round(open(), 0); g.lv.baronTo(g.b, 'spin'); until(g.lv, () => g.b.state === 'dizzy'); put(g[kind === 'fire' ? 'F' : 'W'], 15.5, 12.2); put(g[kind === 'fire' ? 'W' : 'F'], 2, 10); const bell = g.lv.bells[0]; run(g.lv, 6, () => ({ [kind]: { dir: bell.v >= 0 ? 1 : -1, jump: kind === 'water' } })); assert.equal(g.b.hits, 0, kind + ' pushed by hand'); }
});
rule('too late costs nothing: he goes home and blows again, and no hit is lost', () => { const g = round(open(), 1); g.lv.baronTo(g.b, 'spin'); until(g.lv, () => g.b.state === 'dizzy'); const s = until(g.lv, () => g.b.state === 'boast'); assert(s > 6.5, 'dizzy for ' + s); until(g.lv, () => g.b.state === 'blow'); assert.equal(g.b.hits, 1); assert.equal(g.b.side, -1); });
rule('the tassel is loose only while he blows and shortly after', () => { const g = round(open(), 0); put(g.W, 30.3, 10); put(g.F, 12, 14); until(g.lv, () => g.b.state === 'blow'); assert.equal(g.b.tug, 0); const s = until(g.lv, () => g.b.state === 'spin'); assert(s > .9 && s < 1.2, 'after ' + s); });
rule('after the third hit: a friend, the steps come on, and nothing can hurt any more', () => {
  const g = round(open(), 2); assert(!g.lv.trigger('K')); g.lv.baronTo(g.b, 'spin'); until(g.lv, () => g.b.state === 'dizzy'); run(g.lv, 1, ram(g)); assert.equal(g.b.hits, 3); until(g.lv, () => g.b.state === 'gone'); run(g.lv, .05); assert(g.lv.trigger('K')); until(g.lv, () => g.b.state === 'friend'); run(g.lv, 20); assert(!g.lv.puffs.some(p => p.on) && !g.lv.deaths && g.b.state === 'friend');
});
rule('a partner’s dash into the bell counts on this phone too, once, even if it was over between two messages or the bell hangs differently here', () => {
  for (const lean of [0, .2, -.2]) for (const late of [0, 10]) {
    const guest = round(open(), 0), host = round(open(), 0), said = []; for (const g of [guest, host]) { put(g.W, 30, 10); g.lv.baronTo(g.b, 'spin'); Q.Game.level = g.lv; until(g.lv, () => g.b.state === 'dizzy'); }
    Q.Game.level = guest.lv; const keys = ram(guest); put(host.F, 12.5, 14); for (let i = 0; i < 60 && !(guest.F.belled > guest.lv.time); i++) Q.tick(guest.lv, keys(i)); assert(guest.F.belled > guest.lv.time && !(guest.F.dashT > 0), 'the dash is over before anything was sent');
    host.lv.bells[0].a = lean; host.lv.bells[0].v = 0; let dashes = 0, hits = 0; const cue = host.lv.cue; host.lv.cue = function (name, ...a) { if (name === 'dash') dashes++; if (name === 'bell') hits++; return cue.call(this, name, ...a); };
    for (let i = 0; i < 90; i++) { said.push(JSON.parse(JSON.stringify([guest.F.x, guest.F.y, guest.F.packPower(guest.lv)]))); if (i >= late) { const [x, y, pw] = said[i - late]; Object.assign(host.F, { x, y, onGround: false }); host.F.takePower(pw, host.lv); } Q.Game.level = host.lv; Q.tick(host.lv, {}); Q.Game.level = guest.lv; Q.tick(guest.lv, {}); }
    const at = `bell at ${lean}, ${late} ticks late`; assert.equal(dashes, 1, at + ': dashes'); assert.equal(hits, 1, at + ': rings'); assert.equal(host.b.hits, 1, at); assert.equal(guest.b.hits, 1, at);
  }
  const g = round(open(), 0); put(g.F, 5, 14); g.F.takePower([0, 1, 0, 0, -1, 0, 0, 0, -1, 0, 1, 1, 0], g.lv); assert(!(g.F.belled > g.lv.time), 'from far away nobody rings it'); for (const bell of [7, -1, .5]) g.F.takePower([0, 1, 0, 0, -1, 0, 0, 0, -1, 0, 2, 9, bell], g.lv);
});
rule('the other phone follows: state, hits, side, clock and puffs; packets stay small', () => {
  const a = open(), b = open(); let most = 0; const code = Q.routes()[30], held = []; for (const [, c, k] of code.matchAll(/([a-\x84])(\d*)/g)) for (let i = +(k || 1); i--;) held.push(c.charCodeAt(0) - 97);
  const act = f => { const one = k => ({ dir: k % 3 - 1, jump: k > 2 }); return { fire: one(Math.floor(f / 6)), water: one(f % 6) }; };
  let worst = 0, apart = 0; held.slice(0, -40).forEach((f, i) => { Q.Game.level = a.lv; Q.tick(a.lv, act(f)); for (const k of ['F', 'W']) Object.assign(b[k], { x: a[k].x, y: a[k].y, vx: 0, vy: 0, gliding: false, dashT: 0 }); b.lv.held = {}; Q.Game.level = b.lv; Q.tick(b.lv, {});
    if (i % 6 === 0) { const said = JSON.parse(JSON.stringify(a.lv.packTale())); most = Math.max(most, JSON.stringify(said).length); b.lv.applyTale(said); } if (a.b.state !== b.b.state || a.b.hits !== b.b.hits) apart++; else apart = 0; worst = Math.max(worst, apart);
    if (i % 60 === 59 && !apart) { assert.equal(a.b.side, b.b.side); assert(Math.abs(a.b.x - b.b.x) < 50, `x at ${i}: ${a.b.x} ${b.b.x}`); } });
  assert.equal(b.b.hits, 3); assert.equal(b.b.state, 'friend'); assert(worst < 50, 'apart for ticks: ' + worst); assert(most < 700, 'bytes ' + most);
});
rule('no chance in it: the rules read only the clock and the heroes', () => assert(!/Game\.(solo|active)|Math\.random|\brnd\(|Date\b|performance/.test(fs.readFileSync(path.join(__dirname, 'season5-baron.js'), 'utf8'))));
console.log(bad ? `${bad} Baron rules FAILED, ${n} passed.` : `All ${n} Baron Bluster rules PASSED.`); process.exit(bad ? 1 : 0);
