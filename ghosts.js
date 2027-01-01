'use strict';
/* =========================================================================
   ghosts.js — race your best run, and watch the run you just finished.
     Ghosts  best run per campaign level: hero positions at 15 Hz, 2 px steps, delta coded to text.
             Kept in its own storage key with a hard budget and least-recently-used eviction, so it
             can never crowd out the save file.
     Replay  the last run in memory: hero inputs per physics step, re-simulated exactly.
   Off switch: Settings 'ghosts'.
   ========================================================================= */
Settings.define('ghosts', true);

const GhostCode = (() => {
  // Base-64 varints (5 bits + continue bit) of zig-zag deltas; "~" + count shortens a run of standstill samples.
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', Q = 2;
  const put = n => { let v = n < 0 ? -n * 2 - 1 : n * 2, s = ''; do { let d = v & 31; v >>>= 5; if (v) d |= 32; s += A[d]; } while (v); return s; };
  function pack(samples) { // samples: [fx, fy, wx, wy] in px
    let out = '', last = [0, 0, 0, 0], still = 0;
    const rest = () => { if (still) out += '~' + put(still); still = 0; };
    for (const s of samples) {
      const q = s.map(v => Math.round(v / Q)), d = q.map((v, i) => v - last[i]); last = q;
      if (!d.some(Boolean)) still++; else { rest(); out += d.map(put).join(''); }
    }
    rest(); return out;
  }
  function unpack(text) {
    const out = [], cur = [0, 0, 0, 0]; let i = 0;
    const get = () => { let v = 0, sh = 0, d; do { d = A.indexOf(text[i++]); if (d < 0 || sh > 25) throw Error('bad ghost'); v |= (d & 31) << sh; sh += 5; } while (d & 32); return v & 1 ? -((v + 1) >> 1) : v >> 1; };
    while (i < text.length && out.length < 20000) {
      if (text[i] === '~') { i++; let n = Math.min(20000, get()); while (n-- > 0) out.push(cur.map(v => v * Q)); }
      else { for (let k = 0; k < 4; k++) cur[k] += get(); out.push(cur.map(v => v * Q)); }
    }
    return out;
  }
  return { pack, unpack };
})();

