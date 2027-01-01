'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: PLACEHOLDER pictures. One function per thing, no rules, and nothing
   here reads or changes the level. season5-view.js calls these; a drawn version may replace this whole
   file as long as the names and arguments stay. Any function may be left out: it is then not drawn.

   Every function gets the 2D context first. x, y, w, h, r are pixels; t is the decorative clock in
   seconds (it stands still when reduced motion is on); realm is 0 to 3.

   Painted once per room, then cached
     backdrop(g, {realm, index})                      the sky, 1152 x 720
     terrain(g, {realm, index, solid(x,y), wet(x,y)}) all stone; solid/wet take tile coordinates
   Drawn every frame, behind the heroes
     jelly(g, {x, y, w, h, dip, t})                   x,y = top left of the cap, h = down to the floor, dip 1..0 after a bounce
     vine(g, {x, y, tipX, tipY, a, t, held})          from its knot to its tip, a = angle
     snack(g, {x, y, kind, ripe, t})                  x,y = middle, kind 'fire' | 'dew', ripe 0..1
     crack(g, {x, y, w, h, t})                        cracked stone that a dash breaks
     egg(g, {x, y, t, got})                           the golden egg, x,y = middle
     rollEgg(g, {x, y, r, turn, t, stuck})            the dragon egg, turn = radians rolled
     boulder(g, {x, y, r, turn, t})
     nest(g, {x, y, t, full})                         where the egg is going, x,y = middle of the floor line
     flame(g, {x, y, w, h, dir, k, t})                Pip's breath, box of the flame, k 1..0 as it runs out
     pip(g, {x, y, s, face, pose, t, k, age, skin, hat})  only used while PipArt is missing; x,y = centre of the feet
   Drawn every frame, over the heroes
     bubble(g, {x, y, r, kind, t})                    round a fallen hero
     wing(g, {x, y, face, left, t})                   Jac's glide, x,y = top of the head, left 1..0 of the air time
     ghost(g, {x, y, face, k})                        one after-image of Jay's dash, k 1..0
   Real Pip, if PipArt exists: PipArt.draw(ctx, {x, y, s, face, pose, t, k, age, skin, hat})
     poses used: egg hatch idle walk sleep eat flame balloon scared happy fly
   ========================================================================= */
