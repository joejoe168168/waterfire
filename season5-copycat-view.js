'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: pictures and sounds of the Copycat, room 45 (rules: season5-copycat.js, the cat: BossArt).
     thought     while it naps: whom it copies next, a flame for Jay, a drop for Jac
     clock       six lights round the cat go out one by one before it sets off
     trail       its next six seconds as a row of little flames or drops, and a ring where it will land
     plates      a paw on the floor and a chandelier above: bright when they work this time, grey and shut when not
     stars       one for every hit, on the front of the stage
   Reads the level and never changes it. Reduced motion: no leaps, no shake, the ring and the trail stay. Low quality: a dot every half second.
   ========================================================================= */
{
  const D = S5Devices, C = COPYCAT, { ink, pen, disc, line, star, calm, clock, puffs, chips } = D, INK = '#2b1f3d', TAU = Math.PI * 2, fx = Render.fx, tone = (...a) => Audio.tone(...a);
  const LOOK = { fire: { c: '#ff9a3c', light: '#ffe3a6' }, water: { c: '#4fb8f5', light: '#d8f6ff' } }, ROPE = 6.4 * T;
  const news = new WeakMap(), note = (o, name) => news.set(o, { ...news.get(o), [name]: Render.t }), since = (o, name) => { const at = news.get(o)?.[name]; return at === undefined ? 99 : Render.t - at; };
  const tune = (notes, every = .1, len = .18, kind = 'triangle', v = .12) => notes.forEach((f, i) => f && tone(f, len, kind, v, 0, i * every));
  const heroes = round => round === 3 ? ['fire', 'water'] : [round === 1 ? 'fire' : 'water'];

  /* ---- sounds and words ---- */
  Object.assign(D.say, {
    catNap(x, y, c) { note(c, 'mood'); tone(520, .5, 'sine', .07, -260); },
    catCopy(x, y, c, lv) { note(c, 'mood'); tune([523, 0, 523, 659, 784], .09); const n = Math.min(3, c.hits + 1); UI.toast(['', 'It copies Jay!', 'Now it copies Jac!', 'Two kittens! Both plates together!'][n], 2400); },
    catRing(x, y) { tune([880, 880], .16, .08, 'sine', .08); fx.ring(x, y - 20, '#fff3b0', 70, .6); },
    catHop(x, y) { tone(300, .4, 'triangle', .14, 620); puffs(x, y, 8, '#e9dcff', 0, -30, 6); },
    catLand(x, y, k) { note(k, 'land'); tone(150, .12, 'triangle', .14, -50); tone(880, .1, 'square', .04, 300, .08); puffs(x, y - 3, 8, '#e9dcff', 0, -20, 6); },
    catUhOh(x, y, k) { note(k, 'uhoh'); tone(392, .16, 'square', .07); tone(311, .3, 'square', .07, -30, .2); },
    catShrug(x, y, k) { note(k, 'shrug'); tune([330, 392], .12, .1, 'triangle', .08); },
    catSniff(x, y, k) { if (since(k, 'sniff') < 1.2) return; note(k, 'sniff'); Audio.noise(.08, .07, 0, 2200); setTimeout(() => Audio.noise(.08, .07, 0, 2600), 140); },
    catOuch(x, y) { fx.ring(x, y, '#ff9ad0', 50, .4); tone(620, .2, 'square', .08, -260); },
    catAgain(x, y, c) { note(c, 'again'); tune([520, 390, 520, 660], .1, .12); UI.toast(c.again > 1 ? 'Meow! Once more. Follow your own dots with your eyes!' : 'Meow! Back to the start. Hits and crystals stay yours.', 2600); },
    catFall(x, y, c) { note(c, 'mood'); Audio.noise(.5, .12, 0, 3200); tone(1200, .6, 'sine', .08, -900); },
    catDizzy(x, y, c, lv) { note(c, 'mood'); Fx.shake(7); Audio.noise(.3, .24, 0, 2600); tune([1568, 1319, 1976, 1175, 1760], .05, .35, 'sine', .08); tone(90, .3, 'triangle', .2, -30); for (const q of lv?.catPlates || []) if (q.falls) { chips(q.x, q.y - 30, 14, '#e9dcff', 260); fx.ring(q.x, q.y - 26, '#ffe27a', 90, .5); } },
    catFriend(x, y, c) { note(c, 'mood'); tune([523, 659, 784, 1047, 784, 1047, 1319], .12, .3, 'triangle', .11); fx.sparkle(x, y - 40, '#ffb3d9', 26); fx.ring(x, y - 40, '#ffb3d9', 120, .9); UI.toast('It only wanted to play! Hop on its back.', 3200); },
    catBoing(x, y) { tone(260, .3, 'triangle', .18, 620); tone(880, .2, 'sine', .07, 300, .1); fx.ring(x, y, '#ffb3d9', 46, .3); }
  });
  const word = (text, x, y, size, k = 1) => { ctx.save(); ctx.globalAlpha = clamp(k, 0, 1); ctx.font = `800 ${size}px "Baloo 2", "Trebuchet MS", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = size * .26; ctx.strokeText(text, x, y); ctx.fillStyle = '#fff7e6'; ctx.fillText(text, x, y); ctx.restore(); };

  /* ---- small signs ---- */
  const flame = (x, y, r) => { ctx.moveTo(x, y - r * 1.35); ctx.bezierCurveTo(x + r * .35, y - r * .6, x + r, y - r * .2, x + r * .8, y + r * .45); ctx.bezierCurveTo(x + r * .5, y + r * 1.15, x - r * .5, y + r * 1.15, x - r * .8, y + r * .45); ctx.bezierCurveTo(x - r, y - r * .1, x - r * .35, y - r * .3, x, y - r * 1.35); };
  const drop = (x, y, r) => { ctx.moveTo(x, y - r * 1.35); ctx.quadraticCurveTo(x + r * 1.1, y - r * .1, x + r * .8, y + r * .5); ctx.arc(x, y + r * .3, r * .82, .25, Math.PI - .25); ctx.quadraticCurveTo(x - r * 1.1, y - r * .1, x, y - r * 1.35); };
  const badge = (kind, x, y, r, w = 2.6) => { ink(LOOK[kind].c, () => (kind === 'fire' ? flame : drop)(x, y, r), w); ctx.fillStyle = LOOK[kind].light; ctx.beginPath(); (kind === 'fire' ? flame : drop)(x, y + r * .25, r * .5); ctx.fill(); };
  const paw = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y + r * .28, r * .62, r * .46, 0, 0, TAU); for (const [a, b] of [[-.72, -.3], [-.26, -.66], [.26, -.66], [.72, -.3]]) { ctx.moveTo(x + a * r + r * .22, y + b * r); ctx.arc(x + a * r, y + b * r, r * .22, 0, TAU); } ctx.fill(); };

  /* ---- the trap plates and their chandeliers ---- */
  function plate(c, q) {
    const on = q.ready, beat = on && !calm() ? .5 + .5 * Math.sin(clock() * 5) : .6;
    if (on) { const g = ctx.createLinearGradient(0, q.y - 96, 0, q.y); g.addColorStop(0, 'rgba(255,226,122,0)'); g.addColorStop(1, `rgba(255,226,122,${.28 + .22 * beat})`); ctx.fillStyle = g; ctx.fillRect(q.x - 30, q.y - 96, 60, 96); }
    ink(on ? '#ffcf4a' : '#8f86a8', () => ctx.roundRect(q.x - 31, q.y - 8, 62, 12, 5), 3); line([[q.x - 25, q.y - 5], [q.x + 25, q.y - 5]], on ? '#fff3b0' : '#b9b2cc', 2.4);
    ink(on ? '#fff3cf' : '#a59dbb', () => disc(q.x, q.y + 17, 13), 2.8); paw(q.x, q.y + 17, 11, on ? '#c2452e' : '#6f6688');
    if (on) { const y = q.y - 46 - 6 * beat; ink('#ffe27a', () => { ctx.moveTo(q.x, y + 20); ctx.lineTo(q.x - 13, y); ctx.lineTo(q.x + 13, y); ctx.closePath(); }, 2.8); }
  }
  function chandelier(c, q) {
    const fall = q.down * (ROPE - (c.state === 'dizzy' ? 34 : 62)), y = q.y - ROPE + fall, sway = !calm() && q.falls && c.state === 'fall' && c.t > C.FALL * .7 ? Math.sin(Render.t * 60) * 3 : !calm() && !q.falls ? Math.sin(clock() * 1.1 + q.x) * 2 : 0, x = q.x + sway;
    line([[q.x, T], [x, y - 30]], INK, 6.5); line([[q.x, T], [x, y - 30]], '#d9a24a', 2.6);
    ink('#e9b04f', () => disc(x, y - 30, 7), 2.6);
    for (const s of [-1, 1]) { line([[x, y - 26], [x + s * 36, y - 2]], INK, 6.4); line([[x, y - 26], [x + s * 36, y - 2]], '#ffd88c', 2.8); }
    for (const [dx, l, col] of [[-38, 24, '#a98bf0'], [-19, 32, '#c9adff'], [0, 42, '#8ee6f5'], [19, 32, '#c9adff'], [38, 24, '#a98bf0']]) { ink(col, () => { ctx.moveTo(x + dx - 8, y + 4); ctx.lineTo(x + dx + 8, y + 4); ctx.lineTo(x + dx + 5, y + l * .6); ctx.lineTo(x + dx, y + l); ctx.lineTo(x + dx - 5, y + l * .6); ctx.closePath(); }, 2.4); line([[x + dx - 3, y + 9], [x + dx - 2, y + l * .56]], '#ffffff', 2.2); }
    ink('#f0b257', () => ctx.roundRect(x - 48, y - 7, 96, 13, 6), 3.2); line([[x - 42, y - 3], [x + 42, y - 3]], '#ffe3a6', 2.4);
    for (const dx of [-36, 0, 36]) { ink('#fff3cf', () => ctx.rect(x + dx - 3.5, y - 18, 7, 11), 2); ink('#ffcf4a', () => flame(x + dx, y - 24, 4.6), 1.8); }
  }

  /* ---- where it will go ---- */
  function trail(k) {
    if (!k.tail || k.mode === 'back') return; const play = Math.max(0, k.len - C.DELAY - k.lag), gap = Render.quality ? .2 : .5, q = LOOK[k.kind], flow = calm() ? 0 : (k.len * 1) % gap; let next = k.len - .25 - flow;
    const way = []; for (let n = k.tail, i = 0; n && n.t > play; n = n.prev) if (!(i++ % 4)) way.push([n.x, n.y - 20]); if (way.length > 1) { line(way, 'rgba(43,31,61,.5)', 9); line(way, q.light, 3.4); }
    for (let n = k.tail; n && n.t > play + .1; n = n.prev) {
      if (n.t > next) continue; next -= gap; const near = 1 - (n.t - play) / C.DELAY, r = 5.5 + 3 * near;
      ctx.globalAlpha = .75 + .25 * near; ink(near > .8 ? '#fffbe0' : q.c, () => (k.kind === 'fire' ? flame : drop)(n.x, n.y - 20, r), 2);
    }
    ctx.globalAlpha = 1;
    if (k.mode === 'ring' || k.mode === 'fly') { // it lands here
      const left = clamp(-(k.len - C.DELAY - k.lag) / C.RING, 0, 1), x = k.x0, y = k.y0;
      for (const [c, w] of [[INK, 8], ['#fff3b0', 4]]) { pen(c, w); ctx.beginPath(); ctx.ellipse(x, y - 4, 34, 10, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x, y - 24, 34 + 46 * left, 34 + 46 * left, 0, 0, TAU); ctx.stroke(); }
      ink(q.c, () => { ctx.moveTo(x, y - 62); ctx.lineTo(x - 14, y - 82); ctx.lineTo(x + 14, y - 82); ctx.closePath(); }, 2.8);
    }
  }

  /* ---- the cat ---- */
  const cat = (pose, x, y, s, face, o) => { ctx.save(); try { BossArt.draw(ctx, 'copycat', { t: clock(), still: calm(), pose, x, y, s, face: face < 0 ? -1 : 1, k: 1, hits: 0, as: null, ...o }); } finally { ctx.restore(); } };
  const BIG = 1.55, RUN = 1.12;
  function onStage(lv, c, kinds, k0) { // the big one, before it sets off
    const round = lv.catRound(c), mood = since(c, 'mood'), look = k0?.face ?? 1, hits = c.hits, o = { hits };
    if (c.state === 'nap') {
      const u = clamp((C.NAP - c.t) / C.BACK, 0, 1), from = lv.kittens.find(k => k.live && k.mode === 'back');
      if (u < 1 && from && Math.hypot(from.x0 - c.x, from.y0 - c.y) > 20) for (const k of lv.kittens) { if (k.live && k.mode === 'back') cat('jump', calm() ? c.x : k.x, calm() ? c.y : k.y, lerp(RUN, BIG, u), c.x - k.x0, { ...o, as: k.kind }); }
      else { cat(c.hits === 0 ? 'grin' : 'idle', c.x, c.y, BIG, 1, o); bubble(c, round); }
      return;
    }
    const as = kinds[0], wait = k0 ? C.DELAY - (k0.len - k0.lag) : C.DELAY;
    if (kinds.length === 2) { for (const [i, kind] of kinds.entries()) cat(mood < .9 && !calm() ? 'copy' : 'watch', c.x + (i ? 34 : -34) * Math.min(1, mood * 2), c.y, 1.15, i ? 1 : -1, { ...o, as: kind, was: null, k: clamp(mood / .9, 0, 1) }); }
    else if (mood < .9 && !calm()) cat('copy', c.x, c.y, BIG, look, { ...o, as, was: null, k: mood / .9 });
    else cat(wait < C.RING ? 'warn' : 'watch', c.x, c.y, BIG, look, { ...o, as, k: clamp(1 - (wait - C.FLY) / (C.RING - C.FLY), 0, 1) });
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * .42, x = c.x + Math.cos(a) * 92, y = c.y - 54 + Math.sin(a) * 78, lit = wait > i; ink(lit ? '#ffe27a' : '#5d5470', () => disc(x, y, lit ? 7.5 : 5.5), 2.6); } // six lights, one for each second
  }
  function bubble(c, round) { // it thinks of the one it copies next
    const x = c.x + 78, y = c.y - 128, b = calm() ? 0 : Math.sin(clock() * 2) * 2; ink('#fff7ff', () => disc(c.x + 44, c.y - 92, 5), 2.6); ink('#fff7ff', () => disc(c.x + 53, c.y - 104, 7.5), 2.6);
    ink('#fff7ff', () => ctx.ellipse(x, y + b, round === 3 ? 46 : 32, 27, 0, 0, TAU), 3.2); const list = heroes(round); list.forEach((kind, i) => badge(kind, x + (list.length > 1 ? i * 40 - 20 : 0), y + b + 2, 13));
  }
  function kitten(lv, c, k) {
    const two = lv.catRound(c) === 3, s = two ? 1 : RUN, land = since(k, 'land'), o = { as: k.kind, hits: c.hits }, mood = since(c, 'mood'), q = lv.catPlates[k.plate - 1];
    if (c.state === 'fall') { cat('hit', k.x, k.y, s, k.face, { ...o, k: .99 }); word('Uh-oh!', k.x, k.y - 96, 30); return; }
    if (c.state === 'dizzy') { cat(mood < .55 ? 'trapped' : 'cracked', k.x, k.y, s, k.face, { ...o, k: clamp(mood / .5, 0, 1) }); return; }
    if (k.mode === 'fly') { const u = clamp(1 + (k.len - C.DELAY - k.lag) / C.FLY, 0, 1); cat('jump', k.x, k.y, calm() ? s : lerp(two ? 1.15 : BIG, s, u), k.face, o); return; }
    if (k.wait > 0) { cat('hit', k.x, k.y, s, k.face, { ...o, k: .99 }); word('Uh...', k.x, k.y - 92, 24); return; }
    const pose = land < .3 ? 'land' : k.soft ? 'jump' : !k.ground ? (k.vy < 30 ? 'jump' : 'fall') : Math.abs(k.v) > 30 ? 'run' : since(k, 'sniff') < 1.1 ? 'watch' : since(k, 'shrug') < .8 ? 'grin' : 'idle';
    cat(pose, k.x, k.y, s, k.face, { ...o, k: clamp(land / .3, 0, 1) });
  }
  function stars(lv, c) { for (let i = 0; i < C.ROUNDS; i++) { const x = 16 * T + (i - 1) * 46, y = 11.95 * T, on = c.hits > i; ink(on ? '#ffd65a' : '#3a3152', () => star(x, y, on ? 17 : 14, 5, .48), 3); if (on) { ctx.fillStyle = '#fff6c9'; ctx.beginPath(); star(x - 2, y - 2, 7, 5, .48); ctx.fill(); } } }

  D.back.push(lv => {
    for (const c of lv.copycats || []) {
      stars(lv, c); for (const q of lv.catPlates) { plate(c, q); if (q.falls && c.state === 'dizzy') chandelier(c, q); } // once down it lies round the cat
      const live = lv.kittens.filter(k => k.live); if (c.state === 'copy') for (const k of live) trail(k);
      if (c.state === 'friend') { const u = Math.min(1, c.t / C.BACK), b = c.boing; if (u < 1 && !calm()) for (const k of live) cat('jump', k.x, k.y, 1, c.x - k.x0, { as: k.kind }); else { ctx.save(); ctx.translate(c.x, c.y); ctx.scale(1 + b * .2, 1 - b * .3); cat('happy', 0, 0, 1.15, 1); ctx.restore(); } continue; }
      const sitting = c.state === 'nap' ? live : live.filter(k => k.mode === 'sit' || k.mode === 'ring');
      if (c.state === 'nap' || sitting.length) onStage(lv, c, sitting.length ? sitting.map(k => k.kind) : heroes(lv.catRound(c)), sitting[0]);
      if (c.state !== 'nap') for (const k of live) if (!sitting.includes(k)) kitten(lv, c, k);
    }
  });
  D.front.push(lv => {
    for (const c of lv.copycats || []) { for (const q of lv.catPlates) if (!(q.falls && c.state === 'dizzy')) chandelier(c, q); if (c.held > 0) { ctx.globalAlpha = .7 * c.held / C.AGAIN; ctx.fillStyle = '#efe2ff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; } }
  });
  const glimmers = Level.prototype.glimmers;
  Level.prototype.glimmers = function () {
    const r = glimmers.call(this); if (!this.copycats?.length) return r;
    for (const c of this.copycats) r.push([c.x, c.y - 50, 130, .95]); for (const k of this.kittens) if (k.live) r.push([k.x, k.y - 30, 90, .95]);
    for (const q of this.catPlates) { r.push([q.x, q.y, 74, .9]); r.push([q.x, q.y - ROPE + q.down * (ROPE - 62), 90, .9]); } return r;
  };
  D.sources.push(lv => (lv.copycats || []).filter(c => c.id).map(c => [c.id, { x: c.x, y: c.y - 40 }])); D.users.push(lv => (lv.catPlates || []).filter(q => q.when).map(q => [q.when, { x: q.x, y: q.y }]));
}
