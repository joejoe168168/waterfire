'use strict';
/* =========================================================================
   Season 5, The Last Dragon: the four bosses, drawn on a 2D canvas.

     BossArt.draw(g, who, { x, y, s, face, pose, t, k, hits, still })

   who     mole      Grumble the Mole
           baron     Baron Bluster
           copycat   The Copycat
           mother    the mother dragon
   x, y    middle of the feet; for the floating baron, the heart and the flight: middle of the lower edge
   s       scale                          face  1 right, -1 left
   pose    one of BossArt.POSES[who]      t     time in seconds
   k       progress 0..1 of a pose with a start and an end; all other poses ignore it
   hits    how often this boss has been beaten so far, and it shows:
             mole     3 helmets, one fewer for each hit
             baron    1 no hat, 2 half a moustache, 3 no cloud coat
             copycat  one more crack for each hit, up to 6
           In the pose 'hit' the new hit is already counted: hits 1 shows the first helmet on its way. 0 is read as 1 there.
   still   reduced motion: one calm, fixed picture for each pose. t and k do nothing then,
           but for the mother's 'sleep', whose k still says how awake she is

   Poses that run on k:  mole pop, bonk, hit, sink   baron inhale, blow, turn, ring, hit
                         copycat copy, land, warn, trapped, hit   mother sleep (how awake), touched
   baron 'turn' goes from face to -face: change face when k reaches 1.
   baron 'inhale' ends as 'blow' begins; the wind in 'blow' reaches about 200 px ahead.
   mole 'dizzy' and 'happy': the head is flat and keeps still, exactly fit.mole.top above the floor.

   copycat also takes   as: 'fire' | 'water' | null   its tint, with a flame or a curl of crystal on its head
                        was: the same, for 'copy' only: what it was before
   mother also takes    part: 'head' | 'body' | 'tail'   head if you leave it out; body and tail take the same pose, t and k
                        as the head and breathe with it. asleep, touched and beating are always the heart,
                        flying is always the whole figure. pip: false leaves Pip out of the flight.
                        Draw the tail first, then the body, then the head. fit.mother.room holds good places for a room 1152 px wide.

   Picture only: no stored state, no timers, no chance. The same arguments always give the same picture,
   and the canvas comes back as it was. Nobody draws a shadow on the floor.
   ========================================================================= */
