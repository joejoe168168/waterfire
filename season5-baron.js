'use strict';
/* =========================================================================
   Season 5 — The Last Dragon, Realm II: Baron Bluster, the boastful wind spirit (room 30).
   He floats at one wall and blows across the whole room. His own wind beats him: it sweeps along the floor to the far
   wall, up that wall, and back to him under the ceiling. Gliding Jac rides it over his head and lands behind him, where
   his golden tassel hangs loose while he blows. A tug makes him dizzy, he sways over to the big bell, and Jay dashes into
   the bell: BONG. Then he changes sides. After three hits he is a friend, and the switch with his id comes on.

     boast   brags, flies to his side      breath  breathes in: the warning      blow  wind and puffs
     gasp    out of breath, harmless       spin    the tassel was tugged         dizzy sways beside the bell
     hit     hums like the bell            gone    deflates, whizzes round       friend

   Only his puffs hurt, and only on the floor lane and, in round three, high under the ceiling. On the table, on the small
   slabs and on the ledges nobody is ever in danger, so one player can leave a hero there.
   Everything follows the clock and the heroes: no chance, no drawing, no sound. What should be seen goes out through
   level.cue('baron', ...), 'puff', 'puffPop', 'bump'. Lengths are in tiles and written for him at the right wall; `near`
   turns a place round when he is at the left.
   ========================================================================= */
const BLUSTER = {
  R: 1.8, HOME: { X: 9.5, Y: 11 }, DIZZY: { X: 4.8, Y: 10.6 }, FRIEND: { X: 5, Y: 8.4 }, // tiles: radius; from the middle of the room, height of his own middle
  TIME: { boast: [2.4, 2, 2], breath: [1.1, 1, .9], blow: [11, 11, 11], gasp: [1.8, 1.6, 1.4], spin: [.7, .7, .7], dizzy: [8, 7.5, 7], hit: [1.6, 1.6, 1.6], gone: [3.2, 3.2, 3.2] }, // s in rounds 1, 2 and 3
  HITS: 3,
  FLOOR: { FEET: 16.2, PUSH: 230 },                                          // feet below this are in the floor wind; px/s
  RISE: { X0: 3, X1: 7.2, TOP: 3, SPEED: 220, KEEP: 6.2, HIGH: 7.3 },         // the draught up the far wall; it keeps a glider in until she is HIGH enough to fly on
  BACK: { Y0: 1.8, Y1: 7.7, X1: 28, PUSH: 200 },                              // the wind back to him under the ceiling
  TASSEL: { X: 27.1, Y0: 8.6, Y1: 12.2, FROM: 1, AFTER: 1.2 },                 // behind his back; s after the start of a blow until it hangs loose, s it stays so afterwards
  PUFF: { R: .55, LOW: 17.4, EVERY: [3, 2.5, 2.1], SPEED: 95, FIRST: .9, HIGH_Y: 2.3, HIGH_SPEED: 120, HIGH_EVERY: 3.4, HIGH_ROUND: 2, CHEEKS: .6, FADE: .8, MOST: 12, SOFT: 5 }, // tiles, s, px/s ..., px a puff forgives
  BUMP: { X: 300, Y: 330 },                                                   // px/s
  RAM: { LAST: 3.3, LATE: .3 }                                                // s a dash into the bell counts against him; s after the dash in which touching the bell is still a ram
};

