'use strict';
/* =========================================================================
   Rising Tide — endless co-op climb (Arcade).
   A seeded shaft grows upward one hand-written "section" at a time. Every
   next ledge is placed inside the reach of a real jump, so a run can always
   continue. Below, a tide rises and keeps changing element: the matching
   hero can surf it, everyone else has to stay above it.
   Heroes are ordinary Player objects; only the world around them differs.
   ========================================================================= */
(() => {
  const X0 = 5 * T, X1 = 27 * T, INNER = X1 - X0, M = T;      // shaft interior; one metre is one tile
  const FLOOR = 19 * T, LEDGE = 16, HEAD = 10;
  const HATCH_NEAR = 60, COMBO_TIME = 4.2, WARN = 3.6;
  const still = () => motionPreference.matches;
  const other = kind => kind === 'fire' ? 'water' : 'fire';

  /* ---------------- look ---------------- */
  const REALMS = [
    { name: 'The Coral Abyss', image: 's3-coral-abyss.webp', accent: '#8eecdf', stone: '#32616c', seam: '#173540', shade: 'rgba(4,20,34,.42)' },
    { name: 'The Magma Caldera', image: 's3-magma-caldera.webp', accent: '#ffbe83', stone: '#675049', seam: '#35242d', shade: 'rgba(22,10,12,.46)' },
    { name: 'The Gravity Spire', image: 's3-gravity-spire.webp', accent: '#dbc0ff', stone: '#585075', seam: '#2c2343', shade: 'rgba(14,10,36,.42)' },
    { name: 'The Astral Nexus', image: 's3-astral-nexus.webp', accent: '#9fddff', stone: '#3d5076', seam: '#141f3e', shade: 'rgba(6,8,26,.42)' }
  ];
  const REALM_M = 55;                                          // metres per realm
  const TIDES = {
    lava: { name: 'LAVA', safe: 'fire', top: '#ffd27a', a: '#ff7a26', b: '#c92f12', c: '#5c0f08', glow: '255,120,50' },
    water: { name: 'WATER', safe: 'water', top: '#c4f3ff', a: '#36a4f0', b: '#1660b8', c: '#0a2a62', glow: '80,180,255' },
    goo: { name: 'GOO', safe: null, top: '#e2ff9a', a: '#86cc33', b: '#4a8f1c', c: '#1d420c', glow: '150,255,90' }
  };
  const art = {};
  function image(file) {
    if (!art[file]) { art[file] = new Image(); art[file].src = 'assets/' + file; }
    const im = art[file]; return im.complete && im.naturalWidth ? im : null;
  }
  const sheet = (w, h, draw, scale = DPR) => {
    const c = document.createElement('canvas'); c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
    const g = c.getContext('2d'); g.scale(scale, scale); g.lineJoin = g.lineCap = 'round'; draw(g); return c;
  };
  // Element glyphs double as the colour-blind cue on ledges, wisps and the forecast.
  function glyph(g, kind, x, y, s, color) {
    g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = color; g.beginPath();
    if (kind === 'fire' || kind === 'lava') { g.moveTo(0, -7); g.bezierCurveTo(6, -1, 5, 6, 0, 6); g.bezierCurveTo(-6, 6, -5.5, 0, -3, -2); g.quadraticCurveTo(-2, 0, -1, 0); g.quadraticCurveTo(-1.5, -4, 0, -7); }
    else if (kind === 'water') { g.moveTo(0, -7); g.bezierCurveTo(7, 2, 4, 6.5, 0, 6.5); g.bezierCurveTo(-4, 6.5, -7, 2, 0, -7); }
    else { g.arc(0, -1, 5.6, Math.PI, 0); g.lineTo(5.6, 6); g.quadraticCurveTo(3.8, 3, 2, 6); g.quadraticCurveTo(0, 3, -2, 6); g.quadraticCurveTo(-3.8, 3, -5.6, 6); }
    g.closePath(); g.fill();
    if (kind === 'goo') { g.fillStyle = 'rgba(10,30,8,.85)'; g.beginPath(); g.arc(-2, -1, 1.3, 0, 7); g.arc(2, -1, 1.3, 0, 7); g.fill(); }
    g.restore();
  }

  /* ---------------- generation ---------------- */
  const airTime = dy => (JUMP_V + Math.sqrt(Math.max(0, JUMP_V * JUMP_V - 2 * GRAV * dy))) / GRAV;
  // Horizontal gap a hero is asked to clear while rising dy: 70% of what the physics allows.
  const reach = dy => MOVE * airTime(dy) * 0.7;

  class Shaft {
    constructor(seed, solo) {
      let s = seed >>> 0 || 1;
      this.rand = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      this.solo = solo; this.ledges = []; this.gems = []; this.springs = []; this.plates = []; this.wisps = []; this.pickups = []; this.route = []; this.rooms = [];
      this.last = ''; this.nextPickup = 16; this.alt = 0;
      const ground = this.ledge(X0, FLOOR, INNER, { type: 'floor', solid: true, h: 200 });
      this.y = FLOOR; this.prev = { fire: ground, water: ground };
      this.zigzag(3); this.rest();
    }
    r(a, b) { return a + (b - a) * this.rand(); }
    metres(y = this.y) { return (FLOOR - y) / M; }
    get hard() { return Math.min(1, this.metres() / 260); }
    ledge(x, y, w, o = {}) {
      const l = { x, y, w, h: LEDGE, thin: true, type: 'stone', elem: null, bx: x, amp: 0, sp: 0, ph: 0, load: 0, gone: 0, pop: 0, ...o };
      if (l.solid) l.thin = false;
      this.ledges.push(l); return l;
    }
    // Pick an x that every hero who needs this ledge can reach from where they stand.
    place(prevs, dy, w, o = {}) {
      const gap = reach(dy); let lo = X0 + 4, hi = X1 - 4 - w;
      for (const p of prevs) { lo = Math.max(lo, p.bx - gap - w); hi = Math.min(hi, p.bx + p.w + gap); }
      if (o.min !== undefined) lo = Math.max(lo, Math.min(hi, o.min));
      if (o.max !== undefined) hi = Math.min(hi, Math.max(lo, o.max));
      if (hi < lo && prevs.length > 1) {                       // ladders ended far apart: widen the ledge to meet both
        const [a, b] = prevs[0].bx < prevs[1].bx ? prevs : [prevs[1], prevs[0]]; lo = hi = a.bx + a.w + gap * 0.8; w = Math.max(w, b.bx - gap * 0.8 - lo);
      }
      if (hi < lo) hi = lo = clamp((lo + hi) / 2, X0 + 4, X1 - 4 - w);
      const c = prevs[0].bx + prevs[0].w / 2; let x = lo, far = -1;
      for (let i = 0; i < 3; i++) { const t = this.r(lo, hi), d = Math.min(200, Math.abs(t + w / 2 - c)); if (d > far) { far = d; x = t; } }
      return this.ledge(x, this.y - dy, w, o);
    }
    step(kind, ledge, extra) { const e = { kind, fire: ledge, water: ledge, ...extra }; this.route.push(e); this.prev = { fire: e.fire, water: e.water }; this.y = ledge ? ledge.y : e.fire.y; return e; }
    both() { return this.prev.fire === this.prev.water ? [this.prev.fire] : [this.prev.fire, this.prev.water]; }
    dy(lo = 70, hi = 92) { return this.r(lo, lerp(hi - 8, hi, this.hard)); }
    gem(x, y, kind) { this.gems.push({ x: clamp(x, X0 + 16, X1 - 16), y, kind: kind || (this.alt++ % 2 ? 'water' : 'fire'), got: false, ph: this.r(0, 6) }); }
    gemsOver(l, n = 1) { for (let i = 0; i < n; i++) this.gem(l.bx + l.w * (i + 1) / (n + 1), l.y - 30, l.elem); }

    grow() {
      const m = this.metres(), pool = ['zigzag', 'zigzag'];
      if (m > 8) pool.push('spring');
      if (m > 12) pool.push('elemental', 'elemental');
      if (m > 22) pool.push('crumble');
      if (m > 30) pool.push('hatch', this.solo ? 'crumble' : 'boost');
      if (m > 45) pool.push('movers', 'movers');
      if (m > 80) pool.push('gauntlet', 'gauntlet', 'elemental');
      let pick; do pick = pool[Math.floor(this.rand() * pool.length)]; while (pick === this.last && pool.length > 3);
      if (!this.met && m > 12) { pick = 'elemental'; this.met = 1; } else if (this.met === 1 && m > 30) { pick = 'hatch'; this.met = 2; }
      this.last = pick; this.rooms.push({ y: this.y, kind: pick }); this[pick](); this.rest(pick === 'spring');
    }
    width(a = 5, b = 3) { return Math.round(lerp(a, b, this.hard) * T + this.r(-10, 26)); }
    zigzag(n = 3 + Math.floor(this.rand() * 3)) {
      for (let i = 0; i < n; i++) {
        const l = this.place(this.both(), this.dy(), this.width()); this.step('jump', l);
        if (this.rand() < 0.75) this.gemsOver(l, this.rand() < 0.3 ? 2 : 1);
      }
    }
    crumble(n = 3 + Math.floor(this.rand() * 3)) {
      for (let i = 0; i < n; i++) { const l = this.place(this.both(), this.dy(68, 86), this.width(4.4, 3), { type: 'crumble' }); this.step('jump', l); if (i % 2) this.gemsOver(l); }
    }
    movers(n = 2 + Math.floor(this.rand() * 2)) {
      for (let i = 0; i < n; i++) {
        const w = this.width(4.4, 3.4), l = this.place(this.both(), this.dy(66, 82), w, { type: 'mover' });
        l.amp = Math.min(this.r(40, 96), l.bx - X0 - 4, X1 - 4 - w - l.bx); if (l.amp < 22) l.amp = 0;
        l.sp = lerp(0.9, 1.5, this.hard); l.ph = this.r(0, 6); this.step('jump', l); this.gemsOver(l);
      }
    }
    // Each hero has a ladder only they can stand on; alone, you alternate elements to use one ladder.
    elemental(n = 3 + Math.floor(this.rand() * 2)) {
      if (this.solo) {
        let e = this.rand() < 0.5 ? 'fire' : 'water';
        for (let i = 0; i < n + 1; i++) { const l = this.place(this.both(), this.dy(68, 84), this.width(4.6, 3.4), { elem: e }); this.step('jump', l); this.gemsOver(l); if (this.rand() < 0.75) e = other(e); }
        return;
      }
      const left = this.rand() < 0.5 ? 'fire' : 'water', mid = (X0 + X1) / 2;
      for (let i = 0; i < n; i++) {
        const dy = this.dy(68, 84), made = {};
        for (const k of ['fire', 'water']) {
          const w = this.width(4, 3), side = k === left ? { max: mid - w - 26 } : { min: mid + 26 };
          made[k] = this.place([this.prev[k]], dy, w, { elem: k, ...side }); this.gemsOver(made[k]);
        }
        this.step('jump', null, made);
      }
    }
    gauntlet() {
      for (let i = 0; i < 5; i++) {
        const roll = this.rand(), o = roll < 0.35 ? { type: 'crumble' } : roll < 0.65 && this.both()[0].type !== 'crumble' ? { type: 'mover' } : {};   // never wait for a mover on a crumbling ledge
        const w = this.width(4, 2.8), l = this.place(this.both(), this.dy(70, 88), w, o);
        if (l.type === 'mover') { l.amp = Math.max(0, Math.min(70, l.bx - X0 - 4, X1 - 4 - w - l.bx)); l.sp = 1.3; l.ph = this.r(0, 6); }
        this.step('jump', l); this.gemsOver(l);
      }
    }
    spring() {
      const base = this.both()[0], sx = clamp(base.bx + this.r(0.25, 0.75) * base.w, X0 + 30, X1 - 30);
      const sp = { x: sx - T / 2, y: base.y - T, anim: 0, base }; this.springs.push(sp);
      const w = 6 * T, x = clamp(sx - w / 2 + this.r(-90, 90), X0 + 4, X1 - 4 - w), l = this.ledge(x, base.y - 226, w);
      for (let i = 0; i < 4; i++) this.gem(sx + (x + w / 2 - sx) * i / 5, base.y - 78 - i * 44);
      this.step('spring', l, { spring: sp });
    }
    // A stone floor with a hatch. One hero holds a plate for the other, then they trade places.
    hatch() {
      const y0 = this.y - 78, wide = 17 * T, flip = this.rand() < 0.5;
      const base = this.ledge(clamp(this.both()[0].bx + this.both()[0].w / 2 - wide / 2, X0 + 4, X1 - 4 - wide), y0, wide); this.step('jump', base);
      const yf = y0 - 190, hx = flip ? base.x + 5 * T : base.x + wide - 8 * T, hw = 3 * T;
      const room = { type: 'hatch', open: 0, left: 0, forced: false, near: y0 + HATCH_NEAR, plates: [] };
      const step = this.ledge(hx - T / 2, yf + 92, hw + T, {}); this.step('jump', step);
      const a = this.ledge(X0, yf, hx - X0, { type: 'floor', solid: true, h: 28 }), b = this.ledge(hx + hw, yf, X1 - hx - hw, { type: 'floor', solid: true, h: 28 });
      room.door = this.ledge(hx, yf, hw, { type: 'door', solid: true, h: 28, room });
      const plate = (x, y) => { const p = { x, y: y - 8, w: 52, h: 10, room, on: false, anim: 0 }; room.plates.push(p); this.plates.push(p); return p; };
      const low = plate(flip ? base.x + wide - 76 : base.x + 24, y0), land = b.w > a.w ? b : a;
      const high = plate(land === b ? b.x + b.w - 110 : a.x + 58, yf);
      this.gemsOver(land, 3); this.step('hatch', land, { room, low, high, stand: step });
    }
    // A shelf just out of reach: 115 px of jump, plus a partner's head to jump from.
    boost() {
      const base = this.both()[0], room = { type: 'boost', open: 0, left: 0, forced: false, near: base.y + HATCH_NEAR + 60, plates: [], latch: true };
      const cx = clamp(base.bx + base.w / 2 + this.r(-60, 60), X0 + 130, X1 - 130);
      const shelf = room.shelf = this.ledge(cx - 126, base.y - 150, 252);
      const helper = this.ledge(cx + (this.rand() < 0.5 ? -1 : 1) * 100 - 54, base.y - 76, 108, { type: 'light', room });
      const rune = { x: cx - 26, y: shelf.y - 8, w: 52, h: 10, room, on: false, anim: 0 }; room.plates.push(rune); this.plates.push(rune);
      this.gem(cx - 70, shelf.y - 30); this.gem(cx + 70, shelf.y - 30);
      this.step('boost', shelf, { room, helper, rune, base });
    }
    rest() {
      const w = Math.round(lerp(10, 7, this.hard)) * T, l = this.place(this.both(), this.dy(68, 80), w), m = this.metres(l.y); this.step('jump', l);
      if (m > this.nextPickup) {
        const kinds = ['freeze', 'magnet', 'shield']; this.nextPickup = m + this.r(22, 34);
        this.pickups.push({ x: l.x + l.w * this.r(0.2, 0.8), y: l.y - 34, kind: kinds[Math.floor(this.rand() * 3)], got: false });
      } else if (m > 35 && this.rand() < 0.3 + this.hard * 0.45) {
        this.wisps.push({ x: l.x + l.w / 2, y: l.y - 24, x0: l.x + 26, x1: l.x + l.w - 26, kind: this.rand() < 0.5 ? 'fire' : 'water', dir: this.rand() < 0.5 ? -1 : 1, sp: lerp(55, 105, this.hard), gone: false });
      } else this.gemsOver(l, 2);
    }
  }

  /* ---------------- run ---------------- */
  const HINTS = {
    elemental: solo => solo ? 'Glowing ledges hold one element. Shift swaps yours, even in mid-air.' : 'Ember ledges hold only Jay. Tide ledges hold only Jac.',
    hatch: solo => solo ? 'Step on the plate, then hurry through the hatch.' : 'Hold the plate so your partner can climb, then trade places.',
    boost: () => 'Too high? Jump from your partner\'s head.',
    spring: () => 'Steam springs throw you several ledges up.',
    crumble: () => 'Cracked ledges give way. Keep moving.',
    movers: () => 'These ledges carry you along.'
  };

  class Run {
    constructor(opts) {
      this.solo = opts.players === 'solo'; this.noTide = !!opts.noTide;
      this.shaft = new Shaft(opts.seed, this.solo); $('creditLine').style.visibility = 'hidden';
      const lv = this.lv = Object.create(Level.prototype);
      Object.assign(lv, { players: [], boxes: [], plats: [], gems: [], doors: [], particles: [], feedback: [], liquids: [], grid: {}, season: 3, index: 0, def: {}, dark: 0, time: 0, dying: 0, done: false, deaths: 0, states: {} });
      const run = this;
      lv.solid = x => x < 5 || x >= 27;
      lv.liquidAt = () => null;
      lv.kill = () => {};                                       // campaign bounds do not apply here
      lv.solidsFor = m => run.solidsFor(m);
      // One-way ledges never block sideways movement.
      lv.moveX = function (...a) { run.sideways = true; const hit = Level.prototype.moveX.apply(this, a); run.sideways = false; return hit; };
      const hero = (kind, x) => {
        const p = new Player(kind, x, FLOOR - PH);
        p.head = { x: p.x, y: p.y, w: PW, h: HEAD, thin: true, owner: p }; p.foot = FLOOR; p.safe = 0; p.stun = 0; p.shield = 0; p.magnet = 0; p.bubble = null; lv.players.push(p); return p;
      };
      const mid = (X0 + X1) / 2;
      if (this.solo) hero('fire', mid - 13); else { hero('fire', mid - 60); hero('water', mid + 34); }
      this.hearts = 3; this.t = 0; this.cam = 0; this.high = 0; this.points = 0; this.combo = 0; this.comboT = 0; this.bestCombo = 0; this.gemCount = 0; this.revives = 0;
      this.lastKind = null; this.freeze = 0; this.dead = false; this.told = new Set(); this.realm = 0; this.banner = null; this.surf = 0;
      const first = this.solo ? 'lava' : this.shaft.rand() < 0.5 ? 'lava' : 'water';
      this.tide = { y: FLOOR + 330, kind: first, next: [], left: 15, calm: 0, lastTick: 0 }; this.forecast();
      const saved = Save.data.arcade && Save.data.arcade.ascentHeight; this.bestHeight = saved && saved[opts.players] || 0; this.mode = opts.players;
      while (this.shaft.y > -900) this.shaft.grow();
    }
    /* collisions: one-way ledges, element filters, hatches and partners' heads */
    solidsFor(m) {
      const r = [], foot = m.foot;
      for (const l of this.shaft.ledges) {
        if (l.y > m.y + 90 || l.y + l.h < m.y - 50 || l.gone > 0) continue;
        if (l.elem && l.elem !== m.kind) continue;
        if (l.room && l.type === 'light' && !l.room.open) continue;
        if (l.type === 'door' && l.room.done) { if (!this.sideways && foot <= l.y + 2 && m.vy >= 0) r.push(l); continue; }
        if (l.solid) { if (l.type === 'door' && (l.room.open || (l.pass && l.pass.has(m)))) continue; r.push(l); continue; }
        if (!this.sideways && foot <= l.y + 2 && m.vy >= 0) r.push(l);
      }
      if (this.sideways) return r;
      for (const q of this.lv.players) if (q !== m && !q.dead && m.vy >= 0 && foot <= q.head.y + 3) r.push(q.head);
      return r;
    }
    say(text, ms = 3200) { UI.toast(text, ms); }
    pop(x, y, text, color = '#ffe4a0', life = 1.2) { this.lv.feedback.push({ x, y, text, color, life }); }
    alive() { return this.lv.players.filter(p => !p.dead); }
    multiplier() { return Math.min(8, 1 + Math.floor(this.combo / 4)); }
    score() { return Math.floor(this.high) * 10 + this.points; }

    update(dt) {
      const lv = this.lv, ps = lv.players;
      this.t += dt; lv.time = this.t;
      for (const f of lv.feedback) f.life -= dt; lv.feedback = lv.feedback.filter(f => f.life > 0);
      lv.updateParticles(dt); for (const p of ps) p.animate(dt);
      if (this.banner && (this.banner.t -= dt) <= 0) this.banner = null;
      if (this.dead) { this.tide.y -= 30 * dt; return; }
      if (this.solo && ps[0].kind !== Game.active) { ps[0].kind = Game.active; lv.burst(ps[0].x + 13, ps[0].y + 24, ps[0].kind === 'fire' ? '#ffb36b' : '#9fe6ff', 14, 130, true); }
      this.moveWorld(dt);
      // The hero underneath moves first so a rider travels with them.
      const order = ps.length === 2 && ps[0].standing === ps[1].head ? [ps[1], ps[0]] : ps;
      for (const p of order) this.moveHero(p, dt);
      this.mechanisms(dt); this.collect(dt); this.moveWisps(dt); this.moveTide(dt); this.touchTide(dt); this.bubbles(dt); this.follow(dt);
      if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
      while (this.shaft.y > this.cam - 1100) this.shaft.grow();
      this.prune();
    }
    moveWorld(dt) {
      for (const l of this.shaft.ledges) {
        l.pop = Math.max(0, l.pop - dt * 3);
        if (l.amp) {
          const was = l.x; l.x = l.bx + Math.sin(this.t * l.sp + l.ph) * l.amp;
          for (const p of this.lv.players) if (!p.dead && p.standing === l) this.lv.moveX(p, l.x - was);
        } else if (l.type === 'crumble') {
          if (l.gone > 0) { l.gone -= dt; if (l.gone <= 0) { l.gone = 0; l.load = 0; l.pop = 1; } continue; }
          if (this.lv.players.some(p => !p.dead && p.onGround && p.standing === l)) l.load += dt; else l.load = Math.max(0, l.load - dt * 0.4);
          if (l.load > 0.72) { l.gone = 2.6; Audio.land(); for (let i = 0; i < 3; i++) this.lv.burst(l.x + l.w * (i + .5) / 3, l.y + 6, '#a9977c', 5, 90); }
        }
      }
    }
    moveHero(p, dt) {
      if (p.dead) return;
      const lv = this.lv, x = p.x, y = p.y, rider = lv.players.find(q => q !== p && !q.dead && q.standing === p.head);
      p.foot = p.y + p.h; p.safe = Math.max(0, p.safe - dt); p.magnet = Math.max(0, p.magnet - dt); p.stun = Math.max(0, p.stun - dt);
      const held = p.controls;
      if (p.stun > 0) p.controls = () => ({ l: 0, r: 0, j: 0, jp: 0 });
      const vx = p.vx; p.update(lv, dt); if (p.stun > 0) { p.vx = vx * (1 - dt * 2); } delete p.controls; void held;
      if (rider) {
        rider.foot = rider.y + rider.h; lv.moveX(rider, p.x - x);
        // Carry straight up unless a stone floor is in the way.
        const dy = p.y - y; if (dy) { rider.y += dy; if (dy < 0 && this.shaft.ledges.some(l => l.solid && !(l.room && l.room.open) && overlap(rider, l))) { rider.y -= dy; } }
      }
      p.head.x = p.x; p.head.y = p.y; p.foot = p.y + p.h;
      if (p.onGround && p.standing && !p.standing.owner) p.home = p.standing;
      for (const s of this.shaft.springs) {
        s.anim = Math.max(0, s.anim - dt * 2);
        if (p.vy < -80 || !overlap(p, { x: s.x + 4, y: s.y + T - 14, w: T - 8, h: 14 })) continue;
        p.vy = -SPRING_V; p.onGround = false; p.standing = null; p.coyote = 0; p.sprung = 0.5; p.stretch = 1; s.anim = 1; Audio.spring(); Fx.shake(3);
        lv.burst(s.x + T / 2, s.y + T - 8, '#e8fff8', 14, 150, true); this.hold(1);
      }
    }
    mechanisms(dt) {
      const heroes = this.alive(), alone = heroes.length < 2, rooms = new Set();
      for (const l of this.shaft.plates) {
        const on = heroes.some(p => overlap(p, l) || (l.room.shelf && p.standing === l.room.shelf)); if (on && !l.on) { Audio.button(); this.lv.burst(l.x + l.w / 2, l.y, '#ffe49e', 8, 70, true); }
        l.on = on; l.anim = lerp(l.anim, on ? 1 : 0, Math.min(1, dt * 14)); rooms.add(l.room);
      }
      for (const room of rooms) {
        if (this.tide.y < room.near && !room.forced && !this.noTide) { room.forced = true; }
        const pressed = room.plates.some(p => p.on);
        if (pressed) room.left = room.type === 'boost' ? 1e9 : alone ? 5 : 0.35; else room.left = Math.max(0, room.left - dt);
        const open = room.forced || room.left > 0 || (room.type === 'boost' && alone);
        if (open !== !!room.open) {
          room.open = open ? 1 : 0; Audio.bridge();
          if (room.door && !open) room.door.pass = new Set(this.lv.players.filter(p => overlap(p, room.door)));
        }
        // Everyone through: from now on the hatch only stops a fall.
        if (room.door && !room.done && heroes.every(p => p.onGround && p.y + p.h <= room.door.y + 2)) room.done = true;
        if (room.door && room.door.pass) for (const p of room.door.pass) if (!overlap(p, room.door)) room.door.pass.delete(p);
      }
    }
    hold(s) { if (this.combo) this.comboT = Math.min(COMBO_TIME, this.comboT + s); }
    collect() {
      const lv = this.lv;
      for (const p of this.alive()) {
        const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
        for (const g of this.shaft.gems) {
          if (g.got) continue;
          const dx = cx - g.x, dy = cy - g.y, d = Math.hypot(dx, dy);
          if (p.magnet > 0 && d < 190) { g.x += dx / d * 6; g.y += dy / d * 6; }
          if (Math.abs(dx) > 25 || Math.abs(dy) > 37 || (g.kind !== p.kind && !(p.magnet > 0))) continue;
          g.got = true; this.gemCount++; const team = this.lastKind && this.lastKind !== p.kind; this.lastKind = p.kind;
          this.combo += team ? 2 : 1; this.comboT = COMBO_TIME; this.bestCombo = Math.max(this.bestCombo, this.multiplier());
          const pts = 25 * this.multiplier(); this.points += pts;
          Audio.gem(p.kind === 'fire'); if (this.combo > 3) Audio.tone(500 + Math.min(20, this.combo) * 45, 0.1, 'triangle', 0.08, 0, 0.06);
          lv.burst(g.x, g.y, p.kind === 'fire' ? '#ffb36b' : '#9fe6ff', 10, 120, true); this.pop(g.x, g.y, '+' + pts, team ? '#ffe4a0' : p.kind === 'fire' ? '#ffc18a' : '#a1eaff', 1);
        }
        for (const k of this.shaft.pickups) {
          if (k.got || Math.abs(cx - k.x) > 30 || Math.abs(cy - k.y) > 40) continue;
          k.got = true; this.points += 100; Audio.win(); Fx.flash('#fff6cf', 0.2); lv.burst(k.x, k.y, '#ffe9a8', 24, 170, true);
          if (k.kind === 'freeze') { this.freeze = 7; this.pop(k.x, k.y, 'The tide freezes!', '#d9f6ff', 1.8); }
          else for (const q of this.lv.players) if (k.kind === 'magnet') q.magnet = 10; else q.shield = 1;
          if (k.kind === 'magnet') this.pop(k.x, k.y, 'Every gem comes to you', '#ffe4a0', 1.8);
          if (k.kind === 'shield') this.pop(k.x, k.y, this.solo ? 'Shield ready' : 'Shields ready', '#ffe4a0', 1.8);
        }
      }
    }
    moveWisps(dt) {
      for (const w of this.shaft.wisps) {
        if (w.gone) continue;
        w.x += w.dir * w.sp * dt; if (w.x < w.x0) w.dir = 1; else if (w.x > w.x1) w.dir = -1;
        for (const p of this.alive()) {
          if (Math.abs(p.x + 13 - w.x) > 25 || Math.abs(p.y + 23 - w.y) > 34) continue;
          if (p.kind === w.kind) { w.gone = true; this.points += 75; this.combo++; this.comboT = COMBO_TIME; Audio.gem(p.kind === 'fire'); this.lv.burst(w.x, w.y, w.kind === 'fire' ? '#ffb36b' : '#9fe6ff', 22, 170, true); this.pop(w.x, w.y, 'Wisp caught +75'); break; }
          if (p.safe > 0) continue;
          p.safe = 1.4; p.stun = 0.35; p.vx = (p.x + 13 < w.x ? -1 : 1) * 260; p.vy = -260; p.onGround = false; this.combo = 0; this.comboT = 0;
          Audio.die(p.kind === 'fire'); Fx.shake(6); this.lv.burst(p.x + 13, p.y + 20, w.kind === 'fire' ? '#ff9a4d' : '#7fd4ff', 14, 160, true); this.pop(p.x + 13, p.y, 'Combo lost', '#ffb0a0');
        }
      }
    }
    forecast() {
      const td = this.tide;
      while (td.next.length < 3) {
        const prev = td.next[td.next.length - 1] || td.kind; this.phase = (this.phase || 1) + 1;
        const bag = this.phase < 3 ? ['lava', 'water'] : ['lava', 'water', 'goo']; let k;
        do k = bag[Math.floor(this.shaft.rand() * bag.length)]; while (k === prev); td.next.push(k);
      }
    }
    speed() { const k = this.tide.kind; return (24 + 40 * (1 - Math.exp(-this.t / 140)) + Math.min(80, this.t * 0.09)) * (k === 'goo' ? 0.88 : k === 'water' ? 1.05 : 1); }
    moveTide(dt) {
      const td = this.tide; if (this.noTide) { td.y = this.cam + H + 400; return; }
      if (this.freeze > 0) { this.freeze -= dt; if (this.freeze <= 0) { this.freeze = 0; Audio.phase(); } return; }
      td.left -= dt; td.calm = Math.max(0, td.calm - dt);
      const low = Math.max(...this.alive().map(p => p.y + p.h)), lag = td.y - low;
      const warn = td.left < WARN;
      if (warn) { const n = Math.ceil(td.left); if (n !== td.lastTick && n > 0) { td.lastTick = n; Audio.tone(n === 1 ? 620 : 440, 0.12, 'triangle', 0.16); } }
      let v = this.speed() * (td.calm > 0 ? 0.25 : warn ? 0.55 : 1);
      if (lag > 400) v += Math.min(320, (lag - 400) * 1.2);       // never lets a fast climber forget about it
      td.y -= v * dt;
      if (td.left <= 0) {
        td.kind = td.next.shift(); this.forecast(); td.left = Math.max(8.5, 13 - this.t / 45); td.calm = 1.4; td.lastTick = 0; Audio.phase(); Audio.noise(0.4, 0.14, 0, 900); Fx.shake(4); Fx.flash(TIDES[td.kind].a, 0.16);
      }
    }
    touchTide(dt) {
      const td = this.tide, safe = TIDES[td.kind].safe; let surfing = false;
      for (const p of this.alive()) {
        const deep = p.y + p.h - td.y;
        if (deep < 9) continue;
        if (this.freeze > 0 && deep < 30 && p.vy >= 0) { p.foot = p.y + p.h; p.y = td.y + 8 - p.h; p.vy = 0; p.onGround = true; p.standing = null; continue; }
        if (p.kind === safe || this.freeze > 0) {
          surfing = true;
          if (p.vy >= 0) {                                       // float: rise to the surface and be ready to jump
            p.foot = p.y + p.h; const up = Math.min(190 * dt, deep - 13); p.vy = 0;
            if (up > 0) this.lv.moveY(p, -up); else p.y = Math.min(p.y, td.y + 13 - p.h);
            p.onGround = true; p.standing = null; p.coyote = 0.09;
          }
          continue;
        }
        if (p.safe > 0) { if (p.vy > -300) this.bounce(p); continue; }
        if (p.shield) { p.shield = 0; p.safe = 1.6; this.bounce(p); this.pop(p.x + 13, p.y - 10, 'Shield broken', '#ffe4a0'); Fx.shake(5); continue; }
        this.hurt(p, 'tide');
      }
      this.surf = surfing ? this.surf + dt : 0;
    }
    bounce(p) { p.vy = -830; p.sprung = 0.5; p.onGround = false; p.standing = null; p.stretch = 1; Audio.spring(); this.lv.burst(p.x + 13, this.tide.y, TIDES[this.tide.kind].top, 18, 220, true); }
    hurt(p, cause) {
      const name = p.kind === 'fire' ? 'Jay' : 'Jac'; this.combo = 0; this.comboT = 0; Fx.shake(10); Fx.flash(TIDES[this.tide.kind].a, 0.3); Audio.die(p.kind === 'fire');
      this.lv.burst(p.x + 13, p.y + 20, TIDES[this.tide.kind].top, 26, 210, true);
      if (this.solo) {
        this.hearts--; if (this.hearts > 0) { p.safe = 2.2; this.bounce(p); this.pop(p.x + 13, p.y - 10, this.hearts === 1 ? 'Last heart!' : this.hearts + ' hearts left', '#ffb0a0', 1.6); return; }
        p.dead = true; return this.end();
      }
      p.dead = true; p.standing = null; this.lv.deaths++;
      if (!this.alive().length) return this.end();
      p.bubble = { x: p.x + 13, y: Math.min(p.y, this.cam + H - 60), wait: 1.4 + Math.min(4, this.revives * 0.35), t: 0 };
      this.say(`${name} is in a bubble. ${p.kind === 'fire' ? 'Jac' : 'Jay'}, touch it to bring them back.`, 3000); void cause;
    }
    bubbles(dt) {
      for (const p of this.lv.players) {
        const b = p.bubble; if (!b || !p.dead) continue;
        const mate = this.alive()[0]; if (!mate) continue;
        const c = p.controls(); b.t += dt; b.wait -= dt;
        // It drifts toward the survivor, and the player inside can steer it.
        const tx = mate.x + 13 + Math.sin(b.t * 1.3) * 70, ty = Math.min(mate.y - 92, this.tide.y - 120), pull = b.wait > 0 ? 0.5 : 1 + b.t * 0.12;
        b.x = clamp(b.x + (clamp((tx - b.x) * 1.5, -130, 130) * pull * 0.55 + ((c.r ? 1 : 0) - (c.l ? 1 : 0)) * 170) * dt, X0 + 34, X1 - 34);
        b.y += (clamp((ty - b.y) * 2, -260, 200) - (c.j ? 60 : 0)) * dt;
        if (b.wait <= 0 && Math.hypot(b.x - mate.x - 13, b.y - mate.y - 20) < 52) {
          p.dead = false; p.bubble = null; p.x = b.x - 13; p.y = Math.min(b.y - 20, mate.y); p.vx = 0; p.vy = -420; p.sprung = 0.3; p.safe = 2.4; p.gravDir = 1; p.foot = p.y + p.h; p.head.x = p.x; p.head.y = p.y;
          p.x = clamp(p.x, X0 + 1, X1 - PW - 1); this.revives++; this.points += 50; Audio.win(); Fx.shake(3); this.lv.burst(b.x, b.y, '#f2fdff', 30, 200, true); this.pop(b.x, b.y - 20, 'Back in the climb! +50', '#ffe4a0', 1.6);
        }
      }
    }
    follow(dt) {
      const heroes = this.alive(); if (!heroes.length) return;
      const top = Math.min(...heroes.map(p => p.y)), low = Math.max(...heroes.map(p => p.y));
      let want = top - H * 0.42; if (heroes.length > 1) want = Math.max(want, Math.min(low - H * 0.78, top - H * 0.16));
      want = Math.min(want, 0); this.cam += (want - this.cam) * (1 - Math.exp(-dt * (want < this.cam ? 5 : 3.2)));
      if (heroes.length > 1) for (const p of heroes) if (p.y > this.cam + H + 70) this.hurt(p, 'behind');
      for (const p of heroes) {
        const m = (FLOOR - p.y - p.h) / M; if (m <= this.high || !(p.onGround || p.vy < 0)) continue;
        if (Math.floor(m / 3) > Math.floor(this.high / 3)) this.hold(1.4);
        this.high = m;
      }
      const realm = Math.floor(this.high / REALM_M);
      if (realm !== this.realm) { this.realm = realm; this.lv.index = realm % 4 * 15; this.banner = { text: REALMS[realm % 4].name, sub: realm * REALM_M + ' m', t: 3 }; Audio.win(); Fx.flash(REALMS[realm % 4].accent, 0.2); }
      const next = this.shaft.rooms.find(r => !r.seen && r.y > this.cam + 60 && r.y - H * 0.75 < top + 260);
      if (next && top < next.y + 130) { next.seen = true; if (HINTS[next.kind] && !this.told.has(next.kind)) { this.told.add(next.kind); this.say(HINTS[next.kind](this.solo), 3600); } }
    }
    prune() {
      if ((this.pruneT = (this.pruneT || 0) + 1) % 120) return;
      const cut = Math.max(this.cam + H, Math.min(this.tide.y, this.cam + H * 2)) + 500, s = this.shaft;
      for (const k of ['ledges', 'springs', 'plates', 'wisps', 'pickups']) s[k] = s[k].filter(o => o.y < cut);
      s.gems = s.gems.filter(g => !g.got && g.y < cut);
      if (!this.keepRoute) s.route = s.route.filter(r => r.fire.y < cut + 400);
      s.rooms = s.rooms.filter(r => r.y < cut);
    }
    end() {
      if (this.dead) return; this.dead = true; const m = Math.floor(this.high);
      const a = Save.data.arcade = Save.data.arcade || {}, h = a.ascentHeight = a.ascentHeight || {}; if (typeof Assist === 'undefined' || !Assist.arcade) h[this.mode] = Math.max(h[this.mode] || 0, m);
      const lines = [['Height', m + ' m'], ['Gems', String(this.gemCount)], ['Best multiplier', '×' + Math.max(1, this.bestCombo)], ['Time', fmtTime(this.t)]];
      if (!this.solo) lines.push(['Rescues', String(this.revives)]);
      Arcade.finish({ title: m >= 165 ? 'You reached the stars!' : m > this.bestHeight && this.bestHeight ? 'Higher than ever!' : 'The tide caught up', score: this.score(), lines, tone: TIDES[this.tide.kind].safe || 'gold' });
    }
    hud() {
      const mult = this.multiplier();
      return { left: '▲ ' + Math.floor(this.high) + ' m', center: this.score().toLocaleString('en-US'), right: (this.solo ? '♥'.repeat(Math.max(0, this.hearts)) + '♡'.repeat(3 - Math.max(0, this.hearts)) + '  ' : '') + '×' + mult };
    }
    destroy() { this.sprites = this.bg = this.bgNext = this.wall = null; this.lv.particles.length = 0; $('creditLine').style.visibility = ''; $('toast').classList.remove('show'); }

    /* ---------------- drawing ---------------- */
    draw(g, dt) {
      const lv = this.lv, view = this.cam, top = view - 60, bottom = view + H + 60; this.dt = dt;
      this.backdrop(g);
      g.save(); g.translate(0, -view);
      if (this.bestHeight > 5) this.bestLine(g);
      for (const l of this.shaft.ledges) if (l.y < bottom && l.y + l.h > top) this.drawLedge(g, l);
      for (const p of this.shaft.plates) if (p.y < bottom && p.y > top) this.drawPlate(g, p);
      this.drawSprings(g, top, bottom);
      lv.gems = this.shaft.gems.filter(q => !q.got && q.y > top && q.y < bottom); Render.gems(lv);
      for (const k of this.shaft.pickups) if (!k.got && k.y > top && k.y < bottom) this.drawPickup(g, k);
      for (const w of this.shaft.wisps) if (!w.gone && w.y > top && w.y < bottom) this.drawWisp(g, w);
      for (const p of lv.players) {
        if (p.bubble) { this.drawBubble(g, p); continue; }
        if (p.safe > 0 && !still() && Math.floor(this.t * 14) % 2) g.globalAlpha = 0.45;
        Render.player(lv, p); g.globalAlpha = 1;
        if (p.shield && !p.dead) { g.strokeStyle = '#ffe9a8'; g.lineWidth = 2.2; g.globalAlpha = 0.75; g.beginPath(); g.ellipse(p.x + 13, p.y + 20, 27, 34, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
        if (p.magnet > 0 && !p.dead) { g.strokeStyle = '#ffd36e'; g.lineWidth = 1.2; g.globalAlpha = Math.min(0.5, p.magnet * 0.3); g.setLineDash([4, 9]); g.beginPath(); g.arc(p.x + 13, p.y + 22, 62 + (still() ? 0 : Math.sin(this.t * 5) * 4), 0, 7); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
      }
      Render.particles(lv); this.drawTide(g);
      g.restore();
      this.walls(g); this.gauge(g); this.outlook(g); this.overlays(g);
    }
    backdrop(g) {
      const at = this.high / REALM_M, i = Math.floor(at), f = clamp((at - i - 0.86) / 0.14, 0, 1), k = clamp(at - i, 0, 1);
      const paint = (n, a) => {
        const r = REALMS[n % 4], im = image(r.image); g.globalAlpha = a;
        if (!im) { g.fillStyle = r.seam; g.fillRect(0, 0, W, H); } else {
          if (this.bgKey !== 'bg' + n && a === 1) { this.bgKey = 'bg' + n; this.bg = this.plate(im, r); }
          if (a < 1 && this.bgNextKey !== 'bg' + n) { this.bgNextKey = 'bg' + n; this.bgNext = this.plate(im, r); }
          g.drawImage(a === 1 ? this.bg : this.bgNext, 0, -(1 - (a < 1 ? 0 : k)) * 140, W, H + 140);
        }
        g.globalAlpha = 1;
      };
      paint(i, 1); if (f > 0) paint(i + 1, Math.min(0.99, f));
    }
    plate(im, r) { return sheet(W, H + 140, c => { const s = Math.max(W / im.naturalWidth, (H + 140) / im.naturalHeight), w = im.naturalWidth * s; c.drawImage(im, (W - w) / 2, 0, w, im.naturalHeight * s); c.fillStyle = r.shade; c.fillRect(0, 0, W, H + 140); }, 1); }
    palette(y) { return REALMS[Math.floor(Math.max(0, (FLOOR - y) / M) / REALM_M) % 4]; }
    masonry(c, n, x, y, w, h) {
      const r = REALMS[n], im = image('s3-masonry.webp'); c.fillStyle = r.stone; c.fillRect(x, y, w, h); if (!im) return;
      const cw = im.naturalWidth / 4, ch = im.naturalHeight / 4; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
      for (let yy = 0; yy < h; yy += T) for (let xx = 0; xx < w; xx += T) c.drawImage(im, ((n % 2) * 2 + (xx / T) % 2) * cw + 4, (Math.floor(n / 2) * 2 + (yy / T) % 2) * ch + 4, cw - 8, ch - 8, x + xx, y + yy, T, T);
      c.restore();
    }
    // Ledges are stamped once per look and width, then only moved.
    sprite(l) {
      const pal = this.palette(l.y), n = REALMS.indexOf(pal), ready = image('s3-masonry.webp') ? 1 : 0, h = l.solid ? Math.min(l.h, 200) : LEDGE, w = Math.round(l.w), key = [l.type, l.elem, w, h, n, ready].join();
      this.sprites = this.sprites || new Map(); if (this.sprites.size > 160) this.sprites.clear();
      if (!this.sprites.has(key)) this.sprites.set(key, sheet(w + 24, h + 30, c => {
        c.translate(12, 12);
        if (l.elem) {
          const f = l.elem === 'fire', body = c.createLinearGradient(0, 0, 0, h); body.addColorStop(0, f ? '#ffb04f' : '#a6efff'); body.addColorStop(0.35, f ? '#d9481b' : '#2a93dd'); body.addColorStop(1, f ? '#5d1510' : '#123a7c');
          c.shadowColor = f ? '#ff7a2d' : '#37b6ff'; c.shadowBlur = 12 * DPR; c.fillStyle = body; c.beginPath(); c.roundRect(0, 0, w, h, 7); c.fill(); c.shadowBlur = 0;
          c.strokeStyle = f ? '#ffe0a0' : '#e4fbff'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(6, 1.5); c.lineTo(w - 6, 1.5); c.stroke();
          for (let x = 18; x < w - 8; x += 30) glyph(c, l.elem, x, h / 2 + 1.5, 0.72, f ? '#ffe9b8' : '#eafcff'); return;
        }
        if (l.type === 'light') { c.fillStyle = 'rgba(255,240,190,.28)'; c.strokeStyle = '#ffe9a8'; c.lineWidth = 2; c.shadowColor = '#ffe49e'; c.shadowBlur = 12 * DPR; c.beginPath(); c.roundRect(1, 1, w - 2, 10, 5); c.fill(); c.stroke(); return; }
        const r = l.solid ? 2 : 6;
        c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 8 * DPR; c.shadowOffsetY = 4 * DPR; c.fillStyle = pal.seam; c.beginPath(); c.roundRect(0, 0, w, h, r); c.fill(); c.restore();
        c.save(); c.beginPath(); c.roundRect(0, 0, w, h, r); c.clip(); this.masonry(c, n, 0, 0, w, h); c.fillStyle = 'rgba(7,14,33,.2)'; c.fillRect(0, 0, w, h);
        c.fillStyle = pal.seam; c.fillRect(0, h - 3, w, 3);
        const trim = l.type === 'mover' ? '#ffd36e' : l.type === 'crumble' ? '#c9b392' : pal.accent; c.fillStyle = trim; c.fillRect(0, 0, w, 3.2); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(0, 0, w, 1.1);
        if (l.type === 'crumble') { c.strokeStyle = 'rgba(14,10,10,.85)'; c.lineWidth = 1.8; for (let x = 14; x < w; x += 27) { c.beginPath(); c.moveTo(x, 2); c.lineTo(x + 5, 7); c.lineTo(x - 1, 11); c.lineTo(x + 6, h); c.stroke(); } }
        if (l.type === 'mover') { c.strokeStyle = '#ffe9b0'; c.lineWidth = 2; for (const [x, d] of [[13, -1], [w - 13, 1]]) { c.beginPath(); c.moveTo(x - 3 * d, 6); c.lineTo(x + 2 * d, 9.5); c.lineTo(x - 3 * d, 13); c.stroke(); } }
        if (l.type === 'door') { c.fillStyle = 'rgba(255,205,110,.2)'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffd36e'; c.lineWidth = 2; for (let x = 12; x < w; x += 21) { c.beginPath(); c.moveTo(x, 6); c.lineTo(x + 9, 14); c.lineTo(x, 22); c.stroke(); } }
        c.restore();
      }));
      return this.sprites.get(key);
    }
    drawLedge(g, l) {
      if (l.type === 'door' && l.room.open) { g.strokeStyle = 'rgba(255,211,110,.75)'; g.lineWidth = 1.5; g.setLineDash([5, 6]); g.strokeRect(l.x + 1, l.y + 2, l.w - 2, l.h - 4); g.setLineDash([]); return; }
      if (l.gone > 0) { if (l.gone < 0.6) { g.strokeStyle = 'rgba(240,220,180,.5)'; g.setLineDash([4, 5]); g.strokeRect(l.x, l.y, l.w, LEDGE); g.setLineDash([]); } return; }
      const ghost = (l.elem && this.solo && l.elem !== this.lv.players[0].kind) || (l.type === 'light' && !l.room.open), s = this.sprite(l), h = l.solid ? Math.min(l.h, 200) : LEDGE;
      let x = l.x, y = l.y; if (l.load > 0.02 && !still()) { x += rnd(-1, 1) * l.load * 4; y += rnd(0, 1) * l.load * 3; }
      if (ghost) g.globalAlpha = l.type === 'light' ? 0.25 : 0.36;
      g.drawImage(s, x - 12, y - 12, s.width / DPR, s.height / DPR); g.globalAlpha = 1; void h;
      if (l.type === 'floor' && l.h === 200) { g.fillStyle = '#071021'; g.fillRect(X0, l.y + 200, INNER, 900); }
    }
    drawPlate(g, p) {
      const lit = p.on || p.room.open, d = p.anim * 5;
      g.fillStyle = '#141d30'; g.beginPath(); g.roundRect(p.x - 4, p.y + 4, p.w + 8, 5, 2); g.fill();
      g.shadowColor = '#ffd36e'; g.shadowBlur = lit ? 12 : 0; g.fillStyle = lit ? '#a8f7c0' : '#ffd36e'; g.beginPath(); g.roundRect(p.x, p.y - 2 + d, p.w, 8 - d, 3); g.fill(); g.shadowBlur = 0;
      if (p.room.left > 0 && p.room.left < 10 && p.room.type === 'hatch' && this.alive().length < 2) { g.fillStyle = '#ffe9a8'; g.fillRect(p.x, p.y - 14, p.w * p.room.left / 5, 3); }
      if (!lit) { const b = still() ? 0 : Math.sin(this.t * 4) * 3; g.strokeStyle = '#ffe9a8'; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x + p.w / 2 - 6, p.y - 21 + b); g.lineTo(p.x + p.w / 2, p.y - 14 + b); g.lineTo(p.x + p.w / 2 + 6, p.y - 21 + b); g.stroke(); }
    }
    drawSprings(g, top, bottom) {
      for (const s of this.shaft.springs) {
        if (s.y > bottom || s.y < top) continue; const cx = s.x + T / 2, b = s.y + T, up = s.anim * 14;
        g.fillStyle = '#5b4322'; g.beginPath(); g.roundRect(cx - 16, b - 7, 32, 7, 2); g.fill(); g.strokeStyle = '#d9b46a'; g.lineWidth = 2.4; g.beginPath();
        for (let i = 0; i <= 6; i++) g.lineTo(cx + (i % 2 ? 9 : -9), b - 6 - i * (1 + up / 7)); g.stroke();
        g.fillStyle = '#8ef7d8'; g.shadowColor = '#8ef7d8'; g.shadowBlur = 8; g.beginPath(); g.roundRect(cx - 15, b - 15 - up, 30, 6, 3); g.fill(); g.shadowBlur = 0;
        g.strokeStyle = 'rgba(142,247,216,.7)'; g.lineWidth = 2; const k = still() ? 0.4 : this.t * 1.3 % 1;
        for (let i = 0; i < 2; i++) { const y = b - 30 - ((k + i / 2) % 1) * 34; g.globalAlpha = 1 - ((k + i / 2) % 1); g.beginPath(); g.moveTo(cx - 7, y + 6); g.lineTo(cx, y); g.lineTo(cx + 7, y + 6); g.stroke(); } g.globalAlpha = 1;
      }
    }
    drawPickup(g, k) {
      const y = k.y + (still() ? 0 : Math.sin(this.t * 3) * 3), col = { freeze: '#bff0ff', magnet: '#ffb0a0', shield: '#ffe49e' }[k.kind];
      g.save(); g.translate(k.x, y); g.shadowColor = col; g.shadowBlur = 16; g.fillStyle = '#101c33'; g.strokeStyle = col; g.lineWidth = 2.4; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.stroke(); g.shadowBlur = 0; g.lineCap = 'round'; g.beginPath();
      if (k.kind === 'freeze') for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.moveTo(Math.cos(a) * -9, Math.sin(a) * -9); g.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); }
      else if (k.kind === 'magnet') { g.lineWidth = 4; g.moveTo(-6, -7); g.lineTo(-6, 1); g.arc(0, 1, 6, Math.PI, 0, true); g.lineTo(6, -7); }
      else { g.moveTo(0, -9); g.lineTo(8, -5); g.quadraticCurveTo(8, 5, 0, 10); g.quadraticCurveTo(-8, 5, -8, -5); g.closePath(); }
      g.stroke(); g.restore();
    }
    drawWisp(g, w) {
      const f = w.kind === 'fire', y = w.y + (still() ? 0 : Math.sin(this.t * 5 + w.x0) * 5), gl = g.createRadialGradient(w.x, y, 2, w.x, y, 30);
      gl.addColorStop(0, f ? 'rgba(255,170,80,.75)' : 'rgba(110,210,255,.75)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(w.x - 30, y - 30, 60, 60);
      glyph(g, w.kind, w.x, y, 2.1, f ? '#ff8a35' : '#4fc4ff'); g.fillStyle = '#fff'; g.beginPath(); g.arc(w.x - 4, y + 2, 3.2, 0, 7); g.arc(w.x + 4, y + 2, 3.2, 0, 7); g.fill();
      g.fillStyle = '#231320'; g.beginPath(); g.arc(w.x - 4 + w.dir, y + 2, 1.6, 0, 7); g.arc(w.x + 4 + w.dir, y + 2, 1.6, 0, 7); g.fill(); g.strokeStyle = '#231320'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(w.x - 8, y - 3); g.lineTo(w.x - 2, y - 1); g.moveTo(w.x + 8, y - 3); g.lineTo(w.x + 2, y - 1); g.stroke();
    }
    drawBubble(g, p) {
      const b = p.bubble, sway = still() ? 0 : Math.sin(this.t * 2.4) * 0.12; g.save(); g.translate(b.x, b.y); g.rotate(sway); g.scale(0.72, 0.72);
      const keep = [p.x, p.y, p.dead, p.vx]; p.x = -13; p.y = -16; p.dead = false; p.vx = 0; Render.player(this.lv, p);[p.x, p.y, p.dead, p.vx] = keep; g.restore();
      const gl = g.createRadialGradient(b.x - 10, b.y - 12, 4, b.x, b.y, 34); gl.addColorStop(0, 'rgba(255,255,255,.5)'); gl.addColorStop(0.5, 'rgba(190,240,255,.12)'); gl.addColorStop(1, 'rgba(210,245,255,.42)');
      g.fillStyle = gl; g.strokeStyle = b.wait > 0 ? 'rgba(220,245,255,.5)' : '#f2fdff'; g.lineWidth = 2; g.beginPath(); g.arc(b.x, b.y, 34, 0, 7); g.fill(); g.stroke();
      if (b.wait > 0) { g.strokeStyle = '#ffe49e'; g.lineWidth = 3; g.beginPath(); g.arc(b.x, b.y, 39, -Math.PI / 2, -Math.PI / 2 + (1 - clamp(b.wait / 3, 0, 1)) * 6.283); g.stroke(); }
    }
    bestLine(g) {
      const y = FLOOR - this.bestHeight * M; if (y < this.cam - 20 || y > this.cam + H + 20) return;
      g.strokeStyle = '#ffe49e'; g.globalAlpha = 0.7; g.lineWidth = 2; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(X0, y); g.lineTo(X1, y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      g.font = '800 12px Nunito, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#ffe49e'; g.shadowColor = '#000'; g.shadowBlur = 5; g.fillText('Your best · ' + this.bestHeight + ' m', X0 + 10, y - 6); g.shadowBlur = 0;
    }
    wave(x, amp = 1) { return still() ? 0 : (Math.sin(this.t * 2.6 + x * 0.021) * 4 + Math.sin(this.t * 4.1 + x * 0.047) * 2.2) * amp; }
    drawTide(g) {
      const td = this.tide, bottom = this.cam + H, c = TIDES[td.kind], frozen = this.freeze > 0; if (td.y > bottom + 130) return;
      const nxt = TIDES[td.next[0]], warn = !frozen && td.left < WARN, y = td.y;
      const glow = g.createLinearGradient(0, y - 130, 0, y); glow.addColorStop(0, `rgba(${c.glow},0)`); glow.addColorStop(1, `rgba(${c.glow},.36)`); g.fillStyle = glow; g.fillRect(X0, y - 130, INNER, 130);
      const body = g.createLinearGradient(0, y, 0, y + 330); body.addColorStop(0, c.a); body.addColorStop(0.18, c.b); body.addColorStop(1, c.c);
      const surface = () => { g.beginPath(); g.moveTo(X0, bottom + 80); for (let x = X0; x <= X1; x += 18) g.lineTo(x, y + this.wave(x, frozen ? 0 : 1)); g.lineTo(X1, bottom + 80); g.closePath(); };
      g.globalAlpha = 0.86; g.fillStyle = body; surface(); g.fill(); g.globalAlpha = 1;
      if (frozen) { g.fillStyle = 'rgba(214,244,255,.55)'; surface(); g.fill(); }
      // The coming element bleeds up through the surface before it takes over.
      if (warn) {
        const k = 1 - td.left / WARN, pulse = still() ? 0.6 : 0.5 + 0.5 * Math.sin(this.t * (6 + k * 10)), deep = 70 + 110 * k, bleed = g.createLinearGradient(0, y, 0, y + deep);
        bleed.addColorStop(0, nxt.a); bleed.addColorStop(1, `rgba(${nxt.glow},0)`); g.globalAlpha = 0.3 + 0.6 * k * pulse; g.fillStyle = bleed;
        g.beginPath(); g.moveTo(X0, y + deep); for (let x = X0; x <= X1; x += 18) g.lineTo(x, y + this.wave(x)); g.lineTo(X1, y + deep); g.closePath(); g.fill(); g.globalAlpha = 1;
      }
      g.strokeStyle = frozen ? '#fff' : c.top; g.lineWidth = 3; g.beginPath(); for (let x = X0; x <= X1; x += 18) g.lineTo(x, y + this.wave(x, frozen ? 0 : 1)); g.stroke();
      if (!frozen) for (let i = 0; i < 22; i++) { const k = still() ? hash(i, 4) : (hash(i, 4) + this.t * (0.12 + hash(i, 6) * 0.16)) % 1, x = X0 + 14 + hash(i, 9) * (INNER - 28); g.globalAlpha = 0.6 * k; g.fillStyle = c.top; g.beginPath(); g.arc(x, y + 170 * (1 - k) + 8, 2 + hash(i, 2) * 3.4, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      for (let i = 0; i < 7; i++) glyph(g, td.kind, X0 + 66 + i * 110, y + 42 + this.wave(i * 90), 1.25, 'rgba(255,255,255,.3)');
    }
    walls(g) {
      const n = REALMS.indexOf(this.palette(this.cam + H / 2)), key = n + ':' + !!image('s3-masonry.webp') + DPR;
      if (this.wallKey !== key) {
        this.wallKey = key; const pal = REALMS[n];
        this.wall = sheet(X0, H + 2 * T, c => { this.masonry(c, n, 0, 0, X0, H + 2 * T); c.fillStyle = 'rgba(5,10,24,.42)'; c.fillRect(0, 0, X0, H + 2 * T); const e = c.createLinearGradient(X0 - 40, 0, X0, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = e; c.fillRect(X0 - 40, 0, 40, H + 2 * T); c.fillStyle = pal.accent; c.fillRect(X0 - 4, 0, 2.5, H + 2 * T); c.fillStyle = pal.seam; c.fillRect(X0 - 1.5, 0, 1.5, H + 2 * T); });
      }
      const off = ((this.cam % (2 * T)) + 2 * T) % (2 * T);
      g.drawImage(this.wall, 0, -off, X0, H + 2 * T); g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(this.wall, 0, -off, X0, H + 2 * T); g.restore();
    }
    // Left wall: where everyone is, and how far below the tide sits.
    gauge(g) {
      const x = 96, y0 = 96, h = 500, base = Math.max(...this.alive().map(p => p.y + p.h), this.cam + 300), span = 900, at = y => y0 + h * clamp((y - (base - span * 0.62)) / span, 0, 1), c = TIDES[this.tide.kind];
      g.fillStyle = 'rgba(6,14,28,.78)'; g.strokeStyle = 'rgba(190,225,235,.35)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x - 13, y0 - 13, 26, h + 26, 13); g.fill(); g.stroke();
      const ty = at(this.tide.y); g.save(); g.beginPath(); g.roundRect(x - 9, y0 - 9, 18, h + 18, 9); g.clip(); g.fillStyle = this.freeze > 0 ? '#cdeffc' : c.a; g.fillRect(x - 9, ty, 18, y0 + h + 9 - ty); g.fillStyle = c.top; g.fillRect(x - 9, ty, 18, 3); g.restore();
      for (const p of this.alive()) { const y = at(p.y + p.h); g.fillStyle = p.kind === 'fire' ? '#ff8a35' : '#4fc4ff'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.stroke(); glyph(g, p.kind, x, y, 0.8, '#fff'); }
      const gap = Math.max(0, Math.round((this.tide.y - base) / M)); g.textAlign = 'center'; g.font = '800 14px Nunito, sans-serif'; g.fillStyle = gap < 4 ? '#ffd0b8' : '#dcebf0'; g.fillText(gap + ' m', x, y0 + h + 40); g.font = '700 11px Nunito, sans-serif'; g.fillStyle = '#a9c1ca'; g.fillText('above the tide', x, y0 + h + 56);
    }
    // Right wall: the tide now, the next three, and who may touch each.
    outlook(g) {
      const td = this.tide, x = W - 92, c = TIDES[td.kind], warn = td.left < WARN && this.freeze <= 0, full = Math.max(8.5, 13 - this.t / 45);
      g.textAlign = 'center'; g.font = '700 11px Nunito, sans-serif'; g.fillStyle = '#a9c1ca'; g.fillText('Tide now', x, 92);
      const disc = (y, r, k, alpha) => { const q = TIDES[k]; g.globalAlpha = alpha; g.fillStyle = q.b; g.strokeStyle = q.top; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); glyph(g, k, x, y, r / 13, '#fff'); g.globalAlpha = 1; };
      disc(134, 28, td.kind, 1); g.strokeStyle = this.freeze > 0 ? '#d9f6ff' : warn ? '#fff' : c.top; g.lineWidth = 4; g.beginPath(); g.arc(x, 134, 35, -Math.PI / 2, -Math.PI / 2 + 6.283 * clamp(this.freeze > 0 ? this.freeze / 7 : td.left / full, 0, 1)); g.stroke();
      g.font = '800 15px Nunito, sans-serif'; g.fillStyle = '#fff'; g.fillText(this.freeze > 0 ? 'Frozen' : c.name[0] + c.name.slice(1).toLowerCase(), x, 192);
      g.font = '700 12px Nunito, sans-serif'; g.fillStyle = c.safe === 'fire' ? '#ffc18a' : c.safe === 'water' ? '#a1eaff' : '#d9f7a4'; g.fillText(c.safe === 'fire' ? 'Jay can surf' : c.safe === 'water' ? 'Jac can surf' : 'Nobody is safe', x, 209);
      g.font = '700 11px Nunito, sans-serif'; g.fillStyle = '#a9c1ca'; g.fillText('Coming up', x, 250); td.next.forEach((k, i) => disc(284 + i * 50, 18 - i * 2, k, 1 - i * 0.22));
      let y = 440; const buff = (label, v, max, col) => { g.fillStyle = 'rgba(6,14,28,.78)'; g.beginPath(); g.roundRect(x - 58, y, 116, 26, 8); g.fill(); g.fillStyle = col; g.globalAlpha = 0.35; g.beginPath(); g.roundRect(x - 58, y, 116 * clamp(v / max, 0.05, 1), 26, 8); g.fill(); g.globalAlpha = 1; g.font = '800 12px Nunito, sans-serif'; g.fillStyle = '#fff'; g.fillText(label, x, y + 17); y += 32; };
      const p = this.lv.players[0]; if (p.magnet > 0) buff('Magnet', p.magnet, 10, '#ffb0a0'); if (this.lv.players.some(q => q.shield)) buff('Shield', 1, 1, '#ffe49e'); if (this.combo) buff('Combo ' + this.combo, this.comboT, COMBO_TIME, '#8ef7d8');
    }
    overlays(g) {
      const td = this.tide, warn = !this.noTide && this.freeze <= 0 && td.left < WARN && !this.dead; g.textAlign = 'center';
      if (warn) {
        const n = TIDES[td.next[0]], x = W / 2, y = 652; g.fillStyle = 'rgba(6,14,28,.86)'; g.strokeStyle = n.top; g.lineWidth = 2; g.beginPath(); g.roundRect(x - 170, y - 24, 340, 46, 23); g.fill(); g.stroke(); glyph(g, td.next[0], x - 142, y, 1.6, n.a);
        g.font = '900 18px Nunito, sans-serif'; g.fillStyle = '#fff'; g.fillText(`${n.name} in ${Math.ceil(td.left)}`, x + 4, y + 1); g.font = '700 11.5px Nunito, sans-serif'; g.fillStyle = n.top;
        g.fillText(!n.safe ? (this.solo ? 'Climb!' : 'Everyone climb!') : this.solo ? (this.lv.players[0].kind === n.safe ? 'You are ready' : 'Swap to ' + (n.safe === 'fire' ? 'Jay' : 'Jac')) : (n.safe === 'fire' ? 'Jac, get clear!' : 'Jay, get clear!'), x + 4, y + 16);
      }
      if (this.banner) { const a = Math.min(1, this.banner.t, (3 - this.banner.t) * 3); g.globalAlpha = clamp(a, 0, 1); g.shadowColor = '#000'; g.shadowBlur = 14; g.fillStyle = '#fff'; g.font = '700 40px Cinzel, Georgia, serif'; g.fillText(this.banner.text, W / 2, 210); g.font = '800 18px Nunito, sans-serif'; g.fillStyle = '#ffe49e'; g.fillText(this.banner.sub, W / 2, 240); g.shadowBlur = 0; g.globalAlpha = 1; }
      if (this.dead) { g.fillStyle = 'rgba(4,8,20,.4)'; g.fillRect(0, 0, W, H); }
    }
  }

  Arcade.register({
    id: 'ascent', name: 'Rising Tide', icon: '🌊', accent: '#8eecdf', better: 'high', format: v => Math.round(v).toLocaleString('en-US'),
    tagline: 'Climb an endless shaft while the tide below turns from lava to water to goo. Surf it when it matches you, outrun it when it doesn\'t.',
    players: [{ id: 'coop', label: 'Co-op' }, { id: 'solo', label: 'Solo' }],
    help: 'Climb! You can surf a tide of your own element. The right wall shows what comes next.',
    create: opts => new Run(opts), Shaft, reach
  });
})();
