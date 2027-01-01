'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: the glue between the rules and the pictures. It reads the level, calls
   the drawing functions in season5-scenery.js (S5Art) and Pip's own (PipArt), turns level.cue() into
   sparks and sound, keeps golden eggs in the save, and looks after the heroes' poses.
   ========================================================================= */
{
  const S = 5, TAU = Math.PI * 2;
  const clock = () => motionPreference.matches ? 0 : Render.t;
  const realmOf = level => Math.min(3, Math.floor((level.index || 0) / 15));
  const midX = b => b.x + b.w / 2, midY = b => b.y + b.h / 2;
  const art = (name, ...args) => { const draw = typeof S5Art !== 'undefined' && S5Art[name]; if (!draw) return; ctx.save(); try { draw.call(S5Art, ctx, ...args); } finally { ctx.restore(); } };
  const fx = Render.fx;

  /* ---- sound and sparks for everything the rules report ---- */
  const AIR = { fire: '#ff9a3d', water: '#7fd4ff' };
  const puffs = (x, y, n, colour, vx, vy, r = 5) => { for (let i = 0; i < n; i++) fx.puff(x + rnd(-8, 8), y + rnd(-5, 5), vx + rnd(-50, 50), vy + rnd(-30, 30), rnd(r * .6, r * 1.3), colour, rnd(.35, .7)); };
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
    arrive(x, y) { Audio.tone(392, .3, 'triangle', .14); Audio.tone(523, .4, 'triangle', .14, 0, .14); fx.ring(x, y, '#ffe9a6', 70, .6); }
  };
  Level.prototype.cue = function (name, x, y, info) { SAY[name]?.(x, y, info, this); };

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
    if (typeof S5Art !== 'undefined') S5Art.backdrop?.(g, { realm: realmOf(level), index: level.index || 0 });
    this.bgCache = c; this.bgLevel = key; this.bgDef = level.def; this.sceneKey = null;
  };
  const paintRealm = Render.paintRealm;
  Render.paintRealm = function (g, level) {
    if (level.season !== S || typeof S5Art === 'undefined' || !S5Art.terrain) return paintRealm.call(this, g, level);
    g.save(); S5Art.terrain(g, { realm: realmOf(level), index: level.index || 0, solid: (x, y) => level.grid[y]?.[x] === SOLID, wet: (x, y) => !!level.liquidAt(x, y) }); g.restore();
    return true;
  };
  // Petals instead of fireflies.
  const atmosphere = Render.atmosphere;
  Render.atmosphere = function (level) {
    if (level?.season !== S) return atmosphere.call(this, level);
    const t = clock(), n = this.quality ? 22 : 8, tint = ['#ffffff', '#fff3cf', '#9ff7ff', '#fff0b8'][realmOf(level)];
    ctx.save(); ctx.fillStyle = tint;
    for (let i = 0; i < n; i++) { const x = (hash(i, 26) * W + t * (9 + hash(i, 3) * 16)) % (W + 40) - 20, y = (hash(i, 54) * H + t * (5 + hash(i, 7) * 9)) % (H + 40) - 20; ctx.globalAlpha = .55; ctx.beginPath(); ctx.ellipse(x + Math.sin(t + i) * 12, y, 3.4, 1.9, t * .6 + i, 0, TAU); ctx.fill(); }
    ctx.restore();
  };

  /* ---- things in the room ---- */
  const poseOf = (level, p) => {
    if (p.egg) return ['egg', 0];
    if (p.hatch > 0) return ['hatch', 1 - p.hatch / HOLLOW.PIP.HATCH];
    if (p.balloon > 0) return ['balloon', p.balloon / HOLLOW.PIP.BALLOON];
    if (p.flame > 0) return ['flame', p.flame / HOLLOW.PIP.FLAME];
    if (p.munch > 0) return ['eat', 1 - p.munch * 2];
    if (level.done) return ['happy', 0];
    if (p.pop > 0) return ['scared', p.pop];
    if (!p.onGround) return ['fly', 0];
    if (p.waiting) return ['scared', Math.min(1, p.waitT / HOLLOW.PIP.PATIENCE)];
    return Math.abs(p.vx) > 8 ? ['walk', 0] : [p.idle > 9 ? 'sleep' : 'idle', 0];
  };
  function drawPip(level, p) {
    if (p.egg && level.rolls.some(r => !r.boulder)) return; // still inside the rolling egg
    const [pose, k] = poseOf(level, p), y = p.balloon > 0 && !p.hero ? p.y + p.h + Math.sin(clock() * 2) * 2 : p.y + p.h;
    const o = { x: midX(p), y, s: 1, face: p.face < 0 ? -1 : 1, pose, t: clock(), k, age: realmOf(level), skin: undefined, hat: undefined };
    if (!p.egg && p.onGround) { ctx.save(); ctx.globalAlpha = .22; ctx.fillStyle = '#1c1026'; ctx.beginPath(); ctx.ellipse(o.x, p.y + p.h, 13, 3, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    if (typeof PipArt !== 'undefined' && PipArt.draw) { ctx.save(); try { PipArt.draw(ctx, o); } finally { ctx.restore(); } } else art('pip', o);
  }
  Render.hollow = function (level) {
    const t = clock();
    for (const r of level.rolls) if (!r.boulder) { const end = r.legs[r.legs.length - 1]; art('nest', { x: end.a.x + end.dx * end.len, y: end.a.y + end.dy * end.len + r.rad, t, full: r.on }); }
    for (const c of level.cracks) if (!c.on) { art('crack', { x: c.x, y: c.y, w: c.w, h: c.h, t }); }
    for (const j of level.jellies) art('jelly', { x: j.x, y: j.y, w: j.w, h: j.h, dip: j.dip, t });
    for (const v of level.swings) { const tip = level.grip(v, v.len); art('vine', { x: v.x, y: v.y, tipX: tip.x, tipY: tip.y, a: v.a, t, held: !!v.hero }); }
    for (const s of level.snacks) art('snack', { x: s.x, y: s.y, kind: s.kind, ripe: s.left > 0 ? .8 * (1 - s.left / s.back) : 1, t });
    for (const g of level.goldenEggs) if (!g.got) art('egg', { x: g.x, y: g.y, t, got: g.got });
  };
  Render.hollowBodies = function (level) {
    const t = clock();
    for (const r of level.rolls) if (r.boulder ? !r.on : !r.on || level.pips.every(p => p.egg)) art(r.boulder ? 'boulder' : 'rollEgg', { x: r.x, y: r.y, r: r.rad, turn: r.s / r.rad, t, stuck: r.stuck });
    for (const p of level.pips) { if (p.flame > 0) { const q = level.flameRect(p); art('flame', { ...q, dir: p.face, k: p.flame / HOLLOW.PIP.FLAME, t }); } drawPip(level, p); }
  };
  const after = (pass, extra) => { const draw = Render[pass]; Render[pass] = function (level) { draw.call(this, level); if (level.season === S && level.hollow) this[extra](level); }; };
  after('buttons', 'hollow'); after('rings', 'hollowBodies');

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
  const trails = new WeakMap(), floaters = new WeakMap();
  const player = Render.player;
  Render.player = function (level, p) {
    if (!level.powers || p.ghost || p.dashT === undefined) return player.call(this, level, p);
    const t = clock();
    if (p.bubbled) {
      if (level.dying > 0) return;
      let q = floaters.get(p); if (!q) floaters.set(p, q = Object.create(p));
      Object.assign(q, { dead: false, ghost: true, x: p.bubX - p.w / 2, y: p.bubY - p.h / 2 + 2, vx: 0, vy: -20, onGround: false, squash: 0, stretch: 0, idle: 0 });
      ctx.save(); ctx.translate(p.bubX, p.bubY); ctx.rotate(Math.sin(t * 1.4) * .16); ctx.scale(.74, .74); ctx.translate(-p.bubX, -p.bubY); player.call(this, level, q); ctx.restore();
      art('bubble', { x: p.bubX, y: p.bubY, r: 31, kind: p.kind, t });
      const mate = level.mate(p); // which way to go
      if (!mate.dead) { const a = Math.atan2(midY(mate) - p.bubY, midX(mate) - p.bubX); ctx.save(); ctx.translate(p.bubX + Math.cos(a) * 41, p.bubY + Math.sin(a) * 41); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -6); ctx.lineTo(-4, 6); ctx.closePath(); ctx.fillStyle = AIR[p.kind]; ctx.fill(); ctx.strokeStyle = '#3d2b3a'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
      return;
    }
    const x = midX(p), y = midY(p);
    let tail = trails.get(p); if (!tail) trails.set(p, tail = []);
    if (p.dashT > 0 && !(tail[0] && Math.abs(tail[0].x - x) < 9)) tail.unshift({ x, y, face: p.dashDir, at: this.t });
    while (tail.length && (this.t - tail[tail.length - 1].at > .26 || tail.length > 9)) tail.pop();
    if (!motionPreference.matches) for (let i = tail.length - 1; i >= 0; i--) art('ghost', { x: tail[i].x, y: tail[i].y, face: tail[i].face, k: 1 - (this.t - tail[i].at) / .26 });
    ctx.save();
    if (p.dashT > 0) { ctx.translate(x, y); ctx.rotate(p.dashDir * .22); ctx.scale(1.28, .82); ctx.translate(-x, -y); }
    else if (p.ride?.a !== undefined) { ctx.translate(x, p.y); ctx.rotate(-p.ride.a * .55); ctx.translate(-x, -p.y); }
    // fresh powers show as a soft ring at the feet when both are back
    if (p.grace > 0 && Math.floor(p.grace * 10) % 2) ctx.globalAlpha = .6;
    player.call(this, level, p); ctx.restore();
    if (p.gliding) art('wing', { x, y: p.y - 8, face: p.face, left: p.glideT / POWERS.GLIDE.TIME, t });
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
    for (const s of [...level.cracks.filter(c => c.id), ...level.rolls.filter(r => r.id).map(end)]) for (const p of targets) if (p.id && p.id.split(/[&|]/).includes(s.id)) {
      const x = s.x + (s.w || T) / 2, y = s.y + (s.h || T) / 2, px = midX(p), py = midY(p); ctx.strokeStyle = level.trigger(s.id) ? '#1f7a4a' : '#7a4a1f'; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x, y - 50, px, py - 50, px, py); ctx.stroke();
    }
    ctx.restore();
  };
}
