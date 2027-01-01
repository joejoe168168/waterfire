'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: the mother dragon, rules of rooms 55 and 60. Nobody fights here.
     sneeze   with `warn`: "Ah... ah..." for that long after the rune, then her dust rolls after the heroes: at `hurry` while it is far
              behind the last one, at `speed` close by. Every few seconds it stops for a breath. Whoever it touches is puffed back to the
              start together with the partner: no bubble, no fall, crystals and broken stone stay, runes and bridges rest. After three
              puffs it never hurries again. Both past `end`: she sneezes them home (season5-mechanics-4.js).
     mother   { x, y, id, back: { x, y, w } }. Sleeps until every heart in the room beats, opens her eyes, waits until both heroes have
              stood on her back for a moment, then powers `id` for good: the shift and the gates of that name do the rest.
   Only level time and the heroes' places count. Online the host decides; the other phone moves its own hero back.
   Built on S5Kit (season5-mechanics-2.js). Pictures, sounds and the flight home: season5-mother-view.js.
   ========================================================================= */
const MOTHER = {
  CHASE: { LEAD: 9, EASY: 3, EVERY: 5, BREATH: 1.1, AHS: 3, PUFF: 0.6, NEAR: [4, 2], BLOWN: 1500 }, // tiles behind the last hero beyond which it hurries, puffs until it stops hurrying, s from breath to breath, s it holds its breath, "ah"s in the warning, s until the heroes can move again, tiles at which it sounds a warning, px/s as the sneeze blows it away
  PULL: 120,                                                                          // px: crystals this near are swept along on the flight home
  EYES: 2, COUNT: 1                                                                   // s to open her eyes, s both must stand on her back
};

