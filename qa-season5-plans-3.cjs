// How each room of Realm III (31 to 45) is cleared, step by step; see qa-season5-plans.cjs. f/w move one hero to a tile (x = centre, y = surface row).
'use strict';
const name = k => k === 'f' ? 'fire' : 'water';
// Step on clock plate n, which starts the recording.
const clock = (p, k, n, o) => { const e = p.lv.echoes[n]; p[k](l => l.echoes[n].state === 'rec' && l.echoes[n].t < .2 && l[name(k)].onGround, 0, { to: [e.px / p.T, e.py / p.T], limit: 1500, ...o }); };
// Wait until the echo of plate n stands still around x, on row y.
const stands = (p, n, x, y) => p.until(l => { const e = l.echoes[n]; return e.live && e.onGround && Math.abs(e.vx) < 5 && Math.abs(p.cx(e) - x) < .5 && Math.abs(p.feet(e) - y) < .3; }, 900);
const done = (p, n) => p.until(l => l.echoes[n].state !== 'rec', 900);
// Into cart n, and along with it until test(cart, x in tiles); `dir` leans against one side, `lean` brakes.
const board = (p, k, n = 0, o) => { const c = p.lv.carts[n]; p[k](l => l[name(k)].deck === l.carts[n].deck, 0, { to: [c.x / p.T, c.deck.y / p.T], limit: 900, ...o }); };
const ride = (p, test, n = 0) => p.until(l => test(l.carts[n], l.carts[n].x / p.T), 1800);
// A crystal above the rail: hop for it and land in the cart again. `at`: set off once the cart is there.
const snatch = (p, k, x, y, at, n = 0) => { if (at) ride(p, at, n); const got = p.got(x, y); p[k](l => got(l) && l[name(k)].deck === l.carts[n].deck, 0, { to: [x + .5, y + 1], limit: 2500 }); };
// Call cart n from its end near x and be taken aboard when it comes.
const call = (p, k, x, y, n = 0) => { const c = p.lv.carts[n]; p[k](x, y); if (Math.abs(c.x / p.T - x) > 1.5) { p.until(l => Math.abs(c.x / p.T - x) < 1 && c.mode !== 'run', 1800); } if (p.lv[name(k)].deck !== c.deck) board(p, k, n); };
const brake = (p, test, dir, n = 0) => { p.until(l => test(l.carts[n], l.carts[n].x / p.T), 1800); p.until(l => l.carts[n].mode === 'halt', 200, () => ({ water: { dir } })); };
module.exports = {
  31: p => {
    p.gem('water', 12, 14); p.w(13.2, 17); p.gem('fire', 3, 13); clock(p, 'f', 0); p.f(9.5, 17); p.w(17, 17); p.f(13.2, 17); p.until(l => !l.barriers[0].active, 900); p.f(16.6, 17);
    p.gem('fire', 20, 14); p.w(29.5, 16); p.f(23.5, 17); p.until(l => l.plats[0].y < 8.1 * p.T); p.gem('water', 29, 11, { air: true }); p.w(26, 8);
    clock(p, 'f', 1); p.f(23.5, 17); p.wait(150); p.f(29.5, 16); p.until(l => l.plats[0].y < 8.1 * p.T); p.f(26, 8); p.lever('fire', 0);
    p.golden('fire', { limit: 2000 }); p.f(18, 8, { limit: 2500 }); p.gem('fire', 12, 5); p.w(l => p.got(14, 5)(l) && l.water.onGround && p.cx(l.water) < 11 && p.feet(l.water) < 8.2, 0, { to: [10, 8], limit: 2000 }); p.lever('water', 1); p.f(3.9, 8); p.w(7.9, 8);
  },
  32: p => {
    p.f(l => l.timers[0].left > 5.8, 0, { to: [3.5, 10] }); board(p, 'f'); ride(p, c => c.mode === 'wait' && c.s > 0); p.f(25.8, 10); p.lever('fire', 0);
    call(p, 'w', 6, 10); brake(p, (c, x) => x > 13.6, -1); p.gem('water', 16, 8, { limit: 1500 }); p.lever('water', 1); p.golden('water', { limit: 1500 });
    p.gem('water', 14, 14, { limit: 1500 }); p.w(6, 10, { limit: 2500 }); call(p, 'w', 6, 10); ride(p, (c, x) => x > 20.5); p.gem('water', 22, 6, { air: true }); p.w(23.5, 10);
    p.gem('fire', 19, 14, { limit: 2500 }); p.gem('fire', 8, 6, { limit: 2500 }); call(p, 'f', 6, 10); ride(p, c => c.mode === 'wait'); p.gem('fire', 29, 6); p.f(29.9, 10); p.w(26.9, 10);
  },
  33: p => {
    p.both([l => p.got(24, 15)(l) && l.fire.onGround, 0, { to: [24, 17] }], [l => p.got(5, 15)(l) && l.water.onGround, 0, { to: [6, 17] }]); p.both([15, 16], [18, 16]);
    p.w(10, 14); p.w(6, 13); p.w(2.5, 10); p.w(6, 8); p.golden('water', { limit: 1500 }); p.w(18, 16, { limit: 1500 }); p.both([10, 14], [22, 14]); p.both([6, 13], [26, 13]); p.gem('fire', 7, 11, { air: true }); p.gem('water', 26, 12, { air: true }); p.both([2.5, 10], [29.5, 10]); p.lever('fire', 0); p.lever('water', 1);
    p.both([6, 8], [26, 8]); p.both([9, 6], [23, 6]); p.gem('fire', 11, 3); p.gem('water', 20, 3); p.both([14.9, 5], [16.9, 5]);
  },
  34: p => {
    const head = (k, n) => l => l[k].deck === l.echoes[n].head;
    clock(p, 'w', 0); p.w(9.5, 8); stands(p, 0, 9.5, 8); p.f(head('fire', 0), 0, { to: [9.5, 6.7] }); p.f(14.5, 7); p.gem('fire', 6, 4, { limit: 2500, air: true }); p.f(14.5, 7, { limit: 2500 }); p.lever('fire', 0); p.gem('water', 9, 4); p.w(15.2, 7); p.golden('fire', { limit: 2500 });
    clock(p, 'f', 1); p.f(23.5, 13); p.gem('fire', 23, 9); p.f(23.5, 13); p.w(18, 12); stands(p, 1, 23.5, 13); p.w(head('water', 1), 0, { to: [23.5, 11.7] }); p.w(27.5, 11);
    p.gem('water', 30, 9); p.f(27.5, 11); p.both([25, 17], [27, 17]); p.gem('water', 11, 12); p.gem('fire', 8, 14); p.f(10.5, 17); p.w(10.4, 17); p.w(5.5, 13, { limit: 2500 });
    clock(p, 'f', 2); p.f(7.5, 17); done(p, 2); p.f(9, 17); stands(p, 2, 7.5, 17); p.f(2.9, 13, { limit: 2500 }); p.w(5.9, 13);
  },
  35: p => {
    // Hop straight up in the moving cart when it has come to x, and land in it again.
    const hop = (k, x, n = 30) => { ride(p, (c, at) => at > x); const h = p.lv[name(k)]; p.hold({ [name(k)]: { jump: true } }, n); p.until(l => h.onGround, 200); };
    for (const k of ['f', 'w']) {
      if (k === 'f') p.f(l => l.fire.deck === l.carts[0].deck && l.trigger('S'), 0, { to: [12.5, 7] }); else call(p, 'w', 12, 7);
      snatch(p, k, k === 'f' ? 14 : 18, 3, (c, x) => x > (k === 'f' ? 12.8 : 16)); hop(k, k === 'f' ? 18.3 : 20); p.until(l => l.carts[0].mode === 'wait', 900); p.gem(name(k), k === 'f' ? 15 : 16, 9, { limit: 1500 });
      if (k === 'f') { p.golden('fire', { limit: 1500 }); p.gem('fire', 26, 15, { limit: 2500 }); p.f(7.5, 17, { limit: 2500 }); }
    }
    p.gem('water', 12, 12, { limit: 1500 }); p.w(7.4, 17, { limit: 2500 }); p.f(4.5, 11, { limit: 2500 }); p.lever('fire', 1); p.w(7, 14); p.w(3.9, 11); p.f(1.9, 11);
  },
  36: p => {
    p.gem('fire', 13, 13); p.w(9, 14); p.gem('water', 9, 11); p.w(11, 11); p.w(15.5, 8); p.f(9, 14); p.f(11, 11); p.f(14.6, 8); p.golden('fire'); p.f(13, 17, { limit: 1500 }); p.w(l => p.got(22, 8)(l) && l.water.onGround && p.feet(l.water) < 12.2, 0, { to: [27.5, 12], limit: 2000 }); p.gem('water', 27, 9); p.w(27.5, 12);
    clock(p, 'f', 0); p.f(16.5, 17); done(p, 0); p.f(9, 14); p.f(11, 11); p.f(14.6, 8); p.f(2.5, 10, { limit: 1500 }); p.until(l => l.trigger('D'), 900);
    p.gem('fire', 3, 7); p.gem('fire', 10, 6, { limit: 1500 }); p.both([1.9, 17, { limit: 1500 }], [4.9, 17, { limit: 1500 }]);
  },
  37: p => {
    const lit = id => p.until(l => l.trigger(id), 600);
    p.both([12, 9, { limit: 1500 }], [11.6, 9, { limit: 1500 }]); p.wait(60); p.f(16.5, 6, { limit: 1500 }); p.w(8, 9); p.gem('water', 3, 7); p.w(3.6, 9); lit('M');
    p.w(13.5, 6, { limit: 1500 }); p.f(20, 9); p.wait(60); p.f(30.3, 12, { limit: 1500 }); p.gem('fire', 29, 9); p.f(30.3, 12); p.until(l => l.pips[0].flame > 0, 900); p.f(27.6, 12); lit('N');
    p.gem('water', 21, 6, { limit: 1500 }); p.gem('water', 25, 15, { limit: 2500 }); p.golden('fire', { limit: 2500 });
    p.gem('fire', 7, 6, { limit: 6000 }); p.gem('fire', 3, 14, { limit: 3000 }); p.both([12.9, 17, { limit: 1500 }], [16.9, 17, { limit: 1500 }]);
  },
  38: p => {
    call(p, 'w', 7.5, 17); ride(p, c => c.mode === 'wait' && c.s > 0); p.lever('water', 0, { limit: 1500 }); call(p, 'w', 23.5, 17); ride(p, c => c.mode === 'wait' && c.s === 0); p.w(6.5, 17);
    call(p, 'f', 7.5, 17); ride(p, (c, x) => x > 11.5); p.gem('fire', 13, 13, { air: true }); p.f(l => l.fire.onGround, 0); ride(p, c => c.mode === 'wait' && c.s > 0); p.gem('fire', 28, 14); call(p, 'f', 23.5, 17); ride(p, c => c.mode === 'wait' && c.s === 0);
    p.f(6.5, 17); p.w(6.6, 17); p.w(3.5, 11, { limit: 1500 }); p.gem('water', 1, 8); p.w(2.5, 11);
    call(p, 'f', 7.5, 17); ride(p, c => c.mode === 'wait' && c.s > 0); p.gem('fire', 23, 5); p.f(25.5, 9); call(p, 'w', 7.5, 17); ride(p, (c, x) => x > 18); p.gem('water', 19, 6, { limit: 3000 }); p.w(23.5, 9, { limit: 1500 }); p.golden('fire', { limit: 2000 });
    p.gem('water', 29, 6, { limit: 1500 }); p.both([27.9, 9, { limit: 1500 }], [29.9, 9]);
  },
  39: p => {
    p.gem('water', 19, 3); p.w(15.6, 7); p.golden('fire', { limit: 1500 }); p.gem('fire', 11, 4, { limit: 1500 }); p.f(9.6, 13, { limit: 1500 });
    clock(p, 'w', 0); p.wait(150); p.w(22.5, 4); done(p, 0); p.f(8.5, 13); p.w(23.5, 13, { limit: 1500 }); p.until(l => l.songs[0].k === 3, 900); p.w(25.5, 13); p.f(6.5, 13);
    p.gem('fire', 5, 10); p.gem('water', 26, 10); p.gem('fire', 2, 16, { limit: 3000 }); p.gem('water', 29, 16, { limit: 3000 }); p.f(1.9, 13, { limit: 6000 }); p.w(29.9, 13, { limit: 6000 });
  },
  40: p => {
    const c = p.lv.carts[0], top = x => (q, at) => q.y < 7 * p.T && at < x;
    board(p, 'w'); board(p, 'f'); snatch(p, 'f', 27, 3, top(28.9)); snatch(p, 'f', 25, 1, top(27)); ride(p, top(19.5)); p.f(l => l.cracks[0].on && l.fire.deck === l.carts[0].deck, 0, { to: [16, 4.5], limit: 2500 });
    snatch(p, 'w', 6, 1, top(8.5)); snatch(p, 'w', 4, 3, top(6)); p.w(l => l.water.onGround && !l.water.deck && p.feet(l.water) < 12.1 && p.cx(l.water) > 8, 0, { to: [10, 12], limit: 2500 }); p.gem('water', 9, 9); p.lever('water', 1);
    if (p.lv.fire.deck) { ride(p, (q, at) => at < 5 && q.y > 7 * p.T); } p.golden('fire', { limit: 2500 }); p.w(8, 17, { limit: 1500 }); p.f(11.5, 17, { limit: 2500 }); p.until(l => c.mode === 'bell' || l.fire.deck === c.deck, 1500); if (p.lv.fire.deck !== c.deck) board(p, 'f');
    const island = k => l => l[k].onGround && !l[k].deck && p.feet(l[k]) < 12.1 && p.cx(l[k]) > 20; ride(p, top(28)); p.f(island('fire'), 0, { to: [22, 12], limit: 2500 }); p.gem('fire', 22, 9); p.lever('fire', 0);
    p.w(11.5, 17); p.until(l => l.water.deck === c.deck || (c.mode !== 'run' && Math.abs(c.x / p.T - 11.5) < 1), 1500); if (p.lv.water.deck !== c.deck) board(p, 'w'); ride(p, top(28)); p.w(island('water'), 0, { to: [22, 12], limit: 2500 }); p.w(17.9, 12);
    p.f(12, 17, { limit: 2500 }); p.until(l => l.fire.deck === c.deck || (c.mode !== 'run' && Math.abs(c.x / p.T - 11.5) < 1), 1500); if (p.lv.fire.deck !== c.deck) board(p, 'f'); ride(p, top(14)); p.f(l => l.fire.onGround && !l.fire.deck && p.feet(l.fire) < 12.1 && p.cx(l.fire) < 12, 0, { to: [10, 12], limit: 2500 }); p.f(13.9, 12);
  },
  41: p => {
    const toss = (k, n, x, y, to, o) => { clock(p, k, n); p[k](x, y); done(p, n); stands(p, n, x, y); p[k](...to); }, up = (k, at, x, y) => [l => at(l) && l[k].onGround && p.feet(l[k]) < y + .2, 0, { to: [x, y], limit: 2500 }];
    p.gem('fire', 2, 15); toss('f', 0, 8.5, 17, up('fire', p.got(8, 9), 11.5, 11)); p.f(...up('fire', p.got(11, 7), 12.5, 11)); p.lever('fire', 0);
    toss('w', 1, 26.5, 17, up('water', p.got(26, 9), 28.5, 11)); p.gem('water', 29, 8); p.w(20.5, 11, { limit: 2500 }); p.gem('water', 19, 7);
    p.w(11.4, 11); p.golden('fire', { limit: 2500 }); toss('f', 0, 8.5, 17, [11.5, 11, { limit: 2500 }]);
    clock(p, 'w', 2); p.w(18.5, 11); p.f(13.9, 5, { limit: 2500 }); done(p, 2); p.w(18, 11); stands(p, 2, 18.5, 11); p.w(16.9, 5, { limit: 2500 });
  },
  42: p => {
    board(p, 'w'); snatch(p, 'w', 7, 14, (c, x) => x > 5); ride(p, (c, x) => x > 14.6); brake(p, () => true, -1); p.gem('fire', 7, 9); p.f(9.3, 11); board(p, 'f'); p.gem('fire', 15, 9); p.f(25.5, 11, { limit: 2000 }); p.gem('fire', 25, 9); p.f(25.5, 11);
    ride(p, () => true); p.hold({ water: { dir: 1 } }, 30); snatch(p, 'w', 28, 12); brake(p, (c, x) => c.y < 10 * p.T && x < 27.6, 1); p.f(l => l.fire.deck === l.carts[0].deck, 0, { to: [26, 9], limit: 2500 }); p.hold({ water: { dir: -1 } }, 30); brake(p, (c, x) => x < 20.5, 1); p.golden('fire', { limit: 2500 }); if (p.lv.fire.deck !== p.lv.carts[0].deck) board(p, 'f');
    p.hold({ water: { dir: -1 } }, 30); ride(p, (c, x) => x < 15); p.f(l => l.fire.onGround && !l.fire.deck && p.feet(l.fire) < 8.1 && p.cx(l.fire) < 11, 0, { to: [9, 8], limit: 2500 }); p.lever('fire', 0); p.w(l => p.got(7, 3)(l) && l.water.onGround, 0, { to: [6, 5], limit: 2500 }); p.w(1.9, 5); p.f(2.9, 8);
  },
  43: p => {
    p.gem('fire', 6, 13); p.f(2.5, 17); p.w(10, 15); p.w(16.5, 16); p.w(l => l.goldenEggs[0].got && l.water.onGround && p.cx(l.water) > 15, 0, { to: [13, 13], limit: 3000 }); p.w(16.5, 16); p.f(10, 15); p.f(16.3, 16);
    p.f(23, 14); p.gem('fire', 25, 12); p.f(29.5, 13); p.gem('water', 20, 12, { air: true }); p.w(23, 14, { limit: 2500 }); p.w(28.5, 13); p.w(24, 11, { limit: 1500 }); p.w(28, 9); p.w(l => p.got(29, 6)(l) && l.water.onGround && p.feet(l.water) < 9.3, 0, { to: [29, 8], limit: 2000 }); p.w(22.5, 7, { limit: 2500 });
    p.f(24, 11); p.f(28, 9); p.f(22.4, 7, { limit: 2500 }); p.f(15, 7); p.gem('fire', 17, 4, { air: true, limit: 2000 }); p.f(9, 6, { limit: 2000 }); p.f(4.2, 5); p.w(15, 7); p.w(l => p.got(11, 3)(l) && l.water.onGround && p.cx(l.water) < 10.5, 0, { to: [9, 6], limit: 2500 }); p.w(3.9, 5); p.f(1.9, 5);
  },
  44: p => {
    p.gem('fire', 7, 11, { limit: 1500 }); p.gem('fire', 2, 10, { limit: 1500 }); p.gem('water', 24, 10, { limit: 1500 }); p.gem('water', 29, 10, { limit: 1500 }); p.f(14.5, 17, { limit: 1500 }); p.w(18.5, 17, { limit: 1500 });
    clock(p, 'f', 0); p.f(7.5, 14); clock(p, 'w', 1); p.w(28.5, 13); done(p, 0); p.f(13.5, 17, { limit: 1500 }); done(p, 1); p.w(18.4, 17, { limit: 1500 }); p.until(l => l.plats[0].y > 14.9 * p.T, 900); p.f(15.6, 15); p.w(16.4, 15);
    p.until(l => l.plats[0].y < 5.05 * p.T, 900); p.golden('fire'); p.gem('fire', 11, 3, { limit: 1500 }); p.gem('water', 20, 3, { limit: 1500 }); p.both([7.9, 5], [25.9, 5]);
  },
  45: p => {
    const mood = (m, hits) => p.until(l => l.copycats[0].state === m && l.copycats[0].hits === hits, 1500);
    mood('copy', 0); p.f(8.9, 14); p.f(3.5, 11); p.f(8.9, 14); p.f(9.5, 17); mood('nap', 1);
    p.gem('fire', 1, 15); p.f(5.5, 11, { limit: 2000 }); mood('copy', 1); p.w(23, 14); p.w(28.5, 11); p.w(23, 14); p.w(22.5, 17); mood('nap', 2);
    p.gem('water', 30, 15); p.f(3.5, 11); p.w(28.5, 11, { limit: 2000 }); mood('copy', 2); p.wait(40); p.f(9.5, 17); p.w(22.5, 17); mood('friend', 3);
    p.gem('fire', 9, 9); p.gem('water', 22, 9); p.f(13, 11, { limit: 2000 }); p.w(18.5, 11, { limit: 2000 }); p.golden('fire', { limit: 2000 }); p.gem('fire', 15, 7); p.gem('water', 17, 7); p.f(13.9, 17, { limit: 2500 }); p.w(17.9, 17, { limit: 2500 });
  }
};