const BossArt = (() => {
  const TAU = Math.PI * 2, { sin, cos, min, max, abs, PI } = Math, DEG = PI / 180;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
  const out = k => 1 - (1 - clamp(k)) ** 2;                                             // starts fast, lands softly
  const over = k => { k = clamp(k) - 1; return 1 + k * k * (2.7 * k + 1.7); };           // the same, a little too far and back
  const span = (v, a, b) => clamp((v - a) / (b - a));
  const bump = (v, a, b, r) => ease(span(v, a, a + r)) * (1 - ease(span(v, b - r, b))); // 0, up to 1 between a and b, back to 0
  const wrap = (v, n) => ((v % n) + n) % n;
  const chance = i => wrap(sin(i * 127.1 + 11.7) * 43758.5453, 1);                      // a fixed row of uneven numbers, 0 to 1

  const POSES = {
    mole: ['idle', 'mound', 'dig', 'rumble', 'pop', 'huff', 'run', 'bonk', 'dizzy', 'shake', 'hit', 'sink', 'happy'],
    baron: ['idle', 'boast', 'inhale', 'blow', 'laugh', 'turn', 'startled', 'ring', 'dizzy', 'hit', 'happy'],
    copycat: ['idle', 'watch', 'copy', 'run', 'jump', 'fall', 'land', 'grin', 'warn', 'trapped', 'cracked', 'hit', 'happy'],
    mother: ['sleep', 'stir', 'peek', 'awake', 'smile', 'nuzzle', 'asleep', 'touched', 'beating', 'flying']
  };

  /* ---- pencils ---- */
  const LINE = 2, THIN = 1.5;
  const paint = (g, fill, line, w = LINE) => { if (line) { g.strokeStyle = line; g.lineWidth = w * 2; g.stroke(); } g.fillStyle = fill; g.fill(); }; // the line lies outside the shape
  const stroke = (g, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
  const oval = (g, x, y, rx, ry = rx, a = 0) => { g.beginPath(); g.ellipse(x, y, max(0, rx), max(0, ry), a, 0, TAU); };
  const dot = (g, x, y, rx, ry, a, fill) => { oval(g, x, y, rx, ry, a); g.fillStyle = fill; g.fill(); };
  const poly = (g, pts) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(x, y); g.closePath(); };
  // a soft closed curve through every point
  const blob = (g, pts) => {
    const n = pts.length, at = i => pts[(i + n) % n]; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < n; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); }
    g.closePath();
  };
  // the shape of a rubber band around two circles
  const hull = (g, x1, y1, r1, x2, y2, r2) => {
    const d = Math.hypot(x2 - x1, y2 - y1) || .001, a = Math.atan2(y2 - y1, x2 - x1), b = Math.acos(clamp((r1 - r2) / d, -1, 1));
    g.beginPath(); g.arc(x1, y1, r1, a + b, a - b + TAU); g.arc(x2, y2, r2, a - b, a + b); g.closePath();
  };
  // many circles [x, y, r] with one line around all of them
  const puffs = (g, list, grow = 0) => { g.beginPath(); for (const [x, y, r] of list) { const q = max(0, r + grow); g.moveTo(x + q, y); g.arc(x, y, q, 0, TAU); } };
  const star = (g, x, y, r, n = 5, inner = .48, a = -PI / 2) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const q = a + i * PI / n, l = i % 2 ? r * inner : r; g.lineTo(x + cos(q) * l, y + sin(q) * l); } g.closePath(); };
  const heart = (g, x, y, r) => { g.beginPath(); g.moveTo(x, y + r * .95); g.bezierCurveTo(x - r * 1.75, y - r * .1, x - r * .95, y - r * 1.3, x, y - r * .45); g.bezierCurveTo(x + r * .95, y - r * 1.3, x + r * 1.75, y - r * .1, x, y + r * .95); g.closePath(); };
  // put a small drawing at x,y, turned by a
  const at = (g, x, y, a, f, sx = 1, sy = sx) => { g.save(); g.translate(x, y); if (a) g.rotate(a); if (sx !== 1 || sy !== 1) g.scale(sx, sy); f(); g.restore(); };
  const veil = (g, a, f) => { if (a <= .01) return; const old = g.globalAlpha; g.globalAlpha = old * clamp(a); f(); g.globalAlpha = old; };
  const blink = (t, n = 3.6) => 1 - bump(wrap(t + 1.3, n), 0, .18, .07);

  /* ---- small signs that several bosses share ---- */
  const zed = (g, x, y, s, line, m) => { for (const [c, w] of [[line, 4.4], ['#ffffff', 2]]) { g.beginPath(); g.moveTo(x - s * m, y - s); g.lineTo(x + s * m, y - s); g.lineTo(x - s * m, y + s); g.lineTo(x + s * m, y + s); stroke(g, c, w); } }; // m = -1 keeps it readable when the boss faces left
  const drop = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y - s * 1.7); g.quadraticCurveTo(x + s * 1.3, y, x + s * .75, y + s * .5); g.quadraticCurveTo(x, y + s * 1.2, x - s * .75, y + s * .5); g.quadraticCurveTo(x - s * 1.3, y, x, y - s * 1.7); g.closePath(); paint(g, '#a8e4ff', '#2a6ea8', 1.3); };
  // the exclamation mark over a warning
  const mark = (g, x, y, s, fill, line) => { g.beginPath(); g.moveTo(x - s * .34, y - s * 1.5); g.quadraticCurveTo(x, y - s * 1.8, x + s * .34, y - s * 1.5); g.lineTo(x + s * .17, y - s * .32); g.quadraticCurveTo(x, y - s * .18, x - s * .17, y - s * .32); g.closePath(); g.moveTo(x + s * .24, y + s * .16); g.arc(x, y + s * .16, s * .24, 0, TAU); paint(g, fill, line, 2.2); };
  const spiral = (g, x, y, r, a, line, w = 1.8) => { g.beginPath(); for (let i = 0; i <= 14; i++) { const q = a + i * .78, l = r * i / 14; g.lineTo(x + cos(q) * l, y + sin(q) * l); } stroke(g, line, w); };
  // little things that circle round a dizzy head; back half first, front half later
  const orbit = (g, x, y, rx, ry, t, n, front, draw) => { for (let i = 0; i < n; i++) { const a = t * 2.6 + i * TAU / n, z = sin(a); if (z > 0 === front) draw(x + cos(a) * rx, y + z * ry, 1 + z * .18, i); } };
  const gold = (g, x, y, r, a = 0) => { star(g, x, y, r, 5, .5, a - PI / 2); paint(g, '#ffd94a', '#8a4b12', 1.6); dot(g, x - r * .18, y - r * .22, r * .2, r * .2, 0, '#fff8d0'); };
  // a small cloud of dust: u 0 fresh .. 1 gone
  const dust = (g, x, y, r, u, fill, line) => { const q = r * (.5 + .7 * out(u)) * (1 - span(u, .6, 1)); if (q > .6) { puffs(g, [[x - q * .8, y - q * .5, q * .62], [x + q * .1, y - q * .9, q * .8], [x + q * .95, y - q * .45, q * .55]]); paint(g, fill, line, 1.5); } };

  // an eye: open 0..1, look px,py -1..1, lid: angle of the upper lid (grumpy > 0), or a kind: joy, shut, squeeze, spiral
  function eye(g, x, y, rx, ry, o) {
    const { kind = 'open', open = 1, px = .3, py = .1, pupil = .62, line, skin, lid = 0, side = 1, w = 2.1, iris, t = 0 } = o;
    if (kind === 'spiral') { oval(g, x, y, rx * 1.08, ry * 1.02); paint(g, '#ffffff', line, THIN); spiral(g, x, y, min(rx, ry) * .84, t * -5 * side, line, max(1.5, rx * .22)); return; }
    if (kind !== 'open' || open < .16) {
      g.beginPath(); const q = rx * .92;
      if (kind === 'joy') { g.moveTo(x - q, y + ry * .3); g.quadraticCurveTo(x, y - ry * 1.05, x + q, y + ry * .3); }
      else if (kind === 'squeeze') { const s = -side; g.moveTo(x - q * .8 * s, y - ry * .55); g.lineTo(x + q * .7 * s, y); g.lineTo(x - q * .8 * s, y + ry * .55); }
      else { g.moveTo(x - q, y); g.quadraticCurveTo(x, y + ry * .75, x + q, y); }
      stroke(g, line, w * 1.15); return;
    }
    oval(g, x, y, rx, ry); paint(g, '#ffffff', line, THIN);
    const lidded = open < .97 || lid; if (lidded) { g.save(); oval(g, x, y, rx, ry); g.clip(); }
    const pr = rx * pupil, X = x + clamp(px, -1, 1) * (rx - pr) * .92, Y = y + clamp(py, -1, 1) * (ry - pr) * .8;
    if (iris) { dot(g, X, Y, pr * 1.28, pr * 1.42, 0, iris); dot(g, X, Y, pr * .74, pr * 1.2, 0, '#1f2c3d'); } else dot(g, X, Y, pr, pr * 1.14, 0, '#1f2c3d');
    dot(g, X + pr * .34, Y - pr * .46, pr * .4, pr * .4, 0, '#ffffff'); dot(g, X - pr * .36, Y + pr * .46, pr * .18, pr * .18, 0, '#ffffff');
    if (lidded) { const e = y - ry + (1 - open) * ry * 2, s = lid * side * rx * 1.1; g.beginPath(); g.moveTo(x - rx * 1.4, y - ry * 1.4); g.lineTo(x + rx * 1.4, y - ry * 1.4); g.lineTo(x + rx * 1.4, e - s * 1.3); g.lineTo(x - rx * 1.4, e + s * 1.3); g.closePath(); g.fillStyle = skin; g.fill(); g.beginPath(); g.moveTo(x - rx * 1.4, e + s * 1.3); g.lineTo(x + rx * 1.4, e - s * 1.3); stroke(g, line, w); g.restore(); }
  }

  /* =======================================================================
     Grumble the Mole. Three helmets, one temper.
     ======================================================================= */
  const MOLE = { body: '#8d77ab', limb: '#735e93', light: '#b19bcb', belly: '#f4dfd2', pink: '#ff9dab', deep: '#ec7389', claw: '#fff4df', line: '#38264f', cheek: 'rgba(255,112,122,.5)' };
  const HELM = { fill: '#ffd02e', shade: '#f29d22', light: '#fff2a8', line: '#6e3f10' }, SOIL = { fill: '#a0694c', dark: '#7c4a3a', light: '#c68d64', line: '#48272b', leaf: '#62c04f', leafLine: '#23603a' }, DUST = '#f0d9b8', DUSTLINE = '#8a6049';

  // one helmet, 0,0 under the middle of its brim; dent 0 round .. 1 flat as a pancake
  function helmet(g, dent = 0) {
    const h = lerp(18, 9, dent), w = 19.5, c = lerp(.2, .72, dent) * w;
    g.beginPath(); g.moveTo(-w, -2); g.bezierCurveTo(-w, -h * .8, -lerp(.72, .98, dent) * w, -h, -c, -h); g.lineTo(c, -h); g.bezierCurveTo(lerp(.72, .98, dent) * w, -h, w, -h * .8, w, -2); g.closePath(); paint(g, HELM.fill, HELM.line);
    g.beginPath(); g.moveTo(w * .99, -3); g.bezierCurveTo(w, -h * .8, lerp(.72, .98, dent) * w, -h, c, -h); g.quadraticCurveTo(w * .62, -h * .6, w * .55, -3); g.closePath(); g.fillStyle = HELM.shade; g.fill();
    g.beginPath(); g.moveTo(-3.6, -2); g.lineTo(-3.2, -h); g.lineTo(3.2, -h); g.lineTo(3.6, -2); g.closePath(); g.fillStyle = HELM.light; g.fill();
    if (dent < .5) { g.beginPath(); g.moveTo(-14.5, -6); g.quadraticCurveTo(-13.5, -12, -9, -14.2); stroke(g, HELM.light, 2.4); }
    g.beginPath(); g.moveTo(-w - 3, -4); g.quadraticCurveTo(0, -5.5, w + 2, -4.4); g.quadraticCurveTo(w + 11, -3.6, w + 10, -.4); g.quadraticCurveTo(w + 2, .8, w - 2, .4); g.lineTo(-w - 2.4, .4); g.quadraticCurveTo(-w - 6, -1.6, -w - 3, -4); g.closePath(); paint(g, HELM.fill, HELM.line);
    g.beginPath(); g.moveTo(-w - 2, -.8); g.lineTo(w + 8, -.8); stroke(g, HELM.shade, 1.8);
  }
  // the stack: n helmets from 0,0 upwards; gap: how far they have hopped apart
  const stack = (g, n, { dent = 0, gap = 0, tilt = 0, sway = 0 } = {}) => { const step = lerp(12.5, 9, dent); for (let i = 0; i < n; i++) at(g, sway * i, -step * i - gap * (i + .6), tilt * (i + 1), () => helmet(g, dent)); };
  const clod = (g, x, y, r, a, i = 0) => { g.beginPath(); for (let j = 0; j < 6; j++) { const q = a + j * TAU / 6, l = r * (.78 + .34 * chance(i * 7 + j)); g.lineTo(x + cos(q) * l, y + sin(q) * l); } g.closePath(); paint(g, i % 3 === 1 ? SOIL.light : SOIL.fill, SOIL.line, 1.5); };
  const tuft = (g, x, y, h, lean = 0) => { g.beginPath(); for (const q of [-1, 0, 1]) { g.moveTo(x + q * 2.6 - 1.8, y); g.quadraticCurveTo(x + q * 3.4 + lean * .4, y - h * .6, x + q * h * .55 + lean, y - h * (q ? .78 : 1)); g.quadraticCurveTo(x + q * 3.8 + 2 + lean * .3, y - h * .4, x + q * 2.6 + 1.8, y); } paint(g, SOIL.leaf, SOIL.leafLine, 1.3); };
  // a heap of soil w wide and h high; push moves the top forward, quake makes the edge jump
  function heap(g, w, h, push = 0, quake = 0, ph = 0) {
    const a = w / 2, q = i => quake * sin(ph + i * 2.4) * 2.4, P = [[-a, 0], [-a * .86, -h * .3 + q(1)], [-a * .55 + push * .4, -h * .74 + q(2)], [-a * .12 + push, -h * 1 + q(3)], [a * .34 + push, -h * .9 + q(4)], [a * .68 + push * .5, -h * .55 + q(5)], [a * .93, -h * .2 + q(6)], [a, 0]];
    g.beginPath(); g.moveTo(P[0][0], 1); for (let i = 1; i < P.length - 1; i++) g.quadraticCurveTo(P[i][0], P[i][1], i === P.length - 2 ? a : (P[i][0] + P[i + 1][0]) / 2, i === P.length - 2 ? 1 : (P[i][1] + P[i + 1][1]) / 2);
    g.lineCap = 'butt'; stroke(g, SOIL.line, LINE * 2); g.lineCap = 'round'; g.fillStyle = SOIL.fill; g.fill();
    g.save(); g.clip(); g.beginPath(); g.moveTo(-a, 2); g.quadraticCurveTo(-a * .5, -h * .46, a * .1, -h * .2); g.quadraticCurveTo(a * .6, -h * .1, a, -h * .36); g.lineTo(a, 2); g.closePath(); g.fillStyle = SOIL.dark; g.fill();
    for (const [x, y, r] of [[-.5, .3, 3.4], [-.2, .66, 2.8], [.42, .56, 3.2], [.1, .2, 2.4], [.68, .22, 2.6], [-.74, .14, 2]]) dot(g, a * x + push * y, -h * y, r * 1.25, r * .85, .2, SOIL.light); g.restore();
  }
  // a pink paw with three claws; 0,0 the wrist, reaching to the right; fist closes it
  function paw(g, fist = 0) {
    for (const [y, a] of [[-5, -.34], [0, 0], [5, .34]]) at(g, 9, y * (1 - fist * .25), a, () => { const l = lerp(9.5, 3.5, fist); g.beginPath(); g.moveTo(-3, -2.7); g.quadraticCurveTo(l * .7, -2.7, l, 0); g.quadraticCurveTo(l * .7, 2.7, -3, 2.7); g.closePath(); paint(g, MOLE.claw, MOLE.line, 1.6); });
    oval(g, 5, 0, 9, 8.2); paint(g, MOLE.pink, MOLE.line, 1.8); if (!fist) dot(g, 4, 1.4, 4.2, 3.8, 0, MOLE.deep);
  }
  const moleArm = (g, x, y, [a, l, b = a, fist = 0]) => { const X = x + cos(a) * l, Y = y + sin(a) * l; hull(g, x, y, 7, X, Y, 5.4); paint(g, MOLE.limb, MOLE.line, 1.8); at(g, X, Y, b, () => paw(g, fist)); };
  const moleFoot = (g, [x, y, a = 0]) => at(g, x, y, a, () => { oval(g, 2, -4.6, 11, 5.2); paint(g, MOLE.pink, MOLE.line, 1.8); g.beginPath(); for (const q of [5, 9]) { g.moveTo(q, -6.6); g.lineTo(q + .8, -3.4); } stroke(g, MOLE.deep, 1.5); });

  const moleRest = n => ({
    n, x: 0, lift: 0, sx: 1, sy: 1, lean: 0, w: 35, h: 71, flat: .36, turn: 1, tail: 0, belly: 1,
    eye: { open: .74, px: .5, py: .1, lid: .3 }, brow: 1, by: 0, mouth: 'frown', gape: 1, sniff: 0, face: 0,
    hats: {}, hx: -1, hy: 0, feet: [[-13, 0], [15, 0]], arms: [[100 * DEG, 11, 84 * DEG], [70 * DEG, 10, 76 * DEG]], top: false
  });

  function moleFace(g, r, t) {
    const f = r.turn, y = -r.h * .61 + r.face, X = f * 11, line = MOLE.line;
    // eyes and the one brow that does all the work
    for (const q of [-1, 1]) { const ex = f * 7.5 + q * 9.6, e = { line, skin: MOLE.limb, side: q, w: 2, t, pupil: .6, ...r.eye }; eye(g, ex, y - 7.5, q * f < 0 ? 7.2 : 6.5, 8.2, e); }
    if (r.brow !== null) { const b = r.brow * 4.2, Y = y - 16.5 + r.by; for (const [c, w] of [[line, 7.6], ['#54416f', 4.2]]) { g.beginPath(); g.moveTo(f * 7 - 17, Y - b); g.quadraticCurveTo(f * 7 - 5, Y + b * .5, f * 7, Y + b); g.quadraticCurveTo(f * 7 + 5, Y + b * .5, f * 7 + 17, Y - b); stroke(g, c, w); } }
    // snout, mouth, nose
    const my = y + 18;
    if (r.mouth === 'yell' || r.mouth === 'laugh') {
      const w = 9.5 * r.gape, h = (r.mouth === 'yell' ? 13 : 11) * r.gape; g.beginPath(); g.moveTo(X - w, my - 2); g.quadraticCurveTo(X, my - 5, X + w, my - 2); g.bezierCurveTo(X + w, my + h, X - w, my + h, X - w, my - 2); g.closePath(); paint(g, '#7c2639', line, 1.8); dot(g, X, my + h * .58, w * .55, h * .2, 0, '#ff8d92');
    }
    oval(g, X, y + 9.5, 15, 10); g.fillStyle = MOLE.light; g.fill();
    g.beginPath();
    if (r.mouth === 'frown') { g.moveTo(X - 9, my + 3.4); g.quadraticCurveTo(X, my - 3.4, X + 9, my + 2.8); stroke(g, line, 2.2); }
    else if (r.mouth === 'wave') { g.moveTo(X - 9, my + 1); g.quadraticCurveTo(X - 5.5, my - 4, X - 2, my + .6); g.quadraticCurveTo(X + 2, my + 4, X + 5, my); g.quadraticCurveTo(X + 7, my - 2.6, X + 9, my + .6); stroke(g, line, 2.2); }
    else if (r.mouth === 'smile') { g.moveTo(X - 10, my - 2); g.quadraticCurveTo(X, my + 8, X + 10, my - 2.6); stroke(g, line, 2.2); }
    if (r.mouth !== 'wave') { const ty = r.mouth === 'frown' ? my + .2 : r.mouth === 'smile' ? my + 2.6 : my - 3; for (const q of [-1, 1]) { g.beginPath(); g.roundRect(X + q * 2.6 - 2.2, ty, 4.4, 6, 1.6); paint(g, '#ffffff', line, 1.3); } }
    if (r.tongue) { g.beginPath(); g.moveTo(X + 1, my); g.lineTo(X + 8, my - 1); g.quadraticCurveTo(X + 10, my + 10, X + 5, my + 10.5); g.quadraticCurveTo(X, my + 10, X + 1, my); paint(g, '#ff8d92', line, 1.6); }
    for (const q of [-1, 1]) if (q * f < .4) dot(g, f * 7 + q * 19, y + 7, 5, 3.4, 0, MOLE.cheek);
    g.beginPath(); for (const q of [-1, 1]) for (const e of [0, 1]) { g.moveTo(X + q * 11, y + 10 + e * 3.2); g.lineTo(X + q * 19, y + 9.4 + e * 5.6); } stroke(g, line, 1.3);
    at(g, X + f * 6, y + 4.2, r.sniff * .2, () => { oval(g, 0, 0, 8.4 + r.sniff, 6.8 + r.sniff * .7); paint(g, MOLE.pink, line, 1.8); dot(g, -2.6, -2.6, 2.6, 1.7, -.3, '#ffe3e6'); for (const q of [-1, 1]) dot(g, q * 2.9 + 1, 2.4, 1.3, 1.5, 0, line); });
  }
  function moleBody(g, r, t) {
    const W = r.w, h = r.h, T = lerp(.2, .64, r.flat) * W, line = MOLE.line;
    g.translate(r.x, -r.lift); if (r.lean) g.rotate(r.lean); g.scale(r.sx, r.sy);
    if (r.top < 2) moleArm(g, W * .68, -h * .42, r.arms[1]);
    g.beginPath(); g.moveTo(-W * .7, -13); g.quadraticCurveTo(-W * 1.15, -13 - r.tail * 3, -W * 1.24, -21 - r.tail * 5); stroke(g, line, 9); stroke(g, MOLE.pink, 5);
    moleFoot(g, r.feet[1]);
    g.beginPath(); g.moveTo(-T, -h); g.lineTo(T, -h); g.bezierCurveTo(lerp(T, W, .8), -h, W, -h * .64, W, -h * .36); g.bezierCurveTo(W, -h * .1, W * .8, -3, W * .42, -3); g.lineTo(-W * .42, -3); g.bezierCurveTo(-W * .8, -3, -W, -h * .1, -W, -h * .36); g.bezierCurveTo(-W, -h * .64, -lerp(T, W, .8), -h, -T, -h); g.closePath(); paint(g, MOLE.body, line);
    if (r.belly) dot(g, 6 * r.turn, -h * .2, W * .6, h * .165, 0, MOLE.belly);
    g.beginPath(); g.moveTo(-W * .84, -h * .36); g.quadraticCurveTo(-W * .84, -h * .62, -W * .7, -h * .76); stroke(g, MOLE.light, 3);
    moleFoot(g, r.feet[0]);
    if (r.behind) moleArm(g, -W * .6, -h * .4, r.arms[0]);
    moleFace(g, r, t);
    at(g, r.hx, -h + 6 + r.hy, 0, () => stack(g, r.n, r.hats));
    if (r.top > 1) moleArm(g, W * .6, -h * .36, r.arms[1]);
    if (!r.behind) moleArm(g, -W * .66, -h * .4, r.arms[0]);
  }
  // he stands in a hole: below the floor he is hidden, and loose soil lies in front
  const inHole = (g, r, t, w, h) => { heap(g, w, h * 1.15, -3); g.save(); g.beginPath(); g.moveTo(-130, -260); g.lineTo(130, -260); g.lineTo(130, -26); g.lineTo(w * .46, -14); g.lineTo(w * .4, -h * .3); g.lineTo(-w * .4, -h * .3); g.lineTo(-w * .46, -14); g.lineTo(-130, -26); g.closePath(); g.clip(); g.save(); moleBody(g, r, t); g.restore(); if (r.more) r.more(); g.restore(); heap(g, w * 1.04, h * .62, 2); };
  const moleStars = (g, y, t, front) => orbit(g, 0, y, 47, 7, t, 4, front, (x, Y, s, i) => gold(g, x, Y, 7 * s, sin(t * 3 + i) * .4));

  const MOLES = {
    idle(g, r, t) { const b = sin(t * 2.2); r.sy = 1 + b * .012; r.sx = 1 - b * .01; r.eye.open = .74 * blink(t); r.eye.px = .5 + sin(t * .9) * .4; r.hats = { gap: max(0, b) * .5, tilt: sin(t * 1.1) * .012 }; r.feet[1][2] = -max(0, sin(t * 9)) * .3 * (sin(t * 1.4) > 0 ? 1 : 0); r.arms = [[150 * DEG, 12, 20 * DEG, 1], [30 * DEG, 11, 150 * DEG, 1]]; moleBody(g, r, t); }, // fists on his hips
    mound(g, r, t, k, still, dir) { // only his nose and his helmets are out
      const q = still ? .7 : .5 - .5 * cos(t * 1.7), b = still ? 0 : sin(t * 1.7);
      at(g, -8, -21 - q * 1.4, -.1, () => stack(g, r.n, { gap: q * .8, tilt: -.02 })); if (!r.n) tuft(g, -8, -22, 11);
      g.scale(1 + b * .012, 1 + q * .05); heap(g, 82, 27, -2); tuft(g, -31, -7, 9, -2); tuft(g, 35, -4, 8, 2);
      g.beginPath(); for (const e of [-1, 1]) for (const i of [0, 1]) { g.moveTo(25 + e * 8, -12 + i * 3.4); g.lineTo(25 + e * 15, -13 + i * 6); } stroke(g, MOLE.line, 1.5);
      oval(g, 25, -13, 8.6, 7); paint(g, MOLE.pink, MOLE.line, 1.8); dot(g, 22.4, -15.6, 2.6, 1.7, -.3, '#ffe3e6'); for (const e of [-1, 1]) dot(g, 26 + e * 3, -10.6, 1.3, 1.5, 0, MOLE.line);
      const R = 2.4 + q * 6.4; oval(g, 31 + R * .7, -11 - R * .55, R); paint(g, 'rgba(214,244,255,.85)', '#4a86ad', 1.3); dot(g, 31 + R * .4, -11 - R * .95, R * .24, R * .24, 0, '#ffffff');
      for (let i = 0; i < 3; i++) { const u = still ? .25 + i * .3 : wrap(t * .3 + i / 3, 1), s = sin(u * PI) * (2.4 + u * 3.6); if (s > .8) zed(g, 34 + u * 16 + sin(u * 7) * 2, -25 - u * 34, s, MOLE.line, dir); }
    },
    dig(g, r, t, k, still) { // a stack of helmets that glides along like a shark's fin
      const w = t * 13; if (!still) for (let i = 0; i < 5; i++) { const u = wrap(t * 2.3 + i * .2, 1); clod(g, -30 - u * 30 - i * 2, -6 - sin(u * PI) * (12 + chance(i) * 14), 4.4 * (1 - u * .5), t * 6 + i, i); } else for (const [x, y, s] of [[-46, -10, 3.6], [-58, -4, 3], [-38, -18, 2.8]]) clod(g, x, y, s, x, 1);
      at(g, 6, -19 + sin(w) * 1, .13, () => stack(g, r.n, { gap: still ? .4 : .6 + .6 * sin(w * 2), tilt: -.035 })); if (!r.n) tuft(g, 6, -20, 10, -4);
      heap(g, 80, 27, 9, still ? 0 : .6, w * 1.4); g.beginPath(); for (const [x, h] of [[38, 9], [46, 6]]) { g.moveTo(x, 0); g.lineTo(x + 4, -h); g.lineTo(x + 8, 0); } paint(g, SOIL.light, SOIL.line, 1.5);
      for (const [x, n] of [[-52, 11], [-68, 8]]) { g.beginPath(); g.moveTo(x - n, 0); g.quadraticCurveTo(x, -n * .9, x + n, 0); stroke(g, SOIL.line, 3); g.fillStyle = SOIL.fill; g.fill(); }
    },
    rumble(g, r, t, k, still) { // spikes of earth, a split in the ground, flying crumbs and a big sign
      const q = still ? .6 : .5 + .5 * sin(t * 26), j = still ? 0 : sin(t * 61) * 1.8, b = still ? 0 : abs(sin(t * 11));
      for (let i = 0; i < 6; i++) { const u = still ? .5 : wrap(t * 2.4 + chance(i), 1), s = i % 2 ? 1 : -1; clod(g, s * (16 + chance(i + 9) * 30 + u * 8), -20 - sin(u * PI) * (18 + chance(i + 3) * 20), 4.6, t * 5 + i, i); }
      for (const s of [-1, 1]) for (const [x, h, w] of [[52, 20, 9], [38, 32, 11]]) { const H = h * (.72 + .28 * (x > 45 ? q : 1 - q)); g.beginPath(); g.moveTo(s * (x - w), 1); g.lineTo(s * (x + 8), -H); g.lineTo(s * (x + w), 1); g.closePath(); paint(g, SOIL.light, SOIL.line); g.beginPath(); g.moveTo(s * (x + 1), 0); g.lineTo(s * (x + 7.6), -H * .8); g.lineTo(s * (x + w - 1), 0); g.fillStyle = SOIL.dark; g.fill(); }
      at(g, j, -22, j * .03, () => stack(g, r.n, { gap: 1.5 + b * 4, tilt: j * .02 })); at(g, j, 0, 0, () => heap(g, 76, 30, 0, still ? .5 : 1, t * 40));
      g.beginPath(); g.moveTo(j - 4, -29); g.lineTo(j + 4, -21); g.lineTo(j - 5, -14); g.lineTo(j + 5, -7); g.lineTo(j, 0); stroke(g, SOIL.line, 3.4);
      const y = -46 - r.n * 14 - b * 5; mark(g, 0, y, 15 + b * 2, '#ffe14d', '#7a1f2c');
    },
    pop(g, r, t, k, still) { // out like a cork: too high, then down
      const up = over(k / .62), fly = bump(k, .05, .8, .3), down = bump(k, .74, .96, .1); r.lift = -84 * (1 - up) + fly * 12; r.sy = 1 + fly * .1 - down * .1; r.sx = 1 - fly * .07 + down * .09; r.mouth = 'yell'; r.gape = .7 + fly * .4; r.eye = { open: 1, px: .2, py: -.3, lid: .15, pupil: .5 }; r.brow = .6; r.by = -2;
      const a = ease((k - .7) / .3); r.arms = [[lerp(206, 196, a) * DEG, 17, lerp(238, 190, a) * DEG, a], [lerp(-26, -14, a) * DEG, 17, lerp(-58, -8, a) * DEG, a]]; r.hats = { gap: fly * 6, tilt: sin(k * 9) * .03 }; r.feet = [[-13, -fly * 2, .3 * fly], [15, -fly * 2, -.3 * fly]];
      inHole(g, r, t, 84, 20); for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, v = .6 + chance(i) * .8, u = k; if (u < .95) clod(g, s * (18 + v * 46 * u), -12 - v * 120 * u + 130 * u * u, 6 * (1 - u * .5), u * 8 + i, i); }
    },
    huff(g, r, t, k, still) { // the bull: head low, steam from the nose, one foot scraping
      const q = still ? .55 : wrap(t * 2.2, 1), p = still ? .3 : sin(t * 14), h = bump(q, 0, .6, .15); r.lean = .17; r.x = -5 - h * 2; r.sx = 1 + h * .03; r.eye = { open: .62, px: .9, py: .25, lid: .42, pupil: .5 }; r.brow = 1.5; r.by = 2.5; r.sniff = 1.2 + h * 1.4; r.face = 5; r.hats = { gap: still ? 0 : h * .8, tilt: .02, sway: 1 }; r.hy = 3;
      r.feet = [[-15 - p * 7, -max(0, p) * 5, max(0, p) * .5], [17, 0]]; r.behind = true; r.arms = [[146 * DEG, 13, 168 * DEG, 1], [18 * DEG, 11, 34 * DEG, 1]];
      for (let i = 0; i < 3; i++) { const u = still ? .2 + i * .25 : wrap(t * 2.2 + i / 3, 1); dust(g, -34 - u * 24, 0, 9, u, DUST, DUSTLINE); clod(g, -32 - u * 30, -8 - sin(u * PI) * 16, 3.2, u * 6, i); }
      moleBody(g, r, t);
      // two jets of steam, the same way he will run
      const l = 26 + h * 18; for (const s of [-1, 1]) at(g, 33, -30 + s * 2, s * .24 - .15, () => { puffs(g, [[l * .55, 0, 4.4], [l * .85, s * 1.5, 6.4], [l * 1.16, 0, 5]]); g.moveTo(0, -1.4); g.lineTo(l * .6, -4.6); g.lineTo(l * .6, 4.6); g.lineTo(0, 1.4); g.closePath(); paint(g, '#ffffff', '#5f6b8c', 1.8); });
    },
    run(g, r, t, k, still) {
      const w = t * 24, s = sin(w), up = abs(cos(w)), step = q => [2 + cos(q) * 17, -max(0, -sin(q)) * 11, max(0, -sin(q)) * .7 * (cos(q) > 0 ? -1 : 1)];
      r.lean = .2 + s * .03; r.lift = up * 4; r.feet = [step(w), step(w + PI)]; r.mouth = 'yell'; r.gape = 1 + up * .12; r.brow = 1.35; r.eye = { open: .8, px: .95, py: .05, lid: .36, pupil: .52 }; r.hats = { gap: 1 + up * 3.4, tilt: -.04 - s * .02, sway: -1.6 }; r.hx = -3; r.tail = 2 + s; r.h = 68;
      r.behind = true; r.arms = [[(118 + s * 42) * DEG, 14, (70 + s * 60) * DEG, 1], [(30 - s * 42) * DEG, 13, (-10 - s * 50) * DEG, 1]];
      for (let i = 0; i < 3; i++) { const u = still ? .2 + i * .3 : wrap(t * 2.6 + i / 3, 1); dust(g, -34 - u * 34, 0, 12, u, DUST, DUSTLINE); }
      g.beginPath(); for (const [y, a, b] of [[-62, -46, -70], [-44, -48, -80], [-26, -46, -66]]) { const d = still ? 0 : sin(w * .7 + y) * 6; g.moveTo(a + d, y); g.lineTo(b + d, y); } stroke(g, MOLE.line, 5); stroke(g, '#ffffff', 2); moleBody(g, r, t);
    },
    bonk(g, r, t, k, still) { // the stone is at his nose
      const hit = bump(k, -.2, .34, .16), back = ease((k - .2) / .4), wob = (1 - back) * 0 + sin(k * 34) * (1 - k) * back; r.sx = 1 - hit * .26; r.sy = 1 + hit * .12; r.x = 12 + hit * 6 - back * 14; r.lean = .1 - back * .16 + wob * .07; r.eye = { kind: 'squeeze' }; r.brow = null; r.mouth = k < .5 ? 'yell' : 'wave'; r.gape = .8;
      r.hats = { gap: bump(k, .02, .8, .24) * 11, tilt: hit * .03 + wob * .05, sway: hit * 4 }; r.behind = back < .5; r.arms = [[lerp(-120, 196, ease((k - .6) / .3)) * DEG, 15, lerp(-96, 150, ease((k - .6) / .3)) * DEG], [lerp(-64, -12, back) * DEG, 15, lerp(-76, 20, back) * DEG]]; r.feet = [[-15 - hit * 6, -hit * 7, hit * .6], [14, 0]]; moleBody(g, r, t);
      if (k < .5) for (let i = 0; i < 5; i++) { const a = (-.42 + i * .21) * PI, l = 12 + out(k / .5) * 26; gold(g, 44 + cos(a) * l, -40 + sin(a) * l * 1.3, 7.5 * (1 - k * 1.5), i); } // stars where nose met stone
    },
    dizzy(g, r, t, k, still) { // sits squashed down; his top stays still at 72, so a hero can stand there
      const b = sin(t * 2.4), n = r.n; r.h = n ? 72 - n * 9 + 5.9 : 72; r.w = 35 + n * 1.6; r.flat = .95; r.hats = { dent: 1 }; r.hx = -3; r.eye = { kind: 'spiral' }; r.brow = null; r.mouth = 'wave'; r.tongue = true; r.face = n > 2 ? 3 : 1; r.turn = .45 + b * .12; r.feet = [[-22, 0, -.5], [22, 0, -.15]]; r.arms = [[(150 + b * 4) * DEG, 11, 120 * DEG], [(30 - b * 4) * DEG, 11, 60 * DEG]];
      const o = -78; moleStars(g, o, t, false); moleBody(g, r, t); moleStars(g, o, t, true);
    },
    shake(g, r, t, k, still) { // no! no! no! Soil flies out of his ears
      const s = still ? .5 : sin(t * 19), c = still ? .6 : cos(t * 19); r.turn = s * .95; r.eye = { kind: 'squeeze' }; r.brow = null; r.mouth = 'wave'; r.hats = { gap: 1.4, tilt: -s * .05, sway: -s * 4.5 }; r.sx = 1 + abs(c) * .02; r.arms = [[(188 + s * 14) * DEG, 13, 160 * DEG], [(-6 + s * 14) * DEG, 12, 22 * DEG]]; moleBody(g, r, t);
      for (const q of [-1, 1]) { g.beginPath(); for (const e of [0, 1]) { const R = 44 + e * 8; g.moveTo(cos(-.5) * R * q, -44 + sin(-.5) * R); g.quadraticCurveTo(q * R * 1.08, -44, cos(.4) * R * q, -44 + sin(.4) * R); } stroke(g, MOLE.line, 5); stroke(g, '#ffffff', 2.2); }
      for (let i = 0; i < 6; i++) { const u = still ? .4 : wrap(t * 2 + i / 6, 1), q = i % 2 ? 1 : -1; clod(g, q * (34 + u * 26), -62 + chance(i) * 20 - sin(u * PI) * 10 + u * 20, 3.4 * (1 - u * .4), u * 9, i); }
    },
    hit(g, r, t, k, still) { // squashed, then he has to giggle; the top helmet is on its way
      const sq = bump(k, -.1, .34, .16), g1 = ease((k - .34) / .2), c = sin(k * 52) * g1 * (1 - span(k, .9, 1)); r.sy = 1 - sq * .26 + c * .02; r.sx = 1 + sq * .17; r.lift = g1 * abs(c) * 2; r.hats = { gap: bump(k, .2, .6, .18) * 5, tilt: c * .02 }; r.brow = g1 > .5 ? null : -.7; r.by = -4; r.eye = g1 > .5 ? { kind: 'joy' } : { open: 1, px: 0, py: -.9, pupil: .42 }; r.mouth = g1 > .5 ? 'laugh' : 'yell'; r.gape = .85 + abs(c) * .2;
      r.top = g1 > .5 ? 2 : 0; r.arms = g1 > .5 ? [[64 * DEG, 13, 12 * DEG], [(-150 + c * 6) * DEG, 9, (-158 + c * 10) * DEG, .6]] : [[196 * DEG, 13, 210 * DEG], [-16 * DEG, 13, -30 * DEG]]; moleBody(g, r, t);
      const u = still ? .42 : k, x = -8 - u * 92, y = -74 - r.n * 12.5 - sin(min(1, u * 1.05) * PI) * 34 + u * u * 70; veil(g, 1 - span(k, .9, 1), () => at(g, x, y, -u * 9.5, () => { g.translate(0, 9); helmet(g); }));
      if (k < .45) for (let i = 0; i < 6; i++) { const a = -PI * (.08 + i * .168), l = 30 + out(k / .45) * 26, X = cos(a) * l, Y = -76 - r.n * 11 + sin(a) * l * .7; gold(g, X, Y, 6.5 * (1 - k * 1.6), i); }
    },
    sink(g, r, t, k, still) { // giggles, waves and is gone
      const q = ease((k - .12) / .8), c = sin(k * 46); r.lift = -q * 128 + abs(c) * 1.5 * (1 - q); r.brow = null; r.eye = { kind: 'joy' }; r.mouth = 'laugh'; r.gape = .8 + abs(c) * .15; r.arms = [[150 * DEG, 12, 170 * DEG], [60 * DEG, 8, 80 * DEG]]; r.hats = { gap: q * 1.4 }; const w = sin(k * 32); r.more = () => moleArm(g, 30, -lerp(46, 4, ease(k * 1.5)) + ease((k - .72) / .2) * 44, [(-62 + w * 10) * DEG, 22, (-80 + w * 26) * DEG]); // the paw waves to the last
      inHole(g, r, t, 84, 20); for (let i = 0; i < 4; i++) { const u = still ? .4 : wrap(k * 3 + i / 4, 1); if (k > .1) clod(g, (i % 2 ? 1 : -1) * (26 + u * 18), -12 - sin(u * PI) * 16, 3.6, u * 7, i); }
    },
    happy(g, r, t, k, still) { // a friendly step: his flat head stays exactly at 72
      const b = sin(t * 3.1); r.n = 0; r.h = 72; r.flat = .95; r.w = 36; r.brow = null; r.eye = { kind: 'joy' }; r.mouth = 'smile'; r.turn = .7; r.face = 2; r.feet = [[-20, 0, -.5], [24, 0, -.3]]; r.arms = [[150 * DEG, 11, 100 * DEG], [0, 0]]; r.tail = 1 + b;
      const a = (-34 + b * 13) * DEG; r.arms[1] = [a, 17, a - .5, 1];
      const X = 25 + cos(a) * 26, Y = -30 + sin(a) * 26; at(g, X, Y, .5 + b * .24, () => { g.beginPath(); g.moveTo(0, 12); g.quadraticCurveTo(-3, -8, 0, -25); stroke(g, SOIL.leafLine, 5.6); stroke(g, SOIL.leaf, 2.6); g.beginPath(); g.moveTo(-1, -6); g.quadraticCurveTo(8, -15, 13, -10); g.quadraticCurveTo(8, -3, -1, -6); paint(g, SOIL.leaf, SOIL.leafLine, 1.3); const P = []; for (let i = 0; i < 6; i++) { const q = i * TAU / 6; P.push([cos(q) * 6.6, -28 + sin(q) * 6.6, 4.9]); } puffs(g, P); paint(g, '#ffffff', '#8a4a6e', 1.8); oval(g, 0, -28, 4.4); paint(g, '#ffc53a', '#8a4a12', 1.2); });
      moleBody(g, r, t);
      // a sticking plaster where the helmets used to be
      at(g, -19, -64, -.42, () => { g.beginPath(); g.roundRect(-8, -3.2, 16, 6.4, 3.2); paint(g, '#ffdcb0', MOLE.line, 1.5); dot(g, 0, 0, 2.6, 2.2, 0, '#f0b27c'); });
      for (let i = 0; i < 2; i++) { const u = still ? .35 + i * .35 : wrap(t * .4 + i * .5, 1); veil(g, sin(u * PI) * 1.6, () => { heart(g, -36 - i * 7 + sin(u * 6) * 3, -40 - u * 26, 5 + i); paint(g, '#ff7a9a', '#8c2450', 1.5); }); }
    }
  };
  function mole(g, o) {
    const r = moleRest(max(0, 3 - o.hits)); if (o.pose === 'hit') r.n = 3 - clamp(o.hits, 1, 3);
    MOLES[o.pose](g, r, o.t, o.k, o.still, o.dir);
  }

  /* =======================================================================
     Baron Bluster. Mostly air, and very proud of it.
     ======================================================================= */
  const BARON = { skin: '#a9d6f7', deep: '#7db4e6', light: '#d8effd', line: '#34426f', nose: '#ff9fb0', cheek: 'rgba(255,112,122,.5)', coat: '#ffffff', shade: '#cbdcf6', tail: '#c3e2fa', wind: '#ffffff', must: '#e27d4a', mustLight: '#f6a86f', mustLine: '#7a3324', hat: '#7356bd', hatDark: '#553c98', hatLight: '#9c82dc', hatLine: '#2e2058', band: '#ffb83d', gold: '#ffcf4a', goldLine: '#8a4b12', tie: '#f0605f', tieLine: '#7d2338', glove: '#fffaf0', cuff: '#ffcf4a' };

  // the tall hat, 0,0 under the middle of its brim; crush 1 = sat upon
  function topHat(g, crush = 0) {
    const h = lerp(35, 20, crush), b = crush * 5, c = BARON;
    g.beginPath(); g.moveTo(-13, -3); g.quadraticCurveTo(-12 - b * 1.4, -h * .5, -16 + b * .6, -h); g.quadraticCurveTo(-b, -h - 3 + crush * 8, 16 + b * .4, -h - crush * 3); g.quadraticCurveTo(12 + b, -h * .42, 13, -3); g.closePath(); paint(g, c.hat, c.hatLine);
    g.beginPath(); g.moveTo(13, -3); g.quadraticCurveTo(12 + b, -h * .42, 16 + b * .4, -h - crush * 3); g.lineTo(9, -h - 1); g.quadraticCurveTo(7 + b, -h * .45, 7, -3); g.closePath(); g.fillStyle = c.hatDark; g.fill();
    g.beginPath(); g.moveTo(-9, -12); g.quadraticCurveTo(-8 - b, -h * .6, -11 + b * .5, -h + 3.5); stroke(g, c.hatLight, 2.6);
    if (crush) { g.beginPath(); g.moveTo(-10, -12); g.lineTo(-3, -9.5); g.lineTo(4, -13); g.lineTo(11, -10.5); stroke(g, c.hatLine, 1.6); }
    g.beginPath(); g.moveTo(-13, -3); g.lineTo(-12.8, -9.5); g.quadraticCurveTo(0, -7.5, 12.8, -9.5); g.lineTo(13, -3); g.closePath(); g.fillStyle = c.band; g.fill();
    g.beginPath(); g.moveTo(-23, -3.6 - crush * 3); g.quadraticCurveTo(-12, .6, 0, .6); g.quadraticCurveTo(12, .6, 23, -3.6 + crush * 2); g.quadraticCurveTo(25, 1, 20, 3 + crush * 2); g.quadraticCurveTo(0, 7, -20, 3 - crush * 2); g.quadraticCurveTo(-25, 1, -23, -3.6 - crush * 3); g.closePath(); paint(g, c.hat, c.hatLine);
    g.beginPath(); g.moveTo(-17, 1.6); g.quadraticCurveTo(-8, 3.4, 2, 3.4); stroke(g, c.hatLight, 1.8);
  }
  // half a moustache from the nose outwards; side -1 or 1, up lifts the tip, curl 0 hangs .. 1 proud
  function tache(g, x, y, side, up = 0, curl = 1, s = 1) {
    at(g, x, y, -side * up, () => { const d = (1 - curl) * 9, path = () => { g.beginPath(); g.moveTo(1, 0); g.bezierCurveTo(8, -6, 12, 5 + d * .4, 19, 3.4 + d); g.bezierCurveTo(27, 1 + d, 27, -10 + d, 20, -10.5 + d * 1.2); g.bezierCurveTo(15.5, -10.4 + d * 1.2, 15, -4.6 + d, 19.4, -4.6 + d); };
      path(); stroke(g, BARON.mustLine, 8.2); oval(g, 7, -.6, 8.6, 5.4, .1); g.fillStyle = BARON.mustLine; g.fill(); path(); stroke(g, BARON.must, 4.6); oval(g, 7, -.6, 6.8, 3.6, .1); g.fillStyle = BARON.must; g.fill(); g.beginPath(); g.moveTo(4, -2); g.quadraticCurveTo(9, -3.4, 13, .4); stroke(g, BARON.mustLight, 1.6); }, side * s, s);
  }
  // a floating glove: open hand, fist, or a flat hand
  const glove = (g, [x, y, a = 0, kind = 'open', s = 1]) => at(g, x, y, a, () => {
    g.beginPath(); g.roundRect(-9, -4.6, 5, 9.2, 2); paint(g, BARON.cuff, BARON.goldLine, 1.6);
    puffs(g, kind === 'fist' ? [[1, 0, 6.6], [4.6, -3.2, 3.5], [5.4, 1.4, 3.5], [0, -5.6, 3.1]] : kind === 'flat' ? [[0, 0, 5.8], [5, -1.6, 4], [9, -1.4, 3.4], [5, 2, 3.8], [1, -5.6, 3]] : [[0, 0, 6], [7, -4.6, 3.1], [9, .2, 3.1], [6.8, 4.8, 3], [.6, -7.2, 3]]);
    paint(g, BARON.glove, BARON.line, 1.8); if (kind === 'fist') { g.beginPath(); g.moveTo(3, -1); g.lineTo(7.4, -1); stroke(g, BARON.line, 1.4); }
  }, s);
  // one ribbon of wind that ends in a curl; l long, c the size of the curl, up which way it curls
  const gust = (g, x, y, l, c, up) => { g.moveTo(x, y); g.quadraticCurveTo(x + l * .5, y - up * 5, x + l, y); g.bezierCurveTo(x + l + c * 1.5, y, x + l + c * 1.4, y - up * c * 2, x + l, y - up * c * 1.7); g.bezierCurveTo(x + l - c * .8, y - up * c * 1.5, x + l - c * .5, y - up * c * .6, x + l + c * .1, y - up * c * .8); };
  const windLine = (g, w = 2.6) => { stroke(g, BARON.line, w + 3.2); stroke(g, BARON.wind, w); };

  const COAT = [[-26, -38, 13], [-16, -50, 12], [1, -53, 12], [17, -49, 12], [27, -37, 13], [17, -26, 12], [0, -23, 12], [-17, -25, 12], [0, -38, 20]];
  const baronRest = n => ({
    x: 0, lift: 0, lean: 0, sx: 1, sy: 1, turn: 1, chest: 0, sway: 0, curl: 0, head: 0, hx: 0, hy: 0,
    eye: { open: .86, px: .4, py: 0 }, brow: .3, by: 0, mouth: 'smirk', gape: 1, puff: 0, tacheUp: 0, tacheCurl: 1,
    hat: n < 1, whole: n < 2, coat: n < 3, hatX: 0, hatY: 0, hatA: -.08, hands: [[-38, -34, 2.4, 'fist'], [40, -36, -.3, 'fist']], plaster: n > 0
  });
  function baronTail(g, r) { // a small whirlwind instead of legs
    const s = r.sway, P = u => [sin(u * 2.6 + r.curl) * 7 * (1 - u) + s * (1 - u) * 9, -2 - u * 26, lerp(2, 19, u ** .9)];
    g.beginPath(); const tip = P(0)[0] - s * 3; g.moveTo(tip - 13, -7); { const [x, y, w] = P(.3); g.quadraticCurveTo(tip - 8, -3, x - w, y); } for (let i = 3; i <= 6; i++) { const [x, y, w] = P(i / 6); g.lineTo(x - w, y); } for (let i = 6; i >= 2; i--) { const [x, y, w] = P(i / 6); g.lineTo(x + w, y); } g.quadraticCurveTo(tip + 1, 4, tip - 13, -7); g.closePath(); paint(g, BARON.tail, BARON.line);
    g.beginPath(); for (const u of [.48, .78]) { const [x, y, w] = P(u); g.moveTo(x - w * .96, y - 1); g.quadraticCurveTo(x, y + 5, x + w * .7, y + 1); } stroke(g, BARON.deep, 2.2);
  }
  function baronHead(g, r, t) {
    const f = r.turn, c = BARON, Y = -76, X = f * 9, p = r.puff;
    // cloud hair behind the ears
    puffs(g, [[-21 - f * 2, Y + 2, 7], [-23 - f * 2, Y + 11, 6], [21 - f * 2, Y + 2, 7], [23 - f * 2, Y + 11, 6]]); paint(g, c.coat, c.line);
    blob(g, [[0, Y - 22], [18 + p, Y - 14], [23 + p * 3, Y + 3], [14 + p * 4, Y + 20], [0, Y + 24], [-14 - p * 4, Y + 20], [-23 - p * 3, Y + 3], [-18 - p, Y - 14]]); paint(g, c.skin, c.line);
    g.beginPath(); g.moveTo(-18, Y - 2); g.quadraticCurveTo(-17, Y - 13, -8, Y - 17); stroke(g, c.light, 3);
    if (!r.hat) { g.beginPath(); g.moveTo(-3, Y - 22); g.bezierCurveTo(-8, Y - 33, 7, Y - 36, 6, Y - 28); g.bezierCurveTo(5.5, Y - 25, 0, Y - 26, 2, Y - 29); stroke(g, c.line, 6.4); stroke(g, c.coat, 2.8); }
    if (!r.hat && r.plaster) at(g, -11 * f, Y - 14, -.5 * f, () => { g.beginPath(); g.roundRect(-6, -2.8, 12, 5.6, 2.6); paint(g, '#ffd9ae', '#a8623e', 1.2); dot(g, 0, 0, 1.8, 1.6, 0, '#f2b27e'); });
    for (const q of [-1, 1]) dot(g, f * 6 + q * 15.5, Y + 8, 5 + p * 2.5, 3.6 + p * 2, 0, c.cheek);
    if (p) for (const q of [-1, 1]) { oval(g, f * 6 + q * (15 + p * 2), Y + 8, 7.5 * p + 1, 7 * p + 1); paint(g, c.skin, c.line, 1.6); dot(g, f * 6 + q * (15.5 + p * 2), Y + 9, 5 * p, 4.2 * p, 0, c.cheek); }
    for (const q of [-1, 1]) { const ex = f * 7 + q * 8.6, e = { line: c.line, skin: c.deep, side: q, w: 2, t, pupil: .6, ...r.eye }; eye(g, ex, Y - 5, q * f < 0 ? 6.3 : 5.8, 7.4, e); }
    // monocle on the leading eye, with its chain
    { const q = f < 0 ? -1 : 1, ex = f * 7 + q * 8.6; g.beginPath(); g.moveTo(ex + q * 8, Y); g.quadraticCurveTo(ex + q * 12, Y + 12, ex + q * 7, Y + 22); stroke(g, c.goldLine, 1.4); oval(g, ex, Y - 5, 8.2, 9); stroke(g, c.goldLine, 4.4); stroke(g, c.gold, 2); }
    if (r.brow !== null) for (const q of [-1, 1]) { const b = r.brow * 3.4; g.beginPath(); g.moveTo(f * 7 + q * 3.4, Y - 14 + b + r.by); g.quadraticCurveTo(f * 7 + q * 9, Y - 18.5 + r.by, f * 7 + q * 15, Y - 14 - b * .6 + r.by); stroke(g, c.line, 6.4); stroke(g, c.coat, 3.4); }
    // mouth under the moustache
    const my = Y + 16.5;
    if (r.mouth === 'open' || r.mouth === 'laugh') { const w = 9 * r.gape, h = 12 * r.gape; g.beginPath(); g.moveTo(X - w, my - 2); g.quadraticCurveTo(X, my - 4, X + w, my - 2); g.bezierCurveTo(X + w, my + h, X - w, my + h, X - w, my - 2); g.closePath(); paint(g, '#5d2747', c.line, 1.8); dot(g, X, my + h * .56, w * .55, h * .2, 0, '#ff8d92'); }
    else if (r.mouth === 'o') { oval(g, X + f * 5, my + 3, 5.4 * r.gape, 6 * r.gape); paint(g, '#5d2747', c.line, 1.8); }
    else if (r.mouth === 'teeth') { g.beginPath(); g.roundRect(X - 10, my, 20, 8, 3); paint(g, '#ffffff', c.line, 1.8); g.beginPath(); g.moveTo(X - 9, my + 4); for (let i = 1; i <= 6; i++) g.lineTo(X - 9 + i * 3, my + 4 + (i % 2 ? -1.6 : 1.6)); stroke(g, c.line, 1.4); }
    else if (r.mouth === 'wave') { g.beginPath(); g.moveTo(X - 7, my + 5); g.quadraticCurveTo(X - 4, my + 1, X, my + 5); g.quadraticCurveTo(X + 4, my + 9, X + 7, my + 4); stroke(g, c.line, 2.2); }
    else { g.beginPath(); g.moveTo(X - 6, my + 3.4); g.quadraticCurveTo(X + 1, my + 8.4, X + 8, my + 2); stroke(g, c.line, 2.2); }
    const ty = Y + 14, tx = X + f * 1.5; if (r.whole) tache(g, tx, ty, -1, r.tacheUp, r.tacheCurl, .94); else { g.beginPath(); for (let i = 0; i < 3; i++) { g.moveTo(tx - 4 - i * 4, ty - 1); g.lineTo(tx - 5.5 - i * 4, ty + 3); } stroke(g, c.mustLine, 1.8); } tache(g, tx, ty, 1, r.tacheUp, r.tacheCurl, .94);
    oval(g, tx, Y + 8, 7, 6.2); paint(g, c.nose, c.line, 1.8); dot(g, tx - 2.2, Y + 5.5, 2.3, 1.6, -.3, '#ffe6ea');
  }
  function baronBody(g, r, t) {
    const c = BARON, q = 1 + r.chest * .36;
    g.translate(r.x, -r.lift); if (r.lean) { g.translate(0, -40); g.rotate(r.lean); g.translate(0, 40); } if (r.sx !== 1 || r.sy !== 1) { g.translate(0, -40); g.scale(r.sx, r.sy); g.translate(0, 40); }
    glove(g, r.hands[1]); baronTail(g, r);
    if (r.coat) {
      const b = (i, x, y, R) => [x * q + sin(t * 1.9 + i * 1.7) * .8, -38 + (y + 38) * (1 + r.chest * .5) - r.chest * 3, R * (1 + r.chest * .3)], L = COAT.map(([x, y, R], i) => b(i, x, y, R));
      puffs(g, L); paint(g, c.shade, c.line); g.fillStyle = c.coat; puffs(g, L.map(([x, y, R]) => [x - 1.4, y - 3, R - 2.2])); g.fill();
      g.beginPath(); for (const [x, y, R, a] of [[-20, -26, 8, .5], [20, -27, 8, 1.6], [-13, -43, 7, 2.6]]) g.moveTo(x * q + cos(a) * R, y + sin(a) * R), g.arc(x * q, y, R, a, a + 1.7); stroke(g, c.shade, 2.6);
      for (const y of [-37, -25]) { oval(g, 7 * r.turn * q, y, 3.4); paint(g, c.gold, c.goldLine, 1.5); }
    } else { // under all that cloud: a thin baron in his striped vest
      const b = r.chest * 19; blob(g, [[-10, -56], [0, -58], [10, -56], [13 + b, -43 - b * .1], [17 + b * .8, -28 + b * .1], [0, -22 + b * .5], [-17 - b * .8, -28 + b * .1], [-13 - b, -43 - b * .1]]); paint(g, '#fff7ee', c.line);
      g.save(); g.clip(); g.beginPath(); for (let i = 0; i < 5; i++) { const y = -52 + i * (7.4 + b * .1), w = 20 + b; g.moveTo(-w, y - 1); g.quadraticCurveTo(4 * r.turn, y + 4 + b * .4, w, y - 1); } stroke(g, '#ec6d74', 3.4); g.restore();
    }
    // bow tie
    at(g, 5 * r.turn + r.hx * .5, -49.5 + r.hy * .5 - r.chest * 1, r.head * .5, () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(-10, -5.5); g.quadraticCurveTo(-12, 0, -10, 6); g.lineTo(10, -5.5); g.quadraticCurveTo(12, 0, 10, 6); g.closePath(); paint(g, c.tie, c.tieLine, 1.6); oval(g, 0, 0, 2.8, 3); paint(g, '#ff8b84', c.tieLine, 1.3); });
    g.save(); g.translate(r.hx, r.hy); if (r.head) { g.translate(0, -58); g.rotate(r.head); g.translate(0, 58); }
    baronHead(g, r, t);
    if (r.hat) at(g, -2 * r.turn + r.hatX, -95 + r.hatY, r.hatA, () => topHat(g));
    g.restore();
    glove(g, r.hands[0]);
  }
  // a small brass bell
  const bell = (g, x, y, s, a) => at(g, x, y, a, () => { dot(g, 0, 5.4, 2.4, 2.4, 0, BARON.goldLine); g.beginPath(); g.moveTo(-6.4, 4.4); g.quadraticCurveTo(-4.4, 2, -4.2, -1.6); g.bezierCurveTo(-4, -7.4, 4, -7.4, 4.2, -1.6); g.quadraticCurveTo(4.4, 2, 6.4, 4.4); g.closePath(); paint(g, BARON.gold, BARON.goldLine, 1.6); dot(g, -1.6, -2, 1, 2.2, .2, '#fff3bd'); }, s);
  const float = (r, t, a = 1) => { const b = sin(t * 2.1); r.lift += 3 + b * 3 * a; r.sway = cos(t * 2.1) * .8 * a; r.curl = sin(t * 1.5) * .6; r.hatY -= max(0, -b) * 1.4 * a; r.hands[0][1] += sin(t * 2.1 - .8) * 1.6 * a; r.hands[1][1] += sin(t * 2.1 - 1.3) * 1.6 * a; return b; };

  const BARONS = {
    idle(g, r, t) { const b = float(r, t); r.eye.open = .86 * blink(t, 4.1); r.eye.px = .4 + sin(t * .8) * .45; r.tacheUp = bump(wrap(t, 5), 3.4, 4.6, .2) * sin(t * 16) * .16; r.head = sin(t * 1.05) * .03; r.sx = 1 - b * .01; baronBody(g, r, t); },
    boast(g, r, t) { // nose in the air, chest out, one glove on his heart
      const b = float(r, t, .6); r.chest = .42 + b * .06; r.lean = -.12; r.head = -.14; r.hy = -2; r.eye = { kind: 'joy' }; r.brow = -.5; r.by = -2; r.mouth = 'laugh'; r.gape = .72 + sin(t * 9) * .1; r.tacheUp = .05; r.hatA = -.2;
      r.hands = [[-2, -38 + b, -.3, 'flat'], [47, -72 + b * 2, -1.1, 'open']]; baronBody(g, r, t); for (const [x, y, s, p] of [[-46, -86, 7, 0], [-54, -58, 5, 1.6], [62, -96, 6, 3.1]]) { const q = s * (.65 + .35 * sin(t * 4 + p)); star(g, x, y, q, 4, .3); paint(g, '#fff6c2', BARON.goldLine, 1.5); }
    },
    inhale(g, r, t, k, still) { // he fills up like a balloon; arrows of air run into his mouth
      const q = ease(k), j = still ? 0 : sin(t * 38) * q * q * 1.6; r.x = j; r.lift = 4 + q * 7; r.chest = q * 1.25; r.lean = -q * .16; r.head = -q * .05; r.hy = -q * 13; r.puff = q; r.mouth = 'o'; r.gape = 1.25; r.eye = q > .6 ? { kind: 'squeeze' } : { open: 1, px: .7, py: .1 }; r.brow = .8; r.tacheUp = -.05 + q * .1; r.hatY = -q * 5; r.hatA = -.08 - q * .1; r.hands = [[lerp(-38, -58, q), lerp(-34, -48, q), 2.9, 'open'], [lerp(40, 58, q), lerp(-36, -40, q), .5, 'open']];
      baronBody(g, r, t); const a = ease(k * 5); veil(g, a, () => { for (let i = 0; i < 3; i++) { const u = still ? .2 + i * .28 : wrap(t * 1.9 + i / 3, 1), x = 128 - u * 78, s = (1 - u * .55) * 15 * bump(u, 0, 1, .16); g.beginPath(); g.moveTo(x + s * .8, -66 - s * 1.5); g.quadraticCurveTo(x + s * .1, -66 - s * .4, x - s * .5, -66); g.quadraticCurveTo(x + s * .1, -66 + s * .4, x + s * .8, -66 + s * 1.5); if (s > 1) { stroke(g, BARON.line, 8.4); stroke(g, '#ffffff', 4.8); } }
        g.beginPath(); for (let i = 0; i < 2; i++) { const u = still ? .35 : wrap(t * 1.6 + i * .5, 1), h = (i - .5) * 92, x = 130 - u * 60; g.moveTo(x, -66 + h * (1 - u * .7)); g.quadraticCurveTo(x - 9, -66 + h * (1 - u * .7) * .96, x - 20, -66 + h * (1 - u) * .8); } windLine(g, 2); });
    },
    blow(g, r, t, k, still) { // all of it comes out again, straight ahead
      const p = still ? 1 : bump(k, -.02, 1.02, .12), q = 1 - ease(k), j = still ? 0 : sin(t * 44) * p; r.chest = q * 1.1; r.lean = .17 * p; r.x = -8 * p + j; r.lift = 5; r.head = .06; r.puff = .55 + q * .35; r.mouth = 'o'; r.gape = 1.15; r.eye = { kind: 'squeeze' }; r.brow = 1; r.tacheUp = j * .1; r.hatY = -3; r.hatA = -.24; r.hatX = -3; r.sway = -2.2 * p; r.hands = [[-46, -48, 2.9, 'open'], [30, -28, 2.6, 'fist']];
      const X = 34, Y = -64; veil(g, p, () => { const L = 165; g.beginPath(); g.moveTo(X, Y - 3); g.quadraticCurveTo(X + L * .5, Y - 22, X + L, Y - 38); g.quadraticCurveTo(X + L + 10, Y, X + L, Y + 42); g.quadraticCurveTo(X + L * .5, Y + 24, X, Y + 4); g.closePath(); g.fillStyle = 'rgba(255,255,255,.42)'; g.fill();
        g.beginPath(); for (let i = 0; i < 5; i++) { const u = still ? .18 + i * .1 : wrap(t * 1.7 + i * .37, 1), h = (i - 2) * .22, a = 10 + u * 72, l = 46 + 34 * sin(u * PI); gust(g, X + a, Y + h * a, l, 5 + u * 6, i < 2 || i === 3 ? 1 : -1); } windLine(g, 3); });
      baronBody(g, r, t); if (!still) for (let i = 0; i < 3; i++) { const u = wrap(t * 1.5 + i / 3, 1); veil(g, p, () => at(g, X + 14 + u * 150, Y + sin(i * 2.4 + u * 7) * (4 + u * 26), u * 12 + i, () => { oval(g, 0, 0, 5.4, 2.6); paint(g, '#7ed06b', '#28603f', 1.4); })); }
    },
    laugh(g, r, t) { const c = abs(sin(t * 9)); float(r, t, .4); r.lift += c * 3; r.lean = -.1; r.head = -.1 + c * .05; r.sy = 1 - c * .025; r.eye = { kind: 'joy' }; r.brow = -.4; r.mouth = 'laugh'; r.gape = 1.25 + c * .2; r.tacheUp = .05 + c * .1; r.hatY = -c * 4; r.hands = [[-12, -32 - c * 2, .1, 'flat'], [37, -58 - c * 4, -.9, 'open']]; baronBody(g, r, t); for (const s of [-1, 1]) { const u = wrap(t * 1.5 + (s + 1) / 4, 1); veil(g, 1 - span(u, .75, 1), () => drop(g, s * (30 + u * 14), -88 + u * u * 34 - u * 10, 3.6)); } },
    turn(g, r, t, k) { const q = ease(k), m = sin(q * PI); float(r, t, .5); r.turn = lerp(1, -1, q); r.sx = 1 - m * .1; r.lift += m * 4; r.hatX = m * 5; r.hatA = lerp(-.08, .08, q) + m * .12; r.eye.px = lerp(.4, -.9, ease(k * 2)); r.sway += m * 2; const a = q * PI, e = cos(a) * 39, d = sin(a) * 8; r.hands = [[-e, -34 + d, e > 0 ? 2.4 : -.3, 'fist'], [e, -36 - d, e > 0 ? -.3 : 2.4, 'fist']]; baronBody(g, r, t); },
    startled(g, r, t, k, still) { const j = still ? 0 : sin(t * 46) * .9; r.lift = 14; r.x = j; r.sy = 1.07; r.sx = .95; r.eye = { open: 1, px: .2, py: 0, pupil: .32 }; r.brow = -1; r.by = -7; r.mouth = 'open'; r.gape = .95; r.tacheUp = .3 + j * .1; r.hatY = -19 + j; r.hatA = .12; r.hands = [[-44, -68, 4.2, 'open'], [46, -70, -1.1, 'open']]; r.sway = j; baronBody(g, r, t); g.beginPath(); for (const a of [-2.75, -2.45, -.7, -.4]) { const c = cos(a), s = sin(a); g.moveTo(c * 48, -92 + s * 34); g.lineTo(c * 62, -92 + s * 46); } stroke(g, BARON.line, 6); stroke(g, '#ffe14d', 3); },
    ring(g, r, t, k, still) { // BONG. Everything he has goes on swinging
      const d = 1 - span(k, .1, 1) * .8, w = still ? .8 : sin(k * 88), v = still ? -.7 : cos(k * 75); r.x = w * 7 * d; r.lean = v * .09 * d; r.lift = 6; r.sx = 1 + w * .05 * d; r.hx = -w * 4 * d; r.head = -v * .12 * d; r.eye = { kind: k < .5 ? 'squeeze' : 'spiral' }; r.brow = null; r.mouth = 'teeth'; r.tacheUp = .35 * v * d; r.hatY = -4 - abs(v) * 8 * d; r.hatA = w * .2 * d; r.hands = [[-34 + w * 4, -74, 4.4, 'flat'], [34 + w * 4, -74, -1.2, 'flat']]; r.sway = -w * 1.6; baronBody(g, r, t);
      for (let i = 0; i < 3; i++) { const u = wrap(still ? .2 + i * .3 : k * 3 + i / 3, 1), R = 44 + u * 34; veil(g, sin(u * PI) * 1.3, () => { g.beginPath(); for (const s of [0, PI]) { g.moveTo(cos(s - .45) * R, -52 + sin(s - .45) * R * 1.1); g.ellipse(0, -52, R, R * 1.1, 0, s - .45, s + .45); } stroke(g, BARON.goldLine, 6); stroke(g, BARON.gold, 3); }); }
    },
    dizzy(g, r, t) { const b = sin(t * 2), halo = front => orbit(g, 2, r.hat ? -112 : -106, 38, 9, t, 4, front, (x, y, s, i) => i % 2 ? gold(g, x, y, 6.4 * s, t + i) : bell(g, x, y, .95 * s, sin(t * 7 + i) * .4)); r.lift = 1 + b; r.lean = b * .09; r.head = -b * .14; r.sway = b * 1.6; r.curl = t * 1.2; r.eye = { kind: 'spiral' }; r.brow = null; r.mouth = 'wave'; r.tacheCurl = .2; r.tacheUp = -.2; r.hatA = .3; r.hatX = 7; r.hatY = 2; r.hands = [[-36, -20 + b * 2, 1.9, 'flat'], [36, -20 - b * 2, 1.2, 'flat']]; halo(false); baronBody(g, r, t); halo(true); },
    hit(g, r, t, k, still, dir, hits) { // first the hat, then half the moustache, then the coat
      const n = max(1, hits), c = bump(k, -.1, .36, .18), a = ease((k - .4) / .3), d = sin(k * 40) * (1 - k); r.sx = 1 + c * .14; r.sy = 1 - c * .16; r.lean = -c * .22 + d * .03; r.x = -c * 9; r.lift = 4; r.brow = -.9; r.by = -3; r.mouth = k < .42 ? 'open' : 'wave'; r.gape = .85;
      r.eye = k < .36 ? { kind: 'squeeze' } : { open: 1, px: n === 2 ? .3 : 0, py: n === 1 ? -.9 : .8, pupil: .42 }; r.tacheUp = c * .4 + d * .1;
      r.hands = n === 1 ? [[lerp(-44, -17, a), lerp(-50, -104, a), lerp(3.6, 5, a), 'flat'], [lerp(46, 19, a), lerp(-52, -103, a), lerp(-.5, -1.9, a), 'flat']] : n === 2 ? [[lerp(-44, -24, a), lerp(-50, -60, a), lerp(3.6, -.3, a), 'flat'], [46, -50 + d * 4, -.6, 'open']] : [[lerp(-44, -5, a), lerp(-50, -40, a), lerp(3.6, .2, a), 'flat'], [lerp(46, 9, a), lerp(-52, -29, a), lerp(-.5, 2.9, a), 'flat']];
      baronBody(g, r, t); const u = still ? .42 : k, fade = 1 - span(k, .86, 1);
      if (n === 1) veil(g, fade, () => at(g, -6 - u * 78, -96 - sin(min(1, u * 1.1) * PI) * 46 + u * u * 46, -u * 8, () => { g.translate(0, 14); topHat(g); }));
      else if (n === 2) veil(g, fade, () => at(g, -10 - u * 46 + sin(u * 11) * 9, -64 - sin(min(1, u * 1.5) * PI) * 34 + u * u * 62, sin(u * 11) * .8, () => tache(g, 12, 0, -1, 0, 1)));
      else if (u < .96) for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + .3, l = 14 + out(u) * 52, R = (11 + chance(i) * 5) * (1 - ease((u - .25) / .7)); if (R > 1) { const x = cos(q) * l, y = -38 + sin(q) * l * .7 - u * 14; puffs(g, [[x - R * .7, y, R * .7], [x, y - R * .4, R * .85], [x + R * .75, y + R * .05, R * .66]]); paint(g, BARON.coat, BARON.line, 1.8); } }
      if (k < .4) for (let i = 0; i < 5; i++) { const q = -PI * (.12 + i * .19), l = 34 + out(k / .4) * 28; gold(g, cos(q) * l, -84 + sin(q) * l * .8, 6.4 * (1 - k * 1.8), i); }
    },
    happy(g, r, t) { // a small breeze with good manners
      const b = sin(t * 1.6), q = bump(wrap(t, 3.6), .5, 2.5, .45); g.scale(.72, .72); r.hat = r.whole = r.coat = false; r.lift = 4 + b * 2; r.sway = cos(t * 1.6) * .7; r.lean = .08 + q * .16; r.head = .05 + q * .12; r.eye = { kind: 'joy' }; r.brow = -.5; r.by = -1; r.mouth = 'smirk'; r.tacheUp = .1;
      r.hands = [[-2, -40, .2, 'flat'], [lerp(26, 44, q), lerp(-112, -88, q), -1.3, 'fist']]; baronBody(g, r, t); // hat in front of the glove
      at(g, lerp(20, 50, q), lerp(-116, -98, q), lerp(-.1, .7, q), () => topHat(g, 1));
    }
  };
  function baron(g, o) {
    const n = o.pose === 'hit' ? max(1, o.hits) : o.hits;
    BARONS[o.pose](g, baronRest(n), o.t, o.k, o.still, o.dir, n);
  }

  /* =======================================================================
     The Copycat. A crystal that would rather be you.
     ======================================================================= */
  const GEMS = {
    none: { line: '#37205f', top: '#e9dcff', light: '#c9adff', mid: '#a47bf0', face: '#b48cf7', low: '#8a5fdb', dark: '#6b43bd', ear: '#ff9fd0', glow: '#f3e9ff', iris: '#c5f25c' },
    fire: { line: '#74261a', top: '#fff0b8', light: '#ffc566', mid: '#ff9636', face: '#ffa845', low: '#f0702a', dark: '#cf4a22', ear: '#ffe07a', glow: '#fff3cf', iris: '#ffe14d' },
    water: { line: '#1c3a73', top: '#e0fbff', light: '#94dcff', mid: '#4fb2f5', face: '#68c2fb', low: '#3089dd', dark: '#2265b8', ear: '#c9f6ff', glow: '#e6faff', iris: '#7ff0e0' }
  };
  const face2 = (g, col, pts) => { poly(g, pts); g.fillStyle = col; g.fill(); };
  // a loose splinter of crystal
  const shard = (g, x, y, r, a, c, thin = .46) => at(g, x, y, a, () => { poly(g, [[-r, 0], [-r * .1, -r * thin], [r, 0], [-r * .1, r * thin]]); paint(g, c.mid, c.line, 1.5); face2(g, c.top, [[-r, 0], [-r * .1, -r * thin], [r, 0]]); });
  const twinkle = (g, x, y, r, line) => { if (r < .8) return; star(g, x, y, r, 4, .28); paint(g, '#ffffff', line, 1.5); };
  // a limb: one long stone; paw end at l
  const gemArm = (g, x, y, a, l, c, far) => at(g, x, y, a, () => { poly(g, [[-2, -3], [l * .55, -5.2], [l, -2.6], [l + 2, 2], [l * .6, 5], [-2, 3.4]]); paint(g, far ? c.low : c.mid, c.line, 1.8); face2(g, far ? c.mid : c.light, [[-2, -3], [l * .55, -5.2], [l, -2.6], [l * .5, 0]]); });
  const gemFoot = (g, [x, y, a = 0], c, far) => at(g, x, y, a, () => { poly(g, [[-7, 0], [-6, -7], [3, -9], [10, -4], [10.6, 0]]); paint(g, far ? c.low : c.mid, c.line, 1.8); face2(g, far ? c.mid : c.light, [[-6, -7], [3, -9], [10, -4], [0, -4.4]]); });
  const catRest = () => ({
    x: 0, lift: 0, sx: 1, sy: 1, lean: 0, turn: 1, hx: 0, hy: 0, head: 0, ear: 0, glow: 0, body: 0, tail: 0, wag: 0,
    eye: { open: 1, px: .4, py: 0, lid: 0 }, brow: .5, by: 0, mouth: 'cat', gape: 1, arms: [[2.2, 12], [.95, 12]], feet: [[-9, 0], [7, 0]], crest: 0, split: 0
  });
  // the crack list: each one a little further, always from the edge inwards
  const CRACKS = [[[4, -23], [7, -17], [1, -14], [4, -9]], [[-27, 4], [-19, 2], [-17, 8], [-10, 9]], [[-9, -21], [-6, -14], [-11, -10], [-7, -4]], [[22, 13], [15, 9], [17, 4], [11, 3]], [[-16, 17], [-11, 12], [-15, 8]], [[-22, -13], [-17, -9], [-20, -4]]];
  function gemEar(g, side, r, c) { // sharp, two faces and a soft inside
    const a = side * (r.ear + .04); at(g, side * 17 - r.turn * 1.5, -14, a, () => { const k = side; poly(g, [[-k * 10, 2], [k * 5, -21], [k * 11, 4]]); paint(g, c.mid, c.line); face2(g, c.light, [[-k * 10, 2], [k * 5, -21], [k * 1, 2]]); face2(g, c.ear, [[-k * 4, 1], [k * 4, -13], [k * 7, 3]]); });
  }
  function gemHead(g, r, t, c, kind, hits) {
    const f = r.turn, q = f * 4, O = [[-20, -17], [0, -21], [20, -17], [29, -3], [25, 12], [11, 20], [-11, 20], [-25, 12], [-29, -3]], I = [[-14 + q, -11], [14 + q, -11], [21 + q, 2], [14 + q, 14], [-14 + q, 14], [-21 + q, 2]];
    gemEar(g, -1, r, c); gemEar(g, 1, r, c);
    if (kind === 'fire') at(g, 0, -19, r.crest * .12, () => { const w = sin(t * 9) * 2; for (const [x, h, a, col] of [[-9, 15, -.42, c.low], [9, 15, .42, c.low], [0, 24, 0, c.mid]]) at(g, x, 1, a + r.crest * .1, () => { poly(g, [[-7, 2], [-5, -h * .5], [w * .4, -h], [5.4, -h * .45], [7, 2]]); paint(g, col, c.line, 1.8); face2(g, c.top, [[-3.4, 1], [w * .2, -h * .62], [3.2, 1]]); }); });
    if (kind === 'water') at(g, -1, -19, r.crest * .12, () => { poly(g, [[-9, 2], [-8, -9], [0, -19], [11, -18], [15, -10], [10, -5], [5, -8], [8, -11], [6, -13], [2, -9], [3, -3], [9, 2]]); paint(g, c.mid, c.line, 1.8); face2(g, c.top, [[-6, 0], [-6, -8], [0, -16], [8, -15.6], [1, -11], [-2, -4]]); });
    poly(g, O); paint(g, c.mid, c.line);
    face2(g, c.light, [O[0], O[1], I[1], I[0]]); face2(g, c.top, [O[0], O[1], I[0]]); face2(g, c.light, [O[1], O[2], I[1]]); face2(g, c.light, [O[8], O[0], I[0], I[5]]);
    face2(g, c.mid, [O[2], O[3], I[2], I[1]]); face2(g, c.low, [O[3], O[4], I[3], I[2]]); face2(g, c.low, [O[7], O[6], I[4]]); face2(g, c.dark, [O[6], O[5], I[3], I[4]]); face2(g, c.dark, [O[5], O[4], I[3]]);
    poly(g, I); g.fillStyle = c.face; g.fill(); face2(g, c.light, [I[0], [2 + q, -11], [-21 + q, 2]]);
    g.beginPath(); for (let i = 0; i < 6; i++) { const a = I[i], b = I[(i + 1) % 6]; g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.globalAlpha *= .55; stroke(g, c.glow, 1.1); g.globalAlpha /= .55;
    // how often it was beaten: one more crack each time
    for (let i = 0; i < min(hits, CRACKS.length); i++) { const p = CRACKS[i], [u, v] = p[0]; g.beginPath(); for (const [x, y] of p) g.lineTo(u + (x - u) * 1.15, v + (y - v) * 1.15); stroke(g, c.line, 4.6); stroke(g, '#fffdf4', 1.9); }
    if (r.split) { const s = r.split; poly(g, [[-9 - s, -19.5], [-4 - s, -13.5], [-11 - s, -11], [-5 - s * .5, -4], [-7, 3], [1, -4], [-1 + s, -8.5], [6 + s, -12], [1 + s, -15], [5 + s, -20.5]]); paint(g, '#fff3b0', c.line, 1.9); g.beginPath(); g.moveTo(-3, -19); g.lineTo(0, -14); g.lineTo(-5, -11); g.lineTo(-3, -6); stroke(g, '#ffc94a', 2); }
    const E = r.eyes || 1; for (const e of [-1, 1]) { const ex = f * 6 + e * 11; eye(g, ex, -.5, (e * f < 0 ? 8.4 : 7.8) * E, 9.4 * E, { line: c.line, skin: c.low, side: e, w: 2, t, pupil: .62, iris: c.iris, ...r.eye }); }
    if (r.brow !== null) for (const e of [-1, 1]) { const b = (e * f > 0 ? r.brow : r.brow * .2) * 3, ex = f * 6 + e * 11; g.beginPath(); g.moveTo(ex - 6, -13.4 - r.by - b * (e > 0 ? .2 : .8)); g.lineTo(ex + 6, -13.4 - r.by - b * (e > 0 ? 1 : .2)); stroke(g, c.line, 2.8); }
    for (const e of [-1, 1]) dot(g, f * 6 + e * 19, 9, 4.2, 2.9, 0, 'rgba(255,112,142,.55)');
    const X = f * 8, Y = 10.5; poly(g, [[X - 3, Y - 2.4], [X + 3, Y - 2.4], [X, Y + 1.4]]); paint(g, '#ff8db4', c.line, 1.3);
    const fang = (x, y, s = 1) => { poly(g, [[x - 2 * s, y], [x + 2 * s, y], [x + .2, y + 4.4 * s]]); paint(g, '#ffffff', c.line, 1.1); };
    if (r.mouth === 'grin') { const w = 15 * r.gape; g.beginPath(); g.moveTo(X - w, Y + .4); g.quadraticCurveTo(X, Y + 5, X + w, Y - 1); g.quadraticCurveTo(X + w * .7, Y + 10, X, Y + 10.4); g.quadraticCurveTo(X - w * .7, Y + 10, X - w, Y + .4); g.closePath(); paint(g, '#ffffff', c.line, 1.8); g.beginPath(); for (let i = -3; i <= 3; i++) { g.moveTo(X + i * w * .24, Y + 2.8 - abs(i) * .5); g.lineTo(X + i * w * .22, Y + 9.6 - abs(i) * .9); } stroke(g, c.line, 1.1); }
    else if (r.mouth === 'open') { const w = 7 * r.gape, h = 9 * r.gape; g.beginPath(); g.moveTo(X - w, Y + 2); g.quadraticCurveTo(X, Y + 4, X + w, Y + 2); g.quadraticCurveTo(X + w * .7, Y + 2 + h, X, Y + 2 + h); g.quadraticCurveTo(X - w * .7, Y + 2 + h, X - w, Y + 2); g.closePath(); paint(g, '#6d1f4a', c.line, 1.8); dot(g, X, Y + h * .84, w * .5, h * .18, 0, '#ff8d92'); fang(X + w * .55, Y + 2.8, .8); fang(X - w * .55, Y + 2.8, .8); }
    else if (r.mouth === 'o') { oval(g, X, Y + 6, 3.2 * r.gape, 3.8 * r.gape); paint(g, '#6d1f4a', c.line, 1.6); }
    else if (r.mouth === 'pout') { g.beginPath(); g.moveTo(X - 6, Y + 7); g.quadraticCurveTo(X, Y + 2, X + 6, Y + 7); stroke(g, c.line, 2.1); }
    else if (r.mouth === 'wave') { g.beginPath(); g.moveTo(X - 7, Y + 6); g.lineTo(X - 3, Y + 3.4); g.lineTo(X + 1, Y + 6.4); g.lineTo(X + 5, Y + 3.4); g.lineTo(X + 8, Y + 6); stroke(g, c.line, 2.1); }
    else { fang(X + 4.6, Y + 4.6, .95); g.beginPath(); g.moveTo(X - 9, Y + 2); g.quadraticCurveTo(X - 5, Y + 7.4, X, Y + 2.6); g.quadraticCurveTo(X + 5, Y + 7.4, X + 9.6, Y + 1); stroke(g, c.line, 2.1); }
    g.beginPath(); g.moveTo(-22, -10); g.lineTo(-17, -14); g.moveTo(-24, -5); g.lineTo(-23.4, -7); stroke(g, '#ffffff', 2.4);
  }
  function gemTail(g, r, c, x = -9, y = -9) { // shards on a string
    const P = [[x, y]]; let a = 2.85 + r.tail * .5; for (let i = 0; i < 4; i++) { const l = [11, 10, 9, 10][i], [X, Y] = P[i]; P.push([X + cos(a) * l, Y + sin(a) * l]); a += .5 + r.wag * .22 * (i + 1) * .6; }
    for (let i = 0; i < 4; i++) { const [X, Y] = P[i], [U, V] = P[i + 1], l = Math.hypot(U - X, V - Y); at(g, X, Y, Math.atan2(V - Y, U - X), () => { const w = [4, 4.6, 5.4, 6][i], e = i === 3 ? l + 5 : l; poly(g, [[-1, 0], [l * .45, -w], [e, 0], [l * .45, w]]); paint(g, i === 3 ? c.light : c.mid, c.line, 1.7); face2(g, i === 3 ? c.top : c.light, [[-1, 0], [l * .45, -w], [e, 0]]); }); }
  }
  function gemBody(g, r, t, c, kind, hits) {
    g.translate(r.x, -r.lift); if (r.lean) g.rotate(r.lean); g.scale(r.sx, r.sy);
    gemTail(g, r, c); gemFoot(g, r.feet[1], c, true); gemArm(g, 9, -17, r.arms[1][0], r.arms[1][1], c, true);
    poly(g, [[-11, -21], [11, -21], [14, -11], [8, -4], [-8, -4], [-14, -11]]); paint(g, c.mid, c.line); face2(g, c.light, [[-11, -21], [3, -21], [0, -11], [-14, -11]]); face2(g, c.low, [[14, -11], [8, -4], [-8, -4], [0, -11]]); face2(g, c.dark, [[-14, -11], [-8, -4], [0, -11]]);
    gemFoot(g, r.feet[0], c);
    if (!r.armTop) gemArm(g, -9, -16, r.arms[0][0], r.arms[0][1], c);
    at(g, r.hx, -38 + r.hy, r.head, () => gemHead(g, r, t, c, kind, hits));
    if (r.armTop) gemArm(g, r.armTop > 1 ? 9 : -10, -16, r.arms[0][0], r.arms[0][1], c);
  }
  const CATS = {
    idle(g, r, t, k, still, c, kind, hits) { const b = sin(t * 2.6); r.hy = b * .9; r.sy = 1 + b * .01; r.wag = sin(t * 2) * .9; r.head = sin(t * 1.3) * .05; r.eye.open = blink(t, 3.1); r.eye.px = .2 + sin(t * 1.1) * .7; r.ear = bump(wrap(t, 2.7), 1.6, 1.9, .08) * .2; gemBody(g, r, t, c, kind, hits); twinkle(g, 24, -66, 5.5 * max(0, sin(t * 3)), c.line); },
    watch(g, r, t, k, still, c, kind, hits) { // a big eye behind a magnifying glass
      const b = sin(t * 1.9); r.lean = .05 + b * .05; r.head = .12 + b * .09; r.hx = 3; r.wag = sin(t * 5) * .6; r.ear = -.14; r.eye = { open: .62, px: .75, py: b * .3, lid: .25 }; r.brow = 1.4; r.mouth = 'o'; r.gape = .75; r.arms = [[1.5, 11], [-.15, 21]]; const A = r.arms[1]; r.arms[1] = [1, 8]; gemBody(g, r, t, c, kind, hits); r.arms[1] = A;
      gemArm(g, 10, -16, -.34, 16, c, true); at(g, 21, -42 + b * 1.5, .1, () => { g.beginPath(); g.moveTo(4, 12); g.lineTo(7, 24); stroke(g, '#3c2a22', 7.4); stroke(g, '#c98343', 3.6); oval(g, 0, 0, 14.5); paint(g, '#e9fbff', '#3c2a22', 2); g.save(); oval(g, 0, 0, 14.5); g.clip(); const px = 3 + b * 3; dot(g, px, 0, 9.6, 10.6, 0, c.iris); dot(g, px, 0, 6, 8.6, 0, '#1f2c3d'); dot(g, px + 2.6, -4, 2.9, 2.9, 0, '#ffffff'); dot(g, px - 3, 4, 1.3, 1.3, 0, '#ffffff'); g.beginPath(); g.moveTo(-15, -7); g.lineTo(15, -10); g.lineTo(15, -16); g.lineTo(-15, -16); g.closePath(); g.fillStyle = c.low; g.fill(); g.beginPath(); g.moveTo(-15, -7); g.lineTo(15, -10); stroke(g, c.line, 2); g.restore(); oval(g, 0, 0, 14.5); stroke(g, '#ffcf4a', 3); g.beginPath(); g.arc(0, 0, 11, 3.4, 4.3); stroke(g, '#ffffff', 2); });
    },
    copy(g, r, t, k, still, c, kind, hits, was) { // folds up into a plain bright gem and comes out as somebody else
      const C = GEMS[was] || GEMS.none, a = ease(k / .38), b = over((k - .48) / .4), mid = bump(k, .22, .74, .14), gem = k < .56 ? ease((k - .2) / .2) * (1 + .12 * ease((k - .46) / .1)) : 0;
      for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + k * 2.4, R = lerp(62, 24, ease(k / .5)) + ease((k - .55) / .4) * 42, s = 7.5 * bump(k, .02, .98, .2); if (s > 1) shard(g, cos(q) * R, -34 + sin(q) * R * .8, s, q, k < .5 ? C : c); }
      if (k < .5) { r.sx = 1 - a * .55; r.sy = 1 + a * .06 - ease((k - .25) / .2) * .3; r.eye = { kind: 'shut' }; r.brow = null; r.mouth = 'o'; r.gape = .8; r.arms = [[lerp(2.2, .6, a), 10], [lerp(.95, 2.5, a), 10]]; r.ear = -a * .3; r.lift = a * 6; g.save(); gemBody(g, r, t, C, was, hits); g.restore(); }
      else { r.sx = lerp(.45, 1, b); r.sy = lerp(.8, 1, b); r.lift = (1 - ease((k - .8) / .2)) * 6; r.eye = k > .84 ? { kind: 'open', open: 1, px: .5 } : { kind: 'joy' }; r.mouth = 'open'; r.gape = 1; r.arms = [[lerp(2.2, 3.9, bump(k, .5, 1.1, .15)), 13], [lerp(.95, -.8, bump(k, .5, 1.1, .15)), 13]]; g.save(); gemBody(g, r, t, c, kind, hits); g.restore(); }
      if (gem > .02) { const q = gem, w = 25 * q, h = 33 * q; poly(g, [[0, -38 - h], [w, -38 - h * .4], [w, -38 + h * .4], [0, -38 + h], [-w, -38 + h * .4], [-w, -38 - h * .4]]); paint(g, c.glow, c.line); face2(g, '#ffffff', [[0, -38 - h], [0, -38], [-w, -38 + h * .4], [-w, -38 - h * .4]]); face2(g, c.light, [[w, -38 + h * .4], [0, -38 + h], [0, -38]]); face2(g, c.top, [[-w, -38 + h * .4], [0, -38 + h], [0, -38]]); }
      if (k >= .56 && k < .72) { const u = (k - .56) / .16; veil(g, 1 - u * .8, () => { star(g, 0, -38, 40 + u * 34, 12, .8 - u * .1, k * 3); g.lineWidth = 11 * (1 - u) + 2; g.strokeStyle = '#ffffff'; g.stroke(); }); }
      if (mid > .1) for (const [x, y, s] of [[-30, -70, 8], [32, -58, 7], [26, -14, 6]]) twinkle(g, x, y, s * mid, c.line);
    },
    run(g, r, t, k, still, c, kind, hits) { const w = t * 21, s = sin(w), up = abs(cos(w)), step = q => [cos(q) * 14, -max(0, -sin(q)) * 9, max(0, -sin(q)) * .8 * (cos(q) > 0 ? -1 : 1)]; r.lift = up * 4; r.lean = .16; r.feet = [step(w), step(w + PI)]; r.arms = [[1.9 + s * 1.1, 12], [1.2 - s * 1.1, 12]]; r.ear = .28 + up * .08; r.tail = .55; r.wag = s * .5 - .4; r.head = -.05 + s * .03; r.crest = -2.4; r.eye = { open: .86, px: .9, py: 0, lid: .2 }; r.brow = 1; r.mouth = 'open'; r.gape = .9 + up * .1; gemBody(g, r, t, c, kind, hits); },
    jump(g, r, t, k, still, c, kind, hits) { r.sy = 1.1; r.sx = .94; r.lean = .1; r.feet = [[-10, 2, .35], [8, -5, -.3]]; r.arms = [[3.9, 13], [-.95 + sin(t * 9) * .08, 15]]; r.ear = .2; r.tail = -.6; r.wag = -.5; r.crest = -1.5; r.eye = { open: 1, px: .5, py: -.7 }; r.brow = .8; r.by = 1.5; r.mouth = 'open'; r.gape = 1; gemBody(g, r, t, c, kind, hits); },
    fall(g, r, t, k, still, c, kind, hits) { const q = sin(t * 20); r.sy = 1.04; r.feet = [[-11, -4 + q, .5], [9, -2 - q, .2]]; r.arms = [[3.7 + q * .3, 14], [-.55 - q * .3, 14]]; r.ear = -.22; r.tail = 1.1; r.wag = 1.3 + q * .3; r.crest = 1.5; r.eye = { open: 1, px: .2, py: .8, pupil: .5 }; r.brow = -.6; r.by = 2.5; r.mouth = 'o'; r.gape = 1.15; gemBody(g, r, t, c, kind, hits); },
    land(g, r, t, k, still, c, kind, hits) { const a = bump(k, -.1, .5, .2), b = bump(k, .4, .95, .22); r.sy = 1 - a * .26 + b * .07; r.sx = 1 + a * .2 - b * .05; r.hy = a * 3; r.feet = [[-13 - a * 3, 0], [10 + a * 3, 0]]; r.arms = [[lerp(2.2, 2.9, a), 13], [lerp(.95, .2, a), 13]]; r.ear = a * .32; r.wag = a - b; r.eye = a > .5 ? { kind: 'squeeze' } : { open: 1, px: .4 }; r.mouth = a > .5 ? 'wave' : 'cat'; for (const s of [-1, 1]) if (k > .02 && k < .96) { dust(g, s * (28 + k * 20), 0, 9, k, c.glow, c.line); shard(g, s * (24 + k * 26), -3 - sin(k * PI) * 15, 4.4 * (1 - k), k * 6 * s, c); } gemBody(g, r, t, c, kind, hits); },
    grin(g, r, t, k, still, c, kind, hits) { const b = sin(t * 7); r.hy = abs(b) * -1.5; r.head = .08 + sin(t * 1.6) * .04; r.eye = { open: .6, px: .8, py: .2, lid: .3 }; r.brow = 1.5; r.mouth = 'grin'; r.gape = 1 + b * .03; r.wag = sin(t * 3.4) * 1.1; r.ear = -.05; r.armTop = 1; r.arms = [[.35 + b * .07, 12], [2.5 - b * .07, 9]]; gemBody(g, r, t, c, kind, hits); twinkle(g, 20, -25, 7 * max(0, sin(t * 2.3 + .6)), c.line); },
    warn(g, r, t, k, still, c, kind, hits) { // spikes of light all round: nothing else in the game has this outline
      const q = ease(k), p = still ? .7 : .5 + .5 * sin(t * (16 + 14 * q)), R = 34 + q * 24, n = 10; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -PI + i * PI / n + (still ? 0 : sin(t * 3) * .05), l = i % 2 ? R * .72 : R * (i % 4 ? .98 : 1.16) + p * 5 * q; g.lineTo(cos(a) * l, -32 + sin(a) * l * (sin(a) > 0 ? .6 : 1)); } g.closePath(); veil(g, .25 + q * .75, () => { paint(g, c.glow, c.line, 2.2); oval(g, 0, -33, R * .62, R * .56); g.fillStyle = p > .5 ? '#ffffff' : c.top; g.fill(); });
      r.sy = 1 - q * .14; r.sx = 1 + q * .07; r.x = still ? 0 : sin(t * 50) * q * 1.3; r.ear = .36 * q; r.head = -.04; r.eye = { open: lerp(1, .66, q), px: .8, py: .1, lid: .34 * q }; r.brow = null; r.mouth = 'grin'; r.gape = .8; r.arms = [[lerp(2.2, 3.1, q), 13], [lerp(.95, .05, q), 13]]; r.feet = [[-12, 0], [10, 0]]; r.tail = 1; r.wag = .8 + p * .4; gemBody(g, r, t, c, kind, hits);
    },
    trapped(g, r, t, k, still, c, kind, hits) { // a cage of light closes around it
      const q = ease(k), R = lerp(72, 43, over(k * 1.1)), b = still ? 0 : sin(t * 12) * q, H = a => [cos(a) * R, -36 + sin(a) * R]; r.sx = 1 - q * .06; r.sy = 1 - q * .05; r.lift = q * 3; r.x = b * .8; r.ear = .42 * q; r.eye = k < .5 ? { open: 1, px: .1, py: -.3, pupil: .42 } : { open: .7, px: .7, py: .3, lid: .42 }; r.brow = k < .5 ? -.8 : null; r.by = 2; r.mouth = k < .5 ? 'o' : 'pout'; r.armTop = 1; r.arms = [[lerp(3.6, 3.5, q), 15], [lerp(-.5, -.45, q), 15 + b]]; r.tail = .9; r.wag = 1.2;
      const hex = () => { g.beginPath(); for (let i = 0; i < 6; i++) { const [x, y] = H(i * PI / 3); g.lineTo(x, y); } g.closePath(); };
      hex(); g.fillStyle = 'rgba(255,226,130,.42)'; g.fill(); g.save(); gemBody(g, r, t, c, kind, hits); g.restore();
      poly(g, [[-R * .34, -36 - R * .8], [-R * .1, -36 - R * .8], [-R * .62, -36 + R * .1], [-R * .74, -36 - R * .1]]); g.fillStyle = 'rgba(255,255,255,.3)'; g.fill(); hex(); stroke(g, '#7a4a14', 7.4); stroke(g, '#ffe98a', 3.6); g.beginPath(); for (const i of [.5, 1.5]) for (const s of [-1, 1]) { const a = s * i * PI / 3 - PI / 2 * 0, [x, y] = H(a); g.moveTo(x * .97, -36 + (y + 36) * .97); g.lineTo(x * .8, -36 + (y + 36) * .8); } stroke(g, '#ffffff', 2);
      for (let i = 0; i < 6; i++) { const [x, y] = H(i * PI / 3), z = 4.6 + (still ? 0 : sin(t * 6 + i) * .8); poly(g, [[x - z, y], [x, y - z], [x + z, y], [x, y + z]]); paint(g, '#fffbe0', '#7a4a14', 1.6); }
    },
    cracked(g, r, t, k, still, c, kind, hits) { // plop: sits down, sees stars, a real split in the forehead
      const b = sin(t * 2.2); r.feet = [[-15, 0, -.35], [14, 0, -.35]]; r.sy = .95; r.hy = 3 + b * .6; r.head = b * .09; r.ear = .4; r.split = 1.6 + b * .5; r.eye = { kind: 'spiral' }; r.brow = null; r.mouth = 'wave'; r.arms = [[2.1, 12], [1.05, 12]]; r.tail = -.5; r.wag = -1; const halo = z => orbit(g, 0, -70, 31, 7, t, 4, z, (x, y, s, i) => i % 2 ? gold(g, x, y, 5.6 * s, t + i) : shard(g, x, y, 6 * s, t * 2 + i, c, .6)); halo(false); g.save(); gemBody(g, r, t, c, kind, hits); g.restore(); halo(true);
      for (const [x, s, a] of [[-33, 5.4, .3], [33, 6, -.4], [41, 4, .8]]) shard(g, x, -2.4, s, a, c, .6);
    },
    hit(g, r, t, k, still, c, kind, hits) { const a = bump(k, -.1, .34, .16), d = sin(k * 44) * (1 - k); r.sy = 1 - a * .16; r.sx = 1 + a * .12; r.lean = -a * .24 + d * .05; r.x = -a * 7; r.ear = .45 * (1 - ease((k - .6) / .3)); r.eye = k < .5 ? { kind: 'squeeze' } : { open: 1, px: .1, py: -.7, pupil: .44 }; r.brow = k < .5 ? null : -.7; r.by = 2; r.mouth = k < .5 ? 'open' : 'wave'; r.arms = [[3.5, 14], [-.3, 14]]; r.feet = [[-10, 0], [9 + a * 4, -a * 5, -a * .5]]; r.wag = 1.2; r.split = 1.6 * bump(k, 0, .7, .2); r.eyes = k < .5 ? 1.2 : 1; g.save(); gemBody(g, r, t, c, kind, k < .36 ? hits - 1 : hits); g.restore(); // the new crack stays
      const u = still ? .4 : k; if (u < .97) for (let i = 0; i < 9; i++) { const q = -PI * (.02 + i * .12), v = 34 + chance(i) * 26, x = cos(q) * (30 + v * 1.15 * out(u)), y = -40 + sin(q) * (28 + v * out(u)) + u * u * 54; shard(g, x, y, (6.5 + chance(i + 4) * 4) * (1 - ease((u - .55) / .42)), q + u * 7 * (i % 2 ? 1 : -1), c); }
      if (k < .4) { star(g, 20, -50, 15 * (1 - k * 2), 8, .5, k); paint(g, '#fff6c2', c.line, 1.8); }
    },
    happy(g, r, t, k, still, c, kind) { // what was inside all along
      const b = sin(t * 2.4), w = sin(t * 4); g.scale(.74, .74); r.wag = w * .5; r.tail = .9; gemTail(g, r, c, -21, -17); for (const [x, far] of [[-12, 1], [17, 1], [-19, 0], [10, 0]]) gemFoot(g, [x, 0], c, far);
      poly(g, [[-22, -24], [-8, -30], [16, -28], [22, -16], [16, -6], [-18, -6], [-26, -14]]); paint(g, c.mid, c.line); face2(g, c.light, [[-22, -24], [-8, -30], [16, -28], [4, -18], [-14, -17]]); face2(g, c.low, [[-26, -14], [-18, -6], [16, -6], [4, -18], [-14, -17]]); face2(g, c.dark, [[-18, -6], [16, -6], [-2, -11]]);
      r.eye = { kind: wrap(t, 4) < 2.6 ? 'open' : 'joy', open: blink(t, 2.3), px: .3, py: -.2, pupil: .76 }; r.brow = null; r.eyes = 1.06; r.ear = bump(wrap(t, 2), 1.2, 1.5, .08) * .2; r.head = .05 + b * .07; at(g, 12, -43 + b * .8, r.head, () => gemHead(g, r, t, c, kind, 0)); bell(g, 15, -13 + b * .6, 1, w * .2);
      for (let i = 0; i < 2; i++) { const u = still ? .35 + i * .3 : wrap(t * .5 + i / 2, 1); veil(g, bump(u, 0, 1, .2), () => { heart(g, 44 + sin(u * 6 + i) * 4 + i * 8, -58 - u * 30, 6 + u * 2); paint(g, '#ff8fb4', c.line, 1.5); }); }
    }
  };
  function copycat(g, o) {
    const kind = GEMS[o.as] && o.as !== 'none' ? o.as : null;
    CATS[o.pose](g, catRest(), o.t, o.k, o.still, GEMS[kind || 'none'], kind, o.pose === 'hit' ? max(1, o.hits) : o.hits, o.was === 'fire' || o.was === 'water' ? o.was : null);
  }

  /* =======================================================================
     The mother dragon. As big as a hill, and as soft as one.
     Same horns, ear fin, scales and smile as the sleeper in the scenery.
     ======================================================================= */
  const MUM = { body: '#f6c08c', top: '#ffdc9f', belly: '#fff1cf', shade: '#e49a78', line: '#7f3b4f', soft: '#b9696c', horn: '#fff3dd', hornTip: '#f6c987', hornLine: '#d79a68', fin: '#f99c9f', finLight: '#ffbcb6', finLine: '#c85f6c', blush: 'rgba(242,119,138,.55)', iris: '#f0a92e', rose: '#ff7f93', roseLight: '#ffb3b8', roseDark: '#d95672', dull: '#cf98a3', dullLight: '#e2b9bd', dullDark: '#b47c8b', glow: '#fff0b0' };
  const arcs = (g, list, r, a = .5, b = 2.64) => { g.beginPath(); for (const [x, y] of list) { g.moveTo(x + cos(a) * r, y + sin(a) * r); g.arc(x, y, r, a, b); } };
  function mumHorn(g, c = MUM, L = 1) { // from the brow backwards, tip at -104,-66
    g.beginPath(); g.moveTo(18, 2); g.bezierCurveTo(6, -36, -40, -66, -104, -66); g.bezierCurveTo(-74, -50, -46, -22, -28, 10); g.bezierCurveTo(-18, 22, 14, 16, 18, 2); g.closePath(); paint(g, c.horn, c.line, 2.8 * L);
    g.beginPath(); g.moveTo(-60, -60.5); g.quadraticCurveTo(-80, -66, -104, -66); g.quadraticCurveTo(-86, -56, -70, -43); g.closePath(); g.fillStyle = c.hornTip; g.fill();
    g.beginPath(); for (const [x, y, u, v] of [[-22, 10, 6, -14], [-35, -6, -8, -30], [-50, -24, -27, -44], [-67, -39, -49, -54]]) { g.moveTo(x, y); g.quadraticCurveTo(x + 2, v + 8, u, v); } stroke(g, c.hornLine, 3);
  }
  function mumFin(g, a, L = 1) { // the three-pointed ear, 0,0 where it grows
    const c = MUM; g.save(); g.rotate(a); g.beginPath(); g.moveTo(12, -20); g.quadraticCurveTo(-24, -46, -70, -42); g.quadraticCurveTo(-56, -30, -54, -18); g.quadraticCurveTo(-72, -12, -88, 2); g.quadraticCurveTo(-66, 4, -56, 14); g.quadraticCurveTo(-64, 24, -66, 38); g.quadraticCurveTo(-22, 36, 12, 14); g.closePath(); paint(g, c.fin, c.line, 2.8 * L);
    g.beginPath(); g.moveTo(4, -12); g.quadraticCurveTo(-28, -30, -54, -34); g.moveTo(2, -4); g.quadraticCurveTo(-36, -8, -72, 1); g.moveTo(4, 6); g.quadraticCurveTo(-26, 18, -54, 30); stroke(g, c.finLine, 3); g.restore();
  }
  const mumRest = () => ({ dx: 0, dy: 0, tilt: 0, breath: 0, open: [0, 0], joy: 0, px: .35, py: .1, smile: .5, w: 1, brow: 0, fin: 0, nose: 0, blush: 1 });
  function mumEye(g, x, y, s, open, joy, r, side, t) {
    at(g, x, y, 0, () => { const o = { line: MUM.line, skin: '#efb083', side, w: 1.9, pupil: .62, iris: MUM.iris, px: r.px, py: r.py, t };
      if (joy) eye(g, 0, 0, 8.6, 7.4, { ...o, kind: 'joy' }); else if (open < .1) eye(g, 0, 2, 8.6, 7, { ...o, kind: 'shut' }); else { const h = lerp(.34, 1, span(open, .05, .6)); eye(g, 0, 2.5 * (1 - h), 7.8, 9.2 * h, { ...o, open: open > .96 ? 1 : lerp(.74, 1, span(open, .2, .96)), lid: 0 }); }
      // lashes on the outer corner
      g.beginPath(); const e = side; if (joy) { g.moveTo(e * 8, 2); g.lineTo(e * 11.6, 1); g.moveTo(e * 6.6, -1.6); g.lineTo(e * 10, -4.4); } else if (open < .1) { for (const [a, b, c, d] of [[-7, 3.6, -9.6, 7], [-2.4, 5, -3.2, 9], [2.6, 5, 3.6, 9], [7, 3.4, 10, 6.4]]) { g.moveTo(a, b); g.lineTo(c, d); } } else { const v = 3.4 * (1 - span(open, .05, .6)); g.moveTo(e * 7.4, -4.4 + v); g.lineTo(e * 11, -7.4 + v); g.moveTo(e * 8.6, -.6 + v); g.lineTo(e * 12.4, -1.8 + v); } stroke(g, MUM.line, 1.7);
    }, s);
  }
  function mumHead(g, r, t) {
    const c = MUM, L = r.w; g.save(); g.translate(r.dx, r.dy); g.translate(-60, -20); g.rotate(r.tilt); g.translate(60, 20); const b = r.breath; if (b) g.scale(1 + b * .006, 1 + b * .016);
    at(g, 34, -134, .2, () => mumHorn(g, { ...c, horn: '#f3d7b8', hornTip: '#e2ad74' }, L), .7); // far horn
    at(g, -92, -66, 0, () => mumFin(g, r.fin, L));
    // a round skull, a big bump for the far eye, a soft nose
    blob(g, [[-108, -36], [-112, -84], [-84, -126], [-34, -147], [14, -143], [44, -145], [74, -134], [90, -104], [108, -84], [134, -80], [151, -62], [150, -36], [130, -14], [84, -2], [24, 0], [-40, 0], [-88, -8]]); paint(g, c.body, c.line, 3 * L); g.save(); g.clip();
    blob(g, [[150, -36], [104, -33], [60, -29], [20, -32], [-22, -22], [-60, 6], [40, 20], [150, 10]]); g.fillStyle = c.belly; g.fill();
    blob(g, [[-104, -96], [-70, -130], [-20, -152], [46, -150], [84, -126], [34, -136], [-24, -130]]); g.fillStyle = c.top; g.fill();
    blob(g, [[104, -84], [134, -82], [148, -64], [130, -70], [112, -74]]); g.fill();
    arcs(g, [[-72, -96], [-54, -102], [-62, -88], [-88, -50], [-70, -44], [-79, -36], [-61, -30]], 8); stroke(g, c.shade, 3); g.restore();
    at(g, -48, -132, 0, () => mumHorn(g, c, L), .94); // near horn
    // smile with a corner that always curls up a little
    const S = r.smile; g.beginPath(); g.moveTo(138, -36); g.bezierCurveTo(118, -20, 84, -14, 56, -18 - 2 * S); g.quadraticCurveTo(36, -21 - 4 * S, 27, -30 - 12 * S); stroke(g, c.line, 4.6 * L);
    g.beginPath(); g.moveTo(20, -27 - 12 * S); g.quadraticCurveTo(27, -35 - 12 * S, 36, -33 - 11 * S); stroke(g, c.line, 3.8 * L);
    for (const [x, y] of [[126, -62], [142, -58]]) dot(g, x, y, 4.6 + r.nose, 3.4 + r.nose * .6, -.5, c.line);
    dot(g, -10, -46, 19, 11.5, -.1, c.blush); dot(g, 92, -56, 11, 7, .1, c.blush);
    mumEye(g, 64, -98, 2.3, r.open[1], r.joy, r, 1, t); mumEye(g, 12, -90, 2.8, r.open[0], r.joy, r, -1, t);
    const B = r.brow; g.beginPath(); g.moveTo(-12, -117 - B * 4); g.quadraticCurveTo(8, -127 - B * 6, 29, -119 - B * 3); g.moveTo(51, -124 - B * 3); g.quadraticCurveTo(66, -130 - B * 5, 79, -119 - B * 4); stroke(g, c.soft, 4.6 * L);
    g.restore();
  }
  const snooze = (g, t, still, a, dir) => veil(g, a, () => { for (let i = 0; i < 3; i++) { const u = still ? .22 + i * .3 : wrap(t * .2 + i / 3, 1), s = sin(u * PI) * (5 + u * 7); if (s > 1.5) at(g, 128 + u * 30 + sin(u * 6) * 6, -84 - u * 78, 0, () => zed(g, 0, 0, s / 1.7, MUM.line, dir), 1.7); } });
  const MUMS = {
    sleep(g, r, t, k, still, dir) { // k: from deep sleep to nearly awake
      const b = sin(t * lerp(1.15, 1.7, k)), q = ease(k); r.breath = b * 1.3; r.dy = -q * 9 - max(0, b) * 1.5; r.tilt = -q * .045; r.nose = max(0, b) * 1.3; r.smile = .4 + q * .35; r.brow = q * .8; r.fin = b * .04 + q * .16; const l = span(k, .3, 1) * .62, f = still ? 1 : blink(t, 2.6); r.open = [l * f, span(k, .48, 1) * .62 * f]; r.px = .2; r.py = .35;
      mumHead(g, r, t); snooze(g, t, still, 1 - span(k, .25, .6), dir);
      const u = still ? .4 : wrap(t * 1.15 / TAU + .5, 1); veil(g, (1 - q) * sin(u * PI), () => { dust(g, 172 + u * 26, -38 - u * 6, 13, u * .7, '#fffaf0', MUM.soft); });
    },
    stir(g, r, t, k, still, dir) { // something tickles
      const w = wrap(t, 3.2), n = still ? 1 : bump(w, .2, 1.5, .25), j = still ? 0 : sin(t * 24) * n; r.breath = sin(t * 1.5) * .8; r.tilt = -.03 * n + sin(t * 1.1) * .012; r.dy = -4 * n; r.nose = n * 2 + j * .6; r.dx = j * .8; r.fin = .1 + n * .2 * (still ? 1 : sin(t * 17)); r.smile = .25 + n * .3; r.brow = -.5 * n; r.open = [still ? .24 : .26 * bump(w, 1.5, 2.9, .4), 0]; mumHead(g, r, t);
      g.beginPath(); for (const [a, b] of [[-.95, 20], [-.35, 23], [.25, 20]]) { g.moveTo(140 + cos(a) * b, -58 + sin(a) * b); g.lineTo(140 + cos(a) * (b + 12 + n * 5), -58 + sin(a) * (b + 12 + n * 5)); } veil(g, n, () => { stroke(g, MUM.line, 7); stroke(g, '#fff6d8', 3.4); });
    },
    peek(g, r, t, k, still) { const a = still ? 1 : bump(wrap(t, 5), -.1, 4.4, .35); r.breath = sin(t * 1.4) * .9; r.open = [a * .86 * (still ? 1 : blink(t + .6, 2.1)), 0]; r.px = still ? .8 : sin(t * 1.3) * .85; r.py = .3; r.brow = .9 * a; r.smile = .7; r.fin = .2 * a; r.tilt = -.02; mumHead(g, r, t); },
    awake(g, r, t, k, still) { const b = sin(t * 1.5); r.breath = b * .8; r.dy = -12 + b * 1.5; r.tilt = -.05 + b * .008; r.open = [blink(t, 4) * .9, blink(t, 4) * .9]; r.px = .35 + sin(t * .7) * .4; r.py = .15; r.brow = 1; r.smile = .7; r.fin = .22 + b * .04; mumHead(g, r, t); },
    smile(g, r, t) { const b = sin(t * 1.9); r.breath = b; r.dy = -12 + b * 2; r.tilt = -.06 + b * .018; r.joy = 1; r.smile = 1.15; r.brow = 1.1; r.fin = .26 + b * .09; mumHead(g, r, t); for (const [x, y, s, p] of [[-136, -128, 11, 0], [104, -140, 13, 2], [166, -98, 9, 4]]) { const q = s * (.55 + .45 * sin(t * 3 + p)); star(g, x, y, q, 4, .3); paint(g, '#fffbe2', MUM.line, 2); } },
    nuzzle(g, r, t, k, still) { // rubs her cheek and nose against whoever stands in front
      const b = sin(t * 2.4); r.dx = 13 + b * 5; r.dy = 1 - max(0, -b) * 2; r.tilt = .075 + b * .03; r.joy = 1; r.smile = 1; r.brow = .9; r.fin = -.1 - b * .07; r.blush = 2; mumHead(g, r, t); for (let i = 0; i < 3; i++) { const u = still ? .2 + i * .27 : wrap(t * .42 + i / 3, 1); veil(g, bump(u, 0, 1, .2), () => { heart(g, 108 + i * 24 + sin(u * 6 + i * 2) * 7, -112 - u * 62, 8 + u * 5); paint(g, '#ff8fa6', MUM.line, 2.2); }); }
    }
  };

  /* ---- body, tail: the part that looks like a landscape ---- */
  const LAND = { ...MUM, line: MUM.soft }; // a softer line, because it lies behind the game
  const wakes = (o) => ({ sleep: o.k, stir: .4, peek: .5, asleep: 0, touched: o.k * .6 }[o.pose] ?? 1);
  function plate(g, x, y, a, s, c) { at(g, x, y, a, () => { g.beginPath(); g.moveTo(-.62, .4); g.quadraticCurveTo(-.55, -.5, -.66, -1.15); g.quadraticCurveTo(.42, -.75, .66, .4); g.closePath(); g.fillStyle = c.fin; g.strokeStyle = c.line; g.lineWidth = 4.4 / s; g.stroke(); g.fill(); g.beginPath(); g.moveTo(-.44, -.78); g.quadraticCurveTo(.1, -.4, .14, .2); g.strokeStyle = c.finLine; g.lineWidth = 2.6 / s; g.stroke(); }, s); }
  function mumBody(g, o) {
    const c = LAND, w = wakes(o), b = sin(o.t * lerp(1.15, 1.7, w)), q = 1 + b * .008; g.scale(1 - b * .003, q);
    g.beginPath(); g.rect(-420, -420, 840, 420); g.clip(); // she lies on the floor: no outline along it
    for (const [x, y, a, s] of [[-306, -98, -1.05, 26], [-276, -150, -.9, 32], [-232, -198, -.75, 37], [-178, -236, -.55, 42], [-116, -262, -.36, 46], [-50, -276, -.16, 48], [18, -276, .04, 47], [84, -262, .22, 44], [146, -237, .4, 40], [200, -204, .55, 34], [246, -168, .66, 28]]) plate(g, x, y, a, s, c);
    const back = () => { g.beginPath(); g.moveTo(-318, 0); g.bezierCurveTo(-336, -120, -220, -280, -20, -280); g.bezierCurveTo(130, -280, 220, -200, 276, -142); g.bezierCurveTo(308, -110, 320, -60, 316, 0); g.closePath(); };
    back(); paint(g, c.body, c.line, 2.4); g.save(); g.clip();
    g.beginPath(); g.moveTo(-330, -60); g.bezierCurveTo(-270, -236, -120, -262, -10, -262); g.bezierCurveTo(110, -262, 210, -190, 280, -120); g.lineTo(330, -300); g.lineTo(-340, -300); g.closePath(); g.fillStyle = c.top; g.fill();
    g.beginPath(); g.moveTo(330, -96); g.bezierCurveTo(250, -86, 196, -52, 176, 6); g.lineTo(330, 6); g.closePath(); g.fillStyle = c.belly; g.fill(); g.beginPath(); for (const [x, y, u, v] of [[318, -72, 212, -46], [320, -46, 196, -20]]) { g.moveTo(x, y); g.quadraticCurveTo((x + u) / 2, y + 4, u, v); } stroke(g, c.hornTip, 3);
    const S = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 5 - (j >> 1); i++) S.push([186 + i * 22 - j * 11, -186 + j * 18 + i * 17]); for (let i = 0; i < 4; i++) S.push([-286 + i * 24, -104 - i * 29], [-266 + i * 24, -92 - i * 29]); arcs(g, S, 9); stroke(g, c.shade, 3);
    // the haunch
    oval(g, -196, -56, 104, 102, -.2); g.fillStyle = c.body; g.fill(); g.beginPath(); g.ellipse(-196, -56, 104, 102, -.2, 3.3, 6.25); stroke(g, c.shade, 4); g.restore();
    // folded wing; it lifts a little when she wakes
    at(g, 166, -206, w * .05 + b * .008, () => { g.beginPath(); g.moveTo(6, -6); g.bezierCurveTo(-70, -66, -250, -46, -352, 84); g.quadraticCurveTo(-312, 76, -282, 112); g.quadraticCurveTo(-236, 92, -196, 138); g.quadraticCurveTo(-150, 108, -96, 146); g.quadraticCurveTo(-74, 110, -34, 108); g.quadraticCurveTo(-4, 60, 6, -6); g.closePath(); paint(g, c.fin, c.line, 2.4);
      g.beginPath(); g.moveTo(-10, -2); g.bezierCurveTo(-90, -44, -230, -32, -318, 68); g.quadraticCurveTo(-200, -6, -10, 8); g.closePath(); g.fillStyle = c.finLight; g.fill();
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-170, -6, -282, 110); g.moveTo(0, 0); g.quadraticCurveTo(-120, 30, -196, 136); g.moveTo(0, 0); g.quadraticCurveTo(-60, 50, -96, 144); stroke(g, c.finLine, 4); dot(g, 2, -3, 9, 9, 0, c.horn); oval(g, 2, -3, 9); stroke(g, c.line, 3); });
    // feet, tucked in
    for (const [x, rx] of [[-150, 52], [262, 56]])  {
      g.beginPath(); g.moveTo(x - rx, 8); g.bezierCurveTo(x - rx - 4, -32, x - 10, -46, x + rx * .5, -32); g.lineTo(x + rx, 8); g.closePath(); paint(g, c.body, c.line, 2.4);
      for (const e of [4, -17, -38]) { oval(g, x + rx + e - 12, -12, 14, 15); paint(g, c.body, c.line, 2.4); dot(g, x + rx + e - 6, -4, 6, 5, 0, c.horn); }
    }
  }
  function mumTail(g, o) { // lies to the left, the tip flicks when she wakes up
    const c = LAND, w = wakes(o), a = sin(o.t * (1 + w * 1.4)) * (.05 + w * .09), P = []; let x = 190, y = -32, d = PI;
    for (let i = 0; i <= 12; i++) { const u = i / 12; P.push([x, y, lerp(32, 7, u ** .8), d]); d += (i < 6 ? -.015 : .13 + a * (i - 5) * .22); x += cos(d) * 29; y += sin(d) * 29 + (i < 6 ? .4 : 0); }
    for (let i = 1; i < 11; i++) { const [X, Y, r, D] = P[i]; plate(g, X + sin(D) * r * .9, Y - abs(cos(D)) * r * .9, D - PI + .1, lerp(25, 13, i / 11), c); }
    const [tx, ty, , td] = P[12]; at(g, tx, ty, td, () => { g.beginPath(); g.moveTo(-6, -9); g.quadraticCurveTo(4, -34, 34, -40); g.quadraticCurveTo(30, -18, 46, 2); g.quadraticCurveTo(28, 14, 26, 36); g.quadraticCurveTo(2, 28, -6, 9); g.closePath(); paint(g, c.fin, c.line, 2.4); g.beginPath(); g.moveTo(0, -3); g.quadraticCurveTo(14, -18, 26, -28); g.moveTo(2, 0); g.lineTo(32, 2); g.moveTo(0, 4); g.quadraticCurveTo(12, 14, 20, 24); stroke(g, c.finLine, 3); });
    const side = (s, e = 1) => P.map(([X, Y, r, D]) => [X - sin(D) * r * s * e, Y + cos(D) * r * s * e]); const A = side(1), B = side(-1).reverse();
    const curve = (L, first) => { L.forEach(([X, Y], i) => { if (!i) first ? g.moveTo(X, Y) : g.lineTo(X, Y); else { const [u, v] = L[i - 1]; g.quadraticCurveTo(u, v, (X + u) / 2, (Y + v) / 2); if (i === L.length - 1) g.lineTo(X, Y); } }); };
    g.beginPath(); curve(A, true); curve(B); g.closePath(); paint(g, c.body, c.line, 2.4); g.save(); g.clip(); g.beginPath(); P.forEach(([X, Y, r, D]) => g.lineTo(X + sin(D) * r * .62, Y - cos(D) * r * .62)); stroke(g, c.belly, 15); g.beginPath(); P.forEach(([X, Y, r, D]) => g.lineTo(X - sin(D) * r * .95, Y + cos(D) * r * .95)); stroke(g, c.top, 11); arcs(g, P.slice(1, 8).map(([X, Y, r]) => [X, Y - r * .2]), 8); stroke(g, c.shade, 3); g.restore();
  }

  /* ---- her heart ---- */
  function mumHeart(g, o) {
    const { t, still } = o, c = MUM, pose = o.pose, k = pose === 'touched' ? o.k : 0, beat = pose === 'beating', Y = -29, lit = beat ? 1 : ease(span(k, .12, .7));
    const u = wrap(t * 1.05, 1), lub = beat ? (still ? .5 : bump(u, 0, .22, .1) + .6 * bump(u, .24, .46, .1)) : pose === 'touched' ? bump(k, 0, .22, .1) * -.7 + bump(k, .6, .98, .16) : sin(t * 1.15) * .16, s = 1 + lub * .11;
    if (lit > 0) { // rays and rings only when she feels something
      dot(g, 0, Y, 38 + lub * 4, 37 + lub * 4, 0, beat ? '#fff3c9' : `rgba(255,246,214,${(lit * .8).toFixed(2)})`);
      if (beat) { g.beginPath(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + (still ? 0 : t * .25), l = i % 2 ? 49 : 56, e = l + lub * 7; g.moveTo(cos(a - .1) * 41, Y + sin(a - .1) * 41); g.lineTo(cos(a) * e, Y + sin(a) * e); g.lineTo(cos(a + .1) * 41, Y + sin(a + .1) * 41); g.closePath(); } paint(g, '#ffe58a', c.soft, 1.5); }
    }
    if (pose === 'touched') for (let i = 0; i < 3; i++) { const q = span(k, .08 + i * .17, .62 + i * .17); if (q > 0 && q < 1) veil(g, 1 - q, () => { heart(g, 0, Y, 24 + q * 34); stroke(g, c.soft, 5.4); stroke(g, '#fff6d8', 2.6); }); }
    at(g, 0, Y, pose === 'asleep' ? sin(t * .6) * .03 : 0, () => {
      heart(g, 0, 1, 27); paint(g, lit >= 1 ? c.rose : c.dull, c.line, 2.4); g.save(); g.clip();
      if (lit > 0 && lit < 1) { const y = lerp(30, -32, lit); g.beginPath(); g.moveTo(-44, y); for (let i = -4; i <= 4; i++) g.quadraticCurveTo(i * 10 - 5, y + (i % 2 ? 5 : -5), i * 10, y); g.lineTo(44, 40); g.lineTo(-44, 40); g.closePath(); g.fillStyle = c.rose; g.fill(); } // the warmth rises
      const f = lit > .5; g.beginPath(); g.moveTo(34, -24); g.quadraticCurveTo(30, 6, 0, 24); g.lineTo(0, 34); g.lineTo(40, 20); g.closePath(); g.fillStyle = f ? c.roseDark : c.dullDark; g.globalAlpha *= .55; g.fill(); g.globalAlpha /= .55; g.beginPath(); g.moveTo(-27, -5); g.quadraticCurveTo(-27, -19, -15, -20); stroke(g, f ? '#ffd9d6' : c.dullLight, 4.6); g.restore();
      const e = { line: c.line, w: 1.9, side: 1 }, kind = beat || k > .8 ? 'joy' : 'shut', open = pose === 'touched' && k > .18 && k <= .8;
      for (const q of [-1, 1]) { eye(g, q * 8.4, -4, 4.3, open ? 5.4 : 4.2, open ? { ...e, kind: 'open', open: 1, px: 0, py: -.2 } : { ...e, kind }); dot(g, q * 15.5, 2.4, 3.4, 2.2, 0, 'rgba(255,255,255,.35)'); }
      g.beginPath(); if (lit > .5) { g.moveTo(-4.6, 3.4); g.quadraticCurveTo(0, 11.6, 4.6, 3.4); g.closePath(); paint(g, '#8c2a48', c.line, 1.1); } else { g.moveTo(-3, 5); g.quadraticCurveTo(0, 7, 3, 5); stroke(g, c.line, 1.9); }
    }, s, pose === 'touched' ? 1 + lub * .05 : s);
    if (pose === 'asleep') for (let i = 0; i < 2; i++) { const q = still ? .3 + i * .4 : wrap(t * .24 + i / 2, 1), z = sin(q * PI) * (3 + q * 3); if (z > .9) zed(g, 27 + q * 11, Y - 22 - q * 22, z, c.line, o.dir); }
    if (beat) for (let i = 0; i < 4; i++) { const q = still ? .5 : wrap(t * .5 + i / 4, 1), a = -2.5 + i * .62; veil(g, sin(q * PI), () => { heart(g, cos(a) * (38 + q * 22), Y + sin(a) * (36 + q * 22), 4.4); paint(g, c.roseLight, c.line, 1.4); }); }
  }

  /* ---- the last scene ---- */
  const KIDS = { fire: { body: '#ff9a3c', light: '#ffc86b', line: '#7a2c16', limb: '#f26a2a' }, water: { body: '#4fb9f7', light: '#a5e6ff', line: '#1c4a80', limb: '#2f86d8' } };
  function rider(g, x, y, kind, t, still) { // about 30 px tall, arms in the air
    const c = KIDS[kind], w = still ? 0 : sin(t * 7 + (kind === 'fire' ? 0 : 2)); at(g, x, y, w * .05, () => {
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 3, -9); g.lineTo(s * 10, -16 - w * s * 2); stroke(g, c.line, 6.4); stroke(g, c.limb, 3.6); }
      oval(g, 0, -6, 5.2, 7); paint(g, c.body, c.line, 1.5);
      g.beginPath(); if (kind === 'fire') { g.moveTo(-6, -24); g.quadraticCurveTo(-7, -33, -12 - w, -37); g.quadraticCurveTo(-1, -37, 5, -25); } else { g.moveTo(-7, -22); g.quadraticCurveTo(-8, -35, 2, -34); g.quadraticCurveTo(9, -33, 7, -28); g.quadraticCurveTo(3, -31, 5, -23); } g.closePath(); paint(g, c.light, c.line, 1.5);
      oval(g, 0, -19, 8.6, 8.2); paint(g, c.body, c.line, 1.5); dot(g, -3.6, -23.4, 2.6, 1.6, -.6, c.light); for (const s of [-1, 1]) { oval(g, 1.4 + s * 3.2, -19.6, 2.6, 3.3); g.fillStyle = '#ffffff'; g.fill(); dot(g, 2 + s * 3.2, -19.4, 1.5, 2.1, 0, '#1f2c3d'); } g.beginPath(); g.moveTo(-.8, -15.2); g.quadraticCurveTo(1.6, -11.6, 4, -15.2); g.closePath(); paint(g, '#7c2639', c.line, .6);
    });
  }
  function smallPip(g, x, y, t, still) { // Pip at his own size next to her; leave him out with pip: false
    const c = { body: '#7fddb2', limb: '#5cc39a', light: '#b0f2d2', belly: '#fff1c9', horn: '#ffab4a', wing: '#ffc678', line: '#245a4e' }, f = still ? .5 : sin(t * 15), b = still ? 0 : sin(t * 2.6) * 3; at(g, x, y + b, -.1, () => {
      const wing = (X, a, k) => at(g, X, -17, a, () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-6, -15, -21, -19); g.quadraticCurveTo(-19, -12, -21, -6); g.quadraticCurveTo(-14, -6, -11, 1); g.quadraticCurveTo(-6, -2, 0, 0); g.closePath(); paint(g, c.wing, c.line, 1.5); }, k);
      wing(3, .9 - f * .6, .9); g.beginPath(); g.moveTo(-5, -6); g.quadraticCurveTo(-15, 1, -24, -5); stroke(g, c.line, 8); stroke(g, c.limb, 4.6); poly(g, [[-22, -9], [-31, -10], [-26, 1]]); paint(g, c.horn, c.line, 1.4);
      for (const [X, Y] of [[-5, 1], [4, 2]]) { oval(g, X, Y, 4.6, 3.1, .4); paint(g, c.limb, c.line, 1.4); }
      oval(g, 0, -8, 8.4, 9); paint(g, c.body, c.line, 1.5); dot(g, 3, -6.4, 4.6, 6.2, 0, c.belly); wing(-4, .3 + f * .75, 1);
      for (const [X, a] of [[-4, -.35], [5, .25]]) at(g, X, -32, a, () => { poly(g, [[-3.6, 3], [0, -8], [3.6, 3]]); paint(g, c.horn, c.line, 1.4); });
      oval(g, 2, -24, 11.4, 10.4); paint(g, c.body, c.line, 1.5); oval(g, 9.6, -20, 6, 4.8); paint(g, c.light, c.line, 1.4); oval(g, 7, -21, 5); g.fillStyle = c.light; g.fill(); dot(g, -4, -19.6, 2.8, 2, 0, 'rgba(255,112,122,.5)');
      g.beginPath(); for (const X of [-.6, 7.4]) { g.moveTo(X - 2.8, -25); g.quadraticCurveTo(X, -30.4, X + 2.8, -25); } stroke(g, c.line, 1.9); g.beginPath(); g.moveTo(5, -18.6); g.quadraticCurveTo(8.6, -14, 12.6, -18.8); stroke(g, c.line, 1.6);
    });
  }
  function mumFly(g, o) {
    const { t, still } = o, c = MUM, f = still ? .45 : sin(t * 3.1), b = still ? 0 : sin(t * 3.1 - 1.2); g.translate(0, 29 + b * 5);
    const wing = (x, y, a, k, far) => at(g, x, y, a, () => { // points up and back; root at 0,0
      g.beginPath(); g.moveTo(10, 4); g.bezierCurveTo(4, -50, -8, -92, -44, -128); g.quadraticCurveTo(-50, -106, -72, -98); g.quadraticCurveTo(-70, -80, -94, -62); g.quadraticCurveTo(-80, -46, -90, -24); g.quadraticCurveTo(-62, -26, -44, 2); g.quadraticCurveTo(-20, -4, 10, 4); g.closePath(); paint(g, far ? c.shade : c.fin, c.line, 2.2);
      if (!far) { g.beginPath(); g.moveTo(2, -6); g.bezierCurveTo(-4, -52, -16, -90, -42, -118); g.quadraticCurveTo(-28, -60, 2, -6); g.closePath(); g.fillStyle = c.finLight; g.fill(); }
      g.beginPath(); for (const [u, v, p, q] of [[-28, -54, -71, -96], [-44, -36, -92, -61], [-42, -18, -88, -24]]) { g.moveTo(-2, -2); g.quadraticCurveTo(u, v, p, q); } stroke(g, far ? c.soft : c.finLine, 2.6); }, k);
    wing(-28, -92, .42 - f * .42, 1, true);
    // tail
    const s = still ? 0 : sin(t * 3.1 - 2) * 7, T = [[-62, -66, 19], [-98, -56, 13.5], [-134, -54 + s * .3, 9.5], [-166, -62 + s * .7, 6.4], [-188, -76 + s, 4]];
    at(g, -186, -75 + s, -2.3, () => { g.beginPath(); g.moveTo(-4, -5); g.quadraticCurveTo(4, -18, 20, -20); g.quadraticCurveTo(17, -8, 26, 1); g.quadraticCurveTo(15, 8, 15, 20); g.quadraticCurveTo(0, 16, -4, 5); g.closePath(); paint(g, c.fin, c.line, 2); });
    for (const [x, y, a, q] of [[-84, -75, -.2, 12], [-106, -68, -.12, 11], [-128, -64 + s * .3, 0, 9.6], [-149, -65 + s * .5, .15, 8]]) plate(g, x, y, a, q, c);
    const A = T.map(([x, y, r]) => [x, y - r]), B = T.map(([x, y, r]) => [x - 2, y + r]).reverse(); blob(g, [[-40, -80], ...A.slice(1), ...B.slice(0, -1), [-40, -52]]); paint(g, c.body, c.line, 2.2);
    // far legs, body, belly
    const leg = (x, y, a, far) => at(g, x, y, a, () => { oval(g, -8, 4, 17, 9.4, .25); paint(g, far ? c.shade : c.body, c.line, 2); oval(g, -25, 8, 8.6, 6, .1); paint(g, far ? c.shade : c.body, c.line, 2); });
    leg(-34, -44, .1 + b * .05, true); leg(46, -48, .35 + b * .05, true);
    for (const [x, y, a, q] of [[-52, -95, -.28, 14], [56, -124, -.75, 13], [66, -140, -.95, 11]]) plate(g, x, y, a, q, c);
    blob(g, [[-72, -70], [-48, -94], [-6, -104], [34, -108], [56, -126], [80, -150], [112, -140], [104, -108], [82, -74], [44, -46], [-6, -36], [-50, -46]]); paint(g, c.body, c.line, 2.2); g.save(); g.clip(); blob(g, [[118, -128], [92, -104], [64, -72], [24, -56], [-30, -52], [-60, -44], [-10, -20], [70, -30], [118, -80]]); g.fillStyle = c.belly; g.fill(); g.beginPath(); for (const [x, y, u, v] of [[96, -108, 110, -98], [82, -90, 94, -76], [64, -74, 72, -56], [42, -63, 46, -42], [18, -57, 18, -36]]) { g.moveTo(x, y); g.lineTo(u, v); } stroke(g, c.hornTip, 2.4); arcs(g, [[-44, -80], [-30, -84], [-37, -72], [34, -92], [48, -96], [42, -84]], 5.4); stroke(g, c.shade, 2.2); g.restore();
    heart(g, 62, -87, 7); paint(g, c.rose, c.line, 1.4);
    leg(-46, -46, .15 + b * .07); leg(32, -44, .4 + b * .07);
    wing(-36, -84, -.08 - f * .5, 1.14);
    rider(g, 2, -101, 'water', t, still); rider(g, 29, -105, 'fire', t, still);
    // head, looking at Pip
    at(g, 118, -128, .02 + b * .03, () => { const r = mumRest(); r.joy = 1; r.smile = 1.1; r.brow = 1; r.fin = .1 + b * .1; r.w = 1.7; mumHead(g, r, t); }, .4);
    if (o.pip !== false) smallPip(g, 180, -40, t, still);
  }

  function mother(g, o) {
    const own = { asleep: 'heart', touched: 'heart', beating: 'heart', flying: 'flying' }[o.pose] || 'head', part = o.part === 'body' || o.part === 'tail' ? o.part : own;
    if (part === 'flying') mumFly(g, o); else if (part === 'body') mumBody(g, o); else if (part === 'tail') mumTail(g, o); else if (part === 'heart') mumHeart(g, o);
    else MUMS[o.pose](g, mumRest(), o.t, o.k, o.still, o.dir);
  }


  /* ---- body sizes at s = 1, without hats, tails and effects ---- */
  const fit = {
    mole: { w: 72, h: 72, top: 72 },
    baron: { w: 90, h: 100 },
    copycat: { w: 60, h: 70 },
    mother: {
      w: 300, h: 200, // the head
      head: { w: 300, h: 200 }, body: { w: 640, h: 280 }, tail: { w: 380, h: 90 }, heart: { w: 60, h: 60 }, flying: { w: 420, h: 200 },
      room: { tail: 190, body: 560, head: 955 } // x in a room 1152 px wide; y is the floor for all three
    }
  };

  /* ---- the one public picture ---- */
  // reduced motion: the moment [t, k] each pose is held at
  const CALM = {
    mole: { idle: [2, 0], mound: [0, 0], dig: [0, 0], rumble: [0, .6], pop: [0, .5], huff: [0, .5], run: [.035, 0], bonk: [0, .12], dizzy: [.2, 0], shake: [0, 0], hit: [0, .6], sink: [0, .45], happy: [0, 0] },
    baron: { idle: [0, 0], boast: [.3, 0], inhale: [0, 1], blow: [0, .35], laugh: [.17, 0], turn: [0, .5], startled: [0, 0], ring: [0, .3], dizzy: [.5, 0], hit: [0, .6], happy: [1.5, 0] },
    copycat: { idle: [0, 0], watch: [0, 0], copy: [0, .8], run: [.04, 0], jump: [0, 0], fall: [0, 0], land: [0, .25], grin: [.45, 0], warn: [0, 1], trapped: [0, 1], cracked: [0, 0], hit: [0, .4], happy: [0, 0] },
    mother: { sleep: [0, 0], stir: [0, 0], peek: [0, 0], awake: [0, 0], smile: [.4, 0], nuzzle: [0, 0], asleep: [0, 0], touched: [0, .5], beating: [0, 0], flying: [0, 0] }
  };
  const FIRST = { mole: 'idle', baron: 'idle', copycat: 'idle', mother: 'sleep' }, DRAW = { mole, baron, copycat, mother };
  function draw(g, who, o) {
    if (!DRAW[who]) return;
    const { x = 0, y = 0, s = 1, face = 1, t = 0, k = 0, hits = 0, still = false } = o || {}; let pose = (o || {}).pose; if (!POSES[who].includes(pose)) pose = FIRST[who];
    const held = CALM[who][pose], dir = face < 0 ? -1 : 1;
    g.save();
    try { g.translate(x, y); g.scale(s * dir, s); g.lineJoin = g.lineCap = 'round'; DRAW[who](g, { ...o, pose, dir, still: !!still, t: still ? held[0] : +t || 0, k: still ? held[1] : clamp(+k || 0), hits: clamp(Math.floor(+hits || 0), 0, 9) }); }
    finally { g.restore(); }
  }
  return { POSES, fit, draw };
})();
