'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: what lives in the rooms. Realm I, Hatchling Hollow:
     jelly    a mushroom cap one tile above the floor. Whatever lands on it flies back up.
     vine     a true pendulum. Touching its lower part grabs it, left/right pump, jump lets go.
     pip      the baby dragon. Follows the nearer hero, hops, waits at a drop, weighs down buttons.
     snack    fire: Pip breathes flame for 2 s. dew: Pip floats like a balloon and carries one hero.
     crack    cracked stone. A dash or the boulder breaks it; with an id it is a switch as well.
     egg      the golden egg, one per room, never needed to finish.
     roll     a rolling egg (push it on by touching it) or a deadly boulder on a fixed path.
   Pure rules, no drawing and no sound: what should be seen or heard goes out through level.cue().
   Realms II to IV add a block each: read the entity in `build`, step it in `updateHollow`, add its
   state to packTale/applyTale, and give anything that carries a hero a `carry` method (see rideVine).
   ========================================================================= */
const HOLLOW = {
  CRACK: 'C',
  JELLY: { GAIN: 1.1, MIN: 640, MAX: 880, EDGE: 6, HOLD: 0.5 },        // landing speed back up, px/s, px of cap forgiven, s the bounce cannot be cut short
  VINE: { GRIP: 0.4, PUMP: 440, UP: 380, FAR: 430, LIFT: 180, MAX: 1.05, DRAG: 0.25, REST: 0.9, AGAIN: 0.35, REACH: 6, WALL: 0.35 }, // grabs below 40% of its length, px/s², px/s up on letting go, most px/s the swing adds sideways / upward, rad, slowing per s (held / empty), s before a new grab, px, bounce off a wall
  PIP: {
    W: 24, H: 28, RUN: 165, HURRY: 205, ACCEL: 1500, FAR: 54, NEAR: 30, SWITCH: 40, HOP: 3, DROP: 3, // px, px/s, px/s², px at which it sets off / stops, tiles up, tiles down
    PATIENCE: 4, FLUTTER: 120, SNIFF: 1.6, FLAME: 2, FLAME_LEN: 3, BALLOON: 6, RISE: 70, STEER: 40, DRIFT: 45, CATCH: 7, AGAIN: 0.9, HATCH: 1.1 // s, px/s, tiles, s, tiles, s, px/s, px/s, px/s, px, s before the same hero can hold on again, s
  },
  ROLL: { SPEED: 75, EGG: 21, BOULDER: 32, FALL: 330, SLOPE: 1.35, CLIMB: 0.7, PUSH: 1, REST: 1.1 } // px/s, px radius, px/s down steep parts, factors, extra speed when pushed, s before it tries again
};

// Each realm file lists its rooms with their number (1 to 60). A room's place in the season is fixed by
// that number, so a save stays right while the rooms in between are still being built.
const SEASON5_LEVELS = [];
for (const pack of [typeof SEASON5_REALM1 !== 'undefined' && SEASON5_REALM1, typeof SEASON5_REALM2 !== 'undefined' && SEASON5_REALM2, typeof SEASON5_REALM3 !== 'undefined' && SEASON5_REALM3, typeof SEASON5_REALM4 !== 'undefined' && SEASON5_REALM4]) {
  for (const def of pack || []) SEASON5_LEVELS[def.no - 1] = def;
}

