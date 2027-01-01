'use strict';
/* =========================================================================
   Season 5 — The Last Dragon, room 30: how Baron Bluster looks and sounds. Reads the rules in season5-baron.js
   and never changes them. He himself is BossArt's; here are his three winds, the puffs, the golden tassel and the
   signs that say what comes next. Each sign is a shape as well as a colour, and each mood has a sound of its own.
   ========================================================================= */
{
  const S = S5Devices, C = BLUSTER, { art, ink, disc, line, star, pen, puffs, say, calm, clock } = S, INK = '#2b1f3d', GOLD = '#ffd65a', fx = Render.fx;
  const near = (b, x) => (b.mid + b.side * (x - b.mid)) * T; // tiles as if he were at the right wall, to px
  const tone = (...a) => Audio.tone(...a), noise = (...a) => Audio.noise(...a);
  const span = (b, x0, x1) => { const p = near(b, x0), q = near(b, x1); return { x: Math.min(p, q), w: Math.abs(q - p) }; };
  const PAPER = ['#ff8a5c', '#57bdf0', '#ffd147', '#8fe36b', '#ff9ec0'];
  const confetti = n => { if (!calm()) for (let i = 0; i < n; i++) fx.drop(rnd(W), rnd(-30, 60), rnd(-40, 40), rnd(20, 90), rnd(2.5, 5), PAPER[i % 5], rnd(1.6, 3), 60); };

  /* ---- sounds and sparks ---- */
  const MOOD = {
    boast() { [196, 247, 294, 247, 330].forEach((f, i) => tone(f, .13, 'sawtooth', .06, 20, .5 + i * .13)); },
    breath() { noise(1, .16, 0, 900); tone(180, 1, 'sine', .12, 420); },
    blow(x, y, b) { noise(2.4, .2, 0, 1300); noise(3, .1, 2.2, 1100); tone(150, .6, 'sawtooth', .07, -40); Fx.shake(4); puffs(x - b.side * 70, y, 10, '#ffffff', -b.side * 220, 0, 9); },
    gasp() { [.1, .55, 1].forEach(d => { noise(.22, .09, d, 1500); tone(240, .2, 'sine', .05, -70, d); }); },
    spin(x, y) { [0, .15, .3, .45].forEach((d, i) => tone(420 + i * 90, .16, 'triangle', .12, 260, d)); fx.ring(x, y, GOLD, 90, .5); },
    dizzy(x, y) { [880, 740, 880, 740, 660].forEach((f, i) => tone(f, .18, 'sine', .09, -60, .05 + i * .17)); fx.ring(x, y - 60, '#ffe27a', 60, .5); },
    hit(x, y, b) { [98, 196, 294].forEach((f, i) => tone(f, 1.6 - i * .3, 'triangle', .2 / (i + 1), -4)); tone(330, .4, 'square', .05, -160, .15); fx.ring(x, y, '#ffe58a', 130, .7); fx.sparkle(x, y - 40, '#fff3b0', 20); Fx.shake(9); if (b.hits < C.HITS) UI.toast(b.hits === 1 ? 'BONG! There goes his hat. Two more!' : 'BONG! Half a moustache. One more!', 2200); },
    gone() { for (let i = 0; i < 12; i++) tone(330 - i * 17, .25, 'sawtooth', .075, i % 2 ? 70 : -80, i * .25); noise(3, .12, 0, 700); Fx.shake(5); },
    friend(x, y) { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, .24, 'triangle', .13, 0, i * .12)); confetti(70); fx.ring(x, y, '#ffe27a', 120, .9); UI.toast('The Baron is a friend now! His breeze carries Jac wherever she likes.', 3600); }
  };
  Object.assign(say, {
    baron(x, y, b) { MOOD[b.state]?.(x, y, b); },
    tug(x, y) { tone(700, .12, 'square', .08, 500); noise(.08, .16, 0, 3000); fx.sparkle(x, y, '#fff3b0', 16); },
    puff(x, y, p) { noise(.16, .1, 0, 900); tone(p.high ? 320 : 220, .14, 'sine', .1, -90); },
    puffPop(x, y) { noise(.1, .16, 0, 2000); tone(520, .12, 'sine', .1, -260); puffs(x, y, 9, '#e6dcff', 0, -20, 8); },
    bump(x, y) { tone(190, .22, 'sine', .17, 220); fx.ring(x, y, '#ffffff', 34, .3); }
  });

  /* ---- his winds: one round trip along the floor, up the far wall and back under the ceiling ---- */
  const TABLE = 14; // row
  function winds(b, t) {
    const blow = b.state === 'blow', warn = b.state === 'breath' ? clamp(1 - b.t / C.TIME.breath[0], .05, 1) : 0; if (!blow && !warn) return;
    const k = blow ? clamp((11 - b.t) * 3, 0, 1) * clamp(b.t * 3, 0, 1) : 0, away = b.side > 0 ? 'left' : 'right', back = b.side > 0 ? 'right' : 'left';
    art('gust', { ...span(b, 3, 31), y: (TABLE + 2) * T, h: 2 * T, dir: away, power: k, warn, t });
    if (!blow) return;
    art('gust', { ...span(b, 1, 6.4), y: C.RISE.TOP * T, h: (TABLE - 1) * T, dir: 'up', power: k * .75, t });
    art('gust', { ...span(b, 6.4, C.BACK.X1), y: C.BACK.Y0 * T, h: (C.BACK.Y1 - C.BACK.Y0) * T, dir: back, power: k * .6, t });
  }
  // Loose, it streams out behind him with a bobbing arrow over it; otherwise he sits on it.
  function tassel(b, t) {
    if (!['boast', 'breath', 'blow', 'gasp'].includes(b.state)) return;
    const s = b.side, x = b.x + s * 42, y = b.y - 4, out = b.loose ? 1 : .32, sway = calm() ? 0 : Math.sin(t * 7) * 5 * out, ex = x + s * 78 * out, ey = y + (b.loose ? 4 : 34) + sway;
    for (const [c, w] of [[INK, 9], [GOLD, 4.6]]) { pen(c, w); ctx.beginPath(); ctx.moveTo(x - s * 14, y); ctx.quadraticCurveTo(x + s * 30 * out, y - 16 * out - sway, ex, ey); ctx.stroke(); }
    if (b.loose) { const r = 25 + (calm() ? 0 : Math.sin(t * 6) * 3); ctx.globalAlpha = .5; ctx.fillStyle = '#fff3b0'; ctx.beginPath(); disc(ex + s * 8, ey, r); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(s > 0 ? -Math.PI / 2 + sway * .03 : Math.PI / 2 + sway * .03); const q = b.loose ? 1.15 : .8; ctx.scale(q, q);
    ink('#f2a93b', () => { ctx.moveTo(-6, 2); ctx.lineTo(-12, 28); ctx.lineTo(-6, 25); ctx.lineTo(0, 30); ctx.lineTo(6, 25); ctx.lineTo(12, 28); ctx.lineTo(6, 2); ctx.closePath(); }); ink(GOLD, () => disc(0, 0, 8.5)); ctx.restore();
    if (b.loose) { const ay = ey - 46 - (calm() ? 0 : Math.abs(Math.sin(t * 5)) * 8); ink(GOLD, () => { ctx.moveTo(ex - 7, ay - 18); ctx.lineTo(ex + 7, ay - 18); ctx.lineTo(ex + 7, ay - 4); ctx.lineTo(ex + 15, ay - 4); ctx.lineTo(ex, ay + 12); ctx.lineTo(ex - 15, ay - 4); ctx.lineTo(ex - 7, ay - 4); ctx.closePath(); }); }
  }
  // What he brags about, as a picture: a great big wind. After a hit or two he is less sure.
  function bubble(b, t) {
    const gone = C.TIME.boast[Math.min(2, b.hits)] - b.t; if (gone < .9 && b.hits) return;
    const x = b.x - b.side * 104, y = b.y - 96, k = Math.min(1, b.t * 5); ctx.translate(x, y); ctx.scale(k, k);
    ink('#fff9ec', () => { ctx.roundRect(-46, -31, 92, 62, 22); ctx.moveTo(b.side * 20, 27); ctx.lineTo(b.side * 58, 50); ctx.lineTo(b.side * 36, 18); }); ctx.fillStyle = '#fff9ec'; ctx.beginPath(); ctx.roundRect(-43, -28, 86, 56, 20); ctx.fill();
    for (const [c, w] of [[INK, 8], ['#8fd8f5', 4]]) { pen(c, w); ctx.beginPath(); for (const [v, l] of [[-10, 12], [2, 22], [14, 6]]) { ctx.moveTo(-32, v); ctx.lineTo(l - 8, v); ctx.bezierCurveTo(l + 8, v, l + 8, v - 13, l - 2, v - 11); } ctx.stroke(); }
    ctx.fillStyle = INK; ctx.fillRect(29, -17, 6, 20); ctx.beginPath(); disc(32, 11, 4); ctx.fill();
  }
  function cloud(p, t) {
    const a = Math.min(1, p.age * 4) * (1 - p.fade), r = C.PUFF.R * T * (.6 + .4 * Math.min(1, p.age * 4)), d = p.dir; ctx.translate(p.x, p.y + (calm() ? 0 : Math.sin(t * 6 + p.x * .02) * 1.5)); ctx.globalAlpha = a;
    const parts = [[-.58, .22, .5], [.58, .22, .5], [-.3, -.36, .55], [.34, -.34, .52], [0, .16, .74]];
    ctx.fillStyle = INK; for (const [x, y, q] of parts) { ctx.beginPath(); disc(x * r, y * r, q * r + 3.4); ctx.fill(); } ctx.fillStyle = '#a58be0'; for (const [x, y, q] of parts) { ctx.beginPath(); disc(x * r, y * r, q * r); ctx.fill(); } ctx.fillStyle = '#c9b6f5'; for (const [x, y, q] of parts.slice(2, 4)) { ctx.beginPath(); disc(x * r - 1.5, y * r - 2, q * r * .7); ctx.fill(); }
    for (const q of [-1, 1]) { const x = d * 4 + q * 6.5; ctx.fillStyle = '#fff'; ctx.beginPath(); disc(x, -1, 4.4); ctx.fill(); ctx.fillStyle = INK; ctx.beginPath(); disc(x + d * 1.4, 0, 2.2); ctx.fill(); line([[x - q * 4.5, -4], [x + q * 4.5, -9]], INK, 3); }
    ink('#ff5a6e', () => { ctx.moveTo(d * 4 - 6, 7); ctx.quadraticCurveTo(d * 4, 5, d * 4 + 6, 7); ctx.quadraticCurveTo(d * 4, 15, d * 4 - 6, 7); ctx.closePath(); }, 1.8);
  }
  function body(b, t, lv) {
    const k0 = Math.min(2, b.hits), all = (C.TIME[b.state] || [1])[b.state === 'hit' ? 0 : k0] || 1, gone = all - b.t, o = { x: b.x, y: b.y + C.R * T, s: 1.32, face: -b.side, pose: 'idle', t, k: clamp(gone / all, 0, 1), hits: b.hits, still: calm() };
    let turn = 0, big = 1;
    if (b.state === 'boast') { o.pose = gone < 1.2 && (b.hits || b.fromX !== b.x) ? 'laugh' : 'boast'; if (b.hits === 2 && gone > 1.2) o.pose = 'startled'; }
    else if (b.state === 'breath') { o.pose = 'inhale'; big = 1 + .15 * o.k; }
    else if (b.state === 'blow') { o.pose = 'blow'; o.k = clamp(.12 + .76 * o.k, 0, 1); big = 1 + .1 * b.cheeks; }
    else if (b.state === 'gasp') o.pose = 'startled';
    else if (b.state === 'spin') { const q = gone * 4.3, i = Math.floor(q); o.pose = 'turn'; o.k = q - i; o.face = i % 2 ? b.side : -b.side; turn = calm() ? 0 : Math.sin(gone * 20) * .2; }
    else if (b.state === 'dizzy') o.pose = 'dizzy';
    else if (b.state === 'hit') { o.pose = gone < .6 ? 'ring' : 'hit'; o.k = gone < .6 ? gone / .6 : (gone - .6) / 1; if (gone < .6) o.hits = b.hits - 1; }
    else if (b.state === 'gone') { o.pose = 'startled'; turn = calm() ? 0 : gone * 9; big = 1 - .35 * o.k; }
    else if (b.state === 'friend') o.pose = 'happy';
    ctx.save(); ctx.translate(b.x, b.y); if (turn) ctx.rotate(turn); if (big !== 1) ctx.scale(big, big); ctx.translate(-b.x, -b.y); BossArt.draw(ctx, 'baron', o); ctx.restore();
    if (b.state === 'gone' && !calm() && Render.quality && Math.random() < .5) puffs(b.x, b.y + 30, 1, '#ffffff', 0, 60, 9);
    if (b.state === 'gasp') for (const [i, d] of [-1, 1].entries()) { const u = calm() ? .4 : (t * 1.3 + i * .5) % 1; ctx.globalAlpha = 1 - u; ink('#9fe3ff', () => { const x = b.x + d * (50 + u * 22), y = b.y - 46 + u * 26; ctx.moveTo(x, y - 9); ctx.quadraticCurveTo(x + 8, y + 3, x, y + 6); ctx.quadraticCurveTo(x - 8, y + 3, x, y - 9); ctx.closePath(); }, 2.4); ctx.globalAlpha = 1; }
    if (b.state === 'dizzy' && lv.bells[0]) { // the way the bell has to swing, and how long he stays dizzy
      const bell = lv.bellMid(lv.bells[0]), s = b.side, y = bell.y - 52, last = b.t < 2; if (!last || calm() || Math.floor(t * 6) % 2) {
        for (const [c, w] of [[INK, 9], [GOLD, 4.4]]) { pen(c, w); ctx.beginPath(); ctx.moveTo(bell.x + s * 38, y + 14); ctx.quadraticCurveTo(bell.x + s * 62, y - 10, bell.x + s * 88, y + 10); ctx.stroke(); }
        ink(GOLD, () => { ctx.moveTo(bell.x + s * 100, y + 22); ctx.lineTo(bell.x + s * 80, y + 17); ctx.lineTo(bell.x + s * 95, y + 2); ctx.closePath(); }); }
      const r = 15, x = b.x, cy = b.y + C.R * T + 24; ink('#fff9ec', () => disc(x, cy, r), 3); ctx.fillStyle = last ? '#ef6f86' : GOLD; ctx.beginPath(); ctx.moveTo(x, cy); ctx.arc(x, cy, r - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(b.t / C.TIME.dizzy[k0], 0, 1)); ctx.closePath(); ctx.fill();
    }
  }
  const since = new WeakMap();
  S.back.push(lv => { for (const b of lv.barons) winds(b, clock()); });
  S.front.unshift(lv => {
    const t = clock();
    for (const b of lv.barons) {
      if (b.state === 'friend') { if (!since.has(b)) since.set(b, Render.t); ctx.save(); S5Scene.bunting(ctx, { x0: 9 * T, x1: 22 * T, y: 1.4 * T, t, k: clamp((Render.t - since.get(b)) / 1.2, 0, 1) }); ctx.restore(); if (!lv.done && Math.random() < .1) confetti(2); }
      ctx.save(); tassel(b, t); ctx.restore(); ctx.save(); body(b, t, lv); ctx.restore();
      if (b.state === 'boast') { ctx.save(); bubble(b, t); ctx.restore(); }
    }
    for (const p of lv.puffs) if (p.on) { ctx.save(); cloud(p, t); ctx.restore(); }
  });
  // H: the steps to the doors belong to him
  S.sources.push(lv => lv.barons.map(b => [b.id, { x: b.x, y: b.y }]));
}
