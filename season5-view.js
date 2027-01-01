'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: the glue between the rules and the pictures. It reads the level, calls
   the drawing functions in season5-scenery.js (S5Scene) and Pip's own (PipArt), turns level.cue() into
   sparks and sound, keeps golden eggs in the save, and looks after the heroes' poses.
   ========================================================================= */
{
  const S = 5, TAU = Math.PI * 2;
  const clock = () => motionPreference.matches ? 0 : Render.t;
  const realmOf = level => Math.min(3, Math.floor((level.index || 0) / 15));
  const hourOf = level => (level.index || 0) % 15 / 14; // the light climbs from the first room of a realm to the last
  const midX = b => b.x + b.w / 2, midY = b => b.y + b.h / 2;
  const art = (name, ...args) => { const draw = S5Scene[name]; if (!draw) return; ctx.save(); try { draw.call(S5Scene, ctx, ...args); } finally { ctx.restore(); } };
  const fx = Render.fx;

  /* ---- sound and sparks for everything the rules report ---- */
  const AIR = { fire: '#ff9a3d', water: '#7fd4ff' };
  const puffs = (x, y, n, colour, vx, vy, r = 5) => { for (let i = 0; i < n; i++) fx.puff(x + rnd(-8, 8), y + rnd(-5, 5), vx + rnd(-50, 50), vy + rnd(-30, 30), rnd(r * .6, r * 1.3), colour, rnd(.35, .7)); };
  // Grumble: each mood has its own sound, so both heroes know what comes next without looking
  const dirt = (x, y, n, up) => { for (let i = 0; i < n; i++) fx.drop(x + rnd(-26, 26), y - 4, rnd(-120, 120), rnd(-up, -up * .4), rnd(2.5, 6), i % 3 ? '#a47650' : '#6a452f', rnd(.5, .9), 900); };
  const MOLE = {
    wake() { Audio.tone(110, .4, 'sawtooth', .1, 60); UI.toast('You woke Grumble! Hide behind a cracked stone.', 3000); },
    dig(x, y, m) { dirt(m.mound, m.ground, 10, 220); Audio.noise(.3, .12, 0, 400); },
    rumble(x, y, m) { Audio.noise(.8, .22, 0, 260); [0, .2, .4].forEach(d => Audio.tone(70, .14, 'square', .1, 20, d)); dirt(m.mound, m.ground, 8, 200); Fx.shake(4); },
    pop(x, y) { Audio.tone(140, .25, 'triangle', .2, 260); Audio.noise(.5, .14, .15, 1400); dirt(x, y, 18, 380); Fx.shake(6); },
    charge(x, y, m) { Audio.tone(160, .5, 'sawtooth', .12, 140); puffs(x - m.face * 30, y - 6, 10, '#e6cfa8', -m.face * 120, -10, 9); },
    shake(x, y) { Audio.tone(90, .2, 'square', .13, -30); Fx.shake(5); },
    dizzy(x, y) { [880, 740, 880, 740, 660].forEach((f, i) => Audio.tone(f, .16, 'sine', .09, -60, .1 + i * .15)); fx.ring(x, y - 60, '#ffe27a', 60, .5); Fx.shake(8); },
    giggle(x, y, m) { [520, 660, 520, 700].forEach((f, i) => Audio.tone(f, .09, 'triangle', .13, 80, i * .11)); fx.sparkle(x, y - 70, '#fff3b0', 18); Fx.shake(4); if (m.hats > 0) UI.toast(m.hats > 1 ? 'Hat off! Two more to go.' : 'Hat off! Only the flower pot is left.', 2200); },
    friend(x, y) { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => Audio.tone(f, .24, 'triangle', .13, 0, i * .12)); confetti(70); fx.ring(x, y - 40, '#ffe27a', 120, .9); UI.toast('Grumble wants to be friends! Bounce on him, as high as you like.', 3600); }
  };
  const PAPER = ['#ff8a5c', '#57bdf0', '#ffd147', '#8fe36b', '#ff9ec0'];
  const confetti = n => { if (!motionPreference.matches) for (let i = 0; i < n; i++) fx.drop(rnd(W), rnd(-30, 60), rnd(-40, 40), rnd(20, 90), rnd(2.5, 5), PAPER[i % 5], rnd(1.6, 3), 60); };
  let steam = null; // the last steam hop, drawn for half a second
  const SAY = {
    dash(x, y, p) { Audio.noise(.2, .22, 0, 2600); Audio.tone(300, .2, 'sawtooth', .09, 520); fx.ring(x, y, '#ffe2a0', 34, .25); puffs(x - p.face * 12, y + 8, 9, '#ffb36b', -p.face * 130, 0); Fx.shake(2); },
    glide(x, y) { Audio.tone(520, .3, 'sine', .12, 260); Audio.noise(.25, .06, 0, 900); fx.ring(x, y - 20, '#d3f4ff', 40, .35); },
    glideEnd() { Audio.tone(560, .12, 'sine', .05, -220); },
    glideOut(x, y) { Audio.tone(480, .2, 'sine', .08, -260); fx.ring(x, y - 24, '#ffd1dc', 30, .3); },
    hop(x, y) { Audio.noise(.45, .26, 0, 3200); Audio.tone(210, .4, 'triangle', .18, 620); fx.ring(x, y, '#ffffff', 64, .4); puffs(x, y - 4, 16, '#ffffff', 0, -60, 12); Fx.shake(4); },
    jelly(x, y, m) { const v = clamp(-m.vy / 880, .6, 1); Audio.tone(170 + 190 * v, .28, 'sine', .22, 300 * v); Audio.tone(90, .14, 'triangle', .16, 60); fx.ring(x, y + 4, '#ffd3e4', 46 * v, .35); },
    grab(x, y) { Audio.noise(.09, .12, 0, 1500); Audio.tone(330, .09, 'triangle', .1, 60); fx.ring(x, y, '#c9f59a', 22, .25); },
    letGo(x, y) { Audio.tone(360, .2, 'triangle', .12, 240); },
    hold(x, y) { Audio.tone(440, .2, 'sine', .13, 220); fx.ring(x, y, '#bff3ff', 30, .3); },
    crack(x, y, c) { Audio.noise(.35, .3, 0, 900); Audio.tone(95, .25, 'square', .12, -40); for (let i = 0; i < 16 + 6 * c.th; i++) fx.drop(c.x + rnd(c.w), c.y + rnd(c.h), rnd(-190, 190), rnd(-260, -40), rnd(2.4, 6), i % 3 ? '#c39a6b' : '#8a6242', rnd(.5, .9), 900); puffs(x, y, 10, '#ead7b8', 0, -20, 12); Fx.shake(5); },
    golden(x, y) { [784, 988, 1175, 1568, 1976].forEach((f, i) => Audio.tone(f, .28, 'triangle', .11, 0, i * .07)); fx.ring(x, y, '#ffe27a', 90, .7); fx.sparkle(x, y, '#fff3b0', 22); UI.toast('🥚 You found the golden egg!', 2400); },
    bubble(x, y, p) { Audio.tone(300, .35, 'sine', .14, 380, .12); fx.ring(x, y, '#d3f4ff', 46, .5); },
    bothDown() { Audio.tone(240, .4, 'triangle', .12, -120); },
    rescue(x, y) { Audio.tone(660, .12, 'sine', .18, 220); Audio.tone(990, .2, 'sine', .14, 200, .08); fx.ring(x, y, '#ffffff', 56, .45); for (let i = 0; i < 12; i++) fx.drop(x, y, Math.cos(i / 12 * TAU) * 150, Math.sin(i / 12 * TAU) * 150 - 50, 2.4, '#c4ecff', .5); },
    pipHop() { Audio.tone(700, .08, 'sine', .06, 260); },
    pipLand(x, y) { puffs(x, y, 4, '#ffffff', 0, -10, 3); },
    pipPop(x, y) { Audio.tone(880, .12, 'sine', .1, -420); fx.ring(x, y, '#bff3ff', 30, .3); },
    pipBack(x, y) { Audio.tone(560, .14, 'sine', .1, 400, .12); fx.ring(x, y, '#bff3ff', 34, .4); },
    flutter() { Audio.noise(.3, .07, 0, 1800); },
    flame(x, y) { Audio.noise(1.4, .17, .1, 1100); Audio.tone(620, .1, 'square', .07, 200); },
    balloon(x, y) { Audio.tone(260, .5, 'sine', .16, 420); Audio.tone(620, .1, 'square', .06, 200); fx.ring(x, y + 10, '#bff3ff', 44, .5); },
    deflate(x, y) { Audio.tone(620, .5, 'sawtooth', .05, -460); puffs(x, y, 6, '#e9fbff', 0, 30, 5); },
    hatch(x, y) { Audio.noise(.2, .2, 0, 2400); [660, 880, 1100].forEach((f, i) => Audio.tone(f, .16, 'sine', .13, 160, .12 + i * .1)); fx.ring(x, y, '#fff3b0', 90, .8); fx.sparkle(x, y, '#ffffff', 20); Fx.shake(3); UI.toast('Pip has hatched! Hello, little one.', 2600); },
    snackBack(x, y) { Audio.tone(900, .08, 'sine', .05, 200); fx.ring(x, y, '#ffffff', 20, .3); },
    rollStart() { Audio.tone(150, .4, 'triangle', .12, 60); },
    push(x, y) { Audio.tone(240, .12, 'triangle', .12, 90); puffs(x, y + 14, 4, '#efe2c8', 0, -10, 4); },
    bonk(x, y) { Audio.tone(190, .16, 'triangle', .18, -60); fx.ring(x, y, '#ffffff', 28, .25); },
    wobble() { Audio.tone(300, .07, 'sine', .04, 60); },
    giggle(x, y) { [1180, 1400, 1180, 1480].forEach((f, i) => Audio.tone(f, .07, 'sine', .07, 120, i * .1)); fx.ring(x, y, '#fff3b0', 26, .5); },
    found(x, y) { [660, 880, 1100, 1320].forEach((f, i) => Audio.tone(f, .14, 'sine', .12, 120, i * .08)); fx.ring(x, y, '#fff3b0', 90, .8); fx.sparkle(x, y, '#ffffff', 20); UI.toast('You found Pip! He thinks this is the best game ever.', 2600); },
    mend(x, y) { Audio.tone(120, .18, 'triangle', .07, 40); puffs(x, y + 20, 6, '#ead7b8', 0, -10, 6); },
    boing(x, y, p) { Audio.tone(210, .3, 'sine', .22, 420); Audio.tone(95, .16, 'triangle', .16, 60); fx.ring(x, y, '#ffe27a', 48, .35); puffs(x, y, 5, '#ffffff', 0, -20, 6); },
    mole(x, y, m) { MOLE[m.state]?.(x, y, m); },
    arrive(x, y) { Audio.tone(392, .3, 'triangle', .14); Audio.tone(523, .4, 'triangle', .14, 0, .14); fx.ring(x, y, '#ffe9a6', 70, .6); }
  };
  Level.prototype.cue = function (name, x, y, info) { SAY[name]?.(x, y, info, this); if (name === 'hop') steam = { level: this, x, y, at: Render.t }; };

  // What happened, in words that fit: a fall is not the end here.
  const bubbleUp = Level.prototype.bubbleUp;
  Level.prototype.bubbleUp = function (p) {
    bubbleUp.call(this, p);
    if (this.replay) return;
    const jay = p.kind === 'fire';
    UI.toast(this.dying > 0 ? 'Both heroes fell. Once more!' : jay ? 'Jay is in a bubble! Jac, touch it to bring him back.' : 'Jac is in a bubble! Jay, touch it to bring her back.', 2600);
  };

  // Solo: a hero in a bubble cannot be picked.
  const onKey = Game.onKey;
  Game.onKey = function (code) {
    onKey.call(this, code);
    const lv = this.level;
    if (this.solo && this.state === 'play' && lv?.powers) { const now = lv[this.active], mate = lv.mate(now); if (now.dead && !mate.dead) this.active = mate.kind; }
  };

  /* ---- golden eggs: kept with the season's progress ---- */
  const complete = Game.levelComplete;
  Game.levelComplete = function (level) {
    if (this.state === 'play' && level.season === S && level.goldenEggs?.some(g => g.got)) { const sd = Save.seasonData(S); if (!sd.eggs || typeof sd.eggs !== 'object' || Array.isArray(sd.eggs)) sd.eggs = {}; sd.eggs[level.index] = true; }
    complete.call(this, level);
  };

  /* ---- backdrop and stone: painted once, then part of the cached room ---- */
  const backdrop = Render.backdrop;
  Render.backdrop = function (level) {
    if (level.season !== S) return backdrop.call(this, level);
    const key = S + ':' + level.index;
    if (this.bgLevel === key && this.bgCache && this.bgDef === level.def) return;
    const c = document.createElement('canvas'); c.width = W * DPR; c.height = H * DPR;
    const g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillStyle = '#cfe9ee'; g.fillRect(0, 0, W, H);
    g.save(); S5Scene.backdrop(g, { realm: realmOf(level), hour: hourOf(level) }); g.restore();
    this.bgCache = c; this.bgLevel = key; this.bgDef = level.def; this.sceneKey = null;
  };
  const paintRealm = Render.paintRealm;
  Render.paintRealm = function (g, level) {
    if (level.season !== S) return paintRealm.call(this, g, level);
    // only solid rock counts; cracked stone, thorns and pools keep the grass and the overhangs beside them short
    const rows = level.grid.map(r => r.map(c => c === SOLID ? '#' : c === '.' ? '.' : '~').join(''));
    for (const d of level.doors) { const y = Math.round(d.y / T), x = Math.round(d.x / T); for (let j = y; j < y + 2; j++) rows[j] = rows[j].slice(0, x) + '~~' + rows[j].slice(x + 2); } // no flowers in the doorway
    g.save(); S5Scene.terrain(g, { realm: realmOf(level), rows }); g.restore();
    return true;
  };
  // Clouds, birds and her breath move between the backdrop and the stone, so the stone goes on once more above them.
  const atmosphere = Render.atmosphere;
  Render.atmosphere = function (level) {
    if (level?.season !== S) return atmosphere.call(this, level);
    if (!this.quality) return;
    art('living', { realm: realmOf(level), t: this.t, still: motionPreference.matches });
    this.stoneAgain(level);
  };
  // Leaves in the corners, in front of everything but the heroes' names and the messages.
  const fairies = Render.fairies;
  Render.fairies = function (level) { fairies.call(this, level); if (level.season === S && this.quality) art('foreground', { realm: realmOf(level), t: this.t, still: motionPreference.matches }); };

  /* ---- things in the room ---- */
  const poseOf = (level, p) => {
    if (p.egg) return ['egg', 0];
    if (p.hatch > 0) return ['hatch', 1 - p.hatch / HOLLOW.PIP.HATCH];
    if (p.balloon > 0) return ['balloon', p.balloon / HOLLOW.PIP.BALLOON];
    if (p.flame > 0) return ['flame', .02]; // the mouth only: the flame itself is drawn at its true length, see hollowBodies
    if (p.munch > 0) return ['eat', 1 - p.munch * 2];
    if (level.done) return ['happy', 0];
    if (p.pop > 0) return ['scared', p.pop];
    if (!p.onGround) return ['fly', 0];
    if (p.waiting) return ['scared', Math.min(1, p.waitT / HOLLOW.PIP.PATIENCE)];
    return Math.abs(p.vx) > 8 ? ['walk', 0] : [p.idle > 9 ? 'sleep' : 'idle', 0];
  };
  function drawPip(level, p) {
    if (p.hide) { art('peek', { x: midX(p), y: p.y + p.h, t: clock() }); return; }
    if (p.egg && level.rolls.some(r => !r.boulder)) return; // still inside the rolling egg
    const [pose, k] = poseOf(level, p), y = p.balloon > 0 && !p.hero ? p.y + p.h + Math.sin(clock() * 2) * 2 : p.y + p.h;
    const o = { x: midX(p), y, s: [1, .95, .84, .7][realmOf(level)], face: p.face < 0 ? -1 : 1, pose, t: clock(), k, age: realmOf(level), skin: undefined, hat: undefined };
    if (!p.egg && p.onGround) { ctx.save(); ctx.globalAlpha = .22; ctx.fillStyle = '#1c1026'; ctx.beginPath(); ctx.ellipse(o.x, p.y + p.h, 13, 3, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    PipArt.draw(ctx, { ...o, still: motionPreference.matches });
  }
  // How far something that just happened has come, 0..1; things that were already so when the room opened count as over.
  const moments = new WeakMap();
  const since = (o, on, life) => { let m = moments.get(o); if (!m || m.on !== on) moments.set(o, m = { on, at: m ? Render.t : -9 }); return on ? clamp(motionPreference.matches ? 1 : (Render.t - m.at) / life, 0, 1) : 0; };
  Render.hollow = function (level) {
    const t = clock();
    for (const r of level.rolls) if (!r.boulder) { const end = r.legs[r.legs.length - 1]; art('nest', { x: end.a.x + end.dx * end.len, y: end.a.y + end.dy * end.len + r.rad, t, full: r.on }); }
    for (const c of level.cracks) { const q = since(c, c.on, .55); if (!c.on || q < 1 || c.back) art('crack', { x: c.x, y: c.y, w: c.w, h: c.h, broken: c.on ? q : 0, back: !!c.back, realm: realmOf(level) }); }
    for (const j of level.jellies) art('jelly', { x: j.x, y: j.y, w: j.w, h: j.h, dip: j.dip, t });
    for (const v of level.swings) art('vine', { x: v.x, y: v.y, len: v.len, a: v.hero || motionPreference.matches || Math.abs(v.a) > .03 ? v.a : v.a + Math.sin(t * 1.1 + v.x) * .025 });
    for (const s of level.snacks) art('snack', { x: s.x, y: s.y, kind: s.kind, ripe: s.left > 0 ? .8 * (1 - s.left / s.back) : 1, t });
    for (const g of level.goldenEggs) { const q = since(g, g.got, .7); if (!g.got || q < 1) art('egg', { x: g.x, y: g.y, t, got: g.got ? q : 0 }); }
  };
  Render.hollowBodies = function (level) {
    const t = clock();
    for (const r of level.rolls) if (r.boulder ? !r.on : !r.on || level.pips.every(p => p.egg)) art(r.boulder ? 'boulder' : 'rollEgg', { x: r.x, y: r.y, r: r.rad, turn: r.s / r.rad, t, stuck: r.stuck });
    if (steam?.level === level && !motionPreference.matches) { const k = (this.t - steam.at) / .5; if (k < 1) art('steam', { x: steam.x, y: steam.y, k }); else steam = null; }
    for (const m of level.moles) {
      if (m.state === 'friend') { const q = since(m, true, 1.2); art('bunting', { x0: 11 * T, x1: 20 * T, y: 4 * T + 2, t, k: q }); if (q >= 1 && !level.done && Math.random() < .12) confetti(2); } else since(m, false, 1);
      art('mole', { x: midX(m), y: m.y + m.h, state: m.state, left: m.t, hats: m.hats, face: m.face, mound: m.mound, ground: m.ground, squash: m.boing, t, still: motionPreference.matches });
    }
    for (const p of level.pips) { if (p.flame > 0) { const q = level.flameRect(p); art('flame', { ...q, dir: p.face, k: p.flame / HOLLOW.PIP.FLAME, t }); } drawPip(level, p); }
  };
  const after = (pass, extra) => { const draw = Render[pass]; Render[pass] = function (level) { draw.call(this, level); if (level.season === S && level.hollow) this[extra](level); }; };
  after('buttons', 'hollow'); after('rings', 'hollowBodies');


  // Gates and bridges of light are made for dark rooms; on a bright sky they get an ink line and a solid colour.
  const barriers = Render.barriers;
  Render.barriers = function (level) {
    if (level.season !== S) return barriers.call(this, level);
    const all = level.barriers || [], solid = b => b.elem === 'solid';
    for (const b of all) if (solid(b)) { art('gate', { x: b.x, y: b.y, w: b.w, h: b.h, open: 1 - b.anim }); if (b.id?.includes('&')) this.lockBadge(level, b.id, midX(b), midY(b)); }
    else { ctx.save(); ctx.globalAlpha = .25 + .45 * b.anim; ctx.fillStyle = b.elem === 'fire' ? '#ff8a3d' : '#3fb4f2'; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.globalAlpha = 1; ctx.strokeStyle = '#2b1f3d'; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h); ctx.restore(); }
    try { level.barriers = all.filter(b => !solid(b)); barriers.call(this, level); } finally { level.barriers = all; }
  };
  const bridges = Render.bridges;
  Render.bridges = function (level) {
    if (level.season !== S) return bridges.call(this, level);
    for (const b of level.bridges || []) { art('plank', { x: b.x, y: b.y, w: b.w, h: SLAB, on: b.anim }); if (b.id?.includes('&')) this.lockBadge(level, b.id, midX(b), b.y + SLAB / 2); }
  };

  // A gate that slides into the ground disappears in it, rather than lying across the grass.
  const platforms = Render.platforms;
  Render.platforms = function (level) {
    const all = level.plats, gates = level.season === S ? all.filter(p => p.h > T) : [];
    if (!gates.length) return platforms.call(this, level);
    try {
      ctx.save(); ctx.beginPath();
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (level.grid[y][x] !== SOLID) ctx.rect(x * T, y * T, T, T);
      ctx.clip(); level.plats = gates; platforms.call(this, level); ctx.restore();
      level.plats = all.filter(p => p.h <= T); platforms.call(this, level);
    } finally { level.plats = all; }
  };

  /* ---- heroes: dash streak, glide wing, hanging from a vine, riding a bubble ---- */
  const streaks = new WeakMap();
  const player = Render.player;
  Render.player = function (level, p) {
    if (!level.powers || p.ghost || p.dashT === undefined) return player.call(this, level, p);
    const t = clock();
    if (p.bubbled) {
      if (level.dying > 0) return;
      art('bubble', { x: p.bubX, y: p.bubY, kind: p.kind, t });
      const mate = level.mate(p); // which way to go
      if (!mate.dead) { const a = Math.atan2(midY(mate) - p.bubY, midX(mate) - p.bubX); ctx.save(); ctx.translate(p.bubX + Math.cos(a) * 41, p.bubY + Math.sin(a) * 41); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -6); ctx.lineTo(-4, 6); ctx.closePath(); ctx.fillStyle = AIR[p.kind]; ctx.fill(); ctx.strokeStyle = '#3d2b3a'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
      return;
    }
    const x = midX(p), y = midY(p);
    if (p.dashT > 0) streaks.set(p, { x, y, face: p.dashDir, at: this.t, left: p.dashT });
    const streak = streaks.get(p);
    if (streak && !motionPreference.matches) { // it follows Jay while he dashes, then thins out where he was
      const k = p.dashT > 0 ? .45 * (1 - p.dashT / POWERS.DASH.TIME) : .45 + (this.t - streak.at) / .3;
      if (k < 1) art('dash', { x: streak.x, y: streak.y, face: streak.face, k });
    }
    ctx.save();
    if (p.dashT > 0) { ctx.translate(x, y); ctx.rotate(p.dashDir * .22); ctx.scale(1.28, .82); ctx.translate(-x, -y); }
    else if (p.ride?.a !== undefined) { ctx.translate(x, p.y); ctx.rotate(-p.ride.a * .55); ctx.translate(-x, -p.y); }
    // fresh powers show as a soft ring at the feet when both are back
    if (p.grace > 0 && Math.floor(p.grace * 10) % 2) ctx.globalAlpha = .6;
    player.call(this, level, p); ctx.restore();
    if (p.gliding) art('wing', { x, y, left: p.glideT / POWERS.GLIDE.TIME, t });
  };
  // Pale rooms: the coloured light heroes throw on dark stone would only look like fog here.
  const darkness = Render.darkness;
  Render.darkness = function (level) {
    if (level.season !== S || level.dark) return darkness.call(this, level);
    const q = this.quality; this.quality = 0; try { darkness.call(this, level); } finally { this.quality = q; }
  };
  // Additive sparks vanish against a bright sky, so they are painted plainly.
  const particles = Render.particles;
  Render.particles = function (level) {
    if (level.season !== S) return particles.call(this, level);
    const all = level.particles; ctx.save();
    for (const p of all) { if (p.firefly) continue; const a = 1 - p.t / p.life; ctx.globalAlpha = Math.max(0, a) * .9; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (.6 + a * .6), 0, TAU); ctx.fill(); }
    ctx.restore(); level.particles = []; try { particles.call(this, level); } finally { level.particles = all; }
  };

  /* ---- H: what each switch moves ---- */
  const connections = Render.connections;
  Render.connections = function (level) {
    connections.call(this, level);
    if (level.season !== S || !level.hollow || !Game.showConnections || Game.state !== 'play') return;
    const targets = [...level.plats, ...level.bridges, ...level.barriers, ...level.fans], end = r => { const l = r.legs[r.legs.length - 1]; return { id: r.id, x: l.a.x + l.dx * l.len - T / 2, y: l.a.y + l.dy * l.len - T / 2 }; };
    ctx.save(); ctx.lineWidth = 2.5; ctx.setLineDash([4, 7]); ctx.lineDashOffset = -clock() * 15;
    for (const s of [...level.cracks.filter(c => c.id), ...level.moles, ...level.rolls.filter(r => r.id).map(end)]) for (const p of targets) if (p.id && p.id.split(/[&|]/).includes(s.id)) {
      const x = s.x + (s.w || T) / 2, y = s.y + (s.h || T) / 2, px = midX(p), py = midY(p); ctx.strokeStyle = level.trigger(s.id) ? '#1f7a4a' : '#7a4a1f'; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x, y - 50, px, py - 50, px, py); ctx.stroke();
    }
    ctx.restore();
  };
}