{
  const C = BLUSTER, K = S5Kit, { midX, midY } = K, MOODS = ['boast', 'breath', 'blow', 'gasp', 'spin', 'dizzy', 'hit', 'gone', 'friend'];
  const build = {
    baron(e, lv) { // x: the middle he changes sides around
      const b = { id: e.id || 'baron', on: false, mid: e.x + .5, side: 1, hits: 0, state: 'boast', t: 0, x: 0, y: 0, fromX: 0, fromY: 0, rams: -9, dashed: -9, loose: false, cheeks: 0, next: 0, nextHigh: 0, tug: 0 };
      const h = lv.baronHome(b); b.x = b.fromX = h.x; b.y = b.fromY = h.y; b.t = C.TIME.boast[0];
      lv.barons.push(b); lv.sources.push(b);
      for (let i = 0; i < C.PUFF.MOST; i++) lv.puffs.push({ on: false, high: false, x: 0, y: 0, dir: 1, age: 0, fade: 0 });
    }
  };
  const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  Object.assign(Level.prototype, {
    baronRound(b) { return Math.min(C.HITS - 1, b.hits); },
    baronHome(b) { return { x: (b.mid + b.side * C.HOME.X) * T, y: C.HOME.Y * T }; },
    // A place as if he were at the right wall, in tiles.
    baronNear(b, x) { return b.mid + b.side * (x / T - b.mid); },
    baronTo(b, state) {
      b.state = state; b.t = C.TIME[state]?.[this.baronRound(b)] ?? 0; b.fromX = b.x; b.fromY = b.y; b.cheeks = 0;
      if (state === 'blow') { b.next = C.PUFF.FIRST; b.nextHigh = 1.4; }
      this.cue('baron', b.x, b.y, b);
    },
    updateBaron(b, dt) {
      b.t -= dt; b.tug = Math.max(0, b.tug - dt);
      const k = this.baronRound(b), total = C.TIME[b.state]?.[k] ?? 1, gone = total - b.t, home = this.baronHome(b);
      const fly = (x, y, s, arc = 0) => { const q = ease(gone / s); b.x = lerp(b.fromX, x, q); b.y = lerp(b.fromY, y, q) - Math.sin(Math.PI * q) * arc * T; };
      this.baronRams(b);
      if (b.state === 'boast') { fly(home.x, home.y, 1.3, 2.5); if (b.t <= 0) this.baronTo(b, 'breath'); }
      else if (b.state === 'breath') { if (b.t <= 0) this.baronTo(b, 'blow'); }
      else if (b.state === 'blow') {
        b.loose = gone > C.TASSEL.FROM;
        this.baronWind(b, dt); this.baronPuffs(b, k, dt);
        if (b.t <= 0) this.baronTo(b, 'gasp');
      } else if (b.state === 'gasp') { b.loose = gone < C.TASSEL.AFTER; if (b.t <= 0) this.baronTo(b, 'breath'); }
      else if (b.state === 'spin') { fly((b.mid + b.side * C.DIZZY.X) * T, C.DIZZY.Y * T, total); if (b.t <= 0) this.baronTo(b, 'dizzy'); }
      else if (b.state === 'dizzy') {
        b.x = (b.mid + b.side * C.DIZZY.X) * T + Math.sin(gone * 2) * 8; b.y = C.DIZZY.Y * T + Math.sin(gone * 2.6) * 5;
        if (this.baronBell(b)) { b.hits++; b.rams = -9; this.baronTo(b, 'hit'); } else if (b.t <= 0) this.baronTo(b, 'boast');
      } else if (b.state === 'hit') {
        b.x = b.fromX + b.side * 40 * ease(gone * 3); b.y = b.fromY - 30 * Math.sin(Math.min(1, gone * 1.5) * Math.PI);
        if (b.t <= 0) { if (b.hits >= C.HITS) { b.on = true; this.baronTo(b, 'gone'); } else { b.side = -b.side; this.baronTo(b, 'boast'); } }
      } else if (b.state === 'gone') { // like a balloon somebody let go of
        const q = clamp(gone / total, 0, 1), a = q * 15, w = Math.sin(q * Math.PI), end = (b.mid + b.side * C.FRIEND.X) * T;
        b.x = lerp(b.fromX, end, ease(q)) + Math.sin(a) * 8.5 * T * w; b.y = lerp(b.fromY, C.FRIEND.Y * T, ease(q)) + Math.sin(a * 1.7) * 4.5 * T * w - 2 * T * w;
        if (b.t <= 0) this.baronTo(b, 'friend');
      } else if (b.state === 'friend') this.baronKind(b, dt);
      if (b.state !== 'blow' && b.state !== 'gasp') b.loose = false;
      if (b.loose) this.baronTassel(b);
      if (['boast', 'breath', 'blow', 'gasp'].includes(b.state)) this.baronBump(b);
      for (const p of this.puffs) this.updatePuff(b, p, dt);
    },

    /* ---- his wind ---- */
    baronLift(m, speed, dt) { m.vy = Math.max(-speed - GRAV * dt, m.vy - (GRAV + 1400) * dt); },
    baronWind(b, dt) {
      const F = C.FLOOR, R = C.RISE, B = C.BACK, s = b.side;
      for (const m of this.players) {
        if (m.dead || m.ride) continue;
        const x = this.baronNear(b, midX(m)), feet = (m.y + m.h) / T;
        if (m.gliding) {
          const rising = x > R.X0 - 1 && x < R.X1 && feet > R.TOP;
          if (rising) { this.baronLift(m, R.SPEED, dt); if (feet > R.HIGH && x > R.KEEP) this.moveX(m, -s * 190 * dt); }
          else if (feet > B.Y0 && feet < B.Y1 && x < B.X1) m.vy = -GRAV * dt;             // borne along, neither up nor down
          if (feet > B.Y0 && feet < B.Y1 && x < B.X1) { this.moveX(m, s * B.PUSH * dt); continue; }
          if (rising) continue;
        }
        if (feet > F.FEET && x > R.X0 - .4) this.moveX(m, -s * F.PUSH * dt);
      }
      for (const p of this.pips) if (!p.hero && p.onGround && (p.y + p.h) / T > F.FEET) this.moveX(p, -s * F.PUSH * .5 * dt);
    },
    // A friend's breath: a soft draught up both walls, and whoever glides under the ceiling flies as long as they like.
    baronKind(b, dt) {
      for (const m of this.players) {
        if (m.dead || !m.gliding) continue;
        const d = Math.abs(midX(m) / T - b.mid), feet = (m.y + m.h) / T;
        if (d > b.mid - C.RISE.X1 && feet > C.RISE.TOP) this.baronLift(m, C.RISE.SPEED * .7, dt); else if (feet > C.BACK.Y0 && feet < C.BACK.Y1) m.vy = -GRAV * dt;
      }
      this.baronBump(b);
    },

    /* ---- puffs: small clouds with a cheeky face ---- */
    baronPuffs(b, k, dt) {
      const P = C.PUFF, up = k >= P.HIGH_ROUND, send = high => {
        const p = this.puffs.find(p => !p.on); if (!p) return;
        Object.assign(p, { on: true, high, age: 0, fade: 0, dir: high ? b.side : -b.side, x: high ? (b.mid - b.side * (b.mid - 2.2)) * T : (b.mid + b.side * 7.6) * T, y: (high ? P.HIGH_Y : P.LOW) * T });
        this.cue('puff', p.x, p.y, p);
      };
      b.next -= dt; b.nextHigh -= dt; b.cheeks = b.t > P.CHEEKS ? clamp(1 - b.next / P.CHEEKS, 0, 1) : 0;
      if (b.next <= 0) { b.next += P.EVERY[k]; if (b.t > 1.2) send(false); }
      if (up && b.nextHigh <= 0) { b.nextHigh += P.HIGH_EVERY; if (b.t > 2) send(true); }
    },
    updatePuff(b, p, dt) {
      if (!p.on) return;
      const P = C.PUFF; p.age += dt;
      if (b.state !== 'blow') p.fade = Math.max(p.fade, .01);
      const x = b.mid + p.dir * (p.x / T - b.mid); if (x > b.mid * 2 - (p.high ? 4.4 : 4)) p.fade = Math.max(p.fade, .01); // gone before the wall it flies to: in the nook there nobody is hurt
      if (p.fade) { p.fade += dt / P.FADE; if (p.fade >= 1) { p.on = false; return; } }
      p.x += p.dir * (p.high ? P.HIGH_SPEED : P.SPEED) * dt;
      if (p.fade > .35 || p.age < .25) return;                                            // too young or too thin to hurt
      for (const m of this.players) {
        if (m.dead) continue;
        const dx = clamp(p.x, m.x, m.x + m.w) - p.x, dy = clamp(p.y, m.y, m.y + m.h) - p.y;
        if (dx * dx + dy * dy > (P.R * T - P.SOFT) ** 2) { if (!(m.dashT > 0 && dx * dx + dy * dy < (P.R * T + 12) ** 2)) continue; }
        if (m.dashT > 0) { p.on = false; this.cue('puffPop', p.x, p.y, p); return; }      // Jay's dash goes right through
        p.on = false; this.cue('puffPop', p.x, p.y, p); this.kill(m, 'rock'); return;
      }
    },

    /* ---- his back, his belly, his bell ---- */
    baronTassel(b) {
      const Z = C.TASSEL;
      for (const m of this.players) {
        if (m.dead || m.ride) continue;
        const x = this.baronNear(b, midX(m)), y = midY(m) / T;
        if (x < Z.X || y < Z.Y0 || y > Z.Y1) continue;
        b.loose = false; b.tug = .5; this.cue('tug', b.x, b.y, m); this.baronTo(b, 'spin'); return;
      }
    },
    // He is soft: whoever runs into him hops off again, back or onward, and nothing hurts.
    baronBump(b) {
      for (const m of this.players) {
        if (m.dead || m.ride || m.far()) continue;
        const dx = clamp(b.x, m.x, m.x + m.w) - b.x, dy = clamp(b.y, m.y, m.y + m.h) - b.y, r = C.R * T;
        if (dx * dx + dy * dy >= r * r) continue;
        const way = Math.sign(midX(m) - b.x) || -b.side; this.moveX(m, way * 4);
        if (m.bumped > this.time) continue;
        m.bumped = this.time + .3; m.dashT = 0; m.gliding = false; m.vx = way * C.BUMP.X; m.vcap = C.BUMP.X; m.vy = -C.BUMP.Y; m.sprung = .2; m.onGround = false; m.coyote = 0; m.refresh(); this.cue('bump', midX(m), midY(m), b);
      }
    },
    // Only a dash into the bell counts: pushing it by hand would let one hero do it all.
    baronRams(b) {
      const f = this.fire, bell = this.bells[0]; if (!bell) return;
      if (f.dashT > 0) b.dashed = this.time;
      if (f.dead) return;
      if (f.belled > this.time) { b.rams = this.time; b.dashed = -9; }
      else if (!(f.dashT > 0) && this.time - b.dashed < C.RAM.LATE && f.deck !== bell.deck && overlap(f, this.bellBox(bell))) { // a little late is fine too
        const d = f.dashDir; bell.v = d * Math.max(bell.v * d, CLIFFS.BELL.DASH / bell.len); b.rams = this.time; b.dashed = -9; f.belled = this.time + .3; this.cue('bellHit', bell.x + Math.sin(bell.a) * bell.len, bell.y + Math.cos(bell.a) * bell.len, bell);
      }
    },
    baronBell(b) {
      const bell = this.bells[0]; if (!bell || this.time - b.rams > C.RAM.LAST) return false;
      const r = this.bellBox(bell), dx = clamp(b.x, r.x, r.x + r.w) - b.x, dy = clamp(b.y, r.y, r.y + r.h) - b.y;
      if (dx * dx + dy * dy > (C.R * T) ** 2 || bell.v * b.side <= 0) return false;
      bell.v *= -.35; bell.rings = CLIFFS.BELL.RINGS; bell.on = true; this.cue('bell', midX(r), midY(r), bell); return true;
    }
  });

  const n = Math.round;
  K.add({
    lists: ['barons', 'puffs'], build,
    step(lv, dt) { for (const b of lv.barons) lv.updateBaron(b, dt); },
    pack: lv => [lv.barons.map(b => [MOODS.indexOf(b.state), K.near(b.t), b.hits, b.side, n(b.x), n(b.y), K.near(b.next), K.near(b.nextHigh)]), lv.puffs.filter(p => p.on).map(p => [p.high ? 1 : 0, n(p.x), p.dir, K.near(p.age, 1), K.near(p.fade, 1)])],
    apply(lv, [barons, puffs]) {
      lv.barons.forEach((b, i) => {
        if (!barons[i]) return; const [mood, t, hits, side, x, y, next, high] = barons[i], state = MOODS[mood]; if (!state) return;
        if (lv.overruled(b, state + hits, b.state + b.hits)) { b.hits = hits; b.side = side; b.x = x; b.y = y; b.on = hits >= C.HITS && ['gone', 'friend'].includes(state); lv.baronTo(b, state); b.t = t; }
        else if (b.state === state && b.hits === hits) { b.side = side; if (Math.abs(t - b.t) > .15) b.t = t; }
        if (b.state === state) { if (Math.abs(next - b.next) > .15) b.next = next; if (Math.abs(high - b.nextHigh) > .15) b.nextHigh = high; }
      });
      // Puffs are the host's. Each one is matched with the nearest of ours, so they do not jump.
      const left = lv.puffs.filter(p => p.on);
      for (const [high, x, dir, age, fade] of puffs) {
        const mine = left.filter(p => p.high === !!high && Math.abs(p.x - x) < 2.5 * T).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
        if (mine) { left.splice(left.indexOf(mine), 1); if (Math.abs(mine.x - x) > 8) mine.x = lerp(mine.x, x, .3); continue; }
        if (age < .5 || fade > .3) continue;
        const p = lv.puffs.find(p => !p.on); if (p) Object.assign(p, { on: true, high: !!high, x, y: (high ? C.PUFF.HIGH_Y : C.PUFF.LOW) * T, dir, age, fade });
      }
      for (const p of left) if (p.age > .6) p.on = false;
    }
  });
}
