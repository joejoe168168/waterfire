'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: what lives in the rooms. Realm II, Windmill Cliffs:
     gust     a box of wind: a warning, then it blows. Gliding Jac flies on it; a friend, a crate or a wall gives shelter.
     seesaw   tips by weight x distance. Landing on the high end throws whoever stands on the low end.
     bell     a heavy pendulum with a flat crown to ride. Push it or dash into it; a strong swing rings.
     mill     level platforms on a turning wheel.
     sway     a rope bridge that sags under whoever stands on it.
     target   hit for good by anything that flies into it fast enough.
     storm    a deadly wall that follows the heroes to the right.
   Balloon Pip in a gust is a kite.

   The first half is the kit all later realms share (S5Kit). A realm file is one S5Kit.add({...}):
     lists    names of the level's arrays it owns; they start empty and travel in saved states
     build    one function per entity, name(e, lv)
     step     (lv, dt) after the heroes have moved;  late (lv, dt), if present, when every device has moved
     pack     (lv) -> plain numbers for the other phone;  apply (lv, told, mine) takes them in again
   DECKS are floors that move, tilt, sag or vanish: { x, y, w, h, on, vx } in lv.decks. They hold from above only, so
   they can never squeeze anyone. d.top(m), if present, gives the height under body m. kit.carry(lv, d, change) moves
   a deck with everyone on it. BLOCKS are solid from all sides: { x, y, w, h, on } in lv.blocks.
   ========================================================================= */
const CLIFFS = {
  GUST: { WARN: 0.6, WALK: [90, 230], GLIDE: [180, 300], RISE: [150, 230], LIFT: 90, SOFT: 300, SHADOW: 2.5, KITE: 110, KITE_SINK: 40, CRATE: 60, BRIM: 1.2 }, // s, px/s for force 1 and 2: on foot, gliding, gliding upward; force 2 lifts anyone, px/s; fastest fall in a soft up gust, tiles, px/s, px/s less climb in a side wind, px/s a crate slides back with `crates`, tiles outside the wind from which a friend or a crate still shelters
  SEESAW: { HIGH: 34, TRAVEL: 21.6, EVEN: 1.5, RATE: 3, SLAM: 14, HIT: 200, GAIN: 1.25, MIN: 560, MAX: 900, ARM: 0.75, ROOM: 0.35, STEP: 17 }, // px above the floor when level, px up and down, tile-weights for a full tilt, tilts/s normally and after a hit, px/s that count as a hit, throw = GAIN x speed within MIN..MAX px/s, tiles from the pivot, share of the travel needed, px it lets a walker step up
  BELL: { W: 58, H: 50, CROWN: 30, DECK: 50, PUSH: 700, DASH: 480, DRAG: 0.14, MAX: 1.2, FAST: 260, THROW: 200, RING: 0.5, RINGS: 3, BOUNCE: 0.35, HEARD: 190 }, // px, px/s² by walking, px/s after a dash, slowing per s, rad, px/s to break stone, px/s to throw a crate, rad for a ring, s the switch stays on, rebound, px a hero may be off when the other phone reports a hit
  MILL: { W: 2, EASE: 1.5 },                                       // tiles, 1/s to start and stop
  SWAY: { FLAT: 16, SAG: 54, FIRST: 0.35, EACH: 0.25, SPRING: 70, DAMP: 9 }, // px level at either end, px at most, share of it for any load and per unit of weight, 1/s², 1/s
  TARGET: { R: 20, SPEED: 300 },                                   // px, px/s
  STORM: { LEAD: 9, EASY: 0.5, NEAR: 3, IDLE: 1, CRAWL: 0.35, WAKE: 1.5 }, // tiles behind the last hero beyond which it goes EASY; near a hero who has stood still for IDLE s it crawls; tiles a hero must move to start it
  LIP: 3,                                                          // px a walker steps up from a crate that fills a hole, in rooms with wind
  DRIFT: 300                                                       // px/s a moving floor can give a jumping hero at most
};

