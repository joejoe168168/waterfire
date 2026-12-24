'use strict';
/* =========================================================================
   custom-run.js — plays any level definition outside the campaign.
   Workshop tests, shared levels and the Daily Trial all run through here, so nothing they do
   can touch campaign ranks, times, medals or unlocks: Game.levelComplete never sees these levels.
     CustomRun.start({
       def, theme:{s,r}, solo, name,            // what to play and which realm it should look like
       rules: { clock, oneLife, treasure, moon, speed },
       back: 'Editor',                          // label for the HUD / pause "leave" buttons
       onBack(), onWin(result) -> card, onFail(reason, result) -> card
     })
     card = { title, sub, stars, lines:[[label,value]], note, buttons:[{ label, main, act }] }
   Every Bus event from these runs carries level.custom === true.
   ========================================================================= */
const CustomRun = {
  run: null,
  blocked() { if (window.NetCoop && window.NetCoop.active) { UI.toast('Leave the online room first.', 2200); return true; } return false; },
  start(cfg) {
    if (this.blocked()) return false;
    const home = this.run ? this.run.home : Game.season;
    if (Game.season !== cfg.theme.s) Game.setSeason(cfg.theme.s);
    this.run = { cfg, home, tries: 0 };
    document.body.classList.add('custom-run');
    $('btnMenu').textContent = '◀ ' + (cfg.back || 'Back'); $('btnPauseMap').textContent = cfg.back || 'Back';
    this.begin(0, false); return true;
  },
  build(cfg) {
    const season = Game.season; Game.season = cfg.theme.s; // Level reads its look from the current season
    let lv; try { lv = new Level(cfg.def, LevelTools.themeIndex(cfg.theme)); } finally { Game.season = season; }
    const rules = cfg.rules || {};
    lv.custom = true; lv.rules = rules; lv.speed = rules.speed || 1; lv.remake = () => this.build(cfg);
    if (rules.treasure) lv.win = function () {
      const left = this.gems.filter(g => !g.got).length;
      if (!left) return Level.prototype.win.call(this);
      if (!(this.time < this.nagAt)) { this.nagAt = this.time + 3; UI.toast(left === 1 ? 'One crystal is still out there!' : left + ' crystals are still out there!', 2000); }
    };
    if (rules.oneLife) lv.restart = () => this.fail('life');
    return lv;
  },
  begin(deaths, restart) {
    const { cfg } = this.run; this.run.tries++;
    if (Game.season !== cfg.theme.s) Game.setSeason(cfg.theme.s);
    Game.fairySel = 0; Game.fairyDrag = null; Audio.init(); Audio.resume();
    Game.acc = 0; Input.down = {}; Input.flush();
    Game.solo = !!cfg.solo; Game.active = 'fire'; Game.current = LevelTools.themeIndex(cfg.theme);
    const lv = this.build(cfg); lv.deaths = deaths; Game.level = lv; Game.state = 'play'; Game.paused = false; Render.bgLevel = -1;
    $('hud').style.display = 'flex'; $('lvlName').textContent = cfg.name || cfg.def.name;
    UI.hideAll();
    if (!restart && cfg.def.hint) UI.toast(cfg.def.hint, 3600);
    UI.hud(lv); Bus.emit('level:start', { level: lv, restart: !!restart });
  },
  result(level) {
    const got = level.gems.filter(g => g.got).length, total = level.gems.length, par = this.run.cfg.def.par;
    return { time: level.time, deaths: level.deaths, assisted: !!level.assisted, got, total, par, tries: this.run.tries, stars: 1 + (got === total ? 1 : 0) + (level.time <= par ? 1 : 0) };
  },
  won(level) {
    if (!this.run || Game.level !== level || Game.state !== 'play') return;
    Game.state = 'customEnd'; this.card(this.run.cfg.onWin(this.result(level)), true);
  },
  // R or the back button during the short victory pause still counts the win.
  settle() {
    const lv = Game.level; if (!this.run || !lv || !lv.done || Game.state !== 'play') return false;
    this.won(lv); return true;
  },
  fail(reason) {
    const run = this.run; if (!run || Game.state !== 'play') return;
    Game.state = 'customEnd'; this.card(run.cfg.onFail ? run.cfg.onFail(reason, this.result(Game.level)) : { title: 'Try again', buttons: [] }, false);
  },
  // Leave the run and put the player's own season back.
  stop() {
    const run = this.run; if (!run) return null;
    this.run = null; Game.level = null; Game.paused = false; Render.bgLevel = -1; Render.bgCache = null;
    document.body.classList.remove('custom-run'); $('hud').style.display = 'none';
    $('btnMenu').textContent = '☰ Map'; $('btnPauseMap').textContent = 'Map';
    Game.state = 'customEnd'; if (Game.season !== run.home) Game.setSeason(run.home);
    return run;
  },
  leave() { const run = this.stop(); if (run) run.cfg.onBack(); },
  retry() { this.begin(0, true); },
  async copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { }
    const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { } t.remove(); return ok;
  },
  card(card, won) {
    const ov = Menu.overlay('ovCustomEnd', '<div class="card"><div class="sub"></div><h2></h2><div class="stars"></div><div class="stat"></div><p class="tip"></p><div class="row" style="margin-top:14px"></div></div>');
    ov.querySelector('.sub').textContent = card.sub || ''; ov.querySelector('h2').textContent = card.title; ov.querySelector('h2').tabIndex = -1;
    const stars = ov.querySelector('.stars'); stars.hidden = card.stars === undefined;
    stars.replaceChildren(...[0, 1, 2].map(i => { const s = document.createElement('span'); s.textContent = '★'; if (i < card.stars) s.className = 'on'; return s; }));
    stars.setAttribute('aria-label', (card.stars || 0) + ' of 3 stars');
    ov.querySelector('.stat').replaceChildren(...(card.lines || []).map(([k, v]) => { const s = document.createElement('span'), b = document.createElement('b'); b.textContent = v; s.append(k, b); return s; }));
    ov.querySelector('.tip').textContent = card.note || '';
    const row = ov.querySelector('.row'), add = (label, act, main) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (main ? '' : ' ghost'); b.textContent = label; b.onclick = () => { Audio.click(); act(); }; row.append(b); return b; };
    let focus = null;
    for (const b of card.buttons) { const el = add(b.label, b.act, b.main); if (b.main) focus = el; }
    if (won && window.Replay && Replay.ready()) { const el = add('⏪ Replay', () => Replay.play(() => { Game.state = 'customEnd'; UI.show('ovCustomEnd'); })); row.prepend(el); }
    UI.show('ovCustomEnd'); (focus || row.lastElementChild)?.focus({ preventScroll: true });
  }
};
window.CustomRun = CustomRun;

