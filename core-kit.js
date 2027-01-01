'use strict';
/* =========================================================================
   core-kit.js — shared services every feature layer builds on.
     Bus       tiny event bus            Bus.on('level:win', fn) / Bus.emit(...)
     Settings  persisted player options  Settings.get('shake') / .set / .define
     Fx        screen shake + flash      Fx.shake(6) / Fx.flash('#fff', .3)
     Menu      overlay + title helpers   Menu.overlay(id, html) / Menu.titleButton(...)
     Arcade    registry + lifecycle for modes that are not campaign levels
   Loaded after the campaign layers and before any feature module.
   ========================================================================= */

/* ------------------------- event bus ------------------------- */
// Events: level:start {level,restart} · level:death {level,hero,cause} · level:gem {level,gem}
//         level:complete {level,season,index,rank} · settings {key,value} · arcade:start {id} · arcade:end {id,result}
const Bus = {
  map: new Map(),
  on(name, fn) { if (!this.map.has(name)) this.map.set(name, new Set()); this.map.get(name).add(fn); return () => this.map.get(name).delete(fn); },
  emit(name, data) { for (const fn of this.map.get(name) || []) { try { fn(data); } catch (e) { console.error('Bus ' + name, e); } } }
};

/* ------------------------- settings ------------------------- */
const Settings = {
  defs: {},
  define(key, value) { this.defs[key] = value; },
  get(key) { const s = Save.data.settings; const v = s && Object.hasOwn(s, key) ? s[key] : undefined, d = this.defs[key]; return v === undefined || v === null || typeof v !== typeof d && d !== undefined ? d : v; },
  set(key, value) { (Save.data.settings = Save.data.settings || {})[key] = value; Save.save(); Bus.emit('settings', { key, value }); }
};
Settings.define('shake', true);
Settings.define('flash', true);
// Resetting campaign progress must never wipe options or the other modes' records.
{
  const reset = Save.reset;
  Save.reset = function () {
    const keep = {};
    for (const k of ['settings', 'arcade', 'workshop', 'daily', 'achievements', 'stats', 'ghosts']) if (this.data[k] !== undefined) keep[k] = this.data[k];
    reset.call(this); Object.assign(this.data, keep); this.save();
  };
}

/* ------------------------- screen effects ------------------------- */
const Fx = {
  power: 0, flashA: 0, flashC: '#fff', moved: false,
  shake(px) { if (Settings.get('shake') && !motionPreference.matches) this.power = Math.min(16, Math.max(this.power, px)); },
  flash(color, alpha = 0.35) { if (Settings.get('flash') && !motionPreference.matches) { this.flashC = color; this.flashA = Math.max(this.flashA, alpha); } },
  frame(dt) {
    if (this.power > 0.2) {
      this.power *= Math.pow(0.002, dt); this.moved = true;
      canvas.style.translate = `${rnd(-1, 1) * this.power}px ${rnd(-1, 1) * this.power}px`; // not transform: on phones that centres the field
    } else if (this.moved) { this.power = 0; this.moved = false; canvas.style.translate = ''; }
    if (this.flashA > 0.01) {
      ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = this.flashA; ctx.fillStyle = this.flashC; ctx.fillRect(0, 0, W, H); ctx.restore();
      this.flashA *= Math.pow(0.01, dt * 1.6);
    } else this.flashA = 0;
  }
};
{
  const frame = Render.frame;
  Render.frame = function (level, dt) { frame.call(this, level, dt); Fx.frame(dt); };
}

/* ------------------------- campaign events ------------------------- */
{
  const start = Game.startLevel;
  Game.startLevel = function (i, isRestart = false, deaths = 0) { start.call(this, i, isRestart, deaths); Bus.emit('level:start', { level: this.level, restart: !!isRestart }); };
  const kill = Level.prototype.kill;
  Level.prototype.kill = function (p, cause) { if (p.dead) return; kill.call(this, p, cause); Fx.shake(7); Bus.emit('level:death', { level: this, hero: p.kind, cause }); };
  const complete = Game.levelComplete;
  Game.levelComplete = function (level) {
    const was = this.state; complete.call(this, level);
    if (was === 'play' && this.state === 'win') Bus.emit('level:complete', { level, season: this.season, index: this.current, rank: $('winRank').textContent });
  };
  const update = Level.prototype.update;
  Level.prototype.update = function (dt) {
    const open = this.gemsLeft === undefined ? this.gems.filter(g => !g.got) : this.gemsLeft;
    update.call(this, dt);
    this.gemsLeft = open;
    if (open.some(g => g.got)) { for (const gem of open) if (gem.got) Bus.emit('level:gem', { level: this, gem }); this.gemsLeft = open.filter(g => !g.got); }
  };
}

