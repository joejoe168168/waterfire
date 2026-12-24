'use strict';
/* =========================================================================
   arcade-boss.js — Guardians: three boss battles, back to back, on the clock.
     Gulgrum     mire golem     melt the ice (Jay), cool the core (Jac), stomp the mask
     Brasshorn   stag automaton hold the plate, bait the charge, shut both valves
     Ozmira      storm serpent  stand on both pylons, bring her down, stomp the crown
   Every attack is announced on the floor or in the air before it can hurt.
   ========================================================================= */
(() => {
  const FLOOR = 19 * T, TAU = Math.PI * 2, HEARTS = 6, SPARKS = 2, PENALTY = 15;
  const FIRE = '#ff9a4d', WATER = '#7fd4ff', still = () => motionPreference.matches;
  const ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);
  const mix = (a, b, k) => { const p = h => h[0] === '#' ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : h.match(/\d+/g).map(Number), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`; };
  const shape = (c, pts, fill, stroke, w = 2) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); } };
  const disc = (c, x, y, r, fill, ry = r) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, Math.max(0, r), Math.max(0, ry), 0, 0, TAU); c.fill(); };
// Light blooms are stamped once per colour, then only scaled and blended.
  const blooms = new Map();
  const glow = (c, x, y, r, color, a = 1) => {
    let im = blooms.get(color);
    if (!im) { im = document.createElement('canvas'); im.width = im.height = 96; const k = im.getContext('2d'), g = k.createRadialGradient(48, 48, 0, 48, 48, 48); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); k.fillStyle = g; k.fillRect(0, 0, 96, 96); blooms.set(color, im); }
    c.save(); c.globalAlpha *= clamp(a, 0, 1); c.globalCompositeOperation = 'lighter'; c.drawImage(im, x - r, y - r, r * 2, r * 2); c.restore();
  };

  /* ================= shared boss plumbing ================= */
  class Guardian {
    constructor(g) { this.g = g; this.phase = 0; this.wait = 0; this.flash = 0; this.pain = 0; this.t = 0; this.dead = 0; this.script = null; }
    run(gen) { this.script = gen; this.wait = 0; }
    tick(dt) {
      this.t += dt; this.flash = Math.max(0, this.flash - dt * 4); this.pain = Math.max(0, this.pain - dt * 1.4);
      if (this.script) { this.wait -= dt; let n = 0; while (this.script && this.wait <= 0 && n++ < 6) { const r = this.script.next(); if (r.done) this.script = null; else this.wait += r.value || 0.01; } }
    }
    hurt(x, y, color) { this.flash = 1; this.pain = 1; Fx.shake(9); this.g.level.burst(x, y, color, 22, 240, true); Audio.noise(0.2, 0.22, 0, 1100); Audio.tone(160, 0.25, 'square', 0.13, -70); }
    breakPhase(x, y) {
      const g = this.g; g.shots = []; g.waves = []; g.strikes = []; g.puddles = []; g.orbs = []; g.ring(x, y, '#fff3c4', 200); g.level.burst(x, y, '#ffe49e', 46, 380, true); Fx.shake(15); Fx.flash('#fff3c4', 0.35);
      Audio.noise(0.5, 0.3, 0, 700); Audio.tone(90, 0.7, 'sawtooth', 0.18, -40); this.pain = 1.6; this.flash = 1;
      if (this.phase >= 2) { this.script = null; this.dead = 0.001; g.slain(); return; }
      this.phase++; g.heal(2); g.banner = { text: ['', 'Phase II', 'Final phase'][this.phase], t: 0 }; this.begin(true);
    }
  }

  /* ================= Gulgrum, the Mire Golem ================= */
  class Golem extends Guardian {
    constructor(g) {
      super(g); this.x = W / 2; this.hands = [{ x: this.x - 190, y: 560 }, { x: this.x + 190, y: 560 }]; this.aim = this.hands.map(h => ({ ...h })); this.slump = 0; this.stone = 0; this.ice = 3; this.heat = 0; this.jaw = 0; this.look = 0; this.spin = 0;
    }
    begin(roar) {
      this.need = [2, 2, 3][this.phase]; this.ice = this.need; this.heat = 0; this.mode = 'ice'; this.down = 0; this.g.orbs = []; this.orbT = roar ? 2.6 : 1.4; this.side = 0; this.home(); this.run(this.fight(roar));
    }
    home() { this.aim[0] = { x: this.x - 190, y: 575, v: 4 }; this.aim[1] = { x: this.x + 190, y: 575, v: 4 }; }
    *fight(roar) {
      const g = this.g;
      if (roar) { this.jaw = 1; Audio.tone(80, 1.1, 'sawtooth', 0.18, 30); Fx.shake(8); yield 1.3; this.jaw = 0; } else yield 0.9;
      for (let n = 0; ; n++) {
        const p = this.phase, k = n % 3;
        if (k === 0) { yield* this.slam(); if (p === 2) yield* this.slam(); }
        else if (k === 1) yield* this.lob(3 + p * 2);
        else if (p >= 1) yield* this.sweep(); else yield* this.slam();
        yield [1.5, 1.1, 0.8][p];
      }
    }
    *slam() {
      // The fist follows its target onto a ledge; only the floor carries a shockwave.
      const g = this.g, p = g.target(), x = clamp(p.x + 13, 80, W - 80), i = x < this.x ? 0 : 1, warn = [1.0, 0.85, 0.7][this.phase], y = p.y + p.h > FLOOR - 90 ? FLOOR : g.ground(p), low = y === FLOOR;
      this.aim[i] = { x, y: Math.min(300, y - 190), v: 7 }; g.mark(x, y, 62, warn + 0.12, '#c8ff6a'); Audio.tone(120, 0.4, 'triangle', 0.12, 90); yield warn;
      this.aim[i] = { x, y: y - 28, v: 30 }; yield 0.13;
      g.area(x - 60, y - 74, 120, 74, x); if (low) g.waves.push({ x: x - 30, d: -1, v: 300 + this.phase * 40 }, { x: x + 30, d: 1, v: 300 + this.phase * 40 }); Fx.shake(10); Audio.noise(0.3, 0.3, 0, 500); Audio.tone(70, 0.3, 'square', 0.16, -30); g.level.burst(x, y - 6, '#a6c98a', 18, 200);
      yield 0.55; this.home(); yield 0.3;
    }
    *lob(n) {
      const g = this.g; this.jaw = 0.8; Audio.tone(200, 0.5, 'sine', 0.13, -90); this.aim[0] = { x: this.x - 150, y: 420, v: 5 }; this.aim[1] = { x: this.x + 150, y: 420, v: 5 }; yield 0.55;
      for (let i = 0; i < n; i++) {
        const p = g.target(), tx = clamp(i % 2 ? rnd(90, W - 90) : p.x + 13 + rnd(-40, 40), 70, W - 70), time = 1.15, sy = this.headY() + 30, vy = (FLOOR - 8 - sy) / time - 0.5 * 620 * time;
        g.shots.push({ x: this.x, y: sy, vx: (tx - this.x) / time, vy, g: 620, r: 13, kind: 'goo', life: 4 }); g.mark(tx, FLOOR, 26, time, '#c8ff6a'); Audio.tone(260, 0.12, 'sine', 0.1, 140); yield 0.24;
      }
      this.jaw = 0; this.home(); yield 0.5;
    }
    *sweep() {
      const g = this.g, d = g.target().x < this.x ? 1 : -1, i = d > 0 ? 0 : 1, from = d > 0 ? 70 : W - 70; this.spin = d;
      this.aim[i] = { x: from, y: FLOOR - 34, v: 6 }; g.lane = { t: 0, dur: 1.05, d }; Audio.tone(150, 0.9, 'sawtooth', 0.08, 120); yield 1.05;
      this.sweeping = i; const steps = 40; for (let k = 1; k <= steps; k++) { this.aim[i] = { x: from + d * (W - 140) * (k / steps), y: FLOOR - 34, v: 40 }; yield 0.034; }
      this.sweeping = undefined; this.spin = 0; this.home(); yield 0.4;
    }
    headY() { return 384 + ease(this.slump) * 232 + (still() ? 0 : Math.sin(this.t * 1.7) * 4); }
    headX() { return this.x + this.look * 14; }
    update(dt) {
      this.tick(dt); const g = this.g;
      if (this.dead) { this.dead += dt; this.slump = Math.min(1, this.slump + dt * 1.2); this.stone = 1; return; }
      for (let i = 0; i < 2; i++) { const h = this.hands[i], a = this.aim[i], k = 1 - Math.exp(-(a.v || 4) * dt); h.x += (a.x - h.x) * k; h.y += (a.y - h.y) * k; }
      const tgt = g.target(); this.look += (clamp((tgt.x - this.x) / 300, -1, 1) - this.look) * dt * 3;
      if (this.sweeping !== undefined) { const h = this.hands[this.sweeping]; g.area(h.x - 34, h.y - 26, 68, 60, h.x - this.spin * 30); if (Math.random() < 0.3) g.level.burst(h.x, FLOOR - 4, '#a6c98a', 2, 80); }
      const slumped = this.mode === 'stone' ? 1 : 0; this.slump = clamp(this.slump + (slumped ? dt * 1.7 : -dt * 1.5), 0, 1); this.stone += ((slumped ? 1 : 0) - this.stone) * Math.min(1, dt * 5); this.heat += ((this.mode === 'hot' ? 1 : 0) - this.heat) * Math.min(1, dt * 4);
      if (this.mode === 'stone') {
        this.down -= dt; const hx = this.headX(), hy = this.headY();
        if (this.slump > 0.85) for (const p of g.level.players) if (p.vy > 60 && Math.abs(p.x + 13 - hx) < 74 && p.y + p.h > hy - 48 && p.y + p.h < hy + 30) { p.vy = -520; p.sprung = 0.5; p.onGround = false; p.inv = Math.max(p.inv, 1); this.mode = 'broken'; g.stats.stomps++; this.hurt(hx, hy, '#cfe0c4'); this.breakPhase(hx, hy); return; }
        if (this.down <= 0) { this.mode = 'ice'; this.ice = 1; this.orbT = 1; this.run(this.fight(true)); }
      } else {
        this.orbT -= dt; const kind = this.mode === 'ice' ? 'fire' : 'water';
        if (this.mode === 'hot') { this.cool -= dt; if (this.cool <= 0) { this.mode = 'ice'; this.ice = 1; g.orbs = []; this.orbT = 1; g.say(this.x, 330, 'The ice grows back', '#c9f4ff'); } }
        if (this.orbT <= 0 && !g.orbs.length) { const spots = [[4, 15], [27, 15], [8, 12], [23, 12], [6, 18], [25, 18]], list = this.phase ? spots.slice(0, 4) : [spots[0], spots[1], spots[4], spots[5]]; let q; do { q = list[Math.floor(rnd(list.length))]; } while (q === this.lastSpot); this.lastSpot = q; g.orb(kind, q[0] * T + 18, q[1] * T + 10); }
      }
    }
    struck(kind) {
      const g = this.g, x = this.x, y = 500;
      if (kind === 'fire' && this.mode === 'ice') { this.ice--; this.hurt(x, y, '#dff6ff'); this.orbT = 0.7; g.say(x, 300, this.ice ? 'Ice cracking' : 'Core exposed!', '#ffd27a'); if (!this.ice) { this.mode = 'hot'; this.fires = this.need; this.cool = 17 * g.ease; } }
      else if (kind === 'water' && this.mode === 'hot') { this.fires--; this.hurt(x, y, '#9fe6ff'); this.orbT = 0.7; g.say(x, 300, this.fires ? 'Core cooling' : 'Turned to stone!', '#c4f5ff'); if (!this.fires) { this.mode = 'stone'; this.down = 7.5 * g.ease; g.shots = []; g.waves = []; g.lane = null; this.sweeping = undefined; this.jaw = 0; this.aim[0] = { x: this.x - 165, y: FLOOR - 26, v: 5 }; this.aim[1] = { x: this.x + 165, y: FLOOR - 26, v: 5 }; this.script = null; Audio.tone(300, 0.8, 'triangle', 0.16, -220); } }
    }
    aimAt() { return { x: this.x, y: 505 }; }
    hint() { return this.mode === 'ice' ? 'Fire Jay: strike the ember orbs to melt the ice' : this.mode === 'hot' ? 'Water Jac: strike the tide orbs to cool the core' : 'Jump on the stone mask!'; }
    draw(c) {
      const t = still() ? 0 : this.t, fall = this.dead ? ease(this.dead / 2.2) : 0, s = this.stone, hx = this.headX(), hy = this.headY(), sl = ease(this.slump), shX = Math.sin(this.t * 60) * this.pain * 4;
      const goo = [mix('#7fbf4d', '#9aa39b', s), mix('#3f7f3a', '#69736d', s), mix('#173d2c', '#39423f', s)], rock = mix('#6f7f78', '#aab2ab', s * 0.5), dark = '#16231f';
      c.save(); c.translate(shX, 0); if (fall) { c.globalAlpha = 1 - ease((this.dead - 1.6) / 1.2); c.translate(0, fall * 60); }
      disc(c, this.x, FLOOR - 2, 210, '#0007', 14);
      const top = 446 + sl * 150, sway = Math.sin(t * 1.7) * 5;
      const arm = i => {
        const h = this.hands[i], d = i ? 1 : -1, sx = this.x + d * 96, sy = top + 34, ex = (sx + h.x) / 2 + d * 46, ey = Math.min(sy, h.y) - 26 + Math.abs(h.x - sx) * 0.1; c.lineCap = 'round';
        for (const [w, col] of [[58, goo[2]], [46, goo[1]], [16, goo[0]]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(ex, ey, h.x, h.y - 14); c.stroke(); }
        for (let k = 0; k < 3; k++) { const q = 0.3 + k * 0.22, ax = (1 - q) ** 2 * sx + 2 * q * (1 - q) * ex + q * q * h.x, ay = (1 - q) ** 2 * sy + 2 * q * (1 - q) * ey + q * q * (h.y - 14); c.fillStyle = goo[1]; c.beginPath(); c.roundRect(ax - 4, ay + 14, 8, 14 + Math.sin(t * 2 + k + i) * 5, 4); c.fill(); }
        c.save(); c.translate(h.x, h.y); shape(c, [[-38, -8], [-26, -32], [8, -38], [34, -22], [40, 10], [24, 30], [-24, 31], [-40, 14]], rock, dark, 3); shape(c, [[-26, -32], [8, -38], [34, -22], [4, -16]], '#ffffff2b'); c.strokeStyle = this.mode === 'hot' && !this.dead ? '#ffb35c' : '#bff07a'; c.globalAlpha *= 1 - s * 0.8; c.lineWidth = 3; c.beginPath(); c.moveTo(-13, -9); c.lineTo(13, -9); c.lineTo(0, 14); c.closePath(); c.moveTo(-5, -3); c.lineTo(5, -3); c.lineTo(0, 5); c.closePath(); c.stroke(); c.restore();
      };
      arm(this.look > 0 ? 0 : 1);
      // body: one heavy, breathing mound
      const b = c.createLinearGradient(0, top - 40, 0, FLOOR); b.addColorStop(0, goo[0]); b.addColorStop(0.35, goo[1]); b.addColorStop(1, goo[2]); c.fillStyle = b; c.strokeStyle = dark; c.lineWidth = 4;
      c.beginPath(); c.moveTo(this.x - 185, FLOOR); c.bezierCurveTo(this.x - 200, FLOOR - 70, this.x - 150 + sway, top + 60, this.x - 118, top + 10); c.bezierCurveTo(this.x - 80, top - 36, this.x + 80, top - 36, this.x + 118, top + 10); c.bezierCurveTo(this.x + 150 + sway, top + 60, this.x + 200, FLOOR - 70, this.x + 185, FLOOR); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = goo[0]; c.globalAlpha *= 0.8; for (let i = 0; i < 7; i++) { const px = this.x - 130 + i * 43, l = 22 + hash(i, 4) * 30 + Math.sin(t * 1.3 + i * 2) * 6; c.beginPath(); c.roundRect(px, top + 18 + Math.abs(i - 3) * 9, 13, l, 7); c.fill(); } c.globalAlpha /= 0.8;
      for (let i = 0; i < 6; i++) { const q = (t * 0.25 + hash(i, 1)) % 1; if (s < 0.5) { c.strokeStyle = '#d9ff9a88'; c.lineWidth = 2; c.beginPath(); c.arc(this.x - 140 + hash(i, 8) * 280, FLOOR - 14 - q * 100, 4 + hash(i, 2) * 6, 0, TAU); c.stroke(); } }
      for (const [dx, dy, w, r] of [[-112, 22, 62, -0.5], [112, 22, 62, 0.5], [-128, 108, 40, 0.2], [134, 96, 46, -0.3]]) { c.save(); c.translate(this.x + dx, top + dy * (1 - sl * 0.4)); c.rotate(r); shape(c, [[-w / 2, 8], [-w / 3, -18], [w / 4, -22], [w / 2, 2], [w / 3, 18], [-w / 4, 20]], rock, dark, 3); shape(c, [[-w / 3, -18], [w / 4, -22], [w / 2, 2], [0, -6]], '#ffffff26'); c.fillStyle = '#6cab55'; c.globalAlpha *= 1 - s; disc(c, -w / 6, -16, w / 3.4, '#6cab55', 5); c.restore(); }
      if (s < 0.6) { c.save(); c.globalAlpha *= 0.5 * (1 - s); c.strokeStyle = goo[0]; c.lineWidth = 5; c.lineCap = 'round'; for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const px = this.x + d * (78 + i * 32), py = top + 96 + i * 34; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + d * 12 + Math.sin(t + i) * 6, py + 34, px + d * 4, py + 62); c.stroke(); } c.restore(); for (const [dx, dy, w] of [[-62, 0, 26], [48, -6, 36], [4, -12, 22]]) disc(c, this.x + dx, top + dy, w, '#6aa94c', 6); }
      // the core and its shell of ice
      const cy = 506 + sl * 90, hot = this.heat; c.save(); c.translate(this.x, cy); c.scale(1, 1 - sl * 0.35);
      disc(c, 0, 0, 52, '#0b1614'); const pulse = 1 + Math.sin(t * (4 + hot * 6)) * 0.05, cg = c.createRadialGradient(-6, -8, 2, 0, 0, 44 * pulse); cg.addColorStop(0, mix(mix('#e8ffc0', '#fff6cf', hot), '#c9d2cc', s)); cg.addColorStop(0.4, mix(mix('#8fd84f', '#ff9a30', hot), '#87918b', s)); cg.addColorStop(1, mix(mix('#24582c', '#b32510', hot), '#4b5551', s)); disc(c, 0, 0, 43 * pulse, cg); if (s < 0.5) glow(c, 0, 0, 110, hot > 0.5 ? 'rgba(255,130,40,.75)' : 'rgba(150,240,90,.35)');
      if (this.ice > 0 && this.mode === 'ice') { c.globalAlpha *= 0.86; const n = 9; for (const ring of [1, 0]) { // rough slabs of ice, thinner with every hit
          const pts = Array.from({ length: n }, (_, i) => { const a = i / n * TAU + ring * 0.35, l = (ring ? 50 : 36) * (0.78 + 0.12 * this.ice) + hash(i, ring + 3) * (ring ? 24 : 9); return [Math.cos(a) * l, Math.sin(a) * l * 0.95]; }); shape(c, pts, ring ? '#8fcdf0' : '#d8f5ff', '#5a9fcb', 2.5);
          pts.forEach((q, i) => { if (i % 2 === ring) shape(c, [[q[0] * 0.25, q[1] * 0.25], q, pts[(i + 1) % n]], ring ? '#c5ecff' : '#ffffffb0'); }); }
        c.strokeStyle = '#4d8fbd'; c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i < (this.need - this.ice) * 3; i++) { const a = i * 2.1; c.moveTo(0, 0); c.lineTo(Math.cos(a) * 20, Math.sin(a) * 18); c.lineTo(Math.cos(a + 0.3) * 40, Math.sin(a + 0.3) * 38); } c.stroke(); }
      if (this.mode === 'hot' && !this.dead) { c.strokeStyle = '#7fd4ff'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 58, -1.57, -1.57 + TAU * (1 - this.fires / this.need)); c.stroke(); }
      c.restore();
      arm(this.look > 0 ? 1 : 0);
      // mask
      c.save(); c.translate(hx, hy); c.rotate(this.look * 0.05 + sl * 0.06); const jaw = this.jaw * 16 + 3;
      shape(c, [[-46, 28 + jaw], [-30, 48 + jaw], [30, 48 + jaw], [46, 28 + jaw], [34, 20 + jaw], [-34, 20 + jaw]], rock, dark, 3); if (this.jaw > 0.2) disc(c, 0, 30, 32, '#0a140f', 10 + jaw / 2);
      for (const d of [-1, 1]) { c.save(); c.scale(d, 1); shape(c, [[34, -30], [58, -74], [74, -62], [66, -40], [60, -10]], rock, dark, 3); shape(c, [[58, -74], [74, -62], [66, -46], [60, -54]], '#6cab55'); c.restore(); }
      shape(c, [[-64, -14], [-48, -44], [-14, -52], [14, -52], [48, -44], [64, -14], [54, 24], [24, 36], [-24, 36], [-54, 24]], rock, dark, 4); shape(c, [[-48, -44], [-14, -52], [14, -52], [48, -44], [30, -30], [-30, -30]], '#ffffff30'); c.strokeStyle = '#0004'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -50); c.lineTo(-6, -30); c.lineTo(4, -14); c.moveTo(-40, 20); c.lineTo(-24, 10); c.stroke();
      const eye = s > 0.5 ? '#3b4541' : hot > 0.5 ? '#ffb347' : '#d8ff7c'; for (const d of [-1, 1]) { c.save(); c.scale(d, 1); shape(c, [[12, -12], [42, -22], [44, -4], [18, 4]], '#0a1411'); if (!(this.pain > 0.5)) { disc(c, 28 + this.look * 6 * d, -9, 7, eye, 5.5); if (s < 0.5) glow(c, 28, -9, 30, eye, 0.7); } else { c.strokeStyle = eye; c.lineWidth = 4; c.beginPath(); c.moveTo(20, -14); c.lineTo(34, -8); c.lineTo(20, -2); c.stroke(); } c.restore(); }
      c.fillStyle = '#0a1411'; for (let i = -2; i <= 2; i++) c.fillRect(i * 11 - 3.5, 16, 7, 12); c.restore();
      if (this.mode === 'stone' && !this.dead) g_arrow(c, hx, hy - 78, this.down);
      if (this.flash > 0) glow(c, this.x, cy, 220, 'rgba(255,255,255,.6)', this.flash); c.restore();
      if (this.dead) for (let i = 0; i < 16; i++) { const q = Math.max(0, this.dead - 0.8 - i * 0.04), px = this.x + (hash(i, 2) - 0.5) * 300 + (hash(i, 5) - 0.5) * 240 * q, py = Math.min(FLOOR - 10, 420 + hash(i, 7) * 200 + q * q * 300); if (q > 0) { c.save(); c.translate(px, py); c.rotate(q * (i % 2 ? 4 : -4)); const z = 9 + hash(i, 6) * 15; shape(c, [[-z, 2], [-z / 3, -z], [z * 0.8, -z / 2], [z / 2, z * 0.8]], '#99a39c', dark, 2); c.restore(); } }
    }
  }
  // Bouncing "land here" arrow with the time that is left.
  function g_arrow(c, x, y, left) { const b = still() ? 0 : Math.sin(Render.t * 8) * 6; shape(c, [[x - 18, y - 22 + b], [x + 18, y - 22 + b], [x, y + b]], '#ffd76b', '#4a2f05', 3); ArcScene.text(Math.ceil(left) + 's', x, y - 38 + b, 16, left < 2.5 ? '#ff9d85' : '#ffe9a8', { width: 4 }); }

  /* ================= Brasshorn, the Clockwork Stag ================= */
  class Beetle extends Guardian {
    constructor(g) { super(g); this.x = 860; this.y = FLOOR; this.dir = -1; this.vx = 0; this.walk = 0; this.horn = 0; this.roll = 0; this.valves = { fire: 1, water: 1 }; this.mode = 'stalk'; this.steam = 0; this.hop = 0; }
    begin(roar) { this.valves = { fire: 1, water: 1 }; this.sets = this.phase ? 2 : 1; this.mode = 'stalk'; this.vx = 0; this.charging = false; this.calm = roar ? 1.8 : 0; this.run(this.fight(roar)); }
    *fight(roar) {
      if (roar) { yield 0.6; this.horn = 1; Audio.tone(520, 0.6, 'sawtooth', 0.12, -260); Fx.shake(8); yield 0.9; this.horn = 0; } else yield 1;
      for (let n = 0; ; n++) {
        yield* this.charge(); if (this.phase === 2 && n % 2) yield* this.charge(true);
        yield [0.7, 0.5, 0.35][this.phase];
        if (n % 2 === 0) yield* this.gears(); else if (this.phase) yield* this.leap(); else yield* this.gears();
        yield [0.8, 0.55, 0.4][this.phase];
      }
    }
    *charge(quick) {
      const g = this.g, side = () => this.x < W / 2 ? -1 : 1, face = () => { this.dir = g.target().x + 13 > this.x ? 1 : -1; };
      if (Math.abs(this.x - W / 2) < 130) yield* this.stroll(W / 2 + side() * 316);
      // A hero tucked into the corner gets room to climb out instead of a stand-off.
      else if ((g.target().x + 13 - this.x) * side() > -60 && Math.abs(this.x - W / 2) > 260) yield* this.stroll(W / 2 + side() * 190);
      face();
      const warn = quick ? 0.6 : [1.15, 0.95, 0.85][this.phase]; this.mode = 'paw'; this.horn = 1; g.lane = { t: 0, dur: warn, d: this.dir, from: this.x }; Audio.tone(220, warn, 'sawtooth', 0.09, 260); yield warn;
      this.mode = 'charge'; this.vx = this.dir * (500 + this.phase * 50); this.charging = true; this.horn = 0.2; while (this.charging) yield 0.02;
      yield 0.8; this.dazed = 0;
    }
    *stroll(x) { this.mode = 'stalk'; let n = 0; while (Math.abs(this.x - x) > 14 && n++ < 200) { this.dir = Math.sign(x - this.x); this.vx = this.dir * 190; yield 0.02; } this.vx = 0; }
    *gears() {
      const g = this.g; this.mode = 'stalk'; this.dir = g.target().x > this.x ? 1 : -1; this.horn = 0.9; this.tell = 0.7; Audio.tone(700, 0.2, 'square', 0.07, 200); yield 0.7;
      for (let i = 0; i < 2 + (this.phase ? 1 : 0); i++) { g.shots.push({ x: this.x + this.dir * 95, y: FLOOR - 70, vx: this.dir * (210 + i * 85), vy: -330 - (i % 2) * 130, g: 900, r: 15, kind: 'gear', bounce: 0.86, life: 3.6 }); Audio.tone(420, 0.1, 'square', 0.09, -150); this.horn = 0.3; yield 0.26; }
      this.horn = 0; yield 0.4;
    }
    *leap() {
      const g = this.g, tx = clamp(g.target().x + 13, 210, W - 210); this.mode = 'crouch'; this.dir = Math.sign(tx - this.x) || 1; g.mark(tx, FLOOR, 105, 1.35, '#ffb35c'); Audio.tone(180, 0.5, 'triangle', 0.13, 200); yield 0.6;
      this.mode = 'leap'; const x0 = this.x, n = 38; for (let k = 1; k <= n; k++) { const q = k / n; this.x = x0 + (tx - x0) * q; this.y = FLOOR - Math.sin(q * Math.PI) * 235; yield 0.02; }
      this.y = FLOOR; this.mode = 'stalk'; g.area(tx - 100, FLOOR - 90, 200, 90, tx); g.waves.push({ x: tx - 80, d: -1, v: 360 }, { x: tx + 80, d: 1, v: 360 }); Fx.shake(12); Audio.noise(0.35, 0.3, 0, 600); yield 0.5;
    }
    update(dt) {
      this.tick(dt); const g = this.g, lv = g.level; this.steam = Math.max(0, this.steam - dt); this.calm = Math.max(0, (this.calm || 0) - dt); this.tell = Math.max(0, (this.tell || 0) - dt);
      if (this.dead) { this.dead += dt; this.roll = Math.min(1, this.roll + dt * 2); return; }
      const upside = this.mode === 'flipped'; this.roll = clamp(this.roll + (upside ? dt * 3.6 : -dt * 4), 0, 1);
      if (this.mode === 'charge' || this.mode === 'stalk') { this.x += this.vx * dt; this.walk += Math.abs(this.vx) * dt * 0.05; }
      if (this.mode === 'charge') {
        if (Math.random() < 0.5) lv.burst(this.x - this.dir * 80, FLOOR - 4, '#ffcf8a', 1, 90);
        const pillar = lv.plats[0], up = pillar.y < 17.6 * T, nose = this.x + this.dir * 112;
        if (up && (nose - W / 2) * this.dir > -34 && (this.x - W / 2) * this.dir < 0) { this.tip(); return; }
        const wall = this.dir > 0 ? nose > 29 * T : nose < 3 * T;
        if (wall) {
          this.x = this.dir > 0 ? 29 * T - 112 : 3 * T + 112; this.vx = 0; this.calm = 0.9; this.dazed = 0.9; this.charging = false; this.mode = 'stalk'; this.horn = 0; Fx.shake(11); Audio.noise(0.3, 0.32, 0, 800); Audio.tone(90, 0.3, 'square', 0.15, -30); lv.burst(nose, FLOOR - 50, '#ffcf8a', 20, 260);
          for (let i = 0; i < 2 + this.phase; i++) { const x = i ? rnd(150, W - 150) : g.target().x + 13; g.strike(x, 30, 0.85 + i * 0.15, 0.2, 'bolt'); }
        }
      }
      if (this.mode === 'stalk' && !this.charging) this.x = clamp(this.x, 3 * T + 112, 29 * T - 112);
      if (upside) {
        this.left -= dt;
        for (const p of lv.players) { const k = p.kind === 'fire' ? 'water' : 'fire', vx = this.valve(k); if (this.valves[k] > 0 && this.roll > 0.9 && Math.abs(p.x + 13 - vx) < 40 && p.y + p.h > FLOOR - 112) { this.valves[k] = 0; g.stats.orbs++; this.hurt(vx, FLOOR - 80, k === 'fire' ? '#9fe6ff' : '#ffb36b'); p.vy = -430; p.sprung = 0.3; p.onGround = false; g.say(vx, FLOOR - 130, k === 'fire' ? 'Hot valve cooled' : 'Frost valve thawed', k === 'fire' ? '#c4f5ff' : '#ffd27a'); Audio.gem(p.kind === 'fire'); } }
        if (!this.valves.fire && !this.valves.water) { this.sets--; if (this.sets <= 0) { this.breakPhase(this.x, FLOOR - 70); return; } this.valves = { fire: 1, water: 1 }; g.say(this.x, FLOOR - 150, 'One more time!', '#ffe9a8'); this.left = 0; }
        if (this.left <= 0) { this.mode = 'stalk'; this.vx = 0; this.charging = false; this.steam = 1; lv.burst(this.x, FLOOR - 40, '#fff', 20, 200, true); Audio.noise(0.4, 0.2, 0, 3000); for (const p of lv.players) if (Math.abs(p.x + 13 - this.x) < 150 && p.y > FLOOR - 170) { p.vx = Math.sign(p.x + 13 - this.x || 1) * 330; p.vy = -380; p.sprung = 0.3; p.inv = Math.max(p.inv, 1); } this.calm = 0.8; this.run(this.fight(false)); }
      } else if (!this.calm) { const low = this.mode === 'crouch' ? 60 : 78; g.area(this.x - 92, this.y - low, 184, low - 6, this.x); }
    }
    valve(k) { return this.x + (k === 'fire' ? -1 : 1) * 42; }
    tip() {
      const g = this.g; this.mode = 'flipped'; this.vx = 0; this.charging = false; this.x = W / 2 - this.dir * 160; this.left = [8, 7, 6.4][this.phase] * g.ease; this.script = null; this.horn = 0; g.shots = []; g.waves = []; g.strikes = []; g.lane = null; g.stats.flips++;
      Fx.shake(14); Fx.flash('#ffe0a0', 0.25); Audio.noise(0.4, 0.34, 0, 900); Audio.tone(620, 0.5, 'triangle', 0.15, -480); g.level.burst(W / 2, FLOOR - 60, '#ffe49e', 34, 330, true); g.say(this.x, FLOOR - 190, 'FLIPPED!', '#ffe9a8');
    }
    hint() { if (this.mode === 'flipped') { const f = this.valves.fire, w = this.valves.water; return f && w ? 'Jac cools the red valve · Jay thaws the blue valve' : f ? 'Water Jac: cool the red valve' : 'Fire Jay: thaw the blue valve'; } return 'One holds the high plate to raise the pillar · one baits the charge into it'; }
    draw(c) {
      const t = still() ? 0 : this.t, r = ease(this.roll), shake = this.mode === 'paw' ? Math.sin(this.t * 50) * 2.5 : Math.sin(this.t * 60) * this.pain * 4, dark = '#22130d';
      c.save(); if (this.dead) c.globalAlpha = 1 - ease((this.dead - 2) / 0.9); disc(c, this.x, FLOOR - 1, 120 - (FLOOR - this.y) * 0.2, '#0008', 10); c.translate(this.x + shake, this.y); c.scale(this.dir, 1);
      const crouch = this.mode === 'crouch' ? 0.78 : this.mode === 'paw' ? 0.94 : 1; c.scale(1, crouch);
      if (r) { c.translate(0, -60 * r); c.rotate(-Math.PI * r); c.translate(0, 60 * r); }
      // legs
      c.lineCap = c.lineJoin = 'round';
      for (const [side, col, w] of [[1, '#6b3f22', 8], [0, '#b8793c', 9]]) for (let i = 0; i < 3; i++) {
        const bx = -48 + i * 44 + side * 10, ph = this.walk * 2 + i * 2.1 + side * 3.1, kick = this.mode === 'flipped' && !this.dead ? Math.sin(t * 13 + i * 2 + side) * 16 : 0, fx = bx + (i - 1) * 24 + Math.cos(ph) * (this.vx || this.mode === 'charge' ? 15 : 0) + kick + (this.mode === 'paw' && i === 2 ? Math.sin(this.t * 22) * 14 : 0), fy = -Math.max(0, Math.sin(ph)) * (this.vx ? 11 : 0) - Math.abs(kick) * 0.4;
        c.strokeStyle = dark; c.lineWidth = w + 5; c.beginPath(); c.moveTo(bx, -36); c.lineTo(bx + (i - 1) * 22, -44); c.lineTo(fx, fy - 4); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); disc(c, bx + (i - 1) * 22, -44, 6, '#ffdd9c');
      }
      // belly plate with the two valves
      c.fillStyle = '#4a2c1d'; c.strokeStyle = dark; c.lineWidth = 3; c.beginPath(); c.roundRect(-82, -46, 164, 20, 9); c.fill(); c.stroke();
      if (r > 0.4) for (const k of ['fire', 'water']) { const vx = (k === 'fire' ? -1 : 1) * 42 * -this.dir, on = this.valves[k] > 0, col = k === 'fire' ? '#ff6a2a' : '#8fdcff'; c.save(); c.translate(vx, -28); disc(c, 0, 0, 24, dark); disc(c, 0, 0, 19, on ? col : '#6e6a63'); if (on && !this.dead) { glow(c, 0, 0, 52, k === 'fire' ? 'rgba(255,110,30,.9)' : 'rgba(130,220,255,.9)'); c.strokeStyle = '#fff'; c.lineWidth = 3; c.rotate(t * 2); c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; c.moveTo(0, 0); c.lineTo(Math.cos(a) * 13, Math.sin(a) * 13); } c.stroke(); } c.restore(); }
      // shell
      const g = c.createLinearGradient(0, -122, 0, -30); g.addColorStop(0, '#ffdf9a'); g.addColorStop(0.3, '#d3893f'); g.addColorStop(0.75, '#8a4a24'); g.addColorStop(1, '#4a2517'); c.fillStyle = g; c.strokeStyle = dark; c.lineWidth = 4;
      c.beginPath(); c.moveTo(-96, -36); c.bezierCurveTo(-104, -92, -52, -122, 0, -120); c.bezierCurveTo(44, -120, 76, -92, 80, -36); c.closePath(); c.fill(); c.stroke();
      c.save(); c.clip(); c.strokeStyle = '#3b1f12'; c.lineWidth = 3; c.beginPath(); c.moveTo(-4, -124); c.quadraticCurveTo(-22, -76, -8, -30); c.moveTo(38, -120); c.quadraticCurveTo(34, -76, 44, -30); c.moveTo(-60, -112); c.quadraticCurveTo(-70, -74, -60, -30); c.stroke(); c.fillStyle = '#fff6d455'; c.beginPath(); c.ellipse(-30, -104, 46, 9, -0.18, 0, TAU); c.fill(); c.restore();
      // the works, seen through a round window
      disc(c, -36, -70, 25, dark); disc(c, -36, -70, 21, '#2a1a1c'); c.save(); c.beginPath(); c.arc(-36, -70, 21, 0, TAU); c.clip(); gear(c, -43, -66, 14, 8, t * 1.8, '#f0bd6a'); gear(c, -22, -78, 10, 7, -t * 2.5, '#c98444'); c.restore(); c.strokeStyle = '#ffdf9a'; c.lineWidth = 3; c.beginPath(); c.arc(-36, -70, 23, 0, TAU); c.stroke();
      for (const [x, y] of [[-82, -46], [-70, -84], [16, -108], [58, -88], [66, -48], [20, -46]]) { disc(c, x, y, 3.6, '#ffe7b0'); disc(c, x + 0.8, y + 0.8, 2, '#7a4522'); }
      c.strokeStyle = dark; c.lineWidth = 13; c.beginPath(); c.moveTo(-78, -86); c.lineTo(-96, -106); c.stroke(); c.strokeStyle = '#b8793c'; c.lineWidth = 8; c.stroke(); if (!this.dead && !still()) for (let i = 0; i < 3; i++) { const q = (t * (this.mode === 'paw' || this.steam ? 2.4 : 0.8) + i / 3) % 1; c.globalAlpha = (1 - q) * 0.5; disc(c, -98 - q * 34, -108 - q * 30, 5 + q * 13, '#fff1dc'); c.globalAlpha = 1; }
      // head, lens and great horns
      c.save(); c.translate(78, -54); c.rotate(this.mode === 'charge' ? 0.12 : -0.06 + this.horn * 0.1);
      for (const [o, col, dy] of [[1, '#8a5a34', -6], [0, '#e9c48a', 0]]) { const a = this.horn * 0.32; c.save(); c.translate(10, -10 + dy); c.rotate(-0.34 - a + o * 0.1); c.fillStyle = col; c.strokeStyle = dark; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, 6); c.bezierCurveTo(20, -30, 62, -42, 82, -12); c.lineTo(66, -14); c.lineTo(70, 0); c.bezierCurveTo(56, -18, 40, -14, 34, -4); c.lineTo(28, 10); c.lineTo(22, -2); c.quadraticCurveTo(12, 6, 6, 14); c.closePath(); c.fill(); c.stroke(); c.restore(); }
      { const a = this.horn * 0.3; c.save(); c.translate(10, 12); c.rotate(0.25 + a); c.fillStyle = '#d3a566'; c.strokeStyle = dark; c.lineWidth = 3; c.beginPath(); c.moveTo(-4, -8); c.quadraticCurveTo(34, -6, 54, -26); c.quadraticCurveTo(48, 10, 4, 12); c.closePath(); c.fill(); c.stroke(); c.restore(); }
      shape(c, [[-14, -26], [14, -24], [26, -4], [20, 20], [-12, 24], [-22, 0]], '#b06a32', dark, 3.5); shape(c, [[-14, -26], [14, -24], [22, -10], [-14, -10]], '#ffd99055');
      const eye = this.dead ? '#44403c' : this.mode === 'paw' || this.mode === 'charge' ? '#ff5a3c' : this.mode === 'flipped' ? '#9fd0ff' : '#ffd76b'; disc(c, 6, -5, 9.5, dark); disc(c, 6, -5, 7, eye); disc(c, 4, -8, 2.2, '#fff'); if (!this.dead) glow(c, 6, -5, 34, eye, 0.7); c.restore();
      if (this.flash > 0) glow(c, 0, -60, 170, 'rgba(255,255,255,.7)', this.flash); c.restore();
      if (this.calm && this.dazed && !this.dead && this.mode !== 'flipped') for (let i = 0; i < 4; i++) { const a = (t || 1) * 6 + i * 1.57; ArcScene.text('✦', this.x + this.dir * 86 + Math.cos(a) * 26, FLOOR - 104 + Math.sin(a) * 7, 16, '#ffe27a', { width: 3 }); }
      if (this.mode === 'flipped' && !this.dead) { ArcScene.text(Math.ceil(this.left) + 's', this.x, FLOOR - 160, 18, this.left < 2.5 ? '#ff9d85' : '#ffe9a8', { width: 4 }); for (const k of ['fire', 'water']) if (this.valves[k]) { const x = this.valve(k), y = FLOOR - 128 + (still() ? 0 : Math.sin(this.t * 8) * 4), col = k === 'fire' ? WATER : FIRE; ArcScene.text(k === 'fire' ? 'JAC' : 'JAY', x, y - 6, 13, col, { width: 4 }); shape(c, [[x - 8, y + 3], [x + 8, y + 3], [x, y + 13]], col); } }
      if (this.dead) for (let i = 0; i < 14; i++) { const q = Math.max(0, this.dead - 0.5 - i * 0.06); if (q <= 0) continue; const x = this.x + (hash(i, 3) - 0.5) * 420 * q, y = Math.min(FLOOR - 10, FLOOR - 70 - (180 + hash(i, 4) * 220) * q + 420 * q * q); gear(c, x, y, 9 + hash(i, 5) * 10, 8, q * 7, i % 2 ? '#f0bd6a' : '#c98444'); }
    }
  }
  function gear(c, x, y, r, n, a, col) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.strokeStyle = '#2a170e'; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i < n * 4; i++) { const q = i / (n * 4) * TAU, R = i % 4 < 2 ? r : r * 0.76; c.lineTo(Math.cos(q) * R, Math.sin(q) * R); } c.closePath(); c.fill(); c.stroke(); disc(c, 0, 0, r * 0.3, '#2a170e'); c.restore(); }

  /* ================= Ozmira, the Storm Serpent ================= */
  class Serpent extends Guardian {
    constructor(g) { super(g); this.head = { x: W / 2, y: -80, a: 1.57 }; this.body = Array.from({ length: 24 }, (_, i) => ({ x: W / 2, y: -80 - i * 20 })); this.mode = 'drift'; this.jaw = 0; this.charge = 0; this.want = null; this.spot = [0, 0]; }
    begin(roar) { this.mode = 'drift'; this.charge = 0; this.pads = null; this.falls = 0; this.need = this.phase === 2 ? 2 : 1; this.want = null; this.run(this.fight(roar)); }
    *fight(roar) {
      if (roar) { this.jaw = 1; Audio.tone(640, 0.9, 'sawtooth', 0.12, -420); Fx.shake(8); yield 1.4; this.jaw = 0; } else yield 1.3;
      for (;;) {
        yield* this.swoop(); yield 0.5; if (this.phase === 2) { yield* this.swoop(); yield 0.4; }
        yield* this.storm(); yield 0.7; yield* this.breath(); yield 0.6; yield* this.gather();
      }
    }
    *swoop() {
      const g = this.g, p = g.target(), d = this.head.x < W / 2 ? 1 : -1, y = clamp(p.y + 18, 150, FLOOR - 44), warn = [1.15, 0.95, 0.8][this.phase];
      this.mode = 'aim'; this.want = { x: d > 0 ? -110 : W + 110, y, v: 620 }; this.path = { d, y, t: 0, dur: warn + 0.7 }; yield 0.7; Audio.tone(300, warn, 'sawtooth', 0.09, 420); yield warn;
      this.mode = 'swoop'; Audio.noise(0.7, 0.2, 0, 2600); const x0 = d > 0 ? -110 : W + 110, dur = 1.5 - this.phase * 0.12, n = Math.round(dur / 0.02);
      for (let k = 0; k <= n; k++) { const q = k / n; this.pose(x0 + d * (W + 260) * q, y + Math.sin(q * TAU * 1.5) * 26); yield 0.02; } this.path = null; this.mode = 'drift'; this.want = null;
    }
    *storm() {
      const g = this.g, n = 4 + this.phase * 2; this.jaw = 0.6; Audio.tone(900, 0.4, 'square', 0.06, 400); yield 0.4;
      if (this.phase === 2) { const d = Math.random() < 0.5 ? 1 : -1; for (let i = 0; i < 9; i++) { g.strike(d > 0 ? 90 + i * 122 : W - 90 - i * 122, 34, 0.85, 0.22, 'sky'); yield 0.16; } }
      else for (let i = 0; i < n; i++) { g.strike(i % 2 ? rnd(80, W - 80) : g.target().x + 13, 34, 0.95 - this.phase * 0.08, 0.22, 'sky'); yield 0.36; }
      this.jaw = 0; yield 0.5;
    }
    *breath() {
      const g = this.g; this.mode = 'hold'; this.want = { x: g.target().x < W / 2 ? W - 210 : 210, y: 200, v: 420 }; yield 0.8; this.jaw = 1; Audio.tone(420, 0.5, 'triangle', 0.12, 260); yield 0.55;
      for (let r = 0; r <= (this.phase ? 1 : 0); r++) { const p = g.target(), a = Math.atan2(p.y - this.head.y, p.x - this.head.x), n = 5 + this.phase; for (let i = 0; i < n; i++) { const q = a + (i - (n - 1) / 2 + r * 0.5) * 0.26; g.shots.push({ x: this.head.x, y: this.head.y, vx: Math.cos(q) * 215, vy: Math.sin(q) * 215, g: 0, r: 11, kind: 'spark', life: 5 }); } Audio.noise(0.2, 0.16, 0, 3000); yield 0.6; }
      this.jaw = 0; this.mode = 'drift'; this.want = null;
    }
    *gather() {
      const g = this.g, spots = [[[4, 15], [27, 15]], [[23, 12], [8, 12]], [[4, 9], [27, 9]]][this.phase], flip = this.phase === 2 && this.falls % 2; this.mode = 'coil'; this.want = null; this.pads = ['fire', 'water'].map((kind, i) => { const [x, y] = spots[flip ? 1 - i : i]; return { kind, x: x * T + 18, y: (y + 1) * T, on: 0 }; }); this.charge = 0.001; this.span = 13 * g.ease; this.hold = 0; g.say(W / 2, 330, 'She gathers the storm: take the pylons!', '#cfe8ff'); Audio.tone(240, 1.2, 'sine', 0.13, 260);
      let n = 0; while (this.charge < 1) { yield 0.05; if (++n % Math.round([46, 38, 32][this.phase]) === 0) g.strike(clamp(g.target().x + 13 + rnd(-60, 60), 60, W - 60), 30, 1.0, 0.2, 'sky'); }
      this.pads = null; this.charge = 0; this.mode = 'drift'; Fx.flash('#bfe3ff', 0.4); for (let i = 0; i < 8; i++) g.strike(80 + i * 142, 40, 0.75, 0.25, 'sky'); g.say(W / 2, 330, 'The storm breaks!', '#ff9d85'); yield 1.6;
    }
    pose(x, y) { this.head.a = Math.atan2(y - this.head.y, x - this.head.x) || this.head.a; this.head.x = x; this.head.y = y; }
    update(dt) {
      this.tick(dt); const g = this.g, h = this.head, t = this.t; if (this.path) this.path.t += dt; if (this.arcs && (this.arcs.t += dt) > 0.45) this.arcs = null;
      if (this.dead) { this.dead += dt; h.y += (FLOOR - 26 - h.y) * Math.min(1, dt * 3); this.follow(dt); return; }
      const go = (x, y, v) => { const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy), s = Math.min(d, v * dt); if (d > 1) { let da = Math.atan2(dy, dx) - h.a; da = Math.atan2(Math.sin(da), Math.cos(da)); h.a += da * Math.min(1, dt * 6); h.x += dx / d * s; h.y += dy / d * s; } };
      if (this.mode === 'down') {
        this.left -= dt; this.vy = (this.vy || 0) + 1500 * dt; h.y = Math.min(FLOOR - 34, h.y + this.vy * dt); h.x += (this.fallX - h.x) * Math.min(1, dt * 4); h.a += (Math.PI * (this.fallX < W / 2 ? 1 : 0) - h.a) * Math.min(1, dt * 6);
        if (h.y >= FLOOR - 35 && !this.thud) { this.thud = true; Fx.shake(14); Audio.noise(0.4, 0.32, 0, 600); g.level.burst(h.x, FLOOR - 8, '#cfe8ff', 26, 240, true); }
        if (this.thud) for (const p of g.level.players) if (p.vy > 60 && Math.abs(p.x + 13 - h.x) < 62 && p.y + p.h > h.y - 48 && p.y + p.h < h.y + 22) {
          p.vy = -520; p.sprung = 0.5; p.onGround = false; p.inv = Math.max(p.inv, 1.2); g.stats.stomps++; this.falls++; this.hurt(h.x, h.y, '#cfe8ff');
          if (this.falls >= this.need) { this.breakPhase(h.x, h.y); return; } g.say(h.x, h.y - 80, 'Once more!', '#ffe9a8'); this.mode = 'drift'; this.run(this.fight(true)); break;
        }
        if (this.left <= 0) { this.mode = 'drift'; this.run(this.fight(true)); }
      } else if (this.mode === 'coil') {
        const a = t * 2.1; go(W / 2 + Math.cos(a) * 118, 210 + Math.sin(a) * 74, 520); this.charge = Math.min(1, this.charge + dt / this.span);
        if (this.pads) {
          for (const q of this.pads) { const p = g.level[q.kind], was = q.on; q.on = Math.abs(p.x + 13 - q.x) < 30 && Math.abs(p.y + p.h - q.y) < 6 ? 1 : 0; if (q.on && !was) Audio.tone(q.kind === 'fire' ? 520 : 660, 0.2, 'triangle', 0.14, 120); }
          this.hold = this.pads.every(q => q.on) ? this.hold + dt : 0; if (this.hold > 0.55) this.zap();
        }
      } else if (this.want) go(this.want.x, this.want.y, this.want.v);
      else if (this.mode !== 'swoop') go(W / 2 + Math.sin(t * 0.7) * 400, 150 + Math.sin(t * 1.3) * 55, 300);
      this.follow(dt);
      if (this.mode !== 'down' && this.mode !== 'coil') { g.area(h.x - 28, h.y - 24, 56, 48, h.x); if (this.mode === 'swoop') this.body.forEach((b, i) => { if (i % 2 === 0 && i < 20) g.area(b.x - 15, b.y - 15, 30, 30, b.x); }); }
    }
    follow(dt) { let px = this.head.x, py = this.head.y; const limp = this.mode === 'down' || this.dead; for (const [i, b] of this.body.entries()) { if (limp) b.y += 520 * dt; const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy) || 1, s = i ? 20 : 26; b.x = px + dx / d * s; b.y = py + dy / d * s; if (limp && b.y > FLOOR - 16) b.y = FLOOR - 16; px = b.x; py = b.y; } }
    zap() {
      const g = this.g; this.arcs = { t: 0, from: this.pads.map(q => ({ x: q.x, y: q.y - 60 })) }; this.pads = null; this.charge = 0; this.mode = 'down'; this.vy = -120; this.thud = false; this.left = 8 * g.ease; this.fallX = Math.random() < 0.5 ? 380 : W - 380; this.script = null; this.jaw = 0.5; g.shots = []; g.strikes = []; g.stats.orbs++;
      Fx.flash('#dff3ff', 0.55); Fx.shake(15); Audio.noise(0.6, 0.36, 0, 4000); Audio.tone(1200, 0.5, 'sawtooth', 0.14, -1000); this.hurt(this.head.x, this.head.y, '#e8f6ff'); g.say(W / 2, 330, 'Lightning rod! Stomp her crown', '#ffe9a8');
    }
    hint() { return this.mode === 'down' ? 'Jump on her crown!' : this.pads ? 'Each hero stands on the pylon of their colour, together' : 'Dodge the storm until she coils around the spire'; }
    draw(c) {
      const t = still() ? 0 : this.t, h = this.head, fade = this.dead ? 1 - ease((this.dead - 1.7) / 1) : 1, dark = '#121a3c', sx = Math.sin(this.t * 60) * this.pain * 3;
      if (this.path && this.mode !== 'swoop') { const q = this.path, k = clamp(q.t / q.dur, 0, 1); c.save(); c.globalAlpha = 0.25 + 0.5 * k; c.strokeStyle = '#ffd98a'; c.lineWidth = 3; c.setLineDash([16, 14]); c.lineDashOffset = still() ? 0 : -this.t * 120 * q.d; c.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, x = (q.d > 0 ? -110 : W + 110) + q.d * (W + 260) * u; c.lineTo(x, q.y + Math.sin(u * TAU * 1.5) * 26); } c.stroke(); c.globalAlpha = 0.1 + 0.16 * k; c.setLineDash([]); c.lineWidth = 60; c.stroke(); c.restore(); }
      if (this.charge > 0 && this.mode === 'coil') { glow(c, W / 2, 210, 150 + this.charge * 120, 'rgba(150,200,255,.8)', 0.4 + this.charge * 0.5); c.save(); c.strokeStyle = this.charge > 0.7 ? '#ff9d85' : '#cfe8ff'; c.lineWidth = 7; c.globalAlpha = 0.9; c.beginPath(); c.arc(W / 2, 210, 46, -1.57, -1.57 + TAU * (1 - this.charge)); c.stroke(); c.restore(); disc(c, W / 2, 210, 22 + Math.sin(t * 9) * 3, '#eef7ff'); for (let i = 0; i < 3; i++) if (!still() && Math.random() < 0.6) { const a = rnd(TAU), r = rnd(70, 130); bolt(c, W / 2, 210, W / 2 + Math.cos(a) * r, 210 + Math.sin(a) * r, '#dff1ff', 2); } }
      c.save(); c.globalAlpha = fade; c.translate(sx, 0);
      const pts = [h, ...this.body];
      // fins first, then the coil from tail to neck
      for (let i = pts.length - 1; i > 0; i--) {
        const p = pts[i], q = pts[i - 1], a = Math.atan2(q.y - p.y, q.x - p.x), k = 1 - i / pts.length, r = 7 + Math.sin(Math.min(1, k * 1.5) * 1.57) * 17; c.save(); c.translate(p.x, p.y); c.rotate(a); const up = Math.cos(a) < 0 ? 1 : -1;
        if (i % 2 === 0) shape(c, [[-8, up * r * 0.6], [-16, up * (r + 15 + Math.sin(t * 5 + i) * 3)], [8, up * r * 0.7]], i % 4 ? '#7a6cff' : '#54c8ff', dark, 1.5);
        disc(c, 0, 0, r + 2.5, dark); const g = c.createLinearGradient(0, up * r, 0, -up * r); g.addColorStop(0, '#6f7bff'); g.addColorStop(0.5, '#3a48b8'); g.addColorStop(1, '#b9ccff'); disc(c, 0, 0, r, g); c.strokeStyle = '#cfe0ff66'; c.lineWidth = 1.6; c.beginPath(); c.arc(2, 0, r * 0.62, -0.9, 0.9); c.stroke(); if (i % 3 === 0) disc(c, 0, up * r * 0.25, 3, this.charge ? '#fff' : '#8ff0ff'); c.restore();
      }
      if (!still() && !this.dead && Math.random() < 0.3 + this.charge) { const i = 2 + Math.floor(rnd(18)), a = pts[i], b = pts[i + 3]; bolt(c, a.x, a.y, b.x, b.y, '#e6f5ff', 1.8); }
      const tail = pts[pts.length - 1]; shape(c, [[tail.x, tail.y - 5], [tail.x - 20, tail.y - 14], [tail.x - 8, tail.y], [tail.x - 20, tail.y + 14], [tail.x, tail.y + 5]], '#54c8ff', dark, 1.5);
      // head
      c.save(); c.translate(h.x, h.y); const back = Math.cos(h.a) < 0; c.rotate(h.a); if (back) c.scale(1, -1); const j = this.jaw * 0.4 + 0.06;
      c.strokeStyle = '#8ff0ff'; c.lineWidth = 2.5; c.lineCap = 'round'; for (const [y, o] of [[6, 0], [-4, 1.4]]) { c.beginPath(); c.moveTo(26, y); c.bezierCurveTo(10, y + 26, -20, y + 18 + Math.sin(t * 4 + o) * 9, -44, y + 30 + Math.sin(t * 5 + o) * 11); c.stroke(); }
      c.save(); c.rotate(j); shape(c, [[-10, 8], [36, 8], [46, 12], [32, 21], [-6, 21]], '#5a68d8', dark, 2.5); for (let i = 0; i < 4; i++) shape(c, [[10 + i * 8, 9], [14 + i * 8, 1], [17 + i * 8, 9]], '#fff'); c.restore(); if (this.jaw > 0.3) glow(c, 34, 8, 46, 'rgba(200,235,255,.95)', this.jaw);
      for (const [dx, dy, l, col] of [[-14, -14, 44, '#c9b8ff'], [-4, -19, 58, '#efe6ff']]) shape(c, [[dx, dy], [dx - l * 0.6, dy - l * 0.46], [dx - l, dy - l * 0.34], [dx - l * 0.5, dy - 4], [dx - 9, dy + 9]], col, dark, 2.5);
      c.save(); c.rotate(-j * 0.4); const hg = c.createLinearGradient(0, -26, 0, 12); hg.addColorStop(0, '#8c98ff'); hg.addColorStop(1, '#3a48b8'); shape(c, [[-26, -14], [-4, -25], [20, -20], [44, -7], [54, 1], [48, 9], [8, 11], [-24, 14]], hg, dark, 3); shape(c, [[-4, -25], [20, -20], [40, -8], [6, -13]], '#ffffff3d'); disc(c, 45, -2, 2.2, dark);
      shape(c, [[-6, -24], [2, -42], [10, -23], [2, -15]], this.mode === 'down' ? '#ffd76b' : '#bdf3ff', dark, 2); if (this.mode === 'down') glow(c, 2, -28, 44, 'rgba(255,215,107,.9)');
      if (this.pain > 0.5 || this.dead) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(10, -14); c.lineTo(22, -6); c.moveTo(22, -14); c.lineTo(10, -6); c.stroke(); } else { shape(c, [[8, -13], [25, -10], [22, -3], [10, -4]], '#0b1030'); disc(c, 18, -8, 4.4, this.mode === 'down' ? '#8fa0c8' : '#ffe27a', 3.6); c.fillStyle = '#1a1030'; c.fillRect(17.4, -11.4, 1.8, 6.6); if (this.mode !== 'down') glow(c, 18, -8, 24, '#ffe27a', 0.7); } c.restore(); c.restore();
      if (this.flash > 0) glow(c, h.x, h.y, 130, 'rgba(255,255,255,.8)', this.flash); c.restore();
      if (this.mode === 'down' && this.thud && !this.dead) g_arrow(c, h.x, h.y - 56, this.left);
      if (this.arcs) for (const q of this.arcs.from) { bolt(c, q.x, q.y, h.x, h.y, '#fff', 6); bolt(c, q.x, q.y, h.x, h.y, '#9fd8ff', 3); }
    }
    // Pylons stand behind the heroes.
    under(c) {
      for (const q of this.pads || []) { const col = q.kind === 'fire' ? FIRE : WATER, t = still() ? 0 : this.t; c.save(); c.translate(q.x, q.y); glow(c, 0, -50, 80, q.kind === 'fire' ? 'rgba(255,140,60,.8)' : 'rgba(100,200,255,.8)', q.on ? 1 : 0.45 + Math.sin(t * 6) * 0.15); shape(c, [[-22, 0], [-14, -12], [14, -12], [22, 0]], '#1b2648', col, 2.5); shape(c, [[-8, -12], [-5, -84], [5, -84], [8, -12]], '#2a3768', col, 2); shape(c, [[0, -118], [11, -100], [0, -82], [-11, -100]], q.on ? '#fff' : col, '#0b1030', 2); c.strokeStyle = col; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(0, -30 - i * 17, 13 - i * 2, 4, 0, 0, TAU); c.stroke(); } if (!q.on) ArcScene.text(q.kind === 'fire' ? 'JAY' : 'JAC', 0, -134, 14, col, { width: 4 }); c.restore(); }
    }
  }
  function bolt(c, x0, y0, x1, y1, color, w) { const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 34)), a = Math.atan2(y1 - y0, x1 - x0) + 1.57; c.save(); c.strokeStyle = color; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x0, y0); for (let i = 1; i < n; i++) { const k = i / n, o = still() ? (i % 2 ? 9 : -9) : rnd(-14, 14); c.lineTo(x0 + (x1 - x0) * k + Math.cos(a) * o, y0 + (y1 - y0) * k + Math.sin(a) * o); } c.lineTo(x1, y1); c.stroke(); c.restore(); }

  const STAGES = [
    { boss: Golem, name: 'Gulgrum', epithet: 'The Mire Golem', accent: '#b6ef7a', scene: { season: 3, realm: 0, mirror: true, fire: [3, 18], water: [28, 18], blocks: [[2, 16, 5], [7, 13, 3]] } },
    { boss: Beetle, name: 'Brasshorn', epithet: 'The Clockwork Stag', accent: '#ffcf8a', scene: { season: 2, realm: 1, mirror: true, fire: [5, 18], water: [7, 18], blocks: [[1, 16, 2, 3], [4, 13, 7]], center: [[13, 11, 6]], ents: [{ t: 'plat', x: 15, y: 19, w: 2, h: 2, to: { x: 15, y: 17 }, id: 'P', speed: 260 }, { t: 'button', x: 15, y: 10, id: 'P' }, { t: 'button', x: 16, y: 10, id: 'P' }] } },
    { boss: Serpent, name: 'Ozmira', epithet: 'The Storm Serpent', accent: '#bcd2ff', scene: { season: 3, realm: 3, mirror: true, fire: [10, 18], water: [21, 18], blocks: [[2, 16, 5], [7, 13, 4], [2, 10, 5]], center: [[14, 16, 4]] } }
  ];

  /* ================= the gauntlet ================= */
  class Siege {
    constructor(opts) {
      this.opts = opts; this.solo = opts.players === 'solo'; this.ease = this.solo ? 1.45 : 1; this.time = 0; this.sparks = SPARKS; this.used = 0; this.stats = { hits: 0, orbs: 0, stomps: 0, flips: 0 }; this.stage = opts.stage || 0; this.splits = []; this.open();
    }
    destroy() { this.shots = this.waves = this.strikes = this.orbs = this.puddles = []; this.boss = null; }
    open() {
      const s = STAGES[this.stage]; this.info = s; this.level = ArcScene.level({ ...s.scene, name: s.name }); this.nav = null; this.clear(); this.hearts = HEARTS; this.rings = []; this.banner = null; this.state = 'intro'; this.t = 0; this.split = 0;
      for (const p of this.level.players) { p.inv = 0; p.bubble = 0; p.controls = () => this.state === 'fight' || this.state === 'won' ? Player.prototype.controls.call(p) : { l: 0, r: 0, j: 0, jp: 0 }; }
      this.boss = new s.boss(this);
    }
    clear() { this.shots = []; this.waves = []; this.strikes = []; this.puddles = []; this.orbs = []; this.marks = []; this.lane = null; }
    // The idle hero in solo play waits inside a bubble: nothing hurts them and nothing targets them.
    idle(p) { return this.solo && Game.active !== p.kind; }
    target() { const { fire, water } = this.level; if (this.solo) return Game.active === 'fire' ? fire : water; if (this.boss instanceof Beetle) return fire.y > water.y ? fire : water; this.turn = !this.turn; return this.turn ? fire : water; }
    // Surface under a hero, so a warning is painted where the blow will land.
    ground(p) { const tx = Math.floor((p.x + 13) / T); for (let ty = Math.floor((p.y + p.h - 2) / T); ty < ROWS; ty++) if (this.level.solid(tx, ty)) return ty * T; return FLOOR; }
    say(x, y, text, color) { ArcScene.pop(this.level, x, y, text, color); }
    ring(x, y, c, r) { this.rings.push({ x, y, c, r, t: 0 }); }
    mark(x, y, r, dur, color) { this.marks.push({ x, y, r, dur, color, t: 0 }); }
    strike(x, w, warn, live, kind) { this.strikes.push({ x: clamp(x, 50, W - 50), w, warn, live, kind, t: 0 }); }
    orb(kind, x, y) { this.orbs.push({ kind, x, y, t: 0, fly: 0 }); Audio.tone(kind === 'fire' ? 620 : 760, 0.18, 'sine', 0.12, 240); }
    heal(n) { const was = this.hearts; this.hearts = Math.min(HEARTS, this.hearts + n); if (this.hearts > was) this.say(W / 2, 120, 'Hearts restored', '#ffb3c4'); }
    area(x, y, w, h, from) { const r = { x, y, w, h }; for (const p of this.level.players) if (overlap({ x: p.x + 4, y: p.y + 5, w: p.w - 8, h: p.h - 7 }, r)) this.hit(p, from); }
    hit(p, from) {
      if (this.state !== 'fight' || p.inv > 0 || this.idle(p)) return;
      p.inv = 1.9; this.hearts--; this.stats.hits++; p.vx = Math.sign(p.x + 13 - from || 1) * 260; p.vy = -330; p.sprung = 0.25; p.onGround = false; p.cannonLock = 0.3; p.vcap = 260; Fx.shake(9); Fx.flash('#ff4a4a', 0.22); Audio.die(p.kind === 'fire'); this.level.burst(p.x + 13, p.y + 20, p.kind === 'fire' ? FIRE : WATER, 22, 220, true); this.hurtT = 0.5;
      if (this.hearts <= 0) this.fall();
    }
    fall() {
      this.state = 'down'; this.t = 0; for (const p of this.level.players) { p.dead = true; this.level.burst(p.x + 13, p.y + 20, p.kind === 'fire' ? FIRE : WATER, 30, 260, true); } Audio.tone(300, 0.9, 'sawtooth', 0.14, -220);
    }
    revive() {
      if (this.sparks <= 0) { this.state = 'lost'; Arcade.finish({ title: this.info.name + ' stands', scoreText: 'Phase ' + ['I', 'II', 'III'][this.boss.phase], tone: 'fire', lines: [['Guardians felled', this.stage + ' / 3'], ['Time', fmtTime(this.time)], ['Hits taken', this.stats.hits]] }); return; }
      this.sparks--; this.used++; this.hearts = HEARTS; this.clear(); const s = this.info.scene;
      for (const p of this.level.players) { const [x, y] = s[p.kind]; Object.assign(p, { dead: false, x: x * T + 5, y: (y + 1) * T - PH, vx: 0, vy: 0, inv: 2.5, sprung: 0, cannonLock: 0 }); this.ring(p.x + 13, p.y + 20, '#fff3c4', 70); }
      const phase = this.boss.phase; this.boss = new this.info.boss(this); this.boss.phase = phase; this.boss.begin(true); this.state = 'fight'; this.banner = { text: 'Back to phase ' + ['I', 'II', 'III'][phase], t: 0 }; Audio.gem(true);
    }
    slain() { this.state = 'won'; this.t = 0; this.clear(); this.splits.push(this.split); Audio.win(); this.banner = { text: this.info.name + ' is felled!', t: 0, long: true }; for (const p of this.level.players) p.inv = 9; }
    update(dt) {
      this.t += dt; const lv = this.level; if (this.hurtT > 0) this.hurtT -= dt;
      if (this.state === 'intro') { if (this.t > 2.8 || (this.t > 0.6 && (Input.pressed.ArrowUp || Input.pressed.KeyW))) { this.state = 'fight'; this.boss.begin(false); } }
      else if (this.state === 'fight') { this.time += dt; this.split += dt; }
      else if (this.state === 'down') { if (this.t > 1.5) this.revive(); }
      else if (this.state === 'won') {
        const b = this.boss; if (Math.random() < dt * 9) { const x = (b.head ? b.head.x : b.x) + rnd(-120, 120), y = rnd(480, 660); lv.burst(x, y, '#ffe49e', 14, 220, true); this.ring(x, y, '#fff3c4', 60); Audio.noise(0.15, 0.12, 0, 900); Fx.shake(5); }
        if (this.t > 3.4 && !this.moved) { this.moved = true; if (this.stage < 2) { this.stage++; this.open(); this.moved = false; } else this.victory(); }
      }
      if (this.solo && this.lastActive !== Game.active) { if (this.lastActive) { const p = lv[Game.active]; p.inv = Math.max(p.inv, 0.7); this.ring(p.x + 13, p.y + 22, Game.active === 'fire' ? FIRE : WATER, 46); } this.lastActive = Game.active; }
      for (const p of lv.players) { p.inv = Math.max(0, p.inv - dt); p.bubble += ((this.idle(p) ? 1 : 0) - p.bubble) * Math.min(1, dt * 10); }
      lv.update(dt); if (this.boss && this.state !== 'intro' && this.state !== 'lost' && this.state !== 'down') this.boss.update(dt); else if (this.boss) { this.boss.t += dt; if (this.state === 'intro' && this.boss.follow) { this.boss.head.y += (170 - this.boss.head.y) * dt * 1.6; this.boss.head.x = W / 2 + Math.sin(this.t * 1.6) * 200; this.boss.head.a = Math.cos(this.t * 1.6) > 0 ? 0.2 : 2.9; this.boss.follow(dt); } }
      if (this.level === lv) this.things(dt);
    }
    victory() {
      const extra = this.used * PENALTY, total = this.time + extra, full = !this.opts.stage; Fx.flash('#fff3c4', 0.4);
      Arcade.finish({ title: 'Guardians felled!', tone: 'gold', score: full ? Math.round(total * 10) / 10 : undefined, scoreText: fmtTime(total), lines: [...this.splits.map((s, i) => [STAGES[i + (this.opts.stage || 0)].name, fmtTime(s)]), ['Hits taken', this.stats.hits], ...(extra ? [['Revivals', '+' + extra + 's']] : [])] });
    }
    things(dt) {
      const lv = this.level, fight = this.state === 'fight';
      for (const s of this.shots) {
        s.t = (s.t || 0) + dt; s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; const tx = Math.floor(s.x / T), ty = Math.floor((s.y + (s.vy > 0 ? s.r * 0.6 : 0)) / T);
        if (s.y > 0 && lv.solid(tx, ty)) {
          if (s.kind === 'gear') { if (s.vy > 0 && !lv.solid(tx, ty - 1)) { s.y = ty * T - s.r * 0.6; s.vy = -Math.min(420, Math.abs(s.vy) * s.bounce); if (Math.abs(s.vy) < 150) s.vy = -260; Audio.tone(900, 0.04, 'square', 0.03); } else { s.vx *= -1; s.x += s.vx * dt * 2; } }
          else { s.dead = true; if (s.kind === 'goo') { lv.burst(s.x, s.y, '#b6ef7a', 12, 130); Audio.noise(0.1, 0.1, 0, 700); if (s.vy > 0 && !lv.solid(tx, ty - 1)) this.puddles.push({ x: s.x, y: ty * T, w: 40, t: 0, life: 2.6 }); } else lv.burst(s.x, s.y, '#cfe8ff', 8, 120, true); }
        }
        if (s.t > s.life || s.x < -60 || s.x > W + 60 || s.y < -200) s.dead = true;
        if (!s.dead && fight) this.area(s.x - s.r * 0.7, s.y - s.r * 0.7, s.r * 1.4, s.r * 1.4, s.x);
      }
      this.shots = this.shots.filter(s => !s.dead);
      for (const w of this.waves) { w.x += w.d * w.v * dt; if (w.x < T || w.x > W - T || lv.solid(Math.floor(w.x / T), 18)) w.dead = true; else if (fight) this.area(w.x - 11, FLOOR - 30, 22, 30, w.x - w.d * 20); } this.waves = this.waves.filter(w => !w.dead);
      for (const s of this.strikes) { const was = s.t; s.t += dt; if (was < s.warn && s.t >= s.warn) { Fx.shake(s.kind === 'sky' ? 5 : 6); Audio.noise(0.18, 0.2, 0, s.kind === 'sky' ? 4000 : 700); lv.burst(s.x, FLOOR - 6, s.kind === 'sky' ? '#dff1ff' : '#ffcf8a', 12, 180, true); } if (s.t >= s.warn && s.t < s.warn + s.live && fight) { if (s.kind === 'sky') this.area(s.x - s.w / 2, 36, s.w, FLOOR - 36, s.x); else this.area(s.x - 20, FLOOR - 40, 40, 40, s.x); } } this.strikes = this.strikes.filter(s => s.t < s.warn + s.live + 0.15);
      for (const q of this.puddles) { q.t += dt; if (fight && q.t < q.life - 0.3) this.area(q.x - q.w / 2 + 6, q.y - 9, q.w - 12, 9, q.x); } this.puddles = this.puddles.filter(q => q.t < q.life);
      for (const m of this.marks) m.t += dt; this.marks = this.marks.filter(m => m.t < m.dur); if (this.lane) { this.lane.t += dt; if (this.lane.t > this.lane.dur) this.lane = null; }
      for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < 0.55); if (this.banner) { this.banner.t += dt; if (this.banner.t > (this.banner.long ? 3.2 : 1.7)) this.banner = null; }
      for (const o of this.orbs) {
        o.t += dt;
        if (o.fly) { o.fly += dt; const q = Math.min(1, o.fly / 0.55), to = this.boss.aimAt(); o.x = lerp(o.x0, to.x, q); o.y = lerp(o.y0, to.y, q) - Math.sin(q * Math.PI) * 90; if (Math.random() < 0.7) lv.particles.push({ x: o.x, y: o.y, vx: rnd(-20, 20), vy: rnd(-20, 20), life: 0.4, t: 0, r: 4, color: o.kind === 'fire' ? FIRE : WATER, glow: true, g: 0 }); if (q >= 1) { o.dead = true; this.boss.struck(o.kind); } continue; }
        for (const p of lv.players) if (!p.dead && Math.hypot(p.x + 13 - o.x, p.y + 23 - o.y) < 36) {
          if (p.kind === o.kind) { o.fly = 0.001; o.x0 = o.x; o.y0 = o.y; this.stats.orbs++; Audio.gem(p.kind === 'fire'); this.ring(o.x, o.y, o.kind === 'fire' ? FIRE : WATER, 50); break; }
          else if (!(o.no > this.time)) { o.no = this.time + 1.6; this.say(o.x, o.y - 30, o.kind === 'fire' ? 'Only Jay can strike this' : 'Only Jac can strike this', '#fff'); }
        }
      }
      this.orbs = this.orbs.filter(o => !o.dead);
    }
    hud() { return { left: `${this.info.name} · ${this.stage + 1}/3`, center: '', right: fmtTime(this.time) + (this.solo ? ' · ' + (Game.active === 'fire' ? 'Jay' : 'Jac') : '') }; }

    /* ---------------- drawing ---------------- */
    draw(c, dt) {
      const lv = this.level, t = still() ? 0 : Render.t, b = this.boss; ArcScene.backdrop(lv, b instanceof Beetle ? 0.16 : 0.42);
      const behind = b instanceof Golem; if (behind) b.draw(c);
      ArcScene.terrain(lv); this.plate(c, lv, t); if (b.under) b.under(c);
      if (this.lane) { const k = this.lane.t / this.lane.dur, a = 0.18 + 0.4 * k * (Math.floor(k * 12) % 2 ? 1 : 0.6), from = this.lane.from; c.save(); c.globalAlpha = a; c.fillStyle = '#ff7a4d'; const x0 = from === undefined ? T : this.lane.d > 0 ? from : 3 * T, x1 = from === undefined ? W - T : this.lane.d > 0 ? 29 * T : from; c.fillRect(x0, FLOOR - 60, x1 - x0, 60); c.globalAlpha = a + 0.25; for (let x = x0 + 20; x < x1 - 10; x += 56) { const o = still() ? 0 : (t * 130) % 56, q = this.lane.d > 0 ? x + o : x1 - (x - x0) - o; if (q < x0 + 14 || q > x1 - 14) continue; shape(c, [[q - 9 * this.lane.d, FLOOR - 46], [q + 11 * this.lane.d, FLOOR - 30], [q - 9 * this.lane.d, FLOOR - 14]], '#ffe0a8'); } c.restore(); }
      for (const m of this.marks) { const k = m.t / m.dur; c.save(); c.globalAlpha = 0.35 + 0.5 * k; c.strokeStyle = m.color; c.lineWidth = 3; c.beginPath(); c.ellipse(m.x, m.y - 3, m.r, m.r * 0.17 + 3, 0, 0, TAU); c.stroke(); c.globalAlpha *= 0.6; disc(c, m.x, m.y - 3, m.r * k, m.color, (m.r * 0.17 + 3) * k); c.restore(); }
      for (const q of this.puddles) { const k = Math.min(1, q.t * 6, (q.life - q.t) * 3); disc(c, q.x, q.y - 2, q.w / 2 * k, '#3f7f3a', 7 * k); disc(c, q.x, q.y - 4, q.w / 2.4 * k, '#b6ef7a', 5 * k); disc(c, q.x - 6, q.y - 5 - Math.abs(Math.sin(t * 5 + q.x)) * 4, 3 * k, '#e8ffc0'); }
      if (!behind) b.draw(c);
      for (const w of this.waves) { c.save(); c.translate(w.x, FLOOR); c.scale(w.d, 1); shape(c, [[-26, 0], [-12, -16], [2, -34], [14, -26], [10, -12], [18, 0]], '#eaffc9', '#4d7a35', 2); shape(c, [[-16, 0], [-4, -12], [6, -24], [10, 0]], '#fff'); glow(c, 0, -14, 40, 'rgba(210,255,150,.6)'); c.restore(); }
      for (const s of this.shots) this.shot(c, s, t); for (const s of this.strikes) this.bolt(c, s, t); for (const o of this.orbs) this.drawOrb(c, o, t);
      for (const p of lv.players) this.hero(c, p, t);
      for (const r of this.rings) { const k = r.t / 0.55; c.save(); c.globalAlpha = 1 - k; c.strokeStyle = r.c; c.lineWidth = 5 * (1 - k) + 1; c.beginPath(); c.arc(r.x, r.y, 8 + r.r * (1 - (1 - k) ** 3), 0, TAU); c.stroke(); c.restore(); }
      Render.particles(lv); this.overlay(c, t);
    }
    plate(c, lv, t) {
      if (!lv.buttons.length) return; c.save(); c.beginPath(); c.rect(0, 0, W, FLOOR); c.clip(); Render.platforms(lv); c.restore(); const on = lv.buttons.some(q => q.pressed), x = lv.buttons[0].x, y = lv.buttons[0].y + T, w = T * lv.buttons.length;
      c.save(); glow(c, x + w / 2, y - 6, 60, on ? 'rgba(150,255,190,.8)' : 'rgba(255,205,120,.7)', on ? 1 : 0.5 + Math.sin(t * 5) * 0.2); c.fillStyle = on ? '#a2ffd2' : '#ffcf8a'; c.strokeStyle = '#2a170e'; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 4, y - (on ? 4 : 9), w - 8, on ? 4 : 9, 3); c.fill(); c.stroke(); if (!on) ArcScene.text('HOLD', x + w / 2, y - 24, 13, '#ffe9a8', { width: 4 });
      const p = lv.plats[0], px = p.x + p.w / 2; if (p.y > FLOOR - 6) { c.strokeStyle = '#ffcf8a99'; c.setLineDash([6, 6]); c.lineWidth = 2; c.strokeRect(p.x, FLOOR - 72, p.w, 70); c.setLineDash([]); } else glow(c, px, p.y + 40, 90, 'rgba(255,205,120,.5)'); c.restore();
    }
    shot(c, s, t) {
      if (s.kind === 'gear') { glow(c, s.x, s.y, 34, 'rgba(255,150,70,.5)'); gear(c, s.x, s.y, s.r + 2, 8, (s.t * 9) * Math.sign(s.vx), '#ffcf8a'); }
      else if (s.kind === 'goo') { c.save(); c.translate(s.x, s.y); c.rotate(Math.atan2(s.vy, s.vx)); disc(c, -8, 0, 13, '#2f6a2a', 9); disc(c, 0, 0, 14, '#2f6a2a'); disc(c, 0, 0, 11.5, '#b6ef7a'); disc(c, 3, -4, 3.5, '#f3ffdc'); c.restore(); }
      else { glow(c, s.x, s.y, 36, 'rgba(150,200,255,.9)'); disc(c, s.x, s.y, 9, '#eef7ff'); c.strokeStyle = '#8fd0ff'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = t * 9 + i * 2.1; c.beginPath(); c.moveTo(s.x + Math.cos(a) * 6, s.y + Math.sin(a) * 6); c.lineTo(s.x + Math.cos(a + 0.5) * 12, s.y + Math.sin(a + 0.5) * 12); c.lineTo(s.x + Math.cos(a) * 17, s.y + Math.sin(a) * 17); c.stroke(); } }
    }
    bolt(c, s, t) {
      const k = Math.min(1, s.t / s.warn), live = s.t >= s.warn, sky = s.kind === 'sky', col = sky ? '#bfe3ff' : '#ffcf8a'; c.save();
      if (!live) { c.globalAlpha = 0.14 + 0.3 * k; c.fillStyle = col; const w = s.w * (1.4 - 0.4 * k); if (sky) c.fillRect(s.x - w / 2, 36, w, FLOOR - 36); c.globalAlpha = 0.5 + 0.5 * k; c.strokeStyle = col; c.lineWidth = 2; c.setLineDash([8, 8]); if (sky) { c.beginPath(); c.moveTo(s.x, 36); c.lineTo(s.x, FLOOR); c.stroke(); } c.setLineDash([]); c.beginPath(); c.ellipse(s.x, FLOOR - 3, 30 * k + 4, 7 * k + 2, 0, 0, TAU); c.stroke(); if (!sky) { const y = 36 + (FLOOR - 60) * k * k * k; gear(c, s.x, y, 19, 9, t * 6, '#c98444'); } }
      else { const f = 1 - (s.t - s.warn) / (s.live + 0.15); c.globalAlpha = f; if (sky) { glow(c, s.x, FLOOR - 20, 120, 'rgba(190,225,255,.9)'); c.fillStyle = '#dff1ff'; c.fillRect(s.x - s.w * 0.3 * f, 36, s.w * 0.6 * f, FLOOR - 36); bolt(c, s.x, 36, s.x, FLOOR, '#fff', 5); bolt(c, s.x, 36, s.x, FLOOR, '#8fc8ff', 2.5); } else gear(c, s.x, FLOOR - 16, 19, 9, 1, '#c98444'); } c.restore();
    }
    drawOrb(c, o, t) {
      const fire = o.kind === 'fire', y = o.y + (o.fly ? 0 : Math.sin(t * 3) * 4), s = Math.min(1, o.t * 4) * (o.fly ? 1.25 : 1); c.save(); c.translate(o.x, y); c.scale(s, s); glow(c, 0, 0, 62, fire ? 'rgba(255,140,50,.9)' : 'rgba(90,190,255,.9)'); disc(c, 0, 0, 17, fire ? '#a92c12' : '#155aa8'); const g = c.createRadialGradient(-4, -6, 1, 0, 0, 15); g.addColorStop(0, '#fff'); g.addColorStop(0.4, fire ? '#ffd27a' : '#c4f5ff'); g.addColorStop(1, fire ? '#f4601f' : '#2aa6f2'); disc(c, 0, 0, 14.5, g);
      c.strokeStyle = fire ? '#ffd27a' : '#c4f5ff'; c.lineWidth = 2; for (let i = 0; i < 2; i++) { c.beginPath(); c.ellipse(0, 0, 24, 8, t * 1.5 + i * 1.57, 0, TAU); c.stroke(); } c.restore(); if (!o.fly) ArcScene.text(fire ? 'JAY' : 'JAC', o.x, y - 34, 13, fire ? FIRE : WATER, { width: 4 });
    }
    hero(c, p, t) {
      c.save(); if (p.inv > 0 && this.state === 'fight' && Math.floor(p.inv * 12) % 2) c.globalAlpha = 0.45; if (this.idle(p)) c.globalAlpha *= 0.9; Render.player(this.level, p); c.restore();
      if (p.bubble > 0.05 && !p.dead) { const x = p.x + 13, y = p.y + 20, r = 36 * p.bubble; c.save(); const g = c.createRadialGradient(x, y, r * 0.5, x, y, r); g.addColorStop(0, '#ffffff00'); g.addColorStop(1, '#cfeaff66'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = '#e6f5ffcc'; c.lineWidth = 2; c.stroke(); c.beginPath(); c.arc(x, y, r * 0.82, 3.6, 4.4); c.stroke(); c.restore(); }
    }
    overlay(c, t) {
      const font = 'Cinzel, Georgia, serif', b = this.boss;
      if (this.state === 'fight') { const a = this.hurtT > 0 ? this.hurtT : this.hearts === 1 ? 0.24 + Math.sin(t * 6) * 0.1 : 0; if (a) ArcScene.edge('#dc1e32', a); }
      // boss vitality: three phases, the current one drains with progress
      const bw = 330, x = W / 2 - bw / 2, y = 13; c.save(); c.fillStyle = '#071320e0'; c.beginPath(); c.roundRect(x - 6, y - 6, bw + 12, 22, 11); c.fill(); for (let i = 0; i < 3; i++) { const left = this.state === 'won' || i < b.phase ? 0 : 1, sx = x + i * (bw / 3 + 2), w = bw / 3 - 4; c.fillStyle = '#2b3546'; c.beginPath(); c.roundRect(sx, y, w, 10, 5); c.fill(); if (left) { c.fillStyle = this.info.accent; c.beginPath(); c.roundRect(sx, y, w, 10, 5); c.fill(); c.fillStyle = '#ffffff55'; c.fillRect(sx + 4, y + 2, w - 8, 2); } } c.restore();
      // hearts and sparks
      const hx = W / 2 - (HEARTS * 25 + 24 + SPARKS * 20) / 2; for (let i = 0; i < HEARTS; i++) heart(c, hx + i * 25 + 10, 50, i < this.hearts); for (let i = 0; i < SPARKS; i++) ArcScene.text('✦', hx + HEARTS * 25 + 26 + i * 20, 51, 19, i < this.sparks ? '#ffd76b' : '#3b4660', { width: 3 });
      if (this.state === 'fight') { const hint = b.hint(); c.save(); c.font = '800 15px Nunito, sans-serif'; const w = c.measureText(hint).width + 34; c.fillStyle = '#071320dd'; c.strokeStyle = this.info.accent + '88'; c.lineWidth = 1.2; c.beginPath(); c.roundRect(W / 2 - w / 2, H - 31, w, 26, 13); c.fill(); c.stroke(); c.restore(); ArcScene.text(hint, W / 2, H - 17, 15, '#eaf4f4', { width: 0, weight: 800 }); }
      if (this.banner) { const q = this.banner, k = Math.min(1, q.t * 5, ((q.long ? 3.2 : 1.7) - q.t) * 4); ArcScene.text(q.text, W / 2, 250, 54 * (0.8 + 0.2 * Math.max(0, k)), '#fff3c4', { font, width: 10, alpha: Math.max(0, k) }); }
      if (this.state === 'intro') { const k = Math.min(1, this.t * 4, (2.8 - this.t) * 5), a = Math.max(0, k); c.save(); c.globalAlpha = a; c.fillStyle = '#050b14'; c.fillRect(0, 0, W, 70); c.fillRect(0, H - 150, W, 150); c.fillStyle = this.info.accent; c.fillRect(0, H - 152, W, 2.5); c.restore(); ArcScene.text(this.info.name, W / 2, H - 98, 58, this.info.accent, { font, width: 8, alpha: a }); ArcScene.text(this.info.epithet, W / 2, H - 50, 21, '#eaf4f4', { width: 4, alpha: a }); ArcScene.text(this.solo ? 'Shift swaps heroes. The one you leave waits safely in a bubble.' : 'Jay: arrow keys   ·   Jac: A W D', W / 2, H - 22, 14, '#a9bcc4', { width: 0, alpha: a }); }
      if (this.state === 'down') { c.fillStyle = `rgba(5,10,20,${Math.min(0.6, this.t)})`; c.fillRect(0, 0, W, H); ArcScene.text(this.sparks > 0 ? 'A spark remains' : 'The light goes out', W / 2, 330, 46, '#ffd76b', { font, width: 8 }); }
    }
  }
  function heart(c, x, y, on) { c.save(); c.translate(x, y); c.beginPath(); c.moveTo(0, 8); c.bezierCurveTo(-14, -2, -8, -12, 0, -5); c.bezierCurveTo(8, -12, 14, -2, 0, 8); c.fillStyle = on ? '#ff5b74' : '#26324a'; c.strokeStyle = '#071320'; c.lineWidth = 3; c.stroke(); c.fill(); if (on) disc(c, -3.5, -3, 2, '#ffd3da'); c.restore(); }

  Arcade.register({
    id: 'guardians', name: 'Guardians', icon: '🗿', accent: '#b6ef7a', better: 'low', format: v => fmtTime(v),
    tagline: 'Three ancient guardians, three phases each, one clock. Read the warning, dodge, then use both elements to break them.',
    players: [{ id: 'coop', label: 'Co-op' }, { id: 'solo', label: 'Solo' }],
    create: opts => new Siege(opts)
  });
  window.ArcGuardians = { STAGES };
})();