{
  const update = Level.prototype.update;
  Level.prototype.update = function (dt) {
    const live = !this.done && !(this.dying > 0); update.call(this, dt);
    const r = this.rules; if (!r || !live || this.done || this.dying > 0) return;
    if (r.moon) LevelTools.moon(this, dt);
    if (r.clock && this.time > r.clock && this === Game.level) CustomRun.fail('clock');
  };
  const loop = Game.loop;
  Game.loop = function (now) { // "Swift" runs more physics steps per second; each step is unchanged
    if (this.level && this.level.speed > 1 && this.state === 'play' && !this.paused) this.acc += Math.min(0.1, (now - this.last) / 1000) * (this.level.speed - 1);
    loop.call(this, now);
  };
  const startLevel = Game.startLevel;
  Game.startLevel = function (i, isRestart = false, deaths = 0) {
    if (CustomRun.run) { if (isRestart) return CustomRun.settle() || CustomRun.begin(deaths, true); CustomRun.stop(); }
    return startLevel.call(this, i, isRestart, deaths);
  };
  const complete = Game.levelComplete;
  Game.levelComplete = function (level) { if (level.custom) CustomRun.won(level); else complete.call(this, level); };
  const toMap = Game.toMap;
  Game.toMap = function () { if (CustomRun.run) CustomRun.settle() || CustomRun.leave(); else toMap.call(this); };
  const show = UI.show;
  UI.show = function (id) {
    show.call(this, id);
    if (id === 'ovPause' && CustomRun.run) $('pauseMode').textContent = (CustomRun.run.cfg.name || '') + ' · ' + (Game.solo ? 'Solo mode' : 'Co-op mode');
  };
  const hud = UI.hud;
  UI.hud = function (level) {
    hud.call(this, level); if (!level.custom) return;
    const r = level.rules, el = $('runGoal'); if (!el) return;
    const left = r.clock ? Math.max(0, r.clock - level.time) : 0;
    el.textContent = (r.clock ? '⏳ ' + fmtTime(left) + ' left' : 'Par ' + fmtTime(level.def.par)) + (r.oneLife ? ' · ♥ One life' : level.deaths ? ' · ↻ ' + level.deaths : '');
    el.style.color = r.clock && left < 10 ? '#ff9a7a' : '';
  };
  const css = document.createElement('style');
  css.textContent = `body.custom-run #ovPause .season-bar,body.custom-run #btnPauseOnline{display:none}
#ovCustomEnd .card{max-width:620px}#ovCustomEnd h2:focus{outline:none}#ovCustomEnd .stars[hidden]{display:none}#ovCustomEnd .tip{max-width:52ch;margin:14px auto 0;line-height:1.5}`;
  document.head.append(css);
}