const Ghosts = {
  KEY: 'ember-tide-ghosts-v1', RATE: 8, MAX_ONE: 14000, MAX_ALL: 450000, // steps per sample · characters
  store: { v: 1, runs: {} }, live: null, rec: null,
  load() {
    try { const s = JSON.parse(localStorage.getItem(this.KEY) || 'null'); if (s && s.v === 1 && s.runs && typeof s.runs === 'object') this.store = s; } catch (e) { }
  },
  key: (season, index) => season + ':' + index,
  size() { let n = 0; for (const r of Object.values(this.store.runs)) n += (r.p || '').length + 60; return n; },
  evict(keep) { // drop the ghost that has gone unused the longest
    let old = null; for (const [k, r] of Object.entries(this.store.runs)) if (k !== keep && (!old || (r.at || 0) < (this.store.runs[old].at || 0))) old = k;
    if (!old) return false; delete this.store.runs[old]; return true;
  },
  persist(keep) {
    while (this.size() > this.MAX_ALL && this.evict(keep)) { }
    for (;;) {
      try {
        localStorage.setItem(this.KEY, JSON.stringify(this.store));
        localStorage.setItem(Save.key, JSON.stringify(Save.data)); // progress must still fit; it always wins over ghosts
        return true;
      } catch (e) {
        if (this.evict(keep)) continue;
        if (keep) { delete this.store.runs[keep]; keep = null; continue; }
        try { localStorage.removeItem(this.KEY); } catch (e2) { }
        Save.save(); return false;
      }
    }
  },
  begin(level) {
    this.rec = null; this.live = null;
    if (level.custom || (window.NetCoop && window.NetCoop.active)) return;
    this.rec = { level, n: 0, s: [], g: [] };
    if (!Settings.get('ghosts')) return;
    const run = this.store.runs[this.key(level.season, level.index)]; if (!run) return;
    try { const pts = GhostCode.unpack(run.p); if (pts.length) this.live = { level, pts, flips: run.g || [], time: run.t, heroes: [new Player('fire', 0, 0), new Player('water', 0, 0)] }; } catch (e) { }
  },
  step(level) {
    const r = this.rec; if (!r || r.level !== level) return;
    if (r.n % this.RATE === 0) {
      const a = level.fire, b = level.water, i = r.s.length;
      r.s.push([a.x, a.y, b.x, b.y]);
      const g = (a.gravDir < 0 ? 1 : 0) | (b.gravDir < 0 ? 2 : 0); if (g !== (r.g.length ? r.g[r.g.length - 1][1] : 0)) r.g.push([i, g]);
    }
    r.n++;
  },
  finish({ level, season, index }) {
    const r = this.rec; if (!r || r.level !== level || level.custom || level.assisted) return;
    this.rec = null; const k = this.key(season, index), old = this.store.runs[k];
    if (old && old.t <= level.time) { old.at = Date.now(); return; }
    const p = GhostCode.pack(r.s); if (p.length > this.MAX_ONE) return;
    this.store.runs[k] = { t: Math.round(level.time * 100) / 100, p, g: r.g, at: Date.now() }; this.persist(k);
  },
  forget(season) { for (const k of Object.keys(this.store.runs)) if (k.startsWith(season + ':')) delete this.store.runs[k]; this.persist(); },
  draw(level) {
    const L = this.live; if (!L || L.level !== level || level.done || !Settings.get('ghosts')) return;
    const at = level.time * 120 / this.RATE, i = Math.floor(at), f = at - i, a = L.pts[i], b = L.pts[Math.min(i + 1, L.pts.length - 1)]; if (!a) return;
    let flip = 0; for (const [n, g] of L.flips) if (n <= i) flip = g;
    const pad = 90, box = this.pad || (this.pad = document.createElement('canvas')), px = Math.round(pad * 2 * DPR);
    if (box.width !== px) box.width = box.height = px;
    const main = ctx, g = box.getContext('2d');
    L.heroes.forEach((h, n) => {
      const jump = Math.abs(b[n * 2] - a[n * 2]) > 90 || Math.abs(b[n * 2 + 1] - a[n * 2 + 1]) > 90, t = jump ? 0 : f; // portals: do not slide across the room
      const x = lerp(a[n * 2], b[n * 2], t), y = lerp(a[n * 2 + 1], b[n * 2 + 1], t), dt = 1 / 60;
      h.vx = jump ? 0 : (b[n * 2] - a[n * 2]) * 15; h.vy = jump ? 0 : (b[n * 2 + 1] - a[n * 2 + 1]) * 15; h.onGround = Math.abs(h.vy) < 20; h.gravDir = flip & (1 << n) ? -1 : 1;
      if (Math.abs(h.vx) > 20) h.face = Math.sign(h.vx); h.animate(dt); h.squash = h.stretch = 0; h.idle = 0;
      // Painted off screen with the normal hero art, then laid down translucent.
      const ox = x + h.w / 2 - pad, oy = y + h.h / 2 - pad; h.x = x - ox; h.y = y - oy;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px, px); g.setTransform(DPR, 0, 0, DPR, 0, 0);
      const solo = Game.solo; Game.solo = false; ctx = g;
      try { Render.player(level, h); } finally { ctx = main; Game.solo = solo; }
      ctx.save(); ctx.globalAlpha = 0.3; ctx.drawImage(box, ox, oy, pad * 2, pad * 2); ctx.restore();
    });
  }
};
Ghosts.load();
window.Ghosts = Ghosts;

/* ------------------------- instant replay ------------------------- */
const Replay = {
  log: null, now: null,
  ready() { return !!(this.log && this.log.done && !this.log.level.hits && this.log.steps.length > 60); },
  begin(level) {
    this.log = null; if (window.NetCoop && window.NetCoop.active) return;
    const { season, index, def } = level;
    this.log = { level, steps: [], fairies: new Map(), done: false, make: level.remake || (() => { const s = Game.season; Game.season = season; try { return new Level(def, index); } finally { Game.season = s; } }) };
  },
  play(onEnd) {
    if (!this.ready()) return onEnd();
    const L = this.log, lv = L.make(); lv.custom = true; lv.replay = L; // never recorded, saved or counted
    for (const p of lv.players) p.controls = () => { const b = (L.steps[lv.at] || 0) >> (p.kind === 'fire' ? 0 : 4); return { l: b & 1, r: b & 2, j: b & 4, jp: b & 8 }; };
    lv.at = 0; this.now = { lv, onEnd, acc: 0, speed: 1, mine: Game.level, solo: Game.solo };
    Game.state = 'replay'; Game.solo = false; $('hud').style.display = 'none'; UI.hideAll(); $('touch').classList.remove('playing'); this.bar().hidden = false; Render.bgLevel = -1; Game.fit();
    $('replaySkip').focus({ preventScroll: true });
  },
  stop() {
    const n = this.now; if (!n) return; this.now = null; this.bar().hidden = true;
    Game.solo = n.solo; Game.level = n.mine; Render.bgLevel = -1; n.onEnd();
  },
  frame(dt) {
    const n = this.now, L = n.lv.replay, step = 1 / 120; n.acc += dt * n.speed;
    for (let k = 0; n.acc >= step && k < 48; k++) { n.acc -= step; n.lv.update(step); n.lv.at++; }
    if (n.acc > step) n.acc = 0;
    Render.frame(n.lv, dt);
    this.bar().querySelector('i').style.width = Math.min(100, n.lv.at / L.steps.length * 100) + '%';
    if (n.lv.winT > 1 || n.lv.at > L.steps.length + 240 || (n.lv.powers ? n.lv.dying > 0 : n.lv.deaths)) this.stop(); // with powers a fall is not the end of the run
  },
  bar() {
    let el = $('replayBar'); if (el) return el;
    el = document.createElement('div'); el.id = 'replayBar'; el.hidden = true;
    el.innerHTML = '<b>⏪ Replay</b><span><i></i></span><button type="button" id="replayFast">2×</button><button type="button" id="replaySkip">Skip ▶</button>';
    $('stage').append(el);
    $('replayFast').onclick = () => { if (this.now) { this.now.speed = this.now.speed === 1 ? 2 : 1; $('replayFast').textContent = this.now.speed === 1 ? '2×' : '1×'; } };
    $('replaySkip').onclick = () => this.stop(); return el;
  }
};
window.Replay = Replay;

