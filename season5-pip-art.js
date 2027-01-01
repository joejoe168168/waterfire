'use strict';
/* =========================================================================
   Season 5, The Last Dragon: Pip, the baby dragon, drawn on a 2D canvas.

     PipArt.draw(g, { x, y, s, face, pose, t, k, age, skin, hat, still })

   x, y    middle of the feet           s     scale, 1 = about 40 px tall (age 1)
   face    1 right, -1 left             pose  one of PipArt.POSES
   t       time in seconds              age   0 newborn, 1 toddler, 2 child, 3 young dragon; values between work too
   skin    one of PipArt.SKINS          hat   one of PipArt.HATS, or null
   k       hatch and eat: progress 0..1
           flame and balloon, if you like: the share of time left; near 0 the flame sinks and the balloon goes slack.
           Leave it at 0 for a full flame and a taut balloon. All other poses ignore it.
   still   reduced motion: one calm, fixed picture for each pose

   Picture only: no stored state, no timers, no chance. The same arguments always give the same picture,
   and the canvas comes back as it was. Pip draws no shadow on the floor.
   Height with horns at s = 1:  33, 40, 50, 66 px for age 0, 1, 2, 3.
   ========================================================================= */
const PipArt = (() => {
  const TAU = Math.PI * 2, { sin, cos, min, max, abs, PI } = Math;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
  const span = (v, a, b) => clamp((v - a) / (b - a));
  const bump = (v, a, b, r) => ease(span(v, a, a + r)) * (1 - ease(span(v, b - r, b))); // 0, up to 1 between a and b, back to 0
  const wrap = (v, n) => ((v % n) + n) % n;

  const POSES = ['egg', 'hatch', 'idle', 'walk', 'sleep', 'eat', 'flame', 'balloon', 'scared', 'happy', 'fly', 'point'];

  /* ---- palettes ---- */
  const look = (body, limb, light, belly, horn, wing, line, spot) => ({ body, limb, light, belly, horn, wing, line, spot, cheek: 'rgba(255,112,122,.5)' });
  const LOOKS = {
    mint: look('#7fddb2', '#5cc39a', '#b0f2d2', '#fff1c9', '#ffab4a', '#ffc678', '#245a4e', '#55b892'),
    ember: look('#ff8d6b', '#ec6a50', '#ffbd9c', '#fff0cc', '#ffd04d', '#ffdd7c', '#7a2a32', '#e4604a'),
    sky: look('#7cc6fb', '#55a5ea', '#b4e3ff', '#fdf6dd', '#ff9fc0', '#ffc0d6', '#274a80', '#4f9be0'),
    rose: look('#ff9fc4', '#ec78a6', '#ffcbe0', '#fff4dc', '#8f7be8', '#b8a8ff', '#7c2c5c', '#e96f9f'),
    sun: look('#ffd655', '#f0b232', '#ffee9e', '#fffbe6', '#f0704a', '#ff9a70', '#7a4a1c', '#eba92a'),
    lilac: look('#bea2fb', '#9c7ce6', '#dccbff', '#fff3d8', '#5fd6bd', '#98ecd6', '#43307c', '#9574e0'),
    snow: look('#f2f6ff', '#cfdcf2', '#ffffff', '#ffeccf', '#6fc4ee', '#a8e1fb', '#48587e', '#c3d3ee'),
    night: look('#5f6fc4', '#4a57a6', '#8c9be6', '#ffe9b0', '#ffd75a', '#8fe6f0', '#1e2150', '#ffe07a')
  };
  const SKINS = Object.keys(LOOKS), SHELL = '#fff3da', INSIDE = '#e3cfae';

  /* ---- growing up: one column for each age ---- */
  const AGES = {
    hrx: [10.8, 12.2, 13, 13.8], hry: [9.2, 10.2, 10.8, 11.4], hx: [1.5, 2.5, 4.5, 8], hy: [-17.4, -23.2, -30, -40],  // head: half width, half height, middle
    brx: [7.4, 8.8, 10.4, 12.6], bry: [7, 9.2, 11.4, 14], neck: [5.5, 6, 6.4, 7],                                       // body: half width, half height; neck
    nose: [.5, .6, .64, .72], eye: [1.06, 1, .95, .88],                                                              // muzzle and eyes, as a share of the head
    horn: [2.6, 7, 10, 15], wing: [7, 13, 21, 33], tail: [10, 19, 27, 39], tip: [0, 4.4, 5.6, 7.2],
    foot: [3.9, 4.6, 5.3, 6.3], arm: [4.4, 6, 7.6, 9.6], plates: [0, 0, 1, 1.7], egg: [12, 13, 14, 15]
  };
  const sized = age => { const i = min(2, Math.floor(age)), f = age - i, d = { age }; for (const q in AGES) d[q] = lerp(AGES[q][i], AGES[q][i + 1], f); d.u = d.hrx / 12.2; return d; };

  /* ---- pencils ---- */
  const LINE = 1.75, THIN = 1.3;
  const paint = (g, fill, line, w = LINE) => { if (line) { g.strokeStyle = line; g.lineWidth = w * 2; g.stroke(); } g.fillStyle = fill; g.fill(); }; // the line lies outside the shape
  const oval = (g, x, y, rx, ry = rx, a = 0) => { g.beginPath(); g.ellipse(x, y, max(0, rx), max(0, ry), a, 0, TAU); };
  const dot = (g, x, y, rx, ry, a, fill) => { oval(g, x, y, rx, ry, a); g.fillStyle = fill; g.fill(); };
  const stroke = (g, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
  // the shape of a rubber band around two circles
  const hull = (g, x1, y1, r1, x2, y2, r2) => {
    const d = Math.hypot(x2 - x1, y2 - y1) || .001, a = Math.atan2(y2 - y1, x2 - x1), b = Math.acos(clamp((r1 - r2) / d, -1, 1));
    g.beginPath(); g.arc(x1, y1, r1, a + b, a - b + TAU); g.arc(x2, y2, r2, a - b, a + b); g.closePath();
  };
  /* ---- body parts ---- */
  // one little plate on the back, pointing away from the line with direction a
  const plate = (g, p, x, y, a, h) => { const c = cos(a) * h * .75, s = sin(a) * h * .75, X = x - sin(a) * h * 1.5, Y = y + cos(a) * h * 1.5; g.beginPath(); g.moveTo(x - c, y - s); g.lineTo(X + c * .5, Y + s * .5); g.lineTo(x + c, y + s); g.closePath(); paint(g, p.horn, p.line, 1.5); };

  // the tail: a chain that starts at x,y in direction a, bends by `bend` in all, and ends in an arrow tip
  function tail(g, d, p, r) {
    const n = 7, len = r.tail.len * d.tail, w = r.tail.w ?? 1, up = [], down = [], edge = [], spikes = []; let { x, y } = r.tail, a = r.tail.a;
    const w0 = (3.1 + d.age * .9) * w, w1 = .9 + .25 * d.age;
    for (let i = 0; i <= n; i++) {
      const q = lerp(w0, w1, Math.pow(i / n, .8)), b = a + r.tail.wave * sin(i * .95 - r.tail.ph) * (i / n);
      up.push([x + sin(b) * q, y - cos(b) * q]); down.push([x - sin(b) * q, y + cos(b) * q]); edge.push([x - sin(b) * q * .6, y + cos(b) * q * .6, b]);
      if (i < n) { x += cos(b) * len / n; y += sin(b) * len / n; a += r.tail.bend / n; } else a = b;
    }
    const pts = [...up, ...down.reverse()];
    const outline = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); g.closePath(); };
    if (d.plates && !r.tail.front) for (const i of [2, 3.4, 4.8]) { const [A, B] = [edge[Math.floor(i)], edge[Math.ceil(i)]], k = i % 1, X = lerp(A[0], B[0], k), Y = lerp(A[1], B[1], k), h = d.plates * (3.6 - i * .36), v = lerp(A[2], B[2], k); spikes.push([X, Y, v, h]); }
    for (const q of spikes) plate(g, p, ...q);
    outline(); paint(g, p.limb, p.line);
    if (d.tip > .6) {
      const t = d.tip * (r.tail.tip ?? 1); g.save(); g.translate(x - cos(a), y - sin(a)); g.rotate(a);
      g.beginPath(); g.moveTo(t * 1.75, 0); g.quadraticCurveTo(t * .7, -t * .35, -t * .25, -t * .95); g.quadraticCurveTo(t * .15, 0, -t * .25, t * .95); g.quadraticCurveTo(t * .7, t * .35, t * 1.75, 0); g.closePath(); paint(g, p.horn, p.line); g.restore();
    }
  }

  // a wing: lift is the angle above the floor, spread 0 folded .. 1 open
  function wing(g, d, p, x, y, [lift, spread, size = 1], far) {
    const l = d.wing * size * (far ? .9 : 1), h = l * lerp(.42, .8, spread);
    g.save(); g.translate(x, y); g.scale(-1, 1); g.rotate(-lift);
    g.beginPath(); g.moveTo(-1.5, -1); g.quadraticCurveTo(l * .2, -h * .75, l * .55, -h * .62); g.quadraticCurveTo(l * .86, -h * .5, l * 1.04, -h * .02);
    g.quadraticCurveTo(l * .84, -h * .05, l * .74, h * .36); g.quadraticCurveTo(l * .55, h * .1, l * .4, h * .46); g.quadraticCurveTo(l * .22, h * .18, -.5, h * .28 + 1); g.closePath();
    paint(g, far ? p.horn : p.wing, p.line);
    if (!far && d.wing > 10) { g.beginPath(); g.moveTo(l * .5, -h * .5); g.quadraticCurveTo(l * .68, -h * .15, l * .73, h * .2); g.moveTo(l * .44, -h * .45); g.quadraticCurveTo(l * .42, 0, l * .4, h * .28); stroke(g, p.horn, 1.1 + d.age * .2); }
    g.restore();
  }

  const foot = (g, d, p, [x, y, a = 0]) => { oval(g, x, y - d.foot * .58, d.foot, d.foot * .58, a); paint(g, p.limb, p.line, LINE * .9); };
  // an arm from the shoulder: a is its direction, l its length as a share of the usual one
  const arm = (g, d, p, x, y, [a, l = 1]) => {
    const n = d.arm * l, w = 1.6 + d.age * .3; hull(g, x, y, w, x + cos(a) * n, y + sin(a) * n, w + .55); paint(g, p.limb, p.line, LINE * .85);
  };

  // face: `turn` 1 looks ahead, 0 at the player, -1 back. Coordinates are those of the head.
  function face(g, d, p, r) {
    const X = d.hrx, Y = d.hry, f = r.turn, nx = X * d.nose * f, ny = Y * .36, nrx = X * (.48 + d.age * .02), nry = Y * .44;
    dot(g, nx + .3 * f, ny, nrx - .4, nry - .3, 0, p.light);
    // cheeks
    for (const q of [-1, 1]) { const cx = X * (.12 * f + .7 * q); if (q * f < .25) dot(g, cx * (r.puff ? 1.05 : 1), Y * .3, 2.3 * d.u, 1.7 * d.u, 0, p.cheek); }
    // mouth
    const mx = nx + nrx * .18 * f, my = ny + nry * .28, line = p.line;
    g.lineCap = g.lineJoin = 'round'; g.beginPath();
    if (r.mouth === 'smile') { g.moveTo(mx - 2.9 * d.u, my - .3); g.quadraticCurveTo(mx, my + 2.9 * d.u, mx + 2.9 * d.u, my - .6); stroke(g, line, THIN); }
    else if (r.mouth === 'flat') { g.moveTo(mx - 1.8 * d.u, my + .5); g.lineTo(mx + 1.8 * d.u, my + .5); stroke(g, line, THIN); }
    else if (r.mouth === 'wobble') { g.moveTo(mx - 3.2 * d.u, my + 1.2); g.quadraticCurveTo(mx - 1.9 * d.u, my - 1.2, mx - .6 * d.u, my + .6); g.quadraticCurveTo(mx + .6 * d.u, my + 2, mx + 1.4 * d.u, my + .3); g.quadraticCurveTo(mx + 2.2 * d.u, my - 1, mx + 3.2 * d.u, my + 1); stroke(g, line, THIN * 1.1); }
    else if (r.mouth === 'laugh') { g.moveTo(mx - 3.5 * d.u, my - 1); g.quadraticCurveTo(mx, my + .6, mx + 3.5 * d.u, my - 1); g.quadraticCurveTo(mx + 2.8 * d.u, my + 4.4 * d.u, mx, my + 4.4 * d.u); g.quadraticCurveTo(mx - 2.8 * d.u, my + 4.4 * d.u, mx - 3.5 * d.u, my - 1); g.closePath(); paint(g, '#7c2639', line, .9); dot(g, mx, my + 2.9 * d.u, 1.8 * d.u, 1.1 * d.u, 0, '#ff8d92'); }
    else if (r.mouth === 'o') { oval(g, mx, my + .6, 2 * d.u * r.gape, 2.5 * d.u * r.gape); paint(g, '#7c2639', line, .8); }
    // nostrils
    if (d.age > .5) for (const q of [-1, 1]) dot(g, nx + nrx * (.22 * f + .23 * q), ny - nry * .48, .65 * d.u, .8 * d.u, 0, line);
    // eyes
    for (const q of [-1, 1]) {
      const near = q * f <= 0, ex = X * (.13 * f + .335 * q * (near ? 1 : .94)), ey = -Y * .2, rx = X * .325 * d.eye * r.big * (near ? 1 : .93), ry = Y * .5 * d.eye * r.big;
      if (r.eye === 'open' && r.open > .58) {
        oval(g, ex, ey, rx, ry * r.open); paint(g, '#ffffff', line, .75);
        const pr = rx * .68 * r.pupil, px = ex + clamp(r.px, -1, 1) * (rx - pr) * .95, py = ey + clamp(r.py, -1, 1) * (ry - pr) * .8;
        dot(g, px, py, pr, min(pr * 1.12, ry * r.open * .82), 0, '#1f2c3d'); if (r.open > .6) { dot(g, px + pr * .34, py - pr * .45, pr * .4, pr * .4, 0, '#ffffff'); dot(g, px - pr * .35, py + pr * .45, pr * .17, pr * .17, 0, '#ffffff'); }
      } else {
        g.beginPath(); const w = rx * (r.eye === 'shut' ? .68 : .8);
        if (r.eye === 'joy') { g.moveTo(ex - w, ey + 1.4 * d.u); g.quadraticCurveTo(ex, ey - 4.4 * d.u, ex + w, ey + 1.4 * d.u); }
        else if (r.eye === 'squeeze') { const s = -q; g.moveTo(ex - w * .7 * s, ey - 2.4 * d.u); g.lineTo(ex + w * .6 * s, ey); g.lineTo(ex - w * .7 * s, ey + 2.4 * d.u); }
        else { g.moveTo(ex - w, ey + .4 * d.u); g.quadraticCurveTo(ex, ey + 3.9 * d.u, ex + w, ey + .4 * d.u); }
        stroke(g, line, 1.9);
      }
      if (r.brow) { const by = ey - ry - 1 * d.u, k = -r.brow * q; g.beginPath(); g.moveTo(ex - rx * .7, by + k * 1.5 * d.u); g.lineTo(ex + rx * .7, by - k * 1.5 * d.u); stroke(g, line, 1.5); }
    }
  }

  const horn = (g, d, p, x, y, a, l) => {
    const w = l * .2 + 1.3 + d.age * .2; g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-w, 2); g.quadraticCurveTo(-w * .7, -l * .55, -w * .35 - d.age * l * .06, -l); g.quadraticCurveTo(w * .75, -l * .6, w, 2); g.closePath(); paint(g, p.horn, p.line); g.restore();
  };
  // the bit of shell a newborn wears
  const shellCap = (g, d, p) => {
    const X = d.hrx, Y = d.hry; g.save(); g.translate(-X * .12, -Y * .1); g.rotate(-.16); g.beginPath(); g.moveTo(-X * .62, -Y * .7); g.bezierCurveTo(-X * .62, -Y * 1.55, X * .5, -Y * 1.6, X * .62, -Y * .74);
    g.lineTo(X * .4, -Y * .94); g.lineTo(X * .2, -Y * .7); g.lineTo(-X * .02, -Y * .93); g.lineTo(-X * .24, -Y * .68); g.lineTo(-X * .42, -Y * .9); g.closePath(); paint(g, SHELL, p.line, LINE * .9); dot(g, -X * .22, -Y * 1.13, 1.7, 1.3, -.2, p.spot); dot(g, X * .18, -Y * 1.14, 1.2, 1, 0, p.horn); g.restore();
  };

  // the head with everything on it; the hat sits here, so it follows every pose
  function head(g, d, p, r, hat, t, flame) {
    const X = d.hrx, Y = d.hry, f = r.turn, nx = X * d.nose * f, ny = Y * .36, nrx = X * (.48 + d.age * .02), nry = Y * .44;
    g.save(); g.translate(r.hx, r.hy); g.rotate(r.ht); if (r.hs !== 1) g.scale(1 / r.hs, r.hs);
    horn(g, d, p, X * (.42 + .06 * f), -Y * .74, .34 + r.droop * .5, d.horn); horn(g, d, p, -X * (.5 - .06 * f), -Y * .68, -.42 - r.droop * .6, d.horn);
    const cap = d.age < .5;
    for (const line of [1, 0]) { // skull and muzzle share one line
      for (const [x, y, rx, ry] of [[0, 0, X, Y], [nx, ny, nrx, nry]]) { oval(g, x, y, rx, ry); if (line) stroke(g, p.line, LINE * 2); else { g.fillStyle = p.body; g.fill(); } }
      if (r.puff) for (const q of [-1, 1]) { oval(g, X * (.1 * f + .78 * q), Y * .4, X * .36 * r.puff, Y * .42 * r.puff); if (line) stroke(g, p.line, LINE * 2); else { g.fillStyle = p.body; g.fill(); } }
    }
    if (flame) { g.save(); g.translate(nx + nrx * .55, ny + nry * .3); g.rotate(-r.ht - r.lean); flame(g); g.restore(); }
    face(g, d, p, r);
    if (cap && !hat) shellCap(g, d, p);
    if (hat) { g.save(); g.translate(-X * .04, -Y * .93); g.rotate(-.06); g.scale(d.u, d.u); HAT[hat](g, t); g.restore(); if (cap) shellCrumb(g, d, p); }
    g.restore();
  }
  // under a hat the newborn keeps a smaller bit, slipped to the back of the head
  const shellCrumb = (g, d, p) => { const X = d.hrx, Y = d.hry; g.beginPath(); g.moveTo(-X * 1.06, -Y * .42); g.quadraticCurveTo(-X * 1.02, -Y * .86, -X * .6, -Y * .9); g.lineTo(-X * .62, -Y * .62); g.lineTo(-X * .8, -Y * .6); g.lineTo(-X * .82, -Y * .34); g.closePath(); paint(g, SHELL, p.line, LINE * .8); };

  // the whole dragon from a rig
  function dragon(g, d, p, r, hat, t, flame) {
    const back = r.bx - r.brx * .55, top = r.by - r.bry * .45;
    g.translate(r.x, -r.lift); g.scale(r.sx, r.sy); if (r.lean) { g.translate(0, -d.bry); g.rotate(r.lean); g.translate(0, d.bry); }
    if (!r.tail.front && !r.tucked) tail(g, d, p, r);
    if (!r.tucked) wing(g, d, p, back + d.brx * .5, top - 1, [r.wing[0] + .22, r.wing[1], r.wing[2]], true);
    if (r.arms) arm(g, d, p, r.bx + r.brx * .62, r.by - r.bry * .42, r.arms[1]);
    foot(g, d, p, r.feet[1]);
    // torso and neck, then the belly
    const nx = r.hx - d.hrx * .12, ny = r.hy + d.hry * .35;
    g.save(); g.translate(r.bx, r.by); g.scale(r.brx / r.bry, 1); hull(g, 0, 0, r.bry, (nx - r.bx) * r.bry / r.brx, ny - r.by, d.neck); g.restore(); paint(g, p.body, p.line);
    const q = r.belly; if (q !== null) { oval(g, r.bx + r.brx * (.1 + .24 * q), r.by + r.bry * .12, r.brx * .56, r.bry * .74, -.06); g.fillStyle = p.belly; g.fill(); }
    if (d.age > 1.4 && q !== null) { g.beginPath(); for (let i = -1; i < 2; i++) { const y = r.by + r.bry * (.1 + i * .34), w = r.brx * (.4 - abs(i) * .1), x = r.bx + r.brx * (.1 + .24 * q); g.moveTo(x - w, y); g.quadraticCurveTo(x, y + 1.6, x + w, y); } stroke(g, 'rgba(190,130,80,.45)', 1.1); }
    if (p === LOOKS.night) for (const [a, b, c] of [[-.62, .1, .8], [-.5, -.5, .6], [-.3, .62, .6]]) dot(g, r.bx + r.brx * a, r.by + r.bry * b, c * d.u, c * d.u, 0, p.spot);
    foot(g, d, p, r.feet[0]);
    if (!r.tucked) wing(g, d, p, back - d.brx * .05, top + d.bry * .12, r.wing, false);
    if (r.tail.front) tail(g, d, p, r);
    const near = () => arm(g, d, p, r.bx + r.brx * r.sh[0], r.by + r.bry * r.sh[1], r.arms[0]); if (r.arms && !r.armTop) near();
    head(g, d, p, r, hat, t, flame);
    if (r.arms && r.armTop) near();
  }

  /* ---- hats: 0,0 is the top of the head, the brim is about 16 wide ---- */
  const poly = (g, pts) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(x, y); g.closePath(); };
  const star = (g, x, y, r, fill) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, q = i % 2 ? r * .45 : r; g.lineTo(x + cos(a) * q, y + sin(a) * q); } g.closePath(); g.fillStyle = fill; g.fill(); };
  const HAT = {
    crown(g) {
      poly(g, [[-7.6, 1.6], [-8.6, -7.4], [-4.2, -3.6], [0, -9.6], [4.2, -3.6], [8.6, -7.4], [7.6, 1.6], [0, 3]]); paint(g, '#ffd23f', '#7d4a12');
      g.beginPath(); g.moveTo(-7.2, -.8); g.quadraticCurveTo(0, 1, 7.2, -.8); stroke(g, '#f09a2a', 1.3); dot(g, 0, -2.6, 1.7, 2, 0, '#f2495c'); for (const q of [-1, 1]) dot(g, q * 4.9, -1.9, 1.1, 1.3, 0, '#3fb4e8');
    },
    party(g) {
      g.beginPath(); g.moveTo(-6.6, 1.4); g.lineTo(.6, -15); g.lineTo(6.8, 1.4); g.quadraticCurveTo(0, 4, -6.6, 1.4); g.closePath(); paint(g, '#ff6f91', '#7a2347');
      poly(g, [[-4.9, -2.6], [-2.9, -7], [3.6, -7.2], [5.3, -2.6]]); g.fillStyle = '#ffe066'; g.fill(); dot(g, .4, -4.8, 1.2, 1.2, 0, '#4db6e8'); dot(g, .5, -10, 1, 1, 0, '#ffffff'); dot(g, -2.6, .2, 1, 1, 0, '#ffffff'); dot(g, 2.8, .2, 1, 1, 0, '#ffffff');
      oval(g, .6, -15.6, 2.7); paint(g, '#ffffff', '#7a2347', 1.5);
    },
    wizard(g) {
      oval(g, 0, .8, 12, 3.5); paint(g, '#5a4fc4', '#241d5e'); g.beginPath(); g.moveTo(-7.2, 0); g.quadraticCurveTo(-4.4, -9, -1.5, -14); g.quadraticCurveTo(-4.5, -17.5, -9.6, -16); g.quadraticCurveTo(-2.5, -22.5, 3, -14.5); g.quadraticCurveTo(5.4, -8, 7.2, 0); g.quadraticCurveTo(0, 2.6, -7.2, 0); g.closePath(); paint(g, '#7468e0', '#241d5e');
      g.beginPath(); g.moveTo(-6.7, -1.3); g.quadraticCurveTo(0, 1, 6.7, -1.3); stroke(g, '#ffd34d', 2.1); star(g, .8, -7.4, 3, '#ffe26b'); dot(g, -2.7, -4.2, .8, .8, 0, '#ffe26b');
    },
    beanie(g) {
      g.beginPath(); g.moveTo(-9, 1); g.bezierCurveTo(-9.6, -13, 9.6, -13, 9, 1); g.closePath(); paint(g, '#e8505b', '#6b1e33');
      g.beginPath(); g.moveTo(-3.2, -8.6); g.quadraticCurveTo(-4.4, -4, -4.2, 0); g.moveTo(3.2, -8.6); g.quadraticCurveTo(4.4, -4, 4.2, 0); stroke(g, '#ffffff', 2);
      g.beginPath(); g.moveTo(-9.6, -1.6); g.quadraticCurveTo(0, .6, 9.6, -1.6); g.lineTo(9.8, 2); g.quadraticCurveTo(0, 4.4, -9.8, 2); g.closePath(); paint(g, '#fff3e4', '#6b1e33', 1.7); oval(g, 0, -10.9, 3.5, 3.3); paint(g, '#fff3e4', '#6b1e33', 1.7);
    },
    propeller(g, t) {
      g.beginPath(); g.moveTo(-8.6, 1.6); g.bezierCurveTo(-9, -10, 9, -10, 8.6, 1.6); g.quadraticCurveTo(0, 3.8, -8.6, 1.6); g.closePath(); paint(g, '#4aa8f0', '#1d3f73');
      g.beginPath(); g.moveTo(0, -7); g.quadraticCurveTo(-5, -4, -4.3, 2.3); g.quadraticCurveTo(0, 3, 4.3, 2.3); g.quadraticCurveTo(5, -4, 0, -7); g.fillStyle = '#ffd84d'; g.fill(); g.beginPath(); g.moveTo(4.6, 1.8); g.quadraticCurveTo(12.6, .2, 13, 3); g.quadraticCurveTo(9, 4.6, 4.6, 3.6); g.closePath(); paint(g, '#f2585e', '#1d3f73', 1.6);
      g.beginPath(); g.moveTo(0, -7); g.lineTo(0, -11); stroke(g, '#1d3f73', 2.2); const w = cos(t * 15) * 9.5; for (const q of [-1, 1]) { oval(g, q * w * .52, -11.4, abs(w) * .5 + .8, 1.9); paint(g, q > 0 ? '#f2585e' : '#ffd84d', '#1d3f73', 1.4); } dot(g, 0, -11.4, 1.5, 1.5, 0, '#1d3f73');
    },
    pirate(g) {
      g.beginPath(); g.moveTo(-13.4, -1.6); g.quadraticCurveTo(-9.5, -4, -6.6, -9); g.quadraticCurveTo(0, -14, 6.6, -9); g.quadraticCurveTo(9.5, -4, 13.4, -1.6); g.quadraticCurveTo(11, 3.6, 6, 2); g.quadraticCurveTo(0, .4, -6, 2); g.quadraticCurveTo(-11, 3.6, -13.4, -1.6); g.closePath(); paint(g, '#3c3a5c', '#17152c');
      g.beginPath(); g.moveTo(-11.8, -1); g.quadraticCurveTo(-8, 1.2, -5.4, .3); g.quadraticCurveTo(0, -1.4, 5.4, .3); g.quadraticCurveTo(8, 1.2, 11.8, -1); stroke(g, '#ffd34d', 1.5);
      dot(g, 0, -6.3, 2.9, 2.6, 0, '#ffffff'); g.fillStyle = '#ffffff'; g.fillRect(-1.5, -4.6, 3, 2); dot(g, -1.1, -6.2, .75, .85, 0, '#3c3a5c'); dot(g, 1.1, -6.2, .75, .85, 0, '#3c3a5c');
    },
    flowers(g) {
      g.translate(0, -1.3);
      g.beginPath(); g.moveTo(-9.4, 2); g.quadraticCurveTo(0, -4, 9.4, 2); stroke(g, '#2f6b3c', 4.4); g.beginPath(); g.moveTo(-9.4, 2); g.quadraticCurveTo(0, -4, 9.4, 2); stroke(g, '#62b455', 2);
      for (const [x, y, c, m] of [[-8, .6, '#ffffff', '#f7b32b'], [8, .6, '#ffe06b', '#f0813a'], [0, -2.4, '#ff8fb4', '#fff1a8']]) { for (const line of [1, 0]) for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - PI / 2; oval(g, x + cos(a) * 2.5, y + sin(a) * 2.5, 1.9); if (line) stroke(g, '#6b2f52', 2.6); else { g.fillStyle = c; g.fill(); } } dot(g, x, y, 1.6, 1.6, 0, m); }
    },
    pot(g) {
      g.beginPath(); g.moveTo(8, -3); g.lineTo(16.5, -6.4); g.lineCap = 'round'; stroke(g, '#2b3246', 5); g.beginPath(); g.moveTo(10, -3.8); g.lineTo(16.4, -6.4); stroke(g, '#c9794a', 2.2);
      g.beginPath(); g.moveTo(-8.4, 0); g.lineTo(-7.6, -8.4); g.quadraticCurveTo(0, -11, 7.6, -8.4); g.lineTo(8.4, 0); g.closePath(); paint(g, '#8fa3bd', '#2b3246'); g.beginPath(); g.moveTo(-5, -7); g.lineTo(-5.6, -2.6); stroke(g, '#dbe6f2', 2);
      g.beginPath(); g.moveTo(-9.6, -1.6); g.quadraticCurveTo(0, .6, 9.6, -1.6); g.lineTo(9.6, 1.4); g.quadraticCurveTo(0, 3.6, -9.6, 1.4); g.closePath(); paint(g, '#b4c5da', '#2b3246', 1.6);
    }
  };
  const HATS = Object.keys(HAT);

  /* ---- poses: each one bends the resting rig ---- */
  const DEG = PI / 180;
  const rest = d => ({
    x: 0, lift: 0, sx: 1, sy: 1, lean: 0, bx: -1.2 * d.u - d.age * .8, by: -d.bry - 1.6, brx: d.brx, bry: d.bry, belly: 1,
    hx: d.hx, hy: d.hy, ht: 0, hs: 1, turn: 1, droop: 0, puff: 0,
    eye: 'open', open: 1, big: 1, pupil: 1, px: .35, py: .1, brow: 0, mouth: 'smile', gape: 1,
    feet: [[d.brx * .2 - .6, 0], [d.brx * .2 + d.foot * 1.15, -.8]], arms: [[72 * DEG, .9], [48 * DEG, .8]], armTop: false, sh: [-.1, -.4],
    wing: [(54 + d.age * 2) * DEG, .18 + d.age * .05], tail: { x: -d.brx * .72, y: -d.bry * .56, a: 181 * DEG, bend: 54 * DEG, len: 1, w: 1, wave: 0, ph: 0, front: false }
  });
  // a tail laid round the front of the body, along the floor
  const wrapped = (d, x, len) => ({ x, y: -(d.tail * len * .45 + 2.6 + d.age * .9), a: 75 * DEG, bend: -95 * DEG, len, w: 1, wave: 0, ph: 0, front: true });
  // eyelids: a blink every few seconds, now and then a double one
  const blink = t => { const q = wrap(t + 1.3, 3.4), two = wrap(t + 1.3, 10.2) > 6.8; const shut = a => 1 - bump(q, a, a + .17, .06); return min(shut(0), two ? shut(.26) : 1); };

  const POSE = {
    idle(r, d, t) {
      const b = sin(t * 2.5), q = wrap(t, 9.5), back = bump(q, 2.6, 4.5, .28), up = bump(q, 6.2, 7.9, .3), shrug = bump(q, 8.3, 9, .2);
      r.sy = 1 + b * .016; r.sx = 1 - b * .012; r.hy += b * .35 - up * .6 * d.u; r.ht = -up * .13 + back * .05 + sin(t * 1.25) * .02;
      r.turn = 1 - back * 1.75; r.px = .35 - back * .85 + up * .1; r.py = .1 - up * .85; r.open = blink(t);
      r.wing[0] += b * .05 + shrug * (.35 + .25 * sin(t * 30)); r.wing[1] += shrug * .4; r.tail.bend += sin(t * 1.7) * .3; r.tail.wave = .14; r.tail.ph = t * 2.2; r.arms[0][0] += b * .05;
    },
    walk(r, d, t) {
      const w = t * (23 - d.age * 3), s = sin(w), n = d.foot * 1.35, step = (q, x) => [x + cos(q) * n, -max(0, -sin(q)) * d.foot * .95, max(0, -sin(q)) * .35 * (cos(q) > 0 ? -1 : 1)], up = abs(cos(w));
      r.feet = [step(w, r.bx + 1.4), step(w + PI, r.bx + 1.4)]; r.lift = up * 1.3 * d.u; r.sy = 1 + (up - .5) * .05; r.sx = 1 - (up - .5) * .04; r.lean = .07 + s * .035;
      r.hx += 1.2 * d.u; r.hy += sin(w * 2 - .9) * .55 * d.u; r.ht = .02 - s * .05; r.px = .5; r.open = blink(t); r.belly = 1.05;
      r.arms = [[(74 + s * 38) * DEG, .95], [(52 - s * 38) * DEG, .9]]; r.wing[0] += .12 + sin(w * 2) * .13; r.wing[1] += .12; r.tail.a += .1; r.tail.bend += sin(w) * .35; r.tail.wave = .25; r.tail.ph = w;
    },
    sleep(r, d, t) {
      const b = sin(t * 1.5), low = d.bry * .8; r.bx = -d.brx * .85; r.brx = d.brx * 1.3; r.bry = low * (1 + b * .035); r.by = -r.bry - .6;
      r.hx = d.brx * .78 + d.age * 1.1; r.hy = -d.hry * .92 - 1.2 - b * .25; r.ht = .1; r.eye = 'shut'; r.mouth = 'flat'; r.droop = .25; r.turn = .9; r.belly = null;
      r.feet = [[r.bx - d.brx * .35, 0], [r.bx - d.brx * .1, 0]]; r.arms = null; r.wing = [(24 + b * 2) * DEG, .15];
      r.tail = { ...r.tail, x: r.bx - r.brx * .7, y: -2.9 - d.age * .9, a: 180 * DEG, bend: (34 + b * 5) * DEG, len: .9 };
    },
    eat(r, d, t, k) {
      const reach = bump(k, -.2, .26, .2), bite = span(k, .2, .3), chew = span(k, .3, .84), done = ease(span(k, .84, .94)), c = sin(chew * PI * 6) * (1 - done);
      r.ht = reach * .16 - done * .1; r.hx += reach * 1.6 * d.u; r.hy += reach * 1 * d.u + c * .6 * d.u; r.hs = 1 + c * .035; r.sy = 1 + done * .03;
      if (k < .24) { r.mouth = 'o'; r.gape = 1.5; r.py = .7; r.px = .6; } else if (!done) { r.mouth = 'flat'; r.eye = 'joy'; r.puff = min(1, bite) * (1 + c * .12); } else { r.mouth = 'laugh'; r.eye = 'joy'; }
      r.armTop = true; r.sh = [.15, lerp(.02, -.4, done)]; const a = lerp(-16 - reach * 16, 62, done) * DEG; r.arms = [[a + c * .1, lerp(1.25, .9, done)], [a - .1 - c * .1, 1.05]]; r.wing[0] += done * .5; r.wing[1] += done * .4; r.tail.bend += c * .25 + done * .3; r.tail.wave = .2; r.tail.ph = k * 14;
    },
    flame(r, d, t) {
      const b = sin(t * 31) * .5; r.lean = -.1; r.x = -1.2 * d.u + b * .25; r.ht = .06; r.hx += .6 * d.u; r.eye = 'open'; r.open = .82; r.px = .75; r.brow = -1; r.mouth = 'o'; r.gape = 1.45;
      r.feet = [[r.feet[0][0] - 2 * d.u, 0], [r.feet[1][0] + .8 * d.u, 0]]; r.arms = [[118 * DEG, 1], [100 * DEG, .9]]; r.wing = [(58 + b * 8) * DEG, .75]; r.tail.bend += .45 + b * .12; r.tail.wave = .18; r.tail.ph = t * 9; r.sy = 1 + b * .012;
    },
    scared(r, d, t) {
      const q = sin(t * 47) * .45; r.x = q; r.sy = .9; r.sx = 1.05; r.lean = -.05; r.hx -= 1.6 * d.u; r.hy += 2.6 * d.u; r.ht = -.06 + q * .03; r.droop = .8; r.turn = .55;
      r.big = 1.16; r.pupil = .5; r.px = .2 + sin(t * 2.1) * .45; r.py = .05; r.mouth = 'wobble'; r.brow = .9; r.armTop = true; r.sh = [.05, .5 - d.age * .16]; r.arms = [[(-4 - d.age * 4) * DEG, 1], [-34 * DEG, .9]];
      r.feet = [[r.feet[0][0] + 1, 0, .1], [r.feet[1][0] - 1.4, 0, -.1]]; r.wing = [(-18 + q * 8) * DEG, 0]; r.tail = { ...wrapped(d, r.bx - r.brx * .8, .86), wave: .1, ph: t * 40 };
    },
    happy(r, d, t) {
      const q = wrap(t, .62) / .62, air = span(q, .16, .9), up = sin(air * PI), land = bump(q, -.1, .17, .09) + bump(q, .9, 1.1, .08), f = sin(t * 27);
      r.lift = up * 10.5 * d.u; r.sy = 1 + up * .07 - land * .1; r.sx = 1 - up * .05 + land * .08; r.ht = -.07 + sin(t * TAU / 1.24) * .1; r.eye = 'joy'; r.mouth = 'laugh'; r.turn = .72;
      r.armTop = true; r.sh = [-.72, -.35]; r.arms = [[(-128 + f * 10) * DEG, 1.5], [(-12 - f * 12) * DEG, 2.2]]; r.feet = [[r.feet[0][0] - 1.5 * up, -up * 1, up * .5], [r.feet[1][0] + 1.2 * up, -up * 1.4, -up * .5]];
      r.wing = [(34 + f * 34) * DEG, .95, 1.2]; r.tail.bend += .5 * sin(t * TAU / .62); r.tail.wave = .3; r.tail.ph = t * 16;
    },
    fly(r, d, t) {
      const w = t * (25 - d.age * 4.4), f = sin(w), b = -cos(w); r.lift = (3.4 + b * 1.1) * d.u; r.lean = .62; r.hy += 2.6 * d.u - b * .4; r.hx += 1.5 * d.u; r.ht = -.56; r.px = .6; r.py = -.15; r.open = blink(t); r.mouth = d.age < 1.5 ? 'o' : 'laugh'; r.gape = .85;
      r.feet = [[r.bx - d.brx * .3, 1.6 + b * .5, 1.1], [r.bx + d.brx * .42, 1.2 - b * .5, 1.1]]; r.arms = [[(12 - f * 8) * DEG, 1], [(-6 + f * 8) * DEG, 1.1]];
      r.wing = [(58 + f * 46) * DEG, 1, 1.45 - d.age * .1]; r.tail = { ...r.tail, a: 152 * DEG, bend: (30 - f * 16) * DEG, wave: .22, ph: w * .7 };
    },
    point(r, d, t) {
      const q = wrap(t, 1.5), j = bump(q, .05, .4, .14) + bump(q, .5, .85, .14); r.lean = .05 + j * .05; r.hy -= .6 * d.u; r.hx -= .8 * d.u; r.ht = -.06 + j * .03; r.px = .85; r.py = .15; r.open = blink(t); r.mouth = 'laugh'; r.point = 1;
      r.armTop = true; r.sh = [.2, .36 - d.age * .1]; r.arms = [[(-4 - j * 5) * DEG, 2.3 + j * .5], [130 * DEG, .8]]; r.feet[1][0] += 1.2 * d.u; r.wing[0] += .18 + j * .18; r.wing[1] += .3; r.tail.bend += .25 + j * .3; r.tail.wave = .15; r.tail.ph = t * 5;
    }
  };

  /* ---- effects that belong to a pose ---- */
  // fire from 0,0 to the right, about 60 long
  const fire = (len, t) => g => {
    const w1 = sin(t * 21), w2 = sin(t * 27 + 1), w3 = sin(t * 17 + 2);
    const tongue = (l, h, c, line) => {
      g.beginPath(); g.moveTo(-1, -1.6); g.bezierCurveTo(l * .2, -h * .5, l * .34, -h * (1.05 + w1 * .1), l * .62, -h * (.95 + w2 * .12)); g.quadraticCurveTo(l * .72, -h * .8, l * (.9 + w3 * .03), -h * (.86 + w1 * .14)); g.quadraticCurveTo(l * .84, -h * .4, l * (1 + w2 * .03), -h * .08 + w3 * 1.4);
      g.quadraticCurveTo(l * .84, h * .2, l * (.88 - w3 * .03), h * (.74 + w2 * .12)); g.quadraticCurveTo(l * .7, h * .62, l * .58, h * (.92 + w3 * .1)); g.bezierCurveTo(l * .34, h * (1 - w2 * .1), l * .2, h * .5, -1, 1.6); g.closePath(); paint(g, c, line, 1.6);
    };
    tongue(len, 10.5, '#ff7a33', '#a8321f'); tongue(len * .78, 7.2, '#ffc23d'); tongue(len * .5, 4.2, '#fff6c2');
    for (let i = 0; i < 4; i++) { const u = wrap(t * 1.9 + i * .27, 1), q = (1 - u) * 1.9; dot(g, len * (.55 + u * .55), (i % 2 ? 1 : -1) * (5 + u * 8) - u * 4, q, q, 0, '#ffd257'); }
  };
  const zed = (g, x, y, s, line, m) => { g.lineCap = g.lineJoin = 'round'; for (const [c, w] of [[line, 3.4], ['#ffffff', 1.5]]) { g.beginPath(); g.moveTo(x - s * m, y - s); g.lineTo(x + s * m, y - s); g.lineTo(x - s * m, y + s); g.lineTo(x + s * m, y + s); stroke(g, c, w); } };
  const drop = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y - s * 1.7); g.quadraticCurveTo(x + s * 1.3, y, x + s * .75, y + s * .5); g.quadraticCurveTo(x, y + s * 1.2, x - s * .75, y + s * .5); g.quadraticCurveTo(x - s * 1.3, y, x, y - s * 1.7); g.closePath(); paint(g, '#a8e4ff', '#2a6ea8', 1.1); };

  /* ---- balloon: one taut ball with a face ---- */
  function balloon(g, d, p, hat, t, slack) {
    const R = 17.5 * d.u + d.age * 2.2, q = sin(t * 2.3), w = slack * sin(t * 24) * .07, sx = 1 + q * .012 + w, sy = 1 - q * .012 - w - slack * .06, cy = -R * sy - 5.8, kick = t * 9;
    g.rotate(sin(t * 1.4) * .05);
    // the tail is the string
    const r = { tail: { x: -R * .3, y: cy + R * .9, a: 112 * DEG, bend: (-34 + sin(t * 1.7) * 16) * DEG, len: 1.5 - d.age * .24, w: .24, tip: .72, wave: .8, ph: t * 3.4 } }; tail(g, d, p, r);
    const buzz = sin(t * 34); wing(g, { ...d, wing: min(d.wing, 20) }, p, -R * .72, cy - R * .42, [(26 + buzz * 24) * DEG, .9], false);
    for (const i of [1, 0]) foot(g, d, p, [(i ? 6.4 : -3.4) * d.u + cos(kick + i * PI) * 1.8 * d.u, sin(kick + i * PI) * 1.5 * d.u, .25 * sin(kick + i * PI)]);
    horn(g, d, p, R * .44 * sx, cy - R * .84 * sy, .46, d.horn); horn(g, d, p, -R * .4 * sx, cy - R * .86 * sy, -.46, d.horn);
    arm(g, d, p, R * .88, cy + R * .22, [(10 + sin(kick) * 24) * DEG, .7]);
    oval(g, 0, cy, R * sx, R * sy); paint(g, p.body, p.line); oval(g, R * .16, cy + R * .42, R * .62, R * .5); g.fillStyle = p.belly; g.fill();
    dot(g, -R * .52, cy - R * .52, R * .2, R * .11, -.8, 'rgba(255,255,255,.75)'); dot(g, -R * .74, cy - R * .2, R * .07, R * .07, 0, 'rgba(255,255,255,.75)');
    arm(g, d, p, -R * .62, cy + R * .34, [(150 - sin(kick) * 24) * DEG, .6]);
    g.save(); g.translate(R * .2, cy - R * .2); g.scale(1.12, 1.12); face(g, d, p, { turn: .55, px: .15 + q * .15, py: -.35, big: 1.06, pupil: .84, open: blink(t), eye: 'open', mouth: 'o', gape: .72, puff: 1 }); g.restore();
    const top = { u: d.u * 1.05 }; g.translate(0, cy - R * sy * .97); if (hat) { g.scale(top.u, top.u); HAT[hat](g, t); } else if (d.age < .5) { g.translate(0, d.hry * .98); shellCap(g, d, p); }
  }

  /* ---- egg and hatching ---- */
  const ZIG = [[-1, .5], [-.62, -2.4], [-.3, 1.8], [.04, -2.2], [.36, 2], [.68, -1.8], [1, .5]];
  // part 0 the whole egg, 1 the upper half, 2 the lower half, 3 and 4 the lower half in two pieces; 0,0 is the bottom
  function shell(g, d, p, part) {
    const X = d.egg, Y = X * 1.2, pt = a => [X * cos(a) * (1 + .1 * sin(a)), -Y + Y * sin(a) * (sin(a) < 0 ? 1.08 : 1)], mid = -Y * .98, from = [0, PI, 0, PI / 2, 0][part], to = [TAU, TAU, PI, PI, PI / 2][part];
    g.beginPath(); for (let i = 0; i <= 32; i++) g.lineTo(...pt(lerp(from, to, i / 32)));
    const zig = part === 1 ? [...ZIG].reverse() : part === 2 ? ZIG : part === 3 ? ZIG.slice(0, 4) : part === 4 ? ZIG.slice(3) : []; for (const [u, v] of zig) g.lineTo(X * u, mid + v); g.closePath(); paint(g, SHELL, p.line);
    const spots = [[1, -.42, -1.45, .2], [1, .2, -1.66, .17], [1, .5, -1.28, .16], [2, -.62, -.62, .19], [2, -.14, -.34, .24], [2, .38, -.68, .2], [2, .6, -.32, .12], [1, -.06, -1.22, .11]];
    spots.forEach(([half, u, v, s], i) => { if (!part || half === min(part, 2) && (part < 3 || (part === 3) === u < 0)) dot(g, X * u, Y * v, X * s, X * s * .9, 0, i % 3 === 1 ? p.horn : p.spot); });
    if (part < 2) dot(g, -X * .42, -Y * 1.68, X * .13, X * .2, .6, 'rgba(255,255,255,.95)');
  }
  const eggHat = (g, d, hat, t) => { const Y = d.egg * 1.2; g.translate(0, -Y * 2.01); const q = d.egg / 13.5; g.scale(q, q); HAT[hat](g, t); };
  function egg(g, d, p, hat, t) {
    const q = wrap(t, 3.2), a = bump(q, .2, 1.1, .25) + bump(q, 1.75, 2.35, .15) * 1.25, w = sin(t * 15) * .2 * a, hop = max(0, sin(span(q, 2.45, 2.75) * PI)) * 3.4, land = bump(q, 2.72, 2.94, .1);
    g.translate(w * d.egg * .8, -hop); g.rotate(w); g.scale(1 + land * .06, 1 - land * .08); shell(g, d, p, 0); if (hat) eggHat(g, d, hat, t);
  }
  function hatch(g, d, p, hat, t, k, still) {
    const X = d.egg, Y = X * 1.2, pop = span(k, .36, .46), open = k >= .36;
    if (!open) { // the cracks run round the egg
      const c = span(k, .02, .32), w = still ? 0 : sin(k * 120) * (.05 + .13 * c); g.save(); g.translate(w * X * .8, 0); g.rotate(w); shell(g, d, p, 0);
      const n = c * 6, mid = -Y * .98; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(X * ZIG[3][0], mid + ZIG[3][1]); g.lineTo(X * .1, mid - 2.2 - c * 4); if (c > .5) g.lineTo(-X * .08, mid - 7.5);
      for (const s of [1, -1]) { g.moveTo(X * ZIG[3][0], mid + ZIG[3][1]); for (let i = 1; i <= 3; i++) { const q = clamp(n / 2 + .6 - i + 1); if (q > 0) { const A = ZIG[3 + s * (i - 1)], B = ZIG[3 + s * i]; g.lineTo(X * lerp(A[0], B[0], q), mid + lerp(A[1], B[1], q)); } } } stroke(g, p.line, 1.8);
      if (hat) eggHat(g, d, hat, t); g.restore(); return;
    }
    const out = ease(span(k, .74, .92)), look = span(k, .5, .74), e = sized(lerp(min(d.age, .8), d.age, out)), r = rest(e), sit = (out - 1) * (Y * 1.46 + r.hy), jump = sin(pop * PI) * 5;
    // flying halves fade at the very end, so the next pose can follow
    const a = g.globalAlpha, fadeOut = still ? 1 : 1 - span(k, .92, 1);
    const upper = () => { const u = still ? 1 : span(k, .36, .86), h = sin(PI * min(1, u * 1.02)) * 36; g.save(); g.globalAlpha = a * fadeOut; g.translate(-X * 2.9 * u, -h); g.translate(0, -Y * lerp(1, .48, u)); g.rotate(-u * 3.55); g.translate(0, Y * lerp(1, 1.5, u)); shell(g, d, p, 1); g.restore(); };
    if (out < 1) { oval(g, 0, -Y * .98, X * .98, 3.4); paint(g, INSIDE, p.line); }
    r.lift = -sit + jump; r.sy = 1 + sin(pop * PI) * .12 - bump(k, .46, .56, .05) * .07; r.sx = 2 - r.sy; r.hx *= lerp(.3, 1, out); r.bx *= lerp(.2, 1, out); r.turn = still ? .6 : look <= 0 || look >= 1 ? lerp(.2, 1, out) : lerp(.2, sin(look * TAU) * 1, bump(look, 0, 1, .2)); r.px = r.turn * .7;
    r.py = -.15; r.pupil = lerp(1.12, 1, out); r.big = 1.08; r.mouth = k > .78 ? 'laugh' : 'o'; r.gape = .8; r.open = still ? 1 : 1 - bump(k, .6, .67, .03); r.wing[0] += sin(k * 90) * .4 * (1 - out); r.tail.len = .2 + .8 * out; if (out < .5) r.arms = null; r.tucked = k < .74;
    g.save(); if (k < .74) { g.beginPath(); g.rect(-60, -120, 120, 120 - Y * .5); g.clip(); } dragon(g, e, p, r, hat, t); g.restore();
    g.globalAlpha = a * fadeOut;
    if (k < .74) shell(g, d, p, 2); else for (const s of [-1, 1]) { const u = span(k, .74, .95), e = 1 - (1 - u) * (1 - u); g.save(); g.translate(s * (X * .2 + X * 1.15 * e), -sin(u * PI) * 7 - X * .76 * e); g.rotate(s * 1.35 * e); g.translate(-s * X * .2, Y * .1 * e); shell(g, d, p, s < 0 ? 3 : 4); g.restore(); }
    g.globalAlpha = a; upper();
    if (k > .44 && k < .74) for (const s of [-1, 1]) { oval(g, s * X * .52, -Y * .98 - 1.2, 2.5, 2, s * .2); paint(g, p.limb, p.line, 1.5); } // paws on the rim
    if (!still && k < .62) for (let i = 0; i < 6; i++) { const u = span(k, .36, .62), q = -PI * (.12 + i * .152), l = X * (1.25 + u * 1.3), s = 2.3 * (1 - u); g.beginPath(); g.moveTo(cos(q) * l - s, -Y + sin(q) * l + s); g.lineTo(cos(q) * l + s, -Y + sin(q) * l + s * .6); g.lineTo(cos(q) * l, -Y + sin(q) * l - s); g.closePath(); paint(g, SHELL, p.line, 1); }
  }

  /* ---- the one public picture ---- */
  const CALM = { idle: 1, walk: .05, sleep: 0, eat: 0, flame: .35, balloon: 1, scared: 1.5, happy: .31, fly: .07, point: .25, egg: 0, hatch: 0 }; // reduced motion: the moment each pose is held at
  function draw(g, o) {
    let { x = 0, y = 0, s = 1, face: dir = 1, pose = 'idle', t = 0, k = 0, age = 1, skin = 'mint', hat = null, still = false } = o || {};
    if (!POSES.includes(pose)) pose = 'idle'; if (!SKINS.includes(skin)) skin = 'mint'; if (!HATS.includes(hat)) hat = null;
    k = clamp(+k || 0); t = still ? CALM[pose] : +t || 0;
    const d = sized(clamp(+age || 0, 0, 3)), p = LOOKS[skin]; d.dir = dir < 0 ? -1 : 1;
    g.save();
    try {
      g.translate(x, y); g.scale(s * (dir < 0 ? -1 : 1), s); g.lineJoin = g.lineCap = 'round';
      if (pose === 'egg') egg(g, d, p, hat, t);
      else if (pose === 'hatch') hatch(g, d, p, hat, t, still ? (k < .36 ? .3 : .6) : k, still);
      else if (pose === 'balloon') balloon(g, d, p, hat, t, still || !k ? 0 : 1 - span(k, 0, .16));
      else {
        const r = rest(d); POSE[pose](r, d, t, still ? .5 : k);
        const after = AFTER[pose]; dragon(g, d, p, r, hat, t, pose === 'flame' ? fire(60 * (still || !k ? 1 : .35 + .65 * ease(k / .14)), t) : null); if (after) after(g, d, p, r, t, still ? .5 : k, still);
      }
    } finally { g.restore(); }
  }
  // small things drawn over the finished dragon, in its own space
  const AFTER = {
    point(g, d, p, r) { const [a, l] = r.arms[0], n = d.arm * l, x = r.bx + r.brx * r.sh[0] + cos(a) * n, y = r.by + r.bry * r.sh[1] + sin(a) * n, w = 1.15 + d.age * .25; hull(g, x + cos(a) * w, y + sin(a) * w - w * .3, w, x + cos(a) * (w * 3.6), y + sin(a) * w * 3.6 - w * .5, w * .8); paint(g, p.limb, p.line, 1.5); oval(g, x, y, 2.9 + d.age * .5, 2.6 + d.age * .45); paint(g, p.limb, p.line, 1.5); },
    sleep(g, d, p, r, t, k, still) {
      oval(g, r.hx - d.hrx * .42, -1.7 * d.u, 3.6 * d.u, 1.9 * d.u); paint(g, p.limb, p.line, 1.5);
      const q = still ? .6 : .5 - .5 * cos(wrap(t, 4.19) * 1.5), X = r.hx + d.hrx * (d.nose * .9 + .5), b = (1.2 + q * 3.6) * d.u; oval(g, X + b * .7, r.hy + d.hry * .3 - b * .5, b); paint(g, 'rgba(214,244,255,.85)', '#4a86ad', .9); dot(g, X + b * .4, r.hy + d.hry * .3 - b * .9, b * .25, b * .25, 0, '#ffffff');
      for (let i = 0; i < 2; i++) { const u = still ? .28 + i * .5 : wrap(t * .36 + i * .5, 1), s = sin(u * PI) * (1.6 + u * 1.6) * d.u; if (s > .5) zed(g, r.hx + d.hrx * .7 + u * 9 * d.u + sin(u * 7) * 1.6, r.hy - d.hry * .9 - 3 - u * 15 * d.u, s, p.line, d.dir); } // the letters stay readable when Pip faces left
    },
    eat(g, d, p, r, t, k) {
      if (k < .27) { const q = ease(span(k, 0, .2)), s = (1 - span(k, .2, .27)) * 3.3 * d.u, X = r.hx + d.hrx * lerp(1.02, .86, q), Y = r.hy + d.hry * lerp(1.3, .66, q); oval(g, X, Y, s); paint(g, '#ffe27a', '#8a5a1c', 1.5); dot(g, X - s * .3, Y - s * .35, s * .3, s * .3, 0, '#ffffff'); }
      if (k > .22 && k < .8) for (let i = 0; i < 4; i++) { const u = wrap(span(k, .22, .8) * 3 + i * .29, 1), s = 1.3 * (1 - u * .6) * d.u; dot(g, r.hx + d.hrx * .98 + (i - 1) * 2.8 * u * d.u, r.hy + d.hry * 1.02 - sin(u * PI) * 2 + u * u * 15 * d.u, s, s, 0, i % 2 ? '#ffe7a3' : '#f2a94e'); }
    },
    scared(g, d, p, r, t, k, still) { const u = still ? .3 : wrap(t * 1.3, 1); drop(g, r.hx - d.hrx * 1.02 - u * 2.4, r.hy - d.hry * .7 + u * 5, 2.2 * d.u * (1 - u * .5)); }
  };
  return { POSES, SKINS, HATS, draw };
})();
