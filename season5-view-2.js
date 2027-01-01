'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: pictures, sparks and sounds for the devices of Realms II to IV.
   Reads the level and never changes it. The finished drawings are S5Art's (season5-scenery-art.js); what has no
   drawing there is drawn here in the same style: one dark outline, flat colours, a light from above, and a shape
   as well as a colour for every state. `S.back` is painted behind the heroes, `S.front` before them.
   Reduced motion holds the decorative clock still; low quality leaves out what only decorates.
   ========================================================================= */
const S5Devices = (() => {
  const TAU = Math.PI * 2, INK = '#2b1f3d', fx = Render.fx;
  const calm = () => motionPreference.matches, clock = () => calm() ? 0 : Render.t;
  const midX = b => b.x + b.w / 2, midY = b => b.y + b.h / 2;
  const kit = () => typeof S5Art === 'undefined' ? null : S5Art.finished || S5Art; // the finished drawings, wherever they are loaded
  const art = (name, o) => { const draw = kit()?.[name]; if (!draw) return; ctx.save(); try { draw(ctx, o); } finally { ctx.restore(); } };
  const pen = (c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; };
  const ink = (fill, path, w = 3) => { ctx.beginPath(); path(); ctx.fillStyle = fill; ctx.fill(); pen(INK, w); ctx.stroke(); };
  const disc = (x, y, r) => { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); };
  const line = (pts, c, w) => { pen(c, w); ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); };
  const star = (x, y, r, n = 5, k = .45) => { for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; i ? ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : ctx.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); };
  const puffs = (x, y, n, colour, vx = 0, vy = -20, r = 5) => { if (calm()) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) fx.puff(x + rnd(-10, 10), y + rnd(-5, 5), vx + rnd(-50, 50), vy + rnd(-30, 30), rnd(r * .6, r * 1.3), colour, rnd(.35, .7)); };
  const chips = (x, y, n, colour, speed = 180) => { for (let i = 0; i < n; i++) fx.drop(x, y, rnd(-speed, speed), rnd(-speed * 1.3, -30), rnd(2, 4.5), colour, rnd(.4, .8), 900); };
  const ring = (x, y, c, r, t) => fx.ring(x, y, c, r, t);
  const { tone, noise } = { tone: (...a) => Audio.tone(...a), noise: (...a) => Audio.noise(...a) };

  // Five notes, five shapes, five sizes: nobody needs the colour or a good ear
  const NOTE = [
    { f: 523.25, c: '#ef6f86', p: r => disc(0, 0, r * .82) }, { f: 587.33, c: '#ffb13d', p: r => { ctx.moveTo(0, -r); ctx.lineTo(r, r * .76); ctx.lineTo(-r, r * .76); ctx.closePath(); } },
    { f: 659.25, c: '#ffe27a', p: r => ctx.rect(-r * .76, -r * .76, r * 1.52, r * 1.52) }, { f: 783.99, c: '#47c49a', p: r => star(0, 0, r * 1.1, 5, .46) }, { f: 880, c: '#6fb4ff', p: r => star(0, 0, r * 1.12, 4, .34) }];
  const sign = (n, x, y, r, c) => { ctx.save(); ctx.translate(x, y); ink(c || '#fff7e6', () => NOTE[n - 1].p(r), 2.2); ctx.restore(); };
  const struck = new WeakMap(), ghosts = new WeakMap();

  /* ---- what the rules report ---- */
  const SAY = {
    gustWarn(x, y, g) { noise(.55, .05, 0, 700); tone(g.s ? 300 : 380, .5, 'sine', .05, 160); },
    gust(x, y, g) { noise(Math.min(3, g.last), .1 + .04 * g.force, 0, 1300); tone(210, .4, 'sine', .06, 120); },
    creak() { tone(150, .16, 'sawtooth', .035, 50); },
    thud(x, y) { tone(96, .14, 'triangle', .16, -30); noise(.08, .1, 0, 500); puffs(x, y - 3, 5, '#efe2c8', 0, -10, 4); },
    fling(x, y) { tone(200, .34, 'triangle', .2, 560); noise(.14, .14, 0, 2400); ring(x, y, '#ffe6b0', 48, .35); puffs(x, y, 9, '#efe2c8', 0, -60, 6); Fx.shake(3); },
    bellHit(x, y) { tone(196, .5, 'triangle', .16, -12); noise(.08, .2, 0, 1800); ring(x, y, '#ffe58a', 44, .3); Fx.shake(3); },
    bell(x, y) { [392, 784, 1176, 1568].forEach((f, i) => tone(f, 1.5 - i * .25, 'sine', .15 / (i + 1))); ring(x, y, '#ffe58a', 90, .7); },
    clang(x, y) { tone(262, .35, 'triangle', .13, -30); noise(.05, .14, 0, 2600); chips(x, y, 5, '#ffe58a', 120); },
    clonk(x, y) { tone(170, .12, 'square', .08, -50); ring(x, y, '#ffffff', 30, .25); },
    mill() { tone(120, .5, 'sawtooth', .04, 50); noise(.3, .05, 0, 500); },
    rope(x, y) { noise(.12, .05, 0, 700); tone(130, .12, 'triangle', .05, 30); },
    target(x, y) { [659, 880, 1319].forEach((f, i) => tone(f, .22, 'triangle', .13, 0, i * .06)); ring(x, y, '#ffe27a', 60, .5); fx.sparkle(x, y, '#fff3b0', 14); },
    stormStart() { noise(1.6, .22, 0, 420); tone(70, 1.2, 'sawtooth', .07, 40); Fx.shake(5); },
    stormNear() { noise(.5, .16, 0, 800); tone(110, .4, 'sawtooth', .06, -30); },
    // Realm III
    echoRec(x, y) { tone(880, .09, 'square', .05); tone(880, .09, 'square', .05, 0, .14); ring(x, y - 30, '#ff7d93', 40, .4); },
    echoTick() { tone(1250, .03, 'square', .035); },
    echoPlay(x, y) { [523, 784, 1047].forEach((f, i) => tone(f, .22, 'sine', .11, 60, i * .07)); ring(x, y - 30, '#7ff2dc', 62, .6); fx.sparkle(x, y - 24, '#bffcf0', 12); },
    echoGone(x, y) { tone(784, .3, 'sine', .08, -400); puffs(x, y, 10, '#c9fff2', 0, -40, 6); },
    echoPress() { tone(440, .1, 'triangle', .1, 60); },
    cartBell(x, y) { for (const d of [0, .16, .32]) tone(1175, .12, 'triangle', .12, 0, d); ring(x, y - 26, '#ffd65a', 46, .4); },
    cartCall(x, y) { tone(988, .16, 'triangle', .12); tone(1319, .2, 'triangle', .12, 0, .14); ring(x, y - 20, '#ffd65a', 50, .5); },
    cartGo(x, y) { noise(.3, .12, 0, 700); tone(110, .3, 'sawtooth', .07, 60); puffs(x, y - 4, 6, '#d9cdf0', 0, -10, 4); },
    cartRoll(x, y) { noise(.05, .07, 0, 1700); tone(140, .05, 'square', .03); },
    cartBrake(x, y) { if (Math.random() < (calm() ? .1 : .35)) fx.drop(x, y - 3, rnd(-120, 120), rnd(-160, -40), rnd(1.5, 3.2), '#ffcf4a', rnd(.2, .5), 700); if (Math.random() < .1) noise(.07, .07, 0, 4200); },
    cartFork(x, y) { tone(330, .1, 'square', .06, 120); ring(x, y, '#ffffff', 34, .3); },
    cartBump(x, y) { tone(120, .16, 'square', .09, -40); noise(.1, .14, 0, 900); puffs(x, y - 14, 5, '#d9cdf0', 0, -20, 4); },
    cartStop(x, y) { noise(.18, .12, 0, 1100); tone(196, .18, 'triangle', .1, -50); },
    cartLever(x, y) { Audio.lever(); ring(x, y, '#ffd166', 34, .3); },
    glowWake(x, y, g) { tone(740, .16, 'sine', .05, 120); ring(x, y, '#bff3ff', g.w / 2 + 8, .35); },
    glow(x, y, g) { tone(988, .3, 'sine', .09, 90); tone(1480, .35, 'sine', .05, 0, .05); fx.sparkle(x, y, '#ffe27a', 8); ring(x, y, '#ffe27a', g.w / 2 + 14, .4); },
    glowFade() { for (const d of [0, .3, .6]) tone(740, .07, 'sine', .07, -60, d); },
    glowOut(x, y) { tone(440, .24, 'sine', .07, -220); puffs(x, y, 5, '#8d7bd0', 0, 10, 4); },
    chime(x, y, c) { const f = NOTE[c.note - 1].f; tone(f, .9, 'sine', .17); tone(f * 2, .5, 'sine', .06); tone(f * 3.01, .25, 'sine', .03); struck.set(c, Render.t); ring(x, y - 24, NOTE[c.note - 1].c, 44, .5); },
    song(x, y) { [523, 659, 784, 1047].forEach((f, i) => tone(f, .5, 'triangle', .12, 0, .25 + i * .1)); ring(x, y, '#ffe27a', 90, .8); fx.sparkle(x, y, '#fff3b0', 18); },
    songWrong(x, y) { tone(233, .22, 'triangle', .1, -40, .12); tone(220, .3, 'triangle', .1, -60, .2); ring(x, y, '#9b8bc9', 36, .35); },
    // Realm IV
    beat() { tone(58, .1, 'sine', .07, -14); },
    beatWarn() { for (const d of [0, .2, .4]) tone(660, .06, 'triangle', .07, 0, d); },
    beatTurn() { tone(70, .13, 'sine', .22, -22); tone(60, .16, 'sine', .18, -20, .15); },
    rumble(x, y, s) { noise(1, .12, 0, 220); tone(55, 1, 'sawtooth', .05, 20); Fx.shake(2); for (const q of s.slabs) puffs(q.x + q.w / 2, q.y + q.h, 4, '#f3dcc0', 0, 20, 4); },
    slide(x, y) { noise(.9, .12, 0, 520); tone(82, .5, 'triangle', .1, 30); },
    pourWarn(x, y) { for (const d of [0, .18, .36]) tone(1100 - d * 600, .06, 'sine', .06, -300, d); },
    pour(x, y) { noise(1.1, .1, 0, 1500); ring(x, y + 6, '#9fe3ff', 30, .35); },
    pourStop() { noise(.25, .05, 0, 900); },
    cloud(x, y) { noise(.7, .12, 0, 3400); tone(330, .4, 'sine', .06, 220); puffs(x, y + 8, 12, '#ffffff', 0, -40, 8); },
    cloudThin() { for (const d of [0, .3, .6]) tone(560, .07, 'sine', .06, -90, d); },
    cloudGone(x, y) { noise(.3, .06, 0, 2600); puffs(x, y + 10, 9, '#eaf3fb', 0, -30, 7); },
    inhale(x, y) { noise(.32, .1, 0, 1200); tone(180, .32, 'sine', .07, 190); ring(x, y + 12, '#ffcf8a', 30, .35); },
    takeOff(x, y) { for (const d of [0, .22, .44]) noise(.13, .12, d, 700); tone(262, .35, 'triangle', .12, 260); puffs(x, y, 9, '#f3dcc0', 0, 10, 6); },
    flightEnd(x, y) { tone(392, .35, 'sine', .08, -190); puffs(x, y, 5, '#ffffff', 0, -10, 4); },
    heartTouch(x, y, h) { tone(h.touch & 1 ? 330 : 392, .4, 'sine', .14, 20); ring(x, y, h.touch & 1 ? '#ff9a5c' : '#7fd4ff', 46, .5); },
    heart(x, y) { for (const [f, d] of [[262, 0], [330, .1], [392, .2], [523, .3], [659, .42]]) tone(f, .8, 'sine', .12, 0, d); tone(65, .2, 'sine', .25, -20); tone(62, .2, 'sine', .22, -20, .22); ring(x, y, '#ffd27a', 100, .9); fx.sparkle(x, y, '#ffe6b0', 22); Fx.shake(3); },
    sneezeIn(x, y) { noise(.7, .2, 0, 900); tone(160, .7, 'sawtooth', .07, 420); Fx.shake(3); },
    sneeze(x, y) { noise(1.2, .34, 0, 2400); tone(620, .7, 'sawtooth', .12, -480); ring(x, y, '#ffd65a', 220, .7); Fx.shake(10); },
    landed(x, y) { noise(.1, .12, 0, 700); puffs(x, y, 7, '#f3dcc0', 0, -20, 5); }
  };
  const cue = Level.prototype.cue;
  Level.prototype.cue = function (name, x, y, info) { if (SAY[name]) SAY[name](x, y, info, this); else cue.call(this, name, x, y, info); };

  /* ---- pictures without a finished drawing ---- */
  const plank = (x, y, w, c = '#d29b62') => { ink(c, () => ctx.roundRect(x, y, w, SLAB, 4)); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(x + 4, y + 2.5, w - 8, 2.4); pen('rgba(43,31,61,.35)', 1.6); ctx.beginPath(); for (let q = x + 18; q < x + w - 6; q += 18) { ctx.moveTo(q, y + 5); ctx.lineTo(q, y + SLAB - 2); } ctx.stroke(); };
  function mill(lv, m) {
    let foot = m.y; while (foot < H - T && !lv.solid(Math.floor(m.x / T), Math.floor(foot / T))) foot += T; foot = Math.floor(foot / T) * T;
    if (foot > m.y + 30) { ink('#e7d3ad', () => { ctx.moveTo(m.x - 13, m.y); ctx.lineTo(m.x + 13, m.y); ctx.lineTo(m.x + 27, foot); ctx.lineTo(m.x - 27, foot); ctx.closePath(); }, 3); pen('rgba(122,76,52,.45)', 2.4); ctx.beginPath(); for (let y = m.y + 34; y < foot - 8; y += 34) { const q = 13 + 14 * (y - m.y) / (foot - m.y); ctx.moveTo(m.x - q + 3, y); ctx.lineTo(m.x + q - 3, y + 12); } ctx.stroke(); }
    m.arms.forEach((d, i) => {
      const x = midX(d), y = d.y + SLAB / 2, a = Math.atan2(y - m.y, x - m.x), r = Math.hypot(x - m.x, y - m.y);
      line([[m.x, m.y], [x, y]], INK, 9); line([[m.x, m.y], [x, y]], '#a8714a', 4.6);
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(a); ink(i % 2 ? '#fff4dc' : '#e9805c', () => { ctx.moveTo(r * .28, 5); ctx.lineTo(r * .84, 5); ctx.quadraticCurveTo(r * .8, 24, r * .84, 30); ctx.lineTo(r * .34, 24); ctx.closePath(); }, 2.6); pen('rgba(43,31,61,.3)', 1.6); ctx.beginPath(); for (const k of [.45, .58, .71]) { ctx.moveTo(r * k, 7); ctx.lineTo(r * k, 24); } ctx.stroke(); ctx.restore();
    });
    for (const d of m.arms) { plank(d.x, d.y, d.w); ink('#6d7f95', () => disc(midX(d), d.y + SLAB / 2, 4.6), 2); }
    ink('#6d7f95', () => disc(m.x, m.y, 15)); ink('#ffd65a', () => star(m.x, m.y, 9.5, 4, .42), 2);
  }
  function sway(lv, s) {
    const n = Math.max(4, Math.round(s.w / 20)), at = u => [s.x + u * s.w, s.y + lv.swayAt(s, (u * s.w - CLIFFS.SWAY.FLAT) / (s.w - 2 * CLIFFS.SWAY.FLAT))];
    for (const q of [0, 1]) { const x = s.x + q * s.w; ink('#a8714a', () => ctx.roundRect(x - 5, s.y - 40, 10, 44, 3)); ink('#ffd65a', () => disc(x, s.y - 41, 5), 2.4); }
    const pts = Array.from({ length: n + 1 }, (_, i) => at(i / n)), rail = pts.map(([x, y], i) => [x, y - 36 + 14 * Math.sin(Math.PI * i / n)]);
    for (const [c, w] of [[INK, 5.4], ['#e8c98a', 2.4]]) { line(rail, c, w); pen(c, w * .7); ctx.beginPath(); for (let i = 1; i < n; i += 2) { ctx.moveTo(...rail[i]); ctx.lineTo(...pts[i]); } ctx.stroke(); }
    for (let i = 0; i < n; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0); ctx.save(); ctx.translate(x0, y0); ctx.rotate(a); ink(i % 2 ? '#d29b62' : '#c08850', () => ctx.roundRect(.8, 0, l - 1.6, 11, 2.5), 2.6); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(3, 2, l - 6, 2); ctx.restore(); }
  }
  function target(t) {
    line([[t.x, t.y], [t.x, t.y + 28]], INK, 8); line([[t.x, t.y], [t.x, t.y + 28]], '#a8714a', 4);
    for (const [r, c] of [[20, '#fff6e2'], [14, '#e9604c'], [8, '#fff6e2']]) ink(t.on ? { 20: '#ffe27a', 14: '#fff6e2', 8: '#ffe27a' }[r] : c, () => disc(t.x, t.y, r), r === 20 ? 3.2 : 1.8);
    if (t.on) ink('#47b06a', () => star(t.x, t.y, 15), 2.6); else ink('#e9604c', () => disc(t.x, t.y, 3.4), 1.4);
  }
  // A wall of weather from the left edge up to x. look: what the sky and its edge are made of
  const STORM = { deep: '#39415f', mid: '#566489', edge: '#8796b8', spark: '#ffe58a', bolt: true }, GOLD = { deep: '#f0923c', mid: '#ffb84d', edge: '#ffe08a', spark: '#ffffff', bolt: false };
  function wall(s, look, k = 1) { // k < 1: it is blowing over
    if (s.x < -T) { if (s.going) { ctx.save(); ctx.translate(14, H / 2); ink(look.edge, () => { ctx.moveTo(14, 0); ctx.lineTo(-4, -13); ctx.lineTo(-4, 13); ctx.closePath(); }); ctx.restore(); } return; }
    const t = calm() ? 0 : s.x / 22, bump = (y, k) => s.x + Math.sin(y / 31 + t * k) * 10 + Math.sin(y / 13 - t * 2) * 4 - 4;
    const body = (dx, k) => { ctx.beginPath(); ctx.moveTo(-20, -20); ctx.lineTo(s.x + dx - 18, -20); for (let y = 0; y <= H + 30; y += 30) { const x = bump(y, k) + dx; ctx.quadraticCurveTo(x + 24, y - 15, x, y); } ctx.lineTo(-20, H + 40); ctx.closePath(); };
    if (k < 1) { ctx.save(); ctx.globalAlpha = k * .8; body(0, 1); ctx.fillStyle = look.edge; ctx.fill(); ctx.restore(); return; }
    ctx.save(); body(0, 1); ctx.globalAlpha = .96; ctx.fillStyle = look.edge; ctx.fill(); ctx.globalAlpha = 1; pen(INK, 5); ctx.stroke();
    body(-20, .8); ctx.fillStyle = look.mid; ctx.fill(); body(-56, .6); ctx.fillStyle = look.deep; ctx.fill();
    const n = Render.quality ? 8 : 4;
    for (let i = 0; i < n; i++) { const y = (i + .5) * H / n, x = bump(y, 1) - 42 - hash(i, 3) * 30; pen('#ffffff', 3); ctx.globalAlpha = .6; ctx.beginPath(); ctx.arc(x, y, 10 + hash(i, 5) * 8, t + i, t + i + 4); ctx.stroke(); }
    ctx.globalAlpha = 1;
    if (look.bolt) for (const y of [H * .2, H * .52, H * .82]) { const x = bump(y, 1) - 16; ink(look.spark, () => { ctx.moveTo(x - 4, y - 24); ctx.lineTo(x + 9, y - 24); ctx.lineTo(x + 2, y - 7); ctx.lineTo(x + 12, y - 7); ctx.lineTo(x - 7, y + 20); ctx.lineTo(x - 2, y); ctx.lineTo(x - 11, y); ctx.closePath(); }, 2.6); }
    else for (const y of [H * .16, H * .38, H * .62, H * .86]) ink(look.spark, () => star(bump(y, 1) - 18, y, 12, 4, .36), 2.4);
    ctx.restore();
  }

  // Taller stones sound lower. The stone leans and shines while it rings.
  function chime(c) {
    const n = NOTE[c.note - 1], k = Math.max(0, 1 - (Render.t - (struck.get(c) ?? -9)) / .7), x = c.x + T / 2, y = c.y + T, h = 46 - c.note * 4, lean = calm() ? 0 : Math.sin(Render.t * 40) * k * .05;
    ink('#6a5596', () => ctx.roundRect(x - 16, y - 7, 32, 9, 3), 2.8); ctx.fillStyle = '#9d88d2'; ctx.fillRect(x - 13, y - 5.4, 26, 2);
    ctx.save(); ctx.translate(x, y - 6); ctx.rotate(lean);
    if (k || c.on) { ctx.globalAlpha = .25 + .4 * k; ctx.fillStyle = n.c; ctx.beginPath(); ctx.ellipse(0, -h / 2, 24 + 8 * k, h * .72, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    ink(n.c, () => { ctx.moveTo(-9, 0); ctx.lineTo(-13, -h * .55); ctx.lineTo(-5, -h); ctx.lineTo(7, -h * .92); ctx.lineTo(13, -h * .5); ctx.lineTo(9, 0); ctx.closePath(); });
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(-10, -h * .55); ctx.lineTo(-4.5, -h * .93); ctx.lineTo(-3, -h * .5); ctx.closePath(); ctx.fill();
    ctx.restore(); sign(c.note, x + 1, y - 7 - h * .44, 7.4, k > .3 ? '#ffffff' : undefined);
  }
  function board(s) {
    const { x, y } = s.board, n = s.notes.length, w = n * 30 + 14, l = x - w / 2;
    ink(s.on ? '#2f7d63' : '#4b3b7e', () => ctx.roundRect(l, y - 23, w, 46, 9), 3.2); pen('rgba(255,255,255,.25)', 2); ctx.beginPath(); for (const d of [-8, 1, 10]) { ctx.moveTo(l + 7, y + d); ctx.lineTo(l + w - 7, y + d); } ctx.stroke();
    s.notes.forEach((q, i) => { const a = l + 22 + i * 30, done = s.on || i < s.k; sign(q, a, y - 3, 9, done ? NOTE[q - 1].c : '#e7deff'); ink(done ? '#ffe27a' : '#2b1f3d', () => disc(a, y + 15, done ? 3.6 : 2.2), 1.6); });
    if (!s.on && s.k < n && (Math.floor(clock() * 2) % 2 || calm())) { const a = l + 22 + s.k * 30; ink('#ffe27a', () => { ctx.moveTo(a - 6, y - 32); ctx.lineTo(a + 6, y - 32); ctx.lineTo(a, y - 25); ctx.closePath(); }, 2); }
  }
  // The double is painted aside with the hero's own art, tinted, and laid down see-through with a bright rim.
  let pad = null;
  function echoBody(level, e) {
    let h = ghosts.get(e); if (!h || h.kind !== e.kind) ghosts.set(e, h = new Player(e.kind, 0, 0));
    const R = 60, px = Math.round(R * 2 * DPR), cx = midX(e), cy = midY(e), dt = Game.paused ? 0 : 1 / 60; pad = pad || document.createElement('canvas'); if (pad.width !== px) pad.width = pad.height = px;
    Object.assign(h, { x: R - h.w / 2, y: R - h.h / 2, vx: e.vx, vy: e.vy, onGround: e.onGround, face: e.face, ghost: true, idle: 0 }); h.animate(dt); h.squash = h.stretch = 0;
    const main = ctx, g = pad.getContext('2d'), solo = Game.solo; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px, px); g.setTransform(DPR, 0, 0, DPR, 0, 0); ctx = g; Game.solo = false;
    try { Render.player(level, h); g.globalCompositeOperation = 'source-atop'; g.fillStyle = e.kind === 'fire' ? 'rgba(255,226,196,.58)' : 'rgba(206,244,255,.58)'; g.fillRect(0, 0, R * 2, R * 2); g.globalCompositeOperation = 'source-over'; } finally { ctx = main; Game.solo = solo; }
    const left = e.tape?.length ? 1 - e.t * 120 / e.tape.length : 1; ctx.globalAlpha = left < .12 ? .4 : .85; ctx.drawImage(pad, cx - R, cy - R, R * 2, R * 2); ctx.globalAlpha = 1;
    for (const [c, w] of [[INK, 6], ['#dffff8', 3]]) { line([[cx - 15, e.y - 1], [cx + 15, e.y - 1]], c, w); pen(c, w * .6); ctx.setLineDash([7, 7]); ctx.beginPath(); ctx.roundRect(cx - 19, e.y - 1, 38, e.h + 2, 13); ctx.stroke(); ctx.setLineDash([]); }
  }

  function pour(p) {
    const { x, y } = p, t = clock(), W2 = HEARTLAND.POUR.W / 2, go = p.len > 0, end = y + p.len;
    if (go) {
      ctx.globalAlpha = .88; ctx.fillStyle = '#4fb3ee'; ctx.fillRect(x - W2, y, W2 * 2, p.len); ctx.globalAlpha = 1; line([[x - W2, y], [x - W2, end]], INK, 3); line([[x + W2, y], [x + W2, end]], INK, 3);
      ctx.save(); ctx.beginPath(); ctx.rect(x - W2 + 1.5, y, W2 * 2 - 3, p.len); ctx.clip(); for (let i = 0; i < 3; i++) { const a = x - 5 + i * 5; for (let q = y - 44 + (t * 260 + i * 17) % 44; q < end; q += 44) line([[a, q], [a, q + 20]], i % 2 ? '#d8f4ff' : '#a8e2ff', 2.6); } ctx.restore();
      if (p.hit) for (let i = 0; i < 4; i++) { const u = calm() ? .5 : (t * 2.6 + i / 4) % 1, a = (i % 2 ? 1 : -1) * (6 + u * 16); ink('#d8f4ff', () => disc(x + a, end - 3 - Math.sin(u * Math.PI) * 12, 3.6 * (1 - u * .5)), 1.6); }
      if (p.steam > 0) for (let i = 0; i < 5; i++) { const u = calm() ? .4 : (t * .9 + i / 5) % 1; ctx.globalAlpha = .8 * (1 - u); ctx.fillStyle = '#ffffff'; ctx.beginPath(); disc(x + Math.sin(i * 2.4 + t) * 26, end - u * 34, 6 + u * 7); ctx.fill(); ctx.globalAlpha = 1; }
    } else if (p.warn > 0) { // a trickle first, and drops that show how far it will reach
      const k = 1 - p.warn / HEARTLAND.POUR.WARN; line([[x, y + 6], [x, y + 6 + p.reach * .25 * k]], INK, 6); line([[x, y + 6], [x, y + 6 + p.reach * .25 * k]], '#7fd0fa', 3); for (let q = y + 40; q < y + p.reach - 6; q += 40) ink('#a8e2ff', () => { ctx.moveTo(x, q - 8); ctx.quadraticCurveTo(x + 8, q + 5, x, q + 6); ctx.quadraticCurveTo(x - 8, q + 5, x, q - 8); ctx.closePath(); }, 1.8);
    }
    ink('#c9743f', () => ctx.roundRect(x - 19, y - 9, 38, 15, 5)); ctx.fillStyle = '#e59a58'; ctx.fillRect(x - 15, y - 6.5, 30, 3.4); ink(go || p.warn ? '#7fd0fa' : '#5d4a66', () => ctx.ellipse(x, y + 5.5, 11, 4.4, 0, 0, TAU), 2.4);
  }
  const heartPath = (x, y, r) => { ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 1.9, y - r * .2, x - r * .95, y - r * 1.35, x, y - r * .45); ctx.bezierCurveTo(x + r * .95, y - r * 1.35, x + r * 1.9, y - r * .2, x, y + r); ctx.closePath(); };
  function heart(h) { // one half waits for each hero: a flame and a drop
    const t = clock(), beat = calm() ? 0 : Math.max(0, Math.sin(t * (h.on ? 7 : 3))) ** 6, x = h.x, y = h.y - 36, r = 25 * (1 + beat * (h.on ? .1 : .04));
    ink('#8a5a4a', () => { ctx.moveTo(x - 24, h.y); ctx.lineTo(x - 13, h.y - 15); ctx.lineTo(x + 13, h.y - 15); ctx.lineTo(x + 24, h.y); ctx.closePath(); }); ctx.fillStyle = '#c48a66'; ctx.fillRect(x - 12, h.y - 13, 24, 3);
    if (h.on) { ctx.fillStyle = 'rgba(255,214,120,.3)'; for (const e of [44, 58]) { ctx.beginPath(); disc(x, y, e + beat * 5); ctx.fill(); } }
    for (const [side, bit, lit, dim] of [[-1, 1, '#ff8a4a', '#8d6470'], [1, 2, '#4fb9f5', '#657092']]) { ctx.save(); ctx.beginPath(); ctx.rect(side < 0 ? x - 70 : x, y - 70, 70, 140); ctx.clip(); ctx.beginPath(); heartPath(x, y, r); ctx.fillStyle = h.on ? '#ff7088' : h.touch & bit ? lit : dim; ctx.fill(); ctx.restore(); }
    ctx.beginPath(); heartPath(x, y, r); pen(INK, 3.4); ctx.stroke(); if (!h.on) line([[x, y - r * .4], [x - 3, y - 4], [x + 3, y + 5], [x, y + r - 3]], INK, 2.4);
    ink('#fff7e6', () => { ctx.moveTo(x - 13, y - 13); ctx.quadraticCurveTo(x - 4, y - 2, x - 13, y + 3); ctx.quadraticCurveTo(x - 22, y - 2, x - 13, y - 13); ctx.closePath(); }, 1.8);
    ink('#fff7e6', () => { ctx.moveTo(x + 13, y - 14); ctx.bezierCurveTo(x + 24, y - 1, x + 18, y + 4, x + 13, y + 4); ctx.bezierCurveTo(x + 8, y + 4, x + 2, y - 1, x + 13, y - 14); ctx.closePath(); }, 1.8);
    if (!h.on && h.touch) { const a = h.touch & 1 ? x + 44 : x - 44; ink('#ffe27a', () => { ctx.moveTo(a, y + 12); ctx.lineTo(a - 8, y); ctx.lineTo(a + 8, y); ctx.closePath(); }, 2.4); } // the other one is still missing here
  }
  function grownPip(level, p) {
    const G = HEARTLAND.GROWN, t = clock(), x = midX(p);
    const pose = p.hatch > 0 ? 'hatch' : p.balloon > 0 ? 'balloon' : p.flame > 0 ? 'flame' : p.breath > 0 || p.munch > 0 ? 'eat' : level.done ? 'happy' : !p.onGround ? 'fly' : p.waiting ? 'scared' : Math.abs(p.vx) > 8 ? 'walk' : 'idle';
    const o = { x, y: p.y + p.h, s: p.breath > 0 ? .86 + .08 * p.breath / G.INHALE : .86, face: p.face < 0 ? -1 : 1, pose, t, k: p.flame > 0 ? Math.min(1, p.flame) : p.breath > 0 ? p.breath / G.INHALE : p.hatch > 0 ? 1 - p.hatch / HOLLOW.PIP.HATCH : 0, age: 3, ...PipLook.on(p) };
    if (p.flame > 0) { const q = level.flameRect(p), f = kit()?.flame || S5Art.flame; if (f) { ctx.save(); f(ctx, { ...q, dir: p.face, k: Math.min(1, p.flame), t }); ctx.restore(); } }
    if (p.onGround) { ctx.save(); ctx.globalAlpha = .22; ctx.fillStyle = '#1c1026'; ctx.beginPath(); ctx.ellipse(x, p.y + p.h, 18, 3.6, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    PipArt.draw(ctx, { ...o, still: motionPreference.matches });
    const k = p.flight > 0 ? p.flight / G.FLY : p.rest > 0 ? 1 - p.rest / G.REST : 0; if (!k && !(p.rest > 0)) return; // time left in the air, or until it is ready again
    const y = p.flight > 0 ? p.y + p.h + 15 : p.y - 16; ctx.beginPath(); disc(x, y, 9); pen(INK, 7); ctx.stroke(); pen('#fff7e6', 3.4); ctx.stroke(); pen(p.flight > 0 ? '#ffb13d' : '#47c49a', 3.4); ctx.beginPath(); ctx.arc(x, y, 9, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
    if (p.rest > 0 && !(p.flight > 0)) { ctx.fillStyle = INK; ctx.fillRect(x - 3.6, y - 3.4, 2.6, 6.8); ctx.fillRect(x + 1, y - 3.4, 2.6, 6.8); }
  }
  const hollowBodies = Render.hollowBodies;
  Render.hollowBodies = function (level) {
    const all = level.pips, big = all.filter(p => p.grown && !p.egg); if (!big.length) return hollowBodies.call(this, level);
    level.pips = all.filter(p => !big.includes(p)); try { hollowBodies.call(this, level); } finally { level.pips = all; }
    for (const p of big) { ctx.save(); grownPip(level, p); ctx.restore(); }
  };
  // Sliding scales are platforms to the rules, but have a picture of their own.
  const platforms = Render.platforms;
  Render.platforms = function (level) {
    const all = level.plats; if (!level.shifts?.length) return platforms.call(this, level);
    level.plats = all.filter(p => !p.slab); try { platforms.call(this, level); } finally { level.plats = all; }
  };

  /* ---- the passes ---- */
  const S = {
    back: [lv => {
      const t = clock();
      // Where winds share a place, a resting one keeps quiet: arrows only for the one that blows, or the first that could.
      const asleep = g => (g.when && !lv.trigger(g.when)) || (g.until && lv.trigger(g.until)) ? 1 : 0, awake = g => g.power > 0 || g.warn ? 0 : 1 + asleep(g);
      for (const [i, g] of lv.gusts.entries()) if (!awake(g) || !lv.gusts.some((o, j) => o !== g && overlap(o, g) && (awake(o) < awake(g) || (awake(o) === awake(g) && j < i)))) art('gust', { x: g.x, y: g.y, w: g.w, h: g.h, dir: g.dir, power: g.power, warn: g.warn, t });
      for (const m of lv.mills) mill(lv, m);
      for (const s of lv.sways) sway(lv, s);
      for (const q of lv.targets) target(q);
      for (const s of lv.seesaws) art('seesaw', { x: s.px, y: s.floor, w: s.half * 2, angle: Math.asin(s.k * CLIFFS.SEESAW.TRAVEL / s.half) });
      for (const b of lv.bells) art('bell', { x: b.x, y: b.y, len: b.len, angle: b.a, ring: b.rings / CLIFFS.BELL.RINGS });
    }, lv => {
      const t = clock();
      for (const c of lv.carts) {
        for (const q of c.tracks) art('rail', { path: q.pts });
        for (const q of c.ends) { const away = Math.hypot(c.x - q.x, c.y - q.y) > 70; line([[q.x, q.y - 4], [q.x, q.y - 30]], INK, 7); line([[q.x, q.y - 4], [q.x, q.y - 30]], '#8296ad', 3); ink(away ? '#ffd65a' : '#8a74cc', () => { ctx.arc(q.x, q.y - 30, 9, Math.PI, 0); ctx.closePath(); }, 2.6); if (away) ink('#fff7e6', () => disc(q.x, q.y - 29, 2.6), 1.6); }
        if (c.when) { const q = c.tracks[1].pts[c.tracks[1].legs.findIndex(l => l.from >= c.fork - .5)] || c.tracks[1].pts[0], on = lv.trigger(c.when), leg = c.tracks[on ? 1 : 0].legs.find(l => l.from >= c.fork - .5); if (leg) { ctx.save(); ctx.translate(q.x, q.y + 14); ctx.rotate(Math.atan2(leg.dy, leg.dx)); ink(on ? '#47c49a' : '#ffd65a', () => { ctx.moveTo(-10, -4); ctx.lineTo(3, -4); ctx.lineTo(3, -9); ctx.lineTo(14, 0); ctx.lineTo(3, 9); ctx.lineTo(3, 4); ctx.lineTo(-10, 4); ctx.closePath(); }, 2.6); ctx.restore(); } }
      }
      for (const g of lv.glows) { art('glow', { x: g.x, y: g.y, w: g.w, h: g.h > SLAB ? g.h : undefined, light: g.kept ? 1 : g.left > 1 ? .3 + .7 * (g.left - 1) / Math.max(.1, g.sec - 1) : g.left * .29 }); }
      for (const s of lv.songs) if (s.board) board(s);
      for (const c of lv.chimes) chime(c);
      for (const e of lv.echoes) art('echo', { x: e.px, y: e.py, k: clamp(e.t / (e.tape?.length ? e.tape.length / 120 : e.sec), 0, 1), state: e.state });
      for (const c of lv.carts) art('cart', { x: c.x, y: c.y, angle: c.angle, speed: c.v * c.dir * c.hx, part: 'back' });
    }, lv => {
      const t = clock();
      for (const b of lv.beats) { art('beat', { x: b.x, y: b.y, w: b.w, h: b.h, on: b.on, warn: b.on ? b.warn : 0, phase: b.phase }); if (!b.on && b.warn) { const k = b.warn; ctx.globalAlpha = .5; ctx.fillStyle = b.phase ? '#a2f0e6' : '#ffc0c4'; ctx.beginPath(); ctx.roundRect(b.x + 5, b.y + b.h - 5 - (b.h - 10) * k, b.w - 10, (b.h - 10) * k, 5); ctx.fill(); ctx.globalAlpha = 1; } } // about to come: it fills up
      for (const s of lv.shifts) for (const q of s.slabs) { const next = s.rumble ? !q.side : q.side, to = next ? { x: q.bx, y: q.by } : { x: q.ax, y: q.ay }, off = Math.hypot(to.x - q.x, to.y - q.y) > 2; art('shift', { x: q.x, y: q.y, w: q.w, h: q.h, shake: calm() ? (s.rumble ? .4 : 0) : s.rumble ? .35 + .65 * s.rumble : q.jam ? .3 : 0, to: off ? to : undefined, realm: Math.min(3, Math.floor((lv.index || 0) / 15)) }); }
      for (const h of lv.hearts) heart(h);
      for (const p of lv.pours) pour(p);
      for (const s of lv.sneezes) if (!s.thrown) { pen(INK, 5.6); ctx.setLineDash([12, 12]); ctx.lineDashOffset = -t * 20; ctx.beginPath(); ctx.moveTo(s.end, 2 * T); ctx.lineTo(s.end, H - T); ctx.stroke(); pen('#ffe08a', 2.6); ctx.stroke(); ctx.setLineDash([]); ink('#ffe08a', () => star(s.end, 2 * T - 6, 13, 5, .46), 2.8); }
      for (const c of lv.clouds) if (c.life > 0) art('cloud', { x: c.deck.x, y: c.deck.y, w: c.w, life: c.life / HEARTLAND.CLOUD.LIFE, t });
    }],
    front: [lv => {
      const t = clock();
      for (const p of lv.pips) if (p.kite > 0 && p.balloon > 0) { const x = midX(p) - p.face * 14, y = p.y + p.h; const tail = Array.from({ length: 6 }, (_, i) => [x - p.face * i * 9, y + 4 + i * 5 + Math.sin(t * 7 - i) * 4]); line(tail, INK, 4.6); line(tail, '#ffd65a', 2); for (const i of [2, 4]) ink(i % 4 ? '#f0728f' : '#49b8ae', () => star(tail[i][0], tail[i][1], 7, 4, .4), 1.8); }
      for (const m of lv.movers) if (m.calm && !m.isPip) { const g = lv.gusts.find(g => g.blow && g.s && midX(m) > g.x && midX(m) < g.x + g.w && midY(m) > g.y && midY(m) < g.y + g.h); if (!g) continue; for (const [c, w] of [[INK, 6], ['#eafcff', 3]]) { pen(c, w); ctx.beginPath(); ctx.arc(midX(m), midY(m), 33, g.s > 0 ? Math.PI - .7 : -.7, g.s > 0 ? Math.PI + .7 : .7); ctx.stroke(); } }
      for (const s of lv.storms) wall(s, STORM);
    }, lv => {
      for (const e of lv.echoes) if (e.live) { ctx.save(); echoBody(lv, e); ctx.restore(); }
      for (const c of lv.carts) {
        art('cart', { x: c.x, y: c.y, angle: c.angle, speed: c.v * c.dir * c.hx, part: 'front' });
        if (c.mode === 'bell' || c.mode === 'halt') { const y = c.y - 66 - (calm() ? 0 : Math.abs(Math.sin(Render.t * 14)) * 3); ink(c.mode === 'bell' ? '#ffd65a' : '#ef6f86', () => disc(c.x, y, 10), 2.8); ctx.fillStyle = INK; if (c.mode === 'halt') { ctx.fillRect(c.x - 4.5, y - 4.5, 3.4, 9); ctx.fillRect(c.x + 1.1, y - 4.5, 3.4, 9); } else { const d = c.call >= 0 ? 0 : 1; ctx.beginPath(); ctx.moveTo(c.x - 3, y - 5); ctx.lineTo(c.x + 5.5, y); ctx.lineTo(c.x - 3, y + 5); ctx.fill(); } }
      }
    }, lv => {
      for (const s of lv.sneezes) { const k = s.thrown ? clamp(1 - (s.x - s.end) / 260, 0, 1) : 1; if (k) wall(s, GOLD, k); if (s.inhale > 0 && !s.thrown && Render.quality) for (let i = 0; i < 9; i++) { const u = calm() ? .5 : (Render.t * 2.2 + i / 9) % 1, y = (i + .5) * H / 9, x = s.end + (1 - u) * 260; line([[x, y], [x + 46 * u, y]], INK, 6); line([[x, y], [x + 46 * u, y]], '#ffe9b0', 3); } }
      for (const r of lv.blows) if (r.hero) { const p = r.hero, x = midX(p), y = midY(p), a = calm() ? 0 : Render.t * 11; for (const [c, w] of [[INK, 6.4], ['#ffd65a', 3.2]]) { pen(c, w); for (const q of [0, Math.PI]) { ctx.beginPath(); ctx.arc(x, y, 34, a + q, a + q + 1.9); ctx.stroke(); } } }
    }]
  };
  // A bridge that holds only one hero wears that hero's colour and sign.
  S.back.push(lv => {
    for (const b of lv.bridges) if (b.elem === 'fire' || b.elem === 'water') {
      const hot = b.elem === 'fire', c = hot ? '#ff8a3c' : '#4fb8f5', on = b.active; ctx.globalAlpha = on ? 1 : .6; if (on) { ctx.fillStyle = c; ctx.globalAlpha = .8; ctx.beginPath(); ctx.roundRect(b.x + 3, b.y + 1, b.w - 6, SLAB - 2, 5); ctx.fill(); ctx.globalAlpha = 1; line([[b.x + 7, b.y + 3.5], [b.x + b.w - 7, b.y + 3.5]], hot ? '#ffe0a8' : '#d8f6ff', 2.2); }
      for (let x = b.x + (b.w % (2 * T) ? b.w / 2 : T); x < b.x + b.w; x += 2 * T) ink(c, () => { const y = b.y + SLAB / 2; ctx.moveTo(x, y - 12); ctx.quadraticCurveTo(x + 10, y - (hot ? 2 : 0), x + 7, y + 5); ctx.quadraticCurveTo(x, y + 13, x - 7, y + 5); ctx.quadraticCurveTo(x - 10, y - (hot ? 2 : 0), x - (hot ? 3 : 0), y - (hot ? 4 : 12)); ctx.closePath(); }, 2.4);
      ctx.globalAlpha = 1;
    }
  });
  const pass = (name, list, before) => { const draw = Render[name]; Render[name] = function (level) { const go = () => { if (level.devices) for (const f of S[list]) { ctx.save(); try { f(level); } finally { ctx.restore(); } } }; if (before) go(); draw.call(this, level); if (!before) go(); }; };
  pass('rings', 'back'); pass('particles', 'front', true);

  // Dark rooms: what gives light besides the heroes, as [x, y, radius, strength]. Asked by lights() in render-plus.js.
  Level.prototype.glimmers = function () {
    const r = []; if (!this.powers) return r;
    for (const p of this.pips) { r.push([midX(p), midY(p), p.flame > 0 ? 130 : 66, .9]); if (p.flame > 0) { const q = this.flameRect(p); r.push([midX(q), midY(q), 90, .95]); } }
    for (const g of this.glows || []) { const k = g.left ? (g.left < 1 && !g.kept && Math.floor(g.left * 8) % 2 ? .5 : .95) : .4; for (let x = T / 2; x < g.w; x += T) r.push([g.x + x, g.y + g.h / 2, g.left ? 84 : 26, k]); }
    for (const b of [...this.buttons, ...this.levers, ...this.timers]) r.push([b.x + T / 2, b.y + T / 2, 34, .7]); for (const b of this.bridges) if (!b.active) r.push([midX(b), b.y + 6, b.w / 2 + 14, .4]);
    for (const b of this.braziers || []) r.push([b.x + T / 2, b.y + T / 2, b.on ? 120 : 24, b.on ? .95 : .5]);
    for (const e of this.echoes || []) { r.push([e.px, e.py - 32, 52, .8]); if (e.live) r.push([midX(e), midY(e), 90, .85]); }
    for (const c of this.carts || []) { r.push([c.x, c.y - 20, 80, .85]); for (const q of c.ends) r.push([q.x, q.y - 26, 30, .6]); }
    for (const c of this.chimes || []) r.push([c.x + T / 2, c.y + 8, 44, .75]); for (const s of this.songs || []) if (s.board) r.push([s.board.x, s.board.y, 40 + s.notes.length * 15, .85]);
    for (const h of this.hearts || []) r.push([h.x, h.y - 34, h.on ? 130 : 56, .9]); for (const b of this.beats || []) if (b.on) r.push([midX(b), midY(b), Math.max(b.w, b.h) / 2 + 22, .6]); for (const c of this.clouds || []) if (c.life > 0) r.push([midX(c.deck), c.deck.y + 10, 70, .7]);
    for (const s of [...(this.storms || []), ...(this.sneezes || [])]) if (s.x > 0) for (let y = 60; y < H; y += 120) r.push([s.x - 10, y, 120, .8]);
    for (const c of this.cracks) r.push([midX(c), midY(c), 26, .4]); for (const g of this.goldenEggs) if (!g.got) r.push([g.x, g.y, 34, .75]); for (const s of this.snacks) if (!s.left) r.push([s.x, s.y, 30, .7]);
    return r;
  };

  // In the darkest mines every floor, wall and pool keeps a thin line of light: a phone in the sun must still show where to stand.
  // A stone that is out still shows its place: gold with a star if a touch will light it, grey and crossed out while its switch is off.
  const unlit = level => {
    for (const g of level.glows) {
      if (g.left) continue; const ready = g.awake, x = midX(g), y = g.y + Math.max(13, g.h) / 2; ctx.save(); ctx.globalAlpha = ready ? .95 : .6;
      for (const [c, w] of [[INK, 6.4], [ready ? '#ffe08a' : '#b9b2cc', 3]]) { pen(c, w); ctx.setLineDash(ready ? [] : [5, 8]); ctx.beginPath(); ctx.roundRect(g.x + 2, g.y + 1, g.w - 4, Math.max(13, g.h - 2), 6); ctx.stroke(); } ctx.setLineDash([]);
      if (ready) ink('#ffe08a', () => star(x, y, 9, 4, .4), 2); else { line([[x - 6, y - 6], [x + 6, y + 6]], '#b9b2cc', 3); line([[x - 6, y + 6], [x + 6, y - 6]], '#b9b2cc', 3); } ctx.restore();
    }
  };
  const edges = { level: null, floor: null, wall: null, pools: {} }, darkness = Render.darkness;
  Render.darkness = function (level) {
    darkness.call(this, level); if (level.glows?.length) unlit(level); if (!level.powers || !(level.dark >= .45)) return;
    if (edges.level !== level) {
      const floor = new Path2D(), wall = new Path2D(), pools = { L: new Path2D(), '~': new Path2D(), G: new Path2D() }, at = (x, y) => level.grid[y]?.[x], stone = (x, y) => x < 0 || y < 0 || x >= COLS || y >= ROWS || at(x, y) === SOLID;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (pools[at(x, y)] && at(x, y - 1) !== at(x, y)) { pools[at(x, y)].moveTo(x * T, y * T + 7); pools[at(x, y)].lineTo(x * T + T, y * T + 7); } if (!stone(x, y)) continue;
        if (!stone(x, y - 1)) { floor.moveTo(x * T, y * T); floor.lineTo(x * T + T, y * T); } if (!stone(x, y + 1)) { wall.moveTo(x * T, y * T + T); wall.lineTo(x * T + T, y * T + T); }
        if (!stone(x - 1, y)) { wall.moveTo(x * T, y * T); wall.lineTo(x * T, y * T + T); } if (!stone(x + 1, y)) { wall.moveTo(x * T + T, y * T); wall.lineTo(x * T + T, y * T + T); }
      }
      Object.assign(edges, { level, floor, wall, pools });
    }
    ctx.save(); ctx.lineCap = 'round'; for (const [path, c, w, a] of [[edges.wall, '#a394e0', 2.4, .5], [edges.floor, '#d6ccff', 3.6, .85], [edges.pools.L, '#ff9a4d', 4, .9], [edges.pools['~'], '#5cc4ff', 4, .9], [edges.pools.G, '#a6e85a', 4, .9]]) { ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(path); } ctx.restore();
  };

  /* ---- H: what each switch moves ---- */
  const at = (x, y) => ({ x, y });
  S.sources = [lv => [...lv.levers, ...lv.buttons, ...lv.timers, ...(lv.braziers || []), ...lv.sensors].map(s => [s.id, at(s.x + T / 2, s.y + T / 2), true]),
    lv => [...lv.cracks.filter(c => c.id).map(c => [c.id, at(midX(c), midY(c)), true]), ...lv.bells.filter(b => b.id).map(b => [b.id, lv.bellMid(b)]), ...lv.targets.filter(q => q.id).map(q => [q.id, at(q.x, q.y)])],
    lv => [...lv.carts.flatMap(c => [[c.far.id, c.ends[1] || c.ends[0]], [c.side.id, c.ends[2]]]).filter(q => q[0] && q[1]), ...lv.songs.map(s => [s.id, s.board || (lv.chimes[0] ? at(lv.chimes[0].x + T / 2, lv.chimes[0].y) : at(W / 2, H / 2))])],
    lv => lv.hearts.filter(h => h.id).map(h => [h.id, at(h.x, h.y - 34)])];
  S.users = [lv => [...lv.gusts.flatMap(g => [[g.when, at(midX(g), midY(g))], [g.until, at(midX(g), midY(g))]]), ...lv.mills.map(m => [m.when, at(m.x, m.y)]), ...lv.storms.map(s => [s.start, at(Math.max(30, s.x), H / 2)])],
    lv => lv.glows.filter(g => g.when).map(g => [g.when, at(midX(g), g.y)]),
    lv => lv.carts.filter(c => c.when).map(c => { const l = c.tracks[1].legs.find(l => l.from >= c.fork - .5); return [c.when, l ? l.a : c.ends[0]]; }),
    lv => [...lv.shifts.filter(s => s.when).flatMap(s => s.slabs.map(q => [s.when, at(midX(q), midY(q))])), ...lv.pours.map(p => [p.when, at(p.x, p.y)]), ...lv.sneezes.map(s => [s.start, at(Math.max(30, s.x), H / 2)])]];
  const connections = Render.connections;
  Render.connections = function (level) {
    connections.call(this, level);
    if (!level.devices || !Game.showConnections || Game.state !== 'play') return;
    const old = [...level.plats, ...level.bridges, ...level.barriers, ...level.fans].filter(p => p.id).map(p => [p.id, at(midX(p), midY(p)), true]), users = [...S.users.flatMap(f => f(level)), ...old].filter(u => u[0]);
    ctx.save(); ctx.lineWidth = 2.5; ctx.setLineDash([4, 7]); ctx.lineDashOffset = -clock() * 15;
    for (const [id, a, known] of S.sources.flatMap(f => f(level))) for (const [want, b, seen] of users) if (!(known && seen) && want.split(/[&|]/).includes(id)) { ctx.strokeStyle = level.trigger(id) ? '#1f7a4a' : '#7a4a1f'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.bezierCurveTo(a.x, a.y - 50, b.x, b.y - 50, b.x, b.y); ctx.stroke(); }
    ctx.restore();
  };
  return Object.assign(S, { say: SAY, art, ink, disc, line, star, pen, puffs, chips, plank, wall, GOLD, clock, calm, kit });
})();
