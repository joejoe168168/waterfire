'use strict';
/* =========================================================================
   Crystal Rush — 90 seconds, one room, as many crystals as you can (Arcade).
   Each arena is a real campaign Level (tiles, pools, belts, fans, portals),
   so movement and collisions are the shipped physics. This file adds the
   score rules, the wave objectives and the hazards that move.
   ========================================================================= */
(() => {
  const FLOOR = 19 * T, START = 90, EXTRA = 60, CHAIN = 3.6, MAX = 10;
  const still = () => motionPreference.matches, other = k => k === 'fire' ? 'water' : 'fire';
  const MEDALS = { solo: [2000, 5000, 9000], coop: [3000, 8000, 15000] }, NAMES = ['Bronze', 'Silver', 'Gold'], METAL = ['#d9975a', '#cfdbe6', '#ffd76b'];
  const LIQ = { L: { kind: 'lava', col: '#ff8a35', top: '#ffd27a' }, '~': { kind: 'water', col: '#4fc4ff', top: '#d5f6ff' } };

  /* ---------------- arenas ----------------
     ledges are one-way: [x, y, w] in tiles, 2.6 rows apart so every hop is a comfortable jump.
     vents sit on the floor or on a ledge; tracks are the paths goo blobs roll along. */
  const ARENAS = [
    { name: 'Sunken Court', index: 0, spawn: [14, 17], blocks: [[13, 17, 6, 2]], pools: [[7, 3, '~'], [22, 3, 'L']],
      ledges: [[3, 16.4, 4], [25, 16.4, 4], [13, 14.4, 6], [7, 13.9, 5], [20, 13.9, 5], [2, 11.4, 5], [25, 11.4, 5], [12, 11.8, 8], [8, 9, 5], [19, 9, 5], [2, 6.6, 5], [25, 6.6, 5], [13, 6.5, 6]],
      ents: [], vents: [[5, 19], [26, 19], [15.5, 17]], tracks: [[12, 20, 11.8], [1, 7, 19], [25, 31, 19]] },
    { name: 'Ember Foundry', index: 15, spawn: [14, 17], blocks: [], pools: [[5, 3, 'L'], [24, 3, '~']],
      ledges: [[8, 16.4, 4], [20, 16.4, 4], [6, 11.2, 5], [21, 11.2, 5], [12, 8.8, 8], [6, 6.4, 5], [21, 6.4, 5]],
      ents: [{ t: 'belt', x: 12, y: 13.8, w: 8, dir: 1, speed: 80 }, { t: 'plat', x: 2, y: 18, w: 3, to: { x: 2, y: 7 }, auto: true, speed: 95, pause: 0.7 }, { t: 'plat', x: 27, y: 7, w: 3, to: { x: 27, y: 18 }, auto: true, speed: 95, pause: 0.7 }],
      vents: [[10, 19], [21, 19], [15.5, 8.8]], tracks: [[12, 20, 8.8], [9, 23, 19]] },
    { name: 'Gravity Garden', index: 30, spawn: [14, 17], blocks: [], pools: [[9, 3, '~'], [20, 3, 'L']],
      ledges: [[6, 16.4, 3], [23, 16.4, 3], [13, 16.4, 6], [9, 13.9, 4], [19, 13.9, 4], [14, 11.4, 4], [6, 11.2, 5], [21, 11.2, 5], [11, 8.8, 4], [17, 8.8, 4], [6, 6.6, 4], [22, 6.6, 4], [14, 6.2, 4]],
      ents: [{ t: 'fan', x: 3, y: 18, w: 2, h: 12 }, { t: 'fan', x: 27, y: 18, w: 2, h: 12 }],
      vents: [[7, 19], [24, 19], [15.5, 16.4]], tracks: [[13, 19, 19], [6, 11, 11.2], [21, 26, 11.2]] },
    { name: 'Star Vault', index: 45, spawn: [14, 17], blocks: [[1, 8, 5, 1], [26, 8, 5, 1]], pools: [[8, 3, 'L'], [21, 3, '~']],
      ledges: [[12, 16.4, 8], [6, 14, 5], [21, 14, 5], [13, 13.8, 6], [9, 11.4, 5], [18, 11.4, 5], [13, 8.9, 6], [8, 6.4, 4], [20, 6.4, 4]],
      ents: [{ t: 'portal', a: { x: 2, y: 18 }, b: { x: 29, y: 7 } }, { t: 'portal', a: { x: 29, y: 18 }, b: { x: 2, y: 7 } }],
      vents: [[6, 19], [25, 19], [15.5, 16.4]], tracks: [[12, 20, 16.4], [13, 19, 8.9]] }
  ];
  function build(a) {
    const map = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => x === 0 || x === COLS - 1 || y === 0 || y === ROWS - 1 ? '#' : '.'));
    for (const [x, y, w, h] of a.blocks) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) map[y + j][x + i] = '#';
    for (const [x, w, k] of a.pools) for (let i = 0; i < w; i++) map[18][x + i] = k;
    const row = a.blocks.some(b => b[1] === 17) ? 16 : 18; map[row][a.spawn[0]] = 'F'; map[row][a.spawn[1]] = 'W';
    return { name: a.name, par: 90, hint: '', map: map.map(r => r.join('')), ents: [...a.ledges.map(([x, y, w]) => ({ t: 'bridge', x, y, w })), ...a.ents] };
  }
  let lastArena = -1;
  // Ledges take each realm's stone and trim instead of the campaign's hard-light look.
  const TRIM = [['#8eecdf', '#173540', '#32616c'], ['#ffbe83', '#35242d', '#675049'], ['#dbc0ff', '#2c2343', '#585075'], ['#9fddff', '#141f3e', '#3d5076']];
  const stone = new Image(), slabs = new Map(); stone.onload = () => slabs.clear();
  function slab(w, n) {
    const key = w + ':' + n + ':' + DPR; if (slabs.has(key)) return slabs.get(key);
    const c = document.createElement('canvas'), k = DPR, h = SLAB + 2; c.width = (w + 20) * k; c.height = (h + 24) * k; const g = c.getContext('2d'), [accent, seam, base] = TRIM[n]; g.scale(k, k); g.translate(10, 10);
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8 * k; g.shadowOffsetY = 4 * k; g.fillStyle = seam; g.beginPath(); g.roundRect(0, 0, w, h, 6); g.fill(); g.restore(); g.save(); g.beginPath(); g.roundRect(0, 0, w, h, 6); g.clip(); g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (stone.naturalWidth) { const cw = stone.naturalWidth / 4, ch = stone.naturalHeight / 4; for (let x = 0; x < w; x += T) g.drawImage(stone, ((n % 2) * 2 + (x / T) % 2) * cw + 4, Math.floor(n / 2) * 2 * ch + 4, cw - 8, ch / 2, x, 0, T, T / 2); }
    g.fillStyle = accent; g.fillRect(0, 0, w, 3.4); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(0, 0, w, 1.1); g.fillStyle = seam; g.fillRect(0, h - 3, w, 3); g.restore();
    slabs.set(key, c); return c;
  }
  const bridges = Render.bridges;
  Render.bridges = function (level) {
    if (!level.rush) return bridges.call(this, level);
    for (const b of level.bridges) { const c = slab(b.w, level.index / 15); ctx.drawImage(c, b.x - 10, b.y - 10, c.width / DPR, c.height / DPR); }
  };

  const JOBS = [
    { id: 'clear', text: 'Clear every crystal', goal: w => 6 + w },
    { id: 'duet', text: 'Take turns: alternate heroes', goal: w => 5 + w, field: 6 },
    { id: 'clear', text: 'Clear every crystal', goal: w => 6 + w },
    { id: 'comet', text: 'Catch the runaway star', goal: () => 1, field: 6 },
    { id: 'stomp', text: 'Jump on the goo blobs', goal: w => Math.min(4, 1 + Math.floor(w / 4)), field: 6 }
  ];

  class Rush {
    constructor(opts) {
      this.solo = opts.players === 'solo'; this.mode = opts.players; let s = opts.seed >>> 0 || 1;
      this.rand = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      let pick = opts.arena; if (pick === undefined) { do pick = Math.floor(this.rand() * ARENAS.length); while (pick === lastArena); } lastArena = pick;
      const a = this.arena = ARENAS[pick], season = Game.season;
      if (!Rush.atlas) { Rush.atlas = true; Game.setSeason(3); Game.setSeason(season); }      // loads the Season 3 stonework once
      const lv = this.lv = new Level(build(a), a.index); lv.season = 3; lv.rush = true; Game.level = lv; if (!stone.src) stone.src = 'assets/s3-masonry.webp'; Render.bgLevel = -1; Render.bgCache = null;
      if (this.solo) lv.players = [lv.fire];
      lv.players.forEach(p => { p.home = [p.x, p.y]; p.safe = 0; p.wait = 0; });
      lv.kill = (p, cause) => this.down(p, cause); lv.win = lv.restart = () => {};
      this.surfaces = [{ x: T, y: FLOOR, w: W - 2 * T }, ...a.blocks.map(b => ({ x: b[0] * T, y: b[1] * T, w: b[2] * T })), ...a.ledges.map(l => ({ x: l[0] * T, y: l[1] * T, w: l[2] * T, open: true })), ...lv.belts.map(b => ({ x: b.x, y: b.y, w: b.w }))];
      this.pools = a.pools.map(([x, w, k]) => ({ x, w, k })); this.vents = a.vents.map(([x, y]) => ({ x: x * T, y: y * T, state: 'idle', t: 0, k: 'L', h: 0 }));
      this.spots = this.findSpots(); this.gems = []; this.blobs = []; this.comet = null; this.golden = null; this.rings = [];
      this.ready = 2.4; this.left = START; this.extra = 0; this.t = 0; this.score = 0; this.count = 0; this.chain = 0; this.mult = 1; this.chainT = 0; this.bestMult = 1; this.lastKind = null; this.falls = 0;
      this.wave = 0; this.done = 0; this.goal = 0; this.flipT = 15; this.flipWarn = 0; this.ventT = 9; this.blobT = 21; this.goldT = 11; this.medal = 0; this.over = false; this.banner = null; this.tick = 0; this.refill = 0;
      $('creditLine').style.visibility = 'hidden'; this.nextWave();
    }
    findSpots() {
      const out = [], bad = (x, y) => this.lv.solid(Math.floor(x / T), Math.floor(y / T));
      const add = (x, y) => { if (y > 70 && !bad(x, y) && !bad(x, y - 16) && !out.some(o => Math.hypot(o.x - x, o.y - y) < 46) && !this.vents.some(v => Math.abs(v.x - x) < 30 && Math.abs(v.y - y) < 60) && !this.lv.portals.some(q => Math.abs(q.cx - x) < 62 && Math.abs(q.floor - y) < 110)) out.push({ x, y }); };
      for (const s of this.surfaces) { const n = Math.max(1, Math.round(s.w / 78)); for (let i = 0; i < n; i++) add(s.x + s.w * (i + 0.5) / n, s.y - 28); if (s.w < 400) add(s.x + s.w / 2, s.y - 92); }
      return out;
    }
    say(text, sub, t = 2) { this.banner = { text, sub, t, full: t }; }
    pop(x, y, text, color = '#ffe4a0', life = 1.1) { (this.lv.feedback = this.lv.feedback || []).push({ x, y, text, color, life }); }
    job() { return JOBS[(this.wave - 1) % JOBS.length]; }
    nextWave() {
      this.wave++; const j = this.job(); this.goal = j.goal(this.wave); this.done = 0; this.gems = [];
      this.fill(j.field || this.goal);
      if (j.id === 'comet') { const s = this.surfaces[1 + Math.floor(this.rand() * (this.surfaces.length - 1))]; this.comet = { x: s.x + s.w / 2, y: s.y - 60, t: 0, a: this.rand() * 6 }; }
      if (j.id === 'stomp') while (this.blobs.length < this.goal) this.spawnBlob();
      this.say('Wave ' + this.wave, j.text, this.wave === 1 ? 2.4 : 1.7);
    }
    fill(n) {
      let kind = this.rand() < 0.5 ? 'fire' : 'water', guard = 0;
      while (this.gems.length < n && guard++ < 200) {
        const s = this.spots[Math.floor(this.rand() * this.spots.length)];
        if (this.gems.some(g => Math.hypot(g.x - s.x, g.y - s.y) < 40) || this.lv.players.some(p => Math.hypot(p.x + 13 - s.x, p.y + 23 - s.y) < 70)) continue;
        // Keep the two colours balanced, and spread duet partners across the room.
        const f = this.gems.filter(g => g.kind === 'fire').length, w = this.gems.length - f; if (f !== w) kind = f > w ? 'water' : 'fire'; else kind = other(kind);
        this.gems.push({ x: s.x, y: s.y, kind, got: false, ph: this.rand() * 6, born: 0 }); this.lv.burst(s.x, s.y, kind === 'fire' ? '#ffb36b' : '#9fe6ff', 4, 60, true);
      }
    }
    addTime(s) { const give = Math.min(s, EXTRA - this.extra); if (give <= 0) return 0; this.extra += give; this.left += give; return give; }

    update(dt) {
      const lv = this.lv; if (this.banner && (this.banner.t -= dt) <= 0) this.banner = null;
      for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < 0.5);
      if (this.ready > 0) {
        const n = Math.ceil(this.ready / 0.8); if (n !== this.tick) { this.tick = n; Audio.tone(440, 0.1, 'triangle', 0.16); }
        this.ready -= dt; if (this.ready <= 0) { this.tick = 0; Audio.tone(880, 0.25, 'triangle', 0.2); this.go = 0.8; } lv.updateParticles(dt); return;
      }
      if (this.go > 0) this.go -= dt;
      if (this.over) { lv.updateParticles(dt); lv.animate(dt); return; }
      const hero = lv.players[0];
      if (this.solo && hero.kind !== Game.active) { hero.kind = Game.active; lv.burst(hero.x + 13, hero.y + 24, hero.kind === 'fire' ? '#ffb36b' : '#9fe6ff', 14, 130, true); }
      const keep = lv.gems; lv.gems = []; lv.done = false; lv.update(dt); lv.gems = keep;
      this.t += dt; this.left -= dt;
      for (const p of lv.players) {
        p.safe = Math.max(0, p.safe - dt);
        if (p.dead && (p.wait -= dt) <= 0) { p.dead = false; [p.x, p.y] = p.home; p.vx = p.vy = 0; p.gravDir = 1; p.safe = 2; p.portalLock = null; lv.burst(p.x + 13, p.y + 23, p.kind === 'fire' ? '#ffb36b' : '#9fe6ff', 20, 150, true); Audio.spring(); }
      }
      if (this.chainT > 0 && (this.chainT -= dt) <= 0) { this.chain = 0; this.mult = 1; this.lastKind = null; }
      this.movePools(dt); this.moveVents(dt); this.moveBlobs(dt); this.moveStars(dt); this.collect(dt);
      const j = this.job(); if (j.field && this.gems.length < j.field && (this.refill -= dt) <= 0) { this.fill(this.gems.length + 1); this.refill = 0.55; }
      if (this.done >= this.goal) {
        const bonus = 150 + this.wave * 50, got = this.addTime(4); this.score += bonus; Audio.win(); Fx.flash('#fff3c4', 0.22); this.waves = this.wave;
        this.pop(W / 2, 330, 'Wave clear! +' + bonus + (got ? '   +' + Math.round(got) + ' s' : ''), '#ffe4a0', 1.8); this.nextWave();
      }
      const won = MEDALS[this.mode].filter(m => this.score >= m).length;
      if (won > this.medal) { this.medal = won; Audio.win(); this.say(NAMES[won - 1] + ' medal!', '', 1.8); Fx.flash(METAL[won - 1], 0.3); }
      if (this.left <= 10) { const n = Math.ceil(this.left); if (n !== this.tick) { this.tick = n; Audio.tone(n <= 3 ? 740 : 520, 0.1, 'square', 0.07); } }
      if (this.left <= 0) this.end();
    }
    down(p) {
      if (p.dead || p.safe > 0 || this.over) return;
      const x = p.x + 13, y = p.y + 23; p.dead = true; p.wait = 1.3; this.falls++; this.left = Math.max(0.5, this.left - 3); this.chain = 0; this.mult = 1; this.chainT = 0; this.lastKind = null;
      this.lv.burst(x, y, p.kind === 'fire' ? '#ff9a4d' : '#7fd4ff', 28, 210, true); this.pop(x, y - 20, '−3 s', '#ff9d8a', 1.5); Audio.die(p.kind === 'fire'); Fx.shake(8); [p.x, p.y] = p.home;
    }
    movePools(dt) {
      this.flipT -= dt; const warn = this.flipT < 2.6; if (warn && !this.flipWarn) { this.pop(W / 2, 600, 'Pools are changing!', '#fff', 1.8); Audio.phase(); } this.flipWarn = warn ? 1 - this.flipT / 2.6 : 0;
      if (this.flipT > 0) return; this.flipT = Math.max(9, 15 - this.wave * 0.5); this.flipWarn = 0;
      for (const q of this.pools) {
        q.k = q.k === 'L' ? '~' : 'L'; for (let i = 0; i < q.w; i++) this.lv.grid[18][q.x + i] = q.k;
        for (const l of this.lv.liquids) if (l.y === 18 && l.x >= q.x && l.x < q.x + q.w) l.kind = LIQ[q.k].kind;
        this.lv.burst((q.x + q.w / 2) * T, 18.4 * T, LIQ[q.k].col, 18, 190, true);
      }
      Audio.phase(); Fx.shake(3);
    }
    moveVents(dt) {
      this.ventT -= dt;
      if (this.ventT <= 0) {
        this.ventT = Math.max(2.6, 5.6 - this.wave * 0.25); const idle = this.vents.filter(v => v.state === 'idle'), n = Math.min(idle.length, this.wave > 5 ? 2 : 1), k = this.rand() < 0.5 ? 'L' : '~';
        for (let i = 0; i < n; i++) { const v = idle.splice(Math.floor(this.rand() * idle.length), 1)[0]; v.state = 'warn'; v.t = 1.25; v.k = i ? (k === 'L' ? '~' : 'L') : k; }
      }
      for (const v of this.vents) {
        if (v.state === 'idle') continue; v.t -= dt;
        if (v.state === 'warn') { v.h = 0; if (v.t <= 0) { v.state = 'blast'; v.t = 1.5; Audio.noise(0.5, 0.2, 0, v.k === 'L' ? 900 : 2200); Fx.shake(3); } continue; }
        v.h = Math.min(190, v.h + 900 * dt) * (v.t < 0.25 ? Math.max(0, v.t / 0.25) : 1); if (v.t <= 0) { v.state = 'idle'; v.h = 0; continue; }
        const zone = { x: v.x - 17, y: v.y - v.h, w: 34, h: v.h }, safe = v.k === 'L' ? 'fire' : 'water';
        for (const p of this.lv.players) if (!p.dead && overlap(p, zone)) { if (p.kind === safe) { p.vy = Math.min(p.vy, -430); p.onGround = false; p.sprung = 0.3; } else this.down(p); }
      }
    }
    spawnBlob() { const tr = this.arena.tracks[Math.floor(this.rand() * this.arena.tracks.length)], d = this.rand() < 0.5 ? 1 : -1; this.blobs.push({ x: (d > 0 ? tr[0] + 0.6 : tr[1] - 0.6) * T, x0: (tr[0] + 0.45) * T, x1: (tr[1] - 0.45) * T, y: tr[2] * T, dir: d, sp: Math.min(150, 62 + this.wave * 7), grow: 0, flat: 0, roll: 0 }); }
    moveBlobs(dt) {
      this.blobT -= dt; if (this.blobT <= 0) { this.blobT = Math.max(7, 15 - this.wave * 0.6); if (this.blobs.length < Math.min(4, 1 + Math.floor(this.wave / 3))) this.spawnBlob(); }
      for (const b of this.blobs) {
        if (b.flat) { b.flat += dt; continue; }
        b.grow = Math.min(1, b.grow + dt * 0.9); if (b.grow < 1) continue;
        b.x += b.dir * b.sp * dt; b.roll += b.dir * dt * b.sp / 16; if (b.x < b.x0) { b.x = b.x0; b.dir = 1; } else if (b.x > b.x1) { b.x = b.x1; b.dir = -1; }
        for (const p of this.lv.players) {
          if (p.dead || Math.abs(p.x + 13 - b.x) > 27 || p.y + p.h < b.y - 32 || p.y > b.y - 2) continue;
          if (p.vy > 40 && p.y + p.h < b.y - 6) {
            b.flat = 0.01; p.vy = -520; p.sprung = 0.2; p.onGround = false; const pts = 100 * this.mult; this.score += pts; this.chainT = this.chain ? CHAIN : 0; if (this.job().id === 'stomp') this.done++;
            this.lv.burst(b.x, b.y - 12, '#b7f060', 24, 200, true); this.pop(b.x, b.y - 30, 'Splat! +' + pts, '#d9f7a4'); Audio.land(); Audio.spring(); Fx.shake(5);
          } else if (p.safe <= 0) this.down(p);
        }
      }
      this.blobs = this.blobs.filter(b => b.flat < 0.5); if (this.job().id === 'stomp' && this.blobs.filter(b => !b.flat).length < this.goal - this.done) this.spawnBlob();
    }
    moveStars(dt) {
      this.goldT -= dt;
      if (!this.golden && this.goldT <= 0 && this.extra < EXTRA) { const s = this.spots[Math.floor(this.rand() * this.spots.length)]; this.golden = { x: s.x, y: s.y, left: 7.5 }; Audio.tone(1040, 0.18, 'sine', 0.14, 200); this.pop(s.x, s.y - 26, '+4 s', '#ffe27a', 1.4); }
      if (this.golden && (this.golden.left -= dt) <= 0) { this.golden = null; this.goldT = 9; }
      const c = this.comet; if (!c) return; c.t += dt;
      // The star drifts between the ledges and shies away from whoever gets close.
      c.a += Math.sin(c.t * 0.9) * dt * 1.6; let vx = Math.cos(c.a) * 82, vy = Math.sin(c.a * 1.3) * 58;
      for (const p of this.lv.players) { const dx = c.x - p.x - 13, dy = c.y - p.y - 23, d = Math.hypot(dx, dy); if (!p.dead && d < 150 && d > 1) { const f = (150 - d) * Math.max(0.15, 1 - c.t / 14); vx += dx / d * f; vy += dy / d * f * 0.6; } }
      c.x += vx * dt; c.y += vy * dt; if (c.x < 70 || c.x > W - 70) { c.x = clamp(c.x, 70, W - 70); c.a = Math.PI - c.a; } if (c.y < 110 || c.y > FLOOR - 40) { c.y = clamp(c.y, 110, FLOOR - 40); c.a = -c.a; }
    }
    take(p, x, y, pts) {
      this.chain++; this.chainT = CHAIN; const turn = this.lastKind && this.lastKind !== p.kind; if (turn) { this.mult = Math.min(MAX, this.mult + 1); if (this.job().id === 'duet') this.done++; } else if (this.job().id === 'duet' && !this.lastKind) this.done++;
      this.lastKind = p.kind; this.bestMult = Math.max(this.bestMult, this.mult); const got = pts * this.mult; this.score += got; this.rings.push({ x, y, t: 0, c: p.kind === 'fire' ? '#ffc18a' : '#a1eaff' });
      this.pop(x, y, '+' + got + (turn && this.mult > 1 ? '  ×' + this.mult : ''), turn ? '#ffe4a0' : p.kind === 'fire' ? '#ffc18a' : '#a1eaff'); this.lv.burst(x, y, p.kind === 'fire' ? '#ffb36b' : '#9fe6ff', 12, 130, true);
      Audio.gem(p.kind === 'fire'); if (this.mult > 1) Audio.tone(440 * Math.pow(2, this.mult / 12 * 2), 0.12, 'triangle', 0.09, 0, 0.07);
    }
    collect(dt) {
      for (const g of this.gems) g.born = Math.min(1, g.born + dt * 4);
      for (const p of this.lv.players) {
        if (p.dead) continue; const cx = p.x + 13, cy = p.y + 23, near = (o, r) => Math.abs(cx - o.x) < 13 + r && Math.abs(cy - o.y) < 23 + r;
        for (const g of this.gems) if (!g.got && g.kind === p.kind && near(g, 13)) { g.got = true; this.count++; this.take(p, g.x, g.y, 50); if (this.job().id === 'clear') this.done++; this.refill = 0.7; }
        if (this.golden && near(this.golden, 15)) { const s = this.addTime(4); this.score += 100; this.pop(this.golden.x, this.golden.y, `+${Math.round(s)} s  +100`, '#ffe27a', 1.4); this.lv.burst(this.golden.x, this.golden.y, '#ffe27a', 26, 190, true); this.golden = null; this.goldT = 12; Audio.win(); Fx.flash('#ffe9a0', 0.18); }
        if (this.comet && near(this.comet, 17)) { const c = this.comet; this.comet = null; this.done = this.goal; this.score += 400; this.pop(c.x, c.y, 'Star caught! +400', '#ffe27a', 1.6); this.lv.burst(c.x, c.y, '#fff2b0', 40, 240, true); Audio.win(); Fx.shake(5); }
      }
      this.gems = this.gems.filter(g => !g.got);
    }
    end() {
      this.over = true; this.left = 0; const m = this.medal; Audio.win();
      Arcade.finish({ title: m ? NAMES[m - 1] + ' medal' : 'Time!', score: this.score, tone: 'gold', lines: [['Crystals', String(this.count)], ['Best chain', '×' + this.bestMult], ['Waves', String(this.wave - 1)], [m < 3 ? 'Next: ' + NAMES[m] : 'Arena', m < 3 ? MEDALS[this.mode][m].toLocaleString('en-US') : this.arena.name]] });
    }
    hud() { const j = this.job(); return { left: `${{ clear: 'Crystals', duet: 'Turns', comet: 'Catch the star', stomp: 'Blobs' }[j.id]}${j.id === 'comet' ? '' : ' ' + Math.min(this.done, this.goal) + '/' + this.goal}`, center: fmtTime(Math.ceil(Math.max(0, this.left))), right: this.score.toLocaleString('en-US') + (this.mult > 1 ? '  ×' + this.mult : '') }; }
    destroy() { $('creditLine').style.visibility = ''; $('toast').classList.remove('show'); this.lv.particles.length = 0; this.gems = []; this.blobs = []; }

    /* ---------------- drawing ---------------- */
    draw(g) {
      const lv = this.lv, t = still() ? 0 : Render.t; lv.gems = this.gems;
      const hidden = lv.players.filter(p => !p.dead && p.safe > 0 && !still() && Math.floor(this.t * 14) % 2); hidden.forEach(p => { p.dead = true; }); Render.frame(lv, 0); hidden.forEach(p => { p.dead = false; });
      g.setTransform(DPR, 0, 0, DPR, 0, 0); g.textAlign = 'center';
      if (this.flipWarn) for (const q of this.pools) { const n = LIQ[q.k === 'L' ? '~' : 'L'], pulse = still() ? 0.6 : 0.5 + 0.5 * Math.sin(this.t * 14); g.globalAlpha = this.flipWarn * pulse * 0.8; g.fillStyle = n.col; g.fillRect(q.x * T, 18.5 * T, q.w * T, T / 2); g.globalAlpha = 1; g.strokeStyle = n.top; g.lineWidth = 3; g.setLineDash([8, 6]); g.strokeRect(q.x * T + 2, 18 * T + 6, q.w * T - 4, T - 8); g.setLineDash([]); }
      for (const v of this.vents) this.drawVent(g, v, t);
      for (const b of this.blobs) this.drawBlob(g, b);
      if (this.golden) this.star(g, this.golden.x, this.golden.y + Math.sin(t * 4) * 3, 13, this.golden.left < 2.5 && Math.floor(this.golden.left * 6) % 2 ? 0.35 : 1, t, true);
      if (this.comet) { const c = this.comet; if (!still()) this.lv.particles.length < 260 && this.lv.particles.push({ x: c.x + rnd(-6, 6), y: c.y + rnd(-6, 6), vx: rnd(-20, 20), vy: rnd(10, 40), life: 0.6, t: 0, r: rnd(1.5, 3), color: '#ffe9a0', glow: true, g: 0 }); this.star(g, c.x, c.y, 19, 1, t * 1.6, false); }
      for (const r of this.rings) { const k = r.t / 0.5; g.globalAlpha = 1 - k; g.strokeStyle = r.c; g.lineWidth = 4 * (1 - k) + 1; g.beginPath(); g.arc(r.x, r.y, 14 + 38 * k, 0, 7); g.stroke(); g.globalAlpha = 1; }
      // Whoever should take the next crystal to raise the chain gets a gold marker.
      if (this.lastKind && this.chainT > 0) for (const p of lv.players) {
        if (p.dead) continue; const cx = p.x + 13, y = p.y - 34;
        if (this.solo || p.kind !== this.lastKind) { g.strokeStyle = '#ffe27a'; g.lineWidth = 3.4; g.beginPath(); g.arc(cx, y - 8, 8, -Math.PI / 2, -Math.PI / 2 + 6.283 * this.chainT / CHAIN); g.stroke(); g.fillStyle = '#ffe27a'; g.font = '900 10px Nunito, sans-serif'; if (!this.solo) g.fillText('×' + Math.min(MAX, this.mult + 1), cx, y - 4.5); else { g.beginPath(); g.arc(cx, y - 8, 3.4, 0, 7); g.fillStyle = this.lastKind === 'fire' ? '#7fd4ff' : '#ff9a4d'; g.fill(); } }
      }
      this.medalBar(g);
      if (this.left <= 10 && !this.over && this.ready <= 0) { g.globalAlpha = 0.16 + 0.2 * (this.left % 1); g.fillStyle = '#fff'; g.font = '900 230px Cinzel, Georgia, serif'; g.fillText(String(Math.ceil(this.left)), W / 2, 440); g.globalAlpha = 1; }
      if (this.ready > 0 || this.go > 0) { const n = Math.ceil(this.ready / 0.8); g.shadowColor = '#000'; g.shadowBlur = 16; g.fillStyle = '#fff'; g.font = '900 104px Cinzel, Georgia, serif'; g.globalAlpha = this.ready > 0 ? 1 : clamp(this.go * 1.6, 0, 1); g.fillText(this.ready > 0 ? String(Math.min(3, n)) : 'Go!', W / 2, 420); g.shadowBlur = 0; g.globalAlpha = 1; }
      if (this.banner) { const b = this.banner; g.globalAlpha = clamp(Math.min(b.t * 2.5, (b.full - b.t) * 5), 0, 1); g.shadowColor = '#020814'; g.shadowBlur = 14; g.fillStyle = '#fff'; g.font = '700 38px Cinzel, Georgia, serif'; g.fillText(b.text, W / 2, 222); g.font = '800 19px Nunito, sans-serif'; g.fillStyle = '#ffe49e'; g.fillText(b.sub || '', W / 2, 252); if (this.wave === 1 && this.ready > 0) { g.font = '700 14px Nunito, sans-serif'; g.fillStyle = '#d5ecf2'; g.fillText(this.arena.name, W / 2, 182); } g.shadowBlur = 0; g.globalAlpha = 1; }
    }
    drawVent(g, v, t) {
      const c = LIQ[v.k], x = v.x, live = v.state !== 'idle';
      g.fillStyle = '#131c2f'; g.strokeStyle = live ? c.top : '#8fa3b5'; g.lineWidth = 2; g.beginPath(); g.roundRect(x - 19, v.y - 6, 38, 8, 3); g.fill(); g.stroke(); for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(x + i * 10, v.y - 4); g.lineTo(x + i * 10, v.y); g.stroke(); }
      if (v.state === 'warn') {
        const k = 1 - v.t / 1.25; g.globalAlpha = 0.2 + 0.25 * k; g.fillStyle = c.col; g.fillRect(x - 17, v.y - 190, 34, 190); g.globalAlpha = 1; g.strokeStyle = c.top; g.lineWidth = 2; g.setLineDash([6, 7]); g.strokeRect(x - 17, v.y - 190, 34, 190); g.setLineDash([]);
        for (let i = 0; i < 5; i++) { const q = (hash(i, 3) + t * 1.6) % 1; g.globalAlpha = 1 - q; g.fillStyle = c.top; g.beginPath(); g.arc(x - 12 + i * 6, v.y - 8 - q * 38, 2.6, 0, 7); g.fill(); } g.globalAlpha = 1; this.sign(g, v.k, x, v.y - 205, c);
      } else if (v.state === 'blast' && v.h > 2) {
        const top = v.y - v.h, body = g.createLinearGradient(x - 17, 0, x + 17, 0); body.addColorStop(0, c.col); body.addColorStop(0.5, c.top); body.addColorStop(1, c.col); g.globalAlpha = 0.88; g.fillStyle = body; g.beginPath(); g.moveTo(x - 13, v.y - 4);
        for (let i = 0; i <= 8; i++) g.lineTo(x - 13 - Math.sin(t * 22 + i) * 4 - i * 0.6, v.y - 4 - v.h * i / 8); g.quadraticCurveTo(x, top - 26, x + 18, top); for (let i = 8; i >= 0; i--) g.lineTo(x + 13 + Math.sin(t * 19 + i * 1.3) * 4 + i * 0.6, v.y - 4 - v.h * i / 8); g.closePath(); g.fill(); g.globalAlpha = 1;
        const gl = g.createRadialGradient(x, top, 4, x, top, 60); gl.addColorStop(0, c.top + '88'); gl.addColorStop(1, c.top + '00'); g.fillStyle = gl; g.fillRect(x - 60, top - 60, 120, 120); this.sign(g, v.k, x, v.y - v.h * 0.5, c, 1);
      }
    }
    // Flame or drop, so the element reads without colour.
    sign(g, k, x, y, c, dark) {
      g.save(); g.translate(x, y); g.scale(1.5, 1.5); g.fillStyle = dark ? 'rgba(20,16,40,.6)' : c.top; g.beginPath(); g.moveTo(0, -7);
      if (k === 'L') { g.bezierCurveTo(6, -1, 5, 6, 0, 6); g.bezierCurveTo(-6, 6, -5.5, 0, -3, -2); g.quadraticCurveTo(-2, 0, -1, 0); g.quadraticCurveTo(-1.5, -4, 0, -7); } else { g.bezierCurveTo(7, 2, 4, 6.5, 0, 6.5); g.bezierCurveTo(-4, 6.5, -7, 2, 0, -7); } g.fill(); g.restore();
    }
    drawBlob(g, b) {
      const r = 19 * (b.grow || 0.05), flat = b.flat ? Math.max(0.12, 1 - b.flat * 6) : 1; g.save(); g.translate(b.x, b.y); g.globalAlpha = b.flat ? 1 - b.flat * 2 : 1; g.scale(2 - flat, flat * (still() || b.grow < 1 ? 1 : 1 + Math.sin(this.t * 9) * 0.05));
      const p = g.createRadialGradient(-5, -r * 1.3, 2, 0, -r * 0.8, r * 1.4); p.addColorStop(0, '#eaffb0'); p.addColorStop(0.45, '#8fd23c'); p.addColorStop(1, '#35701a'); g.shadowColor = '#9df04a'; g.shadowBlur = 12; g.fillStyle = p; g.beginPath(); g.moveTo(-r * 1.15, 0);
      g.bezierCurveTo(-r * 1.3, -r * 1.2, -r * 0.7, -r * 1.75, 0, -r * 1.75); g.bezierCurveTo(r * 0.7, -r * 1.75, r * 1.3, -r * 1.2, r * 1.15, 0); g.closePath(); g.fill(); g.shadowBlur = 0; g.strokeStyle = '#27530f'; g.lineWidth = 1.6; g.stroke();
      if (b.grow >= 1) { const d = b.dir * 3; for (const e of [-6, 6]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(e + d, -19, 4.6, b.flat ? 1 : 5.4, 0, 0, 7); g.fill(); g.fillStyle = '#1f3310'; g.beginPath(); g.arc(e + d * 1.5, -18, 2.3, 0, 7); g.fill(); } g.strokeStyle = '#1f3310'; g.lineWidth = 2; g.beginPath(); g.moveTo(-11 + d, -27); g.lineTo(-3 + d, -24); g.moveTo(11 + d, -27); g.lineTo(3 + d, -24); g.stroke(); g.beginPath(); g.arc(d, -7, 4, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      g.restore();
    }
    star(g, x, y, r, a, t, clock) {
      const gl = g.createRadialGradient(x, y, 2, x, y, r * 2.8); gl.addColorStop(0, 'rgba(255,232,140,.8)'); gl.addColorStop(1, 'rgba(255,220,110,0)'); g.globalAlpha = a; g.fillStyle = gl; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); g.save(); g.translate(x, y); g.rotate(Math.sin(t) * 0.3); g.fillStyle = '#ffd34f'; g.strokeStyle = '#7a4a0a'; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.52 : r, h = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(h) * q, Math.sin(h) * q); } g.closePath(); g.stroke(); g.fill(); g.fillStyle = '#fff6cf'; g.beginPath(); g.arc(-r * 0.2, -r * 0.25, r * 0.2, 0, 7); g.fill(); g.restore();
      if (clock) { g.font = '900 11px Nunito, sans-serif'; g.fillStyle = '#fff3c4'; g.fillText('+4 s', x, y + r + 14); } g.globalAlpha = 1;
    }
    medalBar(g) {
      const m = MEDALS[this.mode], x = 336, w = 480, y = 703, top = m[2], at = v => x + w * Math.sqrt(Math.min(1, v / top));
      g.fillStyle = 'rgba(6,14,28,.82)'; g.beginPath(); g.roundRect(x - 10, y - 9, w + 20, 18, 9); g.fill(); g.fillStyle = this.medal ? METAL[this.medal - 1] : '#7fd8c8'; g.beginPath(); g.roundRect(x, y - 4, Math.max(8, at(this.score) - x), 8, 4); g.fill();
      m.forEach((v, i) => { const mx = at(v), on = this.score >= v; g.fillStyle = on ? METAL[i] : '#22304a'; g.strokeStyle = METAL[i]; g.lineWidth = 2; g.beginPath(); g.arc(mx, y, 9, 0, 7); g.fill(); g.stroke(); g.font = '900 10px Nunito, sans-serif'; g.fillStyle = on ? '#2a1c05' : METAL[i]; g.fillText('BSG'[i], mx, y + 3.6); g.font = '800 11px Nunito, sans-serif'; g.fillStyle = '#f2f7f9'; g.shadowColor = '#000'; g.shadowBlur = 5; g.fillText(v.toLocaleString('en-US'), mx + 32, y + 4); g.shadowBlur = 0; });
    }
  }

  Arcade.register({
    id: 'rush', name: 'Crystal Rush', icon: '💎', accent: '#ffd76b', better: 'high', format: v => Math.round(v).toLocaleString('en-US'),
    tagline: 'Ninety seconds in one of four arenas. Alternate heroes to build the chain, dodge geysers and goo, and grab gold stars for more time.',
    players: [{ id: 'coop', label: 'Co-op' }, { id: 'solo', label: 'Solo' }],
    help: '', create: opts => new Rush(opts), arenas: ARENAS.length, medals: MEDALS
  });
})();