/* ------------------------- menus ------------------------- */
const Menu = {
  // Create (or fetch) a full-stage overlay. Show it with UI.show(id).
  overlay(id, html, cls = '') {
    let el = $(id);
    if (!el) { el = document.createElement('div'); el.className = 'overlay ' + cls; el.id = id; $('stage').append(el); }
    if (html !== undefined) el.innerHTML = html;
    return el;
  },
  // Extra modes live in one row under the main play buttons.
  titleButton(id, label, onClick) {
    let row = $('titleModes');
    if (!row) { row = document.createElement('div'); row.id = 'titleModes'; row.className = 'row title-modes'; $('btnPlay').parentElement.after(row); }
    const b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'btn ghost small'; b.innerHTML = label;
    b.onclick = () => { Audio.init(); Audio.resume(); Audio.click(); onClick(); };
    row.append(b); return b;
  },
  backToTitle() { Game.state = 'title'; Game.paused = false; UI.show('ovTitle'); }
};

/* ------------------------- arcade framework -------------------------
   Arcade.register({
     id, name, tagline, icon, accent,            // hub card
     players: [{ id:'solo', label:'Solo' }, …],  // choices offered on the card
     better: 'high' | 'low',                     // how best scores compare
     help: 'one or two short sentences',         // shown as a toast at the start
     create(opts) -> session                     // opts = { players, seed }
   });
   session = {
     update(dt)        fixed 1/120 s steps, never called while paused
     draw(ctx, dt)     paint the whole 1152x720 frame (transform already set)
     hud()             -> { left, center, right } plain strings
     onKey(code)       optional      destroy() optional
   }
   Call Arcade.finish({ title, score, scoreText, lines:[[label,value],…], heading, tone:'fire'|'water'|'gold' }) once.
   Sessions may build a real `Level` from a generated map and reuse Player physics and Render.*;
   set Game.level to it, and override kill / win / restart on that instance.
*/
const Arcade = {
  games: [], session: null, def: null, opts: null, paused: false, over: false, acc: 0,
  register(def) { this.games.push(def); if ($('ovArcade')) this.buildHub(); },
  best(id, players) { const a = Save.data.arcade; return a && a[id + ':' + players]; },
  record(def, players, score) {
    if (typeof score !== 'number' || !isFinite(score)) return false;
    const a = Save.data.arcade = Save.data.arcade || {}, k = def.id + ':' + players, prev = a[k];
    const better = !prev || (def.better === 'low' ? score < prev.score : score > prev.score);
    if (better) a[k] = { score, at: Date.now() };
    a.plays = a.plays || {}; a.plays[def.id] = (a.plays[def.id] || 0) + 1;
    Save.save(); return better;
  },
  open() {
    if (window.NetCoop?.active) { UI.toast('Leave the online room to play the arcade.', 2200); return; }
    this.close(); Game.state = 'arcadeHub'; Game.paused = false; $('hud').style.display = 'none'; this.buildHub(); UI.show('ovArcade');
  },
  buildHub() {
    const ov = $('ovArcade'); if (!ov) return;
    const grid = ov.querySelector('.arc-grid'); grid.replaceChildren();
    for (const g of this.games) {
      const card = document.createElement('article'); card.className = 'arc-card'; card.style.setProperty('--accent', g.accent || '#8be08f');
      card.innerHTML = `<div class="arc-icon">${g.icon}</div><h3>${g.name}</h3><p>${g.tagline}</p><div class="arc-best"></div><div class="arc-go"></div>`;
      const bests = g.players.map(p => { const b = this.best(g.id, p.id); return b ? p.label + ' ' + (g.format ? g.format(b.score) : Math.round(b.score)) : null; }).filter(Boolean);
      card.querySelector('.arc-best').textContent = bests.length ? 'Best · ' + bests.join(' · ') : 'No record yet';
      for (const p of g.players) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small' + (p === g.players[0] ? '' : ' ghost'); b.textContent = p.label;
        b.dataset.arcade = g.id; b.dataset.players = p.id; b.onclick = () => { Audio.click(); this.start(g.id, { players: p.id }); }; card.querySelector('.arc-go').append(b);
      }
      grid.append(card);
    }
  },
  start(id, opts = {}) {
    const def = this.games.find(g => g.id === id); if (!def) return;
    this.close(); Audio.init(); Audio.resume();
    this.def = def; this.opts = { players: def.players[0].id, seed: (Math.random() * 2 ** 31) | 0, ...opts };
    this.paused = false; this.over = false; this.acc = 0; Input.down = {}; Input.flush();
    Game.state = 'arcade'; Game.paused = false; Game.solo = this.opts.players === 'solo'; Game.active = 'fire'; Game.fairyDrag = null;
    this.session = def.create(this.opts);
    UI.hideAll(); $('hud').style.display = 'none'; $('arcHud').hidden = false; this.touch(true); Game.fit();
    if (def.help) UI.toast(def.help, 4200);
    Bus.emit('arcade:start', { id });
  },
  touch(on) { $('touch').classList.toggle('playing', on); $('touch').classList.toggle('solo', Game.solo); $('touch').classList.toggle('arcade', on); $('stage').classList.toggle('menu', !on); },
  close() {
    if (this.session && this.session.destroy) this.session.destroy();
    this.session = null; this.paused = false; this.over = false; Game.level = null; Render.bgLevel = -1; Render.bgCache = null;
    if ($('arcHud')) $('arcHud').hidden = true;
  },
  togglePause() {
    if (Game.state !== 'arcade' || this.over) return;
    this.paused = !this.paused; this.acc = 0; Input.down = {}; Input.flush();
    if (this.paused) { UI.show('ovArcadePause'); this.touch(false); } else { UI.hideAll(); this.touch(true); }
    Game.fit();
  },
  finish(result) {
    if (this.over || !this.session) return;
    this.over = true; const record = this.record(this.def, this.opts.players, result.score);
    const ov = $('ovArcadeEnd'), best = this.best(this.def.id, this.opts.players), fmt = v => this.def.format ? this.def.format(v) : String(Math.round(v));
    ov.querySelector('.sub').textContent = this.def.name; ov.querySelector('h2').textContent = result.title || 'Round over';
    const big = ov.querySelector('.arc-score'); big.textContent = result.scoreText || (typeof result.score === 'number' ? fmt(result.score) : ''); big.dataset.tone = result.tone || 'gold';
    ov.querySelector('.arc-record').textContent = typeof result.score !== 'number' ? '' : record ? '★ New record!' : best ? 'Best ' + fmt(best.score) : '';
    ov.querySelector('.stat').replaceChildren(...(result.lines || []).map(([k, v]) => { const s = document.createElement('span'), b = document.createElement('b'); b.textContent = v; s.append(k, b); return s; }));
    Bus.emit('arcade:end', { id: this.def.id, players: this.opts.players, result, record });
    setTimeout(() => { if (this.over && Game.state === 'arcade') { UI.show('ovArcadeEnd'); this.touch(false); $('btnArcAgain').focus({ preventScroll: true }); } }, 900);
  },
  frame(dt) {
    if (!this.session) return;
    if (!this.paused) {
      this.acc += dt; const step = 1 / 120; let n = 0;
      while (this.acc >= step && n < 12 && this.session) { this.session.update(step); Input.flush(); this.acc -= step; n++; }
      if (n === 12) this.acc = 0;
    }
    if (!this.session) return;
    Render.t += this.paused ? 0 : dt; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    this.session.draw(ctx, this.paused ? 0 : dt); Fx.frame(dt);
    const h = this.session.hud && this.session.hud();
    if (h) for (const k of ['left', 'center', 'right']) { const el = $('arcHud').querySelector('.' + k), v = h[k] || ''; if (el.textContent !== v) { el.textContent = v; el.hidden = !v; } }
  },
  build() {
    const style = document.createElement('style');
    style.textContent = `
#ovArcade{justify-content:flex-start;padding:26px 30px;box-sizing:border-box;overflow:auto;background:linear-gradient(#06121ce8,#040b12f2),url('assets/s2-celestial-atlas.webp') center/cover}
.arc-head{display:flex;align-items:center;justify-content:space-between;width:100%;max-width:1060px}
.arc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;width:100%;max-width:1060px}
.arc-card{--accent:#8be08f;display:flex;flex-direction:column;gap:6px;padding:18px 18px 16px;border-radius:16px;text-align:left;background:#0a1d29e6;border:1px solid color-mix(in srgb,var(--accent) 45%,transparent)}
.arc-card h3{margin:0;font:700 20px var(--display);color:var(--accent)}.arc-card p{margin:0;font-size:13.5px;line-height:1.45;color:#c3d8dc;flex:1}
.arc-icon{font-size:32px;line-height:1.1}.arc-best{font-size:12px;color:#e8d79f;font-variant-numeric:tabular-nums}.arc-go{display:flex;gap:8px;margin-top:6px;flex-wrap:wrap}
#arcHud{position:absolute;inset:8px 12px auto;display:flex;justify-content:space-between;align-items:center;pointer-events:none;z-index:2;font-weight:800;font-size:15px}
#arcHud[hidden],#arcHud [hidden]{display:none}#arcHud span,#arcHud button{padding:6px 13px;border-radius:999px;background:#071b26d9;border:1px solid #91c3cc44;font:inherit;color:var(--ink);font-variant-numeric:tabular-nums}
#arcHud button{pointer-events:auto;cursor:pointer}#arcHud .end{display:flex;gap:8px}
.arc-score{font:900 60px/1.1 var(--display);margin:8px 0 0;color:#ffd76b}.arc-score[data-tone=fire]{color:#ff9a4d}.arc-score[data-tone=water]{color:#7fd4ff}
.arc-record{min-height:20px;color:#e8d79f;font-weight:800}
.title-modes{margin-top:10px}
#touch.arcade .touch-tools button+button{display:none}
@media(max-width:650px) and (orientation:portrait),(pointer:coarse) and (max-height:500px){#stage.menu .arc-grid{grid-template-columns:1fr}#stage.menu .arc-head h2{font-size:20px}}
@media(pointer:coarse) and (orientation:landscape) and (max-height:500px){#stage.menu .arc-grid{grid-template-columns:1fr 1fr;gap:10px}#stage.menu .arc-card{padding:11px 13px;gap:3px}#stage.menu .arc-icon{float:left;font-size:22px}#stage.menu .arc-card h3{font-size:17px}#stage.menu .arc-card p{font-size:12.5px;line-height:1.35}#stage.menu #ovArcade{padding:10px 16px;gap:10px}}`;
    document.head.append(style);
    Menu.overlay('ovArcade', '<div class="arc-head"><h2>Temple Arcade</h2><button type="button" class="btn ghost small" id="btnArcBack">◀ Title</button></div><div class="arc-grid"></div>');
    Menu.overlay('ovArcadePause', '<div class="card"><h2>Paused</h2><p class="tip">Press <kbd>P</kbd> or <kbd>Esc</kbd> to resume</p><div class="row" style="margin-top:12px"><button type="button" class="btn ghost" id="btnArcQuit">Arcade</button><button type="button" class="btn ghost" id="btnArcRestart">↻ Restart</button><button type="button" class="btn" id="btnArcResume">Resume</button></div></div>');
    Menu.overlay('ovArcadeEnd', '<div class="card"><div class="sub"></div><h2></h2><div class="arc-score"></div><div class="arc-record" role="status"></div><div class="stat"></div><div class="row" style="margin-top:18px"><button type="button" class="btn ghost" id="btnArcEndHub">Arcade</button><button type="button" class="btn" id="btnArcAgain">↻ Play again</button></div></div>');
    const hud = document.createElement('div'); hud.id = 'arcHud'; hud.hidden = true;
    hud.innerHTML = '<span class="left" hidden></span><span class="center" hidden></span><div class="end"><span class="right" hidden></span><button type="button" aria-label="Pause game">Ⅱ</button></div>';
    $('stage').append(hud); hud.querySelector('button').onclick = () => this.togglePause();
    const again = () => this.start(this.def.id, { players: this.opts.players });
    $('btnArcBack').onclick = () => Menu.backToTitle(); $('btnArcQuit').onclick = $('btnArcEndHub').onclick = () => this.open();
    $('btnArcRestart').onclick = $('btnArcAgain').onclick = again; $('btnArcResume').onclick = () => this.togglePause();
    // The thumb-sized pause button above the touch pads works here too.
    document.querySelector('.touch-tools button')?.addEventListener('click', () => { if (Game.state === 'arcade') this.togglePause(); });
    Menu.titleButton('btnArcade', '🎮 Arcade', () => this.open()); this.buildHub();
  }
};
Arcade.build();

