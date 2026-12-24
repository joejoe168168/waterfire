'use strict';
/* =========================================================================
   arcade-scene.js — shared stage, navigation and bot driver for the
   versus and boss arcade games. Campaign physics are reused untouched: a scene is
   a real `Level`, its heroes are real `Player`s.
   ========================================================================= */
const ArcScene = {
  // season:realm -> colours that match the painted background
  palettes: {
    '2:0': { accent: '#efd09a', stone: '#536979', seam: '#263c51' }, '2:1': { accent: '#ffba7f', stone: '#715347', seam: '#392823' },
    '2:2': { accent: '#cbc4ff', stone: '#535278', seam: '#292643' }, '2:3': { accent: '#f1acd4', stone: '#67465f', seam: '#311e37' },
    '3:0': { accent: '#8eecdf', stone: '#32616c', seam: '#173540' }, '3:1': { accent: '#ffbe83', stone: '#675049', seam: '#35242d' },
    '3:2': { accent: '#dbc0ff', stone: '#585075', seam: '#2c2343' }, '3:3': { accent: '#9fddff', stone: '#3d5076', seam: '#141f3e' }
  },
  atlas: {},
  masonry(season) {
    if (!this.atlas[season]) { const im = new Image(); im.onload = () => { if (Game.level) Game.level.arcTerrain = null; }; im.src = 'assets/s' + season + '-masonry.webp'; this.atlas[season] = im; }
    return this.atlas[season];
  },
  /* spec: { season, realm, fire:[x,y], water:[x,y], blocks:[[x,y,w,h]], mirror:true, center:[[x,y,w,h]], ents:[] } */
  level(spec) {
    const g = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1 ? '#' : '.'));
    const fill = (x, y, w, h = 1) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) g[j][i] = '#'; };
    for (const [x, y, w, h = 1] of spec.blocks || []) { fill(x, y, w, h); if (spec.mirror) fill(COLS - x - w, y, w, h); }
    for (const [x, y, w, h = 1] of spec.center || []) fill(x, y, w, h);
    g[spec.fire[1]][spec.fire[0]] = 'F'; g[spec.water[1]][spec.water[0]] = 'W';
    const level = new Level({ name: spec.name || 'Arena', par: 999, hint: '', map: g.map(r => r.join('')), ents: spec.ents || [] }, spec.realm * 15);
    level.season = spec.season; level.arcRealm = spec.realm; level.vines = []; level.torches = [];
    level.kill = () => {}; level.win = () => {}; level.restart = () => {};
    Render.bgLevel = -1; Game.level = level; this.masonry(spec.season);
    return level;
  },
  palette(level) { return this.palettes[level.season + ':' + level.arcRealm]; },
  terrain(level) {
    if (!level.arcTerrain) {
      const pal = this.palette(level), atlas = this.masonry(level.season), ready = atlas.complete && atlas.naturalWidth > 0, realm = level.arcRealm;
      const c = document.createElement('canvas'); c.width = W * DPR; c.height = H * DPR;
      const g = c.getContext('2d'); g.scale(DPR, DPR);
      const cw = ready ? atlas.naturalWidth / 4 : 0, ch = ready ? atlas.naturalHeight / 4 : 0, solid = (x, y) => level.solid(x, y);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (!solid(x, y)) continue;
        const px = x * T, py = y * T;
        g.fillStyle = pal.stone; g.fillRect(px, py, T, T);
        if (ready) g.drawImage(atlas, ((realm % 2) * 2 + x % 2) * cw + 4, (Math.floor(realm / 2) * 2 + y % 2) * ch + 4, cw - 8, ch - 8, px, py, T, T);
        const top = y > 0 && !solid(x, y - 1);
        g.fillStyle = top ? '#070e2119' : '#070e2166'; g.fillRect(px, py, T, T);
        g.fillStyle = pal.seam;
        if (x > 0 && !solid(x - 1, y)) g.fillRect(px, py, 2.5, T);
        if (x < COLS - 1 && !solid(x + 1, y)) g.fillRect(px + T - 2.5, py, 2.5, T);
        if (y < ROWS - 1 && !solid(x, y + 1)) g.fillRect(px, py + T - 4, T, 4);
        if (top) { g.fillRect(px, py, T, 6); g.fillStyle = pal.accent; g.fillRect(px, py, T, 2.5); }
      }
      // soft contact shadow under every ledge
      for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) if (!solid(x, y) && solid(x, y - 1)) {
        const s = g.createLinearGradient(0, y * T, 0, y * T + 16); s.addColorStop(0, '#0008'); s.addColorStop(1, '#0000'); g.fillStyle = s; g.fillRect(x * T, y * T, T, 16);
      }
      level.arcTerrain = c;
    }
    ctx.drawImage(level.arcTerrain, 0, 0, W, H);
  },
  backdrop(level, dim = 0.3) { Render.background(level); 
    // Deepen the painting without greying it, so heroes and hazards own the bright end of the range.
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(52,58,110,${Math.min(1, dim * 1.7)})`; ctx.fillRect(0, 0, W, H); ctx.restore();
  },
  // Coloured glow around the frame, stamped once per colour.
  edges: new Map(),
  edge(color, alpha) {
    let im = this.edges.get(color);
    if (!im) { im = document.createElement('canvas'); im.width = 192; im.height = 120; const g = im.getContext('2d'), v = g.createRadialGradient(96, 60, 58, 96, 60, 118); v.addColorStop(0, color + '00'); v.addColorStop(1, color); g.fillStyle = v; g.fillRect(0, 0, 192, 120); this.edges.set(color, im); }
    ctx.save(); ctx.globalAlpha = clamp(alpha, 0, 1); ctx.drawImage(im, 0, 0, W, H); ctx.restore();
  },
  text(str, x, y, size, color, { align = 'center', stroke = '#071320', width = 5, alpha = 1, font = 'Nunito, sans-serif', weight = 900 } = {}) {
    ctx.save(); ctx.globalAlpha *= alpha; ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (width) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.strokeText(str, x, y); }
    ctx.fillStyle = color; ctx.fillText(str, x, y); ctx.restore();
  },
  pop(level, x, y, text, color) {
    const list = level.feedback = level.feedback || []; while (list.some(f => f.life > 0.9 && Math.abs(f.x - x) < 90 && Math.abs(f.y - y) < 17)) y -= 18;
    list.push({ x: clamp(x, 70, W - 70), y, text, color, life: 1.4 });
  },
  keys(set) {
    const d = Input.down, p = Input.pressed;
    if (set === 'arrows') return { l: d.ArrowLeft, r: d.ArrowRight, j: d.ArrowUp, jp: p.ArrowUp };
    if (set === 'wasd') return { l: d.KeyA, r: d.KeyD, j: d.KeyW, jp: p.KeyW };
    return { l: d.ArrowLeft || d.KeyA, r: d.ArrowRight || d.KeyD, j: d.ArrowUp || d.KeyW || d.Space, jp: p.ArrowUp || p.KeyW || p.Space };
  }
};

/* ------------------------- navigation graph -------------------------
   Every standable cell is a node. Edges come from replaying the hero's own
   movement constants (run, jump, drop, steam spring, portal) through the
   arena's tiles, so a route the graph offers is a route a hero can take. */
class ArcNav {
  constructor(level) {
    this.level = level; this.solid = new Uint8Array(COLS * ROWS);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) this.solid[y * COLS + x] = level.solid(x, y) ? 1 : 0;
    for (const b of level.belts) for (let x = 0; x < b.w / T; x++) this.solid[(b.y / T) * COLS + b.x / T + x] = 1;
    this.springs = new Map(level.springs.map(s => [Math.round(s.y / T) * COLS + Math.round(s.x / T), s]));
    this.portals = new Map(level.portals.map(p => [(p.floor / T - 1) * COLS + Math.floor(p.cx / T), (p.to.floor / T - 1) * COLS + Math.floor(p.to.cx / T)]));
    this.nodes = new Set(); this.edges = new Map();
    for (let y = 2; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
      const i = y * COLS + x; if (!this.solid[i] && !this.solid[i - COLS] && this.solid[i + COLS]) this.nodes.add(i);
    }
    for (const n of this.nodes) this.edges.set(n, new Map());
    for (const n of this.nodes) this.link(n);
  }
  add(from, to, e) { const m = this.edges.get(from), old = m.get(to); if (!old || e.cost < old.cost) m.set(to, { from, to, ...e }); }
  link(n) {
    const x = n % COLS, cx = x * T + T / 2, spring = this.springs.get(n);
    if (spring) {
      for (const dir of [-1, 0, 1]) for (const wait of dir ? [0, 24, 48, 80] : [0]) this.try(n, { kind: 'spring', dir, wait, x: cx, vx: spring.vx || 0, vy: -spring.power, hold: 999 });
      return;
    }
    for (const dir of [-1, 1]) {
      const m = n + dir;
      if (this.portals.has(m)) this.add(n, this.portals.get(m), { kind: 'walk', dir, cost: 0.3, portal: true, via: m });
      else if (this.nodes.has(m)) this.add(n, m, { kind: 'walk', dir, cost: T / MOVE });
      else if (!this.solid[m] && !this.solid[m - COLS]) for (const then of [dir, 0, -dir]) this.try(n, { kind: 'drop', dir, then, x: cx, vx: dir * MOVE, vy: 0, hold: 0 });
      for (const hold of [5, 14, 60]) this.try(n, { kind: 'run', dir, wait: 0, x: cx, vx: dir * MOVE, vy: -JUMP_V, hold });
      for (const wait of [14, 30, 44]) this.try(n, { kind: 'hop', dir, wait, x: cx, vx: 0, vy: -JUMP_V, hold: 60 });
    }
  }
  try(n, prog) {
    const a = this.fly(n, prog, 0, 1); if (!a || a.to === n) return;
    // A route that only works to the pixel is not a route.
    if (prog.kind !== 'drop') for (const [off, v] of [[-5, 1], [5, 0.8]]) {
      const b = this.fly(n, prog, off, v); if (!b || Math.floor(b.to / COLS) !== Math.floor(a.to / COLS) || Math.abs(b.to - a.to) > 1) return;
    }
    const same = Math.floor(n / COLS) === Math.floor(a.to / COLS);
    this.add(n, a.to, { ...prog, path: a.path, cost: a.steps / 120 + (prog.kind === 'hop' ? 0.22 : 0.08) + (same ? 0.12 : 0) });
  }
  // Tile-only replay of Player.update; returns the landing node and the x-trace.
  fly(n, prog, off, vScale) {
    const S = this.solid, dt = 1 / 120, hit = (x, y) => S[Math.floor(y / T) * COLS + Math.floor(x / T)];
    let x = prog.x + off - PW / 2, y = (Math.floor(n / COLS) + 1) * T - PH, vx = prog.vx * vScale, vy = prog.vy, left = prog.kind !== 'drop';
    const path = [];
    for (let k = 0; k < 330; k++) {
      let dir = prog.kind === 'drop' ? (left ? prog.then : prog.dir) : k >= (prog.wait || 0) ? prog.dir : 0;
      if (dir) vx += dir * ACCEL * dt; else { const f = FRICTION * dt; vx = Math.abs(vx) <= f ? 0 : vx - Math.sign(vx) * f; }
      vx = clamp(vx, -MOVE, MOVE);
      if (left && k >= prog.hold && vy < -200) vy = -200;
      vy = Math.min(MAX_FALL, vy + GRAV * dt);
      x += vx * dt;
      const ex = vx > 0 ? x + PW - 0.01 : x;
      if (vx && (hit(ex, y) || hit(ex, y + T) || hit(ex, y + PH - 0.01))) { x = vx > 0 ? Math.floor(ex / T) * T - PW : (Math.floor(ex / T) + 1) * T; vx = 0; }
      y += vy * dt;
      if (vy > 0 && (hit(x + 0.5, y + PH - 0.01) || hit(x + PW - 0.5, y + PH - 0.01))) {
        const row = Math.floor((y + PH - 0.01) / T); y = row * T - PH; vy = 0;
        if (left) {
          // Toe-hold landings are luck, so the hero's centre must be over the ledge.
          const node = (row - 1) * COLS + Math.floor((x + PW / 2) / T);
          return this.nodes.has(node) ? { to: node, steps: k, path } : null;
        }
      } else if (vy < 0 && (hit(x + 0.5, y) || hit(x + PW - 0.5, y))) { y = (Math.floor(y / T) + 1) * T; vy = 0; }
      else if (!left && vy > 30) left = true;
      if (k % 4 === 0) path.push(x + PW / 2);
      if (y > H) return null;
    }
    return null;
  }
  // Node under a pair of feet (a hero may stand with its centre just past a ledge).
  at(cx, footY) {
    const row = Math.round(footY / T) - 1;
    for (const dx of [0, -PW / 2, PW / 2 - 0.01]) { const n = row * COLS + Math.floor((cx + dx) / T); if (this.nodes.has(n)) return n; }
    return null;
  }
  of(p) { return p.onGround && !(p.standing && !p.standing.isBelt) ? this.at(p.x + p.w / 2, p.y + p.h) : null; }
  // Dijkstra over ~200 nodes; `gain(node)` accumulates so routes prefer rewarding ground.
  explore(from, gain, skip) {
    const cost = new Map([[from, 0]]), value = new Map([[from, 0]]), via = new Map(), open = new Set([from]), done = new Set();
    while (open.size) {
      let n = -1, best = Infinity; for (const o of open) if (cost.get(o) < best) { best = cost.get(o); n = o; }
      open.delete(n); done.add(n);
      for (const e of this.edges.get(n).values()) {
        if (done.has(e.to) || (skip && skip.has(e.from + ':' + e.to))) continue;
        const c = best + e.cost;
        if (c < (cost.get(e.to) ?? Infinity)) { cost.set(e.to, c); value.set(e.to, value.get(n) + (gain ? gain(e.to) : 0)); via.set(e.to, e); open.add(e.to); }
      }
    }
    return { cost, value, route(to) { const r = []; while (via.has(to)) { const e = via.get(to); r.unshift(e); to = e.from; } return r; } };
  }
}

/* Drives one hero along nav edges using only left / right / jump. */
class ArcDriver {
  constructor(p, nav) { this.p = p; this.nav = nav; this.route = []; this.edge = null; this.air = -1; this.bad = new Map(); this.still = 0; this.shake = 0; this.lastX = p.x; this.lastY = p.y; this.out = { l: 0, r: 0, j: 0, jp: 0 }; this.unstuck = 0; }
  get busy() { return !!this.edge && this.air >= 0; }
  go(route) { if (this.air < 0) { this.route = route.slice(); this.edge = null; } }
  skip(now) { const s = new Set(); for (const [k, until] of this.bad) if (until > now) s.add(k); else this.bad.delete(k); return s; }
  step(dt, now) {
    const p = this.p, o = this.out = { l: 0, r: 0, j: 0, jp: 0 }, cx = p.x + p.w / 2;
    const steer = d => { if (d > 0) o.r = 1; else if (d < 0) o.l = 1; };
    // Watchdog: any hero that stays put with somewhere to go shakes itself loose.
    if (Math.hypot(p.x - this.lastX, p.y - this.lastY) > 20) { this.lastX = p.x; this.lastY = p.y; this.still = 0; } else if (this.route.length || this.edge) this.still += dt;
    if (this.still > 1.1) { this.still = 0; this.unstuck++; this.shake = 0.5; this.shakeDir = Math.random() < 0.5 ? -1 : 1; if (this.edge) this.bad.set(this.edge.from + ':' + this.edge.to, now + 6); this.route = []; this.edge = null; this.air = -1; }
    if (this.shake > 0) { this.shake -= dt; steer(this.shakeDir); o.j = 1; o.jp = p.onGround ? 1 : 0; return o; }
    if (this.air < 0 && !this.edge) this.edge = this.route.shift() || null;
    const e = this.edge; if (!e) return o;
    if (e.kind === 'walk') {
      if (!p.onGround) { steer(e.dir); return o; }
      steer(e.dir);
      const tx = (e.to % COLS) * T + T / 2;
      if (e.portal ? Math.abs(cx - tx) < T : (cx - tx) * e.dir > -8) this.edge = null;
      if (Math.abs(cx - ((e.from % COLS) * T + T / 2)) > T * 2 && !e.portal) { this.edge = null; this.route = []; }
      return o;
    }
    if (this.air < 0) {
      const d = cx - e.x;
      if (e.kind === 'spring') { if (p.vy < -300) this.air = 0; else { steer(-d); return o; } }
      else if (e.kind === 'hop') {
        if (Math.abs(d) > 4) { if (Math.abs(d) > 16 || Math.abs(p.vx) < 60) steer(-d); return o; }
        if (Math.abs(p.vx) > 40 || !p.onGround) return o;
        this.air = 0; o.j = o.jp = 1; return o;
      } else {
        const lead = d * e.dir;
        if (e.kind === 'drop') { steer(e.dir); if (!p.onGround) this.air = 0; else if (lead > T * 1.6 || lead < -T * 1.6) { this.edge = null; this.route = []; } return o; }
        if (lead > 9 && p.onGround) this.back = true;
        if (this.back) { steer(-e.dir); if (lead < -15 || (Math.abs(p.vx) < 1 && lead < 0)) this.back = false; return o; }
        steer(e.dir);
        if (lead >= -3 && p.onGround) { this.air = 0; o.j = o.jp = 1; }
        return o;
      }
    }
    const k = this.air++, want = e.path[Math.min(e.path.length - 1, (k >> 2) + 1)], next = e.path[Math.min(e.path.length - 1, (k >> 2) + 4)];
    if (k > 10 && p.onGround) { this.air = -1; this.back = false; const at = this.nav.of(p); if (at === null || (at !== e.to && Math.abs(at - e.to) > 1)) { this.route = []; const key = e.from + ':' + e.to; this.miss = (this.miss || 0) + 1; this.bad.set(key, now + 4); } this.edge = null; return o; }
    if (k > 420) { this.air = -1; this.edge = null; this.route = []; return o; }
    if (k < e.hold) o.j = 1;
    if (e.kind === 'drop') { steer((e.path[e.path.length - 1] - cx) * 1 + (0 - p.vx) * 0.05); return o; }
    const err = (want - cx) * 9 + ((next - want) * 10 - p.vx);
    if (Math.abs(err) > 24) steer(err);
    return o;
  }
}

// The campaign's floating pause and hint buttons do nothing in the arcade, which has its own pause.
{ const css = document.createElement('style'); css.textContent = 'body:has(#arcHud:not([hidden])) #touch .touch-tools{display:none!important}'; document.head.append(css); }
