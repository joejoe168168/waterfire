'use strict';
/* =========================================================================
   Season 4 — The Storm Crown: how the rooms look. Rules live in season4-mechanics.js.
   Everything here reads the level and draws; nothing here changes it.
   ========================================================================= */
const paintedS4 = ['s4-thornwood.webp', 's4-cistern.webp', 's4-steamworks.webp', 's4-crown.webp'].map(painting);

{
  const S = 4, TAU = Math.PI * 2;
  const still = () => motionPreference.matches;
  const clock = () => still() ? 0 : Render.t;
  const oval = (g, x, y, rx, ry, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
  const bloom = (x, y, r, rgb, a) => {
    const g = ctx.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  // Sprites that never change are drawn once at the canvas scale.
  const stamps = new Map();
  const stamp = (key, w, h, draw) => {
    const id = key + '@' + DPR;
    if (!stamps.has(id)) {
      const c = document.createElement('canvas'); c.width = Math.ceil(w * DPR); c.height = Math.ceil(h * DPR);
      const g = c.getContext('2d'); g.scale(DPR, DPR); g.lineCap = g.lineJoin = 'round'; draw(g); stamps.set(id, c);
    }
    return stamps.get(id);
  };
  const put = (c, x, y, w, h) => ctx.drawImage(c, x, y, w, h);
  // Later seasons may use these things in their rooms too: what matters is that the room has them.
  const storm = pass => function (level) { if (level.season === S || level.stormy) pass.call(this, level); };

  /* ---- backdrop: painted realm, darkened where the play happens ---- */
  const backdrop = Render.backdrop;
  Render.backdrop = function (level) {
    if (level.season !== S) return backdrop.call(this, level);
    const key = S + ':' + level.index;
    for (const im of paintedS4) im.fetch();
    if (this.bgLevel !== key || !this.bgCache || this.bgDef !== level.def) {
      this.bgDef = level.def;
      const realm = Math.min(3, Math.floor(level.index / 5)), art = paintedS4[realm];
      const c = document.createElement('canvas'); c.width = W * DPR; c.height = H * DPR;
      const g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0);
      g.fillStyle = ['#1b2c2c', '#0c2f3b', '#2a1b1b', '#16123a'][realm]; g.fillRect(0, 0, W, H);
      if (art.complete && art.naturalWidth) g.drawImage(art, 0, 0, W, H);
      g.fillStyle = ['rgba(6,18,20,.42)', 'rgba(2,20,30,.40)', 'rgba(16,8,10,.42)', 'rgba(8,5,28,.36)'][realm]; g.fillRect(0, 0, W, H);
      // contact shade: ledges sit in the room instead of floating on a poster
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (level.solid(x, y)) continue;
        const shade = (x0, y0, x1, y1, a, rx, ry, rw, rh) => { const s = g.createLinearGradient(x0, y0, x1, y1); s.addColorStop(0, `rgba(0,0,0,${a})`); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(rx, ry, rw, rh); };
        const px = x * T, py = y * T;
        if (level.solid(x, y - 1)) shade(0, py, 0, py + 24, .5, px, py, T, 24);
        if (level.solid(x - 1, y)) shade(px, 0, px + 14, 0, .32, px, py, 14, T);
        if (level.solid(x + 1, y)) shade(px + T, 0, px + T - 14, 0, .32, px + T - 14, py, 14, T);
      }
      this.bgCache = c; this.bgLevel = key; this.sceneKey = null;
    }
  };

  /* ---- weather, behind the stonework ---- */
  const atmosphere = Render.atmosphere;
  Render.atmosphere = function (level) {
    if (level?.season !== S) return atmosphere.call(this, level);
    const realm = Math.min(3, Math.floor(level.index / 5)), t = clock();
    ctx.save();
    if (realm === 0 || realm === 3) {
      ctx.strokeStyle = realm ? 'rgba(205,195,255,.20)' : 'rgba(205,232,205,.16)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i < 70; i++) {
        const v = 520 + hash(i, 5) * 260, y = (hash(i, 17) * 900 + t * v) % 900 - 90, x = (hash(i, 29) * 1400 - y * .2 + 1400) % 1400 - 100, l = 14 + hash(i, 3) * 20;
        ctx.moveTo(x, y); ctx.lineTo(x - l * .2, y + l);
      }
      ctx.stroke();
    } else {
      // drops off the vault, or sparks off the boilers
      for (let i = 0; i < 26; i++) {
        const up = realm === 2, life = (t * (up ? .16 : .3) + hash(i, 11)) % 1, x = hash(i, 23) * W + (up ? Math.sin(t + i) * 14 : 0);
        ctx.globalAlpha = Math.sin(life * Math.PI) * .6; ctx.fillStyle = up ? '#ffb56b' : '#c6fbff';
        oval(ctx, x, up ? H - life * 520 : life * life * H, up ? 1.5 : 1, up ? 1.5 : 4);
      }
    }
    if (realm === 3 && Settings.get('flash') && !still()) {
      // sheet lightning, slow and dim: at most one soft swell every few seconds
      const beat = (t % 7.3) - 6.4; if (beat > 0) { ctx.globalAlpha = .10 * Math.sin(Math.min(1, beat / .9) * Math.PI); ctx.fillStyle = '#d9ccff'; ctx.fillRect(0, 0, W, H); }
    }
    ctx.restore();
  };

  /* ---- things that sit in the room ---- */
  function thornTile(g, v) {
    const r = n => hash(v * 13 + n, v * 7 + 3);
    g.fillStyle = '#16261f'; g.beginPath(); g.roundRect(1, 1, T - 2, T - 2, 9); g.fill();
    for (let k = 0; k < 4; k++) {
      const a = 4 + r(k) * 28, b = 4 + r(k + 9) * 28, c = 6 + r(k + 5) * 24, d = r(k + 3) * T;
      const path = new Path2D(`M${k % 2 ? a : -2} ${k % 2 ? -2 : a} Q${c} ${d} ${k % 2 ? b : T + 2} ${k % 2 ? T + 2 : b}`);
      for (const [w, col] of [[7.5, '#0c1a15'], [5.4, '#3f6246'], [2, '#7da36a']]) { g.lineWidth = w; g.strokeStyle = col; g.stroke(path); }
    }
    for (let k = 0; k < 9; k++) {
      const x = 4 + r(k + 20) * 28, y = 4 + r(k + 40) * 28, a = r(k + 60) * TAU, l = 6 + r(k + 80) * 4;
      g.fillStyle = k % 3 ? '#b9cf8e' : '#e2e6b6'; g.beginPath(); g.moveTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.lineTo(x + Math.cos(a + 1.9) * 2.4, y + Math.sin(a + 1.9) * 2.4); g.lineTo(x + Math.cos(a - 1.9) * 2.4, y + Math.sin(a - 1.9) * 2.4); g.fill();
    }
  }
  Render.brambles = storm(function (level) {
    const t = clock();
    for (const c of level.thorns) {
      const x = c.x * T, y = c.y * T;
      if (c.state === 2) { // a faint ghost of what can grow back
        if (level.bulbs.some(b => b.cells.includes(c))) { ctx.strokeStyle = 'rgba(160,210,140,.26)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 6]); ctx.strokeRect(x + 5, y + 5, T - 10, T - 10); ctx.setLineDash([]); }
        continue;
      }
      const k = c.state ? c.t / STORM.BURN : 0, art = stamp('thorn' + Math.floor(hash(c.x, c.y) * 4), T, T, g => thornTile(g, Math.floor(hash(c.x, c.y) * 4) + 1));
      ctx.save(); ctx.globalAlpha = 1 - k * .8; put(art, x, y, T, T);
      if (k) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.sin(k * Math.PI); bloom(x + T / 2, y + T / 2, 44, '255,130,40', .7); ctx.globalCompositeOperation = 'source-over'; }
      ctx.restore();
      if (k) this.flame(x + T / 2, y + T, 13, 22 + 22 * Math.sin(k * Math.PI), t * 11 + c.x * 2, '#ffe39a', '#ff7a2d');
    }
    for (const b of level.bulbs) {
      const x = b.x + T / 2, y = b.y + T, wake = b.cells.some(c => c.state === 2), s = 1 + b.anim * .3 + (wake ? Math.sin(t * 4) * .05 : 0);
      if (wake) bloom(x, y - 12, 34, '150,235,255', .4);
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      ctx.fillStyle = '#31402c'; oval(ctx, 0, -1, 12, 4);
      const g = ctx.createRadialGradient(-3, -13, 1, 0, -9, 13); g.addColorStop(0, '#f2ffd2'); g.addColorStop(.5, '#a2cf79'); g.addColorStop(1, '#3f6b42'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, -25); ctx.bezierCurveTo(4, -17, 11, -15, 10, -7); ctx.bezierCurveTo(9, 0, -9, 0, -10, -7); ctx.bezierCurveTo(-11, -15, -4, -17, 0, -25); ctx.fill();
      ctx.strokeStyle = '#eaffc4'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -22); ctx.quadraticCurveTo(-5, -11, -3, -3); ctx.moveTo(0, -22); ctx.quadraticCurveTo(5, -11, 3, -3); ctx.stroke();
      ctx.restore(); this.elemSigil('water', x, y - 36);
    }
  });

  Render.plants = storm(function (level) {
    const t = clock();
    for (const p of level.plants) {
      const s = p.slab, x = p.x + T / 2, base = p.y + T, top = s.y + 7, tall = base - 20 - top;
      // where the leaf will reach
      if (!p.on) { ctx.save(); ctx.strokeStyle = 'rgba(170,240,150,.30)'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.roundRect(s.bx + 3, s.by + 1, s.w - 6, SLAB - 2, 7); ctx.moveTo(x, s.by + SLAB + 4); ctx.lineTo(x, Math.max(s.by + SLAB + 4, top - 8)); ctx.stroke(); ctx.restore(); }
      if (tall > 6) {
        const sway = Math.sin(t * 1.2 + x) * Math.min(5, tall * .03), stem = new Path2D(`M${x} ${base - 18} C${x + 14 + sway} ${base - 18 - tall * .35} ${x - 14 + sway} ${base - 18 - tall * .7} ${x} ${top}`);
        ctx.lineCap = 'round'; for (const [w, c] of [[9, '#17351f'], [6, '#3f8a4a'], [2, '#9fe08a']]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(stem); }
        for (let d = 26, i = 0; d < tall - 12; d += 30, i++) {
          const u = d / tall, sx = x + Math.sin(u * TAU) * 6 + sway * u, sy = base - 18 - d, dir = i % 2 ? 1 : -1;
          ctx.fillStyle = '#5fb35c'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + dir * 10, sy - 13, sx + dir * 21, sy - 7); ctx.quadraticCurveTo(sx + dir * 12, sy + 3, sx, sy); ctx.fill();
        }
      }
      // the leaf itself: a broad pad, flat on top where heroes stand
      const L = s.x, R = s.x + s.w, y = s.y, g = ctx.createLinearGradient(0, y, 0, y + 17);
      g.addColorStop(0, p.on ? '#d6ff9a' : '#a9b878'); g.addColorStop(.35, p.on ? '#6cc65a' : '#6f8a52'); g.addColorStop(1, p.on ? '#1f6236' : '#34482f');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(L - 5, y + 2); ctx.quadraticCurveTo(L + 6, y - 1, x, y); ctx.quadraticCurveTo(R - 6, y - 1, R + 5, y + 2); ctx.quadraticCurveTo(R - 8, y + 17, x, y + 17); ctx.quadraticCurveTo(L + 8, y + 17, L - 5, y + 2); ctx.fill();
      ctx.strokeStyle = p.on ? '#f2ffc8' : '#c9cf9e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(L - 3, y + 2); ctx.quadraticCurveTo(L + 6, y, x, y + 1); ctx.quadraticCurveTo(R - 6, y, R + 3, y + 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(20,60,30,.5)'; ctx.lineWidth = 1; ctx.beginPath(); for (let v = L + 8; v < R - 4; v += 10) { ctx.moveTo(x + (v - x) * .3, y + 3); ctx.lineTo(v, y + 11); } ctx.stroke();
      // clay pot
      const px = p.x + 5, py = base - 21;
      ctx.fillStyle = '#4a2a22'; ctx.beginPath(); ctx.moveTo(px + 1, py + 5); ctx.lineTo(px + 25, py + 5); ctx.lineTo(px + 21, base); ctx.lineTo(px + 5, base); ctx.fill();
      const c = ctx.createLinearGradient(px, 0, px + 26, 0); c.addColorStop(0, '#e19a68'); c.addColorStop(.45, '#b5623f'); c.addColorStop(1, '#6d3428'); ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(px + 2, py + 6); ctx.lineTo(px + 24, py + 6); ctx.lineTo(px + 20, base - 1); ctx.lineTo(px + 6, base - 1); ctx.fill(); ctx.beginPath(); ctx.roundRect(px - 1, py, 28, 7, 3); ctx.fill();
      if (!p.on) { ctx.save(); ctx.globalAlpha = .75 + .25 * Math.sin(t * 3); this.elemSigil('water', x, base - 8); ctx.restore(); }
      if (p.anim > 0) bloom(x, base - 12, 40, p.on ? '170,255,150' : '255,150,70', p.anim * .5);
    }
  });

  Render.bowls = storm(function (level) {
    const t = clock();
    for (const b of level.braziers) {
      const x = b.x + T / 2, y = b.y + T, h = b.heat;
      if (h > .05) bloom(x, y - 28, 62, '255,150,60', .42 * h);
      put(stamp('bowl', 40, 30, g => {
        g.strokeStyle = '#20191c'; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 13); g.lineTo(20, 27); g.moveTo(10, 28); g.lineTo(30, 28); g.moveTo(20, 18); g.lineTo(12, 28); g.moveTo(20, 18); g.lineTo(28, 28); g.stroke();
        const m = g.createLinearGradient(5, 0, 35, 0); m.addColorStop(0, '#f0c98a'); m.addColorStop(.4, '#a0693c'); m.addColorStop(1, '#4b2c24'); g.fillStyle = m; g.strokeStyle = '#2a1a18'; g.lineWidth = 1.3;
        g.beginPath(); g.moveTo(4, 5); g.quadraticCurveTo(7, 17, 20, 17); g.quadraticCurveTo(33, 17, 36, 5); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#ffe3ae'; g.fillRect(4, 4, 32, 2.4);
      }), x - 20, y - 30, 40, 30);
      if (h > .05) this.flame(x, y - 24, 9 + 3 * h, 28 * h + Math.sin(t * 11 + x) * 2, t * 8 + x, '#fff0b0', '#ff7a2d');
      else { ctx.fillStyle = '#7f8a94'; oval(ctx, x, y - 25, 10, 2.4); ctx.strokeStyle = 'rgba(190,215,225,.5)'; ctx.lineWidth = 1.6; const u = t * 1.3 + x; ctx.beginPath(); ctx.moveTo(x, y - 28); ctx.quadraticCurveTo(x + Math.sin(u) * 6, y - 36, x + Math.sin(u + 1) * 5, y - 44); ctx.stroke(); }
    }
  });

  Render.iceblocks = storm(function (level) {
    const t = clock();
    for (const b of level.iceblocks) {
      if (b.melted) {
        if (b.back) { const k = clamp(b.rest / b.back, 0, 1); ctx.strokeStyle = `rgba(200,245,255,${.25 + k * .5})`; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]); ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4); ctx.setLineDash([]); }
        continue;
      }
      const art = stamp('ice' + b.tw + 'x' + b.th, b.w, b.h, g => {
        const w = b.w, h = b.h, m = g.createLinearGradient(0, 0, w * .4, h); m.addColorStop(0, '#effdff'); m.addColorStop(.35, '#9fdcf0'); m.addColorStop(1, '#3f8fb8');
        g.fillStyle = m; g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, 6); g.fill(); g.save(); g.clip();
        for (let i = 0; i < w * h / 420; i++) { const x = hash(i, 2) * w, y = hash(i, 7) * h, s = 8 + hash(i, 4) * 20; g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '40,120,165'},${.10 + hash(i, 9) * .16})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y - s * .5); g.lineTo(x + s * .7, y + s * .6); g.fill(); }
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < w / 24; i++) { const x = hash(i, 31) * w; g.moveTo(x, 0); g.lineTo(x + 7, h * .4); g.lineTo(x + 1, h * .7); } g.stroke(); g.restore();
        g.strokeStyle = '#f7feff'; g.lineWidth = 2; g.beginPath(); g.moveTo(5, 2); g.lineTo(w - 5, 2); g.stroke(); g.strokeStyle = 'rgba(20,70,100,.65)'; g.lineWidth = 1.5; g.strokeRect(1, 1, w - 2, h - 2);
      });
      put(art, b.x, b.y, b.w, b.h);
      ctx.fillStyle = '#d7f6ff'; for (let x = b.x + 6; x < b.x + b.w - 4; x += 13) { const l = 5 + hash(x, 3) * 8 + b.heat * 6; ctx.beginPath(); ctx.moveTo(x - 3, b.y + b.h - 1); ctx.lineTo(x + 3, b.y + b.h - 1); ctx.lineTo(x, b.y + b.h + l); ctx.fill(); }
      if (b.heat > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; bloom(b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h) * .8, '255,170,90', b.heat * .6); ctx.restore(); }
      this.elemSigil('fire', b.x + b.w / 2, b.y + b.h / 2);
    }
  });

  // A basin's surface glides between tiles; the grid only learns about whole rows.
  Render.basins = storm(function (level) {
    const t = clock();
    for (const b of level.basins) {
      const wide = b.rows[b.rows.length - 1], x0 = wide.length ? wide[0].x * T : b.x, x1 = wide.length ? (wide[wide.length - 1].x + 1) * T : b.x + b.w;
      ctx.save(); ctx.strokeStyle = 'rgba(160,235,255,.30)'; ctx.lineWidth = 1.3; ctx.setLineDash([3, 7]); const full = b.y + T * .5; ctx.beginPath(); ctx.moveTo(x0 + 3, full); ctx.lineTo(x1 - 3, full); ctx.stroke(); ctx.restore();
      if (b.depth > 1) {
        const y = b.y + b.h - b.depth;
        ctx.save(); ctx.beginPath(); for (const row of b.rows) for (const c of row) ctx.rect(c.x * T, c.y * T, T, T); ctx.clip();
        const g = ctx.createLinearGradient(0, y, 0, b.y + b.h); g.addColorStop(0, 'rgba(76,186,236,.80)'); g.addColorStop(.25, 'rgba(30,120,190,.84)'); g.addColorStop(1, 'rgba(10,50,110,.92)'); ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(b.x, b.y + b.h); for (let x = b.x; x <= b.x + b.w; x += 9) ctx.lineTo(x, y + Math.sin(t * 2.4 + x * .05) * 2 + Math.sin(t * 3.7 + x * .11)); ctx.lineTo(b.x + b.w, b.y + b.h); ctx.fill();
        ctx.strokeStyle = '#d3f8ff'; ctx.lineWidth = 2; ctx.beginPath(); for (let x = b.x; x <= b.x + b.w; x += 9) ctx.lineTo(x, y + Math.sin(t * 2.4 + x * .05) * 2 + Math.sin(t * 3.7 + x * .11)); ctx.stroke();
        ctx.strokeStyle = 'rgba(190,240,255,.16)'; ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = 0; i < b.h / 34; i++) { const yy = y + 24 + i * 34; for (let x = b.x; x < b.x + b.w; x += 18) { ctx.moveTo(x, yy + Math.sin(t + x * .06 + i) * 4); ctx.lineTo(x + 11, yy + Math.sin(t + (x + 11) * .06 + i) * 4); } } ctx.stroke();
        ctx.fillStyle = 'rgba(225,250,255,.6)'; for (let i = 0; i < b.w * b.depth / 9000; i++) { const k = (t * .25 + hash(i, 6)) % 1; oval(ctx, b.x + hash(i, 8) * b.w, b.y + b.h - k * b.depth, 1.6, 1.6); }
        ctx.restore();
      }
      if (b.flow > 0 && b.depth < (b.rows.length - .5) * T) { // inflow, from the ice above or a spring in the wall
        const x = (x0 + x1) / 2 + Math.min(40, (x1 - x0) * .2); ctx.save(); ctx.globalAlpha = b.flow * .8; ctx.fillStyle = 'rgba(205,245,255,.75)';
        for (let i = 0; i < 10; i++) { const k = (t * 1.6 + hash(i, 41)) % 1; oval(ctx, x + (hash(i, 43) - .5) * 26, b.y + b.h - b.depth - k * 16, 2.4 * (1 - k) + 1, 2.4 * (1 - k) + 1); } ctx.restore();
      }
    }
  });

  Render.crusts = storm(function (level) {
    const t = clock();
    for (const k of level.crusts) k.cells.forEach((c, i) => {
      const x = c.l.x * T, y = c.l.y * T;
      if (!c.hard) { ctx.strokeStyle = 'rgba(255,225,170,.35)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 6]); ctx.beginPath(); ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + T - 3, y + 3); ctx.stroke(); ctx.setLineDash([]); return; }
      put(stamp('obsidian' + (c.l.x * 5 + c.l.y) % 3, T, T, g => {
        const m = g.createLinearGradient(0, 0, T, T); m.addColorStop(0, '#4c4366'); m.addColorStop(.4, '#221c33'); m.addColorStop(1, '#0d0a17'); g.fillStyle = m; g.fillRect(0, 0, T, T);
        const v = (c.l.x * 5 + c.l.y) % 3; for (let n = 0; n < 5; n++) { const a = hash(n, v + 3) * T, b = hash(n + 4, v) * T; g.fillStyle = `rgba(170,150,230,${.06 + hash(n, v) * .12})`; g.beginPath(); g.moveTo(a, b); g.lineTo(a + 14, b - 6); g.lineTo(a + 9, b + 12); g.fill(); }
        g.fillStyle = '#cbbcf5'; g.fillRect(0, 0, T, 2); g.fillStyle = 'rgba(203,188,245,.25)'; g.fillRect(0, 3, T, 1.5);
      }), x, y, T, T);
      const hot = clamp(c.load / STORM.UNDERFOOT, 0, 1);
      ctx.strokeStyle = `rgba(255,${120 + hot * 90},50,${.35 + .2 * Math.sin(t * 2 + i) + hot * .45})`; ctx.lineWidth = 1.4 + hot * 2;
      ctx.beginPath(); ctx.moveTo(x + 4, y + T); ctx.lineTo(x + 11, y + 21); ctx.lineTo(x + 20, y + 26); ctx.lineTo(x + 27, y + 12 - hot * 8); ctx.moveTo(x + 20, y + 26); ctx.lineTo(x + 32, y + T); ctx.stroke();
    });
  });

  Render.kettles = storm(function (level) {
    const t = clock();
    for (const k of level.kettles) {
      const x = k.x + T / 2, y = k.y + T, hot = k.boil > 0, shake = hot && !still() ? Math.sin(t * 60) * .8 : 0;
      if (hot) bloom(x, y - 12, 58, '255,150,70', .45); else if (k.full) bloom(x, y - 16, 40, '110,210,255', .35);
      put(stamp('kettle', 44, 40, g => {
        g.strokeStyle = '#1f1512'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(11, 30); g.lineTo(7, 39); g.moveTo(33, 30); g.lineTo(37, 39); g.stroke();
        const m = g.createRadialGradient(15, 14, 2, 22, 20, 21); m.addColorStop(0, '#ffe2b0'); m.addColorStop(.35, '#d0854a'); m.addColorStop(1, '#4c2419'); g.fillStyle = m; g.strokeStyle = '#2b1611'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(6, 12); g.bezierCurveTo(-1, 24, 8, 36, 22, 36); g.bezierCurveTo(36, 36, 45, 24, 38, 12); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#7a4128'; g.beginPath(); g.roundRect(3, 8, 38, 6, 3); g.fill(); g.stroke(); g.fillStyle = '#ffdca4'; for (let i = 9; i < 38; i += 7) { g.beginPath(); g.arc(i, 11, 1.2, 0, TAU); g.fill(); }
      }), x - 22 + shake, y - 40, 44, 40);
      // sight glass: empty, full, or how much boil is left
      ctx.fillStyle = '#13202a'; ctx.beginPath(); ctx.roundRect(x - 8, y - 23, 16, 12, 4); ctx.fill();
      const lvl = hot ? k.boil / k.dur : k.full ? 1 : 0; ctx.fillStyle = hot ? '#ffb04a' : '#6fd6ff'; if (lvl) { ctx.beginPath(); ctx.roundRect(x - 6, y - 21, 12 * lvl, 8, 2); ctx.fill(); } ctx.strokeStyle = '#ffe0b0'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(x - 8, y - 23, 16, 12, 4); ctx.stroke();
      if (!hot) { ctx.save(); ctx.globalAlpha = .8 + .2 * Math.sin(t * 3); this.elemSigil(k.full ? 'fire' : 'water', x, y - 50); ctx.restore(); }
      if (hot || k.hiss > 0) { ctx.fillStyle = '#f1fbff'; for (let i = 0; i < 6; i++) { const u = (t * 1.4 + i / 6) % 1; ctx.globalAlpha = (1 - u) * .35 * (hot ? 1 : k.hiss); oval(ctx, x + Math.sin(i * 2 + t * 2) * 9 * u, y - 34 - u * 34, 5 + u * 10, 4 + u * 8); } ctx.globalAlpha = 1; }
    }
  });

  /* steam columns stand in for fans in this season */
  const fans = Render.fans;
  Render.fans = function (level) {
    if (level.season !== S) return fans.call(this, level);
    const t = clock(), puff = stamp('puff', 60, 60, g => { const m = g.createRadialGradient(30, 30, 2, 30, 30, 30); m.addColorStop(0, 'rgba(240,250,255,.62)'); m.addColorStop(.55, 'rgba(215,235,245,.25)'); m.addColorStop(1, 'rgba(215,235,245,0)'); g.fillStyle = m; g.fillRect(0, 0, 60, 60); });
    for (const f of level.fans) {
      put(stamp('grate' + f.w, f.w, 10, g => { g.fillStyle = '#1a1513'; g.beginPath(); g.roundRect(1, 1, f.w - 2, 8, 3); g.fill(); g.strokeStyle = '#c58a55'; g.lineWidth = 1.6; g.stroke(); g.beginPath(); for (let x = 8; x < f.w - 4; x += 8) { g.moveTo(x, 2); g.lineTo(x, 8); } g.stroke(); }), f.x, f.base - 9, f.w, 10);
      if (!f.on) {
        ctx.save(); ctx.strokeStyle = 'rgba(225,240,250,.22)'; ctx.lineWidth = 1.3; ctx.setLineDash([3, 9]); ctx.beginPath(); ctx.moveTo(f.x + 3, f.base - 12); ctx.lineTo(f.x + 3, f.y + 6); ctx.quadraticCurveTo(f.x + f.w / 2, f.y - 8, f.x + f.w - 3, f.y + 6); ctx.lineTo(f.x + f.w - 3, f.base - 12); ctx.stroke(); ctx.restore();
      } else {
        const n = Math.ceil(f.w * (f.base - f.y) / 1100);
        ctx.save(); for (let i = 0; i < n; i++) { const u = (t * .62 * (360 / Math.max(180, f.base - f.y)) + hash(i, 14)) % 1, s = 34 + u * 30 + hash(i, 5) * 16; ctx.globalAlpha = Math.min(1, u * 6) * (1 - u * .55) * .8; put(puff, f.x + hash(i, 19) * f.w - s / 2 + Math.sin(t * 2 + i) * 5, f.base - u * (f.base - f.y + 14) - s / 2, s, s); } ctx.restore();
      }
      if (f.id?.includes('&')) this.lockBadge(level, f.id, f.x + f.w / 2, f.base - 24);
    }
  };

  /* ---- lightning ---- */
  Render.conductors = storm(function (level) {
    const t = clock();
    const post = (x, y, live, coil) => {
      put(stamp(coil ? 'coil' : 'rod', 36, 44, g => {
        g.fillStyle = '#251a22'; g.strokeStyle = '#0f0b12'; g.beginPath(); g.moveTo(10, 43); g.lineTo(14, 32); g.lineTo(22, 32); g.lineTo(26, 43); g.fill();
        const m = g.createLinearGradient(12, 0, 24, 0); m.addColorStop(0, '#ffd9a6'); m.addColorStop(.4, '#c07a44'); m.addColorStop(1, '#5b2f22'); g.fillStyle = m; g.fillRect(15.5, 14, 5, 20);
        if (coil) { g.lineWidth = 3.2; for (const y of [18, 23, 28]) { g.strokeStyle = '#6d3a26'; g.beginPath(); g.ellipse(18, y, 10, 3.2, 0, 0, TAU); g.stroke(); g.strokeStyle = '#ffc183'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(18, y - .8, 10, 3, 0, Math.PI * 1.05, Math.PI * 1.75); g.stroke(); g.lineWidth = 3.2; } }
        else { g.fillStyle = m; for (const y of [19, 26]) { g.beginPath(); g.ellipse(18, y, 7, 2.2, 0, 0, TAU); g.fill(); } }
      }), x - 18, y - 18, 36, 44);
      if (live) bloom(x, y - 6, 42, '190,170,255', .55);
      const o = ctx.createRadialGradient(x - 2, y - 8, 1, x, y - 6, 8); o.addColorStop(0, '#fff'); o.addColorStop(.5, live ? '#cfc0ff' : coil ? '#8b86a4' : '#b0aac8'); o.addColorStop(1, live ? '#7a5cff' : '#3c3852'); ctx.fillStyle = o; oval(ctx, x, y - 6, 8, 8);
      if (coil) { ctx.strokeStyle = live ? '#f3edff' : 'rgba(200,190,240,.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y - 6, 12.5, 0, TAU); ctx.stroke(); }
    };
    for (const r of level.rods) post(r.x + T / 2, r.y + T / 2, !!r.live || !r.relay && !r.id, false);
    for (const c of level.coils) post(c.x + T / 2, c.y + T / 2, c.on, true);
  });
  // each arc jitters on a slow beat; reduced motion holds it still
  function arcPath(x0, y0, x1, y1, seed, wild) {
    const n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / 15)), nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1; ctx.moveTo(x0, y0);
    for (let i = 1; i < n; i++) { const u = i / n, k = (hash(seed + i, seed * 3 + i * 7) - .5) * wild * Math.sin(u * Math.PI) ; ctx.lineTo(x0 + (x1 - x0) * u + nx / l * k, y0 + (y1 - y0) * u + ny / l * k); }
    ctx.lineTo(x1, y1);
  }
  Render.lightning = storm(function (level) {
    if (!level.rods.length) return;
    const beat = Math.floor(clock() * 14);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
    level.arcs.forEach(([x0, y0, x1, y1], i) => {
      for (const [w, c, k] of [[9, 'rgba(130,95,255,.20)', 0], [4, 'rgba(175,150,255,.5)', 0], [1.7, '#fbf8ff', 0], [1.1, 'rgba(200,185,255,.7)', 50]]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); arcPath(x0, y0 - 4, x1, y1 - 4, beat * 31 + i * 17 + k, k ? 46 : 30); ctx.stroke(); }
    });
    const jac = level.water;
    if (jac.charged && !jac.dead) { const x = jac.x + jac.w / 2, y = jac.y + jac.h / 2; bloom(x, y, 52, '175,150,255', .5); ctx.strokeStyle = '#efe8ff'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = hash(beat, i) * TAU; arcPath(x, y, x + Math.cos(a) * 28, y + Math.sin(a) * 30, beat * 7 + i, 14); } ctx.stroke(); }
    ctx.restore();
    // how far a spark can leap: a quiet ring round Jac when a conductor is nearly in reach
    if (!jac.dead && !jac.charged) {
      const x = jac.x + jac.w / 2, y = jac.y + jac.h / 2;
      if (level.rods.some(r => Math.hypot(r.x + T / 2 - x, r.y + T / 2 - y) < STORM.REACH * 1.5)) { ctx.save(); ctx.strokeStyle = 'rgba(200,185,255,.28)'; ctx.lineWidth = 1.2; ctx.setLineDash([2, 9]); ctx.beginPath(); ctx.arc(x, y, STORM.REACH, 0, TAU); ctx.stroke(); ctx.restore(); }
    }
  });

  // iron orbs replace the plain crate sprite
  const boxes = Render.boxes;
  Render.boxes = function (level) {
    if (level.season !== S && !level.stormy) return boxes.call(this, level);
    const all = level.boxes; level.boxes = all.filter(b => !b.orb); try { boxes.call(this, level); } finally { level.boxes = all; }
    for (const b of all) {
      if (!b.orb) continue;
      const x = b.x + b.w / 2, y = b.y + b.h / 2; if (b.live) bloom(x, y, 46, '175,150,255', .55);
      put(stamp('orb', 38, 38, g => {
        const m = g.createRadialGradient(13, 11, 2, 19, 19, 18); m.addColorStop(0, '#f3f1ff'); m.addColorStop(.3, '#9a96b6'); m.addColorStop(1, '#2b2840'); g.fillStyle = m; g.beginPath(); g.arc(19, 19, 17, 0, TAU); g.fill();
        g.strokeStyle = '#15121f'; g.lineWidth = 1.4; g.stroke(); g.strokeStyle = '#c07a44'; g.lineWidth = 3.4; g.beginPath(); g.ellipse(19, 19, 16, 5.5, -.35, 0, TAU); g.stroke(); g.strokeStyle = '#ffd3a0'; g.lineWidth = 1; g.beginPath(); g.ellipse(19, 18, 16, 5.5, -.35, 3.4, 5.4); g.stroke();
      }), b.x - 2, b.y - 2, 38, 38);
    }
  };

  // leaves are lifts to the engine; the metal lift art should not show under them
  const platforms = Render.platforms;
  Render.platforms = function (level) {
    if (level.season !== S) {
      if (!level.stormy) return platforms.call(this, level);
      const all = level.plats; level.plats = all.filter(p => !p.leaf); try { platforms.call(this, level); } finally { level.plats = all; }
      return;
    }
    const all = level.plats; level.plats = all.filter(p => !p.leaf);
    // gates slide into the masonry: clip them at the floor line they sink through
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H - T); ctx.clip();
    try { platforms.call(this, level); } finally { level.plats = all; ctx.restore(); }
  };

  // Basins rise and fall, so they are drawn live as one body of water. Keep their cells out of
  // the flattened room and the pool pass, for the whole frame.
  const withoutBasins = draw => function (level, ...rest) {
    if (!level.basins?.length) return draw.call(this, level, ...rest);
    const all = level.liquids, held = new Set(level.basins.flatMap(b => b.rows.flat()));
    level.liquids = all.filter(l => !held.has(l));
    try { return draw.call(this, level, ...rest); } finally { level.liquids = all; }
  };
  Render.frame = withoutBasins(Render.frame);
  const liquids = withoutBasins(Render.liquids);
  Render.liquids = function (level) {
    liquids.call(this, level);
    if (level.stormy) { this.basins(level); this.crusts(level); }
  };

  // Slot the season's passes between the engine's own, in one place.
  for (const [pass, extra] of [['buttons', ['conductors', 'kettles', 'bowls']], ['platforms', ['plants', 'brambles', 'iceblocks']], ['particles', ['lightning']]]) {
    const draw = Render[pass];
    Render[pass] = function (level) { draw.call(this, level); if (level.stormy) for (const e of extra) this[e](level); };
  }

  // H: join the new switches to what they move, in the same dotted hand as the rest.
  const connections = Render.connections;
  Render.connections = function (level) {
    connections.call(this, level);
    if ((level.season !== S && !level.stormy) || !Game.showConnections || Game.state !== 'play') return;
    const targets = [...level.plats, ...level.fans, ...level.bridges, ...level.barriers, ...level.currents, ...level.basins, ...level.crusts];
    const sources = [...level.braziers, ...level.kettles, ...level.coils, ...level.iceblocks.filter(b => b.id), ...level.plants.filter(p => p.power).map(p => ({ id: p.power, x: p.x, y: p.y }))];
    ctx.save(); ctx.lineWidth = 2; ctx.setLineDash([4, 7]); ctx.lineDashOffset = -clock() * 15;
    const join = (s, list) => {
      const x = s.x + (s.w || T) / 2, y = s.y + (s.h || T) / 2; ctx.strokeStyle = level.trigger(s.id) ? '#acf7bfaa' : '#ffdd9488';
      for (const p of list) if (p.id && p.id.split(/[&|]/).includes(s.id)) { const px = p.x + (p.w || T) / 2, py = p.y + (p.h || T) / 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x, y - 50, px, py - 50, px, py); ctx.stroke(); ctx.beginPath(); ctx.arc(px, py, 8, 0, TAU); ctx.stroke(); }
    };
    for (const s of sources) join(s, targets);
    for (const s of [...level.buttons, ...level.levers, ...level.timers]) join(s, [...level.basins, ...level.crusts]);
    ctx.restore();
  };
}
