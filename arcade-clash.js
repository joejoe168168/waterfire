'use strict';
/* =========================================================================
   arcade-clash.js — Splash Clash: a best-of-three turf war.
   Every stone face a hero touches takes their colour. Most colour wins.
   ========================================================================= */
(() => {
  const ROUND = 75, SURGE = 10, HALF = T / 2, FIRE = 1, WATER = 2;
  const flip = e => ({ ...e, x: COLS - e.x - (e.w || 1), ...(e.to ? { to: { x: COLS - e.to.x - (e.w || 1), y: e.to.y } } : {}), ...(e.vx ? { vx: -e.vx } : {}) });
  const both = (...es) => es.flatMap(e => [e, flip(e)]);
  const ARENAS = [
    { name: 'Terrace Garden', season: 2, realm: 0, mirror: true, fire: [3, 18], water: [28, 18],
      blocks: [[3, 16, 5], [1, 13, 3], [8, 13, 4], [4, 10, 4], [10, 7, 3], [1, 7, 3], [5, 4, 4]], center: [[13, 16, 6, 3], [14, 10, 4], [14, 4, 4]],
      ents: both({ t: 'spring', x: 12, y: 18 }) },
    { name: 'The Gearworks', season: 2, realm: 1, mirror: true, fire: [3, 18], water: [28, 18],
      blocks: [[5, 16, 5], [8, 13, 3], [5, 10, 4], [10, 7, 4], [5, 4, 4]], center: [[14, 4, 4], [15, 16, 2, 3]],
      ents: [{ t: 'belt', x: 13, y: 13, w: 6, dir: 1, speed: 70 }, ...both({ t: 'spring', x: 12, y: 18 }, { t: 'plat', x: 1, y: 16, w: 3, to: { x: 1, y: 6 }, auto: true, speed: 80, pause: 1 })] },
    { name: 'Tidal Rift', season: 3, realm: 0, mirror: true, fire: [4, 18], water: [27, 18],
      blocks: [[1, 7, 4], [6, 16, 4], [3, 13, 4], [9, 13, 3], [6, 10, 4], [10, 7, 3], [6, 4, 3]], center: [[13, 17, 6, 2], [14, 10, 4], [15, 11, 2, 3], [14, 4, 4]],
      ents: [{ t: 'portal', a: { x: 1, y: 18 }, b: { x: 30, y: 6 } }, { t: 'portal', a: { x: 30, y: 18 }, b: { x: 1, y: 6 } }] },
    { name: 'The Moonwell', season: 3, realm: 2, mirror: true, fire: [3, 18], water: [28, 18],
      blocks: [[1, 16, 4], [7, 14, 2, 5], [1, 11, 3], [10, 11, 3], [6, 8, 4], [12, 6, 2], [1, 5, 4]], center: [[13, 17, 6, 2]],
      ents: [{ t: 'spring', x: 15, y: 16, power: 1050 }, { t: 'spring', x: 16, y: 16, power: 1050 }, ...both({ t: 'spring', x: 10, y: 18, power: 760 })] },
    { name: 'Nexus Ring', season: 3, realm: 3, mirror: true, fire: [4, 18], water: [27, 18],
      blocks: [[1, 15, 3], [5, 16, 5], [8, 12, 2], [3, 12, 3], [5, 9, 4], [1, 6, 3], [8, 6, 4]], center: [[13, 14, 6], [14, 4, 4]],
      ents: [{ t: 'portal', a: { x: 1, y: 18 }, b: { x: 30, y: 5 } }, { t: 'portal', a: { x: 30, y: 18 }, b: { x: 1, y: 5 } }, { t: 'plat', x: 10, y: 10, w: 3, to: { x: 19, y: 10 }, auto: true, speed: 95, pause: 0.6 }] }
  ];
  const navCache = new Map();
  const LOOK = {
    fire: { id: FIRE, name: 'Fire Jay', base: '#f4601f', hi: '#ffd27a', lo: '#a92c12', glow: '#ff9a4d' },
    water: { id: WATER, name: 'Water Jac', base: '#2aa6f2', hi: '#c4f5ff', lo: '#155aa8', glow: '#7fd4ff' }
  };
  const KINDS = {
    bomb: { label: 'PAINT BOMB', color: '#ffd76b' }, brush: { label: 'GIANT SPLASH', color: '#ff9ef0' },
    speed: { label: 'QUICKSTEP', color: '#a8ff9e' }, freeze: { label: 'DEEP FREEZE', color: '#c9f4ff' }
  };
  // Five rival temperaments. The game moves between them as you win and lose.
  const LEVELS = [
    { think: 1.2, rest: 1, noise: 1.4, pick: 0.15, stomp: 0, value: 0.5, gap: 1.0 },
    { think: 0.9, rest: 0.8, noise: 0.9, pick: 0.4, stomp: 0, value: 0.8, gap: 1.5 },
    { think: 0.55, rest: 0.5, noise: 0.5, pick: 0.8, stomp: 0.3, value: 1, gap: 2.2 },
    { think: 0.36, rest: 0.18, noise: 0.25, pick: 1, stomp: 0.6, value: 1.2, gap: 2.6 },
    { think: 0.26, rest: 0, noise: 0.1, pick: 1.2, stomp: 0.8, value: 1.4, gap: 3 }
  ];

  /* ---------------- painted stone ---------------- */
  class Paint {
    constructor(level) {
      this.level = level; this.segs = []; this.face = new Int16Array(COLS * ROWS * 8).fill(-1); this.dirty = new Set(); this.count = [0, 0, 0]; this.pops = []; this.ents = new Map();
      const add = (tx, ty, k, half, x, y) => { this.face[(ty * COLS + tx) * 8 + k * 2 + half] = this.segs.length; this.segs.push({ tx, ty, k, half, x, y, owner: 0 }); };
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (!level.solid(x, y)) continue;
        const px = x * T, py = y * T, open = (a, b) => a > 0 && b > 0 && a < COLS - 1 && b < ROWS - 1 && !level.solid(a, b);
        for (let h = 0; h < 2; h++) {
          if (open(x, y - 1)) add(x, y, 0, h, px + 9 + h * HALF, py);
          if (open(x, y + 1)) add(x, y, 1, h, px + 9 + h * HALF, py + T);
          if (open(x - 1, y)) add(x, y, 2, h, px, py + 9 + h * HALF);
          if (open(x + 1, y)) add(x, y, 3, h, px + T, py + 9 + h * HALF);
        }
      }
      for (const e of [...level.plats, ...level.belts]) { const list = []; for (let i = 0; i < e.w / HALF; i++) { list.push(this.segs.length); this.segs.push({ ent: e, i, owner: 0 }); } this.ents.set(e, list); }
      this.count[0] = this.segs.length;
      const mk = () => { const c = document.createElement('canvas'); c.width = W * DPR; c.height = H * DPR; const g = c.getContext('2d'); g.scale(DPR, DPR); return { c, g }; };
      this.coat = mk(); this.wall = mk();
    }
    share(id) { return this.count[id] / this.segs.length; }
    set(i, id) {
      if (i < 0) return 0;
      const s = this.segs[i]; if (s.owner === id) return 0;
      const stolen = s.owner !== 0; this.count[s.owner]--; this.count[id]++; s.owner = id;
      if (!s.ent) { this.dirty.add(s.ty * COLS + s.tx); if (this.pops.length < 160) this.pops.push({ s, t: 0 }); }
      return stolen ? 2 : 1;
    }
    at(tx, ty, k, half) { return tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS ? -1 : this.face[(ty * COLS + tx) * 8 + k * 2 + half]; }
    // Everything a hero is touching right now, widened by `pad` pixels of brush.
    touch(p, id, pad) {
      let n = 0;
      const span = (a, b, fn) => { for (let q = Math.floor(a / HALF); q <= Math.floor((b - 0.01) / HALF); q++) fn(Math.floor(q / 2), ((q % 2) + 2) % 2); };
      const l = this.level, cx = p.x + p.w / 2;
      if (p.onGround) {
        if (p.standing && this.ents.has(p.standing)) { const e = p.standing, list = this.ents.get(e); for (let i = Math.max(0, Math.floor((p.x + 3 - pad - e.x) / HALF)); i <= Math.min(list.length - 1, Math.floor((p.x + p.w - 3 + pad - e.x) / HALF)); i++) n += this.set(list[i], id); }
        else if (!p.standing) { const ty = Math.round((p.y + p.h) / T); span(p.x + 3 - pad, p.x + p.w - 3 + pad, (tx, h) => { n += this.set(this.at(tx, ty, 0, h), id); }); }
      }
      const reach = pad > 12 ? 10 : 1.6, tl = Math.floor((p.x - reach) / T), tr = Math.floor((p.x + p.w + reach) / T);
      const wall = (tx, k) => { if (tx !== Math.floor(cx / T)) span(p.y + 4 - pad, p.y + p.h - 3 + pad * 0.5, (ty, h) => { n += this.set(this.at(tx, ty, k, h), id); }); };
      wall(tl, 3); wall(tr, 2);
      const up = Math.floor((p.y - 1.6) / T); if (p.bonk > 0 && l.solid(Math.floor(cx / T), up)) span(p.x + 1 - pad, p.x + p.w - 1 + pad, (tx, h) => { n += this.set(this.at(tx, up, 1, h), id); });
      return n;
    }
    splash(x, y, r, id) {
      let n = 0;
      this.segs.forEach((s, i) => { const sx = s.ent ? s.ent.x + 9 + s.i * HALF : s.x, sy = s.ent ? s.ent.y : s.y; if (Math.hypot(sx - x, sy - y) < r) n += this.set(i, id); });
      this.splat(x, y, r * 0.8, id); return n;
    }
    splat(x, y, r, id) {
      const g = this.wall.g, look = id === FIRE ? LOOK.fire : LOOK.water; g.save(); g.fillStyle = look.base; g.beginPath();
      g.arc(x, y, r * 0.42, 0, 6.283); g.fill();
      for (let i = 0; i < 11; i++) { // rounded fingers of paint with a bead at the tip
        const a = i / 11 * 6.283 + hash(i, x | 0) * 0.4, d = r * (0.5 + hash(y | 0, i) * 0.5), w = r * (0.07 + hash(i, 9) * 0.08);
        g.strokeStyle = look.base; g.lineCap = 'round'; g.lineWidth = w * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); g.stroke();
        g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, w * 1.25, 0, 6.283); g.fill();
        g.beginPath(); g.arc(x + Math.cos(a + 0.2) * d * 1.3, y + Math.sin(a + 0.2) * d * 1.3, w * 0.55, 0, 6.283); g.fill();
      }
      g.restore();
    }
    tile(id) {
      const tx = id % COLS, ty = (id / COLS) | 0, g = this.coat.g, x = tx * T, y = ty * T;
      // Paint bulges a little past an open face; never wipe the neighbouring stone's coat.
      const has = k => this.at(tx, ty, k, 0) >= 0, l = has(2) ? 3 : 0, r = has(3) ? 3 : 0, u = has(0) ? 3 : 0, d = has(1) ? 3 : 0;
      g.save(); g.beginPath(); g.rect(x - l, y - u, T + l + r, T + u + d); g.clip(); g.clearRect(x - l, y - u, T + l + r, T + u + d);
      for (const k of [1, 2, 3, 0]) for (let h = 0; h < 2; h++) { const i = this.at(tx, ty, k, h); if (i >= 0 && this.segs[i].owner) this.stroke(g, this.segs[i], tx, ty); }
      g.restore();
    }
    stroke(g, s, tx, ty) {
      const look = s.owner === FIRE ? LOOK.fire : LOOK.water, r = hash(tx * 2 + s.half, ty * 4 + s.k), a = s.half * HALF;
      g.save(); g.translate(tx * T, ty * T);
      if (s.k === 1) { g.translate(0, T); g.scale(1, -1); } else if (s.k === 2) g.transform(0, 1, 1, 0, 0, 0); else if (s.k === 3) g.transform(0, 1, -1, 0, T, 0);
      const deep = s.k === 0 ? 8 : 6;
      g.fillStyle = look.lo; g.fillRect(a, 0, HALF, deep + 2);
      if (s.k === 0) for (let i = 0; i < 2; i++) { const d = hash(tx * 2 + s.half, i + ty); g.beginPath(); g.roundRect(a + 2 + i * 8 + d * 3, 0, 5, deep + 3 + d * 12, 2.5); g.fill(); }
      g.fillStyle = look.base; g.fillRect(a, -2.5, HALF, deep + 2);
      if (s.k === 0) for (let i = 0; i < 2; i++) { const d = hash(tx * 2 + s.half, i + ty); g.beginPath(); g.roundRect(a + 2 + i * 8 + d * 3, 0, 4, deep + d * 12, 2); g.fill(); }
      g.fillStyle = look.hi; g.globalAlpha = 0.9; g.fillRect(a, -2.5, HALF, 1.8); g.globalAlpha = 0.75;
      // Shape as well as colour: Jay leaves licks of flame, Jac leaves bubbles.
      if (s.owner === FIRE) { g.beginPath(); g.moveTo(a + 4 + r * 6, 5); g.lineTo(a + 7 + r * 6, 0.5); g.lineTo(a + 9 + r * 6, 5); g.fill(); }
      else { g.beginPath(); g.arc(a + 5 + r * 8, 2.6, 1.9, 0, 6.283); g.fill(); }
      g.restore();
    }
    draw(dt) {
      for (const id of this.dirty) this.tile(id); this.dirty.clear();
      ctx.drawImage(this.coat.c, 0, 0, W, H);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = this.pops.length - 1; i >= 0; i--) {
        const p = this.pops[i]; p.t += dt; if (p.t > 0.28) { this.pops.splice(i, 1); continue; }
        ctx.globalAlpha = 0.55 * (1 - p.t / 0.28); ctx.fillStyle = (p.s.owner === FIRE ? LOOK.fire : LOOK.water).hi;
        if (p.s.k < 2) ctx.fillRect(p.s.x - 9, p.s.y - 5, HALF, 10); else ctx.fillRect(p.s.x - 5, p.s.y - 9, 10, HALF);
      }
      ctx.restore();
    }
    drawEnts() {
      for (const [e, list] of this.ents) for (const i of list) {
        const s = this.segs[i]; if (!s.owner) continue; const look = s.owner === FIRE ? LOOK.fire : LOOK.water, x = e.x + s.i * HALF;
        ctx.fillStyle = look.lo; ctx.fillRect(x, e.y, HALF, 9); ctx.fillStyle = look.base; ctx.fillRect(x, e.y - 2.5, HALF, 9); ctx.fillStyle = look.hi; ctx.fillRect(x, e.y - 2.5, HALF, 1.8);
      }
    }
  }

  /* ---------------- computer rival ---------------- */
  class Rival {
    constructor(game, p, tier) { this.g = game; this.p = p; this.ai = LEVELS[tier]; this.drive = new ArcDriver(p, game.nav); this.wait = 0; this.rest = 0; this.replans = 0; this.recent = []; }
    controls() { return this.drive.out; }
    step(dt) {
      const { g, p, ai, drive } = this, idle = { l: 0, r: 0, j: 0, jp: 0 };
      if (p.stun > 0 || p.ice > 0 || g.phase !== 'play') { drive.out = idle; drive.route = []; drive.edge = null; drive.air = -1; drive.still = 0; return; }
      this.wait -= dt;
      if (this.rest > 0 && p.onGround) { this.rest -= dt; drive.out = idle; drive.still = 0; return; }
      const foe = g.other(p);
      const fx = foe.x + foe.w / 2, cx = p.x + p.w / 2, above = foe.y - (p.y + p.h);
      // Falling over a rival: lean into the stomp.
      if (ai.stomp && !p.onGround && p.vy > 40 && above > 0 && above < 170 && Math.abs(fx - cx) < 26 + ai.stomp * 40 && !(foe.guard > 0) && !(foe.stun > 0)) {
        drive.step(dt, g.clock); const d = fx - cx, o = drive.out; o.l = d < -4 ? 1 : 0; o.r = d > 4 ? 1 : 0; return;
      }
      const node = g.nav.of(p);
      if (!drive.busy && node !== null && (this.wait <= 0 || (!drive.edge && !drive.route.length))) this.plan(node);
      // Off the map for a moment is just a toe over a ledge; only a real perch (a moving slab) needs leaving.
      this.lost = node === null && p.onGround && !drive.busy ? (this.lost || 0) + dt : 0;
      if (this.lost > 0.12 || (this.lost && !drive.edge)) { this.leave(dt); return; }
      if (!p.onGround && !drive.edge && !drive.route.length) { this.glide(); return; }
      drive.step(dt, g.clock);
    }
    // Airborne without a plan (knocked loose, or on a spring): steer to the nearest real ledge below.
    glide() {
      const { p, g } = this, cx = p.x + 13, foot = p.y + p.h; let best = null, bd = 1e9;
      for (const n of g.nav.nodes) {
        if (g.nav.springs.has(n)) continue;
        const x = (n % COLS) * T + 18, drop = (Math.floor(n / COLS) + 1) * T - foot; if (drop < -4) continue;
        const d = Math.abs(x - cx) + drop * 0.35; if (d < bd) { bd = d; best = x; }
      }
      const d = best === null ? 0 : best - cx - p.vx * 0.06; this.drive.out = { l: d < -5 ? 1 : 0, r: d > 5 ? 1 : 0, j: 0, jp: 0 };
    }
    // Riding something the graph does not cover: hop to the nearest mapped ledge.
    leave(dt) {
      const p = this.p, cx = p.x + p.w / 2, foot = p.y + p.h; let best = null, bd = 1e9;
      for (const n of this.g.nav.nodes) { const x = (n % COLS) * T + 18, y = (Math.floor(n / COLS) + 1) * T, up = foot - y, d = Math.abs(x - cx) + Math.abs(up) * 0.6 + (up > 100 ? 900 : 0) + (Math.abs(x - cx) < 30 ? 60 : 0); if (d < bd) { bd = d; best = x; } }
      const dir = Math.sign(best - cx) || 1; this.drive.route = []; this.drive.edge = null; this.drive.air = -1;
      this.drive.out = { l: dir < 0 ? 1 : 0, r: dir > 0 ? 1 : 0, j: 1, jp: Math.abs(best - cx) < 150 ? 1 : 0 };
    }
    plan(node) {
      const { g, ai, p } = this, me = LOOK[p.kind].id, S = g.paint.segs, foe = g.other(p); this.replans++;
      if (g.left > SURGE && g.clock - (this.rested || 0) > ai.gap && Math.random() < ai.rest) this.rested = g.clock, this.rest = rnd(0.25, 0.7) * (0.6 + ai.rest * 1.3);
      const crowd = (n, x, y) => { const d = Math.hypot((n % COLS) * T + 18 - x, (Math.floor(n / COLS) + 0.5) * T - y); return d; };
      const gain = n => {
        const x = n % COLS, y = Math.floor(n / COLS) + 1; let v = 0;
        for (let h = 0; h < 2; h++) { const i = g.paint.at(x, y, 0, h); if (i >= 0) { const o = S[i].owner; v += o === me ? 0 : o ? 1.5 * ai.value : 1; }
          for (const [dx, k] of [[-1, 3], [1, 2]]) for (const dy of [-1, -2]) { const w = g.paint.at(x + dx, y + dy, k, h); if (w >= 0 && S[w].owner !== me) v += 0.45; } }
        for (const q of g.pickups) if (!q.taken && crowd(n, q.x, q.y) < 40) v += 15 * ai.pick;
        if (ai.stomp && !(foe.guard > 0) && !(foe.stun > 0) && Math.abs(crowd(n, foe.x + 13, foe.y - 90)) < 60) v += 3 * ai.stomp;
        return v;
      };
      const map = g.nav.explore(node, gain, this.drive.skip(g.clock)); let best = null, bs = -1;
      for (const [n, c] of map.cost) {
        if (n === node || g.nav.springs.has(n)) continue;
        if (c > g.left + 1) continue;
        const again = this.recent.includes(n) ? 0.5 : 1;
        const s = (map.value.get(n) + 0.05) / (c + 0.7) * again * (1 + rnd(-1, 1) * ai.noise * 0.5); if (s > bs) { bs = s; best = n; }
      }
      if (best !== null) { this.recent.push(best); if (this.recent.length > 4) this.recent.shift(); this.drive.go(map.route(best)); }
      this.wait = ai.think + rnd(0.5) + 0.8;
    }
  }

  /* ---------------- the match ---------------- */
  class Clash {
    constructor(opts) {
      this.opts = opts; this.cpu = opts.players === 'cpu'; this.auto = !!opts.auto; this.clock = 0; this.round = 0; this.wins = { fire: 0, water: 0 }; this.shares = { fire: [], water: [] };
      const a = Save.data.arcade || {}; this.tier = clamp(opts.tier ?? a.clashTier ?? 1, 0, 4);
      const pool = ARENAS.map((_, i) => i); let s = Math.abs(opts.seed | 0) + 1; const next = n => (s = (s * 48271) % 2147483647) % n;
      this.order = opts.arena !== undefined ? [opts.arena, opts.arena, opts.arena] : [0, 1, 2].map(() => pool.splice(next(pool.length), 1)[0]);
      document.body.classList.toggle('arc-onepad', this.cpu); this.stats = { fire: { stomps: 0, best: 0, picks: 0 }, water: { stomps: 0, best: 0, picks: 0 } };
      this.confetti = []; this.begin();
    }
    destroy() { document.body.classList.remove('arc-onepad'); this.pickups = []; this.confetti = []; }
    other(p) { return p === this.level.fire ? this.level.water : this.level.fire; }
    begin() {
      const spec = ARENAS[this.order[this.round]]; this.spec = spec; this.level = ArcScene.level(spec);
      if (!navCache.has(spec.name)) navCache.set(spec.name, new ArcNav(this.level)); this.nav = navCache.get(spec.name); this.nav.level = this.level;
      this.paint = new Paint(this.level); this.pickups = []; this.nextPick = 5; this.phase = 'intro'; this.t = 0; this.left = ROUND; this.beat = 4; this.bots = []; this.shown = { fire: 0, water: 0 }; this.rings = [];
      for (const p of this.level.players) {
        Object.assign(p, { stun: 0, guard: 1.5, ice: 0, fast: 0, big: 0, chain: 0, chainT: 0, bonk: 0, tier: 0, face: p.kind === 'fire' ? 1 : -1 });
        const isBot = this.auto || (this.cpu && p.kind === 'water');
        if (isBot) { const b = new Rival(this, p, Array.isArray(this.opts.tiers) ? this.opts.tiers[p.kind === 'fire' ? 0 : 1] : this.tier); this.bots.push(b); p.bot = b; }
        p.controls = () => {
          if (this.phase !== 'play' || p.stun > 0 || p.ice > 0) return { l: 0, r: 0, j: 0, jp: 0 };
          return p.bot ? p.bot.controls() : ArcScene.keys(this.cpu ? 'any' : p.kind === 'fire' ? 'arrows' : 'wasd');
        };
      }
    }
    say(p, text, color) { ArcScene.pop(this.level, p.x + 13, p.y - 8, text, color); }
    update(dt) {
      this.clock += dt; this.t += dt; const lv = this.level;
      if (this.phase === 'intro') {
        const n = Math.ceil(3.4 - this.t); if (n !== this.beat && n <= 3 && n >= 1) { this.beat = n; Audio.tone(440, 0.12, 'triangle', 0.16); }
        if (this.t >= 3.4) { this.phase = 'play'; this.t = 0; Audio.tone(880, 0.35, 'triangle', 0.2); Fx.flash('#fff6d8', 0.18); }
      } else if (this.phase === 'play') this.play(dt);
      else if (this.phase === 'count') {
        const k = clamp((this.t - 0.7) / 1.5, 0, 1), e = 1 - (1 - k) ** 3; for (const w of ['fire', 'water']) this.shown[w] = this.paint.share(LOOK[w].id) * e;
        if (k > 0 && k < 1 && Math.floor(this.t * 14) !== this.beat) { this.beat = Math.floor(this.t * 14); Audio.tone(300 + e * 500, 0.05, 'square', 0.05); }
        if (this.t > 2.4 && !this.called) this.call();
        if (this.t > 4.6) this.advance();
      } else if (this.phase === 'party') { this.rain(dt); if (this.t > 1.7 && !this.sent) this.finish(); }
      for (const b of this.bots) b.step(dt);
      const was = lv.players.map(p => p.vy);
      lv.update(dt);
      lv.players.forEach((p, i) => { if (was[i] < -60 && p.vy === 0 && !p.onGround) p.bonk = 0.05; });
      if (this.phase === 'party' && this.champ) { const p = lv[this.champ]; if (p.onGround) { p.vy = -420; p.onGround = false; p.sprung = 1; p.stretch = 1; } }
      for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < 0.6);
    }
    play(dt) {
      const lv = this.level; const before = this.left; this.left = Math.max(0, this.left - dt);
      if (this.left < SURGE && Math.ceil(this.left) !== Math.ceil(before)) { const f = this.left < 3 ? 1046 : 784; Audio.tone(f, 0.09, 'square', 0.09); }
      if (before > SURGE && this.left <= SURGE) { Fx.flash('#ffd76b', 0.22); Audio.tone(392, 0.5, 'sawtooth', 0.09, 392); this.surge = this.clock; }
      for (const p of lv.players) this.hero(p, dt);
      const [a, b] = lv.players; this.stomp(a, b); this.stomp(b, a); this.goodies(dt);
      if (this.left <= 0) {
        this.phase = 'count'; this.t = 0; this.called = false; this.beat = -1; Audio.tone(660, 0.7, 'triangle', 0.22, -300); Audio.noise(0.4, 0.12); Fx.flash('#fff', 0.35);
      }
    }
    hero(p, dt) {
      const me = LOOK[p.kind], st = this.stats[p.kind];
      for (const k of ['guard', 'fast', 'big', 'bonk', 'ice']) p[k] = Math.max(0, p[k] - dt);
      if (p.stun > 0) { p.stun -= dt; p.vx *= Math.pow(0.02, dt); if (p.stun <= 0) p.guard = 3.2; }
      if (p.ice > 0 || p.stun > 0) { if (p.ice > 0) p.vx = 0; return; }
      if (p.fast > 0 && p.vx) { this.level.moveX(p, p.vx * 0.4 * dt, true); if (Math.random() < dt * 40) this.level.particles.push({ x: p.x + 13, y: p.y + rnd(p.h), vx: -p.vx * 0.3, vy: 0, life: 0.35, t: 0, r: 3, color: '#a8ff9e', glow: true, g: 0 }); }
      const tier = p.chain >= 60 ? 3 : p.chain >= 30 ? 2 : p.chain >= 12 ? 1 : 0;
      if (tier > p.tier) { this.say(p, ['', 'COMBO ×2', 'COMBO ×3', 'COMBO MAX!'][tier], me.hi); Audio.tone(520 + tier * 130, 0.16, 'triangle', 0.14, 220); this.rings.push({ x: p.x + 13, y: p.y + 24, t: 0, c: me.hi, r: 60 }); }
      p.tier = tier;
      const surge = this.left <= SURGE ? 10 : 0, pad = (p.big > 0 ? 58 : 0) + tier * 9 + surge;
      const n = this.paint.touch(p, me.id, pad);
      if (n) { p.chain += n; p.chainT = 0.9; st.best = Math.max(st.best, p.chain); if (Math.random() < 0.3) this.level.burst(p.x + 13, p.y + p.h - 2, me.glow, 2, 60, true); if (this.clock - (p.squish || 0) > 0.09) { p.squish = this.clock; Audio.tone(p.kind === 'fire' ? 190 + p.chain * 2 : 240 + p.chain * 2, 0.05, 'sine', 0.05, 60); } }
      else { p.chainT -= dt; if (p.chainT <= 0) p.chain = 0; }
      if (!p.wasGround && p.onGround && p.squash > 0.9 && p.lastFall > 480) { this.paint.splash(p.x + 13, p.y + p.h, 46, me.id); this.rings.push({ x: p.x + 13, y: p.y + p.h, t: 0, c: me.glow, r: 46 }); }
      p.wasGround = p.onGround; p.lastFall = p.vy > 0 ? p.vy : p.onGround ? 0 : p.lastFall;
    }
    stomp(p, foe) {
      if (p.stun > 0 || p.ice > 0 || foe.stun > 0 || foe.guard > 0 || p.vy < 90 || p.onGround) return;
      const feet = p.y + p.h; if (Math.abs(p.x - foe.x) > 27 || feet < foe.y - 2 || feet > foe.y + 24) return;
      const me = LOOK[p.kind], cx = foe.x + 13, cy = foe.y + 23; foe.stun = 1.2; foe.chain = 0; foe.squash = 1; foe.vx = 0; p.vy = -500; p.sprung = 0.4; p.stretch = 1; p.onGround = false; p.guard = 0.5;
      this.paint.splash(cx, cy, 92, me.id); this.level.burst(cx, cy, me.glow, 26, 240, true); this.rings.push({ x: cx, y: cy, t: 0, c: me.hi, r: 110 });
      this.stats[p.kind].stomps++; this.say(foe, 'SPLAT!', me.hi); Fx.shake(8); Audio.noise(0.2, 0.25, 0, 1500); Audio.tone(210, 0.3, 'square', 0.12, -120);
    }
    goodies(dt) {
      this.nextPick -= dt;
      if (this.nextPick <= 0 && this.pickups.length < 2) {
        this.nextPick = rnd(5.5, 8); const [a, b] = this.level.players; let best = null, bs = -1e9;
        const list = [...this.nav.nodes].filter(n => this.nav.edges.get(n).size && !this.nav.springs.has(n) && !this.nav.portals.has(n));
        for (let i = 0; i < 14; i++) { const n = list[Math.floor(rnd(list.length))], x = (n % COLS) * T + 18, y = Math.floor(n / COLS) * T + 14, da = Math.hypot(a.x - x, a.y - y), db = Math.hypot(b.x - x, b.y - y), s = Math.min(da, db, 330) - Math.abs(da - db) * 0.8; if (s > bs) { bs = s; best = { x, y }; } }
        this.pickups.push({ ...best, kind: Object.keys(KINDS)[Math.floor(rnd(4))], t: 0 }); Audio.tone(980, 0.12, 'sine', 0.1, 300);
      }
      for (const q of this.pickups) {
        q.t += dt; if (q.fuse !== undefined) { q.fuse -= dt; if (Math.floor(q.fuse * 8) !== q.tick) { q.tick = Math.floor(q.fuse * 8); Audio.tone(700, 0.03, 'square', 0.05); } if (q.fuse <= 0) this.boom(q); continue; }
        for (const p of this.level.players) if (!q.taken && !(p.stun > 0) && !(p.ice > 0) && Math.hypot(p.x + 13 - q.x, p.y + 23 - q.y) < 34) this.grab(p, q);
        if (q.t > 11) q.taken = true;
      }
      this.pickups = this.pickups.filter(q => !q.taken);
    }
    grab(p, q) {
      const foe = this.other(p), k = KINDS[q.kind]; this.stats[p.kind].picks++; this.say(p, k.label, k.color); Audio.gem(p.kind === 'fire'); this.level.burst(q.x, q.y, k.color, 16, 150, true); this.rings.push({ x: q.x, y: q.y, t: 0, c: k.color, r: 50 });
      if (q.kind === 'bomb') { q.fuse = 0.75; q.owner = p.kind; q.y += 8; return; }
      q.taken = true;
      if (q.kind === 'brush') p.big = 5; else if (q.kind === 'speed') p.fast = 6;
      else if (!(foe.guard > 0)) { foe.ice = 2.1; foe.chain = 0; Audio.tone(1500, 0.4, 'triangle', 0.1, -700); Fx.flash('#c9f4ff', 0.18); }
    }
    boom(q) {
      q.taken = true; const me = LOOK[q.owner]; this.paint.splash(q.x, q.y, 168, me.id); Fx.shake(11); Fx.flash(me.hi, 0.25); Audio.noise(0.45, 0.3, 0, 900); Audio.tone(120, 0.45, 'sawtooth', 0.16, -70);
      this.level.burst(q.x, q.y, me.glow, 40, 340, true); this.level.burst(q.x, q.y, me.hi, 18, 220, true); this.rings.push({ x: q.x, y: q.y, t: 0, c: me.hi, r: 190 });
    }
    call() {
      this.called = true; const f = this.paint.count[FIRE], w = this.paint.count[WATER]; this.winner = f === w ? null : f > w ? 'fire' : 'water';
      for (const k of ['fire', 'water']) this.shares[k].push(this.paint.share(LOOK[k].id));
      if (this.winner) { this.wins[this.winner]++; const p = this.level[this.winner]; this.level.burst(p.x + 13, p.y, LOOK[this.winner].hi, 40, 260, true); Fx.shake(6); } Audio.win();
    }
    advance() {
      const lead = Math.max(this.wins.fire, this.wins.water); this.round++;
      if (lead >= 2 || this.round >= 3) {
        const sum = k => this.shares[k].reduce((a, b) => a + b, 0), d = this.wins.fire - this.wins.water || sum('fire') - sum('water'); this.round--;
        this.champ = Math.abs(d) < 1e-9 ? null : d > 0 ? 'fire' : 'water'; this.phase = 'party'; this.t = 0; Audio.win(); Fx.flash(this.champ ? LOOK[this.champ].hi : '#fff', 0.3);
      } else this.begin();
    }
    rain(dt) {
      if (motionPreference.matches) return;
      const c = this.champ ? [LOOK[this.champ].base, LOOK[this.champ].hi, '#fff3c4'] : ['#ffd76b', '#fff', '#9df'];
      if (this.confetti.length < 170 && Math.random() < dt * 110) this.confetti.push({ x: rnd(W), y: -10, vx: rnd(-40, 40), vy: rnd(110, 240), r: rnd(6.28), s: rnd(5, 11), c: c[Math.floor(rnd(3))] });
      for (const q of this.confetti) { q.x += (q.vx + Math.sin(this.t * 3 + q.r) * 40) * dt; q.y += q.vy * dt; q.r += dt * 4; } this.confetti = this.confetti.filter(q => q.y < H + 20);
      if (Math.floor(this.t / 0.55) !== this.pop) { this.pop = Math.floor(this.t / 0.55); const x = rnd(200, W - 200), y = rnd(150, 380); if (this.t < 6) { this.level.burst(x, y, c[this.pop % 3], 30, 280, true); Audio.noise(0.2, 0.05, 0, 2500); } }
    }
    finish() {
      this.sent = true; const pc = k => Math.round(this.shares[k].reduce((a, b) => a + b, 0) / this.shares[k].length * 100), won = this.champ, me = won && LOOK[won];
      const lines = [['Rounds', this.wins.fire + ' – ' + this.wins.water], ['Turf', pc('fire') + '% – ' + pc('water') + '%'], ['Stomps', this.stats.fire.stomps + ' – ' + this.stats.water.stomps], ['Best chain', this.stats.fire.best + ' – ' + this.stats.water.best]];
      const result = { title: won ? me.name + ' wins!' : 'A perfect tie!', tone: won || 'gold', lines, scoreText: this.wins.fire + ' – ' + this.wins.water };
      if (this.cpu && !this.auto) {
        const was = this.tier, a = Save.data.arcade = Save.data.arcade || {};
        if (won === 'fire') result.score = Math.round(pc('fire') * (10 + was * 3)); // a tougher rival is worth more
        a.clashTier = clamp(was + (won === 'fire' ? 1 : won ? -1 : 0), 0, 4); Save.save();
        result.scoreText = this.wins.fire + ' – ' + this.wins.water; lines.push(['Next rival', 'Level ' + (a.clashTier + 1)]); if (result.score) lines.push(['Points', result.score]);
        if (won === 'water') result.title = 'Water Jac takes it';
      }
      this.result = result; Arcade.finish(result);
    }
    hud() { return { left: `Round ${this.round + 1}/3 · ${this.spec.name}`, center: '', right: this.cpu ? 'Rival level ' + (this.tier + 1) : 'Best of 3' }; }

    /* ---------------- drawing ---------------- */
    draw(c, dt) {
      const lv = this.level, t = motionPreference.matches ? 0 : Render.t;
      ArcScene.backdrop(lv, 0.4); c.save(); c.globalAlpha = 0.3; c.drawImage(this.paint.wall.c, 0, 0, W, H); c.restore();
      ArcScene.terrain(lv); this.paint.draw(dt); Render.portals(lv); Render.springs(lv); Render.belts(lv); Render.platforms(lv); this.paint.drawEnts();
      for (const q of this.pickups) this.pickup(c, q, t);
      for (const p of lv.players) this.fighter(c, p, t);
      for (const r of this.rings) { const k = r.t / 0.6; c.save(); c.globalAlpha = 1 - k; c.strokeStyle = r.c; c.lineWidth = 5 * (1 - k) + 1; c.beginPath(); c.arc(r.x, r.y, 10 + r.r * (1 - (1 - k) ** 3), 0, 6.283); c.stroke(); c.restore(); }
      Render.particles(lv); this.bar(c, t, dt); this.banners(c, t);
      for (const q of this.confetti) { c.save(); c.translate(q.x, q.y); c.rotate(q.r); c.fillStyle = q.c; c.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2 * Math.abs(Math.cos(q.r * 2)) + 1); c.restore(); }
    }
    pickup(c, q, t) {
      const k = KINDS[q.kind], y = q.y + Math.sin(t * 3 + q.x) * 3, blink = q.t > 8.5 && Math.floor(t * 8) % 2 && q.fuse === undefined; if (blink) return;
      c.save(); c.translate(q.x, y); const s = q.fuse !== undefined ? 1.15 + Math.sin(q.fuse * 40) * 0.12 : Math.min(1, q.t * 4); c.scale(s, s);
      const g = c.createRadialGradient(0, 0, 4, 0, 0, 34); g.addColorStop(0, k.color + '88'); g.addColorStop(1, k.color + '00'); c.fillStyle = g; c.fillRect(-34, -34, 68, 68);
      if (q.fuse !== undefined) { c.fillStyle = LOOK[q.owner].base; c.strokeStyle = LOOK[q.owner].hi; } else { c.fillStyle = '#0d1b30'; c.strokeStyle = k.color; }
      c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 16, 0, 6.283); c.fill(); c.stroke(); c.strokeStyle = c.fillStyle = k.color; c.lineWidth = 2.4; c.lineCap = c.lineJoin = 'round'; c.beginPath();
      if (q.kind === 'bomb') { c.fillStyle = q.fuse !== undefined ? '#fff' : k.color; c.arc(-1, 2, 7.5, 0, 6.283); c.fill(); c.beginPath(); c.moveTo(4, -4); c.quadraticCurveTo(7, -10, 10, -8); c.stroke(); }
      else if (q.kind === 'brush') { c.moveTo(0, -10); c.bezierCurveTo(10, 1, 7, 9, 0, 9); c.bezierCurveTo(-7, 9, -10, 1, 0, -10); c.fill(); c.beginPath(); c.arc(-10, 7, 2.4, 0, 6.283); c.arc(10, 7, 2.4, 0, 6.283); c.fill(); }
      else if (q.kind === 'speed') { for (const x of [-7, 0]) { c.moveTo(x, -7); c.lineTo(x + 7, 0); c.lineTo(x, 7); } c.stroke(); }
      else { for (let i = 0; i < 3; i++) { const a = i * 1.047; c.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); c.lineTo(-Math.cos(a) * 10, -Math.sin(a) * 10); } c.stroke(); }
      c.restore();
    }
    fighter(c, p, t) {
      const me = LOOK[p.kind], cx = p.x + 13, cy = p.y + 23;
      if (p.tier || p.big > 0) { c.save(); const r = 34 + p.tier * 5 + (p.big > 0 ? 14 : 0) + Math.sin(t * 10) * 2, g = c.createRadialGradient(cx, cy, 10, cx, cy, r); g.addColorStop(0, me.glow + '00'); g.addColorStop(0.75, me.glow + '55'); g.addColorStop(1, me.glow + '00'); c.fillStyle = g; c.fillRect(cx - r, cy - r, r * 2, r * 2); c.restore(); }
      c.save(); if (p.guard > 0 && this.phase === 'play' && Math.floor(p.guard * 10) % 2) c.globalAlpha = 0.55; if (p.stun > 0) { c.translate(cx, p.y + p.h); c.scale(1.18, 0.62); c.translate(-cx, -p.y - p.h); } Render.player(this.level, p); c.restore();
      if (p.stun > 0) for (let i = 0; i < 4; i++) { const a = (t || i) * 5 + i * 1.57; ArcScene.text('✦', cx + Math.cos(a) * 22, p.y - 2 + Math.sin(a) * 6, 14, '#ffe27a', { width: 3 }); }
      if (p.ice > 0) { c.save(); c.globalAlpha = 0.72; c.fillStyle = '#bfeaff'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 24, p.y + p.h); c.lineTo(cx - 27, p.y + 4); c.lineTo(cx - 12, p.y - 24); c.lineTo(cx + 14, p.y - 22); c.lineTo(cx + 27, p.y + 8); c.lineTo(cx + 23, p.y + p.h); c.closePath(); c.fill(); c.stroke(); c.globalAlpha = 0.9; c.beginPath(); c.moveTo(cx - 14, p.y - 8); c.lineTo(cx - 18, p.y + 18); c.moveTo(cx + 12, p.y + 4); c.lineTo(cx + 16, p.y + 24); c.stroke(); c.restore(); }
      if (this.phase === 'intro' || (this.phase === 'play' && this.t < 3)) ArcScene.text(this.cpu ? (p.bot ? 'RIVAL' : 'YOU') : p.kind === 'fire' ? '← ↑ →' : 'A W D', cx, p.y - 42, 14, me.hi, { width: 4 });
      if (p.big > 0 || p.fast > 0) { const k = p.big > 0 ? p.big / 5 : p.fast / 6; c.fillStyle = '#0009'; c.fillRect(cx - 18, p.y - 32, 36, 5); c.fillStyle = p.big > 0 ? KINDS.brush.color : KINDS.speed.color; c.fillRect(cx - 17, p.y - 31, 34 * k, 3); }
    }
    bar(c, t, dt) {
      const reveal = this.phase === 'count' || this.phase === 'party', f = reveal ? this.shown.fire : this.paint.share(FIRE), w = reveal ? this.shown.water : this.paint.share(WATER), hot = this.phase === 'play' && this.left <= SURGE;
      // smooth the live bar so it reads as momentum rather than noise
      if (!reveal) { this.live = this.live || { f: 0, w: 0 }; const q = Math.min(1, dt * 9); this.live.f += (f - this.live.f) * q; this.live.w += (w - this.live.w) * q; }
      const bw = 400, x = W / 2 - bw / 2, y = 9, h = 24, vf = reveal ? f : this.live.f, vw = reveal ? w : this.live.w;
      c.save(); c.fillStyle = '#071320e8'; c.strokeStyle = hot ? '#ffd76b' : '#ffffff44'; c.lineWidth = hot ? 3 : 1.5; c.beginPath(); c.roundRect(x - 4, y - 4, bw + 8, h + 8, 16); c.fill(); c.stroke();
      c.beginPath(); c.roundRect(x, y, bw, h, 12); c.clip(); c.fillStyle = '#22303f'; c.fillRect(x, y, bw, h);
      for (const [v, look, side] of [[vf, LOOK.fire, 0], [vw, LOOK.water, 1]]) { const len = v * bw, g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, look.hi); g.addColorStop(0.35, look.base); g.addColorStop(1, look.lo); c.fillStyle = g; c.beginPath(); const e = side ? x + bw - len : x + len, d = side ? -1 : 1; c.moveTo(side ? x + bw : x, y); for (let i = 0; i <= 6; i++) c.lineTo(e + d * Math.sin(t * 5 + i * 1.3) * Math.min(3, len), y + i * h / 6); c.lineTo(side ? x + bw : x, y + h); c.fill(); }
      c.restore();
      ArcScene.text(Math.round(vf * 100) + '%', x + 24, y + h / 2 + 1, 15, '#fff', { width: 4, stroke: '#5c1a08' }); ArcScene.text(Math.round(vw * 100) + '%', x + bw - 24, y + h / 2 + 1, 15, '#fff', { width: 4, stroke: '#0a2f5c' });
      const s = Math.ceil(this.left), big = hot ? 1 + (1 - (this.left % 1)) * 0 + (this.left % 1) * 0.25 : 1;
      c.save(); c.translate(W / 2, y + h / 2); c.fillStyle = '#071320'; c.strokeStyle = hot ? '#ff7a5c' : '#ffd76b'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 4, 23, 0, 6.283); c.fill(); c.stroke(); c.beginPath(); c.lineWidth = 4; c.arc(0, 4, 19, -1.571, -1.571 + 6.283 * this.left / ROUND); c.stroke(); c.scale(big, big); ArcScene.text(String(s), 0, 5, 20, hot ? '#ffb09a' : '#fff', { width: 0 }); c.restore();
      for (const [k, d] of [['fire', -1], ['water', 1]]) for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(W / 2 + d * (bw / 2 + 20 + i * 18), y + h / 2, 6.5, 0, 6.283); c.fillStyle = i < this.wins[k] ? LOOK[k].glow : '#071320c0'; c.fill(); c.strokeStyle = LOOK[k].hi; c.lineWidth = 1.6; c.stroke(); }
    }
    ribbon(c, y, h, color, a = 0.9) { c.save(); c.globalAlpha = a; const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#07132000'); g.addColorStop(0.25, '#071320'); g.addColorStop(0.75, '#071320'); g.addColorStop(1, '#07132000'); c.fillStyle = g; c.fillRect(0, y - h / 2, W, h); const l = c.createLinearGradient(0, 0, W, 0); l.addColorStop(0.1, color + '00'); l.addColorStop(0.5, color); l.addColorStop(0.9, color + '00'); c.fillStyle = l; c.fillRect(0, y - h / 2, W, 2.5); c.fillRect(0, y + h / 2 - 2.5, W, 2.5); c.restore(); }
    banners(c, t) {
      const font = 'Cinzel, Georgia, serif';
      if (this.phase === 'intro') {
        const k = clamp(this.t * 4, 0, 1); this.ribbon(c, 330, 170, '#ffd76b', k);
        ArcScene.text('ROUND ' + (this.round + 1), W / 2, 284, 20, '#ffd76b', { alpha: k, width: 0 }); ArcScene.text(this.spec.name, W / 2, 324, 46, '#fff', { font, alpha: k });
        const n = Math.ceil(3.4 - this.t); if (n <= 3) { const q = 1 - ((3.4 - this.t) % 1); ArcScene.text(String(n), W / 2, 378, 44 + (1 - Math.min(1, q * 4)) * 40, '#ffe9a8'); } else ArcScene.text('Paint the most stone', W / 2, 374, 20, '#cfe3ee', { alpha: k, width: 3 });
      } else if (this.phase === 'play') {
        if (this.t < 0.8) ArcScene.text('PAINT!', W / 2, 330, 90 + this.t * 40, '#fff3c4', { font, alpha: 1 - this.t / 0.8, width: 10 });
        if (this.left <= SURGE) {
          const q = this.left % 1;
          ArcScene.edge('#ff963c', motionPreference.matches ? 0.16 : 0.12 + q * 0.2);
          if (this.left > SURGE - 1.6) ArcScene.text('FINAL SURGE · WIDE BRUSH', W / 2, 110, 34, '#ffd76b', { font, width: 8, alpha: clamp((this.left - SURGE + 1.6) * 2, 0, 1) });
          if (this.left <= 5) ArcScene.text(String(Math.ceil(this.left)), W / 2, 360, 150 + q * 60, '#fff', { alpha: 0.16 + q * 0.3, width: 0 });
        }
      } else if (this.phase === 'count') {
        const k = clamp(this.t * 3, 0, 1); this.ribbon(c, 340, 210, this.called && this.winner ? LOOK[this.winner].glow : '#ffd76b', k); const bw = 620, x = W / 2 - bw / 2;
        c.save(); c.beginPath(); c.roundRect(x, 340, bw, 40, 20); c.fillStyle = '#22303f'; c.fill(); c.clip(); c.fillStyle = LOOK.fire.base; c.fillRect(x, 340, bw * this.shown.fire, 40); c.fillStyle = LOOK.water.base; c.fillRect(x + bw * (1 - this.shown.water), 340, bw * this.shown.water, 40); c.fillStyle = '#ffffff30'; c.fillRect(x, 340, bw, 14); c.restore();
        ArcScene.text((this.shown.fire * 100).toFixed(1) + '%', x + 60, 361, 24, '#fff'); ArcScene.text((this.shown.water * 100).toFixed(1) + '%', x + bw - 60, 361, 24, '#fff');
        ArcScene.text(!this.called ? 'TIME!' : this.winner ? LOOK[this.winner].name + ' takes the round' : 'Dead heat', W / 2, 292, this.called ? 40 : 54, this.called && this.winner ? LOOK[this.winner].hi : '#fff', { font, width: 8 });
        if (this.called) ArcScene.text(this.wins.fire + ' – ' + this.wins.water, W / 2, 414, 26, '#ffe9a8');
      } else if (this.phase === 'party') {
        const k = clamp(this.t * 3, 0, 1), look = this.champ && LOOK[this.champ]; this.ribbon(c, 230, 170, look ? look.glow : '#ffd76b', k);
        ArcScene.text(look ? look.name : 'Perfect tie', W / 2, 212, 62 * (0.7 + 0.3 * k), look ? look.hi : '#fff', { font, width: 10 }); ArcScene.text(look ? 'SPLASH CLASH CHAMPION' : 'Neither temple yields', W / 2, 266, 20, '#ffe9a8', { width: 4 });
      }
    }
  }

  const css = document.createElement('style');
  css.textContent = 'body.arc-onepad #touch .pad.r [data-k="KeyA"],body.arc-onepad #touch .pad.r [data-k="KeyD"],body.arc-onepad #touch .pad.l [data-k="ArrowUp"]{display:none!important}body.arc-onepad #touch .pad.r:before{content:"JUMP"!important}';
  document.head.append(css);
  Arcade.register({
    id: 'clash', name: 'Splash Clash', icon: '🎨', accent: '#ffb36b', better: 'high',
    tagline: 'Fire Jay against Water Jac in a 75-second turf war. Every stone you touch takes your colour. Best of three.',
    players: [{ id: 'versus', label: '2 Players' }, { id: 'cpu', label: 'Vs computer' }], format: v => v + ' pts',
    help: 'Paint tops, walls and undersides. Land on your rival to splat them.',
    create: opts => new Clash(opts)
  });
  window.ArcClash = { ARENAS, LEVELS };
})();
