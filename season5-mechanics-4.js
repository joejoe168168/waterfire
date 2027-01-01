'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: what lives in the rooms. Realm IV, Dragon's Heart:
     beat     two sets of blocks that take turns with the heartbeat (level time, never the music).
     shift    scales that slide to another place after a rumble. They carry, and wait rather than crush.
     pour     a spout of water. On lava it makes a cloud to ride; gusts blow clouds along.
     pip      with grown: true it breathes fire by itself and carries a hero who jumps on its back.
     heart    wakes when both heroes touch it at the same time.
     sneeze   the chase of Realm II in hot gold; past its end it throws both heroes to their doors.
   Built on S5Kit (season5-mechanics-2.js).
   ========================================================================= */
const HEARTLAND = {
  BEAT: { BPM: 96, BEATS: 4, LIFT: 8 },                              // beats a minute, beats each set stays, px a returning block may lift feet instead of waiting
  SHIFT: { RUMBLE: 1, SPEED: 160 },                                  // s of warning, px/s
  POUR: { WARN: 0.6, FALL: 620, W: 18, STEAM: 0.6, AGAIN: 1.5, GAP: 3, POOL: 4 }, // s of trickle, px/s, px, s on lava until a cloud, s between clouds, tiles the last one must be away, clouds per spout
  CLOUD: { W: 90, LIFE: 4, RISE: 36, UP: 36, DRIFT: 60, WARN: 1 },   // px, s, px it rises, px/s rising, px/s in a gust of force 1, s it thins
  GROWN: { SIZE: 34, INHALE: 0.35, FLAME: 1, AGAIN: 0.6, FLY: 3, RISE: 80, STEER: 170, REST: 2, SEAT: 12, CATCH: 16 }, // px, s, s, s, s, px/s, px/s, s, px the rider sits into its back, px below its back that still count as landing on it
  HEART: { W: 34, H: 66 },                                           // px to either side of its middle, px above its floor
  SNEEZE: { SPEED: 70, END: 24, RUSH: 260, INHALE: 0.7, THROW: 1.25, ARC: 150, REST: 0.6 } // px/s, tile, px/s once both heroes are past the end, s, s in the air, px above the higher end, s they rest at the door (by then both phones agree)
};

class Slab extends Platform {
  constructor(e) { super(e); this.h = this.hT * T; this.thin = false; this.gate = false; this.slab = true; this.side = 0; this.jam = false; }
  update(level, dt) {
    const tx = this.side ? this.bx : this.ax, ty = this.side ? this.by : this.ay, dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy); this.moving = 0; if (d < .01) { this.jam = false; return; }
    const k = Math.min(1, HEARTLAND.SHIFT.SPEED * dt / d), x = this.x, y = this.y, all = [...level.players, ...level.boxes].map(m => [m, m.x, m.y]);
    this.jam = this.carry(level, dx * k, dy * k) === false;
    // whoever stands between it and the floor would be popped out at the far side: it waits for them instead
    if (!this.jam && all.some(([m, a, b]) => !m.dead && Math.hypot(m.x - a, m.y - b) > 2 * d * k + 4)) { this.jam = true; this.x = x; this.y = y; for (const [m, a, b] of all) { m.x = a; m.y = b; } }
    if (!this.jam) this.moving = 1;
  }
}

