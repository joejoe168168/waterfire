// How each room of Realm IV (46 to 60) is cleared, step by step; see qa-season5-plans.cjs. f/w move one hero to a tile (x = centre, y = surface row).
'use strict';
// Wait until beat block n is solid for at least `left` more seconds, or comes back within `soon`: then set off.
const beat = (p, n, left = 1.2, soon = .25) => { const b = p.lv.beats[n]; p.until(l => { const k = Math.floor(l.time / b.span), into = l.time - k * b.span, mine = k % 2 === b.phase; return mine ? b.span - into >= left && b.on : b.span - into <= soon; }); };
const each = (p, go) => { for (const k of ['fire', 'water']) go(k, p[k[0]]); };
const cloudOn = (p, n) => p.until(l => l.pours[n].last?.life > 3, 900);          // a fresh cloud at spout n
const dry = (p, n) => p.until(l => !l.pours[n].going, 900);                      // the water has stopped
const wake = (p, n) => p.w(l => l.timers[n].on || l.timers[n].left > 0 || l.trigger(l.timers[n].id), 0, { to: [p.lv.timers[n].x / p.T + .5, p.lv.timers[n].y / p.T + 1] });
const slid = p => p.until(l => l.shifts.every(s => !s.rumble && s.slabs.every(q => Math.hypot(q.x - (s.side ? q.bx : q.ax), q.y - (s.side ? q.by : q.ay)) < 1)) , 900);
module.exports = {
  46: p => {
    each(p, (k, go) => { beat(p, 0); go(6.5, 14); beat(p, 1, 1.6); go(9, 12); go(12, 11); if (k === 'fire') { p.gem('fire', 6, 12, { air: true }); beat(p, 0); go(6.5, 14); beat(p, 1, 1.6); go(9, 12); go(12, 11); } });
    beat(p, 2); p.w(7.5, 9); p.gem('water', 9, 10, { air: true }); beat(p, 0); p.w(6.5, 14); beat(p, 1, 1.6); p.w(9, 12); beat(p, 2); p.w(7.5, 9); p.golden('water'); beat(p, 2); p.w(7.5, 9); p.w(12, 11, { limit: 1500 });
    each(p, (k, go) => { if (k === 'fire') p.gem(k, 15, 9); else p.gem(k, 18, 8); go(18, 11); beat(p, 3); go(21.5, 11); beat(p, 4); go(25.5, 9); if (k === 'water') p.gem(k, 23, 8, { air: true }); go(29.5, 9); });
    p.gem('fire', 29, 7); p.w(28.5, 9); p.f(25.5, 5, { limit: 2000 }); p.lever('fire', 0); p.w(28, 7); p.both([21.9, 5], [25.9, 5]);
  },
  47: p => {
    p.golden('fire', { limit: 2500 }); p.gem('fire', 12, 15, { limit: 2000 });
    p.f(8.5, 17, { limit: 2500 }); wake(p, 0); cloudOn(p, 0); dry(p, 0); p.f(15.5, 15.9, { tol: 1, limit: 900 }); p.f(18.5, 13); p.f(22.5, 13);
    p.w(6, 17); wake(p, 0); cloudOn(p, 0); dry(p, 0); p.gem('water', 13, 13, { air: true, limit: 900 }); p.w(18.5, 13, { limit: 1500 });
    wake(p, 1); cloudOn(p, 1); dry(p, 1); p.f(27.5, 11.9, { tol: 1, limit: 900 }); p.f(21.5, 9, { limit: 900 }); p.gem('fire', 20, 10); p.f(22.5, 13);
    p.w(21.5, 13); wake(p, 1); cloudOn(p, 1); dry(p, 1); p.f(27.5, 11.9, { tol: 1, limit: 900 }); p.f(18.5, 9, { limit: 900 });
    wake(p, 1); cloudOn(p, 1); dry(p, 1); p.w(27.5, 11.9, { tol: 1, limit: 900 }); p.gem('water', 28, 9, { air: true }); p.w(21, 9, { limit: 900 }); p.w(18, 9); p.w(l => p.got(15, 6)(l) && l.water.onGround && p.cx(l.water) < 13, 0, { to: [10, 7] });
    p.gem('fire', 10, 5); p.f(2.9, 7); p.w(6.9, 7);
  },
  48: p => {
    p.f(15, 13); p.w(3.5, 13); slid(p); p.f(18, 9); p.gem('fire', 18, 7); p.gem('fire', 26, 8, { limit: 1500 }); p.f(20, 11, { limit: 1500 }); p.gem('fire', 15, 11, { limit: 1500 });
    p.f(20, 11, { limit: 2500 }); p.f(18, 9); p.f(16, 7); p.f(14, 5); p.f(12, 4); p.f(8.5, 4); p.w(10, 13);
    p.golden('water', { limit: 1500 }); p.w(28, 17, { limit: 1500 }); p.w(30.5, 15); p.gem('water', 24, 12); p.w(20, 11); p.w(18, 9); p.gem('water', 27, 5, { limit: 2000 }); p.w(20, 11, { limit: 1500 }); p.w(18, 9); p.w(16, 7); p.w(14, 5); p.gem('water', 14, 3); p.w(12, 4); p.both([1.9, 4], [5.9, 4]);
  },
  49: p => {
    beat(p, 0); p.f(9.5, 14); beat(p, 1, 1.6); p.f(4.5, 12); p.gem('fire', 2, 10, { air: true }); p.f(9, 9); p.gem('fire', 9, 7); p.f(12.5, 9);
    beat(p, 3); p.w(22.5, 14); beat(p, 4, 1.6); p.w(27.5, 12); p.gem('water', 29, 14, { air: true }); beat(p, 3); p.w(22.5, 14); beat(p, 4, 1.6); p.w(27.5, 12); p.w(23, 9); p.gem('water', 22, 7); p.w(19.5, 9);
    p.f(9, 9); beat(p, 2, 1.6); p.f(4.5, 7); p.f(8.8, 5); p.gem('fire', 3, 2, { limit: 1500 }); p.f(10.5, 5, { limit: 2500 });
    p.w(23, 9); beat(p, 5, 1.6); p.w(27.5, 7); p.w(23.2, 5); p.golden('water', { limit: 2000 }); p.gem('water', 21, 3); p.w(18.9, 5); p.f(12.9, 5);
  },
  50: p => {
    const ride = (k, n, dir, x, to) => { cloudOn(p, n); const deck = p.lv.pours[n].last; p[k](l => l[k === 'f' ? 'fire' : 'water'].deck === deck.deck, 0, { to: [p.lv.pours[n].x / p.T, deck.deck.y / p.T], limit: 900 }); const h = k === 'f' ? p.lv.fire : p.lv.water; p.until(l => (p.cx(h) - x) * dir > 0 || !h.deck, 400); p[k](...to, { limit: 1200 }); };
    p.f(6.5, 14); ride('w', 0, 1, 12.6, [17, 14]); p.lever('water', 0); ride('w', 1, 1, 23.4, [27, 13]); p.gem('water', 24, 11);
    p.gem('fire', 10, 13, { air: true }); ride('f', 0, 1, 12.6, [17, 14]); ride('f', 1, 1, 23.4, [27, 13]); p.gem('fire', 22, 13, { air: true });
    p.w(30.5, 10); p.w(28.6, 8); p.golden('water', { limit: 1500 }); p.w(28.6, 8, { limit: 1500 }); p.w(26.5, 6); p.f(30.5, 10); p.f(28.6, 8); p.f(26.5, 6);
    for (const k of ['f', 'w']) { ride(k, 2, -1, k === 'f' ? 20.6 : 18.6, k === 'f' ? [l => p.got(20, 4)(l) && l.fire.onGround, 0] : [15, 6]); if (k === 'f') p.f(15, 6, { limit: 1500 }); ride(k, 3, -1, 8.6, k === 'f' ? [1.9, 7] : [4.9, 7]); }
  },
  51: p => {
    p.gem('fire', 11, 4, { air: true, limit: 1500 }); p.grab('fire', 0); p.fling('fire', 1, [14, 9], { tol: 2 }); p.gem('fire', 24, 5, { limit: 1500 }); p.grab('water', 0); p.fling('water', 1, [14, 9], { tol: 2 }); p.gem('water', 14, 6); p.gem('water', 19, 5, { limit: 1500 });
    p.w(12.5, 9); p.gem('water', 4, 9, { limit: 2500 }); p.lever('water', 0); p.golden('fire', { limit: 2500 }); p.f(25.5, 9);
    p.gem('fire', 29, 8, { limit: 3000, air: true }); p.f(l => l.cracks[0].on, 0, { to: [10, 18], limit: 3000 }); p.f(2.9, 18); p.w(6.9, 18, { limit: 3000 });
  },
  52: p => {
    beat(p, 0); p.f(6, 14); beat(p, 1, 1.6); p.f(9.5, 13); p.gem('fire', 7, 12, { air: true }); beat(p, 1, 1.4); p.f(9.5, 13, { limit: 1500 }); p.f(13, 11);
    p.w(l => p.got(8, 5)(l) && l.swings[0].hero === l.water, 0, { to: [10.5, 7], limit: 2500 }); p.fling('water', 1, Object.assign(l => l.goldenEggs[0].got && l.water.onGround && p.feet(l.water) < 12 && p.cx(l.water) > 11, {}));
    p.w(13.6, 11); p.f(13.8, 11); p.f(l => l.trigger('A') && l.fire.onGround, 0, { to: [17.5, 7], limit: 2000 }); p.gem('fire', 16, 5); p.f(17.5, 7);
    p.w(18.5, 11); beat(p, 2, 1.5); p.w(21.5, 14); p.gem('water', 21, 12); beat(p, 3, 1.5); p.w(25, 14); p.w(28.9, 12);
    p.grab('fire', 1); p.fling('fire', 1, l => p.got(24, 4)(l) && l.fire.onGround && p.cx(l.fire) > 26, {}); p.f(28.9, 7);
  },
  53: p => {
    p.f(5.5, 14); p.f(8, 12); p.golden('fire'); p.f(8, 12, { limit: 1500 }); p.gem('fire', 9, 9); p.f(8, 12); p.f(14.5, 9); p.w(26.5, 17); slid(p); p.gem('fire', 8, 4, { air: true }); p.f(2.5, 5); p.gem('fire', 2, 3); p.f(2.5, 5);
    p.w(26.5, 14); p.gem('water', 28, 12); p.w(26.5, 14); p.w(24, 12); p.gem('water', 22, 9); p.w(24, 12); p.f(1.2, 5); slid(p); p.w(17.5, 9); p.f(2.5, 5); slid(p); p.gem('water', 23, 4, { air: true }); p.w(28.9, 5); p.f(15.9, 15, { limit: 2000 });
  },
  54: p => {
    const c = p.lv.beats[0].span * 2, past = (k, x) => p.until(l => l.echoes[0].live && Math.abs(l.echoes[0].x - x * p.T) < 40 && l.echoes[0].onGround, 900);
    const dance = k => { const go = p[k[0]]; go(5.9, 17); p.until(l => l.time % c > .8 && l.time % c < .95); go(l => l.echoes[0].state === 'rec' && l.echoes[0].t < .1, 0, { to: [4.5, 17] }); go(8.5, 15); beat(p, 1, 1.4); go(12, 13); if (k === 'fire') go(18, 11); else p.until(l => l[k].onGround && p.cx(l[k]) > 16, 200, () => ({ [k]: { dir: 1, jump: true } })); go(17, 11); past(k, 17.6); go(23.5, 7, { limit: 2500 }); };
    beat(p, 0); p.w(8.5, 15); p.gem('water', 11, 10, { limit: 1500, air: true }); p.w(3.6, 17, { limit: 1500 }); p.golden('fire', { limit: 2500 }); p.gem('fire', 8, 12, { limit: 2000, air: true }); p.w(2.5, 17, { limit: 1500 }); dance('fire');
    p.w(16, 17); p.w(20.5, 17); p.w(23.5, 14); p.w(20, 11); p.gem('water', 20, 7); p.w(23.5, 14, { limit: 1500 }); p.gem('water', 29, 13); p.gem('fire', 27, 16, { limit: 1500 }); p.w(23.5, 14); p.w(20, 11); p.f(23.5, 14); p.f(18.6, 11); p.f(23.5, 7, { limit: 2500 });
    p.w(5.9, 17, { limit: 2500 }); dance('water'); p.w(28.9, 7); p.f(25.9, 7);
  },
  55: p => {
    p.w(5, 14); p.gem('fire', 6, 11); p.f(12.5, 14, { limit: 1500 }); p.gem('water', 12, 11, { limit: 1500 }); p.w(12.3, 14); p.gem('fire', 17, 15, { limit: 1500, air: true }); p.f(l => l.timers[0].left > 0, 0, { to: [23.5, 15], limit: 1500 }); p.f(23, 15); p.gem('water', 17, 12, { air: true }); p.w(22.2, 15); p.w(26.5, 10, { limit: 1500 }); p.f(23, 12); p.golden('fire', { limit: 1500 }); p.f(23, 12, { limit: 1500 }); p.f(26.8, 10); p.w(28, 10); p.until(l => l.done, 900);
  },
  56: p => {
    p.w(8.7, 17); p.f(8.6, 17); p.f(9.6, 11, { limit: 2000 }); p.gem('fire', 9, 10); p.w(3.5, 16.9, { tol: .5 }); p.f(l => l.water.vy < -700, 0, { to: [7.5, 16], limit: 1500 }); p.lever('water', 0, { limit: 2000 }); p.gem('water', 4, 12);
    p.f(22.5, 17, { limit: 1500 }); p.w(12.4, 17); p.w(18.8, 17); p.w(25, 17); p.w(29.5, 12, { limit: 2500 }); p.lever('water', 1); p.gem('water', 27, 9, { limit: 1500 }); p.golden('water', { limit: 2500 });
    p.w(25, 17, { limit: 2500 }); p.f(18, 17); p.f(13.6, 17.9, { tol: .6 }); p.gem('water', 18, 14); wake(p, 0); cloudOn(p, 0); dry(p, 0); p.f(l => l.fire.deck?.cloud, 0, { to: [15.5, 16], limit: 900 }); p.f(14.5, 13); p.f(18, 10); p.lever('fire', 1 + 1); p.gem('fire', 16, 11, { limit: 1500 });
    p.f(18.5, 17, { limit: 1500 }); p.f(22, 14); p.f(22, 11); p.gem('fire', 22, 12); p.f(22, 9, { limit: 1500 }); p.f(20, 7); p.f(12.9, 7); p.w(22, 14); p.w(22, 11); p.w(22, 9); p.w(18.9, 7);
  },
  57: p => {
    p.gem('fire', 2, 4); p.gem('water', 6, 4); p.f(l => l.fire.ride, 0, { to: [12.5, 13], limit: 1500 }); p.until(l => l.fire.x > 24 * p.T || !l.fire.ride, 400, () => ({ fire: { dir: 1 } })); p.f(24, 9, { limit: 1500 }); p.until(l => l.braziers[0].on, 300);
    p.w(11.5, 6); p.gem('water', 15, 4, { air: true, limit: 1500 }); p.w(18.5, 6, { limit: 1500 }); p.gem('water', 22, 7, { air: true, limit: 1500 }); p.w(25.5, 9, { limit: 1500 }); p.gem('fire', 26, 7); p.f(24.5, 9);
    p.w(25.5, 5, { limit: 2500 }); p.golden('water', { limit: 2500 }); p.w(25.5, 5, { limit: 2500 }); p.f(30.5, 9); p.both([29.9, 9], [28.9, 5]);
  },
  58: p => {
    p.w(8, 14); p.gem('water', 1, 12); p.gem('fire', 12, 13); p.w(5.5, 13); p.w(4, 10); p.w(8.5, 8); p.gem('water', 12, 10); p.w(8, 14); p.w(5.5, 13); p.w(4, 10); p.w(8.5, 8); p.f(8, 14); p.f(5.5, 13); p.f(4, 10); p.f(8.5, 8); p.golden('water', { limit: 2000 }); p.w(8.5, 8); p.f(19.5, 16.5, { limit: 2500 }); p.w(12.5, 8); p.until(l => p.feet(l.fire) < 8.1, 900); p.f(23, 8); p.gem('fire', 28, 6); p.lever('fire', 0); p.gem('fire', 19, 11, { air: true });
    p.w(17, 17); p.until(l => l.pulleys[0].a.y < 8.1 * p.T, 900); p.gem('water', 19, 14); p.w(19.5, 16.5); p.f(8, 14, { limit: 1500 }); p.f(5.5, 13); p.f(4, 10); p.f(8.5, 8); p.f(12.5, 8); p.until(l => p.feet(l.water) < 8.1, 900); p.w(26.9, 8); p.f(1.9, 17, { limit: 1500 });
  },
  59: p => {
    p.gem('water', 2, 11, { limit: 1500 }); p.bounce('fire', 0, 1); p.gem('fire', 9, 10); p.f(7.5, 13); p.until(l => l.mills[0].spin >= 1); p.bounce('water', 0, 1); p.w(9.5, 13);
    const over = k => { const h = p.lv[k], go = p[k[0]]; p.until(l => l.mills[0].arms.some(d => d.x / p.T < 12.5 && d.y / p.T > 11.6 && d.y / p.T < 12.6), 900); go(l => h.deck && p.feet(h) < 12, 0, { to: [13, 11], limit: 2000 }); p.until(l => p.cx(h) > 19, 900); if (k === 'fire') p.gem(k, 22, 7, { air: true, limit: 2000 }); go(26.5, 7, { tol: 1, limit: 3000 }); };
    over('water'); p.w(29.5, 7); p.f(9.5, 13); over('fire'); p.gem('fire', 28, 4); p.f(25.5, 7);
    const home = (k, x) => { const h = p.lv[k], go = p[k[0]]; go(25.5, 7); p.grab(k, 0); p.fling(k, -1, l => h.onGround && p.feet(h) < 5.2 && p.cx(h) > 13); if (k === 'water') { p.gem(k, 16, 3); p.golden(k); } go(10, 5, { tol: 1 }); go(x, 5); };
    home('fire', 1.9); home('water', 4.9);
  },
  60: p => {
    const lift = (y, n = 900) => p.until(l => Math.abs(l.shifts[1].slabs[0].y / p.T - y) < .05, n);
    p.w(6, 17); p.f(5.9, 17); p.f(4.5, 12, { limit: 2000 }); p.lever('fire', 0); p.gem('water', 7, 14); p.w(11, 14); p.w(7.5, 12); p.w(1.9, 12); p.f(1.4, 12); p.until(l => l.hearts[0].on, 60);
    p.gem('fire', 3, 9); p.gem('water', 9, 9, { limit: 1500, air: true }); p.w(7.5, 12, { limit: 2500 }); p.f(4.5, 12); lift(7); p.w(4.2, 7); p.f(3.1, 12); lift(12); p.f(7.5, 12); p.w(2.5, 7); lift(7); p.f(1.9, 7); p.w(1.4, 7); p.until(l => l.hearts[2].on, 60);
    p.f(19.5, 17, { limit: 2500 }); p.gem('fire', 21, 14); p.f(22.5, 17); p.w(20, 17, { limit: 2500 }); wake(p, 0); cloudOn(p, 0); dry(p, 0); p.f(l => l.fire.deck?.cloud, 0, { to: [24.5, 16], limit: 900 }); p.f(28, 13); wake(p, 0); cloudOn(p, 0); dry(p, 0); p.w(l => l.water.deck?.cloud, 0, { to: [24.5, 16], limit: 900 }); p.w(28, 13); p.f(30.4, 13); p.w(29.8, 13); p.until(l => l.hearts[1].on, 60);
    p.gem('water', 29, 10); each(p, (k, go) => { beat(p, 0); go(27.3, 10); beat(p, 1, 1.5); go(29.5, 8); if (k === 'fire') p.gem('fire', 29, 7); go(27, 5, { limit: 1500 }); go(k === 'fire' ? 25 : 25.9, 5); }); p.until(l => l.hearts[3].on, 60);
    p.w(20, 17, { limit: 2500 }); p.f(19, 17, { limit: 2500 }); p.until(l => l.mothers[0].state >= 2, 400); p.w(18, 17); p.until(l => l.shifts[0].slabs[0].y < 5.05 * p.T, 900); p.golden('fire', { limit: 1500 }); p.f(9.9, 5); p.w(21.9, 5);
  }
};
