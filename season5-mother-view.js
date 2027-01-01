'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: pictures and sounds of the mother dragon (rules: season5-mother.js, drawings: BossArt).
     room 51   her dream of the first meadow: Realm I's scenery, hung upside down.
     room 55   her head lies over the cliff, the heroes run to the tip of her nose; "Ah... ah..." in the air.
     room 60   she sleeps in the floor, one more voice and a brighter room for every heart, then she rises;
               after the win everybody flies home over the worlds of Seasons 1 to 4 (MotherFlight, can be skipped).
   Reads the level and never changes it. Reduced motion: calm poses, and one still picture for the flight.
   ========================================================================= */
const MotherFlight = (() => {
  const D = S5Devices, { ink, pen, disc, calm, clock, puffs } = D, TAU = Math.PI * 2, INK = '#2b1f3d', fx = Render.fx;
  const DREAM = 50, NOSE = 54, LAST = 59, ours = level => level?.season === 5, tone = (...a) => Audio.tone(...a);
  const mum = (pose, o) => { ctx.save(); try { BossArt.draw(ctx, 'mother', { t: clock(), still: calm(), ...o, pose }); } finally { ctx.restore(); } };
  const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  // What just happened, by the decorative clock: never part of the rules.
  const news = new WeakMap(), note = (o, name) => news.set(o, { ...news.get(o), [name]: Render.t }), since = (o, name) => { const at = news.get(o)?.[name]; return at === undefined ? 99 : Render.t - at; };

  /* ---- sounds ---- */
  const VOICES = [[392, 330, 294, 330], [330, 262, 247, 262], [523, 494, 392, 494], [196, 131, 147, 131]]; // the lullaby: one more voice for every heart
  const lullaby = n => VOICES.slice(0, n).forEach((v, i) => v.forEach((f, k) => tone(f, .7, i === 3 ? 'triangle' : 'sine', [.11, .07, .05, .09][i], 0, .9 + k * .5)));
  const heart = D.say.heart;
  Object.assign(D.say, {
    ah(x, y, s) { const k = s.going ? 2 : Math.min(2, Math.floor((s.ah || 0) * 3 / s.warn)); note(s, 'ah'); tone(170 + 50 * k, .55 + .15 * k, 'sine', .16, 90 + 50 * k); Audio.noise(.5 + .2 * k, .06 + .03 * k, 0, 700 + 300 * k); },
    puffed(x, y) { puffs(x, y, 16, '#ffe9b0', -60, -40, 11); fx.ring(x, y, '#ffe08a', 54, .4); },
    puffBack(x, y, s) { note(s, 'puff'); Audio.noise(.4, .2, 0, 1600); [520, 390, 520, 660].forEach((f, i) => tone(f, .12, 'triangle', .1, 60, .1 + i * .1)); UI.toast(s.puffs > 1 ? 'Poof! Once more.' : 'Poof! Back to the start. Everything you found stays yours.', 2200); },
    swept(x, y, g) { Audio.gem(g.kind === 'fire'); fx.sparkle(x, y, g.kind === 'fire' ? '#ffb36b' : '#9fe6ff', 12); },
    heart(x, y, h, lv) { heart(x, y, h, lv); if (lv?.mothers?.length) lullaby(lv.hearts.filter(q => q.on).length); },
    eyes(x, y, m) { note(m, 'eyes'); [262, 330, 392, 523, 659].forEach((f, i) => tone(f, 1.1, 'sine', .09, 0, .3 + i * .18)); Fx.shake(3); UI.toast('She opens her eyes!', 2000); flight.ready(); },
    motherWaits(x, y, m) { if (since(m, 'eyes') < 4) UI.toast('Both of you, hop on her back!', 2600); },
    motherReady(x, y) { [392, 523].forEach((f, i) => tone(f, .25, 'sine', .1, 40, i * .14)); fx.ring(x, y, '#ffe27a', 120, .8); },
    motherUp(x, y) { [196, 262, 330, 392, 523, 659, 784].forEach((f, i) => tone(f, .7, 'triangle', .1, 0, i * .12)); Audio.noise(1.6, .12, 0, 500); Fx.shake(6); for (let i = 0; i < 5; i++) puffs(x - 160 + i * 80, y + T, 5, '#ffe6c8', 0, -60, 10); }
  });
  const sneeze = D.say.sneeze;
  D.say.sneeze = (x, y, s, lv) => { sneeze(x, y, s, lv); if (s.warn !== undefined) { note(s, 'choo'); if (!calm()) for (let i = 0; i < 40; i++) fx.puff(x - rnd(0, 40), 9 * T + rnd(-40, 40), rnd(-900, -260), rnd(-220, 160), rnd(6, 16), i % 3 ? '#fff3cf' : '#ffd98a', rnd(.5, 1.1)); } };

  /* ---- words in the air ---- */
  const shout = (text, x, y, size, tilt = 0) => { ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.font = `800 ${size}px "Baloo 2", "Trebuchet MS", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = size * .24; ctx.strokeText(text, 0, 0); ctx.fillStyle = '#fff3cf'; ctx.fillText(text, 0, 0); ctx.restore(); };

  /* ---- room 55: her head, over the cliff on the right ---- */
  function noseRoom(lv, s) {
    const choo = since(s, 'choo'), ah = since(s, 'ah'), breath = s.breath || s.inhale > 0 || (!s.going && s.ah > 0 && ah < .7);
    const pose = s.thrown ? choo < .5 ? 'awake' : 'smile' : breath ? 'peek' : s.ah || s.going ? 'stir' : 'sleep', back = s.thrown && choo < .35 && !calm() ? -26 * (1 - choo / .35) : breath && !calm() ? 9 * Math.min(1, ah * 3) : 0;
    mum(pose, { x: 1118 + back, y: 10 * T + 122, s: 1.5, face: -1, k: pose === 'sleep' ? 0 : .5 });
  }
  function noseWords(s) {
    const choo = since(s, 'choo'), ah = since(s, 'ah'); if (s.thrown) { if (choo < 1.6) shout('CHOO!', 600, 250, calm() ? 96 : 66 + 60 * ease(choo * 5), -.07); return; }
    if (ah < .95) { const k = s.going ? 2 : Math.min(2, Math.floor(s.ah * 3 / s.warn)); ctx.globalAlpha = clamp((.95 - ah) * 4, 0, 1); shout(['Ah...', 'Ah... ah...', 'AAAH...'][k], 800, 238 - (calm() ? 0 : ah * 14), 34 + 9 * k, .05); ctx.globalAlpha = 1; }
    if (s.puff > 0) { ctx.globalAlpha = .75 * s.puff / MOTHER.CHASE.PUFF; ctx.fillStyle = '#fff3d6'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }

  /* ---- room 60: she is the floor ---- */
  function motherRoom(lv, m) {
    const slab = lv.shifts.find(s => s.when === m.id)?.slabs[0], y = slab ? slab.y : m.back.y, up = slab ? clamp((slab.ay - slab.y) / Math.max(1, slab.ay - slab.by), 0, 1) : 0, n = lv.hearts.filter(h => h.on).length / Math.max(1, lv.hearts.length);
    const eyes = since(m, 'eyes'), cx = m.back.x + m.back.w / 2, head = m.state === 0 ? 'sleep' : m.state === 1 ? (eyes < 1 ? 'stir' : 'peek') : lv.done ? 'nuzzle' : m.state === 4 ? 'smile' : 'awake', o = { k: m.state ? 1 : n * .6, face: -1 };
    if (up > 0) { mum(head, { ...o, part: 'tail', x: cx + 190, y: y + 196, s: .62 }); mum(head, { ...o, part: 'body', x: cx, y: y + 196, s: .66 }); for (let i = 0; i < 9; i++) { ctx.globalAlpha = Math.min(1, up * 4); ctx.fillStyle = i % 2 ? '#fff8ee' : '#ffe6dc'; ctx.beginPath(); disc(cx - 236 + i * 62 + (calm() ? 0 : Math.sin(clock() + i) * 5), y + 200 + (i % 3) * 7, 32 + i * 5 % 13); ctx.fill(); } ctx.globalAlpha = 1; } // she lies on a bank of cloud
    else { ctx.save(); ctx.beginPath(); ctx.rect(m.back.x - 8, y - 30, m.back.w + 16, 2 * T + 30); ctx.clip(); mum(head, { ...o, part: 'body', x: cx, y: y + 178, s: .66 }); ctx.restore(); }
    mum(head, { ...o, x: lerp(7.1 * T, 8.2 * T, ease(up)), y: lerp(m.back.y, y + 232, ease(up * 1.5)), s: .74 });
    if (m.state === 2 || m.state === 3) { // a soft glow: here, both of you
      const k = calm() ? .7 : .55 + .25 * Math.sin(clock() * 4), g = ctx.createLinearGradient(0, y - 90, 0, y); g.addColorStop(0, 'rgba(255,226,122,0)'); g.addColorStop(1, `rgba(255,226,122,${k})`); ctx.fillStyle = g; ctx.fillRect(m.back.x, y - 90, m.back.w, 90);
      for (const d of [-1, 1]) { const a = cx + d * 46, b = y - 104 - (calm() ? 0 : Math.abs(Math.sin(clock() * 3)) * 10); ink('#ffe27a', () => { ctx.moveTo(a, b + 24); ctx.lineTo(a - 15, b); ctx.lineTo(a - 6, b); ctx.lineTo(a - 6, b - 18); ctx.lineTo(a + 6, b - 18); ctx.lineTo(a + 6, b); ctx.lineTo(a + 15, b); ctx.closePath(); }, 3); }
    }
  }
  function herBack(lv, m) { // the sliding floor is her back: scales instead of a slab
    const q = lv.shifts.find(s => s.when === m.id)?.slabs[0]; if (!q) return; const { x, y, w, h } = q;
    const coat = ctx.createLinearGradient(0, y, 0, y + h); coat.addColorStop(0, '#ffd59b'); coat.addColorStop(.5, '#f3b27d'); coat.addColorStop(1, '#dd8f72'); ink(coat, () => ctx.roundRect(x, y, w, h, [12, 12, 20, 20]), 4);
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, [12, 12, 20, 20]); ctx.clip(); ctx.fillStyle = 'rgba(255,246,220,.75)'; ctx.fillRect(x, y, w, 5); pen('rgba(173,93,98,.55)', 2.6);
    for (let r = 0; r < 4; r++) for (let i = -1; i < w / 30 + 1; i++) { ctx.beginPath(); ctx.arc(x + i * 30 + (r & 1) * 15, y + 10 + r * 17, 14, .3, 2.84); ctx.stroke(); } ctx.restore();
  }
  // Room 58: one great scale, and the ropes must be plain to see on the bright morning.
  function scale(p) {
    const ends = [[p.a, p.a.ay], [p.b, p.b.ay - p.dy]].map(([q, high]) => ({ q, x: q.x + q.w / 2, top: high - 2.75 * T }));
    D.line(ends.map(e => [e.x, e.top]), INK, 7); D.line(ends.map(e => [e.x, e.top]), '#e9a24a', 3.4);
    for (const { q, x, top } of ends) {
      for (const [c, w] of [[INK, 6.4], ['#ffd88c', 3]]) { D.line([[x, top], [x, q.y - 52]], c, w); D.line([[q.x + 5, q.y], [x, q.y - 52], [q.x + q.w - 5, q.y]], c, w); }
      ink('#f0b257', () => disc(x, top, 13), 3.4); ink('#fff3cf', () => disc(x, top, 4.5), 2.4); ink('#f0a94e', () => ctx.roundRect(q.x - 3, q.y, q.w + 6, 13, 6), 3.4); D.line([[q.x + 5, q.y + 3.5], [q.x + q.w - 5, q.y + 3.5]], '#ffe3a6', 2.6);
    }
  }
  D.back.push(lv => { for (const m of lv.mothers || []) herBack(lv, m); });
  const platforms = Render.platforms;
  Render.platforms = function (level) { platforms.call(this, level); if (ours(level) && level.index >= 45) for (const p of level.pulleys) scale(p); };
  D.back.unshift(lv => { for (const s of lv.sneezes || []) if (s.warn !== undefined) noseRoom(lv, s); for (const m of lv.mothers || []) motherRoom(lv, m); });
  D.front.push(lv => {
    for (const s of lv.sneezes || []) if (s.warn !== undefined) noseWords(s);
    if (lv.mothers?.length && lv.hearts.length) { const dark = 1 - lv.hearts.filter(h => h.on).length / lv.hearts.length; if (dark > 0) { ctx.globalAlpha = .2 * dark; ctx.fillStyle = '#3a2a6e'; ctx.fillRect(0, 0, W, H); } } // brighter with every heart
  });

  /* ---- backdrops ---- */
  const flip = (g, draw) => { g.save(); g.translate(0, H); g.scale(1, -1); try { draw(); } finally { g.restore(); } };
  const own = (level, paint) => { const c = document.createElement('canvas'); c.width = W * DPR; c.height = H * DPR; const g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); paint(g); Render.bgCache = c; Render.bgLevel = level.season + ':' + level.index; Render.bgDef = level.def; Render.sceneKey = null; };
  // Inside the cave on the morning she wakes: no second face behind the one in the room.
  function den(g, warm) {
    const sky = g.createLinearGradient(0, 0, 0, H); [[0, warm ? '#b9b3e6' : '#a9a0da'], [.45, '#f0bccb'], [.78, '#ffd8b0'], [1, '#ffeac6']].forEach(([k, c]) => sky.addColorStop(k, c)); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const sun = g.createRadialGradient(W / 2, 330, 20, W / 2, 330, 560); sun.addColorStop(0, 'rgba(255,248,214,.95)'); sun.addColorStop(.25, 'rgba(255,236,186,.6)'); sun.addColorStop(1, 'rgba(255,236,186,0)'); g.fillStyle = sun; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,250,226,.2)'; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + .1; g.beginPath(); g.moveTo(W / 2, 330); g.lineTo(W / 2 + Math.cos(a) * 1100, 330 + Math.sin(a) * 1100); g.lineTo(W / 2 + Math.cos(a + .17) * 1100, 330 + Math.sin(a + .17) * 1100); g.fill(); }
    for (const [y, a, c] of [[470, 46, '#e9b3c4'], [540, 38, '#f3c3bd'], [610, 30, '#fbd8c2']]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 24) g.lineTo(x, y - Math.sin(x / 150 + y) * a - Math.sin(x / 61 + y * 2) * a * .35); g.lineTo(W, H); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.55)'; for (const [x, y, l] of [[150, 150, 120], [420, 96, 80], [880, 130, 130], [1040, 230, 70], [300, 250, 66]]) { g.beginPath(); g.ellipse(x, y, l, 9, 0, 0, TAU); g.ellipse(x + l * .25, y - 9, l * .55, 9, 0, 0, TAU); g.fill(); }
  }
  const backdrop = Render.backdrop;
  Render.backdrop = function (level) {
    if (!ours(level) || ![DREAM, NOSE, LAST].includes(level.index)) return backdrop.call(this, level);
    if (this.bgLevel === '5:' + level.index && this.bgCache && this.bgDef === level.def) return;
    own(level, level.index === DREAM ? g => flip(g, () => S5Scene.backdrop(g, { realm: 0, hour: .4 })) : g => den(g, level.index === LAST));
  };
  const paintRealm = Render.paintRealm;
  Render.paintRealm = function (g, level) { // the meadow's stone: grass and flowers hang from every ceiling
    if (!ours(level) || level.index !== DREAM) return paintRealm.call(this, g, level);
    const rows = level.grid.map(r => r.map(c => c === SOLID ? '#' : c === '.' ? '.' : '~').join(''));
    for (const d of level.doors) { const y = Math.round(d.y / T), x = Math.round(d.x / T); for (let j = y; j < y + 2; j++) rows[j] = rows[j].slice(0, x) + '~~' + rows[j].slice(x + 2); }
    const stone = (x, y) => level.grid[y]?.[x] === SOLID, floor = (x, y) => !stone(x, y) && y + 1 < ROWS && stone(x, y + 1);
    g.save(); g.beginPath(); for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!floor(x, y)) g.rect(x * T - .4, y * T, T + .8, T + .4); // nothing may bulge over a floor: where the heroes stand must be plain
    g.clip(); flip(g, () => S5Scene.terrain(g, { realm: 0, rows: rows.slice().reverse() })); g.restore();
    for (let y = 1; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (stone(x, y) && !stone(x, y - 1)) { // bare earth on top, with an edge to see
      let n = 1; while (x + n < COLS && stone(x + n, y) && !stone(x + n, y - 1)) n++; g.fillStyle = '#c08a5c'; g.fillRect(x * T, y * T, n * T, 7); g.fillStyle = '#e2b27c'; g.fillRect(x * T, y * T, n * T, 3); g.fillStyle = '#3a2433'; g.fillRect(x * T, y * T - 2.5, n * T, 2.5); x += n - 1; }
    return true;
  };
  for (const name of ['living', 'foreground']) { const was = S5Scene[name]; S5Scene[name] = (g, o) => ours(Game.level) && Game.level.index === DREAM ? flip(g, () => was(g, { ...o, realm: 0 })) : was(g, o); }

  /* ---- the flight home ---- */
  const flight = {
    on: false, t: 0, level: null, worlds: null, LAST_S: 10, STILL_S: 4,
    // One picture of every earlier season, then the meadow where Pip's egg lay: fetched and painted while she wakes.
    ready() {
      if (this.worlds) return;
      this.worlds = [['The Forest Temple', 'forest-temple.webp'], ['The Celestial Sanctum', 's2-sky-sanctum.webp'], ['The Astral Odyssey', 's3-coral-abyss.webp'], ['The Storm Crown', 's4-crown.webp']].map(([name, file]) => { const art = new Image(); art.src = 'assets/' + file; return { name, art }; });
      const c = document.createElement('canvas'); c.width = W; c.height = H; S5Scene.backdrop(c.getContext('2d'), { realm: 0, hour: 1 }); this.worlds.push({ name: 'Hatchling Hollow', art: c });
    },
    // World i at x, as wide as `w` and as high as the room; a picture that is not there yet leaves a plain sky.
    world(i, x, w) {
      const { art } = this.worlds[i], iw = art.naturalWidth ?? art.width, ih = art.naturalHeight ?? art.height; if (!iw) { ctx.fillStyle = '#8fb6cf'; ctx.fillRect(x, 0, w, H); return; }
      const k = Math.min(iw / w, ih / H); ctx.drawImage(art, (iw - w * k) / 2, (ih - H * k) / 2, w * k, H * k, x, 0, w, H);
    },
    start(level) {
      this.ready(); this.on = true; this.t = 0; this.level = level; document.body.classList.add('flying-home');
      if (!this.button) { const b = this.button = document.createElement('button'); b.type = 'button'; b.id = 'skipFlight'; b.textContent = 'Skip ▸'; b.onclick = () => this.end(); $('stage').append(b); const css = document.createElement('style'); css.textContent = 'body.flying-home #game { opacity: 1 !important; filter: none !important; } body.flying-home #ovWin, body.flying-home #hud, body.flying-home #toast, body:not(.flying-home) #skipFlight { visibility: hidden !important; } #skipFlight { position: absolute; right: max(14px, env(safe-area-inset-right)); bottom: max(14px, env(safe-area-inset-bottom)); z-index: 60; min-width: 96px; min-height: 48px; padding: 0 18px; border: 3px solid #2b1f3d; border-radius: 24px; background: #fff3cf; color: #2b1f3d; font: 800 18px "Trebuchet MS", system-ui, sans-serif; cursor: pointer; } #skipFlight:focus-visible { outline: 4px solid #6fb4ff; outline-offset: 2px; }'; document.head.append(css); }
      this.button.focus({ preventScroll: true });
      [[392, 0], [523, .25], [659, .5], [784, .75], [659, 1.25], [784, 1.5], [1047, 1.9], [880, 2.6], [784, 2.9], [659, 3.2], [784, 3.6], [587, 4.3], [659, 4.6], [784, 4.9], [1047, 5.4], [1319, 6.1], [1047, 6.8]].forEach(([f, at]) => tone(f, .5, 'triangle', .09, 0, at));
      clearInterval(this.watch); this.watch = setInterval(() => { if (Game.state !== 'win' || Game.level !== this.level) this.end(); }, 150);
    },
    end() { if (!this.on) return; this.on = false; this.level = null; clearInterval(this.watch); document.body.classList.remove('flying-home'); if (Game.state === 'win') document.querySelector('#ovWin.show button:not([style*="none"])')?.focus({ preventScroll: true }); },
    draw(dt) {
      const still = calm(); this.t += dt; if (this.t > (still ? this.STILL_S : this.LAST_S)) { this.end(); return; }
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const n = this.worlds.length, at = (n - 1) * ease((this.t - .5) / (this.LAST_S - 2.6)), cam = at * W, wide = still ? W / n : W;
      for (let i = 0; i < n; i++) { const x = still ? i * wide : i * W - cam; if (x > -W && x < W) this.world(i, x, wide); }
      for (let i = 1; i < n; i++) { const x = still ? i * wide : i * W - cam; if (x < -260 || x > W + 260) continue; for (let j = 0; j < 11; j++) { ctx.fillStyle = j % 2 ? '#fff8ee' : '#ffe9dd'; ctx.beginPath(); disc(x + Math.sin(j * 2.4) * (still ? 8 : 60), j * H / 10, still ? 36 : 96 + 22 * Math.sin(j * 1.7)); ctx.fill(); } } // a bank of cloud between two worlds
      if (!still) for (let i = 0; i < 7; i++) { const u = (this.t * .55 + i / 7) % 1, y = (i * 97 + 60) % H; pen('rgba(255,255,255,.55)', 4); ctx.beginPath(); ctx.moveTo(W - u * (W + 300), y); ctx.lineTo(W - u * (W + 300) + 130, y); ctx.stroke(); }
      const go = still ? 1 : ease(this.t / 1.4), off = still ? 0 : ease((this.t - this.LAST_S + 1.3) / 1.3);
      BossArt.draw(ctx, 'mother', { pose: 'flying', x: lerp(-360, W / 2, go) + off * 940, y: 500 - off * 150 + (still ? 0 : Math.sin(this.t * 1.7) * 20), s: 1.5, face: 1, t: this.t, still });
      if (still || this.t > this.LAST_S - 3) shout('Everybody flies home!', W / 2, 96, 54); else { ctx.globalAlpha = clamp(1.6 - Math.abs(at - Math.round(at)) * 5, 0, 1); shout(this.worlds[Math.round(at)].name, W / 2, 92, 40); ctx.globalAlpha = 1; }
      if (!still && Math.random() < .2) fx.sparkle(rnd(W * .2, W * .8), rnd(120, 520), '#fff3b0', 3);
    }
  };
  const frame = Render.frame;
  Render.frame = function (level, dt) { if (flight.on && level === flight.level) { this.t += dt; flight.draw(dt); } else frame.call(this, level, dt); };
  const complete = Game.levelComplete;
  Game.levelComplete = function (level) { // the win is saved first; the flight only covers the win screen for a while
    const was = this.state; complete.call(this, level);
    if (was === 'play' && this.state === 'win' && ours(level) && level.index === LAST && !level.custom && !flight.on) flight.start(level);
  };
  addEventListener('keydown', e => { if (!flight.on || e.repeat) return; if (['Enter', 'Space', 'Escape'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); flight.end(); } }, true);
  return flight;
})();