var S5Art = (finished => { // `finished`: season5-scenery-art.js, loaded just before this file
  const TAU = Math.PI * 2, INK = '#3d2b3a';
  const LOOK = [
    { sky: ['#9fd8f2', '#d6eef0', '#ffe3c4', '#ffd0b4'], far: ['#c9e3d6', '#b2d8bf', '#98cba6'], earth: ['#b98157', '#8a5638'], speck: ['#cf9b70', '#744730'], turf: ['#a8dc62', '#5fae4b', '#2f6b3a'], bloom: ['#ff8fb0', '#ffd35c', '#ffffff', '#b99cff'] },
    { sky: ['#6fbdf0', '#a9dcf7', '#e6f4f2', '#fff1d8'], far: ['#cfe2ea', '#bcd6dd', '#dcc9ad'], earth: ['#d7946a', '#a25d42'], speck: ['#e8b38c', '#8c4c36'], turf: ['#f6e5b4', '#d9b978', '#8d6238'], bloom: ['#ffffff', '#ff9a6b', '#ffe08a', '#7cc7ef'] },
    { sky: ['#2b2456', '#3b3472', '#35507f', '#2f6f86'], far: ['#4a4484', '#433a78', '#3a3168'], earth: ['#6a5a98', '#443a70'], speck: ['#8474b4', '#352c5a'], turf: ['#7fe3d2', '#3fa6a8', '#22586e'], bloom: ['#9ff7ff', '#e0a9ff', '#fff3a8', '#7dffc4'] },
    { sky: ['#f6b6bd', '#ffd3bd', '#ffe7b8', '#fff3d6'], far: ['#f0b9ac', '#e7a79d', '#dc9690'], earth: ['#c9736a', '#94474d'], speck: ['#e39a83', '#7d3843'], turf: ['#ffd76b', '#e8a33f', '#96552b'], bloom: ['#fff0b8', '#ff8f8f', '#ffffff', '#ffb35c'] }
  ];
  const oval = (g, x, y, rx, ry, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); };
  const ink = (g, w = 2.5) => { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(); };
  const fill = (g, c) => { g.fillStyle = c; g.fill(); };
  const down = (g, y0, y1, cols) => { const f = g.createLinearGradient(0, y0, 0, y1); cols.forEach((c, i) => f.addColorStop(i / (cols.length - 1), c)); return f; };

  return {
    finished,
    backdrop(g, { realm, index }) {
      const L = LOOK[realm], night = realm === 2;
      g.fillStyle = down(g, 0, H, L.sky); g.fillRect(0, 0, W, H);
      const sun = g.createRadialGradient(W * .74, H * .34, 10, W * .74, H * .34, 330);
      sun.addColorStop(0, night ? 'rgba(170,240,255,.55)' : 'rgba(255,252,226,.95)'); sun.addColorStop(.2, night ? 'rgba(150,200,255,.22)' : 'rgba(255,240,196,.6)'); sun.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = sun; g.fillRect(0, 0, W, H);
      g.fillStyle = night ? 'rgba(160,150,220,.14)' : 'rgba(255,255,255,.6)';
      for (let i = 0; i < 6; i++) { const x = hash(i, index + 3) * W, y = 60 + hash(i + 9, index) * H * .36, s = 26 + hash(i, 5) * 26; for (const [dx, dy, r] of [[-1.3, .25, .7], [-.4, -.15, 1], [.7, 0, .85], [1.6, .3, .55]]) { oval(g, x + dx * s, y + dy * s, r * s, r * s * .55); g.fill(); } }
      L.far.forEach((c, k) => {
        const base = H * (.56 + k * .13), high = 70 - k * 14;
        g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 24) g.lineTo(x, base - Math.sin(x * .004 * (1 + k * .5) + k * 2.1 + index) * high - Math.sin(x * .011 + k) * high * .28); g.lineTo(W, H); g.fill();
        if (k === 0) { // the sleeping dragon on the horizon: back, head, ear and tail
          g.save(); g.translate(W * .3 + (index % 3) * 130, base + 4); g.fillStyle = L.far[1]; g.beginPath(); g.moveTo(-210, 50);
          g.bezierCurveTo(-190, 10, -170, 20, -150, 8); g.bezierCurveTo(-110, -70, 20, -96, 84, -26); g.bezierCurveTo(104, -52, 120, -50, 124, -34); g.bezierCurveTo(164, -36, 196, -14, 200, 14); g.bezierCurveTo(196, 30, 150, 34, 110, 34); g.lineTo(-210, 60); g.fill();
          for (let i = 0; i < 6; i++) { const u = -118 + i * 34, v = -48 - Math.sin((i + .6) / 6 * Math.PI) * 30; g.beginPath(); g.moveTo(u - 12, v + 16); g.lineTo(u + 2, v - 8); g.lineTo(u + 15, v + 14); g.fill(); }
          g.strokeStyle = L.far[2]; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.arc(160, -6, 8, .2, Math.PI - .2); g.stroke(); g.restore();
        }
      });
      g.fillStyle = night ? 'rgba(20,14,50,.12)' : 'rgba(255,250,236,.22)'; g.fillRect(0, 0, W, H);
    },

    terrain(g, { realm, solid, wet }) {
      const L = LOOK[realm], at = (x, y) => x < 0 || y < 0 || x >= COLS || y >= ROWS || solid(x, y);
      const body = new Path2D(), R = 11;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (solid(x, y)) {
        const u = at(x, y - 1), d = at(x, y + 1), l = at(x - 1, y), r = at(x + 1, y), no = (a, b) => a || b ? 0 : R;
        body.roundRect(x * T - .4, y * T - .4, T + .8, T + .8, [no(u, l) && 5, no(u, r) && 5, no(d, r), no(d, l)]);
      }
      g.save(); g.strokeStyle = INK; g.lineWidth = 6; g.lineJoin = 'round'; g.stroke(body);
      g.fillStyle = down(g, 0, H, L.earth); g.fill(body); g.clip(body);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (solid(x, y)) {
        const px = x * T, py = y * T;
        if (!at(x, y + 1)) { g.fillStyle = 'rgba(40,18,34,.2)'; g.fillRect(px, py + T - 12, T, 12); }
        for (let i = 0; i < 2; i++) if (hash(x * 3 + i, y * 5 + i) > .45) { g.fillStyle = L.speck[i]; oval(g, px + 7 + hash(x + i, y) * 22, py + 9 + hash(y + i, x) * 20, 3 + hash(x, y + i) * 4, 2 + hash(y, x + i) * 2.4, .3); g.fill(); }
      }
      g.restore();
      // turf along every top edge, one run at a time
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const open = i => i >= 0 && i < COLS && solid(i, y) && !at(i, y - 1) && !wet(i, y - 1);
        if (!open(x) || open(x - 1)) continue;
        let e = x; while (open(e + 1)) e++;
        const x0 = x * T - (x ? 3 : 0), x1 = (e + 1) * T + (e < COLS - 1 ? 3 : 0), py = y * T;
        g.beginPath(); g.moveTo(x0, py + 5); g.quadraticCurveTo(x0, py, x0 + 5, py); g.lineTo(x1 - 5, py); g.quadraticCurveTo(x1, py, x1, py + 5); g.lineTo(x1, py + 9);
        for (let px = x1; px > x0; px -= 12) { const n = Math.max(x0, px - 12); g.quadraticCurveTo((px + n) / 2, py + 13 + hash(px | 0, y) * 8, n, py + 9); }
        g.closePath(); g.fillStyle = down(g, py, py + 17, L.turf.slice(0, 2)); g.fill(); g.strokeStyle = L.turf[2]; g.lineWidth = 2.2; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x0 + 5, py + 1.6, x1 - x0 - 10, 2);
        for (let px = x0 + 10; px < x1 - 8; px += 15) {
          const n = hash(px | 0, y * 7 + 1);
          if (n < .5) { g.strokeStyle = L.turf[2]; g.lineWidth = 1.8; g.beginPath(); g.moveTo(px, py); g.lineTo(px - 2, py - 6); g.moveTo(px + 2, py); g.lineTo(px + 4, py - 7); g.stroke(); }
          else if (n > .78) { const c = L.bloom[Math.floor(n * 97) % 4]; g.strokeStyle = L.turf[2]; g.lineWidth = 1.6; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py - 7); g.stroke(); for (let a = 0; a < 5; a++) { oval(g, px + Math.cos(a * TAU / 5) * 3, py - 9 + Math.sin(a * TAU / 5) * 3, 2, 2); fill(g, c); } oval(g, px, py - 9, 1.7, 1.7); fill(g, '#ffb52e'); }
        }
      }
    },

    jelly(g, { x, y, w, h, dip, t }) {
      const cx = x + w / 2, press = Math.sin(dip * Math.PI) * 9, sway = Math.sin(t * 2 + x) * 1.2, top = y + press, c = ['#ff7f9f', '#b184f0', '#ff9c4a'][Math.round(x / T) % 3];
      g.beginPath(); g.moveTo(cx - w * .16, y + h); g.quadraticCurveTo(cx - w * .1 + sway, y + h * .6, cx - w * .13, top + 14); g.lineTo(cx + w * .13, top + 14); g.quadraticCurveTo(cx + w * .1 + sway, y + h * .6, cx + w * .16, y + h); g.closePath(); fill(g, '#fff0d8'); ink(g);
      g.beginPath(); g.moveTo(x - 6, top + 17); g.bezierCurveTo(x - 6, top - 5, x + w * .2, top - 1, cx, top - 1); g.bezierCurveTo(x + w * .8, top - 1, x + w + 6, top - 5, x + w + 6, top + 17); g.quadraticCurveTo(cx, top + 25, x - 6, top + 17); g.closePath(); fill(g, c); ink(g, 2.8);
      g.fillStyle = 'rgba(255,255,255,.85)'; for (const [u, v, r] of [[.16, 10, 4], [.42, 6, 5], [.7, 9, 4.4], [.9, 13, 2.6]]) { oval(g, x + w * u, top + v, r, r * .7); g.fill(); }
    },

    vine(g, { x, y, tipX, tipY, a, t, held }) {
      const bend = Math.sin(t * 1.3 + x) * (held ? 0 : 5) - a * 12, mx = (x + tipX) / 2 + bend, my = (y + tipY) / 2;
      for (const [w, c] of [[9, INK], [5.5, '#5a9a3f'], [1.8, '#b9e37c']]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, tipX, tipY); g.stroke(); }
      for (let i = 1; i < 7; i++) { const u = i / 7, q = (1 - u) ** 2, r = 2 * u * (1 - u), px = q * x + r * mx + u * u * tipX, py = q * y + r * my + u * u * tipY; oval(g, px + (i % 2 ? 8 : -8), py, 7, 3.6, i % 2 ? .5 : -.5); fill(g, '#7cc24f'); ink(g, 1.4); }
      oval(g, tipX, tipY, held ? 8 : 6.5, held ? 8 : 6.5); fill(g, '#ffd35c'); ink(g, 2); // the part to hold is marked
    },

    snack(g, { x, y, kind, ripe, t }) {
      const s = .35 + .65 * ripe, hop = ripe === 1 ? Math.sin(t * 3 + x) * 2.5 : 0;
      g.save(); g.translate(x, y + 4 + hop); g.globalAlpha = .35 + .65 * ripe; g.scale(s, s);
      if (kind === 'fire') { g.beginPath(); g.moveTo(-2, -12); g.bezierCurveTo(12, -12, 13, 6, 1, 13); g.bezierCurveTo(-12, 8, -13, -10, -2, -12); g.closePath(); fill(g, '#ff5a3c'); ink(g, 2.4); g.beginPath(); g.moveTo(-2, -12); g.quadraticCurveTo(1, -18, 7, -18); g.strokeStyle = '#3f8a3c'; g.lineWidth = 3.4; g.stroke(); oval(g, -4, -4, 2, 4, .4); fill(g, '#ffd0a8'); }
      else { g.beginPath(); g.moveTo(0, -16); g.bezierCurveTo(5, -6, 12, -2, 11, 5); g.bezierCurveTo(10, 15, -10, 15, -11, 5); g.bezierCurveTo(-12, -2, -5, -6, 0, -16); g.closePath(); fill(g, '#6fd3f5'); ink(g, 2.4); oval(g, -4, 4, 2.4, 4, .4); fill(g, '#ffffff'); }
      g.restore();
    },

    crack(g, { x, y, w, h }) {
      g.beginPath(); g.roundRect(x + 1, y + 1, w - 2, h - 2, 7); fill(g, down(g, y, y + h, ['#e9cfa4', '#c39a6b'])); ink(g, 3);
      g.strokeStyle = '#6b4630'; g.lineWidth = 2.6; g.lineJoin = 'round';
      for (let j = 0; j < Math.round(h / T); j++) for (let i = 0; i < Math.round(w / T); i++) {
        const px = x + i * T, py = y + j * T, f = hash(i + x, j + y) > .5 ? 1 : -1, cx = px + T / 2;
        g.beginPath(); g.moveTo(cx - 3 * f, py + 2); g.lineTo(cx + 5 * f, py + 11); g.lineTo(cx - 4 * f, py + 20); g.lineTo(cx + 3 * f, py + T - 3); g.moveTo(cx + 5 * f, py + 11); g.lineTo(cx + 14 * f, py + 14); g.moveTo(cx - 4 * f, py + 20); g.lineTo(cx - 14 * f, py + 25); g.stroke();
      }
    },

    egg(g, { x, y, t, got }) {
      if (got) return;
      const bob = Math.sin(t * 2.2 + x) * 3;
      g.save(); g.translate(x, y + bob); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + t * .4; g.moveTo(Math.cos(a) * 19, Math.sin(a) * 19); g.lineTo(Math.cos(a) * 24, Math.sin(a) * 24); } g.stroke();
      g.beginPath(); g.moveTo(0, -16); g.bezierCurveTo(10, -14, 14, 14, 0, 15); g.bezierCurveTo(-14, 14, -10, -14, 0, -16); g.closePath(); fill(g, down(g, -16, 15, ['#fff3a6', '#ffc62e', '#e8912a'])); ink(g, 2.6); oval(g, -4, -5, 2.4, 5, .3); fill(g, '#fffbe0'); g.restore();
    },

    rollEgg(g, { x, y, r, turn, t, stuck }) {
      g.save(); g.translate(x, y); g.rotate(stuck ? Math.sin(t * 9) * .14 : turn);
      g.beginPath(); g.ellipse(0, 0, r * .9, r + 1, 0, 0, TAU); fill(g, '#c9f2e6'); ink(g, 3);
      g.save(); g.clip(); for (const [u, v, s] of [[-.4, -.45, .3], [.35, -.15, .26], [-.15, .4, .34], [.5, .55, .2]]) { oval(g, u * r, v * r, s * r, s * r * .85); fill(g, '#3fb8a5'); } g.restore();
      oval(g, -r * .3, -r * .5, 3, 5, .5); fill(g, '#ffffff'); g.restore();
    },
    boulder(g, { x, y, r, turn }) {
      g.save(); g.translate(x, y); g.rotate(turn); g.beginPath(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9, q = r * (.9 + hash(i, 4) * .14); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); fill(g, '#7c6a76'); ink(g, 3.6);
      g.fillStyle = '#ff6a4d'; for (let i = 0; i < 3; i++) { const a = i * TAU / 3; g.beginPath(); g.moveTo(Math.cos(a) * r * .7, Math.sin(a) * r * .7); g.lineTo(Math.cos(a + .5) * r * .38, Math.sin(a + .5) * r * .38); g.lineTo(Math.cos(a - .5) * r * .38, Math.sin(a - .5) * r * .38); g.fill(); } g.restore();
    },
    nest(g, { x, y }) {
      g.beginPath(); g.moveTo(x - 34, y - 13); g.quadraticCurveTo(x - 26, y + 1, x, y + 1); g.quadraticCurveTo(x + 26, y + 1, x + 34, y - 13); g.quadraticCurveTo(x, y - 3, x - 34, y - 13); g.closePath(); fill(g, '#d9a75a'); ink(g, 2.6);
      g.strokeStyle = '#8a5a2c'; g.lineWidth = 1.8; g.beginPath(); for (let i = -3; i < 4; i++) { g.moveTo(x + i * 9 - 6, y - 7 + Math.abs(i)); g.lineTo(x + i * 9 + 6, y - 2); } g.stroke();
    },

    flame(g, { x, y, w, h, dir, k, t }) {
      const from = dir > 0 ? x : x + w, grow = Math.min(1, k * 4);
      for (const [s, c] of [[1, '#ff6a2b'], [.72, '#ffb03a'], [.42, '#fff2a8']]) { const l = w * s * grow, q = h * .55 * s; g.beginPath(); g.moveTo(from, y + h / 2); g.quadraticCurveTo(from + dir * l * .5, y + h / 2 - q - Math.sin(t * 20) * 3, from + dir * l, y + h / 2 + Math.sin(t * 15) * 5); g.quadraticCurveTo(from + dir * l * .5, y + h / 2 + q + Math.cos(t * 17) * 3, from, y + h / 2); g.closePath(); fill(g, c); if (s === 1) ink(g, 2); }
    },

    pip(g, { x, y, s, face, pose, t, k }) {
      const body = '#35b7a5', belly = '#fff0c9', beat = pose === 'walk' ? Math.sin(t * 14) : 0;
      g.save(); g.translate(x, y); g.scale(s * face, s);
      if (pose === 'egg' || pose === 'hatch') { const o = pose === 'hatch' ? k * 9 : 0; g.beginPath(); g.ellipse(0, -14, 12, 15, 0, 0, TAU); fill(g, '#c9f2e6'); ink(g, 2.4); if (!o) { g.restore(); return; } }
      if (pose === 'balloon') { g.beginPath(); g.ellipse(0, -18, 21, 20, 0, 0, TAU); fill(g, '#6fd8d2'); ink(g, 2.6); oval(g, 2, -12, 11, 10); fill(g, belly); }
      else {
        g.beginPath(); g.moveTo(-7, -8); g.quadraticCurveTo(-20, -6, -20, -14 - beat * 2); g.quadraticCurveTo(-14, -2, -4, -2); g.closePath(); fill(g, body); ink(g, 2);
        g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(-4, -4); g.lineTo(-5 + beat * 4, -1); g.moveTo(4, -4); g.lineTo(5 - beat * 4, -1); g.stroke();
        oval(g, 0, -10, 9.5, 9); fill(g, body); ink(g, 2.4); oval(g, 3, -8, 5, 6); fill(g, belly);
      }
      const hy = pose === 'balloon' ? -30 : pose === 'sleep' ? -13 : pose === 'scared' ? -18 : -21 - Math.abs(beat), flap = pose === 'fly' ? Math.sin(t * 24) * 7 : 0;
      g.beginPath(); g.moveTo(-6, -14); g.quadraticCurveTo(-18, -24 - flap, -15, -11); g.closePath(); fill(g, '#ffb35c'); ink(g, 1.8);
      oval(g, 3, hy, 10.5, 9); fill(g, body); ink(g, 2.4);
      for (const q of [-3, 3]) { g.beginPath(); g.moveTo(q - 2, hy - 8); g.lineTo(q - 1, hy - 14); g.lineTo(q + 3, hy - 8); g.closePath(); fill(g, '#ffb35c'); ink(g, 1.6); }
      if (pose === 'sleep' || pose === 'happy') { g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(6, hy, 3, pose === 'sleep' ? 0 : Math.PI, pose === 'sleep' ? Math.PI : TAU); g.stroke(); }
      else { oval(g, 6, hy - 1, 3.8, pose === 'scared' ? 5 : 4.4); fill(g, '#fff'); oval(g, 7, hy - .5, 2.1, 2.8); fill(g, INK); }
      g.restore();
    },

    bubble(g, { x, y, r, t }) {
      const q = Math.sin(t * 3) * 1.5, f = g.createRadialGradient(x - r * .3, y - r * .4, 2, x, y, r); f.addColorStop(0, 'rgba(255,255,255,.5)'); f.addColorStop(.7, 'rgba(190,235,255,.2)'); f.addColorStop(1, 'rgba(120,190,240,.55)');
      g.beginPath(); g.ellipse(x, y, r + q, r - q, 0, 0, TAU); fill(g, f); g.strokeStyle = '#2f6c99'; g.lineWidth = 2.6; g.stroke(); oval(g, x - r * .42, y - r * .48, 5, 8, .7); fill(g, 'rgba(255,255,255,.9)');
    },
    wing(g, { x, y, face, left, t }) {
      const w = 26 + Math.sin(t * 9) * 1.5; g.save(); g.translate(x, y - 6);
      g.beginPath(); g.moveTo(-w, 4); g.bezierCurveTo(-w, -24, w, -24, w, 4); g.quadraticCurveTo(w * .66, -4, w * .33, 4); g.quadraticCurveTo(0, -4, -w * .33, 4); g.quadraticCurveTo(-w * .66, -4, -w, 4); g.closePath();
      g.globalAlpha = .88; fill(g, left > .3 ? '#a6e8ff' : '#ffd1dc'); g.globalAlpha = 1; g.strokeStyle = '#1f6a9c'; g.lineWidth = 2.4; g.stroke(); g.beginPath(); g.moveTo(-w, 4); g.lineTo(-7, 22); g.moveTo(w, 4); g.lineTo(7, 22); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 20, Math.PI * 1.1, Math.PI * (1.1 + .8 * Math.max(0, left))); g.stroke(); g.restore();
    },
    ghost(g, { x, y, face, k }) {
      g.save(); g.translate(x, y); g.globalAlpha = k * .5; g.fillStyle = k > .5 ? '#ffb03a' : '#ff6a2b'; g.beginPath(); g.ellipse(0, 0, 20, 15, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-face * 6, -14); g.lineTo(-face * 40, 0); g.lineTo(-face * 6, 14); g.fill(); g.restore();
    }
  };
})(typeof S5Art === 'undefined' ? null : S5Art);