{
  const C = HEARTLAND, K = S5Kit, { midX, midY, toward, grow } = K, B = HOLLOW.PIP;

  const build = {
    beat(e, lv) {
      const b = { x: e.x * T, y: e.y * T, w: (e.w || 1) * T, h: (e.h || 1) * T, phase: e.phase ? 1 : 0, span: (e.beats || C.BEAT.BEATS) * 60 / (e.bpm || C.BEAT.BPM), beat: 60 / (e.bpm || C.BEAT.BPM), on: !e.phase, warn: 0, lead: false, seen: 0 };
      b.lead = !lv.beats.some(q => q.span === b.span && q.beat === b.beat); // one of each rhythm speaks for all
      lv.beats.push(b); lv.blocks.push(b);
    },
    shift(e, lv) {
      const s = { when: e.when || e.id || null, every: e.every || 0, side: 0, rumble: 0, slabs: e.blocks.map(b => new Slab(b)) };
      lv.shifts.push(s); lv.plats.push(...s.slabs);
    },
    pour(e, lv) {
      const p = { x: e.x * T + T / 2, y: e.y * T, reach: e.h * T, when: e.when || null, going: false, warn: 0, len: 0, hit: false, steam: 0, since: 9, last: null, clouds: [] };
      for (let i = 0; i < C.POUR.POOL; i++) { const c = { x: 0, y: 0, w: C.CLOUD.W, life: 0, up: 0, deck: K.deck(lv, { x: -900, y: 0, w: C.CLOUD.W, on: false, cloud: true }) }; p.clouds.push(c); lv.clouds.push(c); }
      lv.pours.push(p);
    },
    heart(e, lv) { const h = { x: e.x * T + T / 2, y: (e.y + 1) * T, id: e.id || null, on: false, touch: 0 }; lv.hearts.push(h); if (h.id) lv.sources.push(h); },
    sneeze(e, lv) {
      const s = lv.chaser(e, C.SNEEZE.SPEED); s.end = (e.end ?? C.SNEEZE.END) * T; s.inhale = 0; s.thrown = false; lv.sneezes.push(s);
      s.blows = lv.players.map(p => { const r = { carry: 'rideBlow', hero: null, kind: p.kind, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, rest: 0 }; lv.blows.push(r); lv.rides.push(r); return r; });
    }
  };

  /* ---- grown Pip: in the air with a rider it does not follow the rules of the ground ---- */
  const updatePip = Level.prototype.updatePip;
  Level.prototype.updatePip = function (p, dt) { if (p.grown && p.flight > 0 && !p.egg) this.flyPip(p, dt); else updatePip.call(this, p, dt); };
  const popPip = Level.prototype.popPip;
  Level.prototype.popPip = function (p) { if (p.grown) { p.flight = 0; p.breath = 0; } popPip.call(this, p); };
  const hit = Level.prototype.cartShut;
  Level.prototype.cartShut = function (c, at) { return hit.call(this, c, at) || this.plats.some(p => p.slab && overlap({ x: at.x - 30, y: at.y - 32, w: 60, h: 28 }, p)); };
  const stopped = Level.prototype.bellStopped;
  Level.prototype.bellStopped = function (r) { return stopped.call(this, r) || this.plats.some(p => p.slab && overlap(r, p)); };

  Object.assign(Level.prototype, {
    /* ---- heartbeat blocks ---- */
    updateBeat(b) {
      const n = Math.floor(this.time / b.span), into = this.time - n * b.span, want = n % 2 === b.phase, left = b.span - into;
      b.warn = left <= b.beat ? clamp(1 - left / b.beat, .05, 1) : 0;
      if (b.lead) {
        const beat = Math.floor(this.time / b.beat); // the last beat of every turn is loud
        if (beat !== b.seen) { b.seen = beat; this.cue(into < b.beat * .5 ? 'beatTurn' : left <= b.beat + .01 ? 'beatWarn' : 'beat', midX(b), midY(b), b); }
      }
      if (!want) { b.on = false; return; }
      if (b.on) return;
      for (const m of this.movers) if (m.vy >= 0 && m.y + m.h > b.y && m.y + m.h < b.y + C.BEAT.LIFT && K.over(b, m) && K.fits(this, m, b.y)) m.y = b.y - m.h;
      b.on = ![...this.movers, ...this.players, ...this.pips].some(m => !m.dead && overlap(m, b)); // it waits for whoever is inside
    },

    /* ---- sliding scales ---- */
    updateShift(s, dt) {
      const turn = s.every && Math.floor((this.time + C.SHIFT.RUMBLE) / s.every) % 2, want = s.every ? (s.when && !this.trigger(s.when) ? s.side : turn) : this.trigger(s.when) ? 1 : 0;
      if (want === s.side) { s.rumble = 0; return; }
      const a = s.slabs[0]; if (!s.rumble) this.cue('rumble', midX(a), midY(a), s);
      s.rumble += dt; if (s.rumble < C.SHIFT.RUMBLE) return;
      s.rumble = 0; s.side = want; for (const q of s.slabs) q.side = want; this.cue('slide', midX(a), midY(a), s);
    },

    /* ---- water and clouds ---- */
    updatePour(p, dt) {
      const R = C.POUR, on = !p.when || this.trigger(p.when), r = { x: p.x - R.W / 2, w: R.W };
      p.since += dt;
      if (on !== p.going) { p.going = on; p.warn = on ? R.WARN : 0; p.len = 0; p.steam = 0; this.cue(on ? 'pourWarn' : 'pourStop', p.x, p.y, p); }
      if (!on) { p.hit = false; return; }
      if (p.warn > 0) { p.warn = Math.max(0, p.warn - dt); if (!p.warn) this.cue('pour', p.x, p.y, p); return; }
      // down to the first stone, slab or crate, or to the face of the lava
      const tx = Math.floor(p.x / T); let end = p.y + p.reach, lava = false;
      for (let ty = Math.floor(p.y / T); ty * T < end + 1; ty++) { if (this.solid(tx, ty)) { end = Math.min(end, ty * T); break; } if (this.liquidAt(tx, ty) === 'lava') { end = ty * T; lava = true; break; } }
      for (const s of this.solidsFor({ ...r, y: p.y, h: 1, gravDir: 1, kind: 'pour' })) if (!s.cloud && !s.owner && s.y >= p.y && s.y < end && s.x < r.x + r.w && s.x + s.w > r.x) { end = s.y; lava = false; }
      p.len = Math.min(p.len + R.FALL * dt, end - p.y); p.hit = p.len >= end - p.y - .5;
      const jay = this.fire; if (!jay.dead && jay.ride?.carry !== 'rideBlow' && overlap(jay, { x: r.x + 3, y: p.y, w: r.w - 6, h: p.len })) { this.kill(jay, 'water'); if (this.dying > 0) return; }
      p.steam = lava && p.hit ? p.steam + dt : 0;
      const last = p.last;
      if (p.steam < R.STEAM || p.since < R.AGAIN || (last?.life > 0 && Math.hypot(last.deck.x + last.w / 2 - p.x, last.deck.y - end) < R.GAP * T)) return;
      const from = p.clouds.indexOf(last) + 1, c = [...p.clouds.slice(from), ...p.clouds.slice(0, from)].find(c => c.life <= 0); if (c) { this.cloudAt(c, p.x - c.w / 2, end - 6); p.last = c; p.since = 0; }
    },
    cloudAt(c, x, y) { c.life = C.CLOUD.LIFE; c.up = 0; c.deck.x = x; c.deck.y = y; c.deck.vx = 0; c.deck.on = true; this.cue('cloud', x + c.w / 2, y, c); },
    updateCloud(c, dt) {
      if (c.life <= 0) return;
      const D = C.CLOUD, d = c.deck, was = c.life; c.life -= dt;
      if (c.life <= 0) { c.life = 0; d.on = false; d.vx = 0; this.cue('cloudGone', midX(d), d.y, c); return; }
      if (was > D.WARN && c.life <= D.WARN) this.cue('cloudThin', midX(d), d.y, c);
      let dx = 0, dy = c.up < D.RISE ? -Math.min(D.UP * dt, D.RISE - c.up) : 0; c.up -= dy;
      for (const g of this.gusts) if (g.blow && midX(d) > g.x && midX(d) < g.x + g.w && d.y + 8 > g.y && d.y + 8 < g.y + g.h) { if (g.s) dx += g.s * D.DRIFT * g.force * dt; else dy -= D.DRIFT * g.force * dt; }
      const body = { w: d.w, h: 10, gravDir: 1, kind: 'cloud' }, free = (x, y) => this.roomAt(body, x, y + 3);
      if (dx && !free(d.x + dx, d.y)) dx = 0; if (dy && !free(d.x + dx, d.y + dy)) dy = 0;
      K.carry(this, d, dx || dy ? () => { d.x += dx; d.y += dy; } : null, dt);
    },

    /* ---- grown Pip ---- */
    growPip(p) { const S = C.GROWN.SIZE; p.x += (p.w - S) / 2; p.y += p.h - S; Object.assign(p, { w: S, h: S, grown: true, flight: 0, rest: 0, breath: 0, again: 0 }); p.home = { x: p.x, y: p.y }; },
    updateGrown(p, dt) {
      const G = C.GROWN;
      p.rest = Math.max(0, p.rest - dt); p.again = Math.max(0, p.again - dt);
      if (p.hero && !(p.flight > 0) && !(p.balloon > 0)) { if (p.rest) { p.hero.letGo(0, 0); return; } this.takeOff(p); } // the other phone's hero climbed on
      if (p.flight > 0 || p.balloon > 0) { p.breath = 0; return; }
      if (!p.rest) for (const h of this.players) {
        if (h.dead || h.ride || h.rideCd > 0 || h.onGround || h.vy < 0 || h.far() || Math.abs(midX(h) - midX(p)) > (p.w + h.w) / 2 - 5) continue;
        const deep = h.y + h.h - p.y; if (deep < -4 || deep > G.CATCH || !this.roomAt(h, midX(p) - h.w / 2, p.y + G.SEAT - h.h)) continue;
        Object.assign(h, { ride: p, dashT: 0, gliding: false, cannonLock: 0 }); p.hero = h; h.refresh(); this.takeOff(p); return;
      }
      if (p.flame > 0) { p.again = G.AGAIN; p.breath = 0; return; }
      const r = this.flameRect(p), food = p.onGround && !p.again && !p.hatch && Math.abs(p.vx) < 5 && ((this.braziers || []).some(b => !b.on && overlap(r, { x: b.x + 4, y: b.y + 2, w: T - 8, h: T - 2 })) || (this.thorns || []).some(c => c.state === 0 && overlap(r, { x: c.x * T, y: c.y * T, w: T, h: T })) || (this.iceblocks || []).some(b => !b.melted && overlap(r, b)));
      if (!food) { p.breath = 0; return; }
      if (!p.breath) this.cue('inhale', midX(p), p.y, p);
      p.breath += dt; if (p.breath >= G.INHALE) { p.breath = 0; p.flame = G.FLAME; this.cue('flame', midX(p), p.y, p); }
    },
    takeOff(p) { p.flight = C.GROWN.FLY; p.steer = 0; p.flame = 0; p.breath = 0; p.leap = 0; p.flutter = false; p.onGround = false; p.on = null; this.cue('takeOff', midX(p), p.y + p.h, p); },
    flyPip(p, dt) {
      const G = C.GROWN, h = p.hero, both = h ? [p, h] : [p]; p.flight = Math.max(0, p.flight - dt); p.pop = Math.max(0, p.pop - dt * 2); p.munch = Math.max(0, p.munch - dt); p.onGround = false; p.on = null;
      if (!h || !p.flight) { p.flight = 0; p.rest = G.REST; p.flutter = true; p.vy = 0; if (h) { h.rideCd = B.AGAIN; h.letGo(h.vx, 0); } this.cue('flightEnd', midX(p), midY(p), p); return; }
      const go = (dx, dy) => { const ok = both.every(m => this.roomAt(m, m.x + dx, m.y + dy)); if (ok) for (const m of both) { m.x += dx; m.y += dy; } return ok; };
      const sx = midX(p) - h.w / 2 - h.x, sy = p.y + G.SEAT - h.h - h.y; // the rider settles into the seat
      if (Math.abs(sx) > .01) this.moveX(h, clamp(sx, -300 * dt, 300 * dt)); if (Math.abs(sy) > .01) this.moveY(h, clamp(sy, -300 * dt, 300 * dt));
      const vx = p.steer * G.STEER, k = Math.min(1, (G.FLY - p.flight) * 5); p.vx = go(vx * dt, 0) ? vx : 0; p.vy = go(0, -G.RISE * k * dt) ? -G.RISE : 0;
      h.vx = p.vx; h.vy = p.vy; h.onGround = false; h.standing = null;
    },

    /* ---- heart ---- */
    updateHeart(h) {
      if (h.on) return; const r = { x: h.x - C.HEART.W, y: h.y - C.HEART.H, w: 2 * C.HEART.W, h: C.HEART.H }, was = h.touch; h.touch = 0;
      for (const m of [...this.players.filter(p => !p.dead), ...this.echoes.filter(e => e.live)]) if (overlap(m, r)) h.touch |= m.kind === 'fire' ? 1 : 2;
      if (h.touch === 3) { h.on = true; this.cue('heart', h.x, h.y - 32, h); } else if (h.touch & ~was) this.cue('heartTouch', h.x, h.y - 32, h);
    },

    /* ---- the sneeze ---- */
    updateSneeze(s, dt) {
      if (s.thrown) { if (s.x < W + 2 * T) s.x += C.SNEEZE.RUSH * 2 * dt; return; } // it blows out over their heads
      this.chase(s, dt, s.end); if (!s.going) return;
      const safe = this.players.every(p => !p.dead && p.x >= s.end);
      if (safe) { s.x = Math.max(s.x, Math.min(s.end - T, s.x + C.SNEEZE.RUSH * dt)); if (!s.inhale) this.cue('sneezeIn', s.end, H / 2, s); s.inhale += dt; if (s.inhale >= C.SNEEZE.INHALE) this.throwOut(s); return; }
      s.inhale = 0; s.x = Math.min(s.x, s.end - T);
      for (const p of this.players) if (!p.dead && p.x < s.end && p.x + 8 < s.x) { this.kill(p, 'sneeze'); if (this.dying > 0) return; }
    },
    throwOut(s) {
      s.thrown = true; this.cue('sneeze', s.end, H / 2, s);
      this.players.forEach((p, i) => {
        const d = this.doors.find(d => d.kind === p.kind), r = s.blows[i]; if (p.dead || !d) return;
        if (p.ride) p.letGo(0, 0);
        Object.assign(r, { hero: p, x0: p.x, y0: p.y, x1: d.x + d.w / 2 - p.w / 2, y1: d.y + d.h - p.h, t: 0, rest: 0 });
        Object.assign(p, { ride: r, dashT: 0, gliding: false, onGround: false, standing: null, cannon: null, cannonLock: 0, drift: 0 });
      });
    },
    rideBlow(p, dt) {
      const r = p.ride, S = C.SNEEZE; r.t = Math.min(1, r.t + dt / S.THROW); const k = r.t, top = Math.max(T * 1.2, Math.min(r.y0, r.y1) - S.ARC), x = p.x, y = p.y;
      // up to the top and down to the door, through whatever is in between
      const u = .42; p.y = k < u ? r.y0 + (top - r.y0) * (1 - (1 - k / u) ** 2) : top + (r.y1 - top) * ((k - u) / (1 - u)) ** 2; p.x = lerp(r.x0, r.x1, k);
      p.vx = (p.x - x) / dt; p.vy = (p.y - y) / dt; p.face = Math.sign(r.x1 - r.x0) || p.face;
      if (k >= 1) { p.x = r.x1; p.y = r.y1; p.vx = p.vy = 0; if (!r.rest) this.cue('landed', midX(p), p.y + p.h, p); r.rest += dt; if (r.rest >= S.REST) { p.letGo(0, 0); p.sprung = 0; } }
    }
  });

  K.add({
    lists: ['beats', 'shifts', 'pours', 'clouds', 'hearts', 'sneezes', 'blows'], build,
    ready(lv, def) { let any = false; def.ents.filter(e => e.t === 'pip').forEach((e, i) => { if (e.grown) { lv.growPip(lv.pips[i]); any = true; } }); return any; },
    step(lv, dt) {
      for (const b of lv.beats) lv.updateBeat(b);
      for (const s of lv.shifts) lv.updateShift(s, dt);
      for (const p of lv.pours) { lv.updatePour(p, dt); if (lv.dying > 0) return; }
      for (const c of lv.clouds) lv.updateCloud(c, dt);
      for (const p of lv.pips) if (p.grown && !p.egg) lv.updateGrown(p, dt);
      for (const h of lv.hearts) lv.updateHeart(h);
      for (const s of lv.sneezes) { lv.updateSneeze(s, dt); if (lv.dying > 0) return; }
    },
    pack: lv => [
      lv.shifts.map(s => [s.side, K.near(s.rumble)]),
      lv.clouds.map(c => c.life > 0 ? [K.near(c.life, 1), Math.round(c.deck.x), Math.round(c.deck.y), Math.round(c.up)] : 0),
      lv.pips.map(p => p.grown ? [K.near(p.flight, 1), K.near(p.rest, 1)] : 0), K.bits(lv.hearts.map(h => h.on)), lv.sneezes.map(s => [Math.round(s.x), Math.round(s.v), s.going ? 1 : 0, s.thrown ? 1 : 0])
    ],
    apply(lv, [shifts, clouds, pips, hearts, sneezes], mine) { // beats follow level time, which the phones share, water its switch; slabs travel with the platforms
      lv.shifts.forEach((s, i) => { const [side, rumble] = shifts[i]; if (lv.overruled(s, side, s.side)) { s.side = side ? 1 : 0; for (const q of s.slabs) q.side = s.side; s.rumble = 0; } else if (rumble && Math.abs(rumble - s.rumble) > .25 && side === s.side) s.rumble = rumble; });
      lv.clouds.forEach((c, i) => {
        const q = clouds[i], on = !!q; if (lv.overruled(c, on, c.life > 0)) { if (on) { lv.cloudAt(c, q[1], q[2]); c.life = q[0]; c.up = q[3]; } else { c.life = 0; c.deck.on = false; } }
        if (!on || c.life <= 0) return; if (Math.abs(q[0] - c.life) > .3) c.life = q[0];
        if (Math.hypot(q[1] - c.deck.x, q[2] - c.deck.y) > 8) K.told(lv, mine, [c.deck], () => { c.deck.x = lerp(c.deck.x, q[1], .4); c.deck.y = lerp(c.deck.y, q[2], .4); c.up = q[3]; });
      });
      lv.pips.forEach((p, i) => { if (!p.grown || !pips[i]) return; const [flight, rest] = pips[i]; if (p.hero && p.flight > 0 && flight > 0 && Math.abs(flight - p.flight) > .4) p.flight = flight; if (!p.hero && Math.abs(rest - p.rest) > .5) p.rest = rest; });
      lv.hearts.forEach((h, i) => { if (hearts[i] === '1' && !h.on) { h.on = true; h.touch = 3; lv.cue('heart', h.x, h.y - 32, h); } });
      lv.sneezes.forEach((s, i) => {
        const [x, v, on, thrown] = sneezes[i]; if (on && !s.going) { s.going = true; lv.cue('stormStart', Math.max(30, x), H / 2, s); }
        if (thrown && !s.thrown) lv.throwOut(s);
        if (!s.thrown && Math.abs(x - s.x) > 6) { s.x = Math.abs(x - s.x) > 60 ? x : lerp(s.x, x, .3); s.v = v; }
      });
    }
  });
}
