'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: what lives in the rooms. Realm III, Crystal Mines:
     echo     a clock plate records a hero for some seconds, then a see-through double does the same once.
     cart     a mine cart on rails. Who is aboard sets its speed; Jac can brake it, also halfway.
     glow     a platform that exists only while lit; with `when` it can be lit only while that switch is on.
     chime    a stone that sounds when a hero or an echo steps on it;  song: the order that opens something.
   Built on S5Kit (season5-mechanics-2.js). Dark rooms are drawing only: season5-view-2.js.
   ========================================================================= */
const MINES = {
  ECHO: { SEC: 6, MIN: 0.5, HEAD: 36, PARK: -600 },                 // s recorded, s worth repeating after a fall, px width of its head to stand on, where it waits
  CART: { SPEED: 150, FAST: 1.5, SLOW: 0.6, BELL: 0.5, SCOOP: 0.9, GAIN: 300, BRAKE: 500, W: 60, FLOOR: 10, SIDE: 34, STEP: 13, AGAIN: 0.25, CALL: 1.15, CLACK: 72 }, // px/s, factors for Jay alone and Jac alone, s of bell before it leaves, the same when it picked up its caller on arriving, px/s², px/s², px of floor, px above the rail, px height of the sides, px it lifts a boarding body, s against the front wall to start again, tiles either side of its end that call it, px between clacks
  GLOW: { SEC: 4, WARN: 1, NEAR: 3.3, EDGE: 6 },                    // s, s it blinks, tiles to the middle of a burning bowl, px around it that count as a touch
  CHIME: { REST: 0.3 }                                              // s before the same stone sounds again
};

