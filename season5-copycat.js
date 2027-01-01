'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: the Copycat, rules of room 45. It does exactly what a hero did six seconds ago.
     copycat  { x, y, id, plates: [{ x, y, phase, on? }] }. x, y: the cell of the stage where it naps.
       nap     2 s. It hops back to the stage and yawns; nothing is recorded yet.
       copy    round 1 copies Jay, round 2 Jac, round 3 both, as two kittens. For the first 6 s it only watches; then a ring shows
               where it lands, it hops there and follows the recorded way, never more than DELAY behind (a wait is made up for).
       fall    it stood on a trap plate of this round: "uh-oh", and the chandelier comes down. In round 3 each kitten waits on
               its plate for the other one; alone it shrugs and walks on.
       dizzy   stars round its head, harmless. Then the next round, or after the third hit
       friend  for good: `id` is on, and whoever lands on its back is thrown up high.
   It hurts only while it runs in `copy`, and only a hero who moves into it: who stood still on the ground is a statue, until
   the two have parted. Both heroes down: everybody back to the start, hits and crystals stay, the round begins again.
   Only level time and the heroes' places count. Online the host decides; the other phone keeps its own tapes and is corrected.
   Built on S5Kit (season5-mechanics-2.js). Pictures and sounds: season5-copycat-view.js.
   ========================================================================= */
const COPYCAT = {
  NAP: 2, BACK: 0.8, DELAY: 6, RING: 2, FLY: 0.8, WAIT: 1.5, FALL: 0.7, DIZZY: 3, LAST: 1.8, AGAIN: 0.6, // s: nap, of it the hop back to the stage, behind the hero, ring before it lands, the hop there, on a plate for the other kitten, chandelier, dizzy, dizzy the last time, heroes held at the start
  W: 50, H: 47, STILL: 0.25, HURRY: 0.5,   // px of the body that touches, s on the ground without moving that make a statue, extra speed while it catches up
  PLATE: 0.8, FAR: 1.5, HOP: 0.5,          // tiles from the middle of a plate that count, tiles the hero may jump between two steps before the kitten hops, s of that hop
  BOING: 830, ROUNDS: 3                    // px/s off the friend's back: 6 tiles
};