{
  const M = MOTHER, K = S5Kit;

  const build = {
    mother(e, lv) { const m = { x: e.x * T + T / 2, y: (e.y + 1) * T, id: e.id || null, on: false, state: 0, t: 0, back: { x: e.back.x * T, y: e.back.y * T, w: e.back.w * T } }; lv.mothers.push(m); if (m.id) lv.sources.push(m); }
  };

  const updateSneeze = Level.prototype.updateSneeze;
  Object.assign(Level.prototype, {
    updateSneeze(s, dt) { if (s.warn === undefined) updateSneeze.call(this, s, dt); else if (s.thrown) s.x = Math.max(-3 * T, s.x - MOTHER.CHASE.BLOWN * dt); else this.updateChase(s, dt); },
    updateChase(s, dt) {
      const C = M.CHASE;
      if (s.puff > 0) { // both stand at the start until the dust has settled
        s.puff = Math.max(0, s.puff - dt); this.players.forEach((p, i) => { if (!p.dead && !p.far()) this.toStart(p, i); }); return;
      }
      if (!s.going) {
        if (!s.ah && !this.trigger(s.start)) return;
        const was = Math.floor(s.ah * C.AHS / s.warn); if (!s.ah) this.cue('ah', s.end, H / 3, s);
        s.ah += dt; const now = Math.floor(s.ah * C.AHS / s.warn); if (now !== was && now < C.AHS) this.cue('ah', s.end, H / 3, s);
        if (s.ah >= s.warn) { s.going = true; s.t = 0; this.cue('stormStart', Math.max(30, s.x), H / 2, s); }
        return;
      }
      const up = this.players.filter(p => !p.dead), last = up.filter(p => p.x < s.end).sort((a, b) => a.x - b.x)[0];
      if (!last && up.length === 2) { // both on her nose
        s.x = Math.max(s.x, Math.min(s.end - T, s.x + HEARTLAND.SNEEZE.RUSH * dt)); if (!s.inhale) this.cue('sneezeIn', s.end, H / 2, s);
        s.inhale += dt; if (s.inhale >= HEARTLAND.SNEEZE.INHALE && !this.guestSide()) this.throwOut(s); return; // the other phone waits for the host's word: a catch may still come
      }
      s.inhale = 0; s.t += dt;
      const breath = s.t % C.EVERY > C.EVERY - C.BREATH; if (breath !== s.breath) { s.breath = breath; if (breath) this.cue('ah', s.end, H / 3, s); }
      const gap = last ? (last.x - s.x) / T : 99; // one is in a bubble and the other on the nose: it waits
      const want = breath || !last ? 0 : gap > C.LEAD && s.puffs < C.EASY ? s.hurry : s.speed;
      s.v = K.toward(s.v, want, 160 * dt); s.x = Math.min(s.end - T, s.x + s.v * dt);
      for (const n of C.NEAR) if (gap < n && s.near >= n) this.cue('stormNear', s.x, last.y, s);
      s.near = gap;
      if (!this.guestSide() && last && last.x + 8 < s.x) this.puffBack(s);
    },
    toStart(p, i) { const at = this.starts[i]; if (p.ride) p.letGo(0, 0); Object.assign(p, { x: at.x, y: at.y, vx: 0, vy: 0, dashT: 0, gliding: false, standing: null, drift: 0, cannon: null, cannonLock: 0 }); p.refresh(); },
    puffBack(s) {
      const from = this.players.map(p => ({ x: p.x + p.w / 2, y: p.y + p.h / 2, dead: p.dead }));
      Object.assign(s, { x: s.x0, v: 0, going: false, thrown: false, ah: 0, t: 0, breath: false, inhale: 0, near: 99, puff: M.CHASE.PUFF, puffs: s.puffs + 1 });
      for (const q of this.timers) { q.left = 0; q.touching = false; }
      this.players.forEach((p, i) => { if (!p.dead) { this.cue('puffed', from[i].x, from[i].y, s); this.toStart(p, i); } });
      this.cue('puffBack', this.starts[0].x, this.starts[0].y, s);
    },

    updateMother(m, dt) {
      if (m.state === 4) return; m.t += dt;
      const on = this.players.every(p => !p.dead && p.onGround && Math.abs(p.y + p.h - m.back.y) < 4 && K.midX(p) > m.back.x && K.midX(p) < m.back.x + m.back.w);
      if (this.guestSide()) return; // the host says when
      if (!m.state && this.hearts.length && this.hearts.every(h => h.on)) this.motherState(m, 1);
      else if (m.state === 1 && m.t >= M.EYES) this.motherState(m, 2);
      else if (m.state === 2 && on) this.motherState(m, 3);
      else if (m.state === 3) { if (!on) this.motherState(m, 2); else if (m.t >= M.COUNT) this.motherState(m, 4); }
    },
    motherState(m, n) { m.state = n; m.t = 0; m.on = n === 4; const c = [, 'eyes', 'motherWaits', 'motherReady', 'motherUp'][n]; if (c) this.cue(c, m.x, m.y - T, m); }
  });

  K.add({
    lists: ['mothers'], build,
    ready(lv, def) {
      lv.starts = lv.players.map(p => ({ x: p.x, y: p.y }));
      def.ents.filter(e => e.t === 'sneeze').forEach((e, i) => { if (e.warn) Object.assign(lv.sneezes[i], { warn: e.warn, hurry: e.hurry || e.speed, x0: lv.sneezes[i].x, ah: 0, t: 0, breath: false, puff: 0, puffs: 0, near: 99 }); });
    },
    step(lv, dt) {
      for (const m of lv.mothers) lv.updateMother(m, dt);
      if (lv.sneezes.some(s => s.thrown && s.warn !== undefined)) for (const r of lv.blows) if (r.hero) for (const g of lv.gems) { // on the way home the crystals fly along
        if (g.got || g.kind !== r.hero.kind || Math.hypot(g.x - K.midX(r.hero), g.y - K.midY(r.hero)) > M.PULL) continue;
        g.got = true; lv.cue('swept', g.x, g.y, g);
      }
    },
    pack: lv => [lv.mothers.map(m => m.state), lv.sneezes.map(s => s.warn === undefined ? 0 : [K.near(s.ah, 1), s.puffs, K.near(s.t, 1)])],
    apply(lv, [mothers, sneezes]) {
      lv.mothers.forEach((m, i) => { const n = mothers[i]; if (n !== m.state && n >= 0 && n <= 4 && m.state !== 4) lv.motherState(m, n); });
      lv.sneezes.forEach((s, i) => {
        if (!sneezes[i]) return; const [ah, puffs, t] = sneezes[i];
        if (puffs > s.puffs) { lv.puffBack(s); s.puffs = puffs; return; }
        if (puffs < s.puffs) return; // an old message
        if (ah && !s.ah) { s.ah = ah; lv.cue('ah', s.end, H / 3, s); } if (s.going && Math.abs(t - s.t) > .4) s.t = t;
      });
    }
  });
}