const S5Kit = (() => {
  const parts = [], lists = ['decks', 'blocks'], scalars = [];
  const midX = b => b.x + b.w / 2, midY = b => b.y + b.h / 2;
  const grow = (r, n) => ({ x: r.x - n, y: r.y - n, w: r.w + 2 * n, h: r.h + 2 * n });
  const toward = (v, goal, step) => v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step);
  const topOf = (d, m) => d.top ? d.top(m) : d.y;
  const over = (d, m) => m.x + m.w > d.x && m.x < d.x + d.w;
  const isHero = m => m.kind === 'fire' || m.kind === 'water';
  const weight = m => m.isBox ? 2 : m.isPip ? (m.balloon > 0 ? 0 : m.grown ? 1 : .5) : 1;
  // Is there room to stand with the feet at y? Stone only: a deck never presses anyone against the ceiling.
  const fits = (lv, m, y) => {
    for (let ty = Math.floor((y - m.h + .5) / T); ty <= Math.floor((y - .5) / T); ty++) for (let tx = Math.floor((m.x + .5) / T); tx <= Math.floor((m.x + m.w - .5) / T); tx++) if (lv.solid(tx, ty)) return false;
    return true;
  };
  // Everyone and everything a device can carry, push or weigh.
  const bodies = lv => [
    ...lv.players.filter(p => !p.dead && !p.ride && !p.cannon), ...lv.boxes,
    ...lv.pips.filter(p => !p.egg && !p.balloon && !p.hero), ...(lv.echoes || []).filter(e => e.live)
  ];
  const deck = (lv, d) => { const q = { vx: 0, on: true, h: SLAB, thin: true, isDeck: true, ...d }; lv.decks.push(q); return q; };

  // Move a deck: change() alters it, whoever stands on it goes along, whoever it rises into is lifted.
  // Returns the bodies standing on it. Call it every step, without `change` if the deck stands still.
  function carry(lv, d, change, dt) {
    if (!d.on) { change?.(); return []; }
    const x0 = d.x, all = lv.movers, before = all.map(m => over(d, m) ? topOf(d, m) : NaN), on = [];
    const held = all.filter((m, i) => {
      if (m === d.owner || Number.isNaN(before[i]) || m.vy < 0) return false;
      const gap = m.y + m.h - before[i], reach = m.wasDeck === d ? 12 : 1.5; return gap > -reach && gap < reach && fits(lv, m, before[i]);
    });
    const stacked = held.filter(m => m.isBox).map(b => [b, lv.players.filter(p => !p.dead && !p.ride && p.vy >= 0 && Math.abs(p.y + p.h - b.y) < 1.5 && p.x < b.x + b.w && p.x + p.w > b.x), b.x, b.y]);
    change?.();
    const dx = d.x - x0; if (dt) d.vx = dx / dt;
    all.forEach((m, i) => {
      if (m === d.owner) return;
      if (held.includes(m)) {
        const x = m.x, y = m.y;
        if (dx) lv.moveX(m, dx, !m.isBox);
        if (!over(d, m)) return;
        const gap = topOf(d, m) - (m.y + m.h);
        if (gap) lv.moveY(m, gap);
        if (Math.abs(topOf(d, m) - (m.y + m.h)) > 1) return; // a ceiling or a floor in the way: it leaves the deck
        m.y = topOf(d, m) - m.h; m.carryX = (m.carryX || 0) + m.x - x; m.carryY = (m.carryY || 0) + m.y - y;
      } else {
        // the deck came up into the feet
        if (Number.isNaN(before[i]) || !over(d, m)) return;
        const feet = m.y + m.h, now = topOf(d, m);
        if (!(feet <= before[i] + 1.5 && feet > now) || !fits(lv, m, now)) return;
        m.y = now - m.h;
      }
      on.push(m); m.deck = d; if (m.vy > 0) m.vy = 0;
      if (isHero(m)) { m.onGround = true; if (!m.standing) m.standing = d; }
      if (m.isPip) { m.onGround = true; if (m.on === d) { m.onX = d.x; m.onY = d.y; } }
    });
    for (const [b, riders, x, y] of stacked) for (const p of riders) { lv.moveX(p, b.x - x, false, b); if (b.y !== y) lv.moveY(p, b.y - y); p.y = Math.min(p.y, b.y - p.h); }
    return on;
  }
  // The other phone says a device is elsewhere: take the hero of this phone along with it.
  function told(lv, mine, decks, change) {
    const d = mine && !mine.dead && !mine.ride ? decks.find(d => d.on && over(d, mine) && Math.abs(mine.y + mine.h - topOf(d, mine)) < 4) : null, x = d?.x;
    change();
    if (!d || !d.on) return;
    if (d.x !== x) lv.moveX(mine, d.x - x);
    const y = topOf(d, mine) - mine.h; if (over(d, mine) && fits(lv, mine, y + mine.h)) mine.y = y;
  }

  /* ---- the engine's questions, answered for decks and blocks ---- */
  const extend = Level.prototype.extend;
  Level.prototype.extend = function (def) {
    extend.call(this, def);
    for (const k of lists) this[k] = [];
    this.movers = []; this.devices = false; this.sideways = false;
    for (const p of parts) for (const e of def.ents) if (p.build[e.t]) { p.build[e.t](e, this); this.devices = true; }
    for (const p of parts) if (p.ready?.(this, def)) this.devices = true;
  };
  const solidsFor = Level.prototype.solidsFor;
  Level.prototype.solidsFor = function (m) {
    const r = solidsFor.call(this, m);
    if (!this.devices) return r;
    for (const b of this.blocks) if (b.on) r.push(b);
    if (this.sideways) return r;      // decks hold from above only
    for (const d of this.decks) {
      if (!d.on || d.owner === m) continue;
      const y = topOf(d, m), feet = m.y + m.h;
      if (over(d, m) && feet > y && m.y < y + d.h && (feet > y + Math.max(6, m.vy / 100) || !fits(this, m, y))) continue;
      r.push(d.top ? { x: d.x, y, w: d.w, h: d.h, thin: true, deck: d } : d);
    }
    return r;
  };
  const asSideways = name => {
    const was = Level.prototype[name];
    Level.prototype[name] = function (...a) { if (!this.devices) return was.apply(this, a); const s = this.sideways; this.sideways = true; const r = was.apply(this, a); this.sideways = s; return r; };
  };
  asSideways('moveX'); asSideways('roomAt');

  const update = Level.prototype.update;
  Level.prototype.update = function (dt) {
    const live = this.devices && !this.done && this.dying <= 0;
    update.call(this, dt);
    if (live && !this.done && this.dying <= 0 && (Game.level === this || this.replay)) this.updateDevices(dt);
  };
  Level.prototype.updateDevices = function (dt) {
    this.movers = bodies(this);
    for (const m of this.movers) { m.wasDeck = m.deck; m.deck = null; m.carryX = m.carryY = 0; }
    for (const p of parts) { p.step(this, dt); if (this.dying > 0) return; }
    for (const p of this.players) { // a jump off a moving floor keeps the floor's speed until the next landing
      if (p.dead || p.ride || p.onGround || p.dashT > 0) p.drift = 0;
      else if (p.wasDeck && !p.deck && p.vy < -300) p.drift = clamp(p.wasDeck.vx, -CLIFFS.DRIFT, CLIFFS.DRIFT);
      if (p.drift && p.gliding) p.drift = toward(p.drift, 0, 200 * dt);
      if (p.drift && this.moveX(p, p.drift * dt)) p.drift = 0;
    }
    for (const p of parts) p.late?.(this, dt);
    for (const m of this.movers) { m.drop = m.vy; m.lastX = m.x; }
  };

  // A crate fits a hole but for two pixels; nobody should stumble over those while leaning into the wind.
  const travel = Player.prototype.travel;
  Player.prototype.travel = function (level, dt) {
    if (level.gusts?.length && this.onGround && this.standing?.isBox && this.vx && !this.far()) {
      const dx = this.vx * dt + Math.sign(this.vx) * .6;
      if (!level.roomAt(this, this.x + dx, this.y)) for (let k = 1; k <= CLIFFS.LIP; k++) if (level.roomAt(this, this.x + dx, this.y - k)) { this.y -= k; break; }
    }
    travel.call(this, level, dt);
  };

  /* ---- online ---- */
  const packTale = Level.prototype.packTale;
  Level.prototype.packTale = function () {
    const t = packTale.call(this);
    if (t && this.devices) t.push({ kit: parts.map(p => p.pack(this)) });
    return t;
  };
  const applyTale = Level.prototype.applyTale;
  Level.prototype.applyTale = function (s, mine, at) {
    if (!Array.isArray(s)) return;
    const i = s.findIndex(v => v && !Array.isArray(v) && Array.isArray(v.kit));
    applyTale.call(this, i < 0 ? s : s.filter((v, n) => n !== i), mine, at);
    if (i >= 0 && this.devices) parts.forEach((p, n) => { const told = s[i].kit[n]; if (Array.isArray(told)) try { p.apply(this, told, mine); } catch (e) { if (!(e instanceof TypeError)) throw e; } }); // a mangled message is ignored
  };
  const SLABS = 1000; // a number from here on is a sliding slab of Realm IV, in level.plats
  // A hero on a moving floor is where it stands on that floor, however late the message is.
  const packPower = Player.prototype.packPower;
  Player.prototype.packPower = function (level) {
    const v = packPower.call(this, level);
    const slab = this.standing?.slab ? level.plats.indexOf(this.standing) : -1, d = this.deck || (slab < 0 ? null : this.standing);
    return [...v, !d ? -1 : this.deck ? level.decks.indexOf(d) : SLABS + slab, d ? Math.round(this.x - d.x) : 0, this.dashes, this.rang, this.rangBell]; // 8 to 12: floor, place on it, dashes, bells rammed, the last of them
  };
  Level.prototype.onDeck = function (p, pkt) {
    const i = pkt.pw?.[8], d = i >= SLABS ? this.plats[i - SLABS] : this.decks?.[i]; if (!d || !(d.on || d.slab) || !Number.isFinite(pkt.pw[9])) return;
    const m = { x: d.x + pkt.pw[9], w: p.w }; if (!over(d, m)) return;
    pkt.x = m.x; pkt.y = topOf(d, m) - p.h;
  };

  return {
    lists, scalars, midX, midY, grow, toward, topOf, over, isHero, weight, fits, bodies, deck, carry, told,
    bits: a => a.map(v => v ? 1 : 0).join(''), near: (v, n = 2) => +v.toFixed(n),
    add(part) { parts.push(part); lists.push(...part.lists); scalars.push(...part.scalars || []); }
  };
})();

