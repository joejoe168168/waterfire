// How each room of Windmill Cliffs (16-30) is cleared, step by step; the words are explained in qa-season5-record.cjs.
'use strict';
const Q = require('./qa-season5-lib.cjs');
const T = 36, cx = b => (b.x + b.w / 2) / T, feet = b => (b.y + b.h) / T;
// Wait until gust n has just begun to blow.
const blows = (p, n) => { const g = p.lv.gusts[n]; p.until(() => g.blow && g.t % (g.last + g.off) < g.off + .3, 900); };
// Move one hero until they stand on row y between x0 and x1 with these crystals [x, y] in hand.
const land = (p, kind, [x0, x1, y], gems = [], o = {}) => {
  const got = gems.map(g => p.got(...g)), q = l => l[kind];
  p[kind === 'fire' ? 'f' : 'w'](l => q(l).onGround && cx(q(l)) >= x0 && cx(q(l)) <= x1 && Math.abs(feet(q(l)) - y) < (o.slack || .3) && got.every(g => g(l)), 0, { to: [(x0 + x1) / 2, y], limit: 700, ...o });
};
// Take the golden egg and come to rest on row y between x0 and x1.
const egg = (p, kind, [x0, x1, y], o = {}, gems = []) => p[kind === 'fire' ? 'f' : 'w'](l => { const q = l[kind]; return l.goldenEggs[0].got && gems.every(g => p.got(...g)(l)) && q.onGround && cx(q) >= x0 && cx(q) <= x1 && Math.abs(feet(q) - y) < .3; }, 0, { to: [p.lv.goldenEggs[0].x / T, p.lv.goldenEggs[0].y / T], limit: 1500, ...o });
// Fly as a player would: run, jump at column x, press again after n ticks and hold. Takes the first n that meets the goal.
const sail = (p, kind, dir, x, goal, presses = [26, 32, 20, 40, 14, 50], stop = dir * 99) => {
  const start = Q.save(p.lv), ends = []; let best = null;
  for (const n of presses) {
    Q.load(p.lv, start); const q = p.lv[kind], t = []; let up = 0, ok = false;
    for (let i = 0; i < 480 && !ok; i++) { if (!up && (cx(q) - x) * dir >= 0 && q.onGround) up = 1; else if (up) up++; const a = { [kind]: { dir: (cx(q) - stop) * dir >= 0 ? 0 : dir, jump: !!up && up !== n } }; Q.tick(p.lv, a); t.push(a); if (q.dead) break; ok = up > 6 && q.onGround; }
    ends.push(`${n}: ${cx(p.lv[kind]).toFixed(1)},${feet(p.lv[kind]).toFixed(1)}${ok ? '' : ' stopped'}`); if (ok && goal(p.lv)) { best = t; break; }
  }
  Q.load(p.lv, start); if (!best) throw Error(`${kind} does not fly there; ends at ${ends.join('; ')}`); p.run(best);
};
const all = (...goals) => l => goals.every(g => g(l));
const broken = n => l => l.cracks[n].on && l.fire.onGround;
module.exports = {
  16: p => {
    p.f(8.5, 17); p.w(8.3, 17); p.gem('fire', 12, 14); p.f(19, 17);
    blows(p, 0); land(p, 'water', [18.3, 19.8, 17], [[14, 14]]); p.lever('water', 0);
    p.both([24, 13], [22, 15]); p.f(27, 11); p.w(24, 13); p.w(28, 11);
    blows(p, 1); land(p, 'fire', [13.5, 17.6, 11], [[22, 7]]); p.f(broken(0), 0, { to: [11, 11] });
    blows(p, 1); land(p, 'water', [13.5, 17.6, 11], [[20, 8]]);
    p.f(3.5, 11); p.f(2.4, 9); p.golden('fire', { limit: 1500 }); p.f(4.9, 7); p.f(12.5, 5);
    p.w(3.5, 11); p.w(2.4, 9); p.w(4.9, 7); p.w(13, 5);
    blows(p, 2); land(p, 'fire', [22, 26, 5], [[16, 3]]); blows(p, 2); land(p, 'water', [22, 28, 5], [[18, 3]]);
    p.both([26, 5], [29, 5]);
  },
  17: p => {
    p.w(18.6, 16); p.gem('fire', 9, 12); p.f(6.8, 14); p.f(l => l.water.y < 11.2 * T, 0, { to: [11.6, 15.5] }); p.until(l => l.water.onGround && feet(l.water) < 11.3, 300);
    p.gem('fire', 12, 13); p.f(11.6, 16.7, { slack: 1 }); p.gem('water', 20, 8); p.w(18.2, 11); p.gem('water', 18, 13, { air: true }); p.w(l => feet(l.fire) < 11.2, 0, { to: [18.4, 15.5], limit: 1500 }); p.until(l => l.fire.onGround && feet(l.fire) < 10.3, 300);
    p.f(7, 8); p.lever('fire', 0); p.gem('fire', 7, 5); p.f(3.8, 6); p.w(23, 15);
    p.w(26, 13); p.w(28.5, 11); p.w(24.5, 9); p.gem('water', 26, 5); p.w(27.3, 7); p.golden('water', { limit: 2500 }); p.w(24.5, 9); p.w(28.5, 7); p.f(3, 6);
  },
  18: p => {
    p.f(7.5, 17); p.f(broken(0), 0, { to: [14, 17] }); p.gem('fire', 11, 14); p.gem('water', 15, 12); p.w(21, 15); p.f(13, 17);
    p.f(l => l.bells[0].on && l.fire.onGround, 0, { to: [14, 17] }); p.w(24, 13); p.w(27, 11); p.gem('water', 29, 8); p.lever('water', 0);
    p.f(6.7, 17); p.until(l => feet(l.plats[1]) > 17.3); p.f(l => cx(l.fire) < 4 && l.fire.onGround, 0, { to: [3.5, 17] }); p.gem('fire', 3, 12); p.until(l => feet(l.fire) < 8.05, 900, l => ({ fire: { dir: cx(l.fire) > 3.5 ? -1 : 0 } })); p.f(6, 8); p.gem('fire', 8, 6);
    p.w(25, 9); p.gem('water', 24, 11); p.w(25, 9); p.w(15, 8); p.f(15, 8); egg(p, 'fire', [8, 20, 8]); p.both([12, 8], [20, 8]);
  },
  19: p => {
    const held = act => p.until(l => l.pips[0].hero === l.fire, 900, act);
    p.f(5.2, 11); held(l => ({ fire: { dir: cx(l.fire) < 6.2 ? 1 : 0 } })); p.until(l => l.fire.onGround && cx(l.fire) > 19.5, 900); p.gem('fire', 24, 12); p.f(24, 15);
    p.w(6.6, 11); p.w(14, 13); p.w(l => l.water.onGround && cx(l.water) > 19.8, 0, { to: [21, 12] }); p.gem('water', 15, 10); p.lever('water', 0);
    p.f(27.5, 15); held(l => ({ fire: { dir: cx(l.fire) < 29 ? 1 : 0 } })); p.until(l => l.fire.onGround, 900, l => ({ fire: { dir: feet(l.fire) < 7.4 ? -1 : 0, jump: cx(l.fire) < 26.4 } })); p.f(25, 7);
    p.lever('fire', 1); p.gem('fire', 20, 4); p.f(18.4, 7);
    p.w(28, 13); p.w(30, 11); p.w(28, 9); p.w(25.5, 7); p.gem('water', 29, 11); p.w(28, 9); p.w(25.5, 7);
    p.w(18.4, 7); p.golden('water', { limit: 1500 }); p.f(broken(0), 0, { to: [14, 7] }); p.w(14, 7); p.gem('water', 10, 3); p.both([7, 7], [7, 7]); p.both([2, 5], [5, 5]);
  },
  20: p => {
    const ride = k => l => l[k].deck && l[k].onGround, on = (k, to) => p[k === 'fire' ? 'f' : 'w'](ride(k), 0, { to, limit: 1500 });
    const near = (x, y, r = 1) => p.until(l => l.mills[0].arms.some(d => Math.hypot(cx(d) - x, d.y / T - y) < r), 900);
    p.f(7.5, 17); near(11, 14.6); on('fire', [11, 14.5]); p.gem('fire', 10, 13, { air: true }); land(p, 'fire', [5, 7.5, 10]); p.lever('fire', 0);
    p.gem('water', 13, 15); p.w(11.5, 18); near(12.4, 14.9, .5); on('water', [12, 15]); p.until(p.got(9, 7), 600); p.until(p.got(18, 3), 900); p.until(l => cx(l.water) > 20 && feet(l.water) > 9, 900); land(p, 'water', [24.3, 26, 10]); p.lever('water', 1);
    p.golden('fire', { limit: 1500 }); p.gem('fire', 20, 15); p.f(16.6, 18); near(14, 15.9, .7); on('fire', [14, 15.5]); p.until(p.got(12, 3), 900, l => ({ fire: { dir: 0 } })); land(p, 'fire', [4, 8.5, 5]);
    near(21, 7); on('water', [21, 8]); p.until(l => cx(l.water) > 19 && feet(l.water) < 6, 2000); land(p, 'water', [23, 27, 5]); p.both([2, 5], [30, 5]);
  },
  21: p => {
    p.w(11.6, 16.6, { slack: 1 }); p.gem('water', 9, 14); p.gem('water', 16, 12); p.w(11.4, 16.7, { slack: 1 }); p.gem('fire', 14, 12); p.f(18.4, 15.5, { slack: 1 }); p.f(21, 13); p.gem('fire', 27, 11); p.golden('fire', { limit: 1500 }); p.f(24, 13); p.until(l => l.boxes[0].y > 14 * T && !l.boxes[0].vy, 900, l => ({ fire: { dir: cx(l.fire) > 20.2 ? -1 : 0 } })); p.wait(40);
    p.w(8, 13); p.f(20.9, 13); p.f(11, 15.5, { slack: 2 }); p.f(7, 13); p.gem('water', 2, 8); p.lever('water', 0); p.w(7, 13); p.f(3, 10); p.f(6, 8); p.gem('fire', 6, 6); p.w(3, 10); p.lever('water', 0); p.f(6.5, 8); p.w(5.5, 8); p.f(broken(0), 0, { to: [11, 5] }); p.w(10.6, 5); p.both([13, 5], [18, 5]);
  },
  22: p => {
    p.f(3.9, 17); p.w(2.6, 17); p.until(l => l.boxes[0].y > 16.6 * T, 2400, () => ({ fire: { dir: 1 }, water: { dir: 1 } })); p.f(broken(0), 0, { to: [28, 16] }); p.gem('fire', 18, 15); p.f(28, 17); p.f(29.5, 14); p.gem('fire', 30, 12); p.f(27, 12); p.f(25, 9);
    p.gem('water', 10, 15); p.w(28, 17); p.w(29.5, 14); p.w(27, 12); p.w(25, 9); p.gem('water', 24, 7); egg(p, 'fire', [22, 26, 9], { slack: 3 }); p.f(25, 9);
    land(p, 'water', [19.6, 21.2, 9], [], { slack: 1 }); p.w(20.6, 9); p.gem('fire', 19, 7, { air: true }); p.f(18.6, 9, { tol: .3 }); p.until(l => l.trigger('G'), 500); p.gem('water', 9, 7); p.w(7.5, 9); p.both([3, 9], [6, 9]);
  },
  23: p => {
    // Jay rams bell n; at the top of the swing Jac jumps off.
    const ring = (n, dir, from, [x0, x1, y], gems) => { const b = p.lv.bells[n]; p.f(() => b.v * dir > 1.5, 0, { to: [b.x / T - dir, from] }); p.until(() => b.a * dir > .5 && b.v * dir < 1); land(p, 'water', [x0, x1, y], gems); };
    const board = (k, n) => p[k](l => { const q = k === 'f' ? l.fire : l.water; return q.deck === l.bells[n].deck && q.onGround; }, 0, { to: [p.lv.bells[n].x / T, 12], limit: 1500 });
    board('w', 0); p.f(3.5, 16); ring(0, 1, 16, [16, 19, 14], [[11, 11]]); p.lever('water', 0);
    p.f(4.5, 16); p.f(10, 15); p.f(13, 14); p.gem('fire', 12, 13); p.f(18.5, 14); board('w', 1); ring(1, 1, 14, [27, 31, 9], []); p.gem('water', 25, 6);
    p.f(18.5, 14); p.f(l => l.bells[1].v > 1.5, 0, { to: [20.5, 13] }); board('f', 1); land(p, 'fire', [27, 31, 9], []); p.gem('fire', 28, 7);
    p.w(25, 8); p.w(21, 7); p.f(25, 8); p.gem('fire', 18, 5); p.w(16, 7); board('w', 2); p.f(18, 7); ring(2, -1, 7, [1, 6, 5], [[8, 3]]);
    p.f(18, 7); p.f(() => p.lv.bells[2].v < -1.5, 0, { to: [15.5, 6] }); board('f', 2); egg(p, 'fire', [1, 6, 5]); p.both([2, 5], [4, 5]);
  },
  24: p => {
    p.f(l => l.targets[0].on && l.fire.onGround, 0, { to: [10.8, 15.5] }); p.gem('fire', 9, 13); p.f(5.6, 16.3, { slack: 2 }); p.w(13.4, 14); p.w(14.5, 14); sail(p, 'water', -1, 13.6, () => true, [999], 10.9); p.until(l => l.goldenEggs[0].got, 90); p.w(13.4, 14); p.f(13.4, 14); p.f(13.5, 14); land(p, 'water', [20, 24, 16], [[22, 13]], { slack: 1.2 }); p.w(28.2, 16.6, { slack: 2 });
    p.f(18.4, 14); sail(p, 'fire', 1, 18.6, () => true, [999], 20.8); p.until(l => l.targets.every(q => q.on), 240); p.wait(120);
    p.gem('fire', 29, 10); p.gem('water', 25, 11); p.f(21.8, 12); p.f(23, 10); p.f(18.3, 8); p.w(21.8, 12); p.w(23, 10); p.w(18.3, 8); p.gem('water', 17, 4); p.gem('fire', 14, 4); p.both([14, 8], [18, 8]);
  },
  25: p => {
    p.both([2, 12], [3.4, 12]); p.both([2, 12], [3.5, 10]); p.w(2, 8); p.f(3.5, 10); p.f(3, 8); p.w(4, 8); p.f(broken(0), 0, { to: [7, 8] }); p.f(7.6, 8); p.w(7.5, 8); egg(p, 'water', [6, 8.9, 8]);
    p.until(l => l.gusts[0].blow); sail(p, 'fire', 1, 8.6, p.got(10, 5), [999, 14, 40]); sail(p, 'water', 1, 8.6, p.got(12, 4)); p.gem('fire', 17, 10); p.f(18.2, 13); p.w(18, 13); land(p, 'water', [19, 21.5, 9], [[18, 9]]); p.lever('water', 0);
    p.f(18, 11); p.f(20, 9); p.both([21, 9], [20.5, 9]); p.w(19.6, 9); sail(p, 'fire', 1, 21.6, p.got(24, 5)); sail(p, 'water', 1, 21.6, p.got(26, 5)); p.both([28, 10], [30, 10]);
  },
  26: p => {
    p.f(28.5, 11); blows(p, 0); land(p, 'water', [14, 18, 11], [[9, 8]]); p.w(17.5, 11); blows(p, 1); p.f(27.2, 11); land(p, 'fire', [14, 18, 11], [[22, 8]]); p.w(16.6, 11); egg(p, 'fire', [14, 18, 11]); p.w(17, 11); p.lever('fire', 0);
    p.until(l => l.gusts[3].blow); sail(p, 'water', 1, 17.5, l => p.got(21, 5)(l) && p.got(25, 3)(l) && feet(l.water) < 6); p.until(l => l.gusts[2].blow); land(p, 'fire', [1, 5, 11], [[11, 9], [7, 9]]); p.both([2, 11], [30, 5]);
  },
  27: p => {
    p.w(4, 14); p.w(6.7, 13); p.f(4, 14); p.f(6.3, 13); egg(p, 'water', [3, 7, 13], { slack: 2 }); p.f(9.5, 16); p.w(6.7, 13); p.w(l => l.boxes[0].y < 10 * T, 0, { to: [11.6, 15.5] }); p.wait(60); p.gem('water', 9, 10); p.gem('fire', 12, 12); p.f(19.2, 16.5, { slack: 2 }); p.gem('fire', 18, 12);  p.f(19.2, 16.5, { slack: 2 }); p.w(4, 14); p.w(6.7, 13);
    p.w(l => l.fire.y < 10 * T, 0, { to: [11.6, 15.5] }); p.wait(60); p.w(19, 16.5, { slack: 2 }); p.gem('water', 18, 14);  p.w(19, 16.5, { slack: 2 }); p.f(23, 10); p.until(l => feet(l.water) < 10.1 && l.water.onGround, 900, l => ({ fire: { dir: cx(l.boxes[0]) > 13.5 && l.boxes[0].y < 10 * T ? -1 : 0 } }));
    p.gem('fire', 23, 7); p.gem('water', 27, 7); p.both([26, 10], [30, 10]);
  },
  28: p => {
    p.gem('water', 21, 12); p.w(13.5, 14, { slack: 2 }); p.gem('fire', 10, 12); p.f(12.5, 14.2, { slack: 2 }); p.w(15.5, 8); land(p, 'water', [14, 17, 8], [[16, 5]]); p.w(17.4, 8); p.f(9, 11); p.f(12, 10); p.f(15, 8); p.gem('fire', 15, 5); p.f(17, 8); p.w(17, 8); blows(p, 0); egg(p, 'water', [26, 30.5, 8], {}, [[21, 5]]); p.w(27, 8); p.f(14.7, 8); p.f(13, 7); p.f(9, 5.5, { slack: 1.5 }); p.gem('fire', 7, 3); p.f(2, 5); p.w(29.9, 8);
  },
  29: p => {
    p.gem('fire', 1, 7); p.lever('water', 0); p.f(5.5, 13); p.gem('fire', 4, 11); p.f(1.5, 13); p.f(3, 17); p.f(broken(0), 0, { to: [8, 17] }); p.f(7.8, 17);
    p.until(l => l.gusts[2].blow); { // dip under the middle wind for the egg, let it lift her while she hovers, then sail on through the high crystals
      const W = p.lv.water, egg = p.lv.goldenEggs[0]; let n = 0, high = false;
      p.until(() => n > 60 && W.onGround, 1200, () => { if (n || (cx(W) >= 6.8 && W.onGround)) n++; high ||= egg.got && feet(W) < 3.9; return { water: { dir: n < 2 || !egg.got || high ? 1 : Math.abs(cx(W) - 15.4) < .2 ? 0 : Math.sign(15.4 - cx(W)), jump: n > 0 && n !== 50 } }; });
    }
    p.lever('water', 1); p.f(12, 16); p.f(17, 15); p.gem('fire', 16, 13); p.f(21, 14); p.both([26, 13], [30, 13]);
  },
  30: p => {
    const b = p.lv.barons[0], W = p.lv.water, F = p.lv.fire, near = x => 16 + b.side * (x - 16), toward = (q, x, tol = .12) => Math.abs(cx(q) - near(x)) < tol ? 0 : Math.sign(near(x) - cx(q));
    // Jac: down to the floor, his wind takes her to the far wall, glide up it, back under the ceiling, past him onto the ledge behind him.
    const fly = (high = 9) => {
      p.w(near(6), 18, { slack: 1 }); p.until(() => b.state === 'blow', 1500, () => ({ water: { dir: toward(W, 6) } }));
      let n = 0, off = false, over = 0; const cloud = () => p.lv.puffs.some(q => q.on && !q.high && Math.abs(q.x / T - cx(W)) < 2.2);
      p.until(() => b.state === 'spin', 1200, () => {
        if (!n && (over || (W.onGround && near(cx(W)) > 5.6 && cloud()))) { over = over ? over - 1 : 24; return { water: { dir: -b.side, jump: over > 2 } }; }
        const x = near(cx(W)), up = W.gliding || n ? ++n : x < 5.6 && W.onGround ? ++n : 0; // jump at the wall, press again in the air and hold
        if (W.onGround && n > 30) { n = 0; off = false; } off ||= n && feet(W) < high + .6;
        return { water: { dir: off ? b.side : toward(W, 4.6), jump: n > 0 && n !== 18 } };
      });
      p.until(() => W.onGround, 400);
    };
    // Jay: one dash into the bell as soon as he sways beside it.
    const ring = () => {
      const hits = b.hits; p.until(() => b.state === 'dizzy', 300);
      for (let k = 0; k < 3 && b.hits === hits; k++) { let n = 0; p.until(() => b.hits > hits || (n > 60 && F.onGround), 400, () => { if (!n && Math.abs(cx(F) - near(12.6)) > .15) return { fire: { dir: toward(F, 12.6) } }; n++; return { fire: { dir: n < 30 ? b.side : 0, jump: n !== 9 && n < 24 } }; }); }
      if (b.hits === hits) throw Error('the bell did not hit him');
    };
    p.gem('fire', 11, 11); p.f(12.6, 14); p.gem('water', 20, 11); p.w(11, 14); fly(); ring();
    p.f(19.4, 14); p.w(near(8), 18, { slack: 1 }); fly(5); ring();
    p.f(12.6, 14); p.w(near(8), 18, { slack: 1 }); fly(9); ring();
    p.gem('fire', 5, 16); p.gem('fire', 26, 16); p.gem('water', 27, 8); p.gem('water', 4, 8); p.both([30, 12], [2, 12]);
  }
};
