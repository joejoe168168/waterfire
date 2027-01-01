'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: what the heroes themselves can do.
     dash      Jay, jump again in the air: a short flat burst. Breaks cracked stone, burns thorns.
     glide     Jac, jump again in the air and hold: a bubble that falls slowly.
     hop       one hero stands still, the other jumps from the same spot: a steam-powered leap.
     bubble    a fallen hero floats to the partner and is back at a touch.
   Only rooms with `powers: true` switch any of this on. Pure rules: no drawing, no sound and no
   randomness, so replays, both phones and the Node verifier all agree. Whatever should be seen or
   heard goes through level.cue(name, x, y, info), which season5-view.js turns into sparks and sound.
   Player.update() asks power() first; true means the hero has already been moved this step.
   ========================================================================= */
const POWERS = {
  LATE: 0.05,                                                // s: a jump this long after the edge still counts, on top of the old 0.09
  EDGE: { LIFT: 10, SLIP: 9 },                               // px a hero may miss a ledge by and still stand on it; px a head may clip a corner and slip past
  BUFFER: 0.12,                                              // s: a press this close to landing is still a jump
  DASH: { SPEED: 420, TIME: 0.16, LAST: 0.03, AGAIN: 0.35, EXIT: 205, LIP: 14, REACH: 7 },  // px/s, s, s shown of a dash heard of too late, s within which it is the same dash, px/s afterwards, px of ledge forgiven, px ahead it breaks stone
  GLIDE: { FALL: 90, MOVE: 150, TIME: 1.0, BRAKE: 1400, WIND: 2 }, // px/s, px/s, s per airtime (only falling counts), px/s² down to MOVE, pull of gusts
  HOP: { V: 860, COOLDOWN: 0.4, NEAR: 7, STILL: 25, HOLD: 0.5 },   // px/s, s, px of overlap forgiven, px/s that still counts as standing, s the leap cannot be cut short
  BUBBLE: { SPEED: 70, LONG: 2.2, MOST: 380, BOTH: 0.5, WAIT: 0.35, W: 48, H: 48, POP: 250, GRACE: 1.0, ROOM: 24 }, // px/s, s the whole way should take at most, px/s for that, s to restart, s before it can pop, px, px/s up on return, s safe from rocks, px beside the partner
  PARK: -400                                                 // px: where a bubbled hero's body waits, off the board
};

