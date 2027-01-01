'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: scenery, terrain and devices, drawn on a 2D canvas.
   Pictures only. No rules, no stored state, no timers, no chance: the same arguments
   always give the same picture. Sizes are room pixels (32 x 20 tiles of 36 px).

   Draw once into a cached picture:  backdrop, terrain
   Draw every frame:                 living, foreground, all devices, all effects

   Where x,y sits
     standing devices (jelly, snack, egg, seesaw, echo, cart)   middle of the base, on the floor
     hanging devices  (vine, bell)                              the hook they hang from
     areas            (crack, gust, glow, beat, shift, cloud)   top left corner; the top edge is where heroes stand
     round things     (roll, bubble) and hero effects           the middle (steamRing: middle of the feet)
   Amounts (squash, power, warn, ring, k, life, light, left, shake) run 0..1; true and false work too.
   Angles are radians, clockwise on screen; for vine and bell positive swings the end to the right.
   ========================================================================= */
var S5Art = (() => {
  const T = 36, W = 1152, H = 720, COLS = 32, ROWS = 20, TAU = Math.PI * 2;

  /* ---- small kit ---- */
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const amount = v => v === true ? 1 : clamp(+v || 0);
  const smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); };
  const hash = (a, b = 0) => {
    let h = Math.imul(Math.round(a * 8) + 374761393, 668265263) ^ Math.imul(Math.round(b * 8) + 1274126177, 461845907);
    h = Math.imul(h ^ h >>> 15, 2246822519); h = Math.imul(h ^ h >>> 13, 3266489917); return ((h ^ h >>> 16) >>> 0) / 4294967296;
  };
  // a seeded row of numbers: R() 0..1, R(a) 0..a, R(a, b) a..b
  const dice = seed => { let i = 0; return (a = 1, b) => { const v = hash(seed, ++i); return b === undefined ? v * a : a + v * (b - a); }; };
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], k)).toString(16).padStart(2, '0')).join(''); };
  const fade = (c, a) => `rgba(${rgb(c).join(',')},${Math.round(a * 1000) / 1000})`;
  const ramp = (g, x0, y0, x1, y1, stops) => { const q = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => Array.isArray(s) ? q.addColorStop(s[0], s[1]) : q.addColorStop(i / (stops.length - 1), s)); return q; };
  const bloom = (g, x, y, r, col, a, ry = r) => {
    if (a <= 0 || r <= 0) return;
    g.save(); g.translate(x, y); g.scale(1, ry / r);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, fade(col, a)); q.addColorStop(.35, fade(col, a * .55)); q.addColorStop(.7, fade(col, a * .15)); q.addColorStop(1, fade(col, 0));
    g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
  };
  const oval = (g, x, y, rx, ry = rx, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
  const ring = (g, x, y, rx, ry = rx, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.stroke(); };
  const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const pen = (g, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; };
  // a soft curve through every point
  const curve = (g, pts, shut = false, join = false) => {
    const n = pts.length, at = i => shut ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
    if (!join) g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < (shut ? n : n - 1); i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
    }
    if (shut) g.closePath();
  };
  const blob = (g, pts) => { g.beginPath(); curve(g, pts, true); };
  const line = (g, pts) => { g.beginPath(); curve(g, pts); g.stroke(); };
  // the point and heading at u (0..1) along such a curve
  const along = (pts, u) => {
    const n = pts.length - 1, f = clamp(u) * n, i = Math.min(n - 1, Math.floor(f)), k = f - i, p = j => pts[clamp(j, 0, n)];
    const q = d => { const [a, b, c, e] = [p(i - 1)[d], p(i)[d], p(i + 1)[d], p(i + 2)[d]]; return [.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - e) * k * k + (3 * b - a - 3 * c + e) * k * k * k), .5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - e) * k + 3 * (3 * b - a - 3 * c + e) * k * k)]; };
    const [x, dx] = q(0), [y, dy] = q(1); return { x, y, a: Math.atan2(dy, dx) };
  };
  const star = (g, x, y, r, n = 5, inner = .45, a = -Math.PI / 2) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const q = a + i * Math.PI / n, l = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); } g.closePath(); };
  // every public function goes through here, so the canvas comes back as it was
  const tidy = draw => (g, ...args) => { g.save(); try { draw(g, ...args); } finally { g.restore(); } };

  /* =======================================================================
     The mother dragon. One head for every realm, so children know her again.
     Local units: the chin rests on y = 0, the nose points right, about 260 long.
     ======================================================================= */
  const HEAD = [[-120, -62], [-92, -96], [-52, -112], [-14, -108], [14, -92], [44, -74], [82, -72], [112, -74], [134, -62], [142, -42], [134, -20], [112, -6], [66, 1], [10, 2], [-40, 0], [-86, 4], [-124, 2]];
  const hornPath = (g, len = 1) => { g.beginPath(); g.moveTo(-34, -98); g.bezierCurveTo(-52 * len, -128, -92 * len, -152, -146 * len, -150); g.bezierCurveTo(-118 * len, -136, -92 * len, -114, -72, -88); g.closePath(); };
  function eye(g, x, y, open, glad, p) {
    // open 0 asleep, .5 half awake, 1 awake
    if (open < .06) { // lashes of a sleeper
      pen(g, p.line, 5); g.beginPath(); g.moveTo(x - 19, y - 3); g.quadraticCurveTo(x, y + 14, x + 20, y - 1); g.stroke();
      g.lineWidth = 3.6; g.beginPath(); for (const [a, b, c, d] of [[-13, 3, -18, 10], [-2, 7, -4, 15], [10, 5, 13, 12]]) { g.moveTo(x + a, y + b); g.lineTo(x + c, y + d); } g.stroke(); return;
    }
    const lid = lerp(13, -17, smooth(open)), low = glad ? 11 - 4 * glad : 13;
    g.save(); g.beginPath(); g.moveTo(x - 20, y); g.quadraticCurveTo(x - 4, y - 32, x + 20, y - 2); g.quadraticCurveTo(x + 4, y + low * 1.7, x - 20, y); g.closePath();
    g.fillStyle = p.white || '#fff8e6'; g.fill(); g.save(); g.clip();
    g.fillStyle = p.iris; oval(g, x + 3, y - 2, 12.5, 14); g.fillStyle = p.iris2; oval(g, x + 3, y + 4, 9, 7); g.fillStyle = p.pupil || '#2b2140'; oval(g, x + 4, y - 2, 6.4, 10.5);
    g.fillStyle = '#ffffff'; oval(g, x + 8, y - 8, 3.6);
    // the upper lid comes down over it
    g.fillStyle = p.lid || mix(p.body, p.shade, .3); g.beginPath(); g.moveTo(x - 30, y - 40); g.lineTo(x + 30, y - 40); g.lineTo(x + 24, y + lid - 1); g.quadraticCurveTo(x, y + lid + 7 * (1 - open) - 4, x - 24, y + lid + 2); g.fill();
    pen(g, p.line, 4.5); g.beginPath(); g.moveTo(x - 24, y + lid + 2); g.quadraticCurveTo(x, y + lid + 7 * (1 - open) - 4, x + 24, y + lid - 1); g.stroke(); g.restore();
    pen(g, p.line, 4); g.beginPath(); g.moveTo(x - 20, y); g.quadraticCurveTo(x - 4, y - 32, x + 20, y - 2); g.quadraticCurveTo(x + 4, y + low * 1.7, x - 20, y); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(x - 20, y); g.lineTo(x - 27, y - 5); g.moveTo(x - 15, y - 8); g.lineTo(x - 21, y - 14); g.stroke(); g.restore();
  }
  function frill(g, p) {
    // a soft three-pointed ear fin
    g.fillStyle = p.fin; g.beginPath(); g.moveTo(-58, -70); g.quadraticCurveTo(-96, -96, -142, -92); g.quadraticCurveTo(-128, -80, -126, -68); g.quadraticCurveTo(-144, -62, -158, -50); g.quadraticCurveTo(-138, -46, -128, -36); g.quadraticCurveTo(-138, -26, -140, -14); g.quadraticCurveTo(-94, -16, -60, -42); g.closePath(); g.fill();
    pen(g, p.finLine, 3); g.beginPath(); g.moveTo(-66, -62); g.quadraticCurveTo(-100, -78, -126, -84); g.moveTo(-68, -56); g.quadraticCurveTo(-106, -58, -142, -50); g.moveTo(-66, -50); g.quadraticCurveTo(-100, -36, -128, -22); g.stroke();
  }
  // p: body, top, belly, shade, line, horn, hornTip, hornLine, fin, finLine, blush, iris, iris2
  function head(g, x, y, s, { open = 0, smile = .5, glad = 0, tilt = 0, brow = open }, p) {
    g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s);
    g.save(); g.translate(20, -4); g.scale(.92, .96); g.fillStyle = mix(p.horn, p.shade, .45); hornPath(g); g.fill(); g.restore();
    g.fillStyle = ramp(g, 0, -112, 0, 6, [p.top, p.body, p.belly]); blob(g, HEAD); g.fill();
    g.save(); blob(g, HEAD); g.clip();
    g.fillStyle = fade(p.belly, .75); blob(g, [[142, -30], [100, -26], [52, -22], [14, -26], [-20, -18], [-60, 10], [60, 20], [150, 10]]); g.fill();
    g.fillStyle = fade(p.top, .5); blob(g, [[30, -92], [80, -84], [124, -78], [120, -62], [84, -60], [44, -62]]); g.fill();
    pen(g, fade(p.shade, .55), 3); for (const [a, b] of [[-62, -92], [-44, -98], [-26, -100], [-54, -82], [-36, -87]]) { g.beginPath(); g.arc(a, b, 8, .5, 2.6); g.stroke(); }
    g.restore();
    g.fillStyle = ramp(g, -34, -98, -146, -150, [p.horn, p.horn, p.hornTip]); hornPath(g); g.fill();
    pen(g, p.hornLine, 3); g.beginPath(); for (const k of [.2, .38, .56, .74]) { const a = lerp(-50, -128, k), b = lerp(-98, -147, Math.pow(k, .7)); g.moveTo(a - 6, b + 16 - k * 10); g.quadraticCurveTo(a - 1, b + 4, a + 8 - k * 5, b - 7 + k * 5); } g.stroke();
    frill(g, p);
    // mouth, nostril, brow, cheek
    pen(g, p.line, 4.5); g.beginPath(); g.moveTo(138, -30); g.bezierCurveTo(112, -20, 74, -16, 40, -20 - 2 * smile); g.quadraticCurveTo(24, -24 - 4 * smile, 15, -32 - 12 * smile); g.stroke();
    g.lineWidth = 3.5; g.beginPath(); g.moveTo(9, -29 - 12 * smile); g.quadraticCurveTo(15, -36 - 12 * smile, 23, -35 - 11 * smile); g.stroke();
    g.fillStyle = p.line; oval(g, 120, -52, 6, 4, -.5);
    g.fillStyle = fade(p.blush, .6); oval(g, -8, -34, 17, 10, -.1);
    pen(g, fade(p.line, .7), 4); g.beginPath(); g.moveTo(-12, -86 - 5 * brow); g.quadraticCurveTo(10, -96 - 9 * brow, 32, -78 - 2 * brow); g.stroke();
    g.save(); g.translate(8, -58); g.scale(1.28, 1.28); eye(g, 0, 0, open, glad, p); g.restore();
    g.restore();
  }
  // a band that follows a curve; wide(u) is its half width
  const ribbon = (g, pts, wide, n = 28) => { const a = [], b = []; for (let i = 0; i <= n; i++) { const u = i / n, q = along(pts, u), w = wide(u), c = -Math.sin(q.a) * w, d = Math.cos(q.a) * w; a.push([q.x + c, q.y + d]); b.unshift([q.x - c, q.y - d]); } g.beginPath(); curve(g, a); g.lineTo(b[0][0], b[0][1]); curve(g, b, false, true); g.closePath(); };
  // rounded plates along a back line; size follows a soft arch
  function plates(g, back, n, u0, u1, size, fill, edge, lean = .35) {
    for (let i = 0; i < n; i++) {
      const u = lerp(u0, u1, i / (n - 1)), q = along(back, u), s = size * (.5 + .5 * Math.sin(Math.PI * clamp((i + .7) / n)));
      g.save(); g.translate(q.x, q.y); g.rotate(q.a); g.beginPath(); g.moveTo(-s * .62, s * .35); g.quadraticCurveTo(-s * .5, -s * .5, -s * lean - s * .25, -s * 1.1); g.quadraticCurveTo(s * .45, -s * .7, s * .62, s * .35); g.closePath();
      g.fillStyle = fill; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = Math.max(1.5, s * .07); g.beginPath(); g.moveTo(-s * .5, -s * .78); g.quadraticCurveTo(s * .06, -s * .4, s * .1, s * .2); g.stroke(); } g.restore();
    }
  }

  /* ---- things that grow and drift, shared by the realms ---- */
  const ridge = (g, seed, base, amp, n, fill, lift) => {
    const pts = []; for (let i = -1; i <= n + 1; i++) { const u = i / n; pts.push([u * W, base - amp * (.15 + .85 * hash(seed, i + 9)) - (lift ? lift(u) : 0)]); }
    g.beginPath(); g.moveTo(-90, H + 4); g.lineTo(pts[0][0], pts[0][1]); curve(g, pts, false, true); g.lineTo(W + 90, H + 4); g.closePath(); g.fillStyle = fill; g.fill(); return pts;
  };
  const ridgeY = (pts, x) => { for (let i = 0; i < pts.length - 1; i++) if (x <= pts[i + 1][0]) return along(pts, (i + (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0])) / (pts.length - 1)).y; return pts[pts.length - 1][1]; };
  const mist = (g, y, h, col, a) => { g.fillStyle = ramp(g, 0, y - h, 0, y + h, [fade(col, 0), fade(col, a), fade(col, 0)]); g.fillRect(0, y - h, W, h * 2); };
  // one silhouette, a shaded side and a lit side; no see-through overlaps
  function tree(g, x, y, s, seed, [dark, mid, light, trunk]) {
    const R = dice(seed), puffs = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, d = i ? 1 : 0; puffs.push([Math.cos(a) * 34 * d + R(-5, 5), -92 + Math.sin(a) * 24 * d + R(-4, 4), R(20, 29)]); }
    const crown = (dx, dy, k) => { g.beginPath(); for (const [a, b, r] of puffs) { g.moveTo(a + dx + r * k, b + dy); g.arc(a + dx, b + dy, r * k, 0, TAU); } };
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = trunk; g.beginPath(); g.moveTo(-7, 4); g.quadraticCurveTo(-3, -30, -5, -70); g.lineTo(5, -70); g.quadraticCurveTo(3, -30, 9, 4); g.fill();
    pen(g, trunk, 4); g.beginPath(); g.moveTo(0, -44); g.quadraticCurveTo(10, -54, 16, -66); g.stroke();
    g.fillStyle = dark; crown(0, 0, 1); g.fill(); g.save(); g.clip();
    g.fillStyle = mid; crown(7, -9, .96); g.fill();
    g.fillStyle = light; for (const [a, b, r] of puffs) if (b < -84 || a > 20) { g.beginPath(); g.arc(a + 10, b - 9, r * .55, 0, TAU); g.fill(); }
    g.fillStyle = mid; for (let i = 0; i < 12; i++) oval(g, R(-40, 52), R(-130, -70), R(3, 7), R(2, 4), -.4);
    g.restore(); g.restore();
  }
  // puffs on a flat floor: [x, lift, radius]
  const PUFF = [[-62, 0, 19], [-36, 12, 28], [0, 22, 36], [36, 12, 29], [64, 1, 20]];
  function puffPath(g, grow = 0) { g.beginPath(); for (const [a, b, r] of PUFF) { g.moveTo(a + r + grow, -b); g.arc(a, -b, r + grow, 0, TAU); } g.roundRect(-82 - grow, -19, 166 + grow * 2, 38 + grow, 18); }
  function drift(g, x, y, s, lit, shade, a = 1) {
    g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha *= a; g.beginPath(); g.rect(-130, -100, 260, 119); g.clip();
    g.fillStyle = shade; puffPath(g); g.fill(); g.clip(); g.translate(3, -7); g.fillStyle = lit; puffPath(g, -1); g.fill(); g.restore();
  }
  const bird = (g, x, y, s, flap) => { g.beginPath(); g.moveTo(x - 11 * s, y - 5 * s * flap); g.quadraticCurveTo(x - 4 * s, y - 6 * s * flap, x, y); g.quadraticCurveTo(x + 4 * s, y - 6 * s * flap, x + 11 * s, y - 5 * s * flap); g.stroke(); };
  const tuft = (g, x, y, h, lean) => { g.moveTo(x - 1.6, y); g.quadraticCurveTo(x - .6, y - h * .6, x + lean, y - h); g.quadraticCurveTo(x + 1.2, y - h * .5, x + 1.8, y); };
  const bloomlet = (g, x, y, r, petal, heart, n = 5) => { g.fillStyle = petal; g.beginPath(); for (let k = 0; k < n; k++) { const a = k / n * TAU - .5; g.moveTo(x + Math.cos(a) * r + r * .72, y + Math.sin(a) * r); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * .72, 0, TAU); } g.fill(); g.fillStyle = heart; oval(g, x, y, r * .62); };

  /* =======================================================================
     Realm I: dawn meadow. The far hill is a dragon, fast asleep.
     ======================================================================= */
  function meadow(g, hour) {
    const k = smooth(hour), c = (a, b) => mix(a, b, k), sx = 905, sy = lerp(372, 128, k);
    g.fillStyle = ramp(g, 0, 0, 0, 560, [[0, c('#86a8da', '#78c6ee')], [.38, c('#c5c3e6', '#b4e1f0')], [.68, c('#ffd0b8', '#e6f4e2')], [1, c('#ffdfae', '#fff2cd')]]); g.fillRect(0, 0, W, H);
    bloom(g, sx, sy, 560, c('#ffe2a6', '#fff6cf'), .95); g.fillStyle = c('#fff3cf', '#fffdf0'); oval(g, sx, sy, 40);
    // long rays, wider as the sun climbs
    g.save(); for (let i = 0; i < 9; i++) { const a = .55 + i * .29 + hash(i, 4) * .1, w = .035 + hash(i, 6) * .05; g.fillStyle = (() => { const q = g.createRadialGradient(sx, sy, 50, sx, sy, 640); q.addColorStop(0, 'rgba(255,248,214,.34)'); q.addColorStop(1, 'rgba(255,248,214,0)'); return q; })(); g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a - w) * 700, sy + Math.sin(a - w) * 700); g.lineTo(sx + Math.cos(a + w) * 700, sy + Math.sin(a + w) * 700); g.fill(); } g.restore();
    for (const [x, y, s, a] of [[200, 262, 1.5, .45], [600, 214, 1.1, .35], [1060, 300, 1.3, .5]]) { g.save(); g.translate(x, y); g.scale(s, s * .55); g.fillStyle = fade(c('#ffe7d8', '#ffffff'), a); g.beginPath(); for (const [p, q, r] of [[-90, 4, 14], [-50, -2, 20], [0, -6, 24], [52, 0, 18], [96, 5, 12]]) { g.moveTo(p + r * 1.9, q); g.ellipse(p, q, r * 1.9, r * .7, 0, 0, TAU); } g.fill(); g.restore(); }
    ridge(g, 11, 470, 190, 9, ramp(g, 0, 270, 0, 480, [c('#b3b9dd', '#acd0e0'), c('#e6cfd6', '#d6eae0')]));
    ridge(g, 23, 480, 110, 12, ramp(g, 0, 360, 0, 500, [c('#a9b9d2', '#a2ccd2'), c('#dccfcf', '#cfe8d6')]));
    mist(g, 470, 90, c('#ffe6cc', '#f6fbe6'), .7);

    /* she lies curled, chin on the grass */
    const p = { top: c('#9dbdbf', '#93c9b4'), body: c('#87aab7', '#7cb7aa'), belly: c('#c3cdbd', '#b6dcb9'), shade: c('#7594a8', '#62a096'), line: c('#5b7b95', '#4a8788'), horn: c('#f6e3cb', '#f7edcf'), hornTip: c('#e2bd9f', '#e2c694'), hornLine: c('#cdaa92', '#cbb283'), fin: c('#a9c5b6', '#a6d7ae'), finLine: c('#7fa3a3', '#70ae90'), blush: '#f0a394', iris: '#f0b23c', iris2: '#ffdf7a' };
    const back = [[150, 585], [196, 505], [262, 440], [342, 404], [428, 352], [520, 298], [612, 276], [700, 302], [768, 354], [812, 404], [846, 440]];
    const fur = ramp(g, 0, 275, 0, 600, [p.top, p.body, p.belly]);
    plates(g, back, 15, .2, .93, 44, c('#8aa6bc', '#74b3a6'), c('#6f8eaa', '#5c9c93'));
    g.fillStyle = fur; g.beginPath(); curve(g, back); g.lineTo(900, 620); g.lineTo(150, 620); g.closePath(); g.fill();
    g.save(); g.clip();
    // the near flank, a folded wing and a row of soft scales
    g.fillStyle = fade(p.shade, .32); blob(g, [[196, 640], [214, 520], [286, 452], [372, 446], [440, 496], [462, 580], [440, 640]]); g.fill();
    g.fillStyle = fade(p.top, .7); blob(g, [[226, 640], [244, 532], [300, 476], [366, 468], [420, 510], [436, 590], [420, 640]]); g.fill();
    pen(g, fade(p.shade, .5), 4); for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const a = 640 + i * 26 - r * 10, b = 330 + r * 26 + i * 15 + Math.abs(4 - i) * -2; g.beginPath(); g.arc(a, b, 11, .4, 2.7); g.stroke(); }
    const wing = [[694, 372], [640, 334], [548, 334], [462, 376], [398, 440], [452, 436], [486, 470], [528, 442], [574, 490], [608, 448], [660, 484], [690, 440], [720, 420]];
    g.fillStyle = fade(p.shade, .35); g.save(); g.translate(0, 12); g.beginPath(); g.moveTo(694, 372); g.bezierCurveTo(640, 318, 500, 320, 392, 446); g.quadraticCurveTo(448, 428, 480, 474); g.quadraticCurveTo(522, 436, 566, 494); g.quadraticCurveTo(604, 446, 656, 488); g.quadraticCurveTo(690, 440, 694, 372); g.fill(); g.restore();
    g.fillStyle = ramp(g, 400, 330, 700, 480, [p.fin, p.top]); g.beginPath(); g.moveTo(694, 372); g.bezierCurveTo(640, 318, 500, 320, 392, 446); g.quadraticCurveTo(448, 428, 480, 474); g.quadraticCurveTo(522, 436, 566, 494); g.quadraticCurveTo(604, 446, 656, 488); g.quadraticCurveTo(690, 440, 694, 372); g.fill();
    pen(g, p.finLine, 5); g.beginPath(); g.moveTo(690, 374); g.bezierCurveTo(640, 322, 500, 324, 396, 443); g.stroke(); g.lineWidth = 3.5; g.beginPath(); g.moveTo(688, 376); g.quadraticCurveTo(560, 372, 482, 470); g.moveTo(688, 378); g.quadraticCurveTo(610, 400, 568, 490); g.moveTo(690, 380); g.quadraticCurveTo(662, 430, 657, 484); g.stroke();
    // meadow has grown over her while she slept
    const turf = c('#a9c49b', '#a3d78e'), turf2 = c('#c6d5a8', '#c9ec9f');
    g.fillStyle = turf; g.beginPath(); g.moveTo(140, 600); g.lineTo(150, 585); curve(g, back.slice(0, 7).map(([x, y]) => [x, y - 2]), false, true); g.bezierCurveTo(590, 318, 560, 300, 530, 326); g.bezierCurveTo(505, 318, 480, 352, 452, 356); g.bezierCurveTo(430, 388, 396, 384, 372, 424); g.bezierCurveTo(330, 420, 300, 444, 270, 470); g.bezierCurveTo(232, 490, 216, 540, 200, 600); g.fill();
    g.fillStyle = turf2; ribbon(g, back.slice(0, 7).map(([x, y]) => [x + 2, y + 3]), u => 7 * (1 - u * u)); g.fill();
    g.restore();
    // a spring leaves her side
    g.fillStyle = c('#dfe9f0', '#e6fbff'); g.beginPath(); g.moveTo(338, 441); g.quadraticCurveTo(354, 432, 368, 440); g.quadraticCurveTo(362, 500, 376, 590); g.lineTo(330, 590); g.quadraticCurveTo(342, 500, 338, 441); g.fill();
    pen(g, c('#b6cadd', '#a9dfee'), 2.5); g.beginPath(); g.moveTo(346, 448); g.quadraticCurveTo(350, 510, 344, 580); g.moveTo(358, 446); g.quadraticCurveTo(354, 510, 362, 580); g.stroke();
    const far = [c('#86a78f', '#7fbf7d'), c('#a2bf9b', '#9dd68a'), c('#c4d3a6', '#c6eb9c'), c('#9a8a86', '#a08872')];
    for (const [x, y, s, i] of [[262, 444, .34, 1], [288, 432, .44, 2], [316, 424, .3, 3], [452, 344, .36, 4], [478, 328, .27, 5]]) tree(g, x, y, s, i, far);
    // chest and folded paw under the chin
    g.fillStyle = p.body; blob(g, [[756, 640], [742, 520], [790, 470], [850, 500], [874, 560], [880, 640]]); g.fill();
    g.fillStyle = mix(p.body, p.belly, .5); blob(g, [[842, 566], [880, 546], [950, 548], [986, 566], [984, 600], [900, 612], [840, 600]]); g.fill();
    pen(g, fade(p.line, .55), 4); g.beginPath(); for (const x of [936, 958]) { g.moveTo(x, 556); g.quadraticCurveTo(x + 12, 564, x + 12, 580); } g.stroke();
    head(g, 880, 540, 1, { open: 0, smile: .6 }, p);
    mist(g, 590, 62, c('#ffe9d2', '#fbffe9'), .6);

    /* nearer meadows */
    const m1 = ridge(g, 37, 612, 46, 8, ramp(g, 0, 540, 0, 680, [c('#c3cf9f', '#c0e6a0'), c('#9dbb93', '#9bd38f')]));
    for (const [x, s, i] of [[64, .62, 11], [128, .46, 12], [1010, .5, 13], [1072, .68, 14], [1126, .52, 15]]) tree(g, x, ridgeY(m1, x) + 5, s, i, [c('#7fa586', '#79bf78'), c('#9cbd90', '#98d786'), c('#c9d79f', '#c8ef98'), c('#93807c', '#96806a')]);
    // her tail comes round through the grass
    const tail = [[206, 556], [222, 592], [300, 612], [430, 600], [560, 604], [676, 600], [742, 566]];
    g.fillStyle = fade(p.line, .22); ribbon(g, tail.map(([x, y]) => [x, y + 9]), u => Math.sqrt(Math.min(1, u * 9 + .05)) * (29 - 19 * u)); g.fill();
    g.fillStyle = p.fin; g.beginPath(); g.moveTo(726, 572); g.quadraticCurveTo(722, 536, 752, 512); g.quadraticCurveTo(764, 528, 788, 526); g.quadraticCurveTo(786, 566, 742, 582); g.closePath(); g.fill();
    pen(g, p.finLine, 3.5); g.beginPath(); g.moveTo(736, 568); g.quadraticCurveTo(750, 546, 756, 526); g.stroke();
    g.fillStyle = ramp(g, 0, 570, 0, 636, [p.top, p.body]); ribbon(g, tail, u => Math.sqrt(Math.min(1, u * 9 + .05)) * (29 - 19 * u)); g.fill();
    plates(g, tail.slice(2).map(([x, y], i) => [x, y - 20 + i * 3]), 8, .05, .88, 19, p.body, p.shade);
    pen(g, fade(p.belly, .8), 7); line(g, tail.slice(2).map(([x, y], i) => [x - 6, y + 11 - i * 2]));
    tree(g, 196, 640, .4, 18, [c('#7fa586', '#79bf78'), c('#9cbd90', '#98d786'), c('#c9d79f', '#c8ef98'), c('#93807c', '#96806a')]); tree(g, 168, 634, .28, 19, [c('#7fa586', '#79bf78'), c('#9cbd90', '#98d786'), c('#c9d79f', '#c8ef98'), c('#93807c', '#96806a')]);
    const R = dice(61); for (let i = 0; i < 90; i++) { const x = R(W), y = ridgeY(m1, x) + 10 + R(60); g.fillStyle = [c('#fff1dd', '#ffffff'), c('#f7bfc0', '#ffc3d3'), '#ffeaa0'][i % 3]; oval(g, x, y, 1.6 + (y - 590) * .012, 1.2 + (y - 590) * .008); }
    mist(g, 668, 50, c('#ffe9cf', '#ffffe8'), .5);
    const m2 = ridge(g, 53, 712, 60, 7, ramp(g, 0, 640, 0, H, [c('#a5c595', '#a3dc8c'), c('#82ab86', '#7cc283')]));
    pen(g, fade(c('#86ad86', '#7fc57e'), .8), 2); g.beginPath(); for (let i = 0; i < 120; i++) { const x = R(W), y = ridgeY(m2, x) + 8 + R(46); g.moveTo(x, y); g.lineTo(x + R(-3, 3), y - R(5, 10)); } g.stroke();
    for (let i = 0; i < 36; i++) { const x = R(W), y = ridgeY(m2, x) + 10 + R(40); bloomlet(g, x, y, 2.6, [c('#fff3e2', '#ffffff'), c('#f5b8c0', '#ffb9cf'), '#ffe78f'][i % 3], '#f6b64a'); }
    g.fillStyle = fade(c('#ffe3d2', '#ffffff'), .13); g.fillRect(0, 0, W, H);
  }
  function meadowLife(g, t, still) {
    for (const [x, y, s, v] of [[140, 92, .95, 5], [560, 58, .7, 3.6], [960, 104, 1.05, 4.4]]) drift(g, (x + t * v + 160) % (W + 320) - 160, y, s, '#fffaf2', '#f6e6e2', .85);
    // water in the spring
    pen(g, 'rgba(255,255,255,.75)', 2.4); g.beginPath(); for (let i = 0; i < 7; i++) { const u = (t * .42 + i / 7) % 1, x = 353 + (hash(i, 3) - .5) * (12 + u * 20), y = 446 + u * u * 112; g.moveTo(x, y); g.lineTo(x, y + 7 + u * 10); } g.stroke();
    // her breath warms the morning air
    const b = (t * .16) % 1; g.fillStyle = '#ffffff'; for (let i = 0; i < 3; i++) { const u = (b + i * .12) % 1; g.globalAlpha = Math.sin(u * Math.PI) * .42; oval(g, 1020 + u * 54 + i * 7, 462 - u * 26, 5 + u * 11, 4 + u * 7); } g.globalAlpha = 1;
    pen(g, 'rgba(84,110,140,.6)', 2); for (let i = 0; i < 5; i++) { const x = (i * 34 + hash(i, 2) * 26 + t * 21) % (W + 300) - 150, y = 214 + Math.sin(t * .5 + i) * 9 + i % 3 * 17; bird(g, x, y, .8 + hash(i, 5) * .35, still ? .8 : Math.sin(t * 7 + i * 1.7)); }
    // dandelion seeds
    g.fillStyle = '#ffffff'; pen(g, 'rgba(255,255,255,.8)', 1); for (let i = 0; i < 16; i++) { const x = (hash(i, 31) * W + t * (9 + hash(i, 7) * 9)) % (W + 40) - 20, y = 330 + hash(i, 13) * 330 + Math.sin(t * .8 + i) * 12; g.globalAlpha = .5 + .3 * Math.sin(t + i * 2); oval(g, x, y, 1.9); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + 6); g.stroke(); } g.globalAlpha = 1;
  }

  /* =======================================================================
     Realm II: windy cliffs in the afternoon. The headland has a neck, a horn and a smile.
     Drawn facing right and mirrored, so she looks out to sea on the left.
     ======================================================================= */
  const MILLS = [[842, 274, .92], [1046, 284, 1.16], [694, 306, .62]], FALLS2 = [[1116, 374, 660]];
  function windmill(g, x, y, s, [wall, shade, roof, dark]) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = wall; g.beginPath(); g.moveTo(-17, 6); g.lineTo(-11, -56); g.lineTo(11, -56); g.lineTo(17, 6); g.fill();
    g.fillStyle = shade; g.beginPath(); g.moveTo(5, 6); g.lineTo(3, -56); g.lineTo(11, -56); g.lineTo(17, 6); g.fill();
    g.fillStyle = roof; g.beginPath(); g.moveTo(-15, -54); g.quadraticCurveTo(-10, -76, 0, -80); g.quadraticCurveTo(10, -76, 15, -54); g.fill();
    g.fillStyle = dark; box(g, -5, -12, 10, 18, [5, 5, 0, 0]); g.fill(); box(g, -3, -38, 6, 8, 3); g.fill(); g.restore();
  }
  function sails(g, x, y, s, a, cloth, wood) {
    g.save(); g.translate(x, y - 58 * s); g.rotate(a); g.scale(s, s);
    for (let i = 0; i < 4; i++) { g.rotate(TAU / 4); g.fillStyle = cloth; g.beginPath(); g.moveTo(2, -10); g.lineTo(15, -14); g.lineTo(13, -50); g.lineTo(2, -52); g.fill(); pen(g, wood, 2.4); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -54); g.stroke(); g.lineWidth = 1.1; g.beginPath(); for (let k = 0; k < 4; k++) { g.moveTo(1, -18 - k * 10); g.lineTo(14, -20 - k * 9); } g.stroke(); }
    g.fillStyle = wood; oval(g, 0, 0, 4); g.restore();
  }
  function cottage(g, x, y, s, flip, [wall, shade, roof, dark]) {
    g.save(); g.translate(x, y); g.scale(flip ? -s : s, s); g.fillStyle = wall; g.fillRect(-16, -16, 32, 20); g.fillStyle = shade; g.fillRect(6, -16, 10, 20);
    g.fillStyle = roof; g.beginPath(); g.moveTo(-21, -14); g.lineTo(-10, -30); g.lineTo(12, -30); g.lineTo(21, -14); g.closePath(); g.fill(); g.fillStyle = dark; box(g, -11, -9, 7, 13, [3, 3, 0, 0]); g.fill(); g.fillRect(-1, -9, 5, 5); g.restore();
  }
  function cliffs(g, hour) {
    const k = smooth(hour), c = (a, b) => mix(a, b, k), sx = lerp(620, 300, k), sy = lerp(96, 292, k);
    g.fillStyle = ramp(g, 0, 0, 0, 520, [[0, c('#7fc3ee', '#86b6e6')], [.45, c('#b6e0f4', '#cfdcea')], [.78, c('#e6f2ee', '#ffe3b9')], [1, c('#fdf3de', '#ffcf9c')]]); g.fillRect(0, 0, W, H);
    bloom(g, sx, sy, 480, c('#fffbe6', '#ffeebb'), .95); g.fillStyle = c('#fffef4', '#fff6d8'); oval(g, sx, sy, 36);
    // high wind: long combed clouds
    for (let i = 0; i < 11; i++) { const x = hash(i, 71) * W, y = 60 + hash(i, 72) * 270, l = 90 + hash(i, 73) * 210; g.fillStyle = fade(c('#ffffff', '#fff1dc'), .28 + hash(i, 74) * .3); g.beginPath(); g.moveTo(x - l, y); g.quadraticCurveTo(x - l * .2, y - 15, x + l * .7, y - 9); g.quadraticCurveTo(x + l * .9, y - 15, x + l, y - 20); g.quadraticCurveTo(x + l * .8, y + 1, x + l * .3, y + 3); g.quadraticCurveTo(x - l * .4, y + 6, x - l, y); g.fill(); }
    // the sea, with the light lying on it
    const sea = 462; g.fillStyle = ramp(g, 0, sea, 0, H, [c('#bfe3ea', '#f3dcc0'), c('#93cfe0', '#a9cbd6'), c('#7cbfd6', '#86b9cf')]); g.fillRect(0, sea, W, H - sea);
    pen(g, 'rgba(255,255,255,.5)', 2); g.beginPath(); for (let i = 0; i < 80; i++) { const v = hash(i, 81), y = sea + 6 + v * v * 240, x = i % 2 ? sx + (hash(i, 82) - .5) * (60 + v * 240) : hash(i, 82) * W, l = 5 + v * 26; g.moveTo(x - l, y); g.lineTo(x + l, y); } g.stroke();
    // far stacks
    // the grass is the shape itself, the rock the same shape a little lower
    const stack = (x, y, s, pts) => {
      const q = pts.map(([a, b]) => [x + a * s, y + b * s]), rock = ramp(g, 0, y - 110 * s, 0, y, [c('#b9cdd0', '#e9bd9c'), c('#dfe9e6', '#f9e0c2')]);
      g.fillStyle = c('#b9d3ad', '#d6d29c'); g.beginPath(); curve(g, q); g.closePath(); g.fill(); g.save(); g.clip(); g.translate(0, 9 * s + 2); g.fillStyle = rock; g.beginPath(); curve(g, q); g.lineTo(x + 110 * s, y + 20); g.lineTo(x - 110 * s, y + 20); g.closePath(); g.fill();
      pen(g, 'rgba(255,255,255,.28)', 2.5 * s + 1); for (const d of [-44, -22]) { g.beginPath(); g.moveTo(x - 90 * s, y + d * s); g.quadraticCurveTo(x, y + (d - 9) * s, x + 110 * s, y + (d + 5) * s); g.stroke(); } g.restore();
    };
    stack(92, 476, 1, [[-76, 0], [-62, -52], [-52, -92], [-22, -108], [14, -98], [30, -70], [52, -58], [78, -50], [88, -22], [104, 0]]); stack(214, 474, .5, [[-50, 0], [-34, -70], [-12, -92], [14, -82], [26, -40], [44, 0]]); stack(486, 473, .62, [[-90, 0], [-70, -44], [-34, -62], [-6, -96], [26, -88], [44, -42], [84, -26], [100, 0]]);
    mist(g, 468, 40, c('#ffffff', '#ffe9cc'), .6);

    const p = { top: c('#f1dec0', '#f6d9ae'), body: c('#e3bf9f', '#e8b48e'), belly: c('#f5e6cd', '#f9e2bd'), shade: c('#c99880', '#cd8f72'), line: c('#a87463', '#a8674f'), horn: '#fbf0da', hornTip: c('#e7c6a4', '#ebc08f'), hornLine: '#d9b48f', fin: c('#e2a689', '#e59c78'), finLine: c('#bf7f68', '#c0755a'), blush: '#ef8f78', iris: '#f0b23c', iris2: '#ffdf7a' };
    g.save(); g.translate(W, 0); g.scale(-1, 1);
    const back = [[-60, 318], [70, 290], [200, 268], [330, 272], [450, 302], [548, 350], [620, 408], [690, 448], [752, 454]];
    plates(g, back, 15, .2, .97, 46, p.fin, p.finLine);
    // the rock she rests on
    g.fillStyle = ramp(g, 0, 520, 0, 730, [c('#dcb896', '#dfac86'), c('#c59a84', '#c68c70')]); g.beginPath(); g.moveTo(636, 740); g.lineTo(652, 560); g.quadraticCurveTo(690, 528, 800, 530); g.quadraticCurveTo(960, 524, 1000, 544); g.quadraticCurveTo(1010, 600, 1056, 740); g.fill();
    pen(g, fade(p.line, .22), 4); for (let i = 0; i < 4; i++) line(g, [[660 - i * 4, 574 + i * 30], [780, 566 + i * 32], [900, 572 + i * 30], [1006 + i * 8, 566 + i * 33]]);
    // headland: a body made of bands of cream and terracotta
    const land = () => { g.beginPath(); g.moveTo(-60, H); g.lineTo(-60, 318); curve(g, back, false, true); g.bezierCurveTo(800, 500, 770, 560, 700, 566); g.bezierCurveTo(640, 560, 600, 560, 580, 600); g.bezierCurveTo(566, 640, 580, 680, 574, H); g.closePath(); };
    g.fillStyle = ramp(g, 0, 270, 0, H, [p.top, p.body, c('#d3a48c', '#d3977a')]); land(); g.fill(); g.save(); g.clip();
    for (let i = 0; i < 9; i++) { g.fillStyle = fade([c('#f8ead2', '#fbe6c4'), p.shade, c('#e9a98b', '#ea9f7c')][i % 3], [.5, .26, .38][i % 3]); const q = 34 + i * 40, d = back.map(([x, y], j) => [x - q * .55 * (j / 8), y + q * (1 - .15 * (j / 8)) + Math.sin(j * 1.7 + i) * 5]); ribbon(g, d, u => 6 + 5 * Math.sin(u * 9 + i * 2)); g.fill(); }
    pen(g, fade(p.shade, .5), 4); for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(500 + i * 29 - r * 15, 372 + r * 25 + i * 15, 12, .4, 2.7); g.stroke(); }
    // wing folded down the cliff face
    const wing = () => { g.beginPath(); g.moveTo(446, 352); g.bezierCurveTo(360, 296, 190, 316, 70, 470); g.quadraticCurveTo(136, 452, 166, 520); g.quadraticCurveTo(220, 482, 262, 566); g.quadraticCurveTo(314, 508, 372, 560); g.quadraticCurveTo(440, 480, 446, 352); g.closePath(); };
    g.save(); g.translate(-6, 16); g.fillStyle = fade(p.line, .24); wing(); g.fill(); g.restore();
    g.fillStyle = ramp(g, 90, 330, 420, 560, [c('#f0c3a4', '#f3b892'), p.fin]); wing(); g.fill();
    pen(g, p.finLine, 5); g.beginPath(); g.moveTo(444, 354); g.bezierCurveTo(358, 300, 190, 320, 74, 467); g.stroke(); g.lineWidth = 3.6; g.beginPath(); g.moveTo(442, 356); g.quadraticCurveTo(280, 364, 168, 514); g.moveTo(442, 358); g.quadraticCurveTo(330, 410, 263, 560); g.moveTo(444, 360); g.quadraticCurveTo(410, 470, 373, 556); g.stroke();
    // grass along the crest
    const turf = c('#b8cf8e', '#cdc987'), lit = c('#d9e7a6', '#eadf9e');
    g.fillStyle = turf; g.beginPath(); g.moveTo(-60, 300); curve(g, back.slice(0, 6).map(([x, y]) => [x, y - 3]), false, true); for (let i = 0; i <= 14; i++) { const q = along(back.slice(0, 6), 1 - i / 14); g.quadraticCurveTo(q.x + 18, q.y + 34 - (i < 3 ? 14 : 0), q.x, q.y + 16 + hash(i, 8) * 12 - (i < 2 ? 12 : 0)); } g.closePath(); g.fill();
    g.fillStyle = lit; ribbon(g, back.slice(0, 6).map(([x, y]) => [x, y + 3]), u => 6 * (1 - u * u)); g.fill();
    g.restore();
    g.fillStyle = p.body; blob(g, [[700, 560], [720, 528], [800, 524], [880, 530], [904, 548], [890, 566], [780, 572]]); g.fill();
    pen(g, fade(p.line, .5), 4); g.beginPath(); for (const x of [848, 872]) { g.moveTo(x, 534); g.quadraticCurveTo(x + 12, 542, x + 11, 560); } g.stroke();
    head(g, 800, 528, 1, { open: 0, brow: k, smile: lerp(.5, .9, k) }, p);
    g.restore();

    // people live on her back and think it is a hill
    const m = [c('#fff6e4', '#fff0d2'), c('#ecd9c2', '#f0d3ae'), c('#dd8d6d', '#dc8160'), c('#a98372', '#a67660')];
    for (const [x, y, s, f] of [[742, 300, .62, 0], [776, 290, .74, 1], [902, 276, .7, 0], [938, 276, .82, 1], [978, 280, .66, 0]]) cottage(g, x, y, s, f, m);
    for (const [x, y, s] of MILLS) windmill(g, x, y, s, m);
    const leaf = [c('#a3b985', '#b7b27c'), c('#bdd093', '#cec588'), c('#d8e5a9', '#e8dc9f'), '#a88a76']; for (const [x, y, s, i] of [[806, 284, .28, 31], [1008, 284, .32, 32], [1096, 292, .4, 33], [660, 326, .26, 34]]) tree(g, x, y, s, i, leaf);
    for (const [x, y0, y1] of FALLS2) { g.fillStyle = 'rgba(244,252,255,.9)'; g.beginPath(); g.moveTo(x - 9, y0); g.quadraticCurveTo(x, y0 - 7, x + 9, y0); g.quadraticCurveTo(x + 8, (y0 + y1) / 2, x + 15, y1); g.lineTo(x - 15, y1); g.quadraticCurveTo(x - 8, (y0 + y1) / 2, x - 9, y0); g.fill(); pen(g, c('#b9dfea', '#d8d9d4'), 2); g.beginPath(); g.moveTo(x - 3, y0 + 8); g.lineTo(x - 5, y1 - 6); g.moveTo(x + 4, y0 + 20); g.lineTo(x + 6, y1 - 20); g.stroke(); }
    mist(g, 640, 70, c('#ffffff', '#fff0d8'), .7);

    /* near cliffs, low and pale */
    const near = (pts, seed, a, b, grass, edge) => {
      const shape = () => { g.beginPath(); g.moveTo(pts[0][0], H + 4); g.lineTo(pts[0][0], pts[0][1]); curve(g, pts, false, true); g.lineTo(pts[pts.length - 1][0], H + 4); g.closePath(); };
      g.fillStyle = ramp(g, 0, 600, 0, H, [a, b]); shape(); g.fill(); g.save(); shape(); g.clip();
      for (let i = 0; i < 4; i++) { pen(g, fade(p.shade, .3), 5); line(g, pts.map(([x, y], j) => [x, y + 30 + i * 22 + Math.sin(j * 2 + i) * 4])); }
      g.fillStyle = grass; ribbon(g, pts, u => 13 + 4 * Math.sin(u * 40 + seed)); g.fill(); g.fillStyle = edge; ribbon(g, pts.map(([x, y]) => [x, y + 2]), () => 4); g.fill(); g.restore();
    };
    near([[-20, 626], [70, 618], [180, 640], [262, 690], [330, 760]], 1, c('#eed3b6', '#efc8a2'), c('#dcae94', '#dca183'), turf, lit);
    near([[420, 770], [500, 700], [620, 676], [780, 682], [930, 652], [1060, 636], [1180, 622]], 2, c('#f0d6b9', '#f1caa4'), c('#dcae94', '#dca183'), turf, lit);
    g.fillStyle = fade(c('#ffffff', '#fff0da'), .12); g.fillRect(0, 0, W, H);
  }
  function cliffLife(g, t, still) {
    for (const [x, y, s, v] of [[90, 106, .8, 17], [470, 64, .62, 13], [880, 128, .9, 19], [1230, 88, .7, 15]]) drift(g, (x + t * v + 160) % (W + 320) - 160, y, s, '#ffffff', '#e8eef2', .8);
    MILLS.forEach(([x, y, s], i) => sails(g, x, y, s, t * (.7 + i * .12) + i, '#fffaf0', '#a98372'));
    pen(g, 'rgba(255,255,255,.85)', 2.4); g.beginPath(); for (const [x, y0, y1] of FALLS2) for (let i = 0; i < 7; i++) { const u = (t * .38 + i / 7 + x) % 1, a = x + (hash(i, x) - .5) * (12 + u * 12), b = y0 + 6 + u * u * (y1 - y0 - 30); g.moveTo(a, b); g.lineTo(a, b + 8 + u * 12); } g.stroke();
    pen(g, 'rgba(120,128,146,.65)', 2.2); for (let i = 0; i < 6; i++) { const a = t * .22 + i * 1.05, x = 250 + Math.cos(a) * (120 + i * 16), y = 250 + Math.sin(a) * 42 + i * 9; bird(g, x, y, .9 + hash(i, 5) * .5, still ? .8 : Math.sin(t * 5 + i * 1.9) * .6 + .5); }
    // ribbons of wind and a few loose petals
    pen(g, '#ffffff', 2); for (let i = 0; i < 5; i++) { const u = (t * .12 + i * .2) % 1, x = u * (W + 460) - 300, y = 180 + hash(i, 41) * 330; g.globalAlpha = Math.sin(u * Math.PI) * .5; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 60, y - 16, x + 110, y + 14, x + 176, y - 4); g.bezierCurveTo(x + 204, y - 14, x + 196, y - 32, x + 182, y - 26); g.stroke(); }
    g.fillStyle = '#e9967a'; for (let i = 0; i < 9; i++) { const u = (t * .09 + hash(i, 51)) % 1; g.globalAlpha = .6; oval(g, u * (W + 80) - 40, 220 + hash(i, 52) * 380 + Math.sin(t + i) * 18, 4, 2, t * 1.3 + i); } g.globalAlpha = 1;
  }

  /* =======================================================================
     Realm III: the glowing mine at night. Crystals grow along her spine; one eye is half open.
     ======================================================================= */
  const GEM = [['#2b7f93', '#56c6cb', '#b9f6ea'], ['#7a4fa8', '#b98be6', '#f0d9ff'], ['#a84f86', '#ee90bd', '#ffdcec']];
  // one crystal: a leaning prism with a lit and a shaded face; the foot sits on x,y
  function shard(g, x, y, w, h, a, [dark, mid, light], edge) {
    g.save(); g.translate(x, y); g.rotate(a); const s = h * .78;
    g.fillStyle = mid; poly(g, [[-w / 2, 3], [-w / 2, -s], [-w * .06, -h], [w / 2, -s + w * .16], [w / 2, 3]]); g.fill();
    g.fillStyle = dark; poly(g, [[w * .14, 3], [w * .1, -s + w * .2], [-w * .06, -h], [w / 2, -s + w * .16], [w / 2, 3]]); g.fill();
    g.fillStyle = light; poly(g, [[-w / 2, 3], [-w / 2, -s], [-w * .06, -h], [-w * .22, -s + w * .05], [-w * .24, 3]]); g.fill();
    if (edge) { pen(g, edge, 2); poly(g, [[-w / 2, 3], [-w / 2, -s], [-w * .06, -h], [w / 2, -s + w * .16], [w / 2, 3]]); g.stroke(); } g.restore();
  }
  function cluster(g, x, y, s, seed, cols, n = 5, edge) { const R = dice(seed), o = []; for (let i = 0; i < n; i++) o.push([(i - (n - 1) / 2), R(.75, 1.15)]); o.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])); for (const [i, k] of o) shard(g, x + i * 9 * s, y, (11 + 3 * k) * s, (46 - Math.abs(i) * 11) * k * s, i * .24, cols, edge); }
  const LAMPS = [[1010, 236], [912, 262], [1098, 300]];
  function mine(g, hour) {
    const k = smooth(hour), c = (a, b) => mix(a, b, k);
    g.fillStyle = ramp(g, 0, 0, 0, H, [[0, '#62589c'], [.45, c('#8d83c4', '#978cca')], [.8, c('#86aecb', '#93c6d0')], [1, c('#76a4c2', '#82bccb')]]); g.fillRect(0, 0, W, H);
    // a great hole in the roof, and the night outside
    const hole = [[104, 88], [172, 62], [236, 26], [330, 40], [420, 18], [520, 58], [560, 104], [618, 134], [588, 196], [520, 226], [486, 272], [400, 268], [322, 300], [232, 276], [176, 284], [132, 222], [88, 190], [112, 140]];
    bloom(g, 340, 190, 460, '#c9d2ff', .55);
    // moonlight falls across her
    g.fillStyle = ramp(g, 380, 130, 640, 620, ['rgba(226,232,255,.42)', 'rgba(226,232,255,0)']); g.beginPath(); g.moveTo(190, 262); g.lineTo(560, 200); g.lineTo(930, 640); g.lineTo(380, 660); g.fill();
    g.save(); poly(g, hole); g.fillStyle = ramp(g, 0, 30, 0, 300, [c('#3d478f', '#465099'), c('#6675bd', '#8f86c9'), c('#97a5dc', '#dba9c9')]); g.fill(); g.clip();
    g.fillStyle = '#ffffff'; for (let i = 0; i < 60; i++) { g.globalAlpha = .35 + hash(i, 93) * .6; oval(g, 90 + hash(i, 91) * 510, 30 + hash(i, 92) * 240, .8 + hash(i, 94) * 1.3); } g.globalAlpha = 1;
    const mx = lerp(300, 452, k), my = lerp(120, 138, k); bloom(g, mx, my, 120, '#f3f1ff', .8); g.fillStyle = '#fdfaf0'; oval(g, mx, my, 34); g.fillStyle = '#e6e1ee'; for (const [a, b, r] of [[-10, -6, 7], [9, 8, 9], [10, -13, 5], [-12, 13, 4]]) oval(g, mx + a, my + b, r);
    g.fillStyle = c('#7f8bc9', '#b394c6'); g.beginPath(); curve(g, [[60, 300], [150, 236], [240, 262], [330, 222], [430, 258], [520, 210], [640, 260], [640, 320]]); g.lineTo(60, 320); g.fill(); g.restore();
    // broken rim of the roof, lit by the moon
pen(g, 'rgba(72,62,122,.45)', 9); poly(g, hole); g.stroke(); pen(g, 'rgba(232,228,255,.75)', 4); g.beginPath(); hole.slice(7, 17).forEach(([x, y], i) => i ? g.lineTo(x, y + 3) : g.moveTo(x, y + 3)); g.stroke();
    // walls in slabs, lighter with distance
    const R = dice(97);
    const slab = (pts, a, b) => { g.fillStyle = ramp(g, 0, 0, 0, 640, [a, b]); poly(g, pts); g.fill(); };
    slab([[700, 0], [W, 0], [W, 640], [950, 640], [906, 470], [930, 330], [860, 220], [800, 170], [742, 70]], '#6a60a5', '#8f8ec8');
    slab([[860, 0], [W, 0], [W, 640], [1048, 640], [1010, 500], [1042, 380], [985, 250], [930, 150]], '#5d5398', '#8481bd');
    slab([[0, 0], [70, 0], [60, 120], [104, 250], [70, 380], [120, 500], [88, 640], [0, 640]], '#5d5398', '#8481bd');
    for (let i = 0; i < 22; i++) { const x = i % 2 ? R(960, 1150) : R(-20, 60), y = R(20, 560), s = R(40, 90); g.fillStyle = i % 3 ? 'rgba(222,214,255,.07)' : 'rgba(60,48,110,.07)'; poly(g, [[x, y], [x + s * .8, y - s * .5], [x + s, y + s * .5], [x + s * .3, y + s * .9]]); g.fill(); }
    for (let i = 0; i < 17; i++) { const x = 620 + i * 33 + R(-8, 8), h = R(24, 92) * (i % 3 ? .6 : 1); g.fillStyle = i % 2 ? '#5a5094' : '#675da2'; g.beginPath(); g.moveTo(x - 15, 0); g.quadraticCurveTo(x - 4, h * .5, x, h); g.quadraticCurveTo(x + 5, h * .5, x + 15, 0); g.fill(); }
    // old mine works: a trestle and hanging lamps
    pen(g, '#6b5a8c', 7); g.beginPath(); for (const x of [948, 1010, 1072, 1134]) { g.moveTo(x, 420); g.lineTo(x - 8, 640); g.moveTo(x, 420); g.lineTo(x + 8, 640); } g.stroke(); g.lineWidth = 4; g.beginPath(); for (const x of [948, 1010, 1072]) { g.moveTo(x, 440); g.lineTo(x + 62, 530); g.moveTo(x + 62, 440); g.lineTo(x, 530); g.moveTo(x - 4, 534); g.lineTo(x + 70, 534); } g.stroke();
    g.fillStyle = '#75639a'; g.fillRect(922, 410, 240, 12); pen(g, '#a697c9', 3); g.beginPath(); g.moveTo(922, 408); g.lineTo(W, 408); g.stroke();
    g.fillStyle = '#6b5a8c'; poly(g, [[1046, 372], [1104, 372], [1096, 400], [1054, 400]]); g.fill(); oval(g, 1060, 402, 6); oval(g, 1090, 402, 6); cluster(g, 1075, 374, .5, 5, GEM[0], 5);

    /* the dragon, grown together with the rock */
    const glowy = lerp(.35, .62, k);
    const p = { top: '#a79cdb', body: '#8c80c6', belly: '#a9b6dc', shade: '#6a5ea8', line: '#4d4288', horn: '#dcd5f5', hornTip: '#9fe2df', hornLine: '#a99dd6', fin: '#a58fda', finLine: '#7565b5', blush: '#e58fc0', iris: '#ffb640', iris2: '#ffe58a', white: '#fff3cf', lid: '#9488cc' };
    const back = [[120, 660], [166, 540], [232, 446], [322, 372], [428, 332], [530, 346], [606, 398], [660, 452]];
    bloom(g, 400, 420, 330, '#9ff0e4', glowy * .7);
    for (let i = 0; i < 12; i++) { const q = along(back, .2 + i * .068), s = Math.sin(Math.PI * clamp((i + 1) / 13)); g.save(); g.translate(q.x, q.y); g.rotate(q.a - .22); shard(g, -7, 10, 20 * s + 8, 64 * s + 16, -.26, GEM[i % 3 === 1 ? 1 : 0].map(h => mix(h, '#b6b2e2', .3))); shard(g, 6, 10, 25 * s + 9, 88 * s + 18, .02, GEM[i % 3 === 1 ? 1 : 0].map(h => mix(h, '#b6b2e2', .22))); g.restore(); }
    const bodyPath = () => { g.beginPath(); curve(g, back); g.lineTo(760, 660); g.closePath(); };
    g.fillStyle = ramp(g, 0, 330, 0, 660, [p.top, p.body, '#8fa6d2']); bodyPath(); g.fill(); g.save(); g.clip();
    g.fillStyle = fade(p.shade, .3); blob(g, [[150, 690], [176, 560], [250, 496], [340, 500], [410, 560], [424, 690]]); g.fill();
    g.fillStyle = fade(p.top, .5); blob(g, [[184, 690], [208, 580], [264, 528], [332, 526], [386, 580], [396, 690]]); g.fill();
    pen(g, fade(p.shade, .55), 4); for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(352 + i * 30 - r * 8, 378 + r * 29 + Math.abs(i - 3) * 6, 13, .4, 2.7); g.stroke(); }
    // veins of light in the stone of her side
    pen(g, fade('#c8fff2', .35 + glowy * .5), 3.5); for (const v of [[[210, 480], [244, 520], [236, 566], [276, 600]], [[300, 400], [318, 440], [300, 470]], [[430, 348], [424, 388], [450, 420], [440, 470], [470, 520]], [[450, 420], [490, 436]]]) { g.beginPath(); v.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    g.restore();
    // paws under the chin
    g.fillStyle = p.body; blob(g, [[520, 690], [520, 560], [600, 500], [690, 540], [720, 600], [720, 690]]); g.fill();
    g.fillStyle = ramp(g, 0, 590, 0, 660, [p.top, p.body]); blob(g, [[620, 620], [680, 594], [800, 592], [880, 602], [896, 628], [860, 652], [640, 656]]); g.fill();
    pen(g, fade(p.line, .6), 5); g.beginPath(); for (const x of [824, 852]) { g.moveTo(x, 600); g.quadraticCurveTo(x + 15, 612, x + 13, 634); } g.stroke();
    head(g, 700, 596, 1.34, { open: lerp(.46, .64, k), smile: lerp(.5, .8, k) }, p);
    bloom(g, 712, 522, 84, '#ffe2a0', lerp(.16, .34, k));
    for (const [x, y, s, i, q] of [[560, 480, .5, 3, 0], [590, 470, .36, 4, 2]]) cluster(g, x, y, s, i, GEM[q].map(h => mix(h, '#b6b2e2', .25)), 4);

    // a still lake that gives the glow back
    g.fillStyle = ramp(g, 0, 628, 0, H, [c('#9fdcdc', '#b0ece2'), c('#6fb4c8', '#7ecbd2'), c('#5f93b8', '#68a8c2')]); g.beginPath(); g.moveTo(0, H); g.lineTo(0, 644); curve(g, [[0, 644], [200, 636], [460, 644], [720, 640], [960, 634], [W, 642]], false, true); g.lineTo(W, H); g.fill();
    pen(g, 'rgba(240,255,252,.6)', 2); g.beginPath(); for (let i = 0; i < 46; i++) { const v = hash(i, 101), x = hash(i, 102) * W, y = 650 + v * 66, l = 8 + v * 30; g.moveTo(x - l, y); g.lineTo(x + l, y); } g.stroke();
    for (const [x, y, s, i, q, n] of [[60, 652, 1.5, 21, 0, 6], [150, 664, .9, 22, 1, 5], [958, 660, .9, 23, 2, 5], [1034, 668, 1.25, 24, 0, 6], [1120, 662, 1.5, 25, 1, 5]]) { bloom(g, x, y - 26 * s, 80 * s, GEM[q][2], .5 * glowy + .15); cluster(g, x, y, s, i, GEM[q].map(h => mix(h, '#a9b6dc', .18)), n); }
    mist(g, 640, 54, '#d6f3f2', .4);
    for (const [x, y] of LAMPS) { pen(g, '#5b4c80', 2); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y - 16); g.stroke(); bloom(g, x, y, 90, '#ffe0a0', .5); }
    g.fillStyle = 'rgba(226,222,255,.12)'; g.fillRect(0, 0, W, H);
  }
  function mineLife(g, t, still) {
    const beat = Math.pow(.5 + .5 * Math.sin(t * 1.5), 3);
    bloom(g, 420, 470, 190, '#b6fff0', .12 + beat * .2);
    for (const [i, [x, y]] of LAMPS.entries()) { g.save(); g.translate(x, 0); g.rotate(Math.sin(t * .8 + i * 2) * .018); pen(g, '#5b4c80', 2); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, y - 14); g.stroke(); g.fillStyle = '#54457c'; box(g, -7, y - 15, 14, 5, 2); g.fill(); box(g, -7, y + 9, 14, 4, 2); g.fill(); g.fillStyle = '#ffd98a'; box(g, -6, y - 10, 12, 19, 4); g.fill(); g.fillStyle = '#fff6d8'; oval(g, 0, y + 1, 3, 5 + Math.sin(t * 5 + i) * .8); g.restore(); }
    // glowing dust
    for (let i = 0; i < 34; i++) { const u = (t * (.02 + hash(i, 3) * .03) + hash(i, 4)) % 1, x = hash(i, 5) * W + Math.sin(t * .5 + i) * 16, y = 660 - u * 560; g.globalAlpha = Math.sin(u * Math.PI) * (.45 + .3 * Math.sin(t * 1.6 + i * 2)); g.fillStyle = i % 3 ? '#d9fff5' : '#ffe9f6'; oval(g, x, y, 1.4 + hash(i, 6) * 1.5); } g.globalAlpha = 1;
    // drips and their rings
    pen(g, '#effffb', 1.8); for (let i = 1; i < 4; i++) { const u = (t * .28 + hash(i, 8)) % 1, x = [636, 898, 930, 986][i]; if (u < .4) { const v = u / .4; g.beginPath(); g.moveTo(x, 90 + v * v * 568); g.lineTo(x, 98 + v * v * 568); g.stroke(); } else { const v = (u - .4) / .6; g.globalAlpha = (1 - v) * .8; ring(g, x, 672, 6 + v * 34, 1.5 + v * 6); g.globalAlpha = 1; } }
    // stars breathe in the gap
    g.fillStyle = '#ffffff'; for (let i = 0; i < 7; i++) { const a = .5 + .5 * Math.sin(t * 1.2 + i * 2.4); g.globalAlpha = a * .9; star(g, 150 + hash(i, 61) * 380, 74 + hash(i, 62) * 120, 4.5, 4, .25); g.fill(); } g.globalAlpha = 1;
  }

  /* =======================================================================
     Realm IV: the dragon's heart at daybreak. She lifts her head, looks at you and smiles.
     ======================================================================= */
  const mirror = (g, cx, f) => { for (const d of [-1, 1]) { g.save(); g.translate(cx, 0); g.scale(d, 1); f(d); g.restore(); } };
  function eyeFront(g, open, glad, p) {
    if (open < 0) { pen(g, p.line, 5); g.beginPath(); g.moveTo(-28, 0); g.quadraticCurveTo(0, 22, 30, -4); g.moveTo(-16, 10); g.lineTo(-21, 19); g.moveTo(1, 13); g.lineTo(0, 23); g.moveTo(17, 7); g.lineTo(23, 16); g.stroke(); return; } // fast asleep
    const lid = lerp(16, -30, smooth(open)), low = 20 - glad * 9;
    const almond = () => { g.beginPath(); g.moveTo(-27, 4); g.bezierCurveTo(-18, -26, 14, -32, 28, -8); g.bezierCurveTo(22, low, -10, low + 4, -27, 4); g.closePath(); };
    g.save(); g.fillStyle = '#fffaf0'; almond(); g.fill(); g.clip();
    g.fillStyle = p.iris; oval(g, 0, -3, 16, 18); g.fillStyle = p.iris2; oval(g, 0, 5, 12, 9); g.fillStyle = '#4a2440'; oval(g, 0, -3, 7.5, 12.5); g.fillStyle = '#ffffff'; oval(g, 6, -11, 4.6); oval(g, -5, 5, 2.2);
    g.fillStyle = p.lid; g.beginPath(); g.moveTo(-36, -50); g.lineTo(36, -50); g.lineTo(34, lid + 8 * (1 - open)); g.quadraticCurveTo(0, lid + 4 * (1 - open) - 9, -34, lid + 2); g.fill(); pen(g, p.line, 5); g.beginPath(); g.moveTo(-34, lid + 2); g.quadraticCurveTo(0, lid + 4 * (1 - open) - 9, 34, lid + 8 * (1 - open)); g.stroke(); g.restore();
    pen(g, p.line, 4.6); almond(); g.stroke(); g.lineWidth = 3.6; g.beginPath(); g.moveTo(27, -8); g.lineTo(37, -13); g.moveTo(22, -17); g.lineTo(31, -24); g.stroke();
  }
  function face(g, x, y, s, { open, smile, glad }, p) {
    g.save(); g.translate(x, y); g.scale(s, s);
    mirror(g, 0, () => {
      // horn, then the three-pointed fin she has in every realm
      g.fillStyle = ramp(g, 50, -70, 150, -190, [p.horn, p.horn, p.hornTip]); g.beginPath(); g.moveTo(30, -84); g.bezierCurveTo(54, -128, 92, -164, 158, -186); g.bezierCurveTo(144, -138, 118, -94, 76, -56); g.closePath(); g.fill();
      pen(g, p.hornLine, 3.4); g.beginPath(); for (const k of [.16, .32, .48, .64, .8]) { const a = lerp(44, 142, k), b = lerp(-92, -178, Math.pow(k, .8)); g.moveTo(a - 2, b + 2 + k * 3); g.quadraticCurveTo(a + 12 - k * 5, b + 8, a + 27 - k * 22, b + 24 - k * 12); } g.stroke();
      g.fillStyle = p.fin; g.beginPath(); g.moveTo(82, -36); g.quadraticCurveTo(130, -66, 184, -58); g.quadraticCurveTo(168, -42, 166, -28); g.quadraticCurveTo(186, -16, 198, 2); g.quadraticCurveTo(176, 4, 164, 14); g.quadraticCurveTo(172, 28, 168, 44); g.quadraticCurveTo(122, 44, 84, 18); g.closePath(); g.fill();
      pen(g, p.finLine, 3.6); g.beginPath(); g.moveTo(94, -26); g.quadraticCurveTo(132, -46, 168, -50); g.moveTo(96, -12); g.quadraticCurveTo(140, -14, 180, 0); g.moveTo(94, 2); g.quadraticCurveTo(128, 20, 158, 36); g.stroke();
    });
    const skull = [[0, -100], [46, -92], [82, -60], [98, -14], [90, 28], [70, 58], [64, 92], [40, 116], [0, 122], [-40, 116], [-64, 92], [-70, 58], [-90, 28], [-98, -14], [-82, -60], [-46, -92]];
    g.fillStyle = ramp(g, 0, -100, 0, 122, [p.top, p.body, p.body]); blob(g, skull); g.fill(); g.save(); blob(g, skull); g.clip();
    g.fillStyle = fade(p.belly, .9); blob(g, [[0, -30], [20, 12], [54, 46], [76, 84], [50, 130], [0, 134], [-50, 130], [-76, 84], [-54, 46], [-20, 12]]); g.fill();
    g.fillStyle = fade(p.top, .8); blob(g, [[0, -24], [15, 10], [28, 46], [0, 62], [-28, 46], [-15, 10]]); g.fill();
    pen(g, fade(p.shade, .55), 3.4); for (const [a, b] of [[0, -82], [-20, -74], [20, -74], [0, -64], [-38, -66], [38, -66], [-16, -54], [16, -54], [0, -44]]) { g.beginPath(); g.arc(a, b - 4, 9, .45, 2.7); g.stroke(); } g.restore();
    mirror(g, 0, () => {
      g.fillStyle = fade(p.blush, .55); oval(g, 72, 30, 19, 11, -.25); g.fillStyle = p.line; oval(g, 20, 60, 7, 4.6, .5);
      g.save(); g.translate(50, -12); g.scale(1.2, 1.2); eyeFront(g, open, glad, p); g.restore();
      pen(g, fade(p.line, .5), 7); g.beginPath(); g.moveTo(26, -48 - open * 9); g.quadraticCurveTo(52, -58 - open * 15, 80, -40 - open * 8); g.stroke();
      // half a smile, twice
      pen(g, p.line, 5); g.beginPath(); g.moveTo(0, 90 + smile * 3); g.bezierCurveTo(24, 90 + smile * 3, 48, 84, 62, 74 - smile * 14); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(55, 72 - smile * 15); g.quadraticCurveTo(63, 69 - smile * 15, 69, 77 - smile * 14); g.stroke();
    });
    for (const [a, b] of [[-109, 15], [-84, 11], [-64, 8]]) { g.fillStyle = p.fin; g.beginPath(); g.moveTo(-b, a + 10); g.quadraticCurveTo(-b * .4, a - b, 0, a - b * 1.5); g.quadraticCurveTo(b * .4, a - b, b, a + 10); g.quadraticCurveTo(0, a + 16, -b, a + 10); g.fill(); }
    g.restore();
  }
  const HEART = [576, 560];
  function daybreak(g, hour) {
    const k = smooth(hour), c = (a, b) => mix(a, b, k), cx = 576, hy = lerp(322, 268, k), sy = lerp(420, 214, k);
    g.fillStyle = ramp(g, 0, 0, 0, 600, [[0, c('#a79bd6', '#9ccdee')], [.34, c('#e3b0cf', '#ffd3d3')], [.66, c('#ffc2ae', '#ffe2b8')], [1, c('#ffd9a6', '#fff1cf')]]); g.fillRect(0, 0, W, H);
    bloom(g, cx, sy, 640, c('#ffe0a0', '#fff3c4'), .95);
    g.save(); g.translate(cx, sy); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + .09, w = .05 + hash(i, 4) * .05, q = g.createRadialGradient(0, 0, 90, 0, 0, 720); q.addColorStop(0, `rgba(255,250,222,${lerp(.16, .42, k)})`); q.addColorStop(1, 'rgba(255,250,222,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w) * 820, Math.sin(a - w) * 820); g.lineTo(Math.cos(a + w) * 820, Math.sin(a + w) * 820); g.fill(); } g.restore();
    g.fillStyle = c('#ffeebf', '#fffae2'); oval(g, cx, sy, 128);
    for (let i = 0; i < 9; i++) { const x = hash(i, 111) * W, y = 40 + hash(i, 112) * 220, l = 70 + hash(i, 113) * 130; g.fillStyle = fade(c('#ffd9dc', '#ffffff'), .4); g.beginPath(); g.ellipse(x, y, l, 7, 0, 0, TAU); g.ellipse(x + l * .3, y - 6, l * .5, 7, 0, 0, TAU); g.fill(); }

    const p = { top: c('#f6cfa4', '#ffdf9f'), body: c('#e8ad93', '#f5bd88'), belly: c('#fbe5cb', '#fff1cf'), shade: c('#c98488', '#dc8f76'), line: c('#a25f74', '#ad5d62'), horn: '#fff3dd', hornTip: c('#e9bda6', '#f3c684'), hornLine: c('#dbb09e', '#e4bb82'), fin: c('#e89aa6', '#f79c98'), finLine: c('#bd6c82', '#cd6a70'), blush: '#f2778a', iris: '#eda22c', iris2: '#ffe07c', lid: c('#dfa18f', '#efb083') };
    // far peaks, then wings that open as the day comes
    ridge(g, 131, 500, 130, 10, ramp(g, 0, 380, 0, 520, [c('#d9a9c4', '#f3c6c6'), c('#ffd7bd', '#fff0d3')]));
    mirror(g, cx, () => {
      const up = lerp(.5, 0, k); g.save(); g.translate(96, 470); g.rotate(up * .8); g.scale(1, lerp(.82, 1, k));
      const skin = () => { g.beginPath(); g.moveTo(0, 20); g.bezierCurveTo(60, -130, 170, -250, 300, -330); g.bezierCurveTo(390, -300, 450, -180, 470, -40); g.quadraticCurveTo(400, -74, 352, 2); g.quadraticCurveTo(290, -50, 232, 34); g.quadraticCurveTo(170, -14, 110, 66); g.quadraticCurveTo(50, 60, 0, 20); g.closePath(); };
      g.fillStyle = ramp(g, 0, -320, 0, 60, [mix(p.fin, p.belly, .42), mix(p.fin, p.belly, .18)]); skin(); g.fill();
      pen(g, fade(p.finLine, .75), 7); g.beginPath(); g.moveTo(0, 20); g.bezierCurveTo(60, -130, 170, -250, 300, -330); g.stroke(); g.lineWidth = 4.5; g.beginPath(); g.moveTo(300, -330); g.bezierCurveTo(390, -300, 450, -180, 470, -40); g.moveTo(300, -330); g.bezierCurveTo(360, -220, 372, -110, 352, 0); g.moveTo(300, -330); g.bezierCurveTo(300, -210, 280, -90, 232, 32); g.moveTo(300, -330); g.bezierCurveTo(230, -200, 160, -80, 110, 64); g.stroke();
      g.fillStyle = p.horn; g.beginPath(); g.moveTo(288, -322); g.quadraticCurveTo(292, -356, 318, -366); g.quadraticCurveTo(312, -342, 314, -322); g.fill(); g.restore();
    });
    // her coils lie round the heart like hills of gold
    const coil = (pts, w0) => {
      plates(g, pts.map(([x, y]) => [x, y - w0 * .9]), 9, .06, .94, 34, mix(p.fin, p.body, .2), fade(p.finLine, .6), .1);
      g.fillStyle = ramp(g, 0, pts[2][1] - w0, 0, pts[2][1] + w0, [p.top, p.body, mix(p.body, p.shade, .5)]); ribbon(g, pts, u => w0 * (.86 + .14 * Math.sin(u * Math.PI))); g.fill(); g.save(); g.clip();
      g.strokeStyle = fade(p.shade, .5); g.lineWidth = 2.6; for (let r = -4; r < 5; r++) for (let i = 0; i < 17; i++) { const q = along(pts, (i + (r & 1) * .5) / 17), n = r * 25; g.save(); g.translate(q.x - Math.sin(q.a) * n, q.y + Math.cos(q.a) * n); g.rotate(q.a); g.beginPath(); g.arc(0, 0, 15, .35, 2.8); g.stroke(); g.restore(); } g.restore();
    };
    for (const d of [1, -1]) { g.save(); g.translate(d > 0 ? 0 : W, 0); g.scale(d, 1); coil([[-80, 626], [60, 546], [190, 544], [310, 606], [392, 720]], 112); g.restore(); }
    // neck and chest, with the heart glowing through
    const neck = [[cx - 62, hy + 70], [cx - 84, hy + 150], [cx - 132, 520], [cx - 190, 600], [cx - 220, 760], [cx + 220, 760], [cx + 190, 600], [cx + 132, 520], [cx + 84, hy + 150], [cx + 62, hy + 70]];
    g.fillStyle = ramp(g, cx - 200, 0, cx + 200, 0, [p.shade, p.body, p.top, p.body, p.shade].map(q => mix(q, p.body, .45))); blob(g, neck); g.fill(); g.save(); g.clip();
    g.strokeStyle = fade(p.shade, .45); g.lineWidth = 3; for (let r = 0; r < 16; r++) for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(cx - 240 + i * 32 + (r & 1) * 16, hy + 100 + r * 25, 14, .35, 2.8); g.stroke(); }
    const plate = [[cx - 30, hy + 60], [cx - 50, hy + 160], [cx - 92, 540], [cx - 120, 640], [cx - 124, 780], [cx + 124, 780], [cx + 120, 640], [cx + 92, 540], [cx + 50, hy + 160], [cx + 30, hy + 60]];
    g.fillStyle = p.belly; blob(g, plate); g.fill(); g.save(); g.clip(); pen(g, fade(p.shade, .38), 4); for (let i = 0; i < 15; i++) { const y = hy + 110 + i * 31; g.beginPath(); g.moveTo(cx - 140, y - 12); g.quadraticCurveTo(cx, y + 20, cx + 140, y - 12); g.stroke(); } g.restore(); g.restore();
    bloom(g, HEART[0], HEART[1], 190, '#ff8f9a', lerp(.45, .7, k)); bloom(g, HEART[0], HEART[1], 84, '#fff0c0', .9);
    const heart = s => { g.beginPath(); g.moveTo(HEART[0], HEART[1] + 34 * s); g.bezierCurveTo(HEART[0] - 54 * s, HEART[1] - 2 * s, HEART[0] - 32 * s, HEART[1] - 40 * s, HEART[0], HEART[1] - 16 * s); g.bezierCurveTo(HEART[0] + 32 * s, HEART[1] - 40 * s, HEART[0] + 54 * s, HEART[1] - 2 * s, HEART[0], HEART[1] + 34 * s); g.closePath(); };
    g.fillStyle = fade('#ff7d8d', .75); heart(1); g.fill(); g.fillStyle = fade('#ffd9b0', .9); heart(.62); g.fill();
    face(g, cx, hy, 1.16, { open: -1, smile: lerp(.25, 1, k), glad: 0 }, p); // asleep until room 60, where she wakes

    // a sea of morning cloud
    const sea = (y, a, b, seed, r) => { g.fillStyle = ramp(g, 0, y - r, 0, y + 110, [a, b]); g.beginPath(); g.moveTo(0, H); for (let i = 0; i < 24; i++) { const x = i * 52 - 20, q = r * (.62 + hash(i, seed) * .55), v = y - Math.abs(x - cx) * .05; g.moveTo(x + q, v); g.arc(x, v, q, 0, TAU); } g.rect(0, y, W, H - y); g.fill('nonzero'); };
    sea(690, c('#f7c4c6', '#ffdcd3'), c('#eab0c0', '#ffcfca'), 141, 46); sea(716, c('#ffe2d2', '#fff6ea'), c('#f6c6c4', '#ffe0d2'), 142, 34);
    g.fillStyle = fade(c('#ffe3dc', '#fffaf0'), .15); g.fillRect(0, 0, W, H);
  }
  function daybreakLife(g, t, still) {
    const u = t * 1.05 % 1, beat = Math.exp(-u * 5) + .6 * Math.exp(-Math.abs(u - .28) * 9);
    bloom(g, HEART[0], HEART[1], 150 + beat * 26, '#ffb0a0', .16 + (still ? .1 : beat * .26));
    for (const [x, y, s, v] of [[60, 78, .9, 4], [1010, 66, .8, 3.4], [300, 130, .56, 5]]) drift(g, (x + t * v + 160) % (W + 320) - 160, y, s, '#fff8f2', '#ffe0dc', .8);
    for (let i = 0; i < 6; i++) drift(g, (i * 246 + t * (6 + i % 3 * 2)) % (W + 320) - 160, 704 + i % 2 * 14, 1.05 + i % 3 * .2, '#fff9f2', '#ffe3da', .7);
    // sparks of gold rising from the heart
    for (let i = 0; i < 26; i++) { const v = (t * (.05 + hash(i, 3) * .04) + hash(i, 4)) % 1, a = (hash(i, 5) - .5) * 2, x = HEART[0] + a * (80 + v * 540) + Math.sin(t * .7 + i) * 10, y = 650 - v * 560; g.globalAlpha = Math.sin(v * Math.PI) * .85; g.fillStyle = i % 2 ? '#fff6cf' : '#ffc98a'; if (i % 4) oval(g, x, y, 1.8); else { star(g, x, y, 5, 4, .3); g.fill(); } } g.globalAlpha = 1;
    pen(g, 'rgba(168,104,124,.6)', 2); for (let i = 0; i < 6; i++) { const x = (i * 46 + 120 + t * 17) % (W + 200) - 100, y = 176 + Math.abs(i - 2.5) * 12 + Math.sin(t * .6) * 8; bird(g, x, y, .9, still ? .8 : Math.sin(t * 6 + i * .6)); }
  }

  /* =======================================================================
     Terrain. The outline of all solid tiles is walked once, so walls, ledges, steps and
     ceilings become one body. Top edges stay on the tile edge; only undersides hang down.
     ======================================================================= */
  function survey(map) {
    const raw = (x, y) => (map[clamp(y, 0, ROWS - 1)] || '')[clamp(x, 0, COLS - 1)];
    // one extra tile all round, copied from the rim, so the body runs on past the room
    const solid = (x, y) => x >= -1 && y >= -1 && x <= COLS && y <= ROWS && raw(x, y) === '#';
    const open = (x, y) => { const c = raw(x, y); return y >= ROWS || c === '.' || c === ' ' || c === undefined; };
    const edges = new Map(), dirs = [[0, -1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 1], [0, 1, 1, 1, 0, 1], [-1, 0, 0, 1, 0, 0]];
    for (let y = -1; y <= ROWS; y++) for (let x = -1; x <= COLS; x++) if (solid(x, y)) dirs.forEach(([nx, ny, ax, ay, bx, by], d) => {
      if (solid(x + nx, y + ny)) return; const key = (x + ax) + ',' + (y + ay); if (!edges.has(key)) edges.set(key, []); edges.get(key).push({ d, x0: x + ax, y0: y + ay, x1: x + bx, y1: y + by });
    });
    const loops = [];
    for (const list of edges.values()) while (list.length) {
      const runs = []; let e = list.pop();
      while (e) {
        const last = runs[runs.length - 1]; if (last && last.d === e.d) { last.x1 = e.x1; last.y1 = e.y1; } else runs.push({ ...e });
        const next = edges.get(e.x1 + ',' + e.y1) || [], d = e.d; let pick = -1; for (const want of [(d + 1) % 4, d, (d + 3) % 4]) { pick = next.findIndex(q => q.d === want); if (pick >= 0) break; }
        e = pick < 0 ? null : next.splice(pick, 1)[0];
      }
      if (runs.length > 1 && runs[0].d === runs[runs.length - 1].d) { const r = runs.pop(); runs[0].x0 = r.x0; runs[0].y0 = r.y0; }
      loops.push(runs);
    }
    // which bodies float free of the rim
    const held = new Set(), walk = []; const id = (x, y) => (y + 2) * 64 + x + 2;
    for (let y = -1; y <= ROWS; y++) for (let x = -1; x <= COLS; x++) if ((x < 0 || y < 0 || x >= COLS || y >= ROWS) && solid(x, y)) { held.add(id(x, y)); walk.push([x, y]); }
    while (walk.length) { const [x, y] = walk.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (solid(x + a, y + b) && !held.has(id(x + a, y + b))) { held.add(id(x + a, y + b)); walk.push([x + a, y + b]); } }
    // how far the underside of tile x,y may hang
    const drop = (x, y) => {
      if (!open(x, y + 1)) return 3; if (solid(x, y + 2)) return 6; if (solid(x, y + 3)) return 14;
      let thick = 1; while (thick < 4 && (y - thick < 0 || solid(x, y - thick))) thick++;
      const lone = !solid(x - 1, y) && !solid(x + 1, y) && thick === 1;
      return lone ? 15 : !held.has(id(x, y)) ? 30 : thick <= 2 ? 20 : 10;
    };
    const tops = []; for (let y = 0; y < ROWS; y++) for (let x = -1; x <= COLS; x++) if (solid(x, y) && !solid(x, y - 1)) { const x0 = x; while (solid(x + 1, y) && !solid(x + 1, y - 1)) x++; tops.push({ x: x0, y, n: x - x0 + 1, left: solid(x0 - 1, y - 1), right: solid(x + 1, y - 1), ledge: !solid(x0, y + 1) }); }
    return { solid, open, loops, drop, tops };
  }
  // the underside of one bottom run, listed from right to left
  function underside(realm, s, run) {
    const y = run.y0 * T, xr = run.x0 * T, xl = run.x1 * T, n = (xr - xl) / T, pts = [];
    const depth = x => s.drop(clamp(Math.floor(x / T), run.x1, run.x0 - 1), run.y0 - 1);
    const swell = u => Math.pow(Math.sin(Math.PI * clamp(u, .02, .98)), .55);
    const freeR = !s.solid(run.x0, run.y0), freeL = !s.solid(run.x1 - 1, run.y0), arch = u => (u < .5 ? freeL : freeR) ? swell(u) : 1;
    if (realm === 0) { const m = Math.max(4, Math.round(n * 2.2)); for (let i = 0; i <= m; i++) { const u = 1 - i / m, x = lerp(xl + 7, xr - 7, u), d = depth(x); pts.push([x, y + Math.max(1, d * (i === 0 || i === m ? .16 : arch(u) * (.56 + .42 * hash(x, y))))]); } }
    else if (realm === 2) { const m = Math.max(2, Math.round(n * 1.9)); for (let i = 0; i <= m; i++) { const u = 1 - i / m, x = lerp(xl + 5, xr - 5, clamp(u + (i && i < m ? (hash(i, xr + y) - .5) * .5 / m : 0))), d = depth(x); pts.push([x, y + Math.max(1, d * (i === 0 || i === m ? .1 : arch(u) * (i % 2 ? .95 : .34) * (.7 + .3 * hash(x, y))))]); } }
    return pts;
  }
  function bodyPath(realm, s) {
    const path = new Path2D(), low = [13, 3, 7, 10][realm];
    for (const runs of s.loops) {
      const n = runs.length, turn = i => runs[(i + 1) % n].d === (runs[i].d + 1) % 4; // outward corner after run i
      const round = i => !turn(i) ? 0 : runs[i].d === 0 || runs[(i + 1) % n].d === 0 ? 4 : low;
      const step = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      runs.forEach((r, i) => {
        const [dx, dy] = step[r.d], a = round((i + n - 1) % n), b = round(i), sx = r.x0 * T + dx * a, sy = r.y0 * T + dy * a, ex = r.x1 * T - dx * b, ey = r.y1 * T - dy * b;
        if (!i) path.moveTo(sx, sy); else if (a) path.quadraticCurveTo(r.x0 * T, r.y0 * T, sx, sy);
        if (r.d === 2) {
          const u = underside(realm, s, r);
          if (realm === 2) u.forEach(p => path.lineTo(p[0], p[1])); else if (u.length) { path.lineTo(u[0][0], u[0][1]); curve(path, u, false, true); }
          if (realm === 3) { const m = Math.round((r.x0 - r.x1) * 2); for (let k = 0; k < m; k++) { const x = r.x0 * T - k * 18 - 9, h = s.drop(Math.floor(x / T), r.y0 - 1), q = h < 8 ? h * .5 : Math.min(h * .55, 13); const xa = k ? x + 9 : sx, xb = k === m - 1 ? ex : x - 9; path.lineTo(xa, r.y0 * T); path.bezierCurveTo(xa, r.y0 * T + q, xb, r.y0 * T + q, xb, r.y0 * T); } }
        }
        path.lineTo(ex, ey);
      });
      const a = round(n - 1); if (a) { const r = runs[0], [dx, dy] = step[r.d]; path.quadraticCurveTo(r.x0 * T, r.y0 * T, r.x0 * T + dx * a, r.y0 * T + dy * a); }
      path.closePath();
    }
    return path;
  }
  const ROCK = [
    { edge: '#3a2630', deep: '#58383b', mid: '#7e5142', rim: '#a87250' },
    { edge: '#47232a', deep: '#7c3d37', mid: '#a9573f', rim: '#c8714e' },
    { edge: '#1e1640', deep: '#2f2458', mid: '#47377f', rim: '#6d57ab' },
    { edge: '#5c2536', deep: '#a04e42', mid: '#cf8240', rim: '#eeb04f' }
  ];
  function ground(g, realm, map) {
    const s = survey(map), body = bodyPath(realm, s), c = ROCK[realm];
    // a soft shade below each piece lifts it off the scenery; nothing above the top edges
    g.fillStyle = fade(c.edge, .034); for (let i = 1; i <= 11; i++) { g.save(); g.translate(0, i * 1.35); g.fill(body); g.restore(); }
    if (realm === 1) struts(g, s);
    if (realm === 2) undergems(g, s);
    g.fillStyle = c.deep; g.fill(body);
    g.save(); g.clip(body);
    // lighter towards the open air, darker deep inside
    for (const [w, a] of [[104, .3], [72, .4], [44, .5]]) { pen(g, fade(c.mid, a), w); g.stroke(body); }
    [earth, masonry, facets, scales][realm](g, s);
    for (const [w, a] of [[26, .1], [14, .12]]) { pen(g, fade(c.edge, a), w); g.stroke(body); }
    pen(g, c.edge, 5.4); g.stroke(body); g.restore();
    [turf, coping, ledgeglow, crest][realm](g, s);
  }
  const eachTile = (s, f) => { for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (s.solid(x, y)) f(x, y, x * T, y * T); };

  /* ---- I: earth and grass ---- */
  function earth(g, s) {
    eachTile(s, (x, y, px, py) => {
      const R = dice(x * 41 + y * 7.5 + 3), deep = s.solid(x, y - 1) && s.solid(x, y + 1) && s.solid(x - 1, y) && s.solid(x + 1, y);
      for (let i = 0; i < (deep ? 2 : 3); i++) { const a = px + R(T), b = py + R(46), r = R(4, 10); g.fillStyle = ['#c08a63', '#5f3d3d', '#96644c'][Math.floor(R(3))]; g.globalAlpha = deep ? .3 : .55; oval(g, a, b, r, r * .62, R(-.3, .3)); g.globalAlpha = deep ? .12 : .3; g.fillStyle = '#ffe2b6'; oval(g, a - r * .2, b - r * .24, r * .6, r * .22, R(-.3, .3)); }
      g.globalAlpha = deep ? .25 : .5; g.fillStyle = '#4b3036'; for (let i = 0; i < 4; i++) oval(g, px + R(T), py + R(T), R(1, 2.2)); g.globalAlpha = 1;
      if (hash(x, y * 3 + 1) > .9 && !deep) { pen(g, 'rgba(255,226,182,.55)', 1.8); g.beginPath(); for (let a = 0; a < 11; a += .5) { const r = 1 + a * .62; g.lineTo(px + 18 + Math.cos(a) * r, py + 24 + Math.sin(a) * r); } g.stroke(); } // a shell in the soil
    });
    for (const r of s.tops) for (let i = 0; i < r.n; i++) { if (hash(r.x + i, r.y + 77) < .55) continue; const x = (r.x + i) * T + 6 + hash(i, r.y) * 24, y = r.y * T; pen(g, 'rgba(226,182,134,.5)', 1.8); g.beginPath(); g.moveTo(x, y + 12); g.quadraticCurveTo(x - 5, y + 24, x + 3, y + 34); g.moveTo(x - 1, y + 21); g.quadraticCurveTo(x + 8, y + 26, x + 9, y + 32); g.stroke(); }
  }
  function turf(g, s) {
    for (const r of s.tops) {
      const x0 = r.x * T - (r.left ? 0 : 3), x1 = (r.x + r.n) * T + (r.right ? 0 : 3), y = r.y * T, m = Math.round((x1 - x0) / 11), w = (x1 - x0) / m;
      const fringe = (deep, seed, top) => { g.beginPath(); g.moveTo(x0, y + top + 5); g.quadraticCurveTo(x0, y + top, x0 + 5, y + top); g.lineTo(x1 - 5, y + top); g.quadraticCurveTo(x1, y + top, x1, y + top + 5); for (let i = m; i > 0; i--) { const a = x0 + i * w, d = deep * (.65 + .7 * hash(a, seed + r.y)) + (i === m && !r.right || i === 1 && !r.left ? 5 : 0); g.lineTo(a, y + deep * .55); g.quadraticCurveTo(a - w * .1, y + d, a - w * .5, y + d + 1); g.quadraticCurveTo(a - w * .9, y + d, a - w, y + deep * .55); } g.closePath(); };
      g.fillStyle = '#234f3b'; fringe(17, 5, 0); g.fill(); g.fillStyle = '#3f8f4c'; fringe(14, 5, 2); g.fill(); g.fillStyle = '#6cc457'; fringe(9, 9, 2); g.fill();
      g.fillStyle = '#b4ec78'; box(g, x0 + 3, y + 2.2, x1 - x0 - 6, 3.2, 1.6); g.fill();
      for (let i = 0; i < r.n; i++) {
        const cx = r.x + i; if (cx < 0 || cx >= COLS || !s.open(cx, r.y - 1)) continue; const R = dice(cx * 17 + r.y * 131), q = cx * T;
        g.fillStyle = '#4ea64c'; g.beginPath(); for (let k = 0, n = Math.floor(R(1, 3.4)); k < n; k++) { const a = q + 5 + R(26); tuft(g, a, y + 2, R(6, 11), R(-4, 4)); tuft(g, a + 3.4, y + 2, R(5, 9), R(0, 5)); } g.fill();
        if (R() > .7) { const a = q + 8 + R(20), h = R(6, 8); pen(g, '#3f8f4c', 1.6); g.beginPath(); g.moveTo(a, y + 1); g.lineTo(a, y - h); g.stroke(); bloomlet(g, a, y - h, 2.7, ['#ffffff', '#ffa3c0', '#ffe372', '#c9b3ff'][Math.floor(R(4))], '#f4a52c'); }
      }
      // ivy down the open sides
      for (const [side, at] of [[!r.left, r.x], [!r.right, r.x + r.n - 1]]) { const d = at === r.x && side === !r.left ? 1 : -1; if (!side || !s.solid(at, r.y + 1) || hash(at, r.y + 9) < .4) continue; const ex = d > 0 ? at * T + 4 : (at + 1) * T - 4, l = 26 + hash(at, r.y) * 30; pen(g, '#2f6e42', 2.2); g.beginPath(); g.moveTo(ex, y + 12); g.quadraticCurveTo(ex + d * 5, y + 12 + l * .5, ex + d, y + 12 + l); g.stroke(); for (let k = 0; k < l / 9; k++) { g.fillStyle = k % 2 ? '#6cc457' : '#4ea64c'; oval(g, ex + d * (k % 2 ? 6 : 0), y + 18 + k * 9, 4.4, 2.8, k % 2 ? .5 : -.5); } }
    }
  }

  /* ---- II: timber frames, brick, terracotta tiles ---- */
  const beam = (g, x, y, w, h) => {
    g.fillStyle = '#47232a'; box(g, x, y, w, h, 2.5); g.fill(); g.fillStyle = '#8a5434'; box(g, x + 1.6, y + 1.6, w - 3.2, h - 3.2, 1.6); g.fill();
    g.fillStyle = '#b57a48'; if (w > h) g.fillRect(x + 3, y + 2, w - 6, 1.8); else g.fillRect(x + 2, y + 3, 1.8, h - 6);
    g.strokeStyle = 'rgba(71,35,42,.45)'; g.lineWidth = 1; g.lineCap = 'butt'; g.beginPath(); if (w > h) for (let a = x + 6 + hash(x, y) * 14; a < x + w - 14; a += 27) { g.moveTo(a, y + h * .62); g.lineTo(a + 12, y + h * .62); } else for (let b = y + 6 + hash(x, y) * 14; b < y + h - 14; b += 27) { g.moveTo(x + w * .64, b); g.lineTo(x + w * .64, b + 12); } g.stroke();
  };
  function masonry(g, s) {
    eachTile(s, (x, y, px, py) => {
      const deep = s.solid(x, y - 1) && s.solid(x, y + 1) && s.solid(x - 1, y) && s.solid(x + 1, y), thin = !s.solid(x, y - 1) && !s.solid(x, y + 1);
      if (thin) { g.fillStyle = '#8a5434'; g.fillRect(px, py, T, T); return; }
      for (let r = 0; r < 3; r++) for (let k = -1; k < 2; k++) { const a = px + k * 24 + ((y * 3 + r) % 2 ? 12 : 0) + (x % 2 ? 12 : 0), v = hash(Math.round(a / 12), y * 3 + r); if (a >= px + T || a + 24 <= px) continue; g.fillStyle = ['#c0674a', '#a9533f', '#cf7d57', '#b45c45'][Math.floor(v * 4)]; g.globalAlpha = deep ? .42 : .85; const l = Math.max(a + 1, px), e = Math.min(a + 23, px + T); g.fillRect(l, py + r * 12 + 1, e - l, 10); g.globalAlpha = deep ? .12 : .35; g.fillStyle = '#ffd3a6'; g.fillRect(l, py + r * 12 + 1, e - l, 1.8); }
      g.globalAlpha = 1;
    });
    // beams along every open side and underside; planks for thin ledges
    for (const runs of s.loops) for (const r of runs) {
      if (r.d === 1 || r.d === 3) { const x = r.x0 * T - (r.d === 1 ? 10 : 0), a = Math.min(r.y0, r.y1) * T, b = Math.max(r.y0, r.y1) * T; if (b - a <= T) continue; for (let y = a; y < b; y += 108) beam(g, x, y, 10, Math.min(108, b - y)); }
      if (r.d === 2) for (let x = r.x1 * T; x < r.x0 * T; x += 108) { const w = Math.min(108, r.x0 * T - x); if (!thinAt(s, x / T, r.y0 - 1)) beam(g, x, r.y0 * T - 10, w, 10); }
    }
    for (const r of s.tops) for (let i = 0; i < r.n; i++) if (thinAt(s, r.x + i, r.y)) { const i0 = i; while (i + 1 < r.n && thinAt(s, r.x + i + 1, r.y) && i - i0 < 2) i++; const x = (r.x + i0) * T, w = (i - i0 + 1) * T, y = r.y * T; beam(g, x, y + 10, w, 13); beam(g, x, y + 23, w, 13); g.fillStyle = '#47232a'; for (const q of [x + 7, x + w - 7]) { oval(g, q, y + 17, 1.5); oval(g, q, y + 30, 1.5); } }
    // framed crosses inside broad walls, where nothing else happens
    eachTile(s, (x, y, px, py) => {
      if (x % 5 !== 1 || y % 4 !== 1 || x + 2 >= COLS || y + 1 >= ROWS) return;
      for (let i = -1; i < 4; i++) for (let j = -1; j < 3; j++) if (!s.solid(x + i, y + j)) return;
      for (const [col, w] of [['#47232a', 8], ['#8a5434', 4.8]]) { pen(g, col, w); g.beginPath(); g.moveTo(px + 6, py + 66); g.lineTo(px + 102, py + 6); g.moveTo(px + 6, py + 6); g.lineTo(px + 102, py + 66); g.stroke(); }
      beam(g, px, py - 2, 108, 10); beam(g, px, py + 64, 108, 10); beam(g, px - 2, py - 2, 10, 76); beam(g, px + 100, py - 2, 10, 76);
    });
  }
  const thinAt = (s, x, y) => s.solid(x, y) && !s.solid(x, y - 1) && !s.solid(x, y + 1);
  function struts(g, s) {
    for (const r of s.tops) {
      let i = 0; while (i < r.n) {
        if (!thinAt(s, r.x + i, r.y)) { i++; continue; } const i0 = i; while (i < r.n && thinAt(s, r.x + i, r.y)) i++;
        const a = (r.x + i0) * T, b = (r.x + i) * T, y = (r.y + 1) * T, n = i - i0, cap = Math.min(...Array.from({ length: n }, (_, k) => s.drop(r.x + i0 + k, r.y)));
        if (cap < 12) continue; const h = Math.min(cap, 27) - 2;
        const brace = (x, d) => { for (const [col, w] of [['#47232a', 8], ['#9a6039', 4.4]]) { pen(g, col, w); g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x, y + h - 4); g.moveTo(x, y + h - 7); g.quadraticCurveTo(x + d * 6, y + 2, x + d * 22, y - 2); g.stroke(); } g.fillStyle = '#47232a'; oval(g, x, y + h - 3, 4.6); g.fillStyle = '#d98d5c'; oval(g, x, y + h - 3.4, 2.6); };
        if (n === 1) brace((a + b) / 2, .01); else { brace(a + 11, 1); brace(b - 11, -1); }
        // a garland between the posts on wide ledges
        if (n > 2) { const k = n - 1; pen(g, '#6d3a33', 1.8); for (let j = 0; j < Math.ceil(k / 2); j++) { const w = (b - a - 30) / Math.ceil(k / 2), p = a + 15 + j * w; g.beginPath(); g.moveTo(p, y + 1); g.quadraticCurveTo(p + w / 2, y + h * .9, p + w, y + 1); g.stroke(); for (let f = 1; f < 6; f++) { const u = f / 6, fx = p + w * u, fy = y + 1 + 2 * u * (1 - u) * h * .9; g.fillStyle = ['#f6e3bf', '#e2704c', '#5fa9a2'][(f + j) % 3]; poly(g, [[fx - 4, fy], [fx + 4, fy], [fx, fy + Math.min(8, h * .32)]]); g.fill(); } } }
      }
    }
  }
  function coping(g, s) {
    for (const r of s.tops) {
      const x0 = r.x * T - (r.left ? 0 : 3), x1 = (r.x + r.n) * T + (r.right ? 0 : 3), y = r.y * T, m = Math.round((x1 - x0) / 18), w = (x1 - x0) / m;
      g.fillStyle = '#47232a'; box(g, x0, y, x1 - x0, 12, [4, 4, 2, 2]); g.fill();
      for (let i = 0; i < m; i++) { const a = x0 + i * w, v = hash(a, r.y); g.fillStyle = '#47232a'; g.beginPath(); g.arc(a + w / 2, y + 9, w * .5, 0, Math.PI); g.fill(); g.fillStyle = ['#ea8a5c', '#dd774e', '#f29a68'][Math.floor(v * 3)]; g.beginPath(); g.moveTo(a + 1.2, y + 2); g.lineTo(a + w - 1.2, y + 2); g.lineTo(a + w - 1.2, y + 9); g.arc(a + w / 2, y + 9, w / 2 - 1.4, 0, Math.PI); g.closePath(); g.fill(); g.fillStyle = 'rgba(122,48,40,.35)'; g.beginPath(); g.arc(a + w / 2, y + 9, w / 2 - 1.4, .1, Math.PI * .55); g.lineTo(a + w / 2, y + 9); g.fill(); }
      g.fillStyle = '#ffd9a8'; box(g, x0 + 3, y + 2, x1 - x0 - 6, 2.8, 1.4); g.fill();
      for (let i = 0; i < r.n; i++) { const cx = r.x + i; if (cx < 0 || cx >= COLS || !s.open(cx, r.y - 1) || hash(cx, r.y + 31) < .78) continue; const q = cx * T + 8 + hash(cx, 3) * 20; g.fillStyle = '#7f9a4c'; g.beginPath(); tuft(g, q, y + 2, 9, -4); tuft(g, q + 2, y + 2, 11, 1); tuft(g, q + 4, y + 2, 8, 5); g.fill(); }
    }
  }

  /* ---- III: cut violet rock ---- */
  function facets(g, s) {
    const at = (x, y) => [x * T + (hash(x, y * 5 + 2) - .5) * 22, y * T + (hash(x * 3 + 1, y) - .5) * 22];
    eachTile(s, (x, y) => { const q = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)], f = hash(x, y) > .5, deep = s.solid(x, y - 1) && s.solid(x, y + 1) && s.solid(x - 1, y) && s.solid(x + 1, y); [f ? [0, 1, 2] : [0, 1, 3], f ? [0, 2, 3] : [1, 2, 3]].forEach((tri, i) => { const v = hash(x * 2 + i, y + 40); g.fillStyle = v > .62 ? '#8a74cc' : v > .3 ? '#5b489a' : '#2a1f52'; g.globalAlpha = (deep ? .2 : .42) + v * .12; poly(g, tri.map(k => q[k])); g.fill(); g.strokeStyle = '#b9a6ee'; g.lineWidth = 1; g.globalAlpha = deep ? .08 : .2; g.stroke(); }); });
    g.globalAlpha = 1;
    // ore that glimmers in the walls
    eachTile(s, (x, y, px, py) => { const v = hash(x + 9, y + 23); if (v < .86 || !s.solid(x, y - 1)) return; const q = GEM[Math.floor(v * 1000) % 3], a = px + 18, b = py + 20; g.fillStyle = fade(q[1], .22); oval(g, a, b, 15, 13); for (const [i, dx, h] of [[-.7, -4, 12], [.6, 4, 12], [0, 0, 16]]) shard(g, a + dx, b + 8, 8, h, i, q, '#1e1640'); });
  }
  function undergems(g, s) {
    for (const runs of s.loops) for (const r of runs) if (r.d === 2) for (let x = r.x1; x < r.x0; x++) { const d = s.drop(x, r.y0 - 1), v = hash(x + 5, r.y0 + 61); if (d < 14 || v < .5) continue; const q = GEM[Math.floor(v * 100) % 3], h = Math.min(d - 3, 27); for (const [i, dx, k] of [[Math.PI + .35, -6, .72], [Math.PI - .3, 7, .78], [Math.PI, 0, 1]]) shard(g, x * T + 18 + dx, r.y0 * T - 1, 9, h * k, i, q, '#1e1640'); }
  }
  function ledgeglow(g, s) {
    for (const r of s.tops) {
      const x0 = r.x * T - (r.left ? 0 : 2), x1 = (r.x + r.n) * T + (r.right ? 0 : 2), y = r.y * T, m = Math.max(1, Math.round((x1 - x0) / 26)), w = (x1 - x0) / m;
      const slab = (top, deep) => { g.beginPath(); g.moveTo(x0, y + top + 3); g.lineTo(x0 + 3, y + top); g.lineTo(x1 - 3, y + top); g.lineTo(x1, y + top + 3); for (let i = m; i >= 0; i--) { const a = x0 + i * w; g.lineTo(a, y + deep * (i === 0 || i === m ? .8 : .55)); if (i) g.lineTo(a - w * (.35 + .3 * hash(a, r.y)), y + deep * (.85 + .35 * hash(a, r.y + 4))); } g.closePath(); };
      g.fillStyle = '#1e1640'; slab(0, 15); g.fill(); g.fillStyle = '#8f79d6'; slab(2, 11); g.fill(); g.fillStyle = '#c3b2f6'; slab(2, 6.5); g.fill(); g.fillStyle = '#a8fff0'; box(g, x0 + 3, y + 2, x1 - x0 - 6, 2.4, 1.2); g.fill();
      for (let i = 0; i < r.n; i++) { const cx = r.x + i; if (cx < 0 || cx >= COLS || !s.open(cx, r.y - 1) || hash(cx, r.y + 13) < .72) continue; const q = cx * T + 8 + hash(cx, 7) * 20; for (const [dx, h, k] of [[0, 8, 3.6], [6, 5, 2.6]]) { pen(g, '#d9d0ff', 1.8); g.beginPath(); g.moveTo(q + dx, y + 1); g.lineTo(q + dx, y - h + 2); g.stroke(); g.fillStyle = '#56c6cb'; g.beginPath(); g.arc(q + dx, y - h + 2, k, Math.PI, 0); g.fill(); g.fillStyle = '#d6fff6'; oval(g, q + dx - 1, y - h, .9); } }
    }
  }

  /* ---- IV: golden scales ---- */
  function scales(g, s) {
    const r = 12; g.lineWidth = 1.6;
    for (let j = -1; j < H / 12 + 1; j++) for (let i = -1; i < W / 24 + 2; i++) {
      const x = i * 24 + (j & 1 ? 12 : 0), y = j * 12 + 4, tx = Math.floor(x / T), ty = Math.floor(y / T); if (!s.solid(clamp(tx, -1, COLS), clamp(ty, -1, ROWS)) && !s.solid(clamp(tx, -1, COLS), clamp(ty + 1, -1, ROWS)) && !s.solid(Math.floor((x - 11) / T), ty) && !s.solid(Math.floor((x + 11) / T), ty)) continue;
      const deep = [[0, -1], [0, 1], [-1, 0], [1, 0]].every(([a, b]) => s.solid(tx + a, ty + b)), v = hash(i, j);
      g.globalAlpha = deep ? .42 : 1; const warm = .5 + .5 * Math.sin(x * .021 + y * .013) * Math.cos(y * .019 - x * .008); g.fillStyle = mix(mix('#cb7340', '#eaa44a', warm), '#ffd877', v > .93 ? .5 : v * .12); g.beginPath(); g.moveTo(x - r, y - 6); g.quadraticCurveTo(x - r, y + 7, x, y + 12); g.quadraticCurveTo(x + r, y + 7, x + r, y - 6); g.closePath(); g.fill(); g.strokeStyle = '#97463d'; g.stroke();
      g.globalAlpha *= .5; g.strokeStyle = '#ffe3a0'; g.beginPath(); g.moveTo(x - r + 3, y - 1); g.quadraticCurveTo(x - r + 4, y + 5, x - 2, y + 8.5); g.stroke(); g.globalAlpha = 1;
    }
  }
  function crest(g, s) {
    for (const r of s.tops) {
      const x0 = r.x * T - (r.left ? 0 : 3), x1 = (r.x + r.n) * T + (r.right ? 0 : 3), y = r.y * T, m = Math.max(1, Math.round((x1 - x0) / 27)), w = (x1 - x0) / m;
      g.fillStyle = '#5c2536'; box(g, x0, y, x1 - x0, 11, [4, 4, 0, 0]); g.fill();
      for (let i = 0; i < m; i++) { const a = x0 + i * w; g.fillStyle = '#5c2536'; g.beginPath(); g.moveTo(a, y + 8); g.quadraticCurveTo(a + w * .1, y + 19, a + w / 2, y + 20); g.quadraticCurveTo(a + w * .9, y + 19, a + w, y + 8); g.fill(); g.fillStyle = i % 2 ? '#f48f86' : '#f9a594'; g.beginPath(); g.moveTo(a + 1.4, y + 2); g.lineTo(a + w - 1.4, y + 2); g.lineTo(a + w - 1.8, y + 8); g.quadraticCurveTo(a + w * .88, y + 16.4, a + w / 2, y + 17.6); g.quadraticCurveTo(a + w * .12, y + 16.4, a + 1.8, y + 8); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,240,206,.55)'; g.beginPath(); g.moveTo(a + 4, y + 7); g.quadraticCurveTo(a + w * .2, y + 13, a + w * .46, y + 14); g.quadraticCurveTo(a + w * .3, y + 10, a + w * .3, y + 7); g.fill(); }
      g.fillStyle = '#fff0c4'; box(g, x0 + 3, y + 2, x1 - x0 - 6, 3.6, 1.8); g.fill();
      for (let i = 0; i < r.n; i++) { const cx = r.x + i; if (cx < 0 || cx >= COLS || !s.open(cx, r.y - 1) || hash(cx, r.y + 19) < .8) continue; const q = cx * T + 8 + hash(cx, 5) * 20; pen(g, '#c8705a', 1.5); g.beginPath(); g.moveTo(q, y + 1); g.quadraticCurveTo(q + 2, y - 5, q, y - 9); g.stroke(); bloomlet(g, q, y - 9, 2.6, '#ffe9a8', '#f2778a', 4); }
    }
  }

  /* =======================================================================
     Foreground: soft near things in the four corners. All of it is clipped to the rim,
     so nothing can ever lie over rows 2 to 18 of columns 2 to 29.
     ======================================================================= */
  const RIM = () => { const p = new Path2D(); p.rect(0, 0, W, H); p.rect(72, 72, W - 144, H - 108); return p; };
  // blurry without a blur: the same shape a few times, wider and thinner each time
  const soft = (g, col, a, draw, grow = 3) => { for (let i = 2; i >= 0; i--) { g.globalAlpha = a * [1, .4, .2][i]; g.fillStyle = col; g.beginPath(); draw(i * grow * 1.3); g.fill(); } g.globalAlpha = 1; };
  const leaf = (g, x, y, a, l, w, e) => { const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + c * u - s * v, y + s * u + c * v]; w += e; const p = [at(-e, 0), at(l * .3, -w), at(l * .8, -w * .8), at(l + e, 0), at(l * .8, w * .8), at(l * .3, w)]; g.moveTo(...p[0]); g.bezierCurveTo(...p[1], ...p[2], ...p[3]); g.bezierCurveTo(...p[4], ...p[5], ...p[0]); };
  const scute = (g, x, y, a, l, w, e) => { const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + c * u - s * v, y + s * u + c * v]; w += e; l += e; g.moveTo(...at(0, -w)); g.lineTo(...at(l * .5, -w)); g.bezierCurveTo(...at(l * .8, -w), ...at(l * .9, -w * .4), ...at(l, 0)); g.bezierCurveTo(...at(l * .9, w * .4), ...at(l * .8, w), ...at(l * .5, w)); g.lineTo(...at(0, w)); g.closePath(); };
  // one corner is drawn in its own frame: x runs along the wall top, y along the wall side
  const corner = (g, i, draw) => { g.save(); g.translate(i & 1 ? W : 0, i & 2 ? H : 0); g.scale(i & 1 ? -1 : 1, i & 2 ? -1 : 1); draw(i); g.restore(); };
  function fringe(g, realm, t = 0, still = false) {
    const T0 = still ? 0 : t; g.save(); g.clip(RIM(), 'evenodd');
    for (let i = 0; i < 4; i++) corner(g, i, () => {
      const low = i > 1, k = low ? .55 : 1, sway = (n, a = .03) => Math.sin(T0 * .7 + n * 1.7 + i * 2.1) * a;
      if (realm === 0) {
        // broad leaves along both arms of the corner
        for (const [col, a, off] of [['#2c6b50', .5, 0], ['#57a85c', .62, 1]]) soft(g, col, a, e => {
          for (let n = 0; n < 7; n++) { const q = n * 34 - 8 + off * 15; leaf(g, q, -10, .62 + sway(n + off), (62 - n * 4) * k, 10, e); }
          for (let n = 0; n < 6; n++) { const q = n * 34 - 4 + off * 15; leaf(g, -10, q, .95 + sway(n + off + 3), 58 - n * 5, 10, e); }
        }, 2.4);
        g.strokeStyle = 'rgba(200,240,180,.4)'; g.lineWidth = 1.4; g.beginPath(); for (let n = 0; n < 5; n++) { const a = .62 + sway(n + 1), q = n * 34 + 7, l = (48 - n * 4) * k; g.moveTo(q, -10); g.lineTo(q + Math.cos(a) * l, -10 + Math.sin(a) * l); } g.stroke();
      } else if (realm === 1) {
        // slack ropes with pennants above, a coil of rope and straw below
        if (!low) {
          for (const [x, d] of [[250, 46], [172, 50]]) { const s = sway(x, 3.5); pen(g, 'rgba(92,52,44,.28)', 8); g.beginPath(); g.moveTo(-6, d + 8); g.quadraticCurveTo(x * .42, d + 6 + s, x, -8); g.stroke(); pen(g, 'rgba(122,74,54,.85)', 4); g.stroke(); pen(g, 'rgba(226,178,124,.7)', 1.5); g.stroke(); }
          for (let n = 1; n < 6; n++) { const u = n / 6.4, s = sway(250, 3.5), x = 2 * u * (1 - u) * 105 + u * u * 250 - 6 * (1 - u) * (1 - u), y = (1 - u) * (1 - u) * 54 + 2 * u * (1 - u) * (52 + s) - 8 * u * u, h = Math.min(24, 68 - y), b = sway(n, 3); soft(g, ['#e2704c', '#f3ddb4', '#5b9f9a'][n % 3], .8, e => { g.moveTo(x - 9 - e, y - e); g.lineTo(x + 9 + e, y - e); g.lineTo(x + b, y + h + e * .5); g.closePath(); }, 1); }
          pen(g, 'rgba(122,74,54,.85)', 4.5); g.beginPath(); g.moveTo(20, -4); g.quadraticCurveTo(20 + sway(9, 4), 70, 22 + sway(9, 7), 128); g.stroke(); pen(g, 'rgba(226,178,124,.7)', 1.5); g.stroke(); soft(g, '#7a4a36', .85, e => g.ellipse(22 + sway(9, 7), 134, 7 + e, 9 + e, 0, 0, TAU), 1);
        } else soft(g, '#a9793f', .55, e => { for (let n = 0; n < 14; n++) { const q = n * 13 - 10; leaf(g, q, -8, 1.2 - n * .05 + sway(n, .05), n * 13 > 30 ? 34 : 58 - n * 2, 2.6, e); } }, 1.4);
      } else if (realm === 2) {
        const gems = low ? [[8, 1.1, 74, 15], [32, 1.2, 46, 12], [64, 1.35, 29, 10], [-4, .6, 62, 12], [96, 1.45, 26, 8]] : [[6, .95, 78, 17], [46, 1.15, 62, 14], [88, 1.3, 50, 12], [-6, 1.35, 104, 14], [128, 1.4, 38, 10], [164, 1.45, 28, 8]];
        gems.forEach(([x, a, l, w], n) => { const q = GEM[(n + i) % 3], c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + c * u - s * v, -8 + s * u + c * v]; const pulse = .5 + .5 * Math.sin(T0 * .8 + n * 2 + i); soft(g, q[1], .5, e => { [at(0, -w - e), at(l * .78, -w - e), at(l + e, 0), at(l * .78, w + e), at(0, w + e)].forEach((p, j) => j ? g.lineTo(...p) : g.moveTo(...p)); }, 3); g.globalAlpha = .5; g.fillStyle = q[2]; poly(g, [at(0, -w * .7), at(l * .76, -w * .7), at(l * .94, 0), at(0, 0)]); g.fill(); g.globalAlpha = .3 * pulse; g.fillStyle = '#ffffff'; poly(g, [at(l * .1, -w * .5), at(l * .7, -w * .5), at(l * .7, -w * .25), at(l * .1, -w * .25)]); g.fill(); g.globalAlpha = 1; });
      } else {
        // big loose scales along both arms, like the edge of her wing
        for (const [far, tint] of [[1, ['#b9575a', '#c9685c']], [0, ['#ee9a86', '#f7b680']]]) for (const side of [0, 1]) for (let n = 4; n >= 0; n--) {
          const q = n * 42 + far * 21 + 8, l = (low && !side ? 34 : 50) - n * 4 + far * 8, a = (side ? .1 : Math.PI / 2 - .1) + (side ? 1 : -1) * .22 + sway(n + far * 2, .03), x = side ? -12 : q, y = side ? q : -12;
          soft(g, tint[n % 2], .84, e => scute(g, x, y, a, l, 23 - n, e), 1.5);
          if (!far) { pen(g, 'rgba(255,246,216,.65)', 2.2); g.beginPath(); g.ellipse(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5, l * .36, 14 - n, a, side ? .5 : -1.5, side ? 1.5 : -.5); g.stroke(); }
        }
      }
    });
    g.restore();
  }

  /* =======================================================================
     Devices. Flat colours, one dark outline, one light from above: readable at half size.
     ======================================================================= */
  const INK = '#2b1f3d';
  const fit = { jellyCap: 36, seesawPivot: 28, seesawThick: 12, glowThick: 18, beatThick: 36, cloudThick: 24, bubbleR: 24, cartW: 68, cartH: 40, eggW: 24, eggH: 30, bellW: 58, bellTop: 30 };
  // fill a shape and give it its outline
  const ink = (g, fill, draw, w = 3) => { g.beginPath(); draw(); g.fillStyle = fill; g.fill(); pen(g, INK, w); g.stroke(); };
  const inside = (g, draw, paint) => { g.save(); g.beginPath(); draw(); g.clip(); paint(); g.restore(); };
  const round = (g, x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); };
  // the dashed shape that says: nothing solid here now, but there will be
  const ghost = (g, draw, col = '#ffffff', w = 2.4, dash = 7) => { g.save(); g.beginPath(); draw(); g.fillStyle = 'rgba(255,255,255,.16)'; g.fill(); pen(g, 'rgba(43,31,61,.62)', w + 1.8); g.setLineDash([dash, dash]); g.stroke(); pen(g, col, w); g.setLineDash([dash, dash]); g.stroke(); g.restore(); };
  const chevron = (g, x, y, s, col, w) => { pen(g, col, w); g.beginPath(); g.moveTo(x - s * .5, y - s); g.lineTo(x + s * .5, y); g.lineTo(x - s * .5, y + s); g.stroke(); };
  const spark = (g, x, y, r, col, a = 0) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * .3 : r, b = a + i * Math.PI / 4; g.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); } g.closePath(); g.fill(); };
  const flame = (g, x, y, s) => { g.moveTo(x, y); g.bezierCurveTo(x - s * .72, y, x - s * .62, y - s * .62, x - s * .36, y - s * .88); g.quadraticCurveTo(x - s * .3, y - s * .66, x - s * .12, y - s * .62); g.bezierCurveTo(x - s * .2, y - s * 1.05, x + s * .02, y - s * 1.3, x + s * .14, y - s * 1.5); g.bezierCurveTo(x + s * .16, y - s * 1.1, x + s * .66, y - s * .86, x + s * .6, y - s * .42); g.bezierCurveTo(x + s * .56, y - s * .12, x + s * .34, y, x, y); g.closePath(); };
  const drop = (g, x, y, s) => { g.moveTo(x, y); g.bezierCurveTo(x - s * .84, y, x - s * .72, y - s * .76, x - s * .3, y - s * 1.06); g.quadraticCurveTo(x - s * .06, y - s * 1.26, x, y - s * 1.5); g.quadraticCurveTo(x + s * .06, y - s * 1.26, x + s * .3, y - s * 1.06); g.bezierCurveTo(x + s * .72, y - s * .76, x + s * .84, y, x, y); g.closePath(); };
  const dots = (g, x, y, gap, r) => { g.fillStyle = INK; oval(g, x - gap, y, r, r * 1.25); oval(g, x + gap, y, r, r * 1.25); g.fillStyle = '#fff'; oval(g, x - gap - r * .3, y - r * .5, r * .36); oval(g, x + gap - r * .3, y - r * .5, r * .36); };

  /* ---- realm I ---- */
  const CAPS = [['#ffa9c6', '#f0578f', '#a92d6c'], ['#d3b4ff', '#9b66e6', '#5c36a6'], ['#ffd08a', '#f58a3c', '#b04a24'], ['#a4f0df', '#2fb6a8', '#17706f']];
  // squash: 1 pressed flat, 0 at rest, -1 stretched after the jump; hue: 0-3, three colours, or degrees
  function jelly(g, { x, y, w = 72, squash = 0, hue = 0 }) {
    const q = clamp(squash, -1, 1), c = Array.isArray(hue) ? hue : hue > 3 ? [`hsl(${hue},95%,82%)`, `hsl(${hue},80%,62%)`, `hsl(${hue},62%,38%)`] : CAPS[Math.round(hue) % 4], r = w / 2;
    g.fillStyle = 'rgba(43,31,61,.2)'; oval(g, x, y, r * (.72 + q * .1), 3.5);
    g.translate(x, y); g.scale(1 + q * .14, 1 - q * (q > 0 ? .42 : .24));
    ink(g, '#fff1d8', () => { g.moveTo(-r * .3, -18); g.bezierCurveTo(-r * .26, -8, -r * .38, -3, -r * .44, 0); g.lineTo(r * .44, 0); g.bezierCurveTo(r * .38, -3, r * .26, -8, r * .3, -18); g.closePath(); });
    g.fillStyle = 'rgba(160,98,96,.35)'; g.fillRect(-r * .28, -17, r * .56, 5);
    dots(g, 0, -7.4, 5.4, 1.9); pen(g, INK, 1.5); g.beginPath(); g.arc(0, -6.6, 2.6, .35, Math.PI - .35); g.stroke(); g.fillStyle = 'rgba(240,87,143,.5)'; oval(g, -9.5, -4.6, 2.2, 1.3); oval(g, 9.5, -4.6, 2.2, 1.3);
    const cap = () => { g.moveTo(-r, -17); g.bezierCurveTo(-r, -31, -r * .6, -36, 0, -36); g.bezierCurveTo(r * .6, -36, r, -31, r, -17); g.bezierCurveTo(r, -11.5, r * .84, -11, r * .6, -13); g.quadraticCurveTo(0, -17.5, -r * .6, -13); g.bezierCurveTo(-r * .84, -11, -r, -11.5, -r, -17); g.closePath(); };
    ink(g, c[1], cap, 3.4);
    inside(g, cap, () => {
      g.fillStyle = c[2]; g.globalAlpha = .55; g.beginPath(); g.moveTo(-r, -17.5); g.quadraticCurveTo(0, -24, r, -17.5); g.lineTo(r, 0); g.lineTo(-r, 0); g.fill(); g.globalAlpha = 1;
      g.fillStyle = c[0]; g.beginPath(); g.moveTo(-r * .88, -24); g.bezierCurveTo(-r * .66, -36, r * .2, -37, r * .7, -32); g.bezierCurveTo(r * .2, -33.5, -r * .5, -32, -r * .7, -23); g.closePath(); g.fill();
      g.fillStyle = '#fffaf0'; oval(g, -r * .34, -27, r * .15, 4.4, -.2); oval(g, r * .18, -29.5, r * .12, 3.2, .05); oval(g, r * .56, -24, r * .13, 4, .35); oval(g, r * .02, -21.8, r * .08, 2); oval(g, -r * .74, -20.4, r * .08, 2.6, -.4);
      pen(g, INK, 3.4); g.beginPath(); cap(); g.stroke();
    });
  }
  // the lower 60% is the part to grab: leafy and bright, with a loop at the end
  function vine(g, { x, y, len, angle = 0 }) {
    const s = Math.sin(angle), c = Math.cos(angle), tx = x + s * len, ty = y + c * len, lag = angle * len * .07, P = [[x, y], [lerp(x, tx, .5) + c * lag, lerp(y, ty, .5) - s * lag], [tx, ty]], at = u => { const v = 1 - u; return [v * v * P[0][0] + 2 * u * v * P[1][0] + u * u * P[2][0], v * v * P[0][1] + 2 * u * v * P[1][1] + u * u * P[2][1]]; };
    const run = (a, b) => { g.beginPath(); for (let i = 0; i <= 12; i++) { const q = at(lerp(a, b, i / 12)); i ? g.lineTo(...q) : g.moveTo(...q); } };
    for (const [col, w] of [[INK, 9], ['#3d7c4a', 4.6], ['#6fae5c', 1.6]]) { run(0, .44); pen(g, col, w); g.stroke(); }
    for (const [col, w] of [[INK, 12.5], ['#3fa44e', 7.4], ['#a9ec74', 2.4]]) { run(.4, .95); pen(g, col, w); g.stroke(); }
    const n = Math.max(3, Math.round(len * .58 / 15));
    for (let i = 0; i < n; i++) { const u = .41 + i / n * .5, [a, b] = at(u), d = i % 2 ? 1 : -1, turn = -angle + d * (1.05 + .12 * Math.sin(i * 2)), l = 16; const lx = a + Math.sin(-turn) * -l, lyy = b + Math.cos(turn) * l * .55; ink(g, i % 3 ? '#63c255' : '#8ade62', () => { g.moveTo(a, b); g.quadraticCurveTo(a + (lx - a) * .2, b - 7 + (lyy - b) * .2, lx, lyy); g.quadraticCurveTo(a + (lx - a) * .6, b + 7 + (lyy - b) * .6, a, b); }, 2.2); }
    const [ex, ey] = at(.95); g.translate(ex, ey); g.rotate(-angle); const loop = () => { g.beginPath(); g.moveTo(0, -3); g.bezierCurveTo(-13, 3, -10, 19, 0, 19); g.bezierCurveTo(10, 19, 13, 3, 0, -3); }; loop(); pen(g, INK, 10); g.stroke(); loop(); pen(g, '#3fa44e', 5.2); g.stroke(); loop(); pen(g, '#a9ec74', 1.6); g.stroke(); bloom5(g, 0, -3, 6.4, '#ffd3e4', '#ffb43a'); g.rotate(angle); g.translate(-ex, -ey);
    ink(g, '#7e5142', () => g.ellipse(x, y + 1, 11, 7, 0, 0, TAU), 3); g.fillStyle = '#a87250'; oval(g, x - 2, y - 1, 6, 2.6);
  }
  const bloom5 = (g, x, y, r, col, eye) => { const petals = () => { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - Math.PI / 2; round(g, x + Math.cos(a) * r * .8, y + Math.sin(a) * r * .8, r * .58); } }; g.beginPath(); petals(); pen(g, INK, 4); g.stroke(); g.fillStyle = col; g.fill(); ink(g, eye, () => round(g, x, y, r * .46), 1.6); };
  // ready: true, false, or 0..1 while it grows back
  function snack(g, { x, y, kind = 'fire', ready = true, t = 0 }) {
    const k = amount(ready), fire = kind === 'fire', shape = fire ? flame : drop, full = k >= 1, bob = full ? Math.sin(t * 2.6 + x) * 1.6 : 0, by = y - 8 + bob;
    g.fillStyle = 'rgba(43,31,61,.18)'; oval(g, x, y, 15, 3);
    if (full) { const a = .16 + .05 * Math.sin(t * 3); g.fillStyle = fire ? `rgba(255,176,60,${a})` : `rgba(110,220,255,${a})`; for (const r of [24, 19, 14]) oval(g, x, by - 13, r, r); }
    for (const d of [-1, 1]) ink(g, d < 0 ? '#4fae52' : '#79cc5c', () => { g.moveTo(x, y - 1); g.quadraticCurveTo(x + d * 6, y - 11, x + d * 17, y - 9); g.quadraticCurveTo(x + d * 14, y, x, y - 1); g.closePath(); }, 2.4);
    if (!full) { ghost(g, () => shape(g, x, by, 18), fire ? '#ffd9a0' : '#c9f3ff', 1.8, 4.2); if (k > .08) { g.globalAlpha = .9; ink(g, fire ? '#d9906a' : '#8fb9cf', () => shape(g, x, by, 17 * (.25 + .5 * k)), 2); } return; }
    ink(g, fire ? '#f2542f' : '#2f9fe0', () => shape(g, x, by, 18), 3);
    g.fillStyle = fire ? '#ffb02e' : '#7fd8ff'; g.beginPath(); shape(g, x + (fire ? .5 : -1), by - 1.8, fire ? 12.6 : 13); g.fill(); g.fillStyle = fire ? '#fff0a0' : '#e4fbff'; g.beginPath(); if (fire) shape(g, x + .5, by - 2, 7); else g.ellipse(x - 5, by - 13, 2.4, 4.4, .5, 0, TAU); g.fill();
    dots(g, x + (fire ? 0 : 1), by - 8, 4, 1.9); pen(g, INK, 1.5); g.beginPath(); g.arc(x + (fire ? 0 : 1), by - 6.4, 2, .3, Math.PI - .3); g.stroke();
    for (let i = 0; i < 2; i++) { const u = (t * .7 + i * .5) % 1; g.globalAlpha = Math.sin(u * Math.PI); if (fire) spark(g, x + (i ? 15 : -15), by - 8 - u * 18, 3.4, '#ffcf4a', u); else { g.fillStyle = '#c9f3ff'; oval(g, x + (i ? 15 : -15), by - 24 + u * 18, 1.8, 2.5); } }
  }
  const STONES = [['#d8b58a', '#b98a63', '#f0d8ae'], ['#f0c79a', '#d99a6a', '#ffe4bd'], ['#b7a6ea', '#8a75cc', '#dcd2ff'], ['#f6dc9a', '#e0ac5c', '#fff3cc']];
  // broken: false, true (rubble), or 0..1 while the pieces fly; realm colours the stone
  function crack(g, { x, y, w = T, h = T, broken = false, realm = 0 }) {
    const k = amount(broken), c = STONES[realm] || STONES[0], R = dice(w * 3 + h * 7 + realm);
    const mx = x + w / 2, my = y + h / 2, nx = Math.max(1, Math.round(w / T)), ny = Math.max(1, Math.round(h / T));
    if (k > 0) {
      if (k >= 1) ghost(g, () => box(g, x + 3, y + 3, w - 6, h - 6, 5), 'rgba(255,255,255,.75)', 1.8);
      for (let i = 0; i < 5 + nx * ny * 3; i++) { const u = R(), a = -.3 - R() * 2.5, v = R(.5, 1.2), s = R(3.5, 7.5) * (k >= 1 ? .8 : 1), sx = x + 6 + u * (w - 12), sy = y + R(6, h - 6), px = k >= 1 ? sx : sx + Math.cos(a) * v * 46 * k, py = k >= 1 ? y + h - s * .6 : sy + Math.sin(a) * v * 46 * k + 62 * k * k, turn = R(TAU) + (k < 1 ? k * 5 : 0); g.globalAlpha = k >= 1 ? 1 : clamp((1 - k) * 3); ink(g, c[i % 3], () => { for (let j = 0; j < 5; j++) { const b = turn + j * TAU / 5, q = s * (j % 2 ? 1 : .78); j ? g.lineTo(px + Math.cos(b) * q, py + Math.sin(b) * q) : g.moveTo(px + Math.cos(b) * q, py + Math.sin(b) * q); } g.closePath(); }, 1.8); }
      return;
    }
    ink(g, c[0], () => box(g, x + 1.6, y + 1.6, w - 3.2, h - 3.2, 5), 3.2);
    g.fillStyle = c[1]; box(g, x + 4, y + h - 10, w - 8, 6, 3); g.fill(); g.fillStyle = c[2]; box(g, x + 4, y + 3.6, w - 8, 3.4, 1.7); g.fill();
    for (let i = 0; i < nx * ny * 2; i++) { g.fillStyle = i % 2 ? c[2] : c[1]; g.globalAlpha = .6; oval(g, x + R(8, w - 8), y + R(10, h - 12), R(2, 4), 1.8); } g.globalAlpha = 1;
    // one bold crack from edge to edge with side cracks: it always reads as "this breaks"
    const at = (u, v) => [x + w * u, y + h * v], big = clamp(Math.min(w, h) / 36, 1, 1.7);
    const split = (pts, wide) => { g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(...at(...q)) : g.moveTo(...at(...q))); pen(g, c[2], wide + 3); g.lineCap = 'butt'; g.stroke(); return pts; };
    const all = [[[[.36, .02], [.5, .22], [.38, .4], [.6, .56], [.48, .76], [.62, .98]], 3.8], [[[.38, .4], [.2, .46], [.02, .36]], 2.6], [[[.6, .56], [.8, .5], [.98, .6]], 2.6], [[[.5, .22], [.72, .16]], 2], [[[.48, .76], [.28, .84]], 2]];
    inside(g, () => box(g, x + 3, y + 3, w - 6, h - 6, 4), () => { for (const [pts, wide] of all) split(pts, wide * big); for (const [pts, wide] of all) { g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(...at(...q)) : g.moveTo(...at(...q))); pen(g, INK, wide * big); g.stroke(); } });
  }
  const eggShape = (g, x, y, w, h) => { g.moveTo(x, y); g.bezierCurveTo(x - w * .62, y, x - w * .6, y - h * .5, x - w * .36, y - h * .8); g.bezierCurveTo(x - w * .2, y - h * 1.02, x + w * .2, y - h * 1.02, x + w * .36, y - h * .8); g.bezierCurveTo(x + w * .6, y - h * .5, x + w * .62, y, x, y); g.closePath(); };
  // got: true or 0..1 while it flies up into the collection
  function egg(g, { x, y, t = 0, got = false }) {
    const k = amount(got); if (k >= 1) { ghost(g, () => eggShape(g, x, y - 2, 24, 30), '#ffe9a0', 2, 5); g.globalAlpha = .75; spark(g, x, y - 15, 6, '#ffe9a0'); return; }
    const by = y - 3 + Math.sin(t * 2) * 1.5 - k * 34, s = 1 + k * .25; g.globalAlpha = 1 - k * k;
    if (!k) { g.fillStyle = 'rgba(43,31,61,.2)'; oval(g, x, y, 11, 3); }
    g.translate(x, by - 15); for (let i = 0; i < 8; i++) { const a = t * .35 + i * TAU / 8; g.fillStyle = `rgba(255,224,110,${.2 + k * .3})`; poly(g, [[Math.cos(a - .13) * 15, Math.sin(a - .13) * 15], [Math.cos(a) * (29 + k * 16), Math.sin(a) * (29 + k * 16)], [Math.cos(a + .13) * 15, Math.sin(a + .13) * 15]]); g.fill(); }
    g.scale(s, s); const e = () => eggShape(g, 0, 15, 24, 30); ink(g, '#ffc933', e, 3);
    inside(g, e, () => { g.fillStyle = '#ee9d1e'; g.beginPath(); g.moveTo(14, -14); g.bezierCurveTo(13, 4, 5, 13, -10, 14); g.lineTo(14, 18); g.fill(); g.fillStyle = '#fff1a6'; oval(g, -5, -6, 2.8, 5.4, .35); g.fillStyle = '#fff7d4'; g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(-13 + i * 4.4, i % 2 ? 1 : 5); for (let i = 6; i >= 0; i--) g.lineTo(-13 + i * 4.4, i % 2 ? 5 : 9); g.fill(); });
    for (let i = 0; i < 3; i++) { const u = (t * .5 + i / 3) % 1, a = i * 2.2 + 1; g.globalAlpha = Math.sin(u * Math.PI) * (1 - k); spark(g, Math.cos(a) * 20, Math.sin(a) * 18 - u * 5, 5, '#ffffff'); }
  }
  // x,y is the middle; an egg always touches the ground with its shell, whatever its angle
  function roll(g, { x, y, r = 18, angle = 0, kind = 'egg' }) {
    g.fillStyle = 'rgba(43,31,61,.2)'; oval(g, x, y + r, r * .8, 3.2);
    if (kind === 'boulder') {
      const spike = Array.from({ length: 18 }, (_, i) => { const a = angle + i * TAU / 18, q = i % 2 ? r : r * .66; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
      ink(g, '#ff4d4d', () => poly(g, spike), 2.6); ink(g, '#54405f', () => round(g, x, y, r * .68), 2.4);
      inside(g, () => round(g, x, y, r * .66), () => { g.fillStyle = '#76607f'; oval(g, x - r * .16, y - r * .24, r * .6, r * .48); g.fillStyle = '#a08bab'; oval(g, x - r * .26, y - r * .46, r * .3, r * .13, -.3); for (let i = 0; i < 3; i++) { const a = angle + i * TAU / 3; g.fillStyle = '#3c2c48'; oval(g, x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, r * .13, r * .09, a); } });
      g.translate(x, y); for (const d of [-1, 1]) { ink(g, '#ffe04f', () => { g.moveTo(d * r * .5, -r * .24); g.lineTo(d * r * .09, 0); g.quadraticCurveTo(d * r * .2, r * .24, d * r * .4, r * .12); g.quadraticCurveTo(d * r * .52, 0, d * r * .5, -r * .24); g.closePath(); }, 1.6); g.fillStyle = INK; oval(g, d * r * .25, r * .03, r * .075, r * .1); } pen(g, INK, 2); g.beginPath(); g.moveTo(-r * .2, r * .42); g.quadraticCurveTo(0, r * .28, r * .2, r * .42); g.stroke(); return;
    }
    const a = r, b = r * .86, reach = Math.hypot(a * Math.sin(angle), b * Math.cos(angle)); g.translate(x, y + r - reach); g.rotate(angle);
    const shell = () => { g.moveTo(a, 0); g.bezierCurveTo(a, b * .72, a * .42, b * 1.02, -a * .12, b); g.bezierCurveTo(-a * .74, b * .98, -a, b * .5, -a, 0); g.bezierCurveTo(-a, -b * .5, -a * .74, -b * .98, -a * .12, -b); g.bezierCurveTo(a * .42, -b * 1.02, a, -b * .72, a, 0); g.closePath(); };
    ink(g, '#fff3da', shell, 3.2);
    inside(g, shell, () => { for (const [q, col] of [[-.5, '#49b8ae'], [.42, '#f0728f']]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(a * (q - .12 + (i % 2 ? .1 : -.06)), -b + i * b / 4); for (let i = 8; i >= 0; i--) g.lineTo(a * (q + .12 + (i % 2 ? .1 : -.06)), -b + i * b / 4); g.fill(); } g.fillStyle = '#f7b23c'; for (const q of [-.5, 0, .5]) oval(g, -a * .03, b * q, r * .1); });
    g.rotate(-angle); g.fillStyle = 'rgba(255,255,255,.75)'; oval(g, -r * .4, -r * .5, r * .2, r * .11, -.7); g.fillStyle = 'rgba(43,31,61,.12)'; g.beginPath(); g.ellipse(0, 0, r * .84, r * .8, 0, .3, 2.2); g.ellipse(-r * .1, -r * .16, r * .84, r * .8, 0, 2.1, .4, true); g.fill();
  }

  /* ---- realm II ---- */
  // power 0..1 while it blows, warn 0..1 (or true) just before; neither: a faint hint
  function gust(g, { x, y, w, h, dir = 'right', power = 1, warn = 0, t = 0 }) {
    const up = dir === 'up', p = amount(power), a = amount(warn), L = up ? h : w, B = up ? w : h;
    g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(up ? x : dir === 'left' ? x + w : x, up ? y + h : y); if (up) g.rotate(-Math.PI / 2); else if (dir === 'left') g.scale(-1, 1);
    // from here the wind blows from 0 to L, across 0 to B
    const rows = Math.max(1, Math.round(B / 44)), few = Math.max(1, Math.round(B / 84));
    if (p <= 0 && a <= 0) { for (let i = 0; i < few; i++) for (let u = 36 + i % 2 * 70; u < L - 10; u += 140) { const v = (i + .5) * B / few; chevron(g, u, v, 7, 'rgba(43,31,61,.22)', 4.6); chevron(g, u, v, 7, 'rgba(255,255,255,.65)', 2.2); } return; }
    if (p > 0) {
      g.fillStyle = `rgba(255,255,255,${.2 * p})`; g.fillRect(0, 0, L, B);
      for (let i = 0; i < rows * 4; i++) { const v = (i + .5) * B / (rows * 4) + (hash(i, 2) - .5) * 5, l = 60 + hash(i, 5) * 80, u = ((t * (250 + hash(i, 9) * 150) + hash(i, 1) * (L + l * 2)) % (L + l * 2)) - l, bow = Math.sin(i * 2.1) * 4; g.beginPath(); g.moveTo(u - l, v); g.quadraticCurveTo(u - l / 2, v + bow, u, v); if (i % 3 === 0) g.bezierCurveTo(u + 16, v - 1, u + 15, v - 13, u + 6, v - 10); pen(g, `rgba(52,84,120,${.42 * p})`, 4.6); g.stroke(); pen(g, `rgba(255,255,255,${.95 * p})`, 2.4); g.stroke(); }
      for (let i = 0; i < few; i++) for (let j = 0; j < Math.ceil(L / 240) + 1; j++) { const u = ((t * 150 + j * 240 + i * 120) % (L + 240)) - 40, v = (i + .5) * B / few; g.globalAlpha = .62 * p; chevron(g, u, v, 9, INK, 6); chevron(g, u, v, 9, '#ffffff', 3.2); } // few and soft: the room behind them stays clear
      for (let i = 0; i < rows * 2; i++) { const u = (t * 210 + hash(i, 31) * (L + 40)) % (L + 40) - 20, v = (i + .5) * B / (rows * 2) + Math.sin(t * 5 + i * 2) * 7; g.globalAlpha = p; g.save(); g.translate(u, v); g.rotate(t * 5 + i); ink(g, i % 2 ? '#f29a4c' : '#8fc25a', () => { g.moveTo(-7, 0); g.quadraticCurveTo(0, -6, 7, 0); g.quadraticCurveTo(0, 6, -7, 0); g.closePath(); }, 1.6); g.restore(); }
      return;
    }
    // the warning: curls and chevrons swell at the side the wind will come from
    const beat = .55 + .45 * Math.sin(t * 16); g.fillStyle = `rgba(255,214,90,${.16 + .2 * a * beat})`; poly(g, [[0, 0], [30 + 34 * a, B * .14], [30 + 34 * a, B * .86], [0, B]]); g.fill();
    for (let i = 0; i < few; i++) { const v = (i + .5) * B / few, q = 8 + 4 * a; for (let j = 0; j < 3; j++) { g.globalAlpha = (a * 3 - j > -.1 ? 1 : .15) * (.7 + .3 * beat); chevron(g, 14 + j * 15, v, q, INK, 8); chevron(g, 14 + j * 15, v, q, '#ffd65a', 4.2); } g.globalAlpha = .9; for (const d of [-1, 1]) { const b = v + d * 17; g.beginPath(); g.moveTo(-4, b); g.lineTo(36 + 12 * a, b); g.bezierCurveTo(50 + 12 * a, b, 48 + 12 * a, b - d * 10, 40 + 12 * a, b - d * 7); pen(g, 'rgba(52,84,120,.5)', 5); g.stroke(); pen(g, '#fff', 2.6); g.stroke(); } }
  }
  function seesaw(g, { x, y, w = 252, angle = 0 }) {
    const py = y - fit.seesawPivot, r = w / 2; g.fillStyle = 'rgba(43,31,61,.2)'; oval(g, x, y, 27, 3.5);
    ink(g, '#c96a48', () => { g.moveTo(x - 24, y); g.lineTo(x - 9, py); g.quadraticCurveTo(x, py - 7, x + 9, py); g.lineTo(x + 24, y); g.closePath(); }); g.fillStyle = '#e88d5e'; poly(g, [[x - 20, y - 3], [x - 7, py + 2], [x - 1, py + 2], [x - 9, y - 3]]); g.fill(); g.fillStyle = '#8f4233'; g.fillRect(x - 19, y - 7, 38, 3);
    g.translate(x, py); g.rotate(angle); ink(g, '#b87444', () => box(g, -r, -6, w, 12, 5), 3.2);
    g.fillStyle = '#e3a664'; box(g, -r + 4, -4.4, w - 8, 3.2, 1.6); g.fill(); pen(g, 'rgba(80,42,40,.55)', 1.4); g.beginPath(); for (let i = -2; i < 3; i++) { g.moveTo(i * w / 6 - 10, 2.4); g.lineTo(i * w / 6 + 12, 2.4); } g.stroke();
    for (const d of [-1, 1]) { ink(g, '#f4ead2', () => box(g, d * (r - 17) - 15, -7.5, 30, 15, 4), 2.8); chevronDown(g, d * (r - 17), 0); }
    ink(g, '#6d7f95', () => round(g, 0, 0, 8.5), 3); g.fillStyle = '#c9d8e6'; oval(g, -2, -2, 3.2);
  }
  const chevronDown = (g, x, y) => { g.fillStyle = '#d9573f'; poly(g, [[x - 7, y - 3], [x + 7, y - 3], [x, y + 4]]); g.fill(); };
  // len runs from the hook to the middle of the bell; its crown is flat, a place to ride
  function bell(g, { x, y, len, angle = 0, ring: loud = 0 }) {
    const k = amount(loud), rod = Math.max(10, len - 30); g.translate(x, y); g.rotate(-angle);
    for (const d of [-1, 1]) for (const [col, w] of [[INK, 7], ['#c79a5c', 3.6]]) { pen(g, col, w); g.beginPath(); g.moveTo(d * 3, 0); g.lineTo(d * 17, rod); g.stroke(); }
    if (rod > 60) { pen(g, INK, 6); g.beginPath(); g.moveTo(-9, rod * .52); g.lineTo(9, rod * .52); g.stroke(); pen(g, '#c79a5c', 2.8); g.stroke(); }
    ink(g, '#6d7f95', () => round(g, 0, 0, 7.5), 3); g.fillStyle = '#c9d8e6'; oval(g, -1.6, -1.8, 2.6);
    g.translate(0, len); const swing = Math.sin(k * 14) * 5 * k;
    ink(g, '#8a5a34', () => round(g, swing, 28, 6.5), 3);
    const b = () => { g.moveTo(-15, -25); g.lineTo(15, -25); g.bezierCurveTo(20, -8, 19, 6, 29, 17); g.quadraticCurveTo(31, 24, 25, 25); g.lineTo(-25, 25); g.quadraticCurveTo(-31, 24, -29, 17); g.bezierCurveTo(-19, 6, -20, -8, -15, -25); g.closePath(); };
    ink(g, '#f2b134', b, 3.6); inside(g, b, () => { g.fillStyle = '#d4842a'; g.beginPath(); g.moveTo(8, -26); g.bezierCurveTo(12, -6, 10, 8, 18, 26); g.lineTo(34, 26); g.lineTo(30, -26); g.fill(); g.fillStyle = '#ffe79a'; g.beginPath(); g.moveTo(-10, -22); g.bezierCurveTo(-14, -4, -12, 6, -19, 15); g.lineTo(-13, 15); g.bezierCurveTo(-7, 4, -8, -6, -5, -22); g.fill(); g.fillStyle = '#a95f25'; g.fillRect(-32, 14, 64, 3); });
    spark(g, 0, 1, 8, '#fff6d2', Math.PI / 2); ink(g, '#9a6039', () => box(g, -24, -33, 48, 9, 3), 3); g.fillStyle = '#d29b62'; box(g, -21, -31.4, 42, 2.8, 1.4); g.fill();
    if (k > 0) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const r = 40 + i * 11 + (1 - k) * 10, v = k * 1.4 - i * .2; if (v <= .1) continue; const lw = Math.min(3.2, v * 3.2); g.beginPath(); g.arc(0, 8, r, d > 0 ? -.55 : Math.PI - .55, d > 0 ? .55 : Math.PI + .55); pen(g, INK, lw + 3.2); g.stroke(); pen(g, '#ffe58a', lw); g.stroke(); }
  }

  /* ---- realm III ---- */
  // state 'idle' (or 0), 'rec' (1), 'play' (2); k 0..1 fills the ring while it records, empties it while it plays
  function echo(g, { x, y, k = 0, state = 'idle' }) {
    const s = state === 'rec' || state === 1 ? 1 : state === 'play' || state === 2 ? 2 : 0, cy = y - 34, q = amount(k);
    g.fillStyle = 'rgba(43,31,61,.22)'; oval(g, x, y, 25, 3.6);
    for (const [dx, h, a] of [[-19, 30, -.34], [19, 30, .34], [-25, 19, -.62], [25, 19, .62]]) shard(g, x + dx, y - 1, 11, h, a, GEM[s === 1 ? 2 : s === 2 ? 0 : 1], INK);
    ink(g, '#5b489a', () => { g.moveTo(x - 17, y); g.lineTo(x - 9, y - 16); g.lineTo(x + 9, y - 16); g.lineTo(x + 17, y); g.closePath(); }); g.fillStyle = '#8a74cc'; poly(g, [[x - 13, y - 2.4], [x - 7, y - 14], [x - 1, y - 14], [x - 4, y - 2.4]]); g.fill();
    ink(g, '#33265f', () => round(g, x, cy, 21), 3.4);
    pen(g, 'rgba(255,255,255,.22)', 4.4); ring(g, x, cy, 16.4); if (s) { pen(g, s === 1 ? '#ff7d93' : '#7ff2dc', 4.8); g.beginPath(); g.arc(x, cy, 16.4, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(.001, s === 1 ? q : 1 - q)); g.stroke(); }
    ink(g, s === 1 ? '#fff0f2' : s === 2 ? '#e2fff8' : '#e7deff', () => round(g, x, cy, 12), 2);
    if (s === 1) { g.fillStyle = '#e5304f'; oval(g, x, cy, 6.4); g.fillStyle = '#ffb3be'; oval(g, x - 2, cy - 2, 1.9); }
    else if (s === 2) ink(g, '#16917f', () => poly(g, [[x - 4, cy - 6], [x + 6.5, cy], [x - 4, cy + 6]]), 1.6);
    else { pen(g, '#5b489a', 2.8); g.beginPath(); for (let i = 0; i < 24; i++) { const a = i * .5 + 2.2, r = 1 + i * .32; g.lineTo(x + Math.cos(a) * r, cy + Math.sin(a) * r); } g.stroke(); }
    if (s === 2) for (const d of [-1, 1]) for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(x, cy, 30 + i * 8, d > 0 ? -.5 : Math.PI - .5, d > 0 ? .5 : Math.PI + .5); pen(g, INK, 5.6); g.stroke(); pen(g, '#7ff2dc', 2.8); g.stroke(); }
  }
  // x,y on the rail under the middle; angle is the slope; part 'back' or 'front' lets a hero sit in between
  function cart(g, { x, y, angle = 0, speed = 0, part }) {
    const turn = x / 9, fast = clamp(Math.abs(speed) / (Math.abs(speed) > 1.5 ? 400 : 1)), d = speed < 0 ? -1 : 1; g.translate(x, y); g.rotate(angle);
    if (part !== 'front') {
      if (fast > .2) for (let i = 0; i < 4; i++) { const v = -33 + i * 8.5, l = (18 + hash(i, 4) * 22) * fast; pen(g, 'rgba(43,31,61,.45)', 4.6); g.beginPath(); g.moveTo(-d * 42, v); g.lineTo(-d * (42 + l), v); g.stroke(); pen(g, '#ffffff', 2.2); g.stroke(); }
      ink(g, '#3b2a55', () => { g.moveTo(-31, -37); g.lineTo(31, -37); g.lineTo(27, -18); g.lineTo(-27, -18); g.closePath(); }, 3);
    }
    if (part === 'back') return;
    const tub = () => { g.moveTo(-34, -31); g.lineTo(34, -31); g.lineTo(27, -9); g.quadraticCurveTo(26, -6, 22, -6); g.lineTo(-22, -6); g.quadraticCurveTo(-26, -6, -27, -9); g.closePath(); };
    ink(g, '#c9743f', tub, 3.4); inside(g, tub, () => { g.fillStyle = '#e59a58'; g.fillRect(-36, -31, 72, 8); g.fillStyle = '#9a4f31'; g.fillRect(-36, -12, 72, 8); pen(g, 'rgba(60,30,44,.55)', 1.6); g.beginPath(); for (let i = -2; i < 3; i++) { g.moveTo(i * 13 + 6, -30); g.lineTo(i * 11 + 5, -7); } g.stroke(); });
    ink(g, '#8296ad', () => box(g, -37, -36, 74, 7.5, 3.5), 3); g.fillStyle = '#d5e3ee'; box(g, -33, -34.6, 66, 2.2, 1.1); g.fill();
    spark(g, 0, -18, 9.5, INK, Math.PI / 2); spark(g, 0, -18, 6.4, '#ffd65a', Math.PI / 2);
    for (const w of [-16, 16]) { ink(g, '#6d7f95', () => round(g, w, -7.5, 7.5), 3); pen(g, INK, 2); g.beginPath(); for (let i = 0; i < 2; i++) { const a = turn + i * Math.PI / 2; g.moveTo(w - Math.cos(a) * 5, -7.5 - Math.sin(a) * 5); g.lineTo(w + Math.cos(a) * 5, -7.5 + Math.sin(a) * 5); } g.stroke(); g.fillStyle = '#e4eef6'; oval(g, w, -7.5, 2.2); }
    if (fast > .6) for (let i = 0; i < 4; i++) { const u = (hash(i, 8) + Math.abs(turn) * .23) % 1; spark(g, -d * (24 + u * 22), -2 - u * 12 * (1 + hash(i, 2)), 4.5 * (1 - u) + 1, '#ffcf4a', u * 3); }
  }
  // path: points {x,y} or [x,y] of the line the wheels run on
  function rail(g, { path }) {
    const P = path.map(p => Array.isArray(p) ? p : [p.x, p.y]); if (P.length < 2) return; const seg = [], run = d => { g.beginPath(); P.forEach(([a, b], i) => { const q = norm(i); i ? g.lineTo(a + q[0] * d, b + q[1] * d) : g.moveTo(a + q[0] * d, b + q[1] * d); }); };
    const norm = i => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    let long = 0; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push([long, l, i]); long += l; }
    const n = Math.max(1, Math.round(long / 20)); for (let i = 0; i <= n; i++) { const s = clamp(i / n * long, 5, Math.max(5, long - 5)), e = seg.find(q => s <= q[0] + q[1]) || seg[seg.length - 1], u = (s - e[0]) / (e[1] || 1), a = P[e[2] - 1], b = P[e[2]], r = Math.atan2(b[1] - a[1], b[0] - a[0]); g.save(); g.translate(lerp(a[0], b[0], u), lerp(a[1], b[1], u)); g.rotate(r); ink(g, i % 2 ? '#8a5a3c' : '#9c6844', () => box(g, -5, 2.5, 10, 9, 2), 2.4); g.restore(); }
    run(2.6); pen(g, INK, 7.6); g.stroke(); run(2.4); pen(g, '#8ea3ba', 3.6); g.stroke(); run(1.4); pen(g, '#eef6fc', 1.4); g.stroke();
  }
  // light 0..1 is the time left; above 0 it carries, and it flickers near the end
  function glow(g, { x, y, w, h = fit.glowThick, light = 0 }) {
    const k = amount(light), n = Math.max(1, Math.round(w / T)), edge = () => box(g, x + 1.5, y + 1.5, w - 3, h - 3, 7);
    if (k <= 0) { ghost(g, edge, '#f0e9ff', 2.2); for (let i = 0; i < n; i++) { const a = x + (i + .5) * w / n; spark(g, a, y + h / 2, 6.6, 'rgba(43,31,61,.7)', Math.PI / 2); spark(g, a, y + h / 2, 4.4, '#f0e9ff', Math.PI / 2); } return; }
    const dip = k < .3 ? .5 + .5 * Math.cos(k * 130) : 1, a = .1 + .1 * k * dip; g.fillStyle = `rgba(255,226,120,${a})`; for (const e of [16, 10, 5]) { box(g, x - e, y - e * .5, w + e * 2, h + e * 2, 9 + e); g.fill(); }
    ink(g, dip > .5 ? '#ffd24a' : '#d79a5a', edge, 3.2); g.fillStyle = dip > .5 ? '#fff6c4' : '#f2c88c'; box(g, x + 4, y + 3.4, w - 8, 3.4, 1.7); g.fill(); g.fillStyle = 'rgba(214,110,40,.5)'; box(g, x + 4, y + h - 6, w - 8, 2.8, 1.4); g.fill();
    for (let i = 0; i < n; i++) spark(g, x + (i + .5) * w / n, y + h / 2 + .6, 6.4, '#ffffff', Math.PI / 2);
    // little lamps go out one by one, so that the time left can be counted
    const m = n * 2; for (let i = 0; i < m; i++) { const px = x + (i + .5) * w / m; ink(g, i < Math.ceil(k * m) ? '#fff6c4' : '#5b489a', () => round(g, px, y + h + 1.5, 3.1), 2); }
  }

  /* ---- realm IV ---- */
  // phase 0: round corners and a ring; phase 1: cut corners and a diamond. warn: about to go
  function beat(g, { x, y, w, h = fit.beatThick, on = true, warn = 0, phase = 0 }) {
    const k = amount(on), a = amount(warn), n = Math.max(1, Math.round(w / T)), tw = w / n, c = phase ? ['#35b3b5', '#1e7c8c', '#a2f0e6'] : ['#ef6f86', '#b53d63', '#ffc0c4'], cut = 9;
    const shape = (e = 0) => { const l = x + 1.6 + e, r = x + w - 1.6 - e, t = y + 1.6 + e, b = y + h - 1.6 - e; if (!phase) return box(g, l, t, r - l, b - t, 11); poly(g, [[l + cut, t], [r - cut, t], [r, t + cut], [r, b - cut], [r - cut, b], [l + cut, b], [l, b - cut], [l, t + cut]]); };
    const mark = (px, py, s) => phase ? (g.moveTo(px, py - s * 1.15), g.lineTo(px + s * 1.15, py), g.lineTo(px, py + s * 1.15), g.lineTo(px - s * 1.15, py), g.closePath()) : round(g, px, py, s);
    if (k <= 0) { ghost(g, () => shape(1), phase ? '#e4fffb' : '#fff4f0', 2.4); for (let i = 0; i < n; i++) { const q = x + (i + .5) * tw; pen(g, 'rgba(43,31,61,.6)', 4.4); g.beginPath(); mark(q, y + h / 2, 5.5); g.stroke(); pen(g, phase ? '#e4fffb' : '#fff4f0', 2.2); g.stroke(); } return; }
    g.globalAlpha = .35 + .65 * k; const blink = a > 0 && Math.sin(a * 19) > 0, e = a * 2.5; ink(g, blink ? '#fff7e6' : c[0], () => shape(e), 3.4);
    inside(g, () => shape(e), () => { g.fillStyle = blink ? c[2] : c[1]; g.fillRect(x, y + h - 9, w, 9); g.fillStyle = blink ? '#ffffff' : c[2]; g.fillRect(x, y, w, 7); pen(g, blink ? c[0] : c[1], 2); g.beginPath(); for (let i = 1; i < n; i++) { g.moveTo(x + i * tw, y + 7); g.lineTo(x + i * tw, y + h); } g.stroke(); shape(e); pen(g, INK, 3.4); g.stroke(); });
    for (let i = 0; i < n; i++) { const q = x + (i + .5) * tw, m = y + h / 2 + 1.5; ink(g, blink ? c[0] : '#fff7e6', () => mark(q, m, 8.4), 2.4); g.fillStyle = blink ? '#fff7e6' : c[1]; g.beginPath(); mark(q, m, 3.6); g.fill(); }
    if (a > 0) { pen(g, INK, 5); for (const d of [0, 1]) { const q = d ? x + w + 5 : x - 5; for (const v of [.25, .75]) { g.beginPath(); g.moveTo(q, y + h * v - 4); g.lineTo(q, y + h * v + 4); g.stroke(); } } }
  }
  // a slab that slides; to is where its top left corner will be. shake 0..1 while it rumbles
  function shift(g, { x, y, w, h, shake = 0, to, realm = 3 }) {
    const k = amount(shake), c = [['#9c6a4c', '#6b4638', '#cfa071'], ['#c98a55', '#8a5434', '#efc08a'], ['#7a67bd', '#473580', '#c3b2f6'], ['#e7a548', '#a95f3c', '#ffe3a0']][realm] || ['#e7a548', '#a95f3c', '#ffe3a0'], jx = Math.sin(k * 61) * 2.2 * k, jy = Math.cos(k * 47) * 1.4 * k, dx = to ? to.x - x : 0, dy = to ? to.y - y : 0, far = Math.hypot(dx, dy) > 1, a = Math.atan2(dy, dx);
    if (far) { ghost(g, () => box(g, to.x + 2, to.y + 2, w - 4, h - 4, 5), c[2], 2.2); const m = Math.hypot(dx, dy); g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(a); for (let u = 24; u < m - 4; u += 20) { g.fillStyle = INK; oval(g, u, 0, 3.4); g.fillStyle = c[2]; oval(g, u, 0, 1.9); } g.restore(); }
    g.translate(jx, jy); const slab = () => box(g, x + 1.6, y + 1.6, w - 3.2, h - 3.2, 5); ink(g, c[0], slab, 3.4);
    inside(g, slab, () => { g.fillStyle = c[1]; g.fillRect(x, y + h - 8, w, 8); g.fillStyle = c[2]; g.fillRect(x, y, w, 6.5); g.fillStyle = 'rgba(43,31,61,.1)'; for (let i = -1; i < (w + h) / 18; i++) { poly(g, [[x + i * 18, y + h], [x + i * 18 + 8, y + h], [x + i * 18 + 8 + h, y], [x + i * 18 + h, y]]); g.fill(); } slab(); pen(g, INK, 3.4); g.stroke(); });
    for (const [px, py] of [[x + 8, y + 12], [x + w - 8, y + 12], [x + 8, y + h - 8], [x + w - 8, y + h - 8]]) if (h > 30) { g.fillStyle = INK; oval(g, px, py, 2.6); g.fillStyle = c[2]; oval(g, px - .6, py - .6, 1.2); }
    const r = Math.min(13, h * .36, w * .3); ink(g, '#fff7e6', () => round(g, x + w / 2, y + h / 2 + .5, r), 2.6);
    g.save(); g.translate(x + w / 2, y + h / 2 + .5); if (far) { g.rotate(a); pen(g, INK, r * .28); g.beginPath(); g.moveTo(-r * .5, 0); g.lineTo(r * .48, 0); g.moveTo(r * .08, -r * .42); g.lineTo(r * .52, 0); g.lineTo(r * .08, r * .42); g.stroke(); } else { g.fillStyle = INK; oval(g, 0, 0, r * .3); } g.restore();
    if (k > 0) for (let i = 0; i < 6; i++) { const u = (k * 2.3 + hash(i, 7)) % 1, px = x + hash(i, 3) * w; g.globalAlpha = (1 - u) * .9; ink(g, i % 2 ? c[2] : c[0], () => round(g, px, y + h + 2 + u * 16, 2.6 * (1 - u * .5)), 1.4); }
    if (k > 0) { g.globalAlpha = 1; for (const d of [-1, 1]) { const q = d < 0 ? x - 8 : x + w + 8; g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(q + (i % 2 ? 3 : -3), y + h / 2 - 10 + i * 5); pen(g, INK, 5); g.stroke(); pen(g, '#ffffff', 2.2); g.stroke(); } }
  }
  // life 1..0; the top is level with y, and it thins from below
  function cloud(g, { x, y, w, life = 1, t = 0 }) {
    const k = amount(life); if (k <= 0) return; const thin = k < .35, n = Math.max(2, Math.round(w / (thin ? 48 : 19))), s = w / n, h = lerp(10, fit.cloudThick, smooth(k * 1.5));
    const puff = () => { g.moveTo(x + 5, y + 1.6); g.lineTo(x + w - 5, y + 1.6); g.quadraticCurveTo(x + w + 1, y + 2, x + w, y + h * .42); for (let i = n; i > 0; i--) { const a = x + i * s, d = h * (.82 + .2 * hash(i, 4)) + Math.sin(t * 2.2 + i * 1.9) * 1.2; g.bezierCurveTo(a, y + d + 2, a - s, y + d + 2, a - s, y + h * .46); } g.quadraticCurveTo(x - 1, y + 2, x + 5, y + 1.6); g.closePath(); };
    g.fillStyle = 'rgba(43,31,61,.08)'; for (const e of [4, 8]) { g.save(); g.translate(0, e); g.beginPath(); puff(); g.fill(); g.restore(); }
    g.beginPath(); puff(); g.globalAlpha = thin ? .6 : 1; g.fillStyle = '#eaf3fb'; g.fill(); g.globalAlpha = 1; pen(g, INK, 3.2); if (thin) g.setLineDash([8, 6]); g.stroke(); g.setLineDash([]);
    inside(g, puff, () => { g.globalAlpha = thin ? .6 : 1; g.fillStyle = '#b9cfe6'; for (let i = 0; i < n; i++) oval(g, x + (i + .5) * s, y + h + 2, s * .6, h * .34); g.fillStyle = '#ffffff'; box(g, x + 4, y + 3.2, w - 8, 4.6, 2.3); g.fill(); });
    const m = Math.ceil(k * 4); if (!thin) for (let i = 0; i < 4; i++) ink(g, i < m ? '#ffd24a' : '#8fa5bd', () => round(g, x + w / 2 + (i - 1.5) * 11, y + Math.max(9, h * .52), 2.6), 1.6);
    for (let i = 0; i < 3; i++) { const u = (t * .45 + i / 3) % 1; g.globalAlpha = Math.sin(u * Math.PI) * .7; g.fillStyle = '#ffffff'; oval(g, x + (.2 + i * .3) * w + Math.sin(t + i) * 4, y + h + 4 + u * 13, 3.6 * (1 - u * .5)); }
  }
  // a fallen hero, waiting to be touched; x,y is the middle
  function bubble(g, { x, y, kind = 'fire', t = 0 }) {
    const fire = kind === 'fire', r = fit.bubbleR, by = y + Math.sin(t * 1.8) * 3, q = Math.sin(t * 3.1) * .035; g.translate(x, by); g.scale(1 + q, 1 - q);
    g.fillStyle = fire ? 'rgba(255,214,150,.5)' : 'rgba(150,226,255,.5)'; oval(g, 0, 0, r);
    g.save(); g.rotate(Math.sin(t * 1.3) * .2);
    ink(g, fire ? '#f2653a' : '#3a9fe0', () => (fire ? flame : drop)(g, 0, 15, fire ? 21 : 20), 2.8); g.fillStyle = fire ? '#ffc04a' : '#bdefff'; g.beginPath(); g.ellipse(0, 9.4, 7.2, 4.6, 0, 0, TAU); g.fill();
    pen(g, INK, 2); g.beginPath(); for (const d of [-1, 1]) { g.moveTo(d * 4.6 - 2.5, 0); g.quadraticCurveTo(d * 4.6, 3, d * 4.6 + 2.5, 0); } g.stroke(); g.fillStyle = INK; oval(g, 0, 5.2, 1.5, 1.9); g.fillStyle = 'rgba(255,255,255,.4)'; oval(g, -8, 3.6, 1.9, 1.2); oval(g, 8, 3.6, 1.9, 1.2); g.restore();
    pen(g, INK, 4.6); ring(g, 0, 0, r); pen(g, fire ? '#ffdf9c' : '#c4f4ff', 2); ring(g, 0, 0, r - .4);
    pen(g, 'rgba(255,255,255,.9)', 3.4); g.beginPath(); g.arc(0, 0, r - 6.5, 3.5, 4.35); g.stroke(); g.fillStyle = '#fff'; oval(g, r * .42, r * .6, 2.6, 1.8, -.6);
    for (let i = 0; i < 2; i++) { const u = (t * .4 + i / 2) % 1; const px = 15 + u * 13, py = -22 - u * 22, s = 5.2 * Math.sin(u * Math.PI); if (s < 1) continue; g.beginPath(); g.moveTo(px - s, py - s); g.lineTo(px + s, py - s); g.lineTo(px - s, py + s); g.lineTo(px + s, py + s); pen(g, INK, 4.8); g.stroke(); pen(g, '#fff', 2); g.stroke(); }
  }

  /* ---- effects ---- */
  // Jay's dash; x,y the hero's middle, face 1 or -1, k 0 (start) to 1 (gone)
  function dashTrail(g, { x, y, face = 1, k = 0 }) {
    const q = amount(k), a = 1 - q; if (a <= 0) return; g.translate(x, y); g.scale(face < 0 ? -1 : 1, 1);
    // three wavy tongues behind a round head; they stretch first and then thin out
    const l = 52 + 60 * Math.sin(Math.min(1, .2 + q * 1.3) * Math.PI / 2), th = Math.pow(a, .6), tips = [[-.72, -13], [-1, 1], [-.62, 14]];
    const comet = (len, e) => { const L = l * len, Y = v => v * e; g.moveTo(0, Y(-17)); g.bezierCurveTo(21, Y(-17), 21, Y(17), 0, Y(17)); g.bezierCurveTo(-L * .2, Y(17), -L * .32, Y(9), L * tips[2][0], Y(tips[2][1])); g.bezierCurveTo(-L * .42, Y(8), -L * .4, Y(5), -L * .46, Y(5)); g.bezierCurveTo(-L * .66, Y(7), -L * .8, Y(1), L * tips[1][0], Y(tips[1][1])); g.bezierCurveTo(-L * .8, Y(-3), -L * .62, Y(-2), -L * .48, Y(-5)); g.bezierCurveTo(-L * .5, Y(-9), -L * .6, Y(-9), L * tips[0][0], Y(tips[0][1])); g.bezierCurveTo(-L * .42, Y(-15), -L * .2, Y(-17), 0, Y(-17)); g.closePath(); };
    ink(g, '#f2542f', () => comet(1, th), 3); g.fillStyle = '#ffa62e'; g.beginPath(); comet(.76, th * .72); g.fill(); g.fillStyle = '#fff2a8'; g.beginPath(); comet(.5, th * .42); g.fill();
    for (let i = 0; i < 5; i++) { const px = -l * (.45 + .2 * i + q * .2) + 8, py = (i % 2 ? 1 : -1) * (19 + hash(i, 12) * 7), s = (7.5 - i * .7) * a + .8; if (s > 2.5) spark(g, px, py, s + 2, INK, i); spark(g, px, py, s, '#ffcf4a', i); }
  }
  // Jac's water umbrella; x,y the hero's middle, left 1..0 is the air that remains
  function glideBubble(g, { x, y, t = 0, left = 1 }) {
    const k = amount(left), r = 25 + Math.sin(t * 7) * .8, cy = y - 24; g.translate(x, cy); g.rotate(Math.sin(t * 3) * .06);
    const dome = () => { g.moveTo(-r, 2); g.bezierCurveTo(-r, -r * 1.16, r, -r * 1.16, r, 2); for (let i = 0; i < 4; i++) { const a = r - i * r / 2; g.quadraticCurveTo(a - r / 4, -5.5 + Math.sin(t * 9 + i) * 1.2, a - r / 2, 2); } g.closePath(); };
    pen(g, INK, 4); g.beginPath(); g.moveTo(-r + 3, 2); g.lineTo(-6, 20); g.moveTo(r - 3, 2); g.lineTo(6, 20); g.stroke(); pen(g, '#c4f4ff', 1.6); g.stroke();
    ink(g, `rgba(96,196,246,${.45 + .4 * k})`, dome, 3); g.fillStyle = 'rgba(255,255,255,.75)'; oval(g, -r * .42, -r * .5, 6.5, 3, -.6);
    pen(g, 'rgba(255,255,255,.55)', 1.8); g.beginPath(); g.moveTo(0, -r * .8); g.quadraticCurveTo(-r * .5, -r * .4, -r * .5, 1); g.moveTo(0, -r * .8); g.quadraticCurveTo(r * .5, -r * .4, r * .5, 1); g.stroke();
    // the arc above is the air that is left
    pen(g, INK, 6.4); g.beginPath(); g.arc(0, 2, r + 7, -Math.PI * .8, -Math.PI * .2); g.stroke(); if (k > 0) { pen(g, k < .3 ? '#ff8a5c' : '#eafcff', 3); g.beginPath(); g.arc(0, 2, r + 7, -Math.PI * .8, -Math.PI * .8 + Math.PI * .6 * k); g.stroke(); }
    for (let i = 0; i < 4; i++) { const u = (t * 1.1 + i / 4) % 1; g.globalAlpha = 1 - u; g.fillStyle = i % 2 ? '#7fd8ff' : '#ffffff'; oval(g, (i - 1.5) * 12, 6 + u * 24, 2, 3); }
  }
  // the steam hop; x,y between the feet, k 0..1
  function steamRing(g, { x, y, k = 0 }) {
    const q = amount(k), a = 1 - q; if (a <= 0) return; const r = 14 + 34 * (1 - (1 - q) * (1 - q)), n = 13; g.globalAlpha = Math.min(1, a * 3);
    const puffs = (e, back) => { g.beginPath(); for (let i = 0; i < n; i++) { const b = i * TAU / n + .3, s = Math.sin(b); if (back ? s >= 0 : s < 0) continue; round(g, x + Math.cos(b) * r, y - 3 + s * r * .26, Math.max(.1, (8.6 - q * 4.4 + hash(i, 5) * 2) * (back ? .8 : 1) + e)); } };
    for (const back of [true, false]) { puffs(1.2, back); pen(g, INK, 3); g.stroke(); g.fillStyle = INK; g.fill(); }
    for (const back of [true, false]) { puffs(0, back); g.fillStyle = back ? '#c8dcef' : '#f4faff'; g.fill(); }
    for (let i = 0; i < 4; i++) { const px = x + (i - 1.5) * 13, py = y - 10 - q * (22 + hash(i, 3) * 16); pen(g, INK, 5.4); g.beginPath(); g.moveTo(px, py + 9 * a); g.lineTo(px, py); g.stroke(); pen(g, i % 2 ? '#ffb56b' : '#8fdcff', 2.6); g.stroke(); }
  }

  const backdrops = [meadow, cliffs, mine, daybreak], lives = [meadowLife, cliffLife, mineLife, daybreakLife];
  // reduced motion shows one chosen moment, so nothing moves at all
  const api = {
    backdrop: (g, realm, hour = 0) => backdrops[realm](g, clamp(hour)), living: (g, realm, t = 0, still = false) => lives[realm](g, still ? 8 : t, still), terrain: ground, foreground: fringe,
    jelly, vine, snack, crack, egg, roll, gust, seesaw, bell, echo, cart, rail, glow, beat, shift, cloud, bubble, dashTrail, glideBubble, steamRing
  };
  for (const name of Object.keys(api)) api[name] = tidy(api[name]);
  api.fit = fit; // the measures a game needs to line its bodies up with the pictures
  return api;
})();