// Route the loop, keys and focus loss to whichever mode is running.
{
  const loop = Game.loop;
  Game.loop = function (now) {
    if (this.state !== 'arcade') return loop.call(this, now);
    requestAnimationFrame(t => this.loop(t));
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    Arcade.frame(dt);
  };
  const onKey = Game.onKey;
  Game.onKey = function (code) {
    if (this.state === 'arcade') {
      if (code === 'KeyM') return this.toggleMute();
      if (Arcade.over) return;
      if (code === 'KeyP' || code === 'Escape') return Arcade.togglePause();
      if (Arcade.paused) return;
      if (this.solo && (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Tab')) { this.active = this.active === 'fire' ? 'water' : 'fire'; Audio.swap(); }
      if (Arcade.session && Arcade.session.onKey) Arcade.session.onKey(code);
      return;
    }
    if (this.state === 'arcadeHub' && code === 'Escape') return Menu.backToTitle();
    onKey.call(this, code);
  };
  const lost = () => { if (Game.state === 'arcade' && !Arcade.paused && !Arcade.over) Arcade.togglePause(); };
  addEventListener('blur', lost); document.addEventListener('visibilitychange', () => { if (document.hidden) lost(); });
  const fit = Game.fit;
  Game.fit = function () {
    fit.call(this);
    if (this.state === 'arcade' && !Arcade.paused) $('stage').style.transform = `scale(${Math.min(innerWidth / W, innerHeight / H)})`;
  };
}