{
  const C = MINES, K = S5Kit, { midX, midY, toward, grow } = K, P = POWERS;
  const who = b => b.tape ? 4 : b.kind === 'fire' ? 1 : 2;

  // A rail: straight legs through the floor middle of each cell of the path
  function track(path) {
    const pts = path.map(p => ({ x: p.x * T + T / 2, y: (p.y + 1) * T })), legs = []; let total = 0;
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], len = Math.hypot(b.x - a.x, b.y - a.y); if (!len) continue; legs.push({ a, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len, from: total, len }); total += len; }
    return { pts, legs, total };
  }

  const build = {
    echo(e, lv) {
      const q = { px: e.x * T + T / 2, py: (e.y + 1) * T, sec: e.sec || C.ECHO.SEC, who: e.who || null, state: 'idle', t: 0, kind: null, tape: null, tail: null, x0: 0, y0: 0, on: 0, // on: heroes on the plate, 1 Jay, 2 Jac
        x: C.ECHO.PARK, y: C.ECHO.PARK, w: PW, h: PH, vx: 0, vy: 0, gravDir: 1, face: 1, onGround: false, live: false, lift: null, liftX: 0, liftY: 0, pressing: false };
      q.head = K.deck(lv, { x: q.x, y: q.y, w: C.ECHO.HEAD, on: false, owner: q });
      lv.echoes.push(q); lv.walkers.push(q);
    },
    cart(e, lv) {
      const shut = p => e.loop && (p[0].x !== p[p.length - 1].x || p[0].y !== p[p.length - 1].y) ? [...p, p[0]] : p, main = track(shut(e.path)), tracks = [main];
      let fork = Infinity;
      if (e.alt) { tracks.push(track(shut([...e.path.slice(0, e.alt.at + 1), ...e.alt.path]))); fork = track(e.path.slice(0, e.alt.at + 1)).total; }
      const c = { tracks, fork, when: e.alt?.when || null, speed: e.speed || C.CART.SPEED, loop: !!e.loop, way: 0, s: 0, v: 0, dir: 1, mode: 'wait', bell: 0, call: -1, fetch: false, aboard: 0, against: 0, laps: 0, clack: 0, hx: 1, x: main.pts[0].x, y: main.pts[0].y, angle: 0, blocked: false };
      c.deck = K.deck(lv, { x: c.x - C.CART.W / 2, y: c.y - C.CART.FLOOR, w: C.CART.W });
      c.ends = [main.pts[0], ...c.loop ? [] : tracks.map(t => t.pts[t.pts.length - 1])];
      c.far = { id: e.id || null, on: false }; c.side = { id: e.alt?.id || null, on: false };
      lv.carts.push(c); for (const q of [c.far, c.side]) { lv.cartEnds.push(q); if (q.id) lv.sources.push(q); }
    },
    glow(e, lv) {
      const h = e.h || 1, g = { x: e.x * T, y: e.y * T, w: (e.w || 1) * T, h: h > 1 ? h * T : SLAB, sec: e.sec || C.GLOW.SEC, when: e.when || null, awake: !e.when, left: 0, on: false, touched: 0, kept: false };
      if (h > 1) { g.body = { x: g.x, y: g.y, w: g.w, h: g.h, on: false }; lv.blocks.push(g.body); } else g.body = K.deck(lv, { x: g.x, y: g.y, w: g.w, on: false });
      lv.glows.push(g);
    },
    chime(e, lv) { lv.chimes.push({ x: e.x * T, y: e.y * T, note: clamp(Math.round(e.note) || 1, 1, 5), on: false, rest: 0, rung: 0 }); },
    song(e, lv) { const s = { notes: e.notes, id: e.id, k: 0, on: false, board: e.x === undefined ? null : { x: e.x * T + T / 2, y: e.y * T + T / 2 } }; lv.songs.push(s); lv.sources.push(s); }
  };

  /* ---- what a hero did by itself this step: recorded for an echo ---- */
  const move = Player.prototype.update;
  Player.prototype.update = function (level, dt) { if (level.echoes?.length) { this.preX = this.x; this.preY = this.y; } move.call(this, level, dt); };
  // A standing echo is a partner for the steam hop as well.
  const power = Player.prototype.power;
  Player.prototype.power = function (level, dt, c) {
    if (level.echoes?.length && !this.ride && this.gravDir > 0 && !this.far()) {
      const reach = grow(this, P.HOP.NEAR), e = level.echoes.find(e => e.live && overlap(reach, e)), still = e && e.onGround && Math.abs(e.vx) < P.HOP.STILL && Math.abs(e.y + e.h - this.y - this.h) < T / 2;
      if (e && !this.echoed) this.refresh();
      this.echoed = !!e;
      if (still && (c.jp || this.jumpBuf - dt > 0) && (this.onGround || this.coyote - dt > 0) && level.hopCd <= 0) { c.jp = false; this.steamHop(level); level.mate(this).squash = 0; }
    }
    return power.call(this, level, dt, c);
  };

  Object.assign(Level.prototype, {
    /* ---- echo ---- */
    echoStart(e, p) {
      this.echoEnd(e); Object.assign(e, { state: 'rec', kind: p.kind, t: 0, tail: null, x0: p.x, y0: p.y, face: p.face });
      this.cue('echoRec', e.px, e.py, e);
    },
    echoEnd(e) {
      if (e.live) this.cue('echoGone', midX(e), midY(e), e);
      e.head.on = false; Object.assign(e, { state: 'idle', live: false, tape: null, tail: null, t: 0, x: C.ECHO.PARK, y: C.ECHO.PARK, vx: 0, vy: 0, onGround: false, lift: null, pressing: false });
    },
    echoPlay(e, tape) {
      Object.assign(e, { state: 'play', tape, tail: null, t: 0, vx: 0, vy: 0, onGround: true, lift: null });
      this.cue('echoPlay', e.px, e.py, e);
    },
    // Recorded after every device has moved: the hero's way minus what floors did to it.
    recordEchoes(dt) {
      for (const e of this.echoes) {
        if (e.state !== 'rec') continue;
        const p = e.kind === 'fire' ? this.fire : this.water;
        if (!p.dead) {
          const own = this.movers.includes(p); e.tail = { prev: e.tail, dx: p.x - p.preX - (own ? p.carryX : 0), dy: p.y - p.preY - (own ? p.carryY : 0), g: p.onGround, face: p.face }; e.t += dt;
          if (Math.floor(e.t) > Math.floor(e.t - dt) && e.t < e.sec - .5) this.cue('echoTick', e.px, e.py, e);
          if (e.t < e.sec) continue;
        } else if (e.t < C.ECHO.MIN) { this.echoEnd(e); continue; }
        const tape = []; for (let n = e.tail; n; n = n.prev) tape.push(n);
        this.echoPlay(e, Object.freeze(tape.reverse().map(({ dx, dy, g, face }) => ({ dx, dy, g, face }))));
      }
    },
    updateEcho(e, dt) {
      let on = 0;
      for (const p of this.players) { // a jump on the spot is part of the recording, not a second step
        if (p.dead || (e.who && p.kind !== e.who) || Math.abs(midX(p) - e.px) > T / 2 + 4) continue;
        const was = e.on & who(p); if (was) on |= was; else if (p.onGround && Math.abs(p.y + p.h - e.py) < 8) { on |= who(p); this.echoStart(e, p); }
      }
      e.on = on;
      if (e.state !== 'play') return;
      if (!e.live) { // it appears where the hero stood, once there is room
        if (!this.roomAt(e, e.x0, e.y0)) return;
        e.x = e.x0; e.y = e.y0; e.live = true; e.head.x = e.x + e.w / 2 - e.head.w / 2; e.head.y = e.y; e.head.on = true; this.movers.push(e); e.carryX = e.carryY = 0;
      }
      if (e.lift) { // a lift, crate or gate under it has moved
        const s = e.lift; if (this.restingOn(e, { x: e.liftX, y: e.liftY, w: s.w })) { this.moveX(e, s.x - e.liftX); this.moveY(e, s.y - e.liftY); if (s.y < e.liftY) e.y = Math.min(e.y, s.y - e.h); }
      }
      const q = e.tape[Math.round(e.t / dt)]; e.t += dt;
      if (!q && e.t >= Math.max(e.tape.length * dt, e.tape.length ? 0 : e.sec)) { this.echoEnd(e); return; }
      K.carry(this, e.head, () => {
        const d = q || { dx: 0, dy: 0, g: true, face: e.face }; e.face = d.face;
        const x = e.x, y = e.y; let hard = this.moveX(e, d.dx, true); if (Math.abs(e.x - x) > Math.abs(d.dx) + 1) { e.x = x; hard = true; } // flush against a corner it must not come out on the far side
        const over = Math.abs(e.x - x - d.dx) > .01 && d.dy && this.roomAt(e, x + d.dx, y + d.dy); if (over) { e.x = x + d.dx; e.y = y + d.dy; hard = false; } // the hero slipped over an edge or past a corner here
        e.vx = hard ? 0 : (e.x - x) / dt;
        e.vy = d.g ? Math.min(MAX_FALL, (e.deck || e.onGround ? 0 : Math.max(0, e.vy)) + GRAV * dt) : d.dy / dt;
        const fall = e.vy, hit = over ? null : this.moveY(e, e.vy * dt);
        e.onGround = over ? d.g : !!hit && fall > 0; e.lift = e.onGround && hit && hit !== 'tile' && !hit.isDeck && !hit.deck ? hit : null; if (e.lift) { e.liftX = e.lift.x; e.liftY = e.lift.y; }
        if (hit || over) e.vy = 0;
        e.head.x = e.x + e.w / 2 - e.head.w / 2; e.head.y = e.y;
      }, dt);
      if (e.y > H) { this.echoEnd(e); return; }
      let press = false; // buttons for one hero only know their hero's echo
      for (const b of this.buttons) if (b.only === e.kind && overlap(e, { x: b.x + 4, y: b.ceil ? b.y : b.y + T - 12, w: T - 8, h: 12 })) { press = true; b.pressed = true; b.anim = Math.min(1, b.anim + dt * 40); if (!e.pressing) this.cue('echoPress', b.x + T / 2, b.y + T, e); }
      e.pressing = press;
    },

    /* ---- mine cart ---- */
    cartAt(c, s = c.s, way = c.way) { const t = c.tracks[way], leg = t.legs.find(l => s <= l.from + l.len) || t.legs[t.legs.length - 1], d = clamp(s - leg.from, 0, leg.len); return { x: leg.a.x + leg.dx * d, y: leg.a.y + leg.dy * d, leg }; },
    cartPut(c, s) { const q = this.cartAt(c, s); c.s = s; c.x = q.x; c.y = q.y; if (Math.abs(q.leg.dx) > .2) { c.angle = Math.atan(q.leg.dy / q.leg.dx); c.hx = Math.sign(q.leg.dx); } c.deck.x = c.x - C.CART.W / 2; c.deck.y = c.y - C.CART.FLOOR; },
    cartShut(c, at) { // a closed gate or barrier, a lit block or unbroken stone across the rail
      const r = { x: at.x - 30, y: at.y - 32, w: 60, h: 28 };
      return this.plats.some(p => p.gate && overlap(r, p)) || this.barriers.some(b => b.active && !['fire', 'water', 'box'].includes(b.elem) && overlap(r, b)) || this.blocks.some(b => b.on && overlap(r, b)) || this.cracks.some(k => !k.on && overlap(r, k));
    },
    updateCart(c, dt) {
      const R = C.CART, d = c.deck, total = () => c.tracks[c.way].total;
      // Aboard: lifted over the low step, from the side or when the cart comes along.
      for (const m of this.movers) {
        if (m === d.owner || m.wasDeck === d || m.vy < 0 || Math.abs(midX(m) - c.x) > R.W / 2 - 4) continue;
        const gap = m.y + m.h - d.y; if (gap > 1.5 && gap < R.STEP && (m.onGround || m.isBox) && this.roomAt(m, m.x, m.y - gap) && !(m.isBox && this.players.some(p => p.deck === d && overlap(p, { x: m.x, y: m.y - gap, w: m.w, h: m.h })))) { m.y -= gap; m.vy = 0; }
      }
      const on = K.carry(this, d, null, dt), crates = on.filter(m => m.isBox), crew = this.players.filter(p => !p.dead && (on.includes(p) || crates.includes(p.standing))), jay = crew.some(p => p.kind === 'fire'), jac = crew.find(p => p.kind === 'water'), aboard = (jay ? 1 : 0) + (jac ? 2 : 0);
      const boarded = aboard & ~c.aboard; c.aboard = aboard;
      for (const p of this.players) if (crew.includes(p)) p.hopFrom = d; else if (p.hopFrom === d && (p.dead || p.ride || p.onGround)) p.hopFrom = null;
      // A touch at an end it is not at calls it there.
      const reach = R.CALL * T;
      if (!crew.length && c.call < 0) c.ends.forEach((q, i) => { if (c.call < 0 && Math.hypot(c.x - q.x, c.y - q.y) > reach + 40 && this.players.some(p => !p.dead && p.onGround && Math.abs(midX(p) - q.x) < reach && Math.abs(p.y + p.h - q.y) < 12)) { c.call = i; c.fetch = true; c.mode = 'bell'; c.bell = R.BELL; this.cue('cartCall', q.x, q.y, c); } });
      if (boarded) c.call = -1;
      const along = c.dir * c.hx, push = crew.some(p => p.vx * along > 20 && (along > 0 ? p.x + p.w > d.x + d.w - 3 : p.x < d.x + 3));
      const brake = jac && jac.vx * along < -20 && (along > 0 ? jac.x < d.x + 3 : jac.x + jac.w > d.x + d.w - 3);
      if (c.mode === 'wait' || c.mode === 'halt') {
        c.v = 0; c.against = push && c.mode === 'halt' ? c.against + dt : 0;
        if (boarded || c.against > R.AGAIN) { c.mode = 'bell'; c.bell = R.BELL; c.against = 0; c.fetch = false; this.cue('cartBell', c.x, c.y, c); }
      } else if (c.mode === 'bell') {
        if (boarded) c.bell = R.BELL;
        if (!crew.length && c.call < 0) { c.mode = c.s > 0 && c.s < total() ? 'halt' : 'wait'; }
        else if ((c.bell -= dt) <= 0) { c.mode = 'run'; if (c.call < 0 && !c.loop) { if (c.s <= 0) c.dir = 1; else if (c.s >= total()) c.dir = -1; } this.cue('cartGo', c.x, c.y, c); }
      }
      if (c.mode === 'run') {
        if (c.call >= 0 && !c.loop) { const goal = Math.max(0, c.call - 1); c.dir = c.call === 0 || (c.way !== goal && c.s > c.fork) ? -1 : 1; }
        const up = this.players.filter(p => p.hopFrom === d), goal = c.speed * (up.length === 1 ? (up[0].kind === 'fire' ? R.FAST : R.SLOW) : 1); // whoever hops still counts, or the cart would not be there for the landing
        if (brake) { c.v = toward(c.v, 0, R.BRAKE * dt); this.cue('cartBrake', c.x - along * 24, c.y, c); if (!c.v) { c.mode = 'halt'; this.cue('cartStop', c.x, c.y, c); } }
        else c.v = toward(c.v, goal, R.GAIN * dt);
        if (c.v) this.rollCart(c, dt);
      } else K.carry(this, d, null, dt);
      // Away from its ends the sides hold whoever stands in it; a jump gets out.
      if (c.mode === 'run' || (c.s > 0 && c.s < total())) for (const m of this.movers) {
        const x = clamp(m.x, d.x, d.x + d.w - m.w), x0 = m.x; if (m.deck !== d || x === x0) continue;
        this.moveX(m, clamp(x - x0, -6, 6), !m.isBox); m.carryX = (m.carryX || 0) + m.x - x0;
        if (m.isBox) for (const p of crew) if (overlap(p, m)) this.moveX(p, midX(p) < midX(m) ? m.x - p.x - p.w : m.x + m.w - p.x, false, m); // heroes step aside for a crate that settles in
      }
      const end = !c.loop && c.s >= total() && c.mode !== 'run';
      c.far.on = c.loop ? c.laps > 0 : end && c.way === 0; c.side.on = end && c.way === 1;
    },
    rollCart(c, dt) {
      let s = c.s + c.v * c.dir * dt, stop = false; const t = c.tracks;
      if (c.fork !== Infinity && c.dir > 0 && c.s <= c.fork && s > c.fork) { const way = c.call > 0 ? c.call - 1 : this.trigger(c.when) ? 1 : 0; if (way !== c.way) { c.way = way; this.cue('cartFork', c.x, c.y, c); } }
      const total = t[c.way].total;
      if (c.loop && s >= total) { c.laps++; s -= total; c.way = 0; if (!c.aboard) { s = 0; stop = true; } }
      else if (s >= total) { s = total; stop = true; } else if (s <= 0 && c.dir < 0) { s = 0; stop = true; }
      const next = this.cartAt(c, s);
      if (this.cartShut(c, next)) { if (!c.blocked) this.cue('cartBump', c.x + c.dir * c.hx * 34, c.y, c); c.blocked = true; c.v = 0; return; }
      c.blocked = false; c.clack += c.v * dt; if (c.clack > C.CART.CLACK) { c.clack = 0; this.cue('cartRoll', c.x, c.y, c); }
      K.carry(this, c.deck, () => this.cartPut(c, s), dt);
      if (stop) { c.mode = 'wait'; c.v = 0; c.call = -1; c.deck.vx = 0; this.cue('cartStop', c.x, c.y, c); if (c.fetch && c.aboard) { c.mode = 'bell'; c.bell = C.CART.SCOOP; this.cue('cartBell', c.x, c.y, c); } c.fetch = false; } // whoever called it and was scooped up is taken along
    },

    // A hero whom a cart carries past a lever, or who jumps past it out of a moving cart, throws it as if walking.
    cartLevers() {
      for (const p of this.players) {
        const way = p.dead || Math.abs(p.vx) >= 5 ? 0 : p.deck ? p.deck.vx : p.drift || 0; if (Math.abs(way) < 20) continue;
        for (const l of this.levers) { const want = way > 0 ? 1 : 0; if ((l.only && p.kind !== l.only) || l.state === want || !overlap(p, { x: l.x + 6, y: l.y + 4, w: T - 12, h: T - 4 })) continue; l.state = want; this.cue('cartLever', l.x + T / 2, l.y + T / 2, l); }
      }
    },

    /* ---- glowing platforms ---- */
    updateGlow(g, dt) {
      const G = C.GLOW, was = g.left, r = grow(g, G.EDGE); let touched = 0;
      for (const m of this.movers) if (K.isHero(m) && overlap(m, r)) touched |= who(m);
      for (const p of this.players) if (p.ride && !p.dead && overlap(p, r)) touched |= who(p);
      const bowl = (this.braziers || []).some(b => b.on && Math.hypot(clamp(b.x + T / 2, g.x, g.x + g.w) - b.x - T / 2, clamp(b.y + T / 2, g.y, g.y + g.h) - b.y - T / 2) <= G.NEAR * T);
      g.kept = bowl || this.pips.some(p => p.flame > 0 && overlap(this.flameRect(p), g));
      const up = g.awake; g.awake = !g.when || this.trigger(g.when); // asleep it cannot be lit, but what glows fades in its own time
      if (g.awake && !up) this.cue('glowWake', midX(g), midY(g), g);
      const fresh = g.awake && ((touched & ~g.touched) || g.kept || (touched && !up)); g.touched = touched;
      g.left = fresh ? g.sec : Math.max(0, g.left - dt);
      if (g.left && !was) this.cue('glow', midX(g), midY(g), g);
      if (was > G.WARN && g.left && g.left <= G.WARN) this.cue('glowFade', midX(g), midY(g), g);
      if (was && !g.left) this.cue('glowOut', midX(g), midY(g), g);
      g.on = g.left > 0 && (g.body.on || g.h === SLAB || !this.movers.some(m => overlap(m, g))); g.body.on = g.on; // a thick one never closes on anybody
      if (g.on && g.h === SLAB) K.carry(this, g.body, null, dt);
    },

    /* ---- chimes and songs ---- */
    updateChimes(dt) {
      for (const c of this.chimes) {
        c.rest = Math.max(0, c.rest - dt);
        const on = this.movers.some(m => K.isHero(m) && m.onGround && midX(m) > c.x && midX(m) < c.x + T && Math.abs(m.y + m.h - c.y - T) < 12);
        if (on && !c.on && !c.rest) { c.rest = C.CHIME.REST; c.rung++; this.ring(c); }
        c.on = on;
      }
    },
    ring(c) {
      this.cue('chime', c.x + T / 2, c.y + T, c);
      for (const s of this.songs) {
        if (s.on) continue;
        const at = s.board || { x: c.x + T / 2, y: c.y };
        if (s.notes[s.k] === c.note) s.k++; else { if (s.k) this.cue('songWrong', at.x, at.y, s); s.k = s.notes[0] === c.note ? 1 : 0; }
        if (s.k >= s.notes.length) { s.on = true; this.cue('song', at.x, at.y, s); }
      }
    }
  });

  const MODES = ['wait', 'bell', 'run', 'halt'], STATES = ['idle', 'rec', 'play'], HERO = [null, 'fire', 'water'];
  K.add({
    lists: ['echoes', 'carts', 'cartEnds', 'glows', 'chimes', 'songs'], build,
    step(lv, dt) {
      for (const c of lv.carts) lv.updateCart(c, dt);
      if (lv.carts.length) lv.cartLevers();
      for (const e of lv.echoes) lv.updateEcho(e, dt);
      for (const g of lv.glows) lv.updateGlow(g, dt);
      lv.updateChimes(dt);
    },
    late(lv, dt) { lv.recordEchoes(dt); },
    pack: lv => [
      lv.echoes.map(e => [STATES.indexOf(e.state), K.near(e.t), HERO.indexOf(e.kind), ...e.live ? [Math.round(e.x), Math.round(e.y)] : []]),
      lv.carts.map(c => [Math.round(c.s), Math.round(c.v), c.dir, MODES.indexOf(c.mode), c.way, c.call, c.laps]),
      lv.glows.map(g => K.near(g.left, 1)), lv.chimes.map(c => c.rung), lv.songs.map(s => s.on ? -1 : s.k)
    ],
    apply(lv, [echoes, carts, glows, chimes, songs], mine) {
      lv.echoes.forEach((e, i) => {
        const [st, t, k, x, y] = echoes[i], state = STATES[st], p = lv.players.find(p => p.kind === HERO[k]); if (!state) return;
        if (lv.overruled(e, st, STATES.indexOf(e.state))) {
          if (state === 'idle') lv.echoEnd(e);
          else if (state === 'rec' && p && !p.dead) { lv.echoStart(e, p); e.t = t; }
          else if (state === 'play') { // without a recording of its own it follows the host's words
            const tape = []; for (let n = e.tail; n; n = n.prev) tape.push({ dx: n.dx, dy: n.dy, g: n.g, face: n.face });
            e.kind = HERO[k] || 'fire'; if (!e.tail && Number.isFinite(x)) { e.x0 = x; e.y0 = y; } lv.echoPlay(e, Object.freeze(tape.reverse())); e.t = t;
          }
        }
        if (e.state !== state) return;
        if (state === 'play' && Math.abs(t - e.t) > .25) e.t = t;
        if (!e.live || !Number.isFinite(x)) return;
        const far = Math.hypot(x - e.x, y - e.y); if (far > 12) K.told(lv, mine, [e.head], () => { const f = far > 2 * T || !e.tape.length ? 1 : .35; e.x = lerp(e.x, x, f); e.y = lerp(e.y, y, f); e.head.x = e.x + e.w / 2 - e.head.w / 2; e.head.y = e.y; e.lift = null; });
      });
      lv.carts.forEach((c, i) => {
        const [s, v, dir, m, way, call, laps] = carts[i], mode = MODES[m]; if (!mode || !c.tracks[way]) return;
        if (lv.overruled(c, m * 10 + way, MODES.indexOf(c.mode) * 10 + c.way)) { c.mode = mode; c.bell = C.CART.BELL; if (way !== c.way) K.told(lv, mine, [c.deck], () => { c.way = way; lv.cartPut(c, s); }); }
        if (c.mode === 'run') { c.dir = dir < 0 ? -1 : 1; c.call = clamp(call | 0, -1, c.ends.length - 1); } if (laps > c.laps) c.laps = laps;
        const total = c.tracks[c.way].total, off = s - c.s, far = Math.abs(off); if (c.way !== way) return;
        if (far > 14 || (far > 1 && c.mode !== 'run' && mode === c.mode)) K.told(lv, mine, [c.deck], () => { lv.cartPut(c, clamp(far > 3 * T ? s : c.s + off * .35, 0, total)); }); if (far > 14) c.v = v;
      });
      lv.glows.forEach((g, i) => { const left = glows[i]; if (lv.overruled(g, left > 0, g.left > 0) || (left && g.left && Math.abs(left - g.left) > .6)) g.left = left; });
      lv.chimes.forEach((c, i) => { if (chimes[i] > c.rung) { c.rung = chimes[i]; lv.cue('chime', c.x + T / 2, c.y + T, c); } });
      lv.songs.forEach((s, i) => { const k = songs[i]; if (k < 0) { if (!s.on) { s.on = true; s.k = s.notes.length; lv.cue('song', s.board?.x ?? W / 2, s.board?.y ?? H / 2, s); } } else if (lv.overruled(s, k, s.k)) { s.k = k; s.on = false; } });
    }
  });
}