{
  const C = CLIFFS, K = S5Kit, { midX, midY, toward, topOf, isHero, weight } = K;
  const sgn = (v, other = 1) => v ? Math.sign(v) : other;

  const build = {
    gust(e, lv) {
      const g = { x: e.x * T, y: e.y * T, w: (e.w || 1) * T, h: (e.h || 1) * T, dir: e.dir || 'right', s: e.dir === 'left' ? -1 : e.dir === 'up' ? 0 : 1, last: e.on ?? 2.5, off: e.off ?? 2, force: e.force === 2 ? 2 : 1, when: e.when || null, until: e.until || null, crates: e.crates || 0, t: e.phase || 0, going: !e.when, blow: false, warn: 0, power: 0 };
      lv.gusts.push(g);
    },
    seesaw(e, lv) {
      const S = C.SEESAW, w = (e.w || 7) * T, px = e.x * T + T / 2, floor = (e.y + 1) * T;
      const s = { px, floor, half: w / 2, k: e.low === 'right' ? 1 : -1, slam: 0, throws: 0, seen: 0, side: 0, speed: 0, rest: true };
      s.deck = K.deck(lv, { x: px - w / 2, y: floor - S.HIGH, w, top: m => floor - S.HIGH + S.TRAVEL * s.k * clamp((midX(m) - px) / s.half, -1, 1) });
      lv.seesaws.push(s);
    },
    bell(e, lv) {
      const b = { x: e.x * T + T / 2, y: e.y * T, len: e.len * T, a: 0, v: 0, id: e.id || null, on: false, rings: 0, cool: 0 };
      b.deck = K.deck(lv, { x: b.x - C.BELL.DECK / 2, y: b.y + b.len - C.BELL.CROWN, w: C.BELL.DECK });
      lv.bells.push(b); if (b.id) lv.sources.push(b);
    },
    mill(e, lv) {
      const m = { x: e.x * T + T / 2, y: e.y * T + T / 2, r: e.r * T, n: e.arms || 4, sec: e.sec || 14, dir: e.dir < 0 ? -1 : 1, when: e.when || null, turn: 0, spin: e.when ? 0 : 1, arms: [] };
      const w = C.MILL.W * T;
      for (let i = 0; i < m.n; i++) { const q = lv.millAt(m, i); m.arms.push(K.deck(lv, { x: q.x - w / 2, y: q.y, w })); }
      lv.mills.push(m);
    },
    sway(e, lv) {
      const s = { x: e.x * T, y: e.y * T, w: e.w * T, sag: 0, v: 0, low: .5, load: 0 };
      s.deck = K.deck(lv, { x: s.x, y: s.y, w: s.w, top: m => s.y + lv.swayAt(s, (midX(m) - s.x - C.SWAY.FLAT) / (s.w - 2 * C.SWAY.FLAT)) });
      lv.sways.push(s);
    },
    target(e, lv) { const t = { x: e.x * T + T / 2, y: e.y * T + T / 2, id: e.id || null, on: false }; lv.targets.push(t); if (t.id) lv.sources.push(t); },
    storm(e, lv) { lv.storms.push(lv.chaser(e, 55)); }
  };

  Object.assign(Level.prototype, {
    /* ---- wind ---- */
    // Who stands between body m and the wind: a friend with both feet on the ground, a crate or a wall, all inside the box.
    sheltered(m, g) {
      const G = C.GUST, s = g.s, reach = G.SHADOW * T, edge = s > 0 ? m.x : m.x + m.w, gap = b => s > 0 ? edge - (b.x + b.w) : b.x - edge;
      const shade = b => { const d = gap(b); return d > -m.w / 2 && d <= reach && Math.min(m.y + m.h, b.y + b.h) - Math.max(m.y, b.y) > m.h * .5 && midX(b) > g.x - G.BRIM * T && midX(b) < g.x + g.w + G.BRIM * T; };
      if (this.movers.some(b => b !== m && !b.isPip && (b.isBox || b.onGround) && shade(b))) return true;
      for (let d = 2; d <= reach; d += T / 2) { const x = edge - s * d; if (x < g.x || x >= g.x + g.w) break; if (this.solid(Math.floor(x / T), Math.floor(midY(m) / T))) return true; }
      return false;
    },
    updateGusts(dt) {
      const G = C.GUST;
      for (const m of this.movers) m.calm = false;
      for (const g of this.gusts) {
        const on = (!g.when || this.trigger(g.when)) && !(g.until && this.trigger(g.until));
        if (on && !g.going) g.t = g.off - G.WARN; else if (on) g.t += dt; // a switch always gives the full warning first
        g.going = on;
        const c = g.t < 0 ? g.t : g.t % (g.last + g.off), lead = g.off - Math.min(G.WARN, g.off), was = g.blow, warned = g.warn > 0;
        g.blow = on && c >= g.off;
        g.warn = on && !g.blow && (c < 0 || c >= lead) ? clamp(1 - (g.off - c) / G.WARN, .05, 1) : 0;
        g.power = toward(g.power, g.blow ? 1 : 0, dt * 6);
        if (g.warn && !warned) this.cue('gustWarn', g.x + g.w / 2, g.y + g.h / 2, g);
        if (g.blow && !was) this.cue('gust', g.x + g.w / 2, g.y + g.h / 2, g);
        if (!g.blow) continue;
        const f = g.force - 1, inside = m => midX(m) > g.x && midX(m) < g.x + g.w && midY(m) > g.y && midY(m) < g.y + g.h;
        for (const m of this.movers) {
          if (m.isBox || m.tape || !inside(m)) continue;
          const glide = m.gliding; if (m.wasDeck?.cloud && !glide) continue; // a cloud takes its riders along at its own speed
          if (g.s) {
            if (this.sheltered(m, g)) { m.calm = true; continue; }
            this.moveX(m, g.s * (glide ? G.GLIDE : G.WALK)[f] * dt);
          } else if (glide) m.vy = Math.max(-G.RISE[f] - GRAV * dt, m.vy - (GRAV + 1400) * dt);
          else if (f) m.vy = Math.max(-G.LIFT - GRAV * dt, Math.min(m.vy, G.SOFT) - (GRAV + 900) * dt);
          else m.vy = Math.min(m.vy, G.SOFT);
        }
        // `crates: n`: a crate nobody holds slides back downwind, also from the n calm tiles behind the wind. So it can never be left out of reach.
        if (g.crates && g.s) for (const b of this.boxes) {
          const ahead = (midX(b) - (g.s > 0 ? g.x + g.w : g.x)) * -g.s; if (ahead < 0 || ahead > g.w + g.crates * T || midY(b) < g.y || midY(b) > g.y + g.h) continue;
          if (!this.players.some(p => !p.dead && p.onGround && Math.abs(p.y + p.h - b.y - b.h) < 4 && (midX(b) - midX(p)) * g.s < 0 && Math.abs(midX(p) - midX(b)) < T * 1.2)) this.moveX(b, g.s * G.CRATE * dt);
        }
        for (const p of this.pips) { // balloon Pip is a kite
          if (!(p.balloon > 0) || !inside(p)) continue;
          const h = p.hero, both = h ? [p, h] : [p], go = (dx, dy) => { if (both.every(m => this.roomAt(m, m.x + dx, m.y + dy))) for (const m of both) { m.x += dx; m.y += dy; } };
          go(g.s * G.KITE * dt, 0); go(0, (g.s ? G.KITE_SINK : -G.KITE) * dt); p.kite = .2; if (g.s) p.face = g.s;
        }
      }
      for (const p of this.pips) p.kite = Math.max(0, (p.kite || 0) - dt);
    },

    /* ---- seesaw ---- */
    updateSeesaw(s, dt) {
      const S = C.SEESAW, d = s.deck, place = m => clamp((midX(m) - s.px) / s.half, -1, 1);
      for (const m of this.movers) { // walking in over the low end
        const side = sgn(midX(m) - s.px), gap = m.y + m.h - topOf(d, m);
        if (m.vy < 0 || m.wasDeck === d || !K.over(d, m) || Math.abs(midX(m) - s.px) > s.half || (m.x - (m.lastX ?? m.x)) * side >= 0 || gap <= 1.5 || gap > S.STEP || !(m.isBox ? m.vy < 20 : m.onGround) || !this.roomAt(m, m.x, m.y - gap)) continue;
        m.y -= gap; m.vy = 0;
      }
      const on = K.carry(this, d, null, dt);
      for (const m of on) {
        const side = sgn(place(m)), far = Math.abs(place(m)) * s.half >= S.ARM * T;
        if (!(m.drop > S.HIT) || !far || (1 - side * s.k) / 2 < S.ROOM) continue;
        this.fling(s, side, clamp(m.drop * S.GAIN, S.MIN, S.MAX), on.filter(o => o !== m)); break;
      }
      let pull = 0; const load = on.filter(m => m.vy >= 0); for (const m of load) pull += weight(m) * place(m) * s.half / T;
      s.slam = Math.max(0, s.slam - dt);
      const goal = s.slam ? s.side : load.length ? clamp(pull / S.EVEN, -1, 1) : s.k, from = s.k;
      if (goal !== from) K.carry(this, d, () => { s.k = toward(from, goal, (s.slam ? S.SLAM : S.RATE) * dt); }, dt);
      const moving = Math.abs(goal - s.k) > .01;
      if (moving && s.rest) this.cue('creak', s.px, s.floor - S.HIGH, s);
      if (!moving && !s.rest && Math.abs(s.k) > .95) this.cue('thud', s.px + Math.sign(s.k) * s.half, s.floor, s);
      s.rest = !moving;
    },
    // Everyone on the other side of `side` goes up. Also called with the other phone's word for it.
    fling(s, side, speed, riders) {
      let hit = 0; s.slam = .2; s.side = side; s.speed = speed; s.throws++;
      for (const o of riders) {
        if (sgn(midX(o) - s.px) === side || Math.abs(midX(o) - s.px) < C.SEESAW.ARM * T) continue;
        o.vy = -speed; o.onGround = false; o.deck = null; o.flung = .5; hit++;
        if (isHero(o) && !o.tape) { o.refresh(); o.sprung = .5; o.stretch = 1; o.coyote = 0; o.jumpBuf = 0; o.standing = null; } else if (o.isBox) o.on = null; else if (o.isPip) { o.on = null; o.leap = 0; }
        this.cue('fling', midX(o), o.y + o.h, o);
      }
      if (!hit) this.cue('thud', s.px + side * s.half, s.floor, s);
    },

    /* ---- bell ---- */
    bellMid(b) { return { x: b.x + Math.sin(b.a) * b.len, y: b.y + Math.cos(b.a) * b.len }; },
    bellBox(b) { const q = this.bellMid(b); return { x: q.x - C.BELL.W / 2, y: q.y - C.BELL.H / 2, w: C.BELL.W, h: C.BELL.H }; },
    bellStopped(r) {
      for (let y = Math.floor(r.y / T); y <= Math.floor((r.y + r.h) / T); y++) for (let x = Math.floor(r.x / T); x <= Math.floor((r.x + r.w) / T); x++) if (this.solid(x, y)) return true;
      return this.plats.some(p => p.gate && overlap(r, p)) || this.blocks.some(p => p.on && overlap(r, p));
    },
    ramBell(b, m) {
      const d = m.dashDir, q = this.bellMid(b); b.v = d * Math.max(b.v * d, C.BELL.DASH / b.len); m.belled = this.time + .3; m.rang++; m.rangBell = this.bells.indexOf(b); this.cue('bellHit', q.x, q.y, b);
    },
    // the other phone says its hero rammed this bell
    heardBell(m, b) {
      if (!b || m.dead || m.belled > this.time) return; const q = this.bellMid(b); if (Math.hypot(midX(m) - q.x, midY(m) - q.y) > C.BELL.HEARD) return;
      this.ramBell(b, m); m.dashT = 0;
    },
    updateBell(b, dt) {
      const B = C.BELL, r = this.bellBox(b), mid = midX(r), speed = () => b.v * b.len * Math.cos(b.a);
      b.cool = Math.max(0, b.cool - dt); b.rings = Math.max(0, b.rings - dt); b.on = b.rings > 0;
      for (const m of this.movers) {
        if (!overlap(m, r) || m.wasDeck === b.deck || m.y + m.h < r.y + 10) continue;
        const side = sgn(mid - midX(m), m.face || 1), v = speed();
        if (m.isBox) {
          if (m.belled > this.time) continue;
          if (Math.abs(v) > B.THROW) { m.vx = v * 1.1; m.vy = Math.min(m.vy, -260 - Math.abs(v) * .4); m.on = null; m.belled = this.time + .4; b.v *= .8; this.cue('clonk', midX(m), midY(m), m); }
          else if (this.moveX(m, -side * Math.min(4, Math.abs(v) * dt + .5))) b.v *= -B.BOUNCE;
          continue;
        }
        if (m.dashT > 0) {
          if (!(m.belled > this.time)) { this.ramBell(b, m); m.dashT = 0; m.vx = m.dashDir * 60; }
          continue;
        }
        const pushing = m.vx * side > 20;
        if (pushing && v * side < MOVE) b.v += side * B.PUSH / b.len * Math.cos(b.a) * dt;
        // the flank holds the hero back, and a bell coming the other way moves it along, never into a wall
        const deep = side > 0 ? m.x + m.w - (r.x + 6) : r.x + r.w - 6 - m.x;
        if (deep > 0 && this.moveX(m, -side * Math.min(deep, 7)) && v * side < -40) { b.v *= -B.BOUNCE; }
      }
      const a = b.a, v = b.v;
      b.v += -GRAV / b.len * Math.sin(b.a) * dt; b.v *= 1 - B.DRAG * dt; b.a += b.v * dt;
      if (Math.abs(b.a) > B.MAX) { b.a = Math.sign(b.a) * B.MAX; if (b.v * b.a > 0) b.v = 0; }
      const next = this.bellBox(b);
      if (Math.abs(speed()) > B.FAST) this.smashIn({ x: next.x - 2, y: next.y, w: next.w + 4, h: next.h });
      if (this.bellStopped(next)) { if (Math.abs(speed()) > 120) this.cue('clang', midX(next) + Math.sign(b.v) * B.W / 2, midY(next), b); b.a = a; b.v = -v * B.BOUNCE; }
      else if (v && v * b.v <= 0 && Math.abs(b.a) >= B.RING) { b.rings = B.RINGS; b.on = true; this.cue('bell', mid, midY(r), b); }
      K.carry(this, b.deck, () => this.placeCrown(b), dt);
    },
    placeCrown(b) { const q = b.len - C.BELL.CROWN; b.deck.x = b.x + Math.sin(b.a) * q - C.BELL.DECK / 2; b.deck.y = b.y + Math.cos(b.a) * q; },

    /* ---- windmill ---- */
    millAt(m, i) { const a = -Math.PI / 2 + m.turn + i * 2 * Math.PI / m.n; return { x: m.x + Math.cos(a) * m.r, y: m.y + Math.sin(a) * m.r }; },
    updateMill(m, dt) {
      const go = !m.when || this.trigger(m.when), was = m.spin;
      m.spin = toward(m.spin, go ? 1 : 0, C.MILL.EASE * dt);
      if (go && !was && m.spin) this.cue('mill', m.x, m.y, m);
      m.turn += m.dir * 2 * Math.PI / m.sec * m.spin * dt;
      m.arms.forEach((d, i) => K.carry(this, d, () => { const q = this.millAt(m, i); d.x = q.x - d.w / 2; d.y = q.y; }, dt));
    },

    /* ---- rope bridge ---- */
    swayAt(s, u) { u = clamp(u, 0, 1); return s.sag * Math.sin(Math.PI / 2 * (u < s.low ? u / s.low : (1 - u) / (1 - s.low))); },
    updateSway(s, dt) {
      const W = C.SWAY, on = K.carry(this, s.deck, null, dt); let load = 0, at = 0;
      for (const m of on) { load += weight(m); at += weight(m) * clamp((midX(m) - s.x) / s.w, 0, 1); }
      const low = load ? clamp(at / load, .12, .88) : s.low, goal = load ? W.SAG * Math.min(1, W.FIRST + W.EACH * load) * Math.sqrt(4 * low * (1 - low)) : 0;
      if (load > s.load + .4) this.cue('rope', s.x + low * s.w, s.y + s.sag, s);
      s.load = load;
      if (goal === s.sag && !s.v && low === s.low) return;
      K.carry(this, s.deck, () => {
        s.low = toward(s.low, low, dt * 2.5);
        s.v += ((goal - s.sag) * W.SPRING - s.v * W.DAMP) * dt; s.sag = clamp(s.sag + s.v * dt, 0, W.SAG);
        if (Math.abs(goal - s.sag) < .05 && Math.abs(s.v) < .5) { s.sag = goal; s.v = 0; }
      }, dt);
    },

    /* ---- targets ---- */
    updateTargets() {
      for (const t of this.targets) {
        if (t.on) continue;
        for (const m of this.movers) {
          if (m.tape) continue;
          const dx = clamp(t.x, m.x, m.x + m.w) - t.x, dy = clamp(t.y, m.y, m.y + m.h) - t.y;
          if (dx * dx + dy * dy < C.TARGET.R ** 2 && Math.hypot(m.vx, Math.max(Math.abs(m.vy), Math.abs(m.drop || 0))) > C.TARGET.SPEED) { t.on = true; this.cue('target', t.x, t.y, t); break; }
        }
      }
    },

    /* ---- a wall that follows: the storm here, the sneeze in Realm IV ---- */
    chaser(e, speed) { return { x: (e.from ?? -2) * T, speed: e.speed || speed, start: e.start || null, going: false, v: 0, from: this.players.map(p => p.x), near: 9 }; },
    // Its speed is set by where the last hero is and what that hero does, never by who plays.
    chase(s, dt, safe = Infinity) {
      const S = C.STORM, up = this.players.filter(p => !p.dead);
      if (!s.going) {
        if (s.start ? !this.trigger(s.start) : !this.players.some((p, i) => !p.dead && Math.abs(p.x - s.from[i]) > S.WAKE * T)) return;
        s.going = true; this.cue('stormStart', Math.max(30, s.x), H / 2, s);
      }
      const last = up.filter(p => p.x < safe).sort((a, b) => a.x - b.x)[0], gap = last ? (last.x - s.x) / T : 99;
      s.v = toward(s.v, s.speed * (gap > S.LEAD ? S.EASY : gap < S.NEAR && last.idle > S.IDLE ? S.CRAWL : 1), 120 * dt);
      if (s.x < W + 2 * T) s.x += s.v * dt;
      if (gap < 4 && s.near >= 4) this.cue('stormNear', s.x, last.y, s); s.near = gap;
      for (const p of this.pips) if (!p.egg && !p.hero && p.x + p.w < s.x + 20 && up.length) { // Pip is blown ahead to its friends
        const h = this.pickHero(p); if (h?.onGround && h.x > s.x + T) { this.cue('pipPop', midX(p), midY(p), p); p.home = { x: midX(h) - p.w / 2, y: h.y + h.h - p.h }; if (this.roomAt(p, p.home.x, p.home.y)) this.popPip(p); }
      }
    },
    updateStorms(dt) {
      for (const s of this.storms) {
        this.chase(s, dt); if (!s.going) continue;
        for (const p of this.players) if (!p.dead && p.x + 8 < s.x) { this.kill(p, 'storm'); if (this.dying > 0) return; }
      }
    }
  });

  K.add({
    lists: ['gusts', 'seesaws', 'bells', 'mills', 'sways', 'targets', 'storms'], build,
    step(lv, dt) {
      for (const m of lv.movers) if (m.flung > 0) m.flung -= dt;
      lv.updateGusts(dt);
      for (const s of lv.seesaws) lv.updateSeesaw(s, dt);
      for (const m of lv.mills) lv.updateMill(m, dt);
      for (const s of lv.sways) lv.updateSway(s, dt);
      for (const b of lv.bells) lv.updateBell(b, dt);
      lv.updateTargets(); lv.updateStorms(dt);
    },
    pack: lv => [
      lv.gusts.map(g => [K.near(g.t), g.going ? 1 : 0]), lv.seesaws.map(s => [K.near(s.k), s.throws, s.side, Math.round(s.speed)]),
      lv.bells.map(b => [K.near(b.a, 3), K.near(b.v, 3), K.near(b.rings, 1)]), lv.mills.map(m => [K.near(m.turn, 3), K.near(m.spin)]),
      lv.sways.map(s => [K.near(s.sag, 1), K.near(s.low), Math.round(s.v)]), K.bits(lv.targets.map(t => t.on)), lv.storms.map(s => [Math.round(s.x), Math.round(s.v), s.going ? 1 : 0])
    ],
    apply(lv, [gusts, seesaws, bells, mills, sways, targets, storms], mine) {
      lv.gusts.forEach((g, i) => { const [t, on] = gusts[i]; if (Math.abs(t - g.t) > .05 || !!on !== g.going) { g.t = t; g.going = !!on; } });
      lv.seesaws.forEach((s, i) => {
        const [k, throws, side, speed] = seesaws[i];
        if (throws > s.seen) { // the other phone saw someone land; ours may have missed it
          if (mine?.deck === s.deck && !(mine.flung > 0)) lv.fling(s, side, speed, [mine]);
          s.seen = throws;
        }
        if (Math.abs(k - s.k) > .12 && !s.slam) K.told(lv, mine, [s.deck], () => { s.k = lerp(s.k, k, .5); });
      });
      lv.bells.forEach((b, i) => {
        const [a, v, rings] = bells[i];
        if (Math.abs(a - b.a) > .06 || Math.abs(v - b.v) > .5) K.told(lv, mine, [b.deck], () => { b.a = lerp(b.a, a, .5); b.v = lerp(b.v, v, .5); lv.placeCrown(b); });
        if (Math.abs(rings - b.rings) > .4) { if (rings > b.rings && !b.on) lv.cue('bell', lv.bellMid(b).x, lv.bellMid(b).y, b); b.rings = rings; b.on = rings > 0; }
      });
      lv.mills.forEach((m, i) => {
        const [turn, spin] = mills[i]; m.spin = spin;
        if (Math.abs(turn - m.turn) * m.r > 3) K.told(lv, mine, m.arms, () => { m.turn = Math.abs(turn - m.turn) > .3 ? turn : lerp(m.turn, turn, .4); m.arms.forEach((d, j) => { const q = lv.millAt(m, j); d.x = q.x - d.w / 2; d.y = q.y; }); });
      });
      lv.sways.forEach((s, i) => { const [sag, low, v] = sways[i]; if (Math.abs(sag - s.sag) > 4 || Math.abs(low - s.low) > .08) K.told(lv, mine, [s.deck], () => { s.sag = lerp(s.sag, sag, .4); s.low = lerp(s.low, low, .4); s.v = v; }); });
      lv.targets.forEach((t, i) => { const on = targets[i] === '1'; if (lv.overruled(t, on, t.on)) { t.on = on; if (on) lv.cue('target', t.x, t.y, t); } });
      lv.storms.forEach((s, i) => { const [x, v, on] = storms[i]; if (on && !s.going) { s.going = true; lv.cue('stormStart', Math.max(30, x), H / 2, s); } if (Math.abs(x - s.x) > 6) s.x = Math.abs(x - s.x) > 60 ? x : lerp(s.x, x, .3); s.v = v; });
    }
  });
}