{
  const K = HOLLOW, V = K.VINE, B = K.PIP, R = K.ROLL;
  const grow = (r, n) => ({ x: r.x - n, y: r.y - n, w: r.w + 2 * n, h: r.h + 2 * n });
  const cell = (x, y, w = 1, h = 1) => ({ x: x * T, y: y * T, w: w * T, h: h * T });
  const toward = (v, goal, step) => v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step);
  const midX = b => b.x + b.w / 2, midY = b => b.y + b.h / 2;

  const build = {
    jelly(e, lv) { lv.jellies.push({ x: e.x * T, y: e.y * T, w: (e.w || 2) * T, h: T, dip: 0 }); },
    vine(e, lv) { const v = { carry: 'rideVine', x: e.x * T + T / 2, y: e.y * T, len: e.len * T, a: 0, v: 0, hero: null }; lv.swings.push(v); lv.rides.push(v); },
    pip(e, lv) {
      const p = { carry: 'ridePip', kind: 'pip', isPip: true, egg: !!e.egg, x: e.x * T + (T - B.W) / 2, y: (e.y + 1) * T - B.H, w: B.W, h: B.H, vx: 0, vy: 0, gravDir: 1, face: 1, onGround: false,
        on: null, onX: 0, onY: 0, going: false, leap: 0, waiting: false, waitT: 0, flutter: false, idle: 0, column: 0, target: null, flame: 0, balloon: 0, hatch: 0, munch: 0, pop: 0, steer: 0, hero: null, home: null, homeT: 0 };
      p.home = { x: p.x, y: p.y };
      lv.pips.push(p); lv.rides.push(p); if (!p.egg) lv.walkers.push(p);
    },
    snack(e, lv) { lv.snacks.push({ x: e.x * T + T / 2, y: e.y * T + T / 2, kind: e.kind === 'dew' ? 'dew' : 'fire', back: e.back || 6, left: 0 }); },
    crack(e, lv) {
      const c = { ...cell(e.x, e.y, e.w || 1, e.h || 1), tx: e.x, ty: e.y, tw: e.w || 1, th: e.h || 1, id: e.id || null, on: false };
      for (let y = e.y; y < e.y + c.th; y++) for (let x = e.x; x < e.x + c.tw; x++) lv.grid[y][x] = K.CRACK;
      lv.cracks.push(c); if (c.id) lv.sources.push(c);
    },
    egg(e, lv) { lv.goldenEggs.push({ x: e.x * T + T / 2, y: e.y * T + T / 2, got: false }); },
    roll(e, lv) {
      const boulder = e.kind === 'boulder', rad = boulder ? R.BOULDER : R.EGG;
      const pts = e.path.map(p => ({ x: p.x * T + T / 2, y: (p.y + 1) * T - rad })), legs = [];
      let total = 0;
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], len = Math.hypot(b.x - a.x, b.y - a.y); legs.push({ a, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len, from: total, len }); total += len; }
      const r = { boulder, rad, legs, total, speed: e.speed || R.SPEED, start: e.start || null, id: e.id || null, going: boulder && !e.start, s: 0, v: 0, push: 0, rest: 0, stuck: false, on: false, x: pts[0].x, y: pts[0].y };
      lv.rolls.push(r); if (r.id) lv.sources.push(r);
    }
  };

  const extend = Level.prototype.extend;
  Level.prototype.extend = function (def) {
    extend.call(this, def);
    this.jellies = []; this.swings = []; this.pips = []; this.snacks = []; this.cracks = []; this.goldenEggs = []; this.rolls = [];
    this.rides = []; // everything that can carry a hero, in a fixed order both phones share
    for (const e of def.ents) build[e.t]?.(e, this);
    this.hollow = !!(this.jellies.length || this.rides.length || this.snacks.length || this.cracks.length || this.goldenEggs.length || this.rolls.length);
  };

  const solid = Level.prototype.solid;
  Level.prototype.solid = function (x, y) {
    return !!this.cracks?.length && x >= 0 && x < COLS && y >= 0 && y < ROWS && this.grid[y][x] === K.CRACK || solid.call(this, x, y);
  };

  const update = Level.prototype.update;
  Level.prototype.update = function (dt) {
    const live = this.hollow && !this.done && this.dying <= 0;
    update.call(this, dt);
    if (live && !this.done && this.dying <= 0 && (Game.level === this || this.replay)) this.updateHollow(dt);
  };

  Object.assign(Level.prototype, {
    updateHollow(dt) {
      this.updateVines(dt);
      for (const r of this.rolls) this.updateRoll(r, dt);
      for (const p of this.pips) this.updatePip(p, dt);
      for (const s of this.snacks) if (s.left > 0) { s.left = Math.max(0, s.left - dt); if (!s.left) this.cue('snackBack', s.x, s.y, s); }
      this.bounceJellies(dt);
      for (const g of this.goldenEggs) if (!g.got && this.players.some(p => !p.dead && overlap(p, { x: g.x - 15, y: g.y - 17, w: 30, h: 34 }))) { g.got = true; this.cue('golden', g.x, g.y, g); }
    },

    /* ---- mushrooms ---- */
    bounceJellies(dt) {
      for (const j of this.jellies) {
        j.dip = Math.max(0, j.dip - dt * 3);
        for (const m of [...this.players, ...this.boxes, ...this.pips]) {
          const feet = m.y + m.h, reach = m.isBox ? 0 : K.JELLY.EDGE;
          if (m.dead || m.egg || m.ride || m.hero || m.vy <= 0 || feet < j.y || feet > j.y + 14 || m.x + m.w <= j.x - reach || m.x >= j.x + j.w + reach) continue;
          m.y = j.y - m.h; m.vy = -clamp(m.vy * K.JELLY.GAIN, K.JELLY.MIN, K.JELLY.MAX); m.onGround = false; j.dip = 1;
          if (m.refresh) { m.refresh(); m.sprung = K.JELLY.HOLD; m.stretch = 1; m.coyote = 0; m.jumpBuf = 0; m.gliding = false; m.dashT = 0; m.standing = null; }
          else if (m.isPip) m.leap = 0;
          this.cue('jelly', midX(m), j.y, m);
        }
      }
    },

    /* ---- vines ---- */
    swing(v, dt, push, drag) {
      v.v += (-GRAV / v.len * Math.sin(v.a) + push / v.len * Math.cos(v.a)) * dt; v.v *= 1 - drag * dt; v.a += v.v * dt;
      if (Math.abs(v.a) > V.MAX) { v.a = Math.sign(v.a) * V.MAX; if (v.v * v.a > 0) v.v = 0; }
    },
    grip(v, r) { return { x: v.x + Math.sin(v.a) * r, y: v.y + Math.cos(v.a) * r }; },
    updateVines(dt) {
      for (const v of this.swings) {
        if (v.hero) continue;
        this.swing(v, dt, 0, V.REST);
        for (const p of this.players) {
          if (v.hero || p.dead || p.ride || p.rideCd > 0 || p.onGround || p.far()) continue;
          const reach = grow(p, V.REACH); let held = 0;
          for (let r = v.len * V.GRIP; r <= v.len; r += 6) { const q = this.grip(v, r); if (q.x > reach.x && q.x < reach.x + reach.w && q.y > reach.y && q.y < reach.y + reach.h && (!held || Math.abs(q.y - p.y - 8) < Math.abs(this.grip(v, held).y - p.y - 8))) held = r; }
          if (held) this.grabVine(p, v, held);
        }
      }
    },
    grabVine(p, v, r) {
      const at = this.grip(v, r), c = Math.cos(v.a), s = Math.sin(v.a);
      v.v = clamp((p.vx * c - p.vy * s) / r, -5, 5); // the hero's speed along the swing is carried over
      Object.assign(p, { ride: v, rideR: r, offX: midX(p) - at.x, offY: p.y + 8 - at.y, dashT: 0, gliding: false, onGround: false, standing: null, cannonLock: 0 });
      v.hero = p; p.refresh(); this.cue('grab', at.x, at.y, p);
    },
    rideVine(p, dt, c, dir, far) {
      const v = p.ride, r = p.rideR;
      if (!far && c.jp) {
        c.jp = false; p.rideCd = V.AGAIN;
        p.letGo(clamp(v.v * r * Math.cos(v.a), -V.FAR, V.FAR), clamp(-v.v * r * Math.sin(v.a), -V.LIFT, V.LIFT) - V.UP);
        this.cue('letGo', midX(p), p.y, p); return;
      }
      const a = v.a;
      this.swing(v, dt, far ? 0 : dir * V.PUMP, V.DRAG);
      if (dir) p.face = dir;
      const ease = Math.max(0, 1 - dt * 12), put = (ox, oy) => { const q = this.grip(v, r); return { x: q.x + ox - p.w / 2, y: q.y + oy - 8 }; };
      let at = put(p.offX * ease, p.offY * ease);
      if (this.roomAt(p, at.x, at.y)) { p.offX *= ease; p.offY *= ease; }
      else {
        at = put(p.offX, p.offY);
        if (!this.roomAt(p, at.x, at.y)) { // swung into a wall: bounce back off it
          v.a = a; v.v *= -V.WALL; at = put(p.offX, p.offY);
          if (!this.roomAt(p, at.x, at.y)) { p.rideCd = V.AGAIN; p.letGo(0, 0); return; }
        }
      }
      p.vx = v.v * r * Math.cos(v.a); p.vy = -v.v * r * Math.sin(v.a); p.x = at.x; p.y = at.y;
    },

    /* ---- cracked stone ---- */
    smash(c) { c.on = true; for (let y = c.ty; y < c.ty + c.th; y++) for (let x = c.tx; x < c.tx + c.tw; x++) this.grid[y][x] = '.'; this.cue('crack', midX(c), midY(c), c); },
    mend(c) { c.on = false; for (let y = c.ty; y < c.ty + c.th; y++) for (let x = c.tx; x < c.tx + c.tw; x++) this.grid[y][x] = K.CRACK; },
    smashIn(rect) { for (const c of this.cracks) if (!c.on && overlap(rect, c)) this.smash(c); },
    dashInto(rect) {
      this.smashIn(rect);
      for (const c of this.thorns || []) if (c.state === 0 && overlap(rect, cell(c.x, c.y))) this.ignite(c);
    },

    /* ---- Pip ---- */
    updatePip(p, dt) {
      p.pop = Math.max(0, p.pop - dt * 2); p.munch = Math.max(0, p.munch - dt); p.hatch = Math.max(0, p.hatch - dt);
      if (p.egg) { // riding in the rolling egg, or waiting for a touch
        const r = this.rolls.find(r => !r.boulder);
        if (r) { p.x = r.x - p.w / 2; p.y = r.y + r.rad - p.h; if (r.on) this.hatchPip(p); }
        else if (this.players.some(h => !h.dead && overlap(h, grow(p, 4)))) this.hatchPip(p);
        return;
      }
      if (p.on) { // the lift or bridge it stands on has moved
        const s = p.on; if (this.restingOn(p, { x: p.onX, y: p.onY, w: s.w })) { this.moveX(p, s.x - p.onX); this.moveY(p, s.y - p.onY); if (s.y < p.onY) p.y = Math.min(p.y, s.y - p.h); }
      }
      if (p.flame > 0) this.breathe(p, dt);
      if (p.balloon > 0) { this.floatPip(p, dt); return; }
      const near = this.pickHero(p), snack = this.sniff(p, near);
      const dx = snack ? snack.x - midX(p) : near ? midX(near) - midX(p) : 0;
      p.going = snack ? Math.abs(dx) > 4 : Math.abs(dx) > (p.going ? B.NEAR : B.FAR);
      if (p.hatch > 0) p.going = false;
      const dir = p.going ? Math.sign(dx) : 0;
      p.waiting = false;
      if (p.onGround) { p.leap = 0; p.flutter = false; if (dir) { p.face = dir; this.stepPip(p, dir, near, dt); } else p.waitT = 0; }
      const goal = p.leap || (p.onGround ? (p.waiting ? 0 : dir * (Math.abs(dx) > 5 * T ? B.HURRY : B.RUN)) : dir * B.RUN);
      p.vx = p.leap ? goal : toward(p.vx, goal, B.ACCEL * (goal ? 1 : 1.6) * dt);
      p.idle = p.onGround && Math.abs(p.vx) < 5 ? p.idle + dt : 0;
      if (this.moveX(p, p.vx * dt)) { p.vx = 0; }
      p.vy = Math.min(p.flutter ? B.FLUTTER : MAX_FALL, p.vy + GRAV * dt);
      const fell = p.vy, hit = this.moveY(p, p.vy * dt), was = p.onGround;
      p.onGround = !!hit && fell > 0; p.on = p.onGround && hit !== 'tile' ? hit : null;
      if (p.on) { p.onX = p.on.x; p.onY = p.on.y; }
      if (hit) p.vy = 0;
      if (p.onGround && !was && fell > 250) this.cue('pipLand', midX(p), p.y + p.h, p);
      const wet = this.liquidAt(Math.floor(midX(p) / T), Math.floor((p.y + p.h - 4) / T));
      if (wet || p.y > H || !this.roomAt(p, p.x, p.y)) { this.popPip(p); return; }
      if (p.onGround && !p.on && (p.homeT += dt) > .3) { p.homeT = 0; p.home = { x: p.x, y: p.y }; }
      this.feedPip(p);
    },
    pickHero(p) {
      const far = h => Math.hypot(midX(h) - midX(p), midY(h) - midY(p));
      if (p.target?.dead) p.target = null;
      for (const h of this.players) if (!h.dead && h !== p.target && (!p.target || far(h) + B.SWITCH < far(p.target))) p.target = h;
      return p.target;
    },
    // A ripe snack right beside Pip wins over the hero it is following.
    sniff(p, hero) {
      if (p.flame > 0 || !p.onGround) return null;
      return this.snacks.find(s => s.left <= 0 && Math.abs(s.y - midY(p)) < T * .7 && Math.abs(s.x - midX(p)) < B.SNIFF * T && hero && Math.abs(midX(hero) - s.x) < 2.5 * T) || null;
    },
    // On the ground and wanting to go `dir`: climb, step down, leap a gap, or wait.
    stepPip(p, dir, hero, dt) {
      const feet = p.y + p.h;
      if (!this.roomAt(p, p.x + dir * 4, p.y)) {
        for (let k = 1; k <= B.HOP; k++) {
          const y = p.y - k * T; if (!this.roomAt(p, p.x, y)) break;
          if (this.roomAt(p, p.x + dir * 8, y)) { this.hopPip(p, dir * B.RUN, Math.sqrt(2 * GRAV * (k * T + 12))); return; }
        }
        p.waiting = true; return;
      }
      const f = this.footing(p, p.x + dir * (p.w - 2), feet, B.DROP * T + 4);
      if (f && !f.bad && f.y - feet < 5) { p.waitT = 0; return; }
      const over = this.leapOver(p, dir);
      if (over && (!f || f.bad || !hero || hero.y + hero.h < f.y - 4)) { this.hopPip(p, over, 560); return; }
      if (f && !f.bad) { p.leap = dir * 90; p.waitT = 0; return; } // a small drop: it can hop back up
      p.waiting = true; p.waitT += dt; p.vx = 0;
      // Left behind above its friends for a while, it plucks up courage and flutters down.
      if (p.waitT > B.PATIENCE && hero && hero.y > feet) {
        const deep = this.footing(p, p.x + dir * (p.w - 2), feet, H);
        if (deep && !deep.bad) { p.flutter = true; p.waiting = p.onGround = false; p.waitT = 0; p.vy = -260; p.leap = dir * 110; this.cue('flutter', midX(p), p.y, p); }
      }
    },
    hopPip(p, vx, vy) { p.leap = vx; p.vy = -vy; p.onGround = false; p.waitT = 0; this.cue('pipHop', midX(p), p.y + p.h, p); },
    // The speed that carries Pip over the gap ahead, or 0 if there is no good landing.
    leapOver(p, dir) {
      const feet = p.y + p.h;
      for (const k of [1.6, 2, 2.5, 3, 3.5, 3.9, 4.2]) for (const up of [2, 1, 0]) {
        const x = p.x + dir * k * T, y = feet - up * T; if (!this.roomAt(p, x, y - p.h)) continue;
        const f = this.footing(p, x, y, (up + B.DROP) * T); if (!f || f.bad || f.y < y) break;
        const rise = feet - f.y, t = (560 + Math.sqrt(560 * 560 - 2 * GRAV * Math.max(-3 * T, rise))) / GRAV, v = k * T / t;
        if (v <= 235) return dir * v;
        break;
      }
      return 0;
    },
    popPip(p) {
      this.cue('pipPop', midX(p), midY(p), p);
      if (p.hero) p.hero.letGo(0, 0);
      Object.assign(p, { x: p.home.x, y: p.home.y, vx: 0, vy: 0, onGround: false, on: null, leap: 0, flutter: false, balloon: 0, pop: 1 });
      this.cue('pipBack', midX(p), midY(p), p);
    },
    hatchPip(p) { p.egg = false; p.hatch = B.HATCH; p.home = { x: p.x, y: p.y }; p.vy = -260; this.walkers.push(p); this.cue('hatch', midX(p), midY(p), p); },
    feedPip(p) {
      if (p.flame > 0 || p.balloon > 0) return;
      const s = this.snacks.find(s => s.left <= 0 && overlap(grow(p, 5), { x: s.x - 11, y: s.y - 11, w: 22, h: 24 })); if (!s) return;
      s.left = s.back; p.munch = .5;
      if (s.kind === 'fire') p.flame = B.FLAME; else { p.balloon = B.BALLOON; p.onGround = false; p.on = null; p.leap = 0; p.vx = p.vy = 0; p.column = s.x; }
      this.cue(s.kind === 'fire' ? 'flame' : 'balloon', midX(p), p.y, p);
    },
    // The stretch of air Pip's flame fills: up to three tiles ahead, as far as the first stone.
    flameRect(p) {
      const y = p.y + 2, h = p.h - 8, from = p.face > 0 ? p.x + p.w - 4 : p.x + 4; let len = 0;
      while (len < B.FLAME_LEN * T && !this.solid(Math.floor((from + p.face * len) / T), Math.floor((y + h / 2) / T))) len += 6;
      len = Math.min(len + 6, B.FLAME_LEN * T);
      return { x: p.face > 0 ? from : from - len, y, w: len, h };
    },
    breathe(p, dt) {
      p.flame = Math.max(0, p.flame - dt); if (!p.flame) this.cue('flameOut', midX(p), p.y, p);
      const r = this.flameRect(p);
      for (const b of this.braziers || []) if (!b.on && overlap(r, { x: b.x + 4, y: b.y + 2, w: T - 8, h: T - 2 })) this.setBrazier(b, true);
      for (const c of this.thorns || []) if (c.state === 0 && overlap(r, cell(c.x, c.y))) this.ignite(c);
      for (const b of this.iceblocks || []) if (!b.melted && overlap(r, b)) { b.heat += dt * 3; if (b.heat >= 1) { this.thaw(b); this.cue('thaw', midX(b), midY(b), b); } }
    },

    /* ---- balloon Pip ---- */
    ridePip(p, dt, c, dir, far) {
      const pip = p.ride; pip.steer = dir; if (dir) p.face = pip.face = dir;
      if (!far && c.jp) { c.jp = false; p.rideCd = B.AGAIN; p.letGo(dir * MOVE, -V.UP); this.cue('letGo', midX(p), p.y, p); }
    },
    floatPip(p, dt) {
      p.balloon = Math.max(0, p.balloon - dt);
      if (!p.balloon) { if (p.hero) { p.hero.rideCd = V.AGAIN; p.hero.letGo(p.hero.vx, 0); } p.flutter = true; this.cue('deflate', midX(p), midY(p), p); return; }
      let h = p.hero;
      if (!h) {
        h = this.players.find(h => !h.dead && !h.ride && h.rideCd <= 0 && !h.far() && overlap(h, grow(p, B.CATCH)));
        if (h) { Object.assign(h, { ride: p, dashT: 0, gliding: false, cannonLock: 0 }); p.hero = h; p.steer = 0; h.refresh(); this.cue('hold', midX(h), h.y, h); }
      }
      const top = h ? h.y + 8 - p.h : 0, lifting = h && p.y > top + 1; // first it climbs over the hero's head, then it takes the hero along
      this.moveY(p, -(lifting ? Math.min(230 * dt, p.y - top) : B.RISE * dt));
      const near = h ? null : this.pickHero(p), dx = near ? midX(near) - midX(p) : 0;
      const vx = h ? p.steer * B.STEER : Math.abs(dx) > 8 ? Math.sign(dx) * B.DRIFT : 0;
      // it always goes up right above the snack, whichever side it came from
      this.moveX(p, p.balloon > B.BALLOON - .4 ? clamp(p.column - midX(p), -90 * dt, 90 * dt) : vx * dt); p.vx = vx; p.vy = -B.RISE;
      if (!h) { if (vx) p.face = Math.sign(vx); return; }
      const tx = midX(p) - h.w / 2, ty = p.y + p.h - 8;
      this.moveX(h, clamp(tx - h.x, -260 * dt, 260 * dt));
      if (ty < h.y) this.moveY(h, Math.max(ty - h.y, -300 * dt));
      if (!lifting && Math.abs(tx - h.x) > 6) { const x = h.x + h.w / 2 - p.w / 2; if (this.roomAt(p, x, p.y)) p.x = x; } // the hero is held back by a wall
      if (!lifting && h.y - ty > 2) { const y = h.y + 8 - p.h; if (this.roomAt(p, p.x, y)) p.y = y; }               // ... or by a ceiling
      h.vx = vx; h.vy = -B.RISE; h.onGround = false; h.standing = null;
    },

    /* ---- rolling egg and boulder ---- */
    rollAt(r, s) { const leg = r.legs.find(l => s <= l.from + l.len) || r.legs[r.legs.length - 1], d = clamp(s - leg.from, 0, leg.len); return { x: leg.a.x + leg.dx * d, y: leg.a.y + leg.dy * d, leg }; },
    rollBlocked(r, at) {
      const n = r.rad - 4, body = { x: at.x - n, y: at.y - n, w: 2 * n, h: 2 * n, gravDir: 1, kind: 'roll' };
      if (!this.roomAt(body, body.x, body.y)) return true;
      if (Math.abs(at.leg.dy) > .05) return false;
      const probe = { x: at.x + Math.sign(at.leg.dx) * 6 - 5, y: at.y, w: 10, h: r.rad, gravDir: 1, kind: 'roll' };
      return !this.footing(probe, probe.x, at.y + r.rad - 2, 8);
    },
    updateRoll(r, dt) {
      if (r.on) return;
      const touch = this.players.filter(p => !p.dead && overlap(p, { x: r.x - r.rad - 3, y: r.y - r.rad - 3, w: 2 * r.rad + 6, h: 2 * r.rad + 6 }));
      if (!r.going && (r.start ? this.trigger(r.start) : touch.length)) { r.going = true; this.cue('rollStart', r.x, r.y, r); }
      if (!r.going) return;
      if (r.boulder) {
        for (const p of touch) if (Math.hypot(clamp(r.x, p.x, p.x + p.w) - r.x, clamp(r.y, p.y, p.y + p.h) - r.y) < r.rad - 4) { this.kill(p, 'rock'); if (this.dying > 0) return; }
        this.smashIn({ x: r.x - r.rad - 4, y: r.y - r.rad + 2, w: 2 * r.rad + 8, h: 2 * r.rad - 4 });
      } else if (touch.length && !r.rest) { if (r.push < .3) this.cue('push', r.x, r.y, r); r.push = R.PUSH; }
      r.push = Math.max(0, r.push - dt * 1.5); r.rest = Math.max(0, r.rest - dt);
      if (r.rest && r.v >= 0) { r.v = 0; return; }
      const leg = this.rollAt(r, r.s).leg, slope = leg.dy;
      const goal = slope > .8 ? R.FALL : r.speed * (1 + r.push * .9) * (slope > .2 ? R.SLOPE : slope < -.2 ? R.CLIMB : 1);
      r.v = toward(r.v, goal, (slope > .8 ? GRAV : 420) * dt);
      const s = clamp(r.s + r.v * dt, 0, r.total), at = this.rollAt(r, s);
      if (r.v > 0 && !r.boulder && this.rollBlocked(r, at)) { this.cue(r.stuck ? 'wobble' : 'bonk', r.x, r.y, r); r.stuck = true; r.rest = R.REST; r.v = r.s > 8 ? -70 : 0; r.push = 0; return; }
      if (r.v > 0 && s > (r.stuckAt || 0) + 12) r.stuck = false;
      if (!r.stuck) r.stuckAt = s;
      r.s = s; r.x = at.x; r.y = at.y;
      if (s >= r.total) { r.on = true; r.v = 0; this.cue('arrive', r.x, r.y, r); }
    },

    /* ---- online co-op: the host's word on everything above, compact ---- */
    packTale() {
      if (!this.powers) return undefined;
      const n = v => Math.round(v), bits = a => a.map(v => v ? 1 : 0).join(''), who = h => h ? (h.kind === 'fire' ? 1 : 2) : 0;
      return [
        this.players.map(p => [p.bubbled ? 1 : 0, n(p.bubX), n(p.bubY)]), this.falls, this.saves,
        this.swings.map(v => [+v.a.toFixed(3), +v.v.toFixed(3), who(v.hero)]),
        this.pips.map(p => [p.egg ? 1 : 0, n(p.x), n(p.y), n(p.vx), n(p.vy), p.face, +p.flame.toFixed(1), +p.balloon.toFixed(1), who(p.hero)]),
        this.snacks.map(s => +s.left.toFixed(1)), bits(this.cracks.map(c => c.on)),
        this.rolls.map(r => [n(r.s), n(r.v), r.going ? 1 : 0, r.on ? 1 : 0]), bits(this.goldenEggs.map(g => g.got))
      ];
    },
    applyTale(s, mine, at) { // mine: the hero this phone moves; at: where the host has both heroes
      const me = this.players.indexOf(mine) + 1;
      if (!this.powers || !Array.isArray(s) || s.length < 9) return;
      const [heroes, falls, saves, vines, pips, snacks, cracks, rolls, eggs] = s, kinds = [null, 'fire', 'water'];
      // Falls and rescues are the host's to decide; an older snapshot must not undo a newer one.
      if (falls >= this.falls && saves >= this.saves) {
        this.players.forEach((p, i) => {
          const [down, x, y] = heroes[i];
          if (down && !p.bubbled) { const d = this.deaths; this.bubbleUp(p); this.deaths = d; }
          else if (!down && p.bubbled) this.rescue(p, at ? { x: at[i][0], y: at[i][1] } : this.rescueSpot(p, this.mate(p)) || { x: p.bubX - p.w / 2, y: p.bubY - p.h / 2 });
          if (down) { p.bubX = lerp(p.bubX, x, .3); p.bubY = lerp(p.bubY, y, .3); }
        });
        this.falls = falls; this.saves = saves;
        if (this.dying > 0 && this.players.some(p => !p.dead)) this.dying = 0; // one was saved just before the other fell
      }
      // Both reached for the same vine or Pip: the host's hero has it.
      for (const [list, told] of [[this.swings, vines], [this.pips, pips]]) list.forEach((v, i) => { const who = told[i]?.[told[i].length - 1]; if (me && v.hero === mine && who && who !== me) mine.letGo(mine.vx, 0); });
      this.swings.forEach((v, i) => { if (!vines[i] || (mine && v.hero === mine)) return; const [a, w] = vines[i]; if (Math.abs(a - v.a) > .06) { v.a = lerp(v.a, a, .5); v.v = w; } });
      this.pips.forEach((p, i) => {
        if (!pips[i]) return;
        const [egg, x, y, vx, vy, face, flame, balloon, who] = pips[i];
        if (p.egg && !egg) this.hatchPip(p);
        if (Math.abs(flame - p.flame) > .5) { if (flame && !p.flame) this.cue('flame', midX(p), p.y, p); p.flame = flame; }
        if (Math.abs(balloon - p.balloon) > .5) { if (balloon && !p.balloon) this.cue('balloon', midX(p), p.y, p); if (!balloon && p.hero) p.hero.letGo(p.hero.vx, 0); p.balloon = balloon; }
        if (p.hero && p.hero !== mine && p.hero.kind !== kinds[who]) { p.hero.ride = null; p.hero = null; }
        const off = Math.hypot(x - p.x, y - p.y);
        if (mine && p.hero === mine && off < 2 * T) { // in my own hands it moves with me; any difference is eased out, for both of us
          const sx = clamp((x - p.x) * .15, -6, 6), sy = clamp((y - p.y) * .15, -6, 6);
          if (who === me && off > 6 && this.roomAt(p, p.x + sx, p.y + sy) && this.roomAt(mine, mine.x + sx, mine.y + sy)) { p.x += sx; p.y += sy; mine.x += sx; mine.y += sy; }
          return;
        }
        if (off > 3 * T) { p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.leap = 0; }
        else if (off > 10) { const nx = lerp(p.x, x, .35), ny = lerp(p.y, y, .35); if (this.roomAt(p, nx, ny)) { p.x = nx; p.y = ny; } else { p.x = x; p.y = y; } p.face = face; if (Math.abs(vy) > 50) { p.vy = vy; p.vx = vx; p.leap = vx; } }
      });
      this.snacks.forEach((n, i) => { const left = snacks[i] || 0; if (this.overruled(n, left > 0, n.left > 0)) n.left = left; });
      this.cracks.forEach((c, i) => { const on = cracks[i] === '1'; if (this.overruled(c, on, c.on) && (on || ![...this.players, ...this.boxes, ...this.pips].some(b => overlap(b, c)))) on ? this.smash(c) : this.mend(c); });
      this.rolls.forEach((r, i) => {
        if (!rolls[i]) return;
        const [at, v, going, on] = rolls[i]; if (going) r.going = true;
        if (on && !r.on) { r.s = r.total; const q = this.rollAt(r, r.s); r.x = q.x; r.y = q.y; r.on = true; this.cue('arrive', r.x, r.y, r); return; }
        if (!on && r.on) r.on = false;
        if (Math.abs(at - r.s) > 8) { r.s = Math.abs(at - r.s) > 90 ? at : lerp(r.s, at, .3); r.v = v; const q = this.rollAt(r, r.s); r.x = q.x; r.y = q.y; }
      });
      this.goldenEggs.forEach((g, i) => { const got = eggs[i] === '1'; if (this.overruled(g, got, g.got)) { if (got) this.cue('golden', g.x, g.y, g); g.got = got; } });
    }
  });
}