{
  const P = POWERS;
  const grow = (r, n) => ({ x: r.x - n, y: r.y - n, w: r.w + 2 * n, h: r.h + 2 * n });
  const guest = () => typeof window !== 'undefined' && !!window.NetCoop?.active && window.NetCoop.role === 'guest';
  const deadlyTo = (kind, liquid) => liquid === 'goo' || (kind === 'fire' ? liquid === 'water' : kind === 'water' ? liquid === 'lava' : !!liquid);

  const extend = Level.prototype.extend;
  Level.prototype.extend = function (def) {
    extend.call(this, def);
    this.powers = !!def.powers;
    if (!this.powers) return;
    this.hopCd = 0; this.falls = 0; this.saves = 0;
    for (const p of this.players) Object.assign(p, {
      dashT: 0, dashDir: 1, dashOk: true, dashes: 0, dashedAt: -9, dashHeard: 0, rang: 0, rangBell: -1, rangHeard: 0, grounded: false, hopAir: false, tossed: 0, gliding: false, glideT: P.GLIDE.TIME, touch: true, hops: 0, grace: 0,
      ride: null, rideR: 0, rideCd: 0, left: null, leftT: 0, offX: 0, offY: 0,     // what carries the hero: a vine, balloon Pip, ...
      bubbled: false, bubX: 0, bubY: 0, bubT: 0, bubV: 0
    });
  };

  Object.assign(Level.prototype, {
    cue() { },
    guestSide() { return guest(); },
    mate(p) { return p === this.fire ? this.water : this.fire; },
    // Would `m` fit at x, y?
    roomAt(m, x, y) {
      for (let ty = Math.floor((y + .5) / T); ty <= Math.floor((y + m.h - .5) / T); ty++) for (let tx = Math.floor((x + .5) / T); tx <= Math.floor((x + m.w - .5) / T); tx++) if (this.solid(tx, ty)) return false;
      const r = { x: x + .5, y: y + .5, w: m.w - 1, h: m.h - 1 };
      return !this.solidsFor(m).some(s => overlap(r, s));
    },
    // The first surface within `dist` below `feet` for a body at x: { y, bad } or null. `bad`: a deadly pool comes first.
    footing(m, x, feet, dist) {
      const x0 = Math.floor((x + 2) / T), x1 = Math.floor((x + m.w - 2) / T);
      let y = Infinity;
      for (let ty = Math.ceil((feet - 1) / T); ty * T <= feet + dist && y === Infinity; ty++) for (let tx = x0; tx <= x1; tx++) if (this.solid(tx, ty)) y = ty * T;
      for (const s of this.solidsFor(m)) if (s.y >= feet - 2 && s.y <= feet + dist && s.y < y && x + m.w - 2 > s.x && x + 2 < s.x + s.w) y = s.y;
      if (y === Infinity) return null;
      let bad = false;
      for (let ty = Math.floor((feet - 1) / T); ty <= Math.floor((y - 1) / T); ty++) for (let tx = x0; tx <= x1; tx++) if (deadlyTo(m.kind, this.liquidAt(tx, ty))) bad = true;
      return { y, bad };
    },
    // Is this press an early jump rather than a power? Follow the fall for BUFFER seconds.
    landsSoon(p) {
      let vy = p.vy, y = p.y, x = p.x;
      for (let i = 0; i < 6; i++) {
        const dt = P.BUFFER / 6, feet = y + p.h; vy = Math.min(MAX_FALL, vy + GRAV * dt); y += vy * dt; x += p.vx * dt;
        if (vy <= 0) continue;
        if (this.jellies?.some(j => feet <= j.y + 3 && y + p.h >= j.y && x + p.w > j.x - 6 && x < j.x + j.w + 6)) return true;
        const f = this.footing(p, x, feet, y + p.h - feet); if (f) return !f.bad;
      }
      return false;
    }
  });

  Object.assign(Player.prototype, {
    // Online, each phone moves its own hero. The other one follows what its phone reports.
    far() { return typeof window !== 'undefined' && !!window.NetCoop?.puppet?.(this); },
    // Ground, vine, jelly or partner: both air powers are whole again.
    refresh() { this.dashOk = true; this.glideT = P.GLIDE.TIME; },
    power(level, dt, c) {
      if (this.sprung < 0) this.sprung = 0;
      if (this.grace > 0) this.grace -= dt;
      if (this.tossed > 0) this.tossed -= dt;
      if (this.rideCd > 0) this.rideCd -= dt;
      if (this.leftT > 0) this.leftT -= dt;
      const dir = (c.r ? 1 : 0) - (c.l ? 1 : 0), far = this.far();
      if (this.ride) { this.onGround = false; this.standing = null; this.coyote = 0; this.jumpBuf = 0; this.idle = 0; level[this.ride.carry](this, dt, c, dir, far); return true; }
      if (this.gravDir < 0) return false;
      const mate = level.mate(this), touch = !mate.dead && overlap(grow(this, P.HOP.NEAR), mate);
      // Walking off an edge: a moment longer for the jump, or a late press would already be a dash.
      if (!this.onGround && this.grounded && this.vy >= 0) this.coyote += P.LATE;
      this.grounded = this.onGround;
      if (this.onGround) this.hopAir = false;
      if (this.onGround || (touch && !this.touch)) this.refresh();
      this.touch = touch;
      const jumps = this.onGround || this.coyote - dt > 0;
      if (!far && jumps && (c.jp || this.jumpBuf - dt > 0) && touch && level.hopCd <= 0 && mate.onGround && Math.abs(mate.vx) < P.HOP.STILL && Math.abs(mate.y + mate.h - this.y - this.h) < T / 2) {
        c.jp = false; this.steamHop(level);
      } else if (!far && c.jp && !jumps && !(this.tossed > 0) && !level.landsSoon(this)) { // right after a bounce a press only means: higher!
        c.jp = false; this.airPower(level, dir); }
      if (this.dashT > 0) { this.dashStep(level, dt); return true; }
      if (this.gliding && (!c.j || this.glideT <= 0 || this.onGround)) { this.gliding = false; level.cue(this.glideT <= 0 ? 'glideOut' : 'glideEnd', this.x + this.w / 2, this.y + this.h / 2, this); }
      if (this.gliding) { this.glideStep(level, dt, dir); return true; }
      return false;
    },
    steamHop(level) {
      this.vy = -P.HOP.V; this.sprung = P.HOP.HOLD; this.onGround = false; this.standing = null; this.coyote = 0; this.jumpBuf = 0;
      this.stretch = 1; this.hops++; this.hopAir = true; this.grounded = false; level.hopCd = P.HOP.COOLDOWN; level.mate(this).squash = 1;
      level.cue('hop', this.x + this.w / 2, this.y + this.h, this);
    },
    airPower(level, dir) {
      if (this.kind === 'fire') {
        if (!this.dashOk || this.dashT > 0) return;
        this.dashOk = false; this.dashes++; this.dashedAt = level.time; this.dashT = P.DASH.TIME; this.dashDir = this.face = dir || this.face; this.idle = 0; this.cannonLock = 0;
        level.cue('dash', this.x + this.w / 2, this.y + this.h / 2, this);
      } else if (this.glideT > 0) { this.gliding = true; this.stretch = Math.max(this.stretch, .5); level.cue('glide', this.x + this.w / 2, this.y + this.h / 2, this); }
    },
    dashStep(level, dt) {
      const D = P.DASH, d = this.dashDir, step = d * D.SPEED * dt;
      this.dashT -= dt; this.vx = d * D.SPEED; this.vy = 0; this.vcap = MOVE; this.coyote = 0; this.face = d; this.jumpBuf -= dt;
      level.dashInto?.({ x: d > 0 ? this.x + this.w - 6 : this.x + 6 - D.REACH - Math.abs(step), y: this.y + 2, w: D.REACH + Math.abs(step), h: this.h - 4 });
      // Clipping a corner slides the hero over it instead of stopping the dash dead.
      if (!level.roomAt(this, this.x + step, this.y)) for (let k = 1; k <= D.LIP; k++) {
        const up = [-k, k].find(n => level.roomAt(this, this.x, this.y + n) && level.roomAt(this, this.x + step, this.y + n));
        if (up) { this.y += up + Math.sign(up) * .5; break; } // roomAt forgives half a pixel, moving does not
      }
      this.travel(level, dt);
      if (this.onGround || this.vx === 0) this.dashT = 0;
      if (this.dashT <= 0) { this.dashT = 0; if (this.vx) this.vx = d * D.EXIT; }
    },
    glideStep(level, dt, dir) {
      const G = P.GLIDE;
      if (dir) { this.vx += dir * ACCEL * dt; this.face = dir; this.idle = 0; }
      else { const f = FRICTION * dt; this.vx = Math.abs(this.vx) <= f ? 0 : this.vx - Math.sign(this.vx) * f; }
      const fast = Math.abs(this.vx);
      if (fast > G.MOVE) this.vx = Math.sign(this.vx) * Math.max(G.MOVE, fast - (ACCEL * (dir ? 1 : 0) + G.BRAKE) * dt);
      this.vcap = MOVE; this.coyote = 0; this.jumpBuf -= dt;
      this.vy = Math.min(G.FALL, this.vy + GRAV * dt);
      if (this.vy > 0) this.glideT -= dt;
      this.travel(level, dt);
    },
    // Leave whatever carries the hero.
    letGo(vx, vy) {
      const r = this.ride; if (!r) return;
      this.ride = null; if (r.hero === this) r.hero = null;
      this.vx = vx; this.vy = vy; this.vcap = Math.max(MOVE, Math.abs(vx)); this.sprung = .4; this.stretch = 1; this.refresh();
    },

    /* ---- online co-op: what this phone's hero is doing, beyond position and speed ---- */
    packPower(level) {
      const s = this.ride, swing = !!s && s.a !== undefined;
      return [+Math.max(0, this.dashT).toFixed(2), this.dashDir, this.gliding ? 1 : 0, this.hops, s ? level.rides.indexOf(s) : -1, swing ? +s.a.toFixed(3) : 0, swing ? +s.v.toFixed(3) : 0, Math.round(this.rideR)];
    },
    // A dash that something stopped at once (a bell, a wall) can begin and end between two messages: only the count tells.
    missedDash(v, level) { return !(v[0] > 0) && v[10] > this.dashHeard && level.time - this.dashedAt > P.DASH.AGAIN; },
    takePower(v, level) {
      if (!Array.isArray(v) || v.length < 8 || !v.every(Number.isFinite) || this.dead) return;
      const [sent, dir, glide, hops, ride, a, w, r, , , dashes, rang, bell] = v, cx = this.x + this.w / 2, cy = this.y + this.h / 2;
      const missed = this.missedDash(v, level), dash = missed ? P.DASH.LAST : sent; if (dashes >= 0) this.dashHeard = dashes;
      if (dash > 0 && !(this.dashT > 0) && (this.dashOk || missed)) { this.dashOk = false; this.dashedAt = level.time; level.cue('dash', cx, cy, this); }
      if (dash > 0) { this.dashT = Math.min(dash, P.DASH.TIME); this.dashDir = dir < 0 ? -1 : 1; } else this.dashT = 0;
      // The phone that moves the hero knows best which bell it rammed: the same bell hangs a little differently here.
      if (rang >= 0) { if (rang > this.rangHeard) level.heardBell?.(this, level.bells?.[bell]); this.rangHeard = rang; }
      if (!!glide !== this.gliding) { this.gliding = !!glide; level.cue(glide ? 'glide' : 'glideEnd', cx, cy, this); }
      if (hops > this.hops) { this.hops = hops; this.hopAir = true; level.mate(this).squash = 1; level.cue('hop', cx, this.y + this.h, this); }
      const s = level.rides?.[ride];
      if (this.ride && this.ride !== s) { if (this.ride.hero === this) this.ride.hero = null; this.ride = null; }
      if (s && (!s.hero || s.hero === this)) {
        if (this.ride !== s) this.offX = this.offY = 0;
        this.ride = s; s.hero = this;
        if (s.a !== undefined) { s.a = clamp(a, -1.4, 1.4); s.v = clamp(w, -12, 12); this.rideR = clamp(r, 0, s.len); }
      }
    }
  });

  /* ---- kind edges: in the air, a ledge missed by a few pixels is caught, a corner over the head is slipped past ---- */
  const travel = Player.prototype.travel;
  Player.prototype.travel = function (level, dt) {
    if (level.powers && !this.onGround && !this.ride && this.gravDir > 0 && !this.far()) {
      const dx = this.vx && this.vx * dt + Math.sign(this.vx) * .6, dy = this.vy * dt - (this.vy < 0 ? .6 : 0); // roomAt forgives half a pixel, moving does not
      if (dy < 0 && !level.roomAt(this, this.x, this.y + dy)) {
        for (let k = 1; k <= P.EDGE.SLIP; k++) { const n = [k, -k].find(n => n * this.vx >= 0 && level.roomAt(this, this.x + n, this.y) && level.roomAt(this, this.x + n, this.y + dy)); if (n) { this.x += n + Math.sign(n) * .5; break; } }
      } else if (dx && this.vy > -120 && !level.roomAt(this, this.x + dx, this.y)) {
        for (let k = 1; k <= P.EDGE.LIFT; k++) if (level.roomAt(this, this.x + dx, this.y - k)) { if (level.roomAt(this, this.x, this.y - k)) { this.y -= k + .5; this.vy = Math.max(0, this.vy); } break; }
      }
    }
    travel.call(this, level, dt);
  };

  /* ---- bubble rescue ---- */
  const kill = Level.prototype.kill;
  Level.prototype.kill = function (p, cause) {
    if (this.powers && (p.dead || (p.grace > 0 && cause === 'rock'))) return;
    kill.call(this, p, cause);
    if (this.powers && p.dead) this.bubbleUp(p); // an assist may have put the hero back instead
  };
  Object.assign(Level.prototype, {
    bubbleUp(p) {
      const mate = this.mate(p);
      if (p.ride) { if (p.ride.hero === p) p.ride.hero = null; p.ride = null; }
      this.falls++;
      Object.assign(p, { dead: true, bubbled: true, bubT: 0, bubV: 0, bubX: clamp(p.x + p.w / 2, T, W - T), bubY: clamp(p.y + p.h / 2, T, H - T), dashT: 0, gliding: false, vx: 0, vy: 0, onGround: false, standing: null, cannon: null, x: P.PARK, y: P.PARK });
      this.dying = mate.dead ? P.BUBBLE.BOTH : 0;
      this.cue(mate.dead ? 'bothDown' : 'bubble', p.bubX, p.bubY, p);
      // Solo: the hero still standing takes over.
      if (!mate.dead && Game.solo && Game.level === this && Game.active === p.kind) Game.active = mate.kind;
    },
    // Dropping from here, would this hero come down on something that does not hurt?
    safeDrop(p, x, y) { const f = this.footing(p, x, y + p.h, 9 * T); return !!f && !f.bad; },
    rescueSpot(p, mate) {
      for (const dx of [-mate.face, mate.face, 0]) {
        const x = mate.x + dx * P.BUBBLE.ROOM, y = mate.y + mate.h - p.h;
        if (this.roomAt(p, x, y) && this.safeDrop(p, x, y)) return { x, y };
      }
      return null;
    },
    rescue(p, at) {
      const B = P.BUBBLE;
      Object.assign(p, { dead: false, bubbled: false, x: at.x, y: at.y, vx: 0, vy: -B.POP, onGround: false, standing: null, coyote: 0, jumpBuf: 0, sprung: .2, grace: B.GRACE, stretch: 1, rideCd: .3, touch: true, gravDir: 1, trailT: 0 });
      p.refresh(); this.saves++;
      this.cue('rescue', p.x + p.w / 2, p.y + p.h / 2, p);
    },
    updateBubbles(dt) {
      const B = P.BUBBLE;
      if (this.hopCd > 0) this.hopCd -= dt;
      for (const p of this.players) {
        if (!p.bubbled) continue;
        const mate = this.mate(p); if (mate.dead) continue;
        p.bubT += dt;
        const dx = mate.x + mate.w / 2 - p.bubX, dy = mate.y + mate.h / 2 - p.bubY, d = Math.hypot(dx, dy), step = Math.min(d, (p.bubV = Math.max(p.bubV, B.SPEED, Math.min(B.MOST, d / B.LONG))) * dt); // far away it hurries
        if (d > 1) { p.bubX += dx / d * step; p.bubY += dy / d * step; }
        if (guest() || p.bubT < B.WAIT || !overlap(mate, { x: p.bubX - B.W / 2, y: p.bubY - B.H / 2, w: B.W, h: B.H })) continue;
        const at = this.rescueSpot(p, mate); if (at) this.rescue(p, at);
      }
    }
  });

  const update = Level.prototype.update;
  Level.prototype.update = function (dt) {
    const live = this.powers && !this.done && this.dying <= 0;
    update.call(this, dt);
    if (live && !this.done && this.dying <= 0 && (Game.level === this || this.replay)) this.updateBubbles(dt);
  };
}