{
  const C = COPYCAT, K = S5Kit, { midX } = K, MOODS = ['nap', 'copy', 'fall', 'dizzy', 'friend'], who = p => p.kind === 'fire' ? 1 : 2;
  const arc = (a, b, u, h) => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * h });

  const build = {
    copycat(e, lv) {
      const c = { x: e.x * T + T / 2, y: (e.y + 1) * T, id: e.id || null, on: false, state: 'nap', t: C.NAP, hits: 0, again: 0, held: 0, still1: 0, still2: 0, boing: 0 };
      lv.copycats.push(c); if (c.id) lv.sources.push(c);
      for (const kind of ['fire', 'water']) lv.kittens.push({ kind, live: false, x: c.x, y: c.y, face: 1, ground: true, mode: 'sit', x0: c.x, y0: c.y, v: 0, vy: 0, soft: false, // x0, y0: where it set off for the stage, later where it will land
        tail: null, len: 0, lag: 0, off: false, plate: 0, wait: 0, spent: false, safe: 0, slipX: 0, slipY: 0 });
      for (const p of e.plates) lv.catPlates.push({ x: p.x * T + T / 2, y: (p.y + 1) * T, phase: p.phase, when: p.on || null, ready: false, falls: false, down: 0 });
    }
  };

  Object.assign(Level.prototype, {
    catRound(c) { return Math.min(C.ROUNDS, c.hits + 1); },
    catTo(c, state, t = 0) {
      c.state = state; c.t = t; const round = this.catRound(c);
      if (state === 'nap') {
        for (const k of this.kittens) Object.assign(k, { x0: k.x, y0: k.y, mode: 'back', tail: null, len: 0, lag: 0, off: false, plate: 0, wait: 0, spent: false, safe: 0, slipX: 0, slipY: 0 });
        for (const q of this.catPlates) q.falls = false;
      } else if (state === 'copy') for (const k of this.kittens) { k.live = round === 3 || (k.kind === 'fire' ? 1 : 2) === round; k.x = c.x; k.y = c.y; k.mode = 'sit'; k.ground = true; }
      else if (state === 'friend') { c.on = true; for (const k of this.kittens) { k.x0 = k.x; k.y0 = k.y; k.mode = 'back'; } }
      this.cue('cat' + state[0].toUpperCase() + state.slice(1), c.x, c.y, c);
    },
    // The tape is a chain from the newest step back, so a state kept earlier stays as it was.
    record(k, p, dt) {
      if (p.dead) { k.off = !!k.tail; return false; }
      const at = { x: midX(p), y: p.y + p.h }, last = k.tail, add = (q, more) => { k.len += dt; k.tail = { prev: k.tail, t: k.len, x: q.x, y: q.y, g: p.onGround, face: p.face, soft: false, ...more }; };
      if (last && (k.off || Math.hypot(at.x - last.x, at.y - last.y) > C.FAR * T)) { // back from a bubble: the kitten will hop over there
        const n = Math.max(1, Math.round(C.HOP / dt)); for (let i = 1; i <= n; i++) { add(arc(last, at, i / n, T), { soft: true, g: false, face: Math.sign(at.x - last.x) || p.face }); k.lag += dt; }
      }
      k.off = false; add(at); return true;
    },
    // What the hero did at second `t` of the tape.
    tapeAt(k, t) { let n = k.tail; while (n && n.prev && n.prev.t >= t) n = n.prev; return n; },
    plateUnder(n) { return n.g ? 1 + this.catPlates.findIndex(q => Math.abs(n.x - q.x) < C.PLATE * T && Math.abs(n.y - q.y) < 6) : 0; },
    runKitten(c, k, dt) {
      const p = k.kind === 'fire' ? this.fire : this.water, fresh = this.record(k, p, dt), first = !k.tail ? -C.DELAY : k.len - C.DELAY - k.lag;
      if (first < 0) {
        if (!k.tail) return; const a = this.tapeAt(k, 0), was = k.mode; k.mode = first > -C.FLY || was === 'fly' ? 'fly' : first > -C.RING || was === 'ring' ? 'ring' : 'sit'; k.x0 = a.x; k.y0 = a.y; // x0, y0: where it will land
        if (k.mode !== was && k.mode !== 'sit') this.cue(k.mode === 'fly' ? 'catHop' : 'catRing', k.mode === 'fly' ? c.x : a.x, k.mode === 'fly' ? c.y : a.y, k);
        if (k.mode === 'fly') { const q = arc(c, a, clamp(1 + first / C.FLY, 0, 1), 1.6 * T); k.x = q.x; k.y = q.y; k.face = Math.sign(a.x - c.x) || 1; k.ground = false; } else k.face = Math.sign(midX(p) - k.x) || k.face;
        return;
      }
      if (k.mode !== 'run') { k.mode = 'run'; this.cue('catLand', k.x0, k.y0, k); }
      let n = this.tapeAt(k, first), at = this.plateUnder(n); const q = this.catPlates[k.plate - 1];
      if (k.plate && at !== k.plate) {
        if (this.catRound(c) === 3 && !k.spent && q.ready && k.wait < C.WAIT) { k.wait += dt; if (fresh) k.lag += dt; n = null; } // it looks up and waits for the other one
        else { if (this.catRound(c) === 3 && !k.spent && q.ready) this.cue('catShrug', k.x, k.y, k); k.plate = at; k.wait = 0; k.spent = false; }
      } else if (at && !k.plate) { k.plate = at; k.wait = 0; k.spent = false; if (this.catPlates[at - 1].ready) this.cue('catUhOh', n.x, n.y, k); }
      if (!n) return;
      if (k.lag > 0) k.lag = Math.max(0, k.lag - C.HURRY * dt);
      const x = n.x + k.slipX, y = n.y + k.slipY; k.v = (x - k.x) / dt; k.vy = (y - k.y) / dt; Object.assign(k, { x, y, face: n.face, ground: n.g, soft: n.soft });
    },
    // Who stood still when it came is a statue until the two have parted.
    catTouch(c, k) {
      for (const p of this.players) {
        const body = { x: k.x - C.W / 2, y: k.y - C.H, w: C.W, h: C.H }, me = who(p), hit = !p.dead && k.mode === 'run' && !k.soft && overlap(p, body);
        if (!hit) { k.safe &= ~me; continue; }
        if (k.safe & me) continue;
        if ((me === 1 ? c.still1 : c.still2) >= C.STILL || p.grace > 0 || k.wait > 0) { k.safe |= me; if (!p.grace) this.cue('catSniff', k.x, k.y, k); continue; }
        if (this.guestSide()) continue;
        if (this.mate(p).dead) { this.falls++; this.catAgain(c); return true; }
        k.safe |= me; this.cue('catOuch', midX(p), p.y + p.h / 2, k); this.kill(p, 'rock');
      }
      return false;
    },
    // Both down. Nothing is lost but the round.
    catAgain(c) {
      c.again++; c.held = C.AGAIN;
      this.players.forEach((p, i) => { const at = this.starts[i]; if (!p.dead) this.cue('catOuch', midX(p), p.y + p.h / 2, c); if (p.bubbled) this.rescue(p, at); this.toStart(p, i); });
      this.dying = 0; this.cue('catAgain', this.starts[0].x, this.starts[0].y, c); this.catTo(c, 'nap', C.NAP);
    },
    catCatch(c, list) {
      for (const q of list) q.falls = true;
      for (const k of this.kittens) if (k.live && k.plate) k.x = this.catPlates[k.plate - 1].x;
      this.catTo(c, 'fall', C.FALL);
    },
    updateCopycat(c, dt) {
      this.players.forEach((p, i) => { const f = 'still' + (i + 1), calm = !p.dead && p.onGround && Math.abs(p.vx) < 5; c[f] = calm ? Math.min(1, c[f] + dt) : 0; });
      c.boing = Math.max(0, c.boing - dt * 3);
      if (c.held > 0) { c.held = Math.max(0, c.held - dt); this.players.forEach((p, i) => { if (!p.dead && !p.far()) this.toStart(p, i); }); return; }
      const round = this.catRound(c), copy = c.state === 'copy', boss = !this.guestSide();
      for (const q of this.catPlates) {
        q.ready = (c.state === 'nap' || copy) && (round === 3 || q.phase === round && (!q.when || this.trigger(q.when)));
        q.down = q.falls ? c.state === 'fall' ? (1 - Math.max(0, c.t) / C.FALL) ** 2 : 1 : Math.max(0, q.down - dt * .9);
      }
      if (c.state === 'friend') { this.catBack(c, Math.min(1, c.t / C.BACK)); c.t = Math.min(C.BACK, c.t + dt); this.catBoing(c); return; }
      if (!copy) c.t = Math.max(0, c.t - dt);
      if (c.state === 'nap') { this.catBack(c, Math.min(1, (C.NAP - c.t) / C.BACK)); if (!c.t && boss) this.catTo(c, 'copy'); return; }
      if (c.state === 'fall') { if (!c.t && boss) { c.hits++; this.catTo(c, 'dizzy', c.hits < C.ROUNDS ? C.DIZZY : C.LAST); } return; }
      if (c.state === 'dizzy') { if (!c.t && boss) { if (c.hits < C.ROUNDS) this.catTo(c, 'nap', C.NAP); else this.catTo(c, 'friend'); } return; }
      const live = this.kittens.filter(k => k.live); for (const k of live) this.runKitten(c, k, dt);
      for (const k of live) if (this.catTouch(c, k)) return;
      if (!boss) return;
      const on = live.filter(k => k.mode === 'run' && k.plate && !k.spent && this.catPlates[k.plate - 1].ready).map(k => this.catPlates[k.plate - 1]);
      if (on.length === live.length && new Set(on).size === live.length) this.catCatch(c, on);
    },
    catBack(c, u) { for (const k of this.kittens) { if (!k.live) { k.x = c.x; k.y = c.y; continue; } const q = arc({ x: k.x0, y: k.y0 }, c, u, u < 1 ? 2 * T : 0); k.x = q.x; k.y = q.y; k.ground = u >= 1; if (u >= 1 && k.mode === 'back') { k.mode = 'sit'; if (c.state === 'nap') k.live = false; } } },
    catBoing(c) {
      for (const p of this.players) {
        const feet = p.y + p.h; if (p.dead || p.ride || p.far() || c.t < C.BACK || p.vy <= 60 || Math.abs(midX(p) - c.x) > (C.W + p.w) / 2 || feet < c.y - C.H || feet > c.y - C.H + 20) continue;
        p.y = c.y - C.H - p.h; p.vy = -C.BOING; p.onGround = false; p.standing = null; p.tossed = HOLLOW.JELLY.LATE; p.sprung = HOLLOW.JELLY.HOLD; p.stretch = 1; p.coyote = 0; p.jumpBuf = 0; p.gliding = false; p.dashT = 0; p.refresh(); c.boing = 1; this.cue('catBoing', midX(p), c.y - C.H, c);
      }
    }
  });

  K.add({
    lists: ['copycats', 'kittens', 'catPlates'], build,
    step(lv, dt) { for (const c of lv.copycats) { lv.updateCopycat(c, dt); if (lv.dying > 0) return; } },
    pack: lv => [lv.copycats.map(c => [MOODS.indexOf(c.state), K.near(c.t), c.hits, c.again]), lv.copycats.length ? lv.kittens.map(k => [k.live ? 1 : 0, K.near(k.len - k.lag, 2), Math.round(k.x), Math.round(k.y), K.near(k.wait, 1)]) : []],
    apply(lv, [cats, kittens]) {
      lv.copycats.forEach((c, i) => {
        if (!Array.isArray(cats[i])) return; const [mood, t, hits, again] = cats[i], state = MOODS[mood]; if (!state || again < c.again) return;
        if (again > c.again) { lv.catAgain(c); c.again = again; }
        if (lv.overruled(c, mood + 10 * hits, MOODS.indexOf(c.state) + 10 * c.hits)) {
          c.hits = hits; if (state === 'fall') lv.kittens.forEach((k, j) => { const q = kittens[j]; if (!q || !q[0]) return; k.live = true; k.x = q[2]; k.y = q[3]; const n = lv.catPlates.findIndex(p => Math.abs(p.x - k.x) < C.PLATE * T && Math.abs(p.y - k.y) < T); if (n < 0) return; lv.catPlates[n].falls = true; if (!k.plate) lv.cue('catUhOh', k.x, k.y, k); k.plate = n + 1; k.mode = 'run'; });
          lv.catTo(c, state, t);
        } else if (Math.abs(c.t - t) > .3 && c.state === state) c.t = t;
        if (c.state !== 'copy' || state !== 'copy') return;
        lv.kittens.forEach((k, j) => {
          if (!kittens[j]) return; const [live, play, x, y, wait] = kittens[j]; k.live = !!live; if (!live) return;
          if (!k.tail && play > 0) { const p = k.kind === 'fire' ? lv.fire : lv.water; if (!p.dead) lv.record(k, p, 1 / 60); } // joined late: no tape yet
          if (Math.abs(play - (k.len - k.lag)) > .35) k.lag = k.len - play; if (Math.abs(wait - k.wait) > .5) k.wait = wait;
          if (k.mode === 'run') { const dx = x - (k.x - k.slipX), dy = y - (k.y - k.slipY), off = Math.hypot(dx, dy) > 2.5 * T; k.slipX = off ? dx : 0; k.slipY = off ? dy : 0; }
        });
      });
    }
  });
}
