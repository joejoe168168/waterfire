'use strict';
/* =========================================================================
   render-plus.js — the shared painter for every season and mode.
     Season 1 temples   one painted backdrop, ten palettes (Render.temple)
     Masonry, ice, crumbling stone, lifts and gates
     Pools              continuous liquid bodies with one surface
     Heroes             articulated, expressive, gravity aware
     Light              low resolution shade map + additive glows
     Effects            splashes, dust, bursts, iris wipe
     Quality            steps down when frames run long
   Nothing in this file changes collision, timing or saves.
   Safe to call with any Level: season and index may be missing or out of
   range, and `level.temple = 'frost'` picks a Season 1 look by name.
   ========================================================================= */
Settings.define('shapes', false);     // flame / drop marks for players who cannot rely on colour
Settings.define('quality', 'auto');   // 'auto' | 'high' | 'low'

(() => {
  const TAU = Math.PI * 2;
  const still = () => motionPreference.matches;
  const calm = () => still() ? 0 : Render.t;
  const HOT = { fire: '#ff8a36', water: '#3cbcff' };

  /* ------------------------- Season 1 temples -------------------------
     stone/seam/accent match the realm palettes of the later seasons.
     sky: colour laid over the painting; low/high: vertical grade; cap: how
     exposed ledges are finished; hang: what trails below them.            */
  const TEMPLES = [
    { id: 'forest',  from: 0,  stone: '#5f7468', seam: '#22332d', accent: '#a9d98a', sky: ['#1d6a5c', .12], high: '#0a2a2c', low: '#06171a', cap: 'moss', hang: 'vine', mote: 'firefly', motes: ['#c8ff9a', '#ffe9a8'], shade: .20 },
    { id: 'moon',    from: 7,  stone: '#58697a', seam: '#1d2a3a', accent: '#9fd0c8', sky: ['#24539a', .42], high: '#0a1c3c', low: '#060f22', cap: 'moss', hang: 'vine', mote: 'firefly', motes: ['#aee4ff', '#d8fff0'], shade: .24 },
    { id: 'dusk',    from: 14, stone: '#75695a', seam: '#30261f', accent: '#e2c37c', sky: ['#a55a24', .40], high: '#33200f', low: '#150d0a', cap: 'moss', hang: 'vine', mote: 'firefly', motes: ['#ffd98a', '#ffb870'], shade: .22 },
    { id: 'cinder',  from: 19, stone: '#5e4a47', seam: '#241617', accent: '#ff9a5c', sky: ['#b8401c', .40], high: '#1d0d12', low: '#3a130a', cap: 'ember', hang: 'root', mote: 'ember', motes: ['#ffb45e', '#ff7a3c'], shade: .26 },
    { id: 'crystal', from: 24, stone: '#4c6680', seam: '#17273c', accent: '#8fe2f5', sky: ['#1c7fb0', .55], high: '#08213c', low: '#0a1530', cap: 'crystal', hang: 'icicle', mote: 'glint', motes: ['#bdf4ff', '#d6ccff'], shade: .22 },
    { id: 'wind',    from: 29, stone: '#6c7d78', seam: '#263836', accent: '#c9ead0', sky: ['#4f9c98', .38], high: '#2a5a62', low: '#0e2a30', cap: 'grass', hang: 'vine', mote: 'wind', motes: ['#e4fff2', '#c8ecd8'], shade: .14 },
    { id: 'element', from: 34, stone: '#64596c', seam: '#251d30', accent: '#e7b98c', sky: ['#5a3f8c', .46], high: '#1c1436', low: '#1c0f1c', cap: 'inlay', hang: 'none', mote: 'duo', motes: ['#ffab66', '#7fd8ff'], shade: .22 },
    { id: 'light',   from: 39, stone: '#8a7c62', seam: '#3a2f22', accent: '#ffdf8e', sky: ['#d98e3a', .52], high: '#5c4020', low: '#1f170f', cap: 'gild', hang: 'none', mote: 'dust', motes: ['#fff0b8', '#ffe08a'], shade: .16 },
    { id: 'frost',   from: 44, stone: '#6a83a0', seam: '#20344f', accent: '#d8f1ff', sky: ['#5d9fd6', .60], high: '#1d416a', low: '#0d2140', cap: 'snow', hang: 'icicle', mote: 'snow', motes: ['#ffffff', '#cfeaff'], shade: .14 },
    { id: 'fairy',   from: 49, stone: '#6c5c80', seam: '#291d3a', accent: '#f3b6e8', sky: ['#8c3f9c', .48], high: '#34164a', low: '#0f2030', cap: 'bloom', hang: 'vine', mote: 'firefly', motes: ['#ffc4f2', '#b9ffe0'], shade: .20 },
    { id: 'dark',    from: 54, stone: '#43455c', seam: '#12131f', accent: '#9d92e0', sky: ['#1f2350', .72], high: '#070814', low: '#05050c', cap: 'rune', hang: 'root', mote: 'glint', motes: ['#a99cff', '#6fe0d0'], shade: .30 },
    { id: 'grand',   from: 59, stone: '#7b6380', seam: '#2c1a35', accent: '#ffd08a', sky: ['#b2487a', .50], high: '#3a1a52', low: '#2a0f14', cap: 'gild', hang: 'none', mote: 'dust', motes: ['#ffe3a4', '#ffb0c8'], shade: .18 }
  ];
  // Warm lamps in the living temples; the magical ones burn in their own colour.
  for (const t of TEMPLES) if (!['crystal', 'frost', 'fairy', 'dark'].includes(t.id)) t.lamp = '#ffc67a';
  const byId = Object.fromEntries(TEMPLES.map(t => [t.id, t]));
  Render.temple = level => {
    if (level && byId[level.temple]) return byId[level.temple];
    const i = Number.isFinite(level?.index) ? level.index : 0;
    let pick = TEMPLES[0];
    for (const t of TEMPLES) if (i >= t.from) pick = t;
    return pick;
  };

  /* ------------------------- small colour helpers ------------------------- */
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], t)).toString(16).padStart(2, '0')).join(''); };
  const alpha = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
  const layer = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  /* ------------------------- backdrop (cached by Render.background) ------------------------- */
  Render.paintTemple = function (g, level) {
    const th = this.temple(level), n = TEMPLES.indexOf(th), art = paintedForest, seed = (level.index || 0) + 1;
    const base = g.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, th.high); base.addColorStop(1, th.low);
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    if (art.complete && art.naturalWidth) {
      // Each temple looks into a different corner of the same painting.
      const zoom = 1 + [0, .1, .2, .34, .16, .5, .26, .12, .42, .3, .2, 0][n] , w = art.naturalWidth / zoom, h = w * H / W;
      const px = [0, 1, 0, .3, .9, .5, .2, .55, .7, .1, 0, .5][n] * (art.naturalWidth - w), py = [.6, .5, .4, 1, .2, 0, .8, .1, .1, 1, .6, .5][n] * Math.max(0, art.naturalHeight - h);
      g.save();
      if (n % 2) { g.translate(W, 0); g.scale(-1, 1); }
      g.drawImage(art, px, py, w, Math.min(h, art.naturalHeight), 0, 0, W, H);
      g.restore();
      g.save();
      g.globalCompositeOperation = 'color'; g.globalAlpha = th.sky[1]; g.fillStyle = th.sky[0]; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = .34; g.fillStyle = base; g.fillRect(0, 0, W, H);
      g.restore();
    }
    scenery(g, th, seed);
    // shade below ledges and beside walls seats the masonry in the scene
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (level.solid(x, y)) continue;
      const px = x * T, py = y * T;
      if (level.solid(x, y - 1)) { const s = g.createLinearGradient(0, py, 0, py + 22); s.addColorStop(0, 'rgba(0,0,0,.42)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(px, py, T, 22); }
      for (const side of [-1, 1]) if (level.solid(x + side, y)) {
        const from = side < 0 ? px : px + T, s = g.createLinearGradient(from, 0, from - side * 14, 0);
        s.addColorStop(0, 'rgba(0,0,0,.28)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(side < 0 ? px : px + T - 14, py, 14, T);
      }
    }
    hangings(g, level, th);
  };

  // Distant, low contrast shapes. Everything here is soft or vertical so it cannot pass for a ledge.
  function scenery(g, th, seed) {
    const rays = (colour, a, count = 6) => {
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < count; i++) {
        const x = 60 + i * (W / count) + hash(i, seed) * 90, w = 40 + hash(seed, i) * 60, ray = g.createLinearGradient(x, 0, x + 240, H);
        ray.addColorStop(0, alpha(colour, a)); ray.addColorStop(.85, alpha(colour, 0));
        g.fillStyle = ray; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w + 270, H); g.lineTo(x + 150, H); g.fill();
      }
      g.restore();
    };
    const bloom = (x, y, r, colour, a) => { const b = g.createRadialGradient(x, y, 0, x, y, r); b.addColorStop(0, alpha(colour, a)); b.addColorStop(1, alpha(colour, 0)); g.fillStyle = b; g.fillRect(x - r, y - r, r * 2, r * 2); };
    const spike = (x, base, w, h, colour, a, lean = 0) => { const f = g.createLinearGradient(0, base - h, 0, base); f.addColorStop(0, alpha(colour, a)); f.addColorStop(1, alpha(colour, 0)); g.fillStyle = f; g.beginPath(); g.moveTo(x - w, base); g.lineTo(x + lean - w * .35, base - h * .82); g.lineTo(x + lean, base - h); g.lineTo(x + lean + w * .5, base - h * .74); g.lineTo(x + w, base); g.fill(); };
    g.save();
    if (th.id === 'forest' || th.id === 'moon' || th.id === 'dusk') {
      rays(th.id === 'dusk' ? '#ffc37a' : th.id === 'moon' ? '#a9d8ff' : '#a8e8bd', .10);
      if (th.id === 'moon') bloom(W * .76, 130, 210, '#cfe8ff', .22);
    } else if (th.id === 'cinder') {
      for (let i = 0; i < 9; i++) spike(hash(i, 5) * W, H, 50 + hash(i, 6) * 60, 120 + hash(i, 7) * 220, '#1c0a0c', .34, 20 - hash(i, 8) * 40);
      bloom(W * .3, H + 40, 520, '#ff5a1e', .34); bloom(W * .82, H + 20, 420, '#ff8a3a', .26);
    } else if (th.id === 'crystal') {
      for (let i = 0; i < 16; i++) spike(hash(i, 15) * W, H + 20, 20 + hash(i, 16) * 34, 150 + hash(i, 17) * 330, i % 3 ? '#4fb6dd' : '#8b7be0', .20, 70 - hash(i, 18) * 140);
      rays('#9feaff', .08, 4);
    } else if (th.id === 'wind') {
      for (let i = 0; i < 14; i++) { const x = hash(i, 25) * W, y = 60 + hash(i, 26) * 420; g.save(); g.translate(x, y); g.scale(3.2, 1); bloom(0, 0, 60 + hash(i, 27) * 50, '#eafff8', .13); g.restore(); }
      rays('#f3ffe8', .10, 5);
    } else if (th.id === 'element') {
      bloom(0, H * .6, 620, '#ff6a2a', .30); bloom(W, H * .5, 620, '#2a9dff', .30);
    } else if (th.id === 'light') {
      rays('#fff0b4', .17, 8); bloom(W / 2, -60, 560, '#fff2c0', .34);
    } else if (th.id === 'frost') {
      for (let k = 0; k < 3; k++) {
        const band = g.createLinearGradient(0, 40 + k * 60, 0, 300 + k * 50);
        band.addColorStop(0, alpha(['#8affd8', '#8fd0ff', '#c3b2ff'][k], 0)); band.addColorStop(.5, alpha(['#8affd8', '#8fd0ff', '#c3b2ff'][k], .15)); band.addColorStop(1, alpha('#8fd0ff', 0));
        g.fillStyle = band; g.beginPath(); g.moveTo(0, 60 + k * 50);
        for (let x = 0; x <= W; x += 48) g.lineTo(x, 70 + k * 55 + Math.sin(x * .006 + k * 2 + seed) * 46);
        g.lineTo(W, 330 + k * 40); g.lineTo(0, 330 + k * 40); g.fill();
      }
      for (let i = 0; i < 7; i++) spike(hash(i, 35) * W, H, 120, 130 + hash(i, 36) * 150, '#dff2ff', .16);
    } else if (th.id === 'fairy') {
      for (let i = 0; i < 16; i++) bloom(hash(i, 45) * W, hash(i, 46) * H, 24 + hash(i, 47) * 66, i % 2 ? '#ff9fe6' : '#8fffe0', .15);
      rays('#ffc8f4', .08, 5);
    } else if (th.id === 'dark') {
      for (let i = 0; i < 8; i++) bloom(hash(i, 55) * W, H * .3 + hash(i, 56) * H * .7, 50 + hash(i, 57) * 60, i % 2 ? '#7a6cf0' : '#36c9b8', .12);
    } else {
      rays('#ffd9a0', .13, 7); bloom(W / 2, 80, 460, '#ffb7c8', .28); bloom(W * .15, H, 380, '#ff7a3a', .2); bloom(W * .85, H, 380, '#4aa8ff', .2);
    }
    const haze = g.createLinearGradient(0, H * .45, 0, H);
    haze.addColorStop(0, alpha(th.accent, 0)); haze.addColorStop(1, alpha(th.accent, .10));
    g.fillStyle = haze; g.fillRect(0, 0, W, H);
    g.restore();
  }

  function hangings(g, level, th) {
    if (th.hang === 'none') return;
    for (const v of level.vines || []) {
      const x = v.x + 10, y = v.y, len = 26 + v.len * 48;
      g.save(); g.lineCap = 'round';
      if (th.hang === 'icicle') {
        for (let i = 0; i < 4; i++) {
          const ix = x - 13 + i * 8, l = 6 + hash(v.x + i, y) * 17, f = g.createLinearGradient(0, y, 0, y + l);
          f.addColorStop(0, '#e6f7ffdd'); f.addColorStop(1, '#9fd6f540'); g.fillStyle = f;
          g.beginPath(); g.moveTo(ix - 3, y); g.lineTo(ix + 3, y); g.lineTo(ix, y + l); g.fill();
        }
      } else {
        const root = th.hang === 'root', ink = root ? mix(th.seam, th.accent, .22) : mix(th.seam, th.accent, .5);
        for (let k = 0; k < 2; k++) {
          const l = len * (k ? .6 : 1), bx = x + k * 8, sway = (hash(v.x, k) - .5) * 16;
          g.strokeStyle = alpha(ink, .85); g.lineWidth = root ? 2 : 1.6;
          g.beginPath(); g.moveTo(bx, y); g.bezierCurveTo(bx + sway, y + l * .35, bx - sway, y + l * .7, bx + sway * .4, y + l); g.stroke();
          if (root) continue;
          for (let i = 1; i < l / 10; i++) {
            const f = i / (l / 10), lx = bx + Math.sin(f * 5) * sway * .3, side = i % 2 ? 1 : -1;
            g.fillStyle = alpha(i % 3 ? th.accent : mix(th.accent, '#ffffff', .25), .62);
            g.beginPath(); g.ellipse(lx + side * 4, y + l * f, 4.4, 2.3, side * .7, 0, TAU); g.fill();
          }
        }
      }
      g.restore();
    }
  }

  Render.templeMotes = function (level) {
    const th = this.temple(level), t = calm(), n = this.quality ? 30 : 10;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const a = hash(i, 26), b = hash(i, 54), c = hash(i, 7), size = 1 + hash(i, 13) * 1.6;
      let x = a * W, y = b * H, tw = .5 + .5 * Math.sin(t * 1.3 + i * 2.1);
      ctx.fillStyle = th.motes[i & 1];
      if (th.mote === 'ember') { y = (b * H - t * (22 + c * 34)) % H; if (y < 0) y += H; x += Math.sin(t * .8 + i) * 14; }
      else if (th.mote === 'snow') { y = (b * H + t * (16 + c * 24)) % H; x = (a * W + Math.sin(t * .5 + i) * 24 + W) % W; tw = 1; }
      else if (th.mote === 'wind') {
        x = (a * W + t * (90 + c * 120)) % (W + 120) - 60; y += Math.sin(t + i) * 8;
        ctx.globalAlpha = .13 + c * .12; ctx.fillRect(x, y, 26 + c * 40, 1.2); continue;
      } else { y = (b * H - t * (3 + c * 6)) % H; if (y < 0) y += H; x += Math.sin(t * .3 + i) * 20; }
      ctx.globalAlpha = .18 + .34 * tw;
      ctx.beginPath(); ctx.arc(x, y, size, 0, TAU); ctx.fill();
    }
    ctx.restore();
  };

  /* ------------------------- masonry ------------------------- */
  const masonryAt = (level, x, y) => level.grid[y]?.[x] === SOLID;
  // Joined blocks of uneven width laid across the whole room, then clipped to the walls.
  function paintMasonry(g, level, th) {
    const solid = (x, y) => masonryAt(level, x, y), edge = (x, y) => x < 0 || y < 0 || x >= COLS || y >= ROWS || solid(x, y);
    const walls = new Path2D();
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (solid(x, y)) { let e = x; while (e + 1 < COLS && solid(e + 1, y)) e++; walls.rect(x * T, y * T, (e - x + 1) * T, T); x = e; }
    g.save(); g.clip(walls);
    g.fillStyle = th.seam; g.fillRect(0, 0, W, H);
    const block = (x, y, w, h, k) => {
      const tone = hash(k, y + 3), face = mix(th.stone, tone > .5 ? '#ffffff' : th.seam, Math.abs(tone - .5) * .34);
      g.fillStyle = face; g.beginPath(); g.roundRect(x + 1, y + 1, w - 2, h - 2, 2.5); g.fill();
      g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(x + 3, y + 1.5, w - 6, 2);
      g.fillStyle = 'rgba(0,0,0,.17)'; g.fillRect(x + 3, y + h - 4, w - 6, 2.5); g.fillRect(x + w - 3.5, y + 3, 2, h - 6);
      for (let i = 0; i < 4; i++) { g.fillStyle = hash(k + i, y) > .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.11)'; g.beginPath(); g.ellipse(x + 5 + hash(k, i + y) * (w - 10), y + 5 + hash(i, k + y) * (h - 10), 1 + hash(i, k) * 4, 1 + hash(k, i) * 2, 0, 0, TAU); g.fill(); }
      if (hash(k + 9, y) > .82) { g.strokeStyle = 'rgba(0,0,0,.26)'; g.lineWidth = 1.1; const cx = x + w * .4; g.beginPath(); g.moveTo(cx, y + 2); g.lineTo(cx + 5, y + h * .4); g.lineTo(cx - 1, y + h * .75); g.stroke(); }
    };
    for (let row = 0; row < ROWS; row++) {
      let x = -hash(row, 71) * 60, k = 0;
      while (x < W) {
        const w = 40 + hash(row * 7 + k, 13) * 58, id = row * 101 + k++;
        if (hash(id, 3) > .62) { const cut = w * (.35 + hash(id, 4) * .3), mid = 15 + hash(id, 6) * 6; block(x, row * T, w, mid, id); block(x, row * T + mid, cut, T - mid, id + 41); block(x + cut, row * T + mid, w - cut, T - mid, id + 83); }
        else block(x, row * T, w, T, id);
        x += w;
      }
    }
    // Deep stone recedes so the walkable edges carry the light.
    const depth = layer(COLS, ROWS), d = depth.getContext('2d');
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      let near = 3;
      for (let r = 1; r < 3 && near === 3; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (!edge(x + i, y + j)) near = Math.min(near, r);
      if (near > 1) { d.fillStyle = `rgba(0,0,0,${near === 2 ? .24 : .42})`; d.fillRect(x, y, 1, 1); }
    }
    g.imageSmoothingEnabled = true; g.drawImage(depth, 0, 0, W, H);
    g.restore();
    // edges, then one continuous finish along every exposed run
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (!solid(x, y)) continue;
      const px = x * T, py = y * T;
      g.fillStyle = th.seam;
      if (!edge(x - 1, y)) g.fillRect(px, py, 2, T);
      if (!edge(x + 1, y)) g.fillRect(px + T - 2, py, 2, T);
      if (!edge(x, y + 1)) { g.fillStyle = 'rgba(0,0,0,.30)'; g.fillRect(px, py + T - 9, T, 9); g.fillStyle = th.seam; g.fillRect(px, py + T - 3, T, 3); }
      if (edge(x, y - 1)) continue;
      const open = i => solid(i, y) && !edge(i, y - 1) && !level.liquidAt(i, y - 1);
      if (level.liquidAt(x, y - 1)) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(px, py, T, 5); continue; }
      if (open(x - 1)) continue;
      let e = x; while (open(e + 1)) e++;
      finish(g, th, px, py, (e - x + 1) * T, x * 31 + y * 17 + (level.index || 0));
    }
  }

  function finish(g, th, x, y, w, seed) {
    const at = i => hash(seed + i, i * 3 + 1);
    // A crisp lit line at the exact height heroes stand on, whatever the temple.
    const crust = (deep, colours, wobble) => {
      const f = g.createLinearGradient(0, y - 3, 0, y + deep + 4); f.addColorStop(0, colours[0]); f.addColorStop(1, colours[1]);
      g.fillStyle = f; g.beginPath(); g.moveTo(x, y);
      for (let i = 0; i <= w; i += 9) g.lineTo(x + i, y - (i && i < w ? at(i) * 2.4 : 0));
      for (let i = w; i >= 0; i -= 9) g.lineTo(x + i, y + deep * (.55 + at(i + 500) * wobble));
      g.closePath(); g.fill();
      g.strokeStyle = colours[2]; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y + .6);
      for (let i = 0; i <= w; i += 9) g.lineTo(x + i, y - (i && i < w ? at(i) * 2.4 : 0) + .4);
      g.stroke();
    };
    const blades = (step, h, colours) => { g.lineCap = 'round'; g.lineWidth = 1.5; for (let i = 5; i < w - 4; i += step) { if (at(i + 90) < .42) continue; for (let j = 0; j < 3; j++) { g.strokeStyle = colours[j % colours.length]; g.beginPath(); g.moveTo(x + i + j * 2, y); g.quadraticCurveTo(x + i + j * 2, y - h * .6, x + i + j * 4 - 4, y - h * (.7 + at(i + j) * .5)); g.stroke(); } } };
    const coping = (line, inner) => {
      g.fillStyle = th.seam; g.fillRect(x, y, w, 9); g.fillStyle = line; g.fillRect(x, y, w, 2.6); g.fillStyle = alpha(line, .4); g.fillRect(x, y + 6, w, 1.2);
      if (inner) for (let i = T / 2; i < w; i += T) inner(x + i, i / T | 0);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 1, y, w - 2, 1);
    };
    g.save();
    if (th.cap === 'moss' || th.cap === 'grass' || th.cap === 'bloom') {
      const top = th.cap === 'bloom' ? '#a98bd8' : mix(th.accent, '#4f9c55', th.cap === 'grass' ? .3 : .45), low = mix(th.seam, top, .45);
      crust(12, [top, low, mix(top, '#ffffff', .42)], .75);
      blades(th.cap === 'grass' ? 13 : 19, th.cap === 'grass' ? 9 : 6, [top, mix(top, '#ffffff', .3), low]);
      for (let i = 14; i < w - 10; i += 31) if (at(i + 7) > (th.cap === 'bloom' ? .35 : .74)) {
        const fx = x + i, c = th.cap === 'bloom' ? (at(i) > .5 ? '#ffb3e6' : '#a8ffe2') : '#d3f0ff';
        g.strokeStyle = low; g.lineWidth = 1.2; g.beginPath(); g.moveTo(fx, y); g.lineTo(fx + 1, y - 7); g.stroke();
        g.fillStyle = alpha(c, .25); g.beginPath(); g.arc(fx + 1, y - 8, 6, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(fx + 1, y - 8, 2.1, 0, TAU); g.fill();
      }
    } else if (th.cap === 'snow') {
      crust(11, ['#ffffff', '#a9cdec', '#ffffff'], .8);
    } else if (th.cap === 'ember') {
      crust(9, ['#3a2626', '#1d1214', '#ff9d5a'], .7);
      g.strokeStyle = '#ff7a35'; g.lineWidth = 1.2; g.globalAlpha = .75;
      for (let i = 9; i < w - 8; i += 21) if (at(i) > .4) { g.beginPath(); g.moveTo(x + i, y + 2); g.lineTo(x + i + 3, y + 6); g.lineTo(x + i - 1, y + 11); g.stroke(); }
    } else if (th.cap === 'crystal') {
      coping(th.accent, (cx, i) => { if (at(i) < .5) return; for (const [o, h, c] of [[-4, 7, '#7fcdf0'], [1, 10, '#c9f4ff'], [6, 6, '#a99cf0']]) { g.fillStyle = c; g.beginPath(); g.moveTo(cx + o - 2.4, y); g.lineTo(cx + o - 1, y - h); g.lineTo(cx + o + 2.4, y); g.fill(); } });
    } else if (th.cap === 'rune') {
      coping(th.accent, (cx, i) => { g.fillStyle = i % 2 ? '#6fe0d0' : th.accent; g.beginPath(); g.moveTo(cx, y + 3.6); g.lineTo(cx + 3, y + 6.4); g.lineTo(cx, y + 9); g.lineTo(cx - 3, y + 6.4); g.fill(); });
    } else if (th.cap === 'inlay') {
      coping(th.accent, (cx, i) => { g.fillStyle = i % 2 ? '#58c6ff' : '#ff9048'; g.fillRect(cx - 7, y + 4, 14, 2.6); });
    } else {
      coping(th.accent, cx => { g.fillStyle = alpha(th.accent, .85); g.beginPath(); g.arc(cx, y + 5, 2.4, 0, TAU); g.fill(); g.fillRect(cx - 11, y + 4.4, 6, 1.4); g.fillRect(cx + 5, y + 4.4, 6, 1.4); });
    }
    g.restore();
  }

  const terrain = { canvas: null, def: null };
  Render.terrainKey = null;
  function readTerrain(level) {
    let sig = 7;
    for (let y = 0; y < ROWS; y++) for (let x = 0, row = level.grid[y]; x < COLS; x++) sig = (sig * 31 + (row[x] === SOLID ? 1 : 2) + (level.liquidAt(x, y) ? 4 : 0)) | 0;
    const key = sig + ':' + DPR + ':' + level.season + ':' + level.index + ':' + (level.temple || '');
    if (Render.terrainKey !== key || terrain.def !== level.def) {
      const c = terrain.canvas || (terrain.canvas = layer(W * DPR, H * DPR)), g = c.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(DPR, 0, 0, DPR, 0, 0);
      if (!Render.paintRealm(g, level)) paintMasonry(g, level, Render.temple(level));
      Render.terrainKey = key; terrain.def = level.def;
    }
    return terrain.canvas;
  }
  // Inside Render.frame the masonry is already part of the scene; other callers get it on its own.
  Render.tiles = function (level) { if (sceneOf !== level) ctx.drawImage(readTerrain(level), 0, 0, W, H); };
  // The same picture once more, for a season that moves something between backdrop and stone.
  Render.stoneAgain = function (level) { ctx.drawImage(readTerrain(level), 0, 0, W, H); };

  /* Everything that stands still, flattened: backdrop, masonry, pool depths and room shade.
     Each frame then starts with a single opaque blit. Heroes, crystals and devices are drawn
     above the shade, so they stay bright against the room. */
  let inFrame = false, sceneOf = null, stage = null;
  Render.sceneKey = null;
  Render.scene = function (level) {
    sceneOf = null;
    if (!inFrame) return false;
    this.backdrop(level);
    const walls = readTerrain(level), wet = level.liquids.length ? readPools(level) : null, shade = !level.dark && this.quality ? shadeOf(level) : null;
    const key = [this.terrainKey, pools.key, shade && shade.key, this.quality, !!level.dark].join('|');
    if (this.sceneKey !== key || !stage || stage.def !== level.def) {
      if (!stage || stage.canvas.width !== canvas.width) { const c = layer(canvas.width, canvas.height); stage = { canvas: c, g: c.getContext('2d', { alpha: false }) }; }
      const g = stage.g; g.setTransform(DPR, 0, 0, DPR, 0, 0);
      g.drawImage(this.bgCache, 0, 0, W, H); if (wet) fillBodies(g, wet.bodies); g.drawImage(walls, 0, 0, W, H);
      if (shade) g.drawImage(shade.map, 0, 0, W, H); else if (!level.dark && !this.paletteOf(level).bright) g.drawImage(cornerMap(), 0, 0, W, H);
      this.sceneKey = key; stage.def = level.def;
    }
    ctx.drawImage(stage.canvas, 0, 0, W, H); sceneOf = level;
    return true;
  };

  /* ------------------------- ice and crumbling stone ------------------------- */
  const stamps = new Map();
  function stamp(key, w, h, draw) {
    key += '@' + DPR;
    if (!stamps.has(key)) { const c = layer(Math.ceil(w * DPR), Math.ceil(h * DPR)), g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); draw(g); stamps.set(key, c); }
    return stamps.get(key);
  }
  Render.ice = function (level) {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (level.grid[y][x] !== ICE) continue;
      const ice = (i, j) => level.grid[j]?.[i] === ICE, top = !level.solid(x, y - 1), l = ice(x - 1, y), r = ice(x + 1, y), below = ice(x, y + 1) || level.solid(x, y + 1), v = (x * 3 + y) & 3;
      ctx.drawImage(stamp(`ice${+top}${+l}${+r}${+below}${v}`, T, T, g => {
        const f = g.createLinearGradient(0, 0, 0, T); f.addColorStop(0, '#d7f3ff'); f.addColorStop(.3, '#9fd6f3'); f.addColorStop(1, '#6aa6d6');
        g.fillStyle = f; g.fillRect(0, 0, T, T);
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.3; g.beginPath();
        for (let i = 0; i < 3; i++) { const sx = 4 + hash(v, i) * 22, sy = 9 + hash(i, v) * 16; g.moveTo(sx, sy); g.lineTo(sx + 9, sy + 8); }
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(6 + v * 5, 0); g.lineTo(17 + v * 5, 0); g.lineTo(3 + v * 5, T); g.lineTo(-8 + v * 5, T); g.fill();
        if (top) { g.fillStyle = '#fafeff'; g.fillRect(0, 0, T, 4); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(0, 4, T, 2.5); }
        g.fillStyle = 'rgba(50,110,165,.65)'; if (!l) g.fillRect(0, 0, 1.6, T); if (!r) g.fillRect(T - 1.6, 0, 1.6, T); if (!below) g.fillRect(0, T - 2.5, T, 2.5);
      }), x * T, y * T, T, T);
    }
  };
  Render.crumbles = function (level) {
    const th = this.paletteOf(level);
    for (const k of level.crumbles || []) {
      const px = k.x * T, py = k.y * T;
      if (k.broken > 0) {
        // an empty socket; the bar shows how soon the stone knits back together
        ctx.save(); ctx.strokeStyle = 'rgba(230,206,160,.34)'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 5]); ctx.strokeRect(px + 3, py + 3, T - 6, T - 6);
        ctx.fillStyle = 'rgba(240,212,160,.55)'; ctx.fillRect(px + 5, py + T - 7, (T - 10) * (1 - Math.min(1, k.broken / CRUMBLE_BACK)), 3); ctx.restore();
        continue;
      }
      const rattle = k.shake > .05 && !still() ? Math.sin(this.t * 60 + k.x) * k.shake * 1.8 : 0, v = Math.floor(hash(k.x * 5, k.y * 3) * 4);
      ctx.drawImage(stamp('crumb' + th.stone + v, T, T, g => {
        const body = mix(th.stone, '#d9bd8a', .42);
        g.fillStyle = th.seam; g.fillRect(0, 0, T, T);
        const chunk = (pts, tone) => { g.fillStyle = mix(body, tone > 0 ? '#ffffff' : '#000000', Math.abs(tone)); g.beginPath(); pts.forEach(([a, b], i) => { a = v & 1 ? T - a : a; b = v & 2 ? T - b : b; i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); g.fill(); };
        chunk([[1, 1], [15, 1], [18, 13], [8, 20], [1, 17]], .12); chunk([[17, 1], [35, 1], [35, 12], [20, 13]], .02); chunk([[1, 19], [8, 22], [13, 35], [1, 35]], -.1);
        chunk([[20, 15], [35, 14], [35, 35], [25, 35], [18, 24]], -.04); chunk([[10, 22], [18, 15], [16, 25], [23, 35], [15, 35]], -.2);
        g.fillStyle = 'rgba(255,240,205,.6)'; g.fillRect(1, 0, T - 2, 2); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, T - 3, T, 3);
      }), px + rattle, py, T, T);
      if (k.shake > .05) { ctx.fillStyle = `rgba(255,140,70,${k.shake * .34})`; ctx.fillRect(px + rattle, py, T, T); }
      if (k.pop > 0) { ctx.strokeStyle = `rgba(255,240,200,${k.pop * .8})`; ctx.lineWidth = 2.5; ctx.strokeRect(px + 1, py + 1, T - 2, T - 2); }
    }
  };

  /* ------------------------- pools ------------------------- */
  const LIQUID = {
    lava: { rim: '#fff0a0', top: '#ff8a2c', mid: '#ef4a17', deep: '#8f1a0c', glow: '#ff7a2a', up: .62 },
    water: { rim: '#d9f8ff', top: '#4cb8f2', mid: '#1f7fcb', deep: '#0d3a7e', glow: '#4ab6ff', up: .32 },
    goo: { rim: '#efffa8', top: '#a5e23c', mid: '#5fae22', deep: '#255c12', glow: '#9cf04a', up: .42 }
  };
  // Seamless animated detail: caustics for water, cooling crust for lava, bubbles for goo.
  const textures = {};
  function texture(kind) {
    if (textures[kind]) return textures[kind];
    const S = 180, c = layer(S, S), g = c.getContext('2d');
    const wrap = draw => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.save(); g.translate(ox, oy); draw(); g.restore(); } };
    for (let i = 0; i < (kind === 'water' ? 15 : 13); i++) {
      const x = hash(i, 61) * S, y = hash(i, 62) * S, w = 16 + hash(i, 63) * 30;
      wrap(() => {
        if (kind === 'water') { g.strokeStyle = 'rgba(190,240,255,.20)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w / 2, y - 8, x, y); g.quadraticCurveTo(x + w / 2, y + 8, x + w, y); g.stroke(); }
        else if (kind === 'lava') {
          const hot = i % 3 === 0, b = g.createRadialGradient(0, 0, 0, 0, 0, w);
          b.addColorStop(0, hot ? 'rgba(255,190,80,.34)' : 'rgba(80,10,8,.40)'); b.addColorStop(.6, hot ? 'rgba(255,150,60,.12)' : 'rgba(80,10,8,.22)'); b.addColorStop(1, 'rgba(120,20,8,0)');
          g.translate(x, y); g.rotate(hash(i, 65) * .5 - .25); g.scale(1, .34 + hash(i, 64) * .2); g.fillStyle = b; g.fillRect(-w, -w, w * 2, w * 2);
        }
        else { g.strokeStyle = 'rgba(232,255,160,.26)'; g.lineWidth = 1.3; g.beginPath(); g.arc(x, y, 2 + w * .16, 0, TAU); g.stroke(); }
      });
    }
    return (textures[kind] = c);
  }

  const pools = { key: null, level: null, data: null };
  function readPools(level) {
    let key = level.liquids.length;
    for (const l of level.liquids) key = (key * 33 + l.x * 41 + l.y * 7 + l.kind.length) | 0;
    if (pools.level === level && pools.key === key) return pools.data;
    pools.level = level; pools.key = key;
    const grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(null));
    for (const l of level.liquids) if (grid[l.y]) grid[l.y][l.x] = l.kind;
    // A same-colour crystal sits *in* its pool; without this it would leave a dry square hole.
    for (const m of level.gems) {
      const x = Math.floor(m.x / T), y = Math.floor(m.y / T), kind = m.kind === 'fire' ? 'lava' : m.kind === 'water' ? 'water' : null;
      if (kind && grid[y] && !grid[y][x] && !level.solid(x, y) && grid[y][x - 1] === kind && grid[y][x + 1] === kind) grid[y][x] = kind;
    }
    // Pockets sealed inside a pool (under a surface, walled by liquid or stone) read as liquid too.
    for (let pass = 0; pass < 4; pass++) for (let y = 1; y < ROWS; y++) for (let x = 1; x < COLS - 1; x++) {
      const k = grid[y - 1][x]; if (!k || grid[y][x] || level.solid(x, y)) continue;
      const side = i => grid[y][i] === k || level.solid(i, y);
      if (side(x - 1) && side(x + 1) && (grid[y][x - 1] === k || grid[y][x + 1] === k)) grid[y][x] = k;
    }
    const at = (x, y) => grid[y]?.[x] || null, runs = [], falls = [], bodies = [], seen = new Set();
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const k = at(x, y); if (!k || seen.has(y * COLS + x)) continue;
      const open = i => !at(i, y) && !level.solid(i, y);
      if ((at(x, y - 1) === k || at(x, y + 1) === k) && at(x - 1, y) !== k && at(x + 1, y) !== k) {
        let e = y, air = 0; while (at(x, e) === k && at(x - 1, e) !== k && at(x + 1, e) !== k) { if ((!at(x - 1, e) && !level.solid(x - 1, e)) || (!at(x + 1, e) && !level.solid(x + 1, e))) air++; e++; }
        if (air && e - y > 1) { falls.push({ kind: k, x, y0: y, y1: e, lands: !level.solid(x, e) ? null : e * T }); for (let j = y; j < e; j++) seen.add(j * COLS + x); continue; }
      }
      // flood one connected body
      const cells = [[x, y]], body = { kind: k, x0: x, x1: x, y0: y, y1: y, path: new Path2D(), clip: new Path2D() }; seen.add(y * COLS + x);
      for (let i = 0; i < cells.length; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cells[i][0] + dx, ny = cells[i][1] + dy, id = ny * COLS + nx; if (at(nx, ny) === k && !seen.has(id)) { seen.add(id); cells.push([nx, ny]); } }
      const own = new Set(cells.map(([a, b]) => b * COLS + a));
      cells.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      for (let i = 0; i < cells.length;) {
        const [cx, cy] = cells[i], capped = own.has((cy - 1) * COLS + cx) || level.solid(cx, cy - 1); let e = i;
        while (e + 1 < cells.length && cells[e + 1][1] === cy && cells[e + 1][0] === cells[e][0] + 1 && (own.has((cy - 1) * COLS + cells[e + 1][0]) || level.solid(cells[e + 1][0], cy - 1)) === capped) e++;
        const w = (cells[e][0] - cx + 1) * T, top = capped ? 0 : T * .5;
        if (capped) body.path.rect(cx * T, cy * T, w, T + (own.has((cy + 1) * COLS + cx) ? 1 : 0)); body.clip.rect(cx * T, cy * T + top + 4, w, T - top - 4);
        if (!capped) runs.push({ kind: k, body, x0: cx * T, x1: cx * T + w, y: cy * T + T * .5, openL: open(cx - 1), openR: open(cells[e][0] + 1) });
        body.x0 = Math.min(body.x0, cx); body.x1 = Math.max(body.x1, cells[e][0]); body.y1 = Math.max(body.y1, cy); i = e + 1;
      }
      bodies.push(body);
    }
    return (pools.data = { runs, falls, bodies, grid });
  }
  Render.poolsOf = readPools;

  const wave = (kind, x, t, amp) => kind === 'lava' ? (Math.sin(t * 1.5 + x * .045) * 1.7 + Math.sin(t * 2.3 + x * .11) * .8) * amp
    : (Math.sin(t * 2.8 + x * .06) * 1.7 + Math.sin(t * 4.6 + x * .13) * .9) * amp;

  function fillBodies(g, bodies) {
    for (const b of bodies) {
      const c = LIQUID[b.kind], f = g.createLinearGradient(0, b.y0 * T + 10, 0, (b.y1 + 1) * T);
      f.addColorStop(0, c.top); f.addColorStop(Math.min(.5, 26 / ((b.y1 - b.y0 + 1) * T)), c.mid); f.addColorStop(1, b.y1 > b.y0 ? c.deep : mix(c.mid, c.deep, .55));
      b.fill = f; g.fillStyle = f; g.fill(b.path);
    }
  }

  Render.liquids = function (level) {
    if (!level.liquids.length) return;
    const t = calm(), { runs, falls, bodies } = readPools(level), rich = this.quality > 0;
    ctx.save();
    for (const run of runs) { // light cast upward; drawn first so the pool itself stays crisp
      const c = LIQUID[run.kind], w = run.x1 - run.x0;
const E = 20, sprite = stamp('up' + run.kind, 60, 48, g => {
        const f = g.createLinearGradient(0, 48, 0, 0); f.addColorStop(0, alpha(c.glow, c.up)); f.addColorStop(.4, alpha(c.glow, c.up * .35)); f.addColorStop(1, alpha(c.glow, 0)); g.fillStyle = f; g.fillRect(0, 0, 60, 48);
        g.globalCompositeOperation = 'destination-in'; const e = g.createLinearGradient(0, 0, 60, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1 / 3, '#000'); e.addColorStop(2 / 3, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = e; g.fillRect(0, 0, 60, 48);
      }), px = sprite.width / 60, y = run.y - 44;
      ctx.drawImage(sprite, 0, 0, E * px, sprite.height, run.x0 - 12, y, E, 48);
      ctx.drawImage(sprite, E * px, 0, E * px, sprite.height, run.x0 - 12 + E, y, w + 24 - E * 2, 48);
      ctx.drawImage(sprite, E * 2 * px, 0, E * px, sprite.height, run.x1 + 12 - E, y, E, 48);
    }
    if (sceneOf !== level) fillBodies(ctx, bodies);
    for (const run of runs) {
      const c = LIQUID[run.kind], amp = still() ? .5 : 1, pts = [];
      const near = level.players.filter(p => !p.dead && p.x + p.w > run.x0 && p.x < run.x1 && p.y + p.h > run.y - 6 && p.y < run.y + 60);
      for (let x = run.x0; ; x = Math.min(run.x1, x + 9)) {
        let y = run.y + wave(run.kind, x, t, amp);
        if (!still()) for (const p of near) { const d = Math.abs(x - p.x - p.w / 2); if (d < 46) y += Math.sin(d * .24 - this.t * 11) * (1 - d / 46) * (1 + Math.min(1, Math.abs(p.vx) / 160) * 3); }
        pts.push(x, y); if (x >= run.x1) break;
      }
      const base = run.y + T * .5 + 1, n = pts.length;
      if (run.openL) { pts[1] = run.y + 8; pts[0] += 1; if (n > 4) pts[3] = Math.max(pts[3], run.y + 1); } // a rounded lip where a puddle meets open floor
      if (run.openR) { pts[n - 1] = run.y + 8; pts[n - 2] -= 1; if (n > 4) pts[n - 3] = Math.max(pts[n - 3], run.y + 1); }
      ctx.fillStyle = run.body.fill; ctx.beginPath(); ctx.moveTo(run.x0, base);
      for (let i = 0; i < n; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.lineTo(run.x1, base); ctx.fill();
      const line = (dy, colour, width, a) => { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.globalAlpha = a; ctx.beginPath(); for (let i = 0; i < pts.length; i += 2) i ? ctx.lineTo(pts[i], pts[i + 1] + dy) : ctx.moveTo(pts[i], pts[i + 1] + dy); ctx.stroke(); ctx.globalAlpha = 1; };
      line(4, c.rim, 3, .22); line(.6, c.rim, 2, .95);
    }
    if (rich) for (const b of bodies) {
      ctx.save(); ctx.clip(b.clip);
      const S = 180, tex = texture(b.kind), sx = b.kind === 'water' ? t * 9 : b.kind === 'lava' ? t * 5 : t * 2, sy = b.kind === 'goo' ? -t * 9 : Math.sin(t * .4) * 6;
      const x0 = b.x0 * T, x1 = (b.x1 + 1) * T, y0 = b.y0 * T, y1 = (b.y1 + 1) * T;
      for (let x = Math.floor((x0 - sx) / S) * S + sx; x < x1; x += S) for (let y = Math.floor((y0 - sy) / S) * S + sy; y < y1; y += S) ctx.drawImage(tex, x, y);
      ctx.restore();
    }
    for (const f of falls) {
      const c = LIQUID[f.kind], x = f.x * T, y0 = f.y0 * T, h = (f.y1 - f.y0) * T;
      this.glow(x + T / 2, y0 + h / 2, T * 1.5, c.glow, .45, h / (T * 2.4));
      ctx.drawImage(stamp('fall' + f.kind, T, 8, g => { const s = g.createLinearGradient(0, 0, T, 0); s.addColorStop(0, c.deep); s.addColorStop(.22, c.mid); s.addColorStop(.5, c.top); s.addColorStop(.78, c.mid); s.addColorStop(1, c.deep); g.fillStyle = s; g.fillRect(3, 0, T - 6, 8); }), x, y0, T, h);
      ctx.strokeStyle = c.rim; ctx.lineWidth = 1.6; ctx.globalAlpha = .62; ctx.beginPath();
      for (let k = 0; k < 4; k++) for (let y = (t * (95 + k * 28) + k * 23) % 44 - 44; y < h; y += 44) { const a = Math.max(0, y), b = Math.min(h, y + 17); if (b > a) { ctx.moveTo(x + 8 + k * 6.6, y0 + a); ctx.lineTo(x + 8 + k * 6.6, y0 + b); } }
      ctx.stroke(); ctx.globalAlpha = 1;
      if (f.lands) for (let k = 0; k < 4; k++) { const a = (t * 1.6 + k / 4) % 1; ctx.globalAlpha = (1 - a) * .6; ctx.fillStyle = c.rim; ctx.beginPath(); ctx.arc(x + T / 2 + (k - 1.5) * 9 * (1 + a), f.lands - 3 - Math.sin(a * Math.PI) * 9, 2.4 * (1 - a * .5), 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    if (rich) for (const run of runs) { // embers, glints and popping bubbles
      const c = LIQUID[run.kind], w = run.x1 - run.x0;
      ctx.fillStyle = c.rim;
      for (let i = 0; i < w / 40; i++) {
        const seed = hash(i + run.x0, run.y), a = (t * (run.kind === 'lava' ? .34 : .5) + seed * 5) % 1, x = run.x0 + 6 + hash(i, run.x0 + Math.floor(t * (run.kind === 'lava' ? .34 : .5) + seed * 5)) * (w - 12);
        if (run.kind === 'lava') { ctx.globalAlpha = (1 - a) * .85; ctx.beginPath(); ctx.arc(x + Math.sin(a * 6 + i) * 6, run.y - a * 44, 1.9 * (1 - a * .6), 0, TAU); ctx.fill(); }
        else if (run.kind === 'goo') { ctx.globalAlpha = .8; ctx.strokeStyle = c.rim; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, run.y + 8 - a * 9, 1 + a * 3.4, 0, TAU); ctx.stroke(); }
        else { ctx.globalAlpha = Math.sin(a * Math.PI) * .7; ctx.fillRect(x, run.y + 5 + seed * 5, 5 + seed * 9, 1.3); }
      }
      ctx.globalAlpha = 1;
    }
    if (Settings.get('shapes')) for (const run of runs) for (let x = run.x0 + T / 2; x < run.x1; x += T * 2) mark(run.kind, x, run.y + 11, 6.5);
    ctx.restore();
  };

  /* ------------------------- shape marks (colour-blind aid) ------------------------- */
  const GLYPH = {
    fire: 'M0 -9 Q9 0 5 6 Q0 10 -5 6 Q-9 1 -4 -4 L-2 0 Q1 -4 0 -9Z', water: 'M0 -9 Q12 7 0 8 Q-12 7 0 -9Z', goo: 'M-6 -6 L6 6 M6 -6 L-6 6'
  };
  GLYPH.lava = GLYPH.fire;
  function mark(kind, x, y, r) {
    const flame = kind === 'fire' || kind === 'lava';
    ctx.drawImage(stamp('mark' + kind, 32, 32, g => {
      g.translate(16, 16); g.fillStyle = flame ? '#2b0d05' : kind === 'goo' ? '#132a05' : '#041f3b'; g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.beginPath(); if (flame) { g.moveTo(0, -14); g.lineTo(14, 0); g.lineTo(0, 14); g.lineTo(-14, 0); g.closePath(); } else if (kind === 'goo') g.rect(-12, -12, 24, 24); else g.arc(0, 0, 13, 0, TAU);
      g.fill(); g.stroke(); const p = new Path2D(GLYPH[kind]); g.scale(.82, .82);
      if (kind === 'goo') { g.lineWidth = 3.4; g.lineCap = 'round'; g.stroke(p); } else { g.fillStyle = '#fff'; g.fill(p); }
    }), x - r, y - r, r * 2, r * 2);
  }
  const gems = Render.gems;
  Render.gems = function (level) {
    gems.call(this, level);
    if (Settings.get('shapes')) for (const m of level.gems) if (!m.got && m.kind !== 'white') mark(m.kind, m.x + 11, m.y + 10 + Math.sin(calm() * 3 + m.ph) * 2.5, 9);
  };
  const doors = Render.doors, doorState = new WeakMap();
  Render.doors = function (level) {
    doors.call(this, level);
    for (const d of level.doors) {
      const x = d.x + d.w / 2;
      if (d.occupied && !doorState.get(d)) { fx.ring(x, d.y + d.h / 2, d.kind === 'fire' ? '#ffd59a' : '#b5efff', 52); fx.sparkle(x, d.y + d.h - 6, d.kind === 'fire' ? '#ffc070' : '#9fe6ff', 12); }
      doorState.set(d, d.occupied);
      if (Settings.get('shapes')) mark(d.kind, x, d.y + d.h - 15, 13);
      if (d.occupied && !level.done && this.isTemple(level)) caption(d.kind === 'fire' ? 'Waiting for Jac' : 'Waiting for Jay', x, d.y - 28, '#eafff4', 12);
    }
  };
  const elemSigil = Render.elemSigil;
  Render.elemSigil = function (only, x, y) { if (Settings.get('shapes')) mark(only, x, y, 10); else elemSigil.call(this, only, x, y); };

  function caption(text, x, y, colour, size) {
    ctx.save(); ctx.textAlign = 'center'; ctx.font = `800 ${size}px Nunito, "Trebuchet MS", sans-serif`; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(4,16,24,.85)'; ctx.lineWidth = 3.5; ctx.strokeText(text, x, y); ctx.fillStyle = colour; ctx.fillText(text, x, y); ctx.restore();
  }

  /* ------------------------- lifts, ferries, gates, counterweights ------------------------- */
  const wheels = new WeakMap();
  function wheelOf(level, p) { // hang each counterweight from a wheel just above its highest stop
    if (wheels.has(p)) return wheels.get(p);
    const mine = p.pulley.a === p, high = mine ? Math.min(p.ay, p.ay + p.pulley.dy) : Math.min(p.ay, p.ay - p.pulley.dy), x = p.ax + p.w / 2;
    let cell = Math.floor(high / T) - 1, stop = Math.max(0, cell - 2);
    while (cell > stop && !level.solid(Math.floor(x / T), cell)) cell--;
    const at = { x, y: (level.solid(Math.floor(x / T), cell) ? cell + 1 : cell) * T + 9 };
    wheels.set(p, at); return at;
  }
  Render.platforms = function (level) {
    const th = this.paletteOf(level), t = calm();
    ctx.save(); ctx.lineCap = 'round';
    for (const p of level.plats) {
      if (p.pulley) {
        const at = wheelOf(level, p), mate = wheelOf(level, p.pulley.a === p ? p.pulley.b : p.pulley.a);
        ctx.strokeStyle = alpha(th.accent, .6); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(p.x + 8, p.y); ctx.lineTo(at.x, at.y + 5); ctx.lineTo(p.x + p.w - 8, p.y); ctx.stroke();
        if (p.pulley.a === p) { ctx.globalAlpha = .4; ctx.setLineDash([3, 6]); ctx.beginPath(); ctx.moveTo(at.x, at.y); ctx.lineTo(mate.x, mate.y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
        ctx.fillStyle = th.seam; ctx.strokeStyle = th.accent; ctx.beginPath(); ctx.arc(at.x, at.y, 7, 0, TAU); ctx.fill(); ctx.stroke();
        const a = p.pulley.off * .06; ctx.beginPath(); ctx.moveTo(at.x - Math.cos(a) * 5, at.y - Math.sin(a) * 5); ctx.lineTo(at.x + Math.cos(a) * 5, at.y + Math.sin(a) * 5); ctx.stroke();
      } else if (p.bx !== p.ax || p.by !== p.ay) {
        // the route, with a stop mark at each end, instead of chains to the ceiling
        const on = p.auto || (p.id && level.trigger(p.id)), cx = p.w / 2, cy = p.h / 2;
        ctx.strokeStyle = on ? th.accent : mix(th.accent, th.seam, .3); ctx.globalAlpha = on ? .5 : .3; ctx.lineWidth = 1.6; ctx.setLineDash([2, 8]); ctx.lineDashOffset = on ? -t * 16 : 0;
        ctx.beginPath(); ctx.moveTo(p.ax + cx, p.ay + cy); ctx.lineTo(p.bx + cx, p.by + cy); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = ctx.strokeStyle; ctx.globalAlpha += .15;
        for (const [ex, ey] of [[p.ax, p.ay], [p.bx, p.by]]) { ctx.beginPath(); ctx.moveTo(ex + cx, ey + cy - 4); ctx.lineTo(ex + cx + 4, ey + cy); ctx.lineTo(ex + cx, ey + cy + 4); ctx.lineTo(ex + cx - 4, ey + cy); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
    }
    for (const p of level.plats) {
      const { x, y, w, h } = p, on = p.id && level.trigger(p.id), moss = this.isTemple(level) && (th.cap === 'moss' || th.cap === 'grass');
      ctx.drawImage(stamp(`${p.gate ? 'gate' : 'slab'}${w}x${h}${th.stone}${+moss}`, w, h, g => {
        const f = p.gate ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, 0, 0, h);
        f.addColorStop(0, mix(th.stone, '#ffffff', .18)); f.addColorStop(.5, th.stone); f.addColorStop(1, mix(th.stone, th.seam, .75));
        g.fillStyle = th.seam; g.beginPath(); g.roundRect(0, 0, w, h, 3); g.fill(); g.fillStyle = f; g.beginPath(); g.roundRect(1.5, 1.5, w - 3, h - 3, 2.5); g.fill();
        if (p.gate) {
          g.fillStyle = mix(th.seam, '#000000', .25); g.fillRect(8, 8, w - 16, h - 16);
          for (let py = 0; py < h - 8; py += T) { g.fillStyle = th.seam; g.fillRect(2, py + T / 2 - 4, w - 4, 8); g.fillStyle = th.accent; g.fillRect(2, py + T / 2 - 3, w - 4, 1.6); for (const rx of [5, w - 5]) { g.beginPath(); g.arc(rx, py + T / 2, 2, 0, TAU); g.fill(); } }
          g.strokeStyle = th.accent; g.lineWidth = 1.6; g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, 3); g.stroke();
        } else {
          g.fillStyle = moss ? mix(th.accent, '#4f9c55', .4) : th.accent; g.fillRect(1, 0, w - 2, 3); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(2, 0, w - 4, 1);
          if (moss) for (let i = 5; i < w - 4; i += 11) { g.fillStyle = mix(th.accent, '#4f9c55', .5); g.beginPath(); g.ellipse(i + 3, 3, 5, 2 + hash(i, w) * 3.4, 0, 0, Math.PI); g.fill(); }
          g.fillStyle = th.seam; g.fillRect(4, h - 5, w - 8, 2); for (const rx of [6, w - 6]) { g.beginPath(); g.arc(rx, h / 2 + 1, 2, 0, TAU); g.fill(); }
        }
      }), x, y, w, h);
      if (p.gate) {
        const lit = on ? '#9dffc8' : '#ff9676', gx = x + w / 2;
        ctx.strokeStyle = lit; ctx.lineWidth = 1.8; ctx.globalAlpha = .9;
        ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
        const tx = (on ? p.bx : p.bx) - p.ax, ty = p.by - p.ay, len = Math.hypot(tx, ty) || 1, ux = tx / len, uy = ty / len;
        for (let gy = y + T / 2 + T / 2; gy < y + h - 6; gy += T) { const s = on ? -1 : 1, a = 4.5; ctx.beginPath(); ctx.moveTo(gx - uy * a - ux * 2.5 * s, gy + ux * a - uy * 2.5 * s); ctx.lineTo(gx + ux * 2.5 * s, gy + uy * 2.5 * s); ctx.lineTo(gx + uy * a - ux * 2.5 * s, gy - ux * a - uy * 2.5 * s); ctx.stroke(); }
        ctx.globalAlpha = 1;
      } else {
        const lamp = p.pulley ? '#ffd98c' : p.auto ? '#bfe6ff' : on ? '#9dffc8' : '#ff9676';
        ctx.fillStyle = lamp; for (let i = T / 2; i < w; i += T) ctx.fillRect(x + i - 5, y + 6, 10, 2.4);
      }
      if (p.id?.includes('&')) this.lockBadge(level, p.id, x + w / 2, y + h / 2);
    }
    ctx.restore();
  };

  /* ------------------------- short-lived effects ------------------------- */
  const fx = {
    list: [], seen: 0,
    add(o) { if (still()) return; if (this.list.length > 220) this.list.shift(); o.age = 0; this.list.push(o); },
    ring(x, y, colour, r = 40, life = .45) { this.add({ type: 'ring', x, y, colour, r, life }); },
    puff(x, y, vx, vy, r, colour, life = .5) { this.add({ type: 'puff', x, y, vx, vy, r, colour, life }); },
    drop(x, y, vx, vy, r, colour, life = .6, g = 760) { this.add({ type: 'drop', x, y, vx, vy, r, colour, life, g }); },
    sparkle(x, y, colour, n) { for (let i = 0; i < n; i++) this.drop(x + rnd(-20, 20), y, rnd(-16, 16), rnd(-120, -45), rnd(1.4, 2.8), colour, rnd(.4, .9), -40); },
    step(dt) { for (const o of this.list) { o.age += dt; if (o.vx !== undefined) { o.x += o.vx * dt; o.y += o.vy * dt; if (o.g) o.vy += o.g * dt; else { o.vx *= 1 - 2.4 * dt; o.vy *= 1 - 2.4 * dt; } } } this.list = this.list.filter(o => o.age < o.life); },
    draw() {
      for (const o of this.list) {
        const f = o.age / o.life;
        if (o.type === 'ring') { ctx.globalAlpha = (1 - f) * .8; ctx.strokeStyle = o.colour; ctx.lineWidth = 3.2 * (1 - f) + .6; ctx.beginPath(); ctx.arc(o.x, o.y, o.r * (.25 + .75 * (1 - (1 - f) ** 2)), 0, TAU); ctx.stroke(); continue; }
        ctx.globalAlpha = o.type === 'puff' ? (1 - f) * .42 : 1 - f * f; ctx.fillStyle = o.colour;
        ctx.beginPath(); if (o.type === 'puff') ctx.arc(o.x, o.y, o.r * (.6 + f), 0, TAU); else { const a = Math.atan2(o.vy, o.vx); ctx.ellipse(o.x, o.y, o.r * 1.7, o.r * .8, a, 0, TAU); } ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  };
  Render.fx = fx;
  Bus.on('level:gem', ({ gem }) => { const c = gem.kind === 'fire' ? '#ffb36b' : gem.kind === 'water' ? '#9fe6ff' : '#f4f8ff'; fx.ring(gem.x, gem.y, c, gem.kind === 'white' ? 80 : 34, gem.kind === 'white' ? .7 : .4); if (gem.kind === 'white') Fx.flash('#fff6d8', .16); });
  Bus.on('level:death', ({ level, hero, cause }) => {
    const p = level[hero]; if (!p) return; const x = p.x + p.w / 2, y = p.y + p.h / 2, wet = hero === 'fire';
    Fx.flash(cause === 'goo' ? '#8be03c' : wet ? '#7fd4ff' : '#ff9a4d', .22);
    fx.ring(x, y, cause === 'goo' ? '#d9ff8c' : wet ? '#d3f4ff' : '#ffd9a0', 92, .55); fx.ring(x, y, '#ffffff', 48, .32);
    for (let i = 0; i < 14; i++) { const a = -Math.PI * i / 13, s = rnd(60, 210); fx.drop(x, y, Math.cos(a) * s, Math.sin(a) * s - 70, rnd(2, 4.4), wet ? (i % 2 ? '#ffb36b' : '#6b5a55') : (i % 2 ? '#a9ecff' : '#eafaff'), rnd(.5, 1)); }
    for (let i = 0; i < 9; i++) fx.puff(x + rnd(-14, 14), y + rnd(-10, 14), rnd(-34, 34), rnd(-95, -30), rnd(8, 17), cause === 'goo' ? '#b8e87a' : wet ? '#c9d2d6' : '#eef8ff', rnd(.6, 1.1)); // steam or smoke
  });
  Bus.on('level:start', ({ level, restart }) => { fx.list.length = 0; if (!still()) wipe = { level, at: performance.now(), life: restart ? 200 : 420 }; });

  Bus.on('arcade:start', () => { fx.list.length = 0; });

  let lastT = 0;
  Render.particles = function (level) {
    const dt = clamp(this.t - lastT, 0, .1); lastT = this.t;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    let skip = 0;
    for (const p of level.particles) {
      if (p.firefly && !this.quality && ++skip % 3) continue;
      const a = 1 - p.t / p.life, r = p.r * (p.firefly ? 1 : .5 + a * .5);
      ctx.globalAlpha = p.firefly ? Math.max(0, .35 + .35 * Math.sin(p.t * 4 + p.r * 10)) * Math.min(1, a * 3) : Math.max(0, a);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
      if (p.glow && this.quality) this.glow(p.x, p.y, r * 3.4, p.color, .6);
    }
    ctx.restore();
    ctx.save(); fx.step(dt); fx.draw(); ctx.restore();
    for (const f of level.feedback || []) { ctx.globalAlpha = Math.min(1, f.life * 2); caption(f.text, f.x, f.y - 20 - (still() ? 0 : (1.5 - f.life) * 22), f.color, 15); }
    ctx.globalAlpha = 1;
  };

  /* ------------------------- heroes ------------------------- */
  Render.flame = function (x, y, w, h, t, c1, c2, bend = 0) {
    ctx.save(); ctx.translate(x, y);
    for (let i = 0; i < 2; i++) {
      const s = i ? .55 : 1, sway = Math.sin(t * 2.3 + 1) * w * .16 + bend * h * s; ctx.fillStyle = i ? c1 : c2; ctx.beginPath(); ctx.moveTo(-w * s, 0);
      ctx.bezierCurveTo(-w * s, -h * .45 * s, Math.sin(t * 1.7) * w * .25 - w * .4 * s + sway * .5, -h * .7 * s, sway, -h * s);
      ctx.bezierCurveTo(w * .4 * s + Math.sin(t * 1.9 + 2) * w * .25 + sway * .4, -h * .7 * s, w * s, -h * .45 * s, w * s, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  };
  const actors = new WeakMap();
  const deadly = (kind, liq) => liq === 'goo' || (kind === 'fire' ? liq === 'water' : liq === 'lava');
  function actorOf(level, p) {
    let s = actors.get(p);
    if (!s) actors.set(p, s = { t: Render.t, lean: 0, lx: 0, ly: 0, worry: 0, ground: p.onGround, vy: 0, dust: 0, face: p.face, wet: false, think: 0 });
    const dt = clamp(Render.t - s.t, 0, .05), g = p.gravDir || 1, feet = g > 0 ? p.y + p.h : p.y, x = p.x + p.w / 2; s.t = Render.t;
    const ease = (from, to, speed) => from + (to - from) * Math.min(1, dt * speed);
    const pushing = p.onGround && p.idle === 0 && Math.abs(p.vx) < 8 && !still() && level.time > .3;
    s.push = ease(s.push || 0, pushing ? 1 : 0, 12);
    s.lean = ease(s.lean, still() ? 0 : clamp(p.vx / MOVE, -1.4, 1.4) * (p.onGround ? .17 : .1), 11);
    const mate = (level.players || []).find(q => q !== p && !q.dead);
    let lx = p.face * Math.min(1, Math.abs(p.vx) / 90 + .35), ly = p.onGround ? 0 : clamp(p.vy / 500, -1, 1) * g;
    if (mate && p.idle > .7) { const dx = mate.x - p.x, dy = mate.y - p.y, d = Math.hypot(dx, dy) || 1; lx = dx / d; ly = dy / d * g; }
    s.lx = ease(s.lx, lx, 9); s.ly = ease(s.ly, ly, 9);
    if ((s.think -= dt) <= 0) { // glance ahead for the wrong liquid a few times a second
      s.think = .12; s.danger = false;
      const ty = Math.floor(feet / T), tx = Math.floor(x / T);
      if (level.liquidAt && p.onGround) for (let i = 0; i < 3; i++) for (let j = -1; j < 1; j++) if (deadly(p.kind, level.liquidAt(tx + p.face * i, ty + j + (g > 0 ? 0 : 1)))) s.danger = true;
    }
    s.worry = ease(s.worry, s.danger ? 1 : 0, 8);
    const liq = level.liquidAt && g > 0 ? level.liquidAt(Math.floor(x / T), Math.floor((feet - 1) / T)) : null;
    const wet = !!liq && !deadly(p.kind, liq) && !p.dead, colour = p.kind === 'fire' ? '#ffc069' : '#c4f3ff';
    if (dt > 0 && !p.ghost) {
      if (wet !== s.wet && s.wet !== undefined) for (let i = 0; i < 9; i++) fx.drop(x + rnd(-11, 11), feet - 20, rnd(-85, 85), rnd(-190, -80), rnd(1.6, 3.2), colour, rnd(.35, .65));
      s.dust -= dt;
      if (p.onGround && !s.ground && s.vy * g > 260) { const n = s.vy * g > 560 ? 9 : 6; for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1; fx.puff(x + d * 8, feet - 3 * g, d * rnd(26, 88), -rnd(4, 24) * g, rnd(3, 6), '#d9dccb', rnd(.28, .5)); } }
      if (s.dust <= 0 && p.onGround && Math.abs(p.vx) > 90) {
        s.dust = wet ? .07 : p.onIce ? .05 : .15;
        if (wet) fx.drop(x - Math.sign(p.vx) * 8, feet - 18, -p.vx * .25 + rnd(-24, 24), rnd(-130, -60), rnd(1.4, 2.6), colour, .45);
        else if (p.onIce) fx.drop(x, feet - 2 * g, -p.vx * .3, rnd(-50, -10) * g, 1.5, '#ffffff', .35, 300 * g);
        else fx.puff(x - Math.sign(p.vx) * 9, feet - 3 * g, -p.vx * .12, -10 * g, 2.6, '#cfd5c4', .34);
      }
      if (p.face !== s.face && p.onGround && Math.abs(p.vx) > 60) for (let i = 0; i < 3; i++) fx.puff(x + s.face * 10, feet - 3 * g, s.face * rnd(20, 60), -rnd(5, 20) * g, 3.4, '#cfd5c4', .35);
    }
    s.wet = wet; s.face = p.face; s.ground = p.onGround; s.vy = p.vy;
    return s;
  }

  Render.player = function (level, p) {
    if (p.dead || p.cannon) return;
    const fire = p.kind === 'fire', inv = (p.gravDir || 1) < 0, s = actorOf(level, p), t = calm();
    let x = p.x + p.w / 2, y = inv ? p.y : p.y + p.h, size = 1, fade = 1;
    const won = !!level.done, wt = level.winT || 0, cheer = won || level.celebrate;
    if (won && !still()) { const d = (level.doors || []).find(q => q.kind === p.kind), k = clamp((wt - .5) / .38, 0, 1); size = 1 - k * .75; fade = 1 - k * k; if (d) { x = lerp(x, d.x + d.w / 2, k); y -= k * 20; } }
    const run = Math.abs(p.vx) > 20 && p.onGround, air = !p.onGround, f = p.face < 0 ? -1 : 1;
    const step = run && !still() ? p.anim : 0, sw = run ? Math.sin(step) : 0, cw = run ? Math.cos(step) : 0;
    const breathe = Math.sin(t * 2.6 + (fire ? 0 : 1.4)), hop = cheer && !still() ? Math.abs(Math.sin(this.t * 9 + (fire ? 0 : 1))) * 11 : 0;
    const bounce = run ? Math.abs(cw) * 2.6 : breathe * .5 + hop;
    const light = fire ? '#ffe9a6' : '#cdfaff', mid = fire ? '#ff9a38' : '#4ccdf2', dark = fire ? '#c8431b' : '#1670ad', ink = fire ? '#7c2313' : '#0c4672';
    ctx.save(); ctx.globalAlpha = fade * .32;
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, y - (inv ? -1 : 1), 14 * size, 3, 0, 0, TAU); if (p.onGround) ctx.fill();
    ctx.globalAlpha = fade;
    this.glow(x, y + (inv ? 27 : -27), 50, HOT[p.kind], .5);
    if (inv) { ctx.strokeStyle = '#d88affaa'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(x, p.y + p.h / 2, 19, 27, 0, 0, TAU); ctx.stroke(); }
    ctx.translate(x, y); ctx.scale(f, inv ? -1 : 1); ctx.rotate(s.lean * f + s.push * .13);
    ctx.scale((1 + p.squash * .24 - p.stretch * .12) * size, (1 - p.squash * .22 + p.stretch * .14 + breathe * .012) * size);
    const flat = (a, b, rx, ry, fill, angle = 0) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(a, b, rx, ry, angle, 0, TAU); ctx.fill(); };
    // legs swing under the body; in the air they tuck or reach
    const leg = (hip, phase, tone) => {
      const fx1 = air ? hip + (p.vy < 0 ? 1 : 3) * (phase > 0 ? 1 : -1) : hip + sw * phase * 9, fy = air ? (p.vy < 0 ? -7 - phase * 2 : -2) : -Math.max(0, cw * phase) * 7 - 2;
      ctx.strokeStyle = tone; ctx.lineWidth = 6.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hip, -11 - bounce); ctx.lineTo(fx1, fy - 2); ctx.stroke();
      flat(fx1 + 1.6, fy - 1, 6.2, 3.6, ink);
    };
    leg(-5, -1, dark); leg(5, 1, mix(dark, mid, .35));
    ctx.translate(0, -bounce);
    const body = stampPaint('body' + p.kind, () => { const g = ctx.createLinearGradient(-10, -50, 10, -2); g.addColorStop(0, light); g.addColorStop(.42, mid); g.addColorStop(1, dark); return g; });
    const explorer = level.season > 1, scarf = fire ? '#9c2732' : '#283f93';
    if (explorer) {
      const lift = still() ? .1 : Math.min(1, Math.abs(p.vx) / 170 + (air ? .5 : 0)), end = -11 - lift * 11 + Math.sin(t * 7) * 1.6 * (1 + lift);
      ctx.fillStyle = scarf; ctx.beginPath(); ctx.moveTo(-5, -25); ctx.quadraticCurveTo(-17, -24, -23, end - 5); ctx.lineTo(-18, end); ctx.lineTo(-21, end + 4); ctx.quadraticCurveTo(-12, end - 4, -5, -18); ctx.closePath(); ctx.fill(); ctx.lineWidth = 1.1; ctx.strokeStyle = light; ctx.stroke();
    }
    const wave = !cheer && p.idle > 5 && (this.t + (fire ? 0 : 3.5)) % 7 < 1.5 && !still();
    const arm = (sx, swing, tone) => { ctx.strokeStyle = tone; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx, -24); ctx.lineTo(sx + Math.sin(swing) * 12, -24 + Math.cos(swing) * 12); ctx.stroke(); };
    const up = cheer ? 2.7 + Math.sin(this.t * 14) * .25 : air ? (p.vy < 0 ? 2.1 : 1.7 + Math.sin(t * 22) * .25) : 0;
    const reach = s.push * 1.5, fret = s.worry * 1.1;
    arm(-9, up ? -up : -.45 - sw * .9 + reach * 1.6 - fret * .2, dark);
    flat(0, -17, 11, 13.5, body); flat(-3, -18, 4, 7, fire ? '#ffd98066' : '#c4fcff66');
    if (explorer) { flat(0, -22, 12, 4, scarf); flat(1, -19, 3.6, 3.6, '#573943'); flat(1, -19, 3, 3, '#ffe6a3'); flat(1, -19, 1.8, 1.8, mid); }
    // crest trails behind the motion
    const drag = still() ? 0 : clamp(-p.vx * f / 420, -.55, .3) - (air ? clamp(p.vy / 1500, -.25, .25) : 0), rise = air ? clamp(p.vy / 60, -6, 9) : 0;
    ctx.save(); ctx.translate(s.lean * 10 * f, 0);
    if (fire) {
      const flare = 1 + (cheer ? .3 : 0) + (s.wet ? .15 : 0) - s.worry * .22;
      this.flame(-7, -38, 9, (18 + rise + Math.sin(t * 7) * 2) * flare, t * 5, light, mid, drag); this.flame(6, -39, 8, (17 + rise + Math.sin(t * 9) * 2) * flare, t * 7, light, mid, drag); this.flame(0, -40, 11, (27 + rise + Math.sin(t * 8) * 2.4) * flare, t * 6, light, mid, drag);
    } else {
      const c = drag * 16, w2 = Math.sin(t * 4) * 1.2, r2 = rise * .5;
      ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(-13, -37); ctx.bezierCurveTo(-18 + c, -49 - r2, -7 + c, -65 - r2 + w2, 7 + c, -59 - r2 + w2); ctx.bezierCurveTo(17 + c, -57 - r2, 14 + c, -49 - r2, 8 + c, -51 - r2); ctx.bezierCurveTo(4 + c, -55 - r2, -2 + c * .5, -50, 10, -42); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#d5ffffaa'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-10, -46); ctx.quadraticCurveTo(-7 + c, -58 - r2 + w2, 5 + c, -57 - r2 + w2); ctx.stroke();
      if (!still()) { const d = (t * .8) % 1; flat(12 + c + d * 3, -50 + d * 9, 1.8 * (1 - d), 2.4 * (1 - d), '#bff4ff'); }
    }
    // head and face
    flat(0, -36, 16, 15, body); flat(-8, -45, 4, 1.6, '#ffffff77', -.5);
    const ex = clamp(s.lx * f, -1, 1) * 2.2, ey = clamp(s.ly, -1, 1) * 1.8, shut = p.blink > 0;
    if (cheer) { ctx.strokeStyle = ink; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; for (const e of [-6, 6]) { ctx.beginPath(); ctx.arc(e, -35, 4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); } }
    else for (const e of [-6, 6]) {
      flat(e, -37, 4.8, shut ? .7 : 5.7 + s.worry * .7, '#fcffff');
      if (!shut) { flat(e + ex, -36.6 + ey, 2.9 - s.worry * .7, 4 - s.worry * .9, fire ? '#5e2c1e' : '#133f5c'); flat(e + ex + .8, -38.4 + ey, 1.2, 1.4, '#fff'); }
    }
    if (s.worry > .3) { ctx.strokeStyle = ink; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.globalAlpha = fade * s.worry; ctx.beginPath(); ctx.moveTo(-10, -43.5); ctx.lineTo(-4, -45.5); ctx.moveTo(10, -43.5); ctx.lineTo(4, -45.5); ctx.stroke(); flat(15, -42 + (t * 9) % 6, 1.7, 2.7, fire ? '#fff0c0' : '#e6fbff'); ctx.globalAlpha = fade; }
    flat(-11, -30, 3, 1.6, fire ? '#ff684e88' : '#d79be088'); flat(11, -30, 3, 1.6, fire ? '#ff684e88' : '#d79be088');
    ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath();
    if (cheer) { ctx.fillStyle = ink; ctx.arc(1, -30.5, 4.6, 0, Math.PI); ctx.fill(); }
    else if (s.worry > .5) { ctx.moveTo(-3, -28); ctx.quadraticCurveTo(-1, -30.5, 1, -28.4); ctx.quadraticCurveTo(3, -26.6, 5, -28.8); ctx.stroke(); }
    else if (air) { ctx.fillStyle = ink; ctx.ellipse(1 + ex * .5, -28.5, 2.3, 2.9, 0, 0, TAU); ctx.fill(); }
    else { ctx.arc(1 + ex * .4, -31, 4.2, .2, Math.PI - .2); ctx.stroke(); }
    ctx.restore();
    arm(9, up ? up : wave ? 2.5 + Math.sin(this.t * 12) * .4 : .45 - sw * .9 + reach + fret, mix(mid, dark, .3));
    ctx.restore();
    if (Game.solo && Game.active === p.kind && !won) {
      const side = inv ? 1 : -1, ny = y + side * (inv ? 78 : 76) + (still() ? 0 : Math.sin(t * 5) * 1.5);
      caption(fire ? 'JAY' : 'JAC', x, ny + (inv ? 8 : 0), light, 11);
      ctx.fillStyle = light; ctx.beginPath(); ctx.moveTo(x - 5, ny - side * 4); ctx.lineTo(x + 5, ny - side * 4); ctx.lineTo(x, ny - side * 10); ctx.fill();
    }
  };
  const paints = new Map();
  function stampPaint(key, make) { if (!paints.has(key)) paints.set(key, make()); return paints.get(key); }

  /* ------------------------- light ------------------------- */
  // One quarter-size map holds room shade, corner falloff and authored darkness, minus every
  // light source. A single soft blit replaces the old full-size vignette and dark-room gradients.
  const LW = W / 4, LH = H / 4, dim = layer(LW, LH), dg = dim.getContext('2d');
  let corner = null, hole = null, litAt = -1, shadeMap = null, night = null;
  function cornerMap() {
    if (corner) return corner;
    corner = layer(LW, LH); let g = corner.getContext('2d'); const v = g.createRadialGradient(LW / 2, LH / 2, LH * .5, LW / 2, LH / 2, LH * 1.02); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.36)'); g.fillStyle = v; g.fillRect(0, 0, LW, LH);
    hole = layer(64, 64); g = hole.getContext('2d'); const h = g.createRadialGradient(32, 32, 4, 32, 32, 32); h.addColorStop(0, '#000'); h.addColorStop(.55, 'rgba(0,0,0,.62)'); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(0, 0, 64, 64);
    return corner;
  }
  function paintMap(level) {
    const th = Render.paletteOf(level); cornerMap();
    dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalAlpha = 1; dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, LW, LH);
    dg.fillStyle = level.dark ? `rgba(3,7,12,${level.dark})` : alpha(mix(th.seam, '#000000', .55), th.shade ?? .13); dg.fillRect(0, 0, LW, LH);
    if (!level.dark && !th.bright) dg.drawImage(corner, 0, 0);
    dg.globalCompositeOperation = 'destination-out'; dg.scale(.25, .25);
    lights(level, !!level.dark, (x, y, r, a, squash = 1) => { dg.globalAlpha = a; dg.drawImage(hole, x - r, y - r * squash, r * 2, r * 2 * squash); });
    if (!level.dark) return;
    dg.globalAlpha = .7; dg.lineCap = 'round'; dg.lineWidth = 34; dg.strokeStyle = '#000';
    for (const pts of level.beams) { dg.beginPath(); pts.forEach(([a, b], i) => i ? dg.lineTo(a, b) : dg.moveTo(a, b)); dg.stroke(); }
  }
  // Ordinary rooms: lamps, lava and live devices only, so it is redrawn just when one of them changes.
  function shadeOf(level) {
    let key = level.liquids.length + level.index * 7;
    for (const list of [level.gems, level.timers, level.sensors, level.emitters, level.rings, level.springs, level.bridges, level.gpads, level.cannons, level.barriers, level.phases]) for (const o of list || []) key = (key * 2 + (o.got || o.left > 0 || o.lit || o.on || o.held || o.active ? 1 : 0)) % 1e9;
    if (!shadeMap || shadeMap.level !== level || shadeMap.key !== key) {
      paintMap(level); shadeMap = { level, key, map: shadeMap?.map || layer(W / 2, H / 2) };
      const g = shadeMap.map.getContext('2d'); g.clearRect(0, 0, W / 2, H / 2); g.imageSmoothingEnabled = true; g.drawImage(dim, 0, 0, W / 2, H / 2);
    }
    return shadeMap;
  }
  function lights(level, moving, cut) {
    const t = calm(), dark = !!level.dark;
    if (moving) for (const p of level.players) if (!p.dead) cut(p.x + p.w / 2, p.y + p.h / 2, (dark ? 160 : 170) + Math.sin(t * 7 + (p.kind === 'fire' ? 0 : 2)) * 4, 1);
    if (moving) for (const f of level.fairies) cut(f.x, f.y, 100, .95);
    if (dark && level.glimmers) for (const g of level.glimmers()) cut(...g); // Season 5: Pip, flames, lit platforms
    for (const d of level.doors) cut(d.x + d.w / 2, d.y + d.h / 2, dark ? 74 : 104, .9);
    if (level.liquids.length) for (const r of readPools(level).runs) if (r.kind === 'lava' || !dark) cut((r.x0 + r.x1) / 2, r.y + 8, (r.x1 - r.x0) / 2 + 34, r.kind === 'lava' ? .72 : .4, 46 / ((r.x1 - r.x0) / 2 + 34));
    for (const m of level.timers || []) if (m.left > 0) cut(m.x + T / 2, m.y + T / 2, 46, .75);
    for (const n of level.sensors) if (n.lit) cut(n.cx, n.cy, 62, .85);
    for (const e of level.emitters) if (e.on) cut(e.cx, e.cy, 54, .85);
    for (const m of level.gems) if (!m.got) cut(m.x, m.y, m.kind === 'white' ? 30 : 22, m.kind === 'white' ? .75 : .5);
    for (const r of level.rings) cut(r.cx, r.cy, r.held ? 56 : 36, .65);
    for (const q of level.portals || []) cut(q.cx, q.y + T, 46, .6);
    for (const q of level.springs || []) if (q.on) cut(q.x + T / 2, q.y + T / 2, 44, .6);
    for (const b of level.bridges || []) if (b.active) cut(b.x + b.w / 2, b.y + SLAB / 2, b.w / 2 + 28, .6, 40 / (b.w / 2 + 28));
    for (const q of level.gpads || []) if (q.on) cut(q.x + T / 2, q.y + T / 2, 48, .7);
    for (const q of level.cannons || []) if (q.on) cut(q.cx, q.cy, 56, .75);
    for (const b of [...(level.barriers || []), ...(level.phases || [])]) if (b.active) { const r = Math.max(b.w, b.h) / 2 + 26; cut(b.x + b.w / 2, b.y + b.h / 2, r, .6, b.w > b.h ? (b.h / 2 + 30) / r : 1); }
  }
  Render.darkness = function (level) {
    litAt = this.t; ctx.save();
    if (level.dark) { // the soft map is stretched on alternate frames; the light trails a hero by at most one
      if (!night) { const c = layer(W, H); night = { c, g: c.getContext('2d'), level: null, odd: false }; night.g.globalCompositeOperation = 'copy'; }
      night.odd = !night.odd;
      if (night.level !== level || night.odd) { paintMap(level); night.g.drawImage(dim, 0, 0, W, H); night.level = level; }
      ctx.drawImage(night.c, 0, 0, W, H);
    }
    else if (sceneOf !== level) ctx.drawImage(cornerMap(), 0, 0, W, H);
    if (this.quality || level.dark) { // hero light spills onto nearby stone
      ctx.globalCompositeOperation = 'lighter';
      const flicker = 1 + Math.sin(calm() * 9) * .05;
      for (const p of level.players) if (!p.dead && !p.cannon) this.glow(p.x + p.w / 2, p.y + p.h / 2, 112, p.kind === 'fire' ? '#ff8a45' : '#4aa6f0', .3 * flicker);
    }
    ctx.restore();
  };
  Render.vignette = function (level) {
    if (litAt !== this.t) ctx.drawImage(cornerMap(), 0, 0, W, H);
    litAt = -1;
    if (level.dying > 0) { ctx.fillStyle = `rgba(20,6,14,${Math.min(.42, (1.1 - level.dying) * .5)})`; ctx.fillRect(0, 0, W, H); }
    if (level.done && !still()) { // iris settles on the doors behind the results card
      const k = clamp((level.winT - .45) / .45, 0, 1), d = level.doors, x = d.length ? d.reduce((a, q) => a + q.x + q.w / 2, 0) / d.length : W / 2, y = d.length ? d.reduce((a, q) => a + q.y + q.h / 2, 0) / d.length : H / 2;
      if (k) iris(x, y, lerp(1300, 210, 1 - (1 - k) ** 3), .62 * k, this.paletteOf(level).seam);
    }
  };
  function iris(x, y, r, a, colour) { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = mix(colour, '#000000', .6); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(x, y, Math.max(0, r), 0, TAU, true); ctx.fill(); ctx.restore(); }

  /* ------------------------- frame: wipe + adaptive quality ------------------------- */
  let wipe = null;
  Render.quality = 2;                   // 2 full · 1 lower pixel density · 0 also drops ambient light and motes
  const full = () => Math.min(2, window.devicePixelRatio || 1);
  Render.setQuality = function (q) {
    this.quality = q; const next = q === 2 ? full() : q === 1 ? Math.min(full(), 1.25) : Math.min(full(), 1);
    if (next !== DPR || canvas.width !== Math.floor(W * next)) { DPR = next; canvas.width = W * DPR; canvas.height = H * DPR; }
    this.bgCache = null; this.terrainKey = null; stamps.clear(); paints.clear(); pools.key = null; terrain.canvas = null; stage = null; this.sceneKey = null;
  };
  const pace = { avg: 1 / 60, slow: 0, fast: 0, hold: 12, trial: null, done: false };
  function govern(dt) {
    if (Settings.get('quality') !== 'auto' || pace.done || dt <= 0 || dt >= .1 || document.hidden) return;
    pace.avg += (dt - pace.avg) * .04;
    if (pace.trial) { // did the last step down actually buy speed? a capped display would not care
      if ((pace.trial.left -= dt) > 0) return;
      const helped = pace.avg < pace.trial.was * .9; pace.trial = null;
      if (!helped && Render.quality === 0) { Render.setQuality(2); pace.done = true; }
      return;
    }
    pace.slow = pace.avg > 1 / 44 ? pace.slow + dt : Math.max(0, pace.slow - dt * 2);
    pace.fast = pace.avg < 1 / 56 ? pace.fast + dt : 0;
    if (pace.slow > 1.6 && Render.quality > 0) { pace.trial = { was: pace.avg, left: 1.5 }; pace.slow = 0; pace.hold = Math.min(120, pace.hold * 2); Render.setQuality(Render.quality - 1); }
    else if (pace.fast > pace.hold && Render.quality < 2) { pace.fast = 0; Render.setQuality(Render.quality + 1); }
  }
  Bus.on('settings', ({ key, value }) => {
    if (key !== 'quality') return;
    pace.done = false; pace.trial = null; pace.slow = pace.fast = 0; pace.hold = 12;
    Render.setQuality(value === 'low' ? 0 : 2);
  });
  addEventListener('load', () => { if (Settings.get('quality') === 'low') Render.setQuality(0); });

  const frame = Render.frame;
  Render.frame = function (level, dt) {
    govern(dt);
    inFrame = true; try { frame.call(this, level, dt); } finally { inFrame = false; sceneOf = null; }
    if (!wipe || wipe.level !== level || still()) { wipe = null; return; }
    if (dt <= 0) return;
    const k = (performance.now() - wipe.at) / wipe.life; // wall clock, so a slow device never waits longer
    if (k >= 1) { wipe = null; return; }
    const ps = level.players, x = ps.reduce((a, p) => a + p.x + p.w / 2, 0) / ps.length, y = ps.reduce((a, p) => a + p.y + p.h / 2, 0) / ps.length;
    iris(x, y, 190 + 1210 * k * k, wipe.life < 300 ? .5 * (1 - k) : .94 - .3 * k, this.paletteOf(level).seam);
  };
})();
