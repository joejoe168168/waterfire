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
  5: p => {
    const rolled = x => l => l.rolls[0].s > x * p.T;
    p.hold({ fire: { dir: 1 } }, 44); p.f(9, 5); p.f(l => l.cracks[0].on && l.fire.onGround, 0, { to: [12, 5] }); p.gem('fire', 13, 2); p.f(13.4, 5);
    p.w(13.8, 5); p.w(l => l.gems.filter(g => g.kind === 'water' && g.got).length === 1 && l.water.onGround && p.cx(l.water) > 21, 0, { to: [21.5, 5] }); p.lever('water', 0);
    p.f(23, 5); p.gem('fire', 26, 8); p.both([22, 11], [27, 11]); p.f(13.5, 11, { limit: 900 }); p.lever('fire', 1);
    p.gem('fire', 17, 8); p.gem('water', 17, 10); p.f(8.5, 11); p.golden('fire'); p.w(13.4, 11); p.f(10.5, 17); p.w(5, 17); p.f(13, 17); p.w(10.5, 17); p.until(l => l.plats[0].y > 16.5 * p.T); p.f(16.5, 17); p.w(13, 17); p.w(15.5, 17);
    p.f(18, 17); p.f(l => l.cracks[1].on && l.fire.onGround, 0, { to: [21, 17] }); p.gem('water', 22, 15); p.w(10.5, 17); p.f(16.5, 17);
    p.until(l => l.rolls[0].y > 13 * p.T && l.rolls[0].x > 15 * p.T, 2400); p.w(23, 17); p.f(22, 17); p.until(l => l.rolls[0].on); p.both([28, 17], [30, 17]);
  },
  8: p => {
    p.gem('water', 24, 16); p.gem('fire', 4, 15); p.both([17, 17], [14, 17]); p.until(l => l.pips[0].hero);
    p.until(l => l.goldenEggs[0].got || p.feet(l.water) < 6.3); p.w(10, 8); p.gem('water', 1, 4); p.w(4.5, 6); p.until(l => l.trigger('P'), 300); p.until(l => l.plats[0].y < 8 * p.T + 1);
    p.f(20, 8); p.gem('fire', 20, 6); p.f(l => l.cracks[0].on && l.fire.onGround, 0, { to: [23, 8] }); p.w(11, 8); p.w(20, 8); p.lever('water', 0); p.until(l => l.plats[1].y > 7.9 * p.T); p.both([28, 8], [30, 8]);
  }
};
