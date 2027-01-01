'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: from the room to the pictures. The artwork itself is S5Art in
   season5-scenery-art.js and stays untouched; this file turns what the rules know (boxes, angles,
   times) into the measures the artwork wants, and draws the few things it does not have:
   the nest and Pip's flame. Pip is PipArt (season5-pip-art.js), the bosses are BossArt (season5-boss-art.js).
   No rules here, and nothing reads or changes the level. season5-view.js calls these functions.

   x, y, w, h, r are pixels; t is the decorative clock in seconds (it stands still when reduced motion
   is on); realm is 0 to 3; hour runs 0 to 1 from the first room of a realm to its last.
   Pip: PipArt.draw(ctx, {x, y, s, face, pose, t, k, age, skin, hat})
     poses used: egg hatch idle walk sleep eat flame balloon scared happy fly
   ========================================================================= */
const S5Scene = (() => {
  const TAU = Math.PI * 2, INK = '#2b1f3d';
  const oval = (g, x, y, rx, ry = rx, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); };
  const ink = (g, w = 2.5) => { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(); };
  const fill = (g, c) => { g.fillStyle = c; g.fill(); };
  const line = (g, c, w, ...pts) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => p.length > 2 ? g.quadraticCurveTo(...p) : i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); };

  return {
    /* ---- painted once per room, then cached ---- */
    backdrop: (g, { realm, hour }) => S5Art.backdrop(g, realm, hour),
    // rows: the room as text, '#' for stone and '.' for air. Anything else keeps grass and overhangs short.
    terrain: (g, { realm, rows }) => S5Art.terrain(g, realm, rows),

    /* ---- every frame ---- */
    living: (g, { realm, t, still }) => S5Art.living(g, realm, t, still),
    foreground: (g, { realm, t, still }) => S5Art.foreground(g, realm, t, still),
    // x,y = top left of the cap, h = down to the floor, dip 1..0 after a bounce: pressed, stretched, at rest
    jelly: (g, { x, y, w, h, dip }) => S5Art.jelly(g, { x: x + w / 2, y: y + h, w, squash: dip > 0 ? Math.cos((1 - dip) * TAU * 1.25) * dip : 0, hue: Math.round(x / T) % 4 }),
    vine: (g, { x, y, len, a }) => S5Art.vine(g, { x, y, len, angle: a }),
    snack: (g, { x, y, kind, ripe, t }) => S5Art.snack(g, { x, y: y + T / 2, kind, ready: ripe, t }),
    // broken 0 whole, 0..1 while the pieces fly; back: a stone that will stand here again
    crack: (g, { x, y, w, h, broken = 0, back = false, realm = 0 }) => { if (broken < 1 || back) S5Art.crack(g, { x, y, w, h, broken, realm }); },
    egg: (g, { x, y, t, got }) => { if (got < 1) S5Art.egg(g, { x, y: y + T / 2, t, got }); },
    rollEgg: (g, { x, y, r, turn, t, stuck }) => S5Art.roll(g, { x, y, r, angle: stuck ? turn + Math.sin(t * 9) * .12 : turn, kind: 'egg' }),
    boulder: (g, { x, y, r, turn }) => S5Art.roll(g, { x, y, r, angle: turn, kind: 'boulder' }),
    bubble: (g, { x, y, kind, t }) => S5Art.bubble(g, { x, y, kind, t }),
    // the heroes are 46 px high, the artwork was drawn for 34: a little higher and a little larger
    wing: (g, { x, y, left, t }) => S5Art.glideBubble(g, { x, y: y - 9, t, left }),
    dash: (g, { x, y, face, k }) => { g.translate(x, y); g.scale(1.2, 1.3); S5Art.dashTrail(g, { x: 0, y: 0, face, k }); },
    steam: (g, { x, y, k }) => { g.translate(x, y); g.scale(1.25, 1.25); S5Art.steamRing(g, { x: 0, y: 0, k }); },

    nest(g, { x, y }) {
      g.beginPath(); g.moveTo(x - 34, y - 13); g.quadraticCurveTo(x - 26, y + 1, x, y + 1); g.quadraticCurveTo(x + 26, y + 1, x + 34, y - 13); g.quadraticCurveTo(x, y - 3, x - 34, y - 13); g.closePath(); fill(g, '#d9a75a'); ink(g, 3);
      g.strokeStyle = '#8a5a2c'; g.lineWidth = 1.8; g.beginPath(); for (let i = -3; i < 4; i++) { g.moveTo(x + i * 9 - 6, y - 7 + Math.abs(i)); g.lineTo(x + i * 9 + 6, y - 2); } g.stroke();
    },
    // Pip's breath: x, y, w, h is the box it fills, k 1..0 as it runs out
    flame(g, { x, y, w, h, dir, k, t }) {
      const from = dir > 0 ? x : x + w, grow = Math.min(1, k * 4);
      for (const [s, c] of [[1, '#f2542f'], [.72, '#ffa62e'], [.42, '#fff2a8']]) { const l = w * s * grow, q = h * .55 * s; g.beginPath(); g.moveTo(from, y + h / 2); g.quadraticCurveTo(from + dir * l * .5, y + h / 2 - q - Math.sin(t * 20) * 3, from + dir * l, y + h / 2 + Math.sin(t * 15) * 5); g.quadraticCurveTo(from + dir * l * .5, y + h / 2 + q + Math.cos(t * 17) * 3, from, y + h / 2); g.closePath(); fill(g, c); if (s === 1) ink(g, 3); }
    },

    /* ---- gates and bridges that a switch moves: solid things with an ink line, so they stand out on a bright sky ---- */
    // open 0 shut, 1 away: then only a dotted outline shows where it will come back
    gate(g, { x, y, w, h, open }) {
      const tall = h >= w; g.setLineDash([5, 6]); g.beginPath(); g.roundRect(x + 2, y + 2, w - 4, h - 4, 6); g.fillStyle = 'rgba(255,255,255,.18)'; g.fill(); g.strokeStyle = 'rgba(43,31,61,.5)'; g.lineWidth = 2; g.stroke(); g.setLineDash([]); if (open > .96) return;
      const k = 1 - open, gw = tall ? w : w * k, gh = tall ? h * k : h; g.beginPath(); g.roundRect(x, y, gw, gh, 6); fill(g, '#9b7be0'); ink(g, 3);
      g.save(); g.clip(); g.fillStyle = '#c6aef7'; if (tall) g.fillRect(x + 3, y, 4, gh); else g.fillRect(x, y + 3, gw, 4); g.fillStyle = '#7555bd';
      if (tall) for (let q = y + 30; q < y + gh - 8; q += 36) g.fillRect(x, q, gw, 4); else for (let q = x + 30; q < x + gw - 8; q += 36) g.fillRect(q, y, 4, gh); g.restore();
      const cx = x + gw / 2, cy = y + gh / 2; if (k > .6) { oval(g, cx, cy, 9.5); fill(g, '#fff0c9'); ink(g, 2.5); oval(g, cx, cy - 2, 2.6); fill(g, INK); g.beginPath(); g.moveTo(cx, cy - 2); g.lineTo(cx + 3, cy + 5); g.lineTo(cx - 3, cy + 5); g.closePath(); fill(g, INK); }
    },
    plank(g, { x, y, w, h, on }) {
      g.setLineDash([7, 6]); g.beginPath(); g.roundRect(x + 2, y + 1, w - 4, h - 2, 5); g.fillStyle = 'rgba(255,247,214,.4)'; g.fill(); g.strokeStyle = 'rgba(43,31,61,.6)'; g.lineWidth = 2.2; g.stroke(); g.setLineDash([]);
      if (on > .04) {
        g.globalAlpha = on; g.beginPath(); g.roundRect(x, y, w, h, 5); fill(g, '#f2bd55'); ink(g, 3); g.save(); g.clip(); g.fillStyle = '#ffe09a'; g.fillRect(x, y + 1.5, w, 3.5); g.fillStyle = '#b9792c'; g.fillRect(x, y + h - 4, w, 4); g.strokeStyle = INK; g.lineWidth = 1.8; g.beginPath(); for (let q = x + T; q < x + w - 4; q += T) { g.moveTo(q, y); g.lineTo(q, y + h); } g.stroke(); g.restore(); g.globalAlpha = 1;
      }
      for (const q of [x + 1, x + w - 1]) { oval(g, q, y + h / 2, 5.5); fill(g, on > .5 ? '#ffd147' : '#d9cfe6'); ink(g, 2.4); }
    },
    // Two eyes in the dark: somebody small is hiding and thinks nobody can see it
    peek(g, { x, y, t }) {
      const r = g.createRadialGradient(x, y - 16, 4, x, y - 16, 34); r.addColorStop(0, 'rgba(43,31,61,.72)'); r.addColorStop(.7, 'rgba(43,31,61,.5)'); r.addColorStop(1, 'rgba(43,31,61,0)'); g.fillStyle = r; oval(g, x, y - 16, 34, 22); g.fill();
      const shut = t % 3.1 > 2.92, look = Math.sin(t * .9) * 1.6;
      for (const d of [-7, 7]) { if (shut) { line(g, '#fff6d8', 2, [x + d - 4, y - 17], [x + d, y - 15, x + d + 4, y - 17]); continue; } oval(g, x + d, y - 17, 5.2, 6); fill(g, '#fff6d8'); oval(g, x + d + 1.4 + look, y - 16.4, 2.6, 3.4); fill(g, INK); oval(g, x + d + .5 + look, y - 18, 1.1); fill(g, '#fff'); }
    },

    /* ---- Grumble the mole ----
       x = middle, y = ground under him, state as in the rules, left = seconds the state still has, hats 3..0, face -1 or 1,
       mound and ground = where the heap of earth is while he is below, squash 1..0 after somebody bounced on him */
    mole(g, { x, y, state, left, hats, face, mound, ground, squash = 0, t, still }) {
      const q = (n, a) => still ? 0 : Math.sin(t * n) * a, M = HOLLOW.MOLE, round = M.HATS - Math.max(1, hats), hits = M.HATS - hats, dir = face < 0 ? -1 : 1;
      const act = (px, py, pose, k = 0) => BossArt.draw(g, 'mole', { x: px, y: py, s: 1, face: dir, pose, k, hits, t, still });
      if (state === 'sleep' || state === 'wake' || state === 'dig') { act(mound, ground, state === 'dig' ? 'dig' : 'mound'); return; }
      if (state === 'rumble') { // where he will come up: a broad ring on the ground
        g.save(); g.translate(mound, ground);
        g.fillStyle = 'rgba(255,209,71,.5)'; oval(g, 0, 0, 46, 9); g.fill(); g.setLineDash([7, 6]); oval(g, 0, 0, 46, 9); ink(g, 2.5); g.setLineDash([]);
        g.restore(); act(mound, ground, 'rumble'); return;
      }
      g.fillStyle = 'rgba(28,16,38,.25)'; oval(g, x, y, 40, 5); g.fill();
      if (state === 'pop') { // the way he is about to run, in big arrows along the ground
        for (let i = 0; i < 3; i++) { const on = still ? 1 : .35 + .65 * (Math.sin(t * 11 - i * 1.3) > 0), ax = x + dir * (56 + i * 24); g.globalAlpha = on; g.beginPath(); g.moveTo(ax + dir * 15, y - 30); g.lineTo(ax - dir * 5, y - 46); g.lineTo(ax, y - 30); g.lineTo(ax - dir * 5, y - 14); g.closePath(); g.strokeStyle = INK; g.lineWidth = 6; g.lineJoin = 'round'; g.stroke(); fill(g, '#ffd147'); } g.globalAlpha = 1;
      }
      const gone = { pop: M.HUFF[round], dizzy: M.DIZZY[round], giggle: M.GIGGLE }[state] - left; // seconds he has been at it
      const [pose, k] = state === 'pop' ? gone < .2 ? ['pop', gone / .2] : ['huff', 0] : state === 'charge' ? ['run', 0] : state === 'shake' ? ['shake', 0]
        : state === 'dizzy' ? gone < .35 ? ['bonk', gone / .35] : ['dizzy', 0]
        : state === 'giggle' ? left < .45 && hats > 0 ? ['sink', 1 - left / .45] : ['hit', Math.min(1, gone / .9)] : ['happy', 0];
      const sq = Math.sin(squash * Math.PI) * .2;
      g.save(); g.translate(x, y); g.scale(1 + sq, 1 - sq); act(0, 0, pose, k); g.restore();
      if (state === 'dizzy') { // stars: as many as he has seconds left. And a broad arrow onto the hat
        const n = Math.ceil(Math.max(0, left)); for (let i = 0; i < n; i++) { const a = (still ? 0 : t * 3) + i / n * TAU, sx = x + Math.cos(a) * 42, sy = y - 104 + Math.sin(a) * 10; this.star(g, sx, sy, 8); }
        const ay = y - 150 + q(7, 5); g.beginPath(); g.moveTo(x, ay + 22); g.lineTo(x - 17, ay + 3); g.lineTo(x - 7, ay + 3); g.lineTo(x - 7, ay - 14); g.lineTo(x + 7, ay - 14); g.lineTo(x + 7, ay + 3); g.lineTo(x + 17, ay + 3); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); fill(g, '#8fe36b');
      }
    },
    star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .46 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); fill(g, '#ffe27a'); ink(g, 2); },
    // flags and balloons for the little party: x0..x1 at height y
    bunting(g, { x0, x1, y, t, k = 1 }) {
      const C = ['#ff8a5c', '#57bdf0', '#ffd147', '#8fe36b', '#ff9ec0'], n = Math.round((x1 - x0) / 26), at = u => [x0 + (x1 - x0) * u, y + Math.sin(u * Math.PI * 3) ** 2 * 16 + Math.sin(t * 2 + u * 9) * 1.5];
      g.globalAlpha = k; g.beginPath(); for (let i = 0; i <= 60; i++) g.lineTo(...at(i / 60)); ink(g, 2.4);
      for (let i = 0; i < n; i++) { const [a, b] = at((i + .5) / n); g.beginPath(); g.moveTo(a - 8, b); g.lineTo(a + 8, b); g.lineTo(a, b + 17); g.closePath(); fill(g, C[i % 5]); ink(g, 2); }
    }
  };
})();