{
  const css = document.createElement('style');
  css.textContent = `#replayBar{position:absolute;left:50%;top:10px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:8px 14px;border-radius:999px;background:#071b26e0;border:1px solid #91c3cc55;z-index:3;font-size:15px}
#replayBar[hidden]{display:none}#replayBar span{width:220px;height:6px;border-radius:6px;background:#ffffff22;overflow:hidden}#replayBar i{display:block;height:100%;background:#ffd76b}
#replayBar button{cursor:pointer;border:1px solid #91c3cc55;border-radius:999px;background:#17333f;color:var(--ink);font:800 14px var(--font);padding:6px 14px}`;
  document.head.append(css);
  // Recording sits right around one physics step, whatever speed the game is running at.
  const update = Level.prototype.update;
  Level.prototype.update = function (dt) {
    const L = Replay.log, on = L && L.level === this && !this.done && !(this.dying > 0);
    if (on) L.steps.push(0);
    update.call(this, dt);
    if (Ghosts.rec && Ghosts.rec.level === this && !(this.dying > 0)) Ghosts.step(this);
    if (on && this.done) L.done = true;
  };
  const controls = Player.prototype.controls;
  Player.prototype.controls = function () {
    const c = controls.call(this), L = Replay.log;
    if (L && Game.level === L.level && L.steps.length) L.steps[L.steps.length - 1] |= ((c.l ? 1 : 0) | (c.r ? 2 : 0) | (c.j ? 4 : 0) | (c.jp ? 8 : 0)) << (this.kind === 'fire' ? 0 : 4);
    return c;
  };
  const fairies = Level.prototype.updateFairies;
  Level.prototype.updateFairies = function (dt) {
    const R = this.replay;
    if (R) { // targets come from the recording, not from the keyboard or pointer
      const t = R.fairies.get(this.at); if (t) this.fairies.forEach((f, i) => { f.tx = t[i][0]; f.ty = t[i][1]; });
      const down = Input.down, drag = Game.fairyDrag; Input.down = {}; Game.fairyDrag = null;
      try { fairies.call(this, dt); } finally { Input.down = down; Game.fairyDrag = drag; } return;
    }
    const before = this.fairies.map(f => [f.tx, f.ty]); fairies.call(this, dt);
    const L = Replay.log; if (L && L.level === this && this.fairies.some((f, i) => f.tx !== before[i][0] || f.ty !== before[i][1])) L.fairies.set(L.steps.length - 1, this.fairies.map(f => [f.tx, f.ty]));
  };
  Bus.on('level:start', ({ level }) => { Ghosts.begin(level); Replay.begin(level); });
  Bus.on('level:complete', e => Ghosts.finish(e));
  const loop = Game.loop;
  Game.loop = function (now) {
    if (this.state !== 'replay') return loop.call(this, now);
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; Input.flush();
    Replay.frame(dt); requestAnimationFrame(t => this.loop(t));
  };
  const onKey = Game.onKey;
  Game.onKey = function (code) {
    if (this.state !== 'replay') return onKey.call(this, code);
    if (code === 'KeyM') this.toggleMute(); else if (['Escape', 'Enter', 'Space'].includes(code)) Replay.stop();
  };
  const rings = Render.rings; // painted just before the heroes, so the ghosts stay behind them
  Render.rings = function (level) { rings.call(this, level); Ghosts.draw(level); };
  const reset = Save.resetSeason;
  Save.resetSeason = function (s) { const id = s || Game.season; reset.call(this, s); Ghosts.forget(id); };
  const show = UI.show;
  UI.show = function (id) { show.call(this, id); if (id === 'ovWin') $('btnWinReplay').hidden = !Replay.ready(); };
  const b = document.createElement('button'); b.type = 'button'; b.id = 'btnWinReplay'; b.className = 'btn ghost'; b.textContent = '⏪ Replay'; $('btnWinRetry').before(b);
  b.onclick = () => { Audio.click(); Replay.play(() => { Game.state = 'win'; $('hud').style.display = 'flex'; UI.show('ovWin'); }); };
}
