// How each Season 5 room is cleared, step by step. f/w move one hero to a tile (x = centre, y = surface row) with the planner.
'use strict';
module.exports = {
  1: p => {
    p.both([16.5, 17], [15.6, 17]); p.gem('fire', 12, 13); p.f(16.5, 17); p.gem('water', 11, 16); p.gem('water', 20, 13);
    p.lever('fire', 0); p.both([29.5, 15], [27, 17]); p.both([30.8, 13], [29.3, 15]); p.gem('fire', 30, 11); p.both([27.8, 11], [30.8, 13]); p.both([25.5, 9], [27.8, 11]);
    p.f(23.5, 9); p.w(23.5, 9); p.golden('water', { limit: 1500 }); p.w(24.5, 9);
    p.f(14, 9); p.gem('fire', 18, 8); p.both([15, 9], [22.6, 9]); p.gem('water', 19, 6); p.lever('water', 1);
    p.both([10.8, 7], [13, 9]); p.both([4, 5], [10.8, 7]); p.w(7, 5);
  },
  2: p => {
    p.both([8, 17], [8, 17]); p.f(6, 11); p.f(2, 11); p.lever('fire', 0);
    p.w(12, 17); p.gem('fire', 15, 12); p.f(21.5, 17); p.w(21.5, 17); p.gem('water', 21, 12); p.gem('fire', 29, 15);
    p.both([10.6, 15], [12, 17]); p.both([7.5, 13], [10.6, 15]); p.both([6, 11], [7.5, 13]); p.w(6, 11); p.gem('water', 3, 8);
    p.both([6, 11], [6, 11]); p.w(10, 5); p.lever('water', 1); p.f(7.6, 9); p.f(5, 7); p.golden('fire'); p.f(5, 7); p.f(10, 5); p.gem('fire', 13, 2);
    p.f(23, 5); p.gem('water', 20, 3); p.both([25, 5], [28.9, 5]);
  },
  3: p => {
    p.w(14.5, 17); p.gem('fire', 12, 14); p.gem('water', 15, 13); p.w(22, 17);
    p.gem('fire', 7, 11); p.gem('water', 24, 11); p.both([1.5, 12], [30.5, 12]); p.lever('fire', 0); p.lever('water', 1);
    p.both([9, 10], [23, 10]); p.both([13.5, 8], [18, 8]); p.gem('fire', 11, 4); p.golden('fire', { limit: 1500 }); p.gem('water', 20, 4); p.f(6, 4); p.w(26, 4);
  },
  4: p => {
    p.w(10.5, 18); p.gem('water', 12, 17); p.w(16.5, 18);
    p.grab('fire', 0); p.fling('fire', -1, [1.5, 8]); p.gem('fire', 1, 7);
    p.grab('fire', 0); p.fling('fire', 1, l => p.got(19, 8)(l) && l.fire.onGround); p.gem('fire', 25, 10); p.f(l => l.cracks[0].on && l.fire.onGround, 0, { to: [27.5, 11] }); p.f(28, 11);
    p.gem('water', 19, 17); p.w(8, 15); p.w(5, 13); p.grab('water', 0); p.fling('water', 1, l => p.got(17, 5)(l) && l.water.onGround && p.feet(l.water) < 12); p.w(22.5, 11); p.f(22.5, 11); p.golden('fire', { limit: 3000 }); p.both([28, 11], [31, 11]);
  },
  5: p => {
    const rolled = x => l => l.rolls[0].s > x * p.T;
    p.hold({ fire: { dir: 1 } }, 44); p.f(9, 5); p.f(l => l.cracks[0].on && l.fire.onGround, 0, { to: [12, 5] }); p.gem('fire', 13, 2); p.f(13.4, 5);
    p.w(13.8, 5); p.w(l => l.gems.filter(g => g.kind === 'water' && g.got).length === 1 && l.water.onGround && p.cx(l.water) > 21, 0, { to: [21.5, 5] }); p.lever('water', 0);
    p.f(23, 5); p.gem('fire', 26, 8); p.both([22, 11], [27, 11]); p.f(13.5, 11, { limit: 900 }); p.lever('fire', 1);
    p.gem('fire', 17, 8); p.gem('water', 17, 10); p.f(8.5, 11); p.golden('fire'); p.w(13.4, 11); p.f(10.5, 17); p.w(5, 17); p.f(13, 17); p.w(10.5, 17); p.until(l => l.plats[0].y > 16.5 * p.T); p.f(16.5, 17); p.w(13, 17); p.w(15.5, 17);
    p.f(18, 17); p.f(l => l.cracks[1].on && l.fire.onGround, 0, { to: [21, 17] }); p.gem('water', 22, 15); p.w(10.5, 17); p.f(16.5, 17);
    p.until(l => l.rolls[0].y > 13 * p.T && l.rolls[0].x > 15 * p.T, 2400); p.w(23, 17); p.f(22, 17); p.until(l => l.rolls[0].on); p.both([28, 17], [30, 17]);
  },
  6: p => {
    p.both([6.5, 11], [7.5, 11]); p.gem('water', 13, 17); p.gem('fire', 11, 9, { air: true }); p.f(10, 18); p.until(l => l.barriers[0].active === false); p.f(6.6, 18); p.f(l => l.cracks[0].on && l.fire.onGround, 0, { to: [2.5, 18] }); p.f(7.5, 18);
    p.w(l => l.plants[0].on && l.water.onGround, 0, { to: [1.5, 18] }); p.gem('fire', 11, 14); p.gem('water', 16, 12); p.bounce('water', 0, 1); p.w(19.5, 11); p.bounce('fire', 0, 1); p.gem('fire', 20, 6);
    p.w(14.5, 11); p.golden('fire', { limit: 1500 }); p.both([19, 11], [20, 11]); p.until(l => l.trigger('D')); p.bounce('water', 1, 1); p.gem('water', 24, 12, { air: true }); p.w(31, 11); p.bounce('fire', 1, 1); p.f(28, 11);
  },
  7: p => {
    p.w(6, 16); p.until(l => l.pips[0].flame > 0, 200); p.w(2.7, 16); p.until(l => l.thorns.slice(3).every(c => c.state === 2), 300); p.golden('water'); p.w(4, 16); p.until(l => l.snacks[0].left <= 0, 900);
    p.gem('fire', 6, 2); p.f(11.5, 6); p.w(6.8, 16); p.until(l => l.thorns.slice(0, 3).every(c => c.state === 2)); p.gem('water', 11, 13); p.w(15, 14); p.w(17, 14); p.until(l => l.braziers[0].on, 900);
    p.gem('fire', 17, 2, { limit: 1500 }); p.f(24.5, 6); p.w(l => p.got(22, 12)(l) && l.braziers[0].on && l.water.onGround && p.cx(l.water) > 19, 0, { to: [22.5, 13] }); p.w(26.3, 13); p.w(28.5, 13); p.until(l => l.braziers[1].on, 900); p.gem('fire', 26, 3); p.f(l => l.fire.y > 11 * p.T && l.fire.onGround, 0, { to: [30, 13] }); p.gem('water', 30, 8, { limit: 1500 }); p.w(22, 10, { limit: 1500 }); p.f(19, 10, { limit: 1500 });
  },
  8: p => {
    p.gem('water', 24, 16); p.gem('fire', 4, 15); p.both([17, 17], [14, 17]); p.until(l => l.pips[0].hero);
    p.until(l => l.goldenEggs[0].got || p.feet(l.water) < 6.3); p.w(10, 8); p.gem('water', 1, 4); p.w(4.5, 6); p.until(l => l.trigger('P'), 300); p.until(l => l.plats[0].y < 8 * p.T + 1);
    p.f(20, 8); p.gem('fire', 20, 6); p.f(l => l.cracks[0].on && l.fire.onGround, 0, { to: [23, 8] }); p.w(11, 8); p.w(20, 8); p.lever('water', 0); p.until(l => l.plats[1].y > 7.9 * p.T); p.both([28, 8], [30, 8]);
  },
  9: p => {
    p.gem('fire', 1, 2); p.w(l => p.got(11, 6)(l) && l.water.onGround && l.water.y < 10 * p.T, 0, { to: [16.5, 10], limit: 1500 }); p.w(16.5, 10); p.f(l => l.cracks[0].on && l.fire.onGround, 0, { to: [11, 8], limit: 3000 }); p.gem('fire', 12, 9); p.f(16, 10);
    p.gem('fire', 22, 7); p.f(22.5, 10); p.w(21.6, 5, { limit: 1500 }); p.until(l => l.boxes[0].x > 24.2 * p.T, 300, () => ({ water: { dir: 1 } })); p.f(l => l.cracks[1].on && l.fire.onGround, 0, { to: [26, 17] }); p.until(l => l.trigger('D')); p.gem('water', 24, 10, { limit: 1500 });
    p.gem('water', 30, 16); p.golden('water', { limit: 1500 }); p.f(17, 18, { limit: 1500 }); p.w(21, 18, { limit: 1500 });
  },
  10: p => {
    p.grab('fire', 0); p.fling('fire', 1, l => l.swings[1].hero === l.fire && p.got(10, 4)(l)); p.fling('fire', 1, [18.5, 6]); p.grab('water', 0); p.fling('water', 1, l => l.swings[1].hero === l.water); p.fling('water', 1, l => p.got(11, 5)(l) && l.water.onGround && p.cx(l.water) > 17);
    p.f(l => l.cracks[0].on && l.fire.onGround, 0, { to: [19.5, 6] }); p.grab('water', 2); p.fling('water', 1, l => p.got(25, 4)(l) && l.water.onGround); p.gem('fire', 21, 4, { air: true }); p.grab('fire', 2); p.fling('fire', 1, [27.5, 6]); p.lever('water', 0);
    p.golden('water', { limit: 1500 }); p.drift('water', 1, 29.6); p.w(27.5, 16); p.drift('fire', 1, 29.6); p.grab('fire', 3); p.fling('fire', -1, l => p.got(21, 14)(l) && l.fire.onGround && p.feet(l.fire) < 16.2); p.f(l => l.cracks[1].on && l.fire.onGround, 0, { to: [16.5, 16] }); p.grab('water', 3); p.fling('water', -1, [17, 16]);
    p.grab('water', 4); p.fling('water', -1, l => p.got(12, 14)(l) && l.water.onGround && l.water.y < 15 * p.T); p.f(16.7, 16); p.grab('fire', 4); p.fling('fire', -1, [7, 15]); p.lever('water', 1); p.f(1, 15); p.w(4, 15);
  },
  11: p => {
    p.gem('water', 6, 17); p.w(10, 17); p.until(l => l.boxes[0].vy < -300, 600, () => ({ water: { dir: 1 } })); p.w(7.5, 17);
    const above = (b, row) => l => l.boxes[b].y + 34 < row * p.T - 8 && l.boxes[b].vy < 0;
    p.until(above(0, 12), 1500); p.w(5.6, 18); p.until(l => l.boxes[0].vy === 0 && l.boxes[0].y < 12 * p.T, 600);
    p.f(23.6, 17); p.gem('fire', 26, 12, { air: true }); p.bounce('fire', 1, -1); p.f(16.4, 12);
    p.until(l => l.boxes[0].y > 12 * p.T || l.boxes[0].x < 9 * p.T, 900, () => ({ fire: { dir: -1 } })); p.until(above(0, 7), 900); p.f(17.5, 13); p.until(l => l.boxes[0].vy === 0 && l.boxes[0].y < 7 * p.T, 600);
    p.w(23.6, 17, { limit: 1500 }); p.bounce('water', 1, q => p.cx(q) > 20.6 || p.feet(q) < 7.1 ? -1 : 0);
    p.gem('water', 12, 4); p.w(7.2, 7); p.until(l => l.trigger('M'), 900, () => ({ water: { dir: 1 } })); p.wait(20);
    p.bounce('fire', 3, -1); p.gem('fire', 20, 4, { limit: 1500 }); p.w(11.5, 7); p.w(6.5, 12); p.gem('water', 2, 11); p.bounce('water', 2, q => p.feet(q) < 6.9 ? -1 : 0); p.w(5.5, 7); p.f(6.8, 7); p.f(l => l.cracks[0].on, 0, { to: [3, 3], limit: 2500 }); p.golden('water', { limit: 1500 }); p.f(27, 7, { limit: 1500 }); p.w(30, 7, { limit: 1500 });
  },
  12: p => {
    p.gem('water', 5, 15); p.gem('water', 22, 17); p.w(28.5, 16); p.gem('fire', 2, 12); p.f(8.6, 16); p.until(l => l.pips[0].hero === l.fire, 900); p.until(l => p.feet(l.fire) < 5.6, 900, l => ({ fire: { dir: p.feet(l.fire) < 6.9 ? 1 : 0 } })); p.golden('fire', { limit: 1500 }); p.f(6, 8); p.gem('fire', 6, 5); p.f(3.5, 8);
    p.until(l => l.braziers[0].on, 2400, l => ({ water: { dir: l.time % .8 < .4 ? -1 : 1 } })); p.gem('water', 25, 12); p.w(31, 16); p.gem('fire', 14, 5); p.f(28, 16);
  },
  13: p => {
    p.gem('water', 12, 2); p.gem('fire', 15, 3, { air: true }); p.grab('fire', 0); p.fling('fire', 1, [24, 6]); p.grab('water', 0); p.fling('water', 1, [24, 6]); p.f(l => l.cracks[0].on && l.fire.onGround, 0, { to: [27, 6] }); p.gem('fire', 30, 5);
    p.w(22.4, 11); p.gem('water', 29, 10); p.lever('water', 0); p.f(24.5, 11); p.w(l => l.water.onGround && l.water.y > 14 * p.T, 0, { to: [19, 16] }); p.w(18.8, 16); p.gem('water', 22, 18); p.golden('water'); p.w(20, 16);
    p.gem('fire', 16, 10); p.f(15, 16); p.w(14.5, 16); p.both([9, 16], [12.5, 16]); p.bounce('fire', 3, -1); p.f(5, 9); p.w(7.9, 16); p.f(l => l.cracks[1].on && l.fire.onGround, 0, { to: [3, 9] });
    p.f(5.5, 9); p.bounce('water', 3, -1); p.w(6.5, 9); p.until(l => !l.bridges[0].active, 600); p.until(l => l.trigger('G'), 300); p.w(4, 16); p.f(1, 16);
  },
  14: p => {
    p.f(8, 12); p.f(9.5, 12); p.w(4.5, 15); p.w(8.5, 12); p.gem('water', 1, 11); p.w(10.5, 12);p.gem('fire', 10, 7); p.w(9.5, 12); p.gem('fire', 5, 13); p.f(12, 12); p.f(l => l.cracks[0].on && l.fire.onGround, 0, { to: [15, 12] });
    p.w(15.6, 12); p.golden('water'); p.gem('water', 21, 15); p.w(17.3, 12, { limit: 2000 }); p.grab('water', 0); p.fling('water', 1, [28, 10]); p.w(l => l.plants[0].on, 0, { to: [31, 10] });
    p.f(17.3, 12); p.grab('fire', 0); p.fling('fire', 1, l => p.got(24, 12)(l) && l.fire.onGround);
    p.bounce('water', 1, -1); p.w(24, 4); p.w(l => p.got(11, 2)(l) && l.water.onGround && l.water.y < 5 * p.T, 0, { to: [8, 4] }); p.w(5.6, 4); p.f(17.3, 12, { limit: 2000 }); p.grab('fire', 0); p.fling('fire', 1, [28, 10]); p.bounce('fire', 1, -1); p.f(24, 4); p.f(1.6, 4);
  },
  15: p => {
    const m = p.lv.moles[0];
    const round = (lure, hide, by, dir) => {
      const hats = m.hats; p.f(lure[0], lure[1], { limit: 2500 }); p.until(l => m.state === 'rumble', 1500, l => ({ fire: { dir: l.time % .4 < .2 ? 1 : -1 } })); p.f(...hide); p.until(l => m.state === 'dizzy', 400);
      p.w(...by()); p.f(l => m.hats < hats, 0, { to: [(m.x + 36) / p.T, m.y / p.T], limit: 2500 }); };
    p.w(9, 17); p.f(15.5, 17); p.until(l => m.state !== 'sleep', 300);
    round([14, 17], [10.3, 17], () => [m.x / p.T - .6, 17]);
    p.w(18.6, 14); round([24, 14], [28.3, 14], () => [m.x / p.T - .6, 14]);
    round([14, 17], [10.3, 17], () => [m.x / p.T + 2.6, 17]);
    p.until(l => m.state === 'friend', 300); p.gem('water', 15, 13, { limit: 1500 });
    p.w(20, 14, { limit: 1500 }); p.grab('water', 0); p.fling('water', 1, l => p.got(28, 9)(l) && l.water.onGround); p.grab('water', 0); p.fling('water', 1, [30, 7]); p.golden('water');
    p.gem('fire', 5, 10, { limit: 1500 }); p.gem('fire', 1, 9, { air: true, limit: 1500 }); p.f(7, 11, { limit: 1500 }); p.gem('fire', 9, 6); p.f(13, 7); p.grab('water', 0); p.fling('water', -1, [18.5, 7]); p.w(18, 7);
  }
};
