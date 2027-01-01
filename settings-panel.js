'use strict';
/* =========================================================================
   settings-panel.js — player options and the panel that edits them.
     Keys     physical key -> game code, applied at the Input layer
     Assist   slower game speed and "Take a hit"
     Panel    #ovSettings, opened from the title and both pause menus
   Other modules read options with Settings.get(key).
   ========================================================================= */
Settings.define('music', 0.6);      // 0..1
Settings.define('sfx', 0.8);        // 0..1
Settings.define('motion', 'auto');  // 'auto' | 'reduce' | 'full'
Settings.define('shapes', false);   // colour-blind shapes, drawn by the renderer
Settings.define('padScale', 1);
Settings.define('padOpacity', 1);
Settings.define('padFlip', false);
Settings.define('keys', {});        // { gameCode: physicalCode } for changed keys only
Settings.define('speed', 1);
Settings.define('takeHit', false);

/* ------------------------- volume ------------------------- */
{
  const init = Audio.init;
  Audio.applyVolume = function () { if (this.master) this.master.gain.value = this.muted ? 0 : 0.625 * Settings.get('sfx'); };
  Audio.init = function () { const fresh = !this.ctx; init.call(this); if (fresh && this.ctx) { this.applyVolume(); Bus.emit('audio:ready', { ctx: this.ctx }); } };
  Audio.setMuted = function (m) { this.muted = m; Save.data.muted = m; Save.save(); this.applyVolume(); Bus.emit('settings', { key: 'muted', value: m }); };
}

/* ------------------------- reduced motion ------------------------- */
{
  // Every renderer reads motionPreference.matches, so the choice is applied there.
  const device = window.matchMedia('(prefers-reduced-motion: reduce)');
  Object.defineProperty(motionPreference, 'matches', { configurable: true, get: () => { const m = Settings.get('motion'); return m === 'auto' ? device.matches : m === 'reduce'; } });
}
const applyDisplay = () => {
  document.body.classList.toggle('calm', motionPreference.matches);
  const root = document.documentElement.style;
  root.setProperty('--pad-scale', Settings.get('padScale')); root.setProperty('--pad-opacity', Settings.get('padOpacity'));
  $('touch').classList.toggle('flip', Settings.get('padFlip'));
};
Bus.on('settings', ({ key }) => {
  if (key === 'sfx') Audio.applyVolume();
  if (['motion', 'padScale', 'padOpacity', 'padFlip'].includes(key)) applyDisplay();
});
applyDisplay();

/* ------------------------- keys ------------------------- */
const Keys = {
  groups: [
    ['Fire Jay', [['ArrowLeft', 'Left'], ['ArrowRight', 'Right'], ['ArrowUp', 'Jump']]],
    ['Water Jac', [['KeyA', 'Left'], ['KeyD', 'Right'], ['KeyW', 'Jump']]],
    ['Game', [['ShiftLeft', 'Swap hero'], ['KeyR', 'Restart'], ['KeyP', 'Pause'], ['KeyH', 'Show links'], ['KeyM', 'Mute']]],
    ['Fairies', [['KeyI', 'Up'], ['KeyK', 'Down'], ['KeyJ', 'Left'], ['KeyL', 'Right'], ['KeyU', 'Next fairy']]]
  ],
  held: {}, reverse: {}, map: {},
  // Held modifiers turn other keys into browser shortcuts (Ctrl+W, Alt+←), so they cannot be game keys.
  reserved: /^(Control|Alt|Meta|OS|F\d|Enter|Tab|CapsLock|ContextMenu|PrintScreen)/,
  keyOf(code) { return this.map[code] || code; },
  nameOf(code) { for (const [group, rows] of this.groups) for (const [c, label] of rows) if (c === code) return `${group}: ${label.toLowerCase()}`; return code; },
  // Settle the saved keys so that every action has one key of its own, even if an old save disagrees with itself.
  rebuild() {
    const saved = Settings.get('keys'), codes = this.groups.flatMap(([, rows]) => rows.map(([code]) => code)), spare = [...'TYGBNVCXZEFQOS'].map(c => 'Key' + c);
    const take = (code, key) => !this.reverse[key] && !!(this.reverse[key] = code);
    const moved = codes.filter(code => saved[code] && saved[code] !== code && typeof saved[code] === 'string' && !this.reserved.test(saved[code]));
    this.reverse = {}; this.map = {};
    // Actions without a usable saved key get their default first. Whoever finds their key taken tries their default, then a spare.
    for (const code of codes) if (!moved.includes(code)) take(code, code);
    const lost = moved.filter(code => !take(code, saved[code])).filter(code => !take(code, code));
    for (const code of lost) [...spare, ...codes].some(key => take(code, key));
    for (const key in this.reverse) this.map[this.reverse[key]] = key;
  },
  // Give `code` a new key. If another action owns that key the two trade places.
  bind(code, key) {
    const map = { ...this.map }, old = this.keyOf(code), owner = this.reverse[key];
    map[code] = key; if (owner && owner !== code) map[owner] = old;
    for (const c of Object.keys(map)) if (map[c] === c) delete map[c];
    Settings.set('keys', map); this.rebuild();
    return owner && owner !== code ? owner : null;
  },
  reset() { Settings.set('keys', {}); this.rebuild(); },
  translate(key) {
    if (this.reverse[key]) return this.reverse[key];
    // Either Shift swaps heroes until that job moves to another key.
    if (key === 'ShiftRight') return this.keyOf('ShiftLeft') === 'ShiftLeft' ? 'ShiftLeft' : null;
    // A default key whose job moved elsewhere no longer does anything.
    return this.reverse[this.keyOf(key)] === key ? null : key;
  }
};
Keys.rebuild();
Input.press = e => {
  // Menus always answer to the ordinary arrows, Enter and Esc.
  const menu = document.querySelector('.overlay.show');
  const code = menu ? (Keys.reverse[e.code] === 'KeyP' ? 'KeyP' : e.code) : Keys.translate(e.code);
  if (!e.repeat) Keys.held[e.code] = code;
  return code;
};
Input.release = e => { const code = e.code in Keys.held ? Keys.held[e.code] : e.code; delete Keys.held[e.code]; return code; };

/* ------------------------- assist ------------------------- */
const Assist = {
  speed() { return window.NetCoop?.active ? 1 : clamp(Settings.get('speed'), 0.6, 1); },
  arcade: false
};
{
  // Slow the clock the loop reads instead of the physics step, so every mode behaves the same.
  const loop = Game.loop;
  Game.loop = function (now) {
    const speed = Assist.speed();
    if (speed < 1 && now > this.last) {
      this.last = now - Math.min(100, now - this.last) * speed;
      if (this.state === 'play' && this.level && !this.paused) this.level.assisted = true;
      if (this.state === 'arcade' && !Arcade.paused) Assist.arcade = true;
    }
    loop.call(this, now);
  };
  Bus.on('arcade:start', () => { Assist.arcade = false; });
  const record = Arcade.record;
  Arcade.record = function (def, players, score) { return Assist.arcade ? false : record.call(this, def, players, score); };

  // "Take a hit": step back to the last safe floor instead of restarting the room.
  const safe = new WeakMap();
  const update = Level.prototype.update;
  Level.prototype.update = function (dt) {
    update.call(this, dt);
    if (!Settings.get('takeHit')) return;
    for (const p of this.players) {
      if (p.mercy > 0) p.mercy -= dt;
      p.safeT = (p.safeT || 0) - dt;
      if (p.safeT > 0 || p.dead || p.cannon || !p.onGround || p.standing) continue;
      const row = Math.floor((p.y + p.h - 1) / T);
      if ([p.x, p.x + p.w].some(x => this.liquidAt(Math.floor(x / T), row))) continue;
      p.safeT = 0.2; const list = safe.get(p) || []; list.push({ x: p.x, y: p.y, g: p.gravDir }); if (list.length > 4) list.splice(1, 1); safe.set(p, list);
    }
  };
  const kill = Level.prototype.kill;
  Level.prototype.kill = function (p, cause) {
    const spots = safe.get(p);
    if (!Settings.get('takeHit') || window.NetCoop?.active || Game.state !== 'play' || Game.level !== this || !spots || !spots.length) return kill.call(this, p, cause);
    // Hit again straight away means that spot is not safe any more: fall back to an older one.
    if (p.mercy > 0 && spots.length > 1) spots.pop();
    const spot = spots[spots.length - 1];
    this.burst(p.x + p.w / 2, p.y + p.h / 2, p.kind === 'fire' ? '#ff9a4d' : '#7fd4ff', 18, 150, true);
    Object.assign(p, { x: spot.x, y: spot.y, vx: 0, vy: 0, gravDir: spot.g, onGround: true, mercy: 0.8, squash: 1 });
    this.assisted = true; this.hits = (this.hits || 0) + 1; Audio.die(p.kind === 'fire'); Fx.shake(4);
    UI.toast((p.kind === 'fire' ? 'Fire Jay' : 'Water Jac') + ' took a hit. Carry on.', 1200);
    Bus.emit('level:hit', { level: this, hero: p.kind, cause });
  };
}

/* ------------------------- save text ------------------------- */
const SaveText = {
  tag: 'WATERFIRE1.',
  write() { return this.tag + btoa(unescape(encodeURIComponent(JSON.stringify(Save.data)))); },
  read(text) {
    const raw = String(text).trim();
    if (!raw.startsWith(this.tag)) throw new Error('That is not a waterfire save.');
    let data;
    try { data = JSON.parse(decodeURIComponent(escape(atob(raw.slice(this.tag.length).replace(/\s+/g, ''))))); } catch (e) { throw new Error('The save text is incomplete. Copy all of it and try again.'); }
    if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.unlocked !== 'number') throw new Error('That is not a waterfire save.');
    for (const sd of [data, ...Object.keys(data).filter(k => /^s\d+$/.test(k)).map(k => data[k])]) {
      if (!sd || typeof sd !== 'object' || Array.isArray(sd)) throw new Error('That is not a waterfire save.');
      const ranks = {}; for (const [i, r] of Object.entries(sd.ranks || {})) if (/^\d+$/.test(i) && 'ABC'.includes(r)) ranks[i] = r;
      const times = {}; for (const [i, t] of Object.entries(sd.times || {})) if (/^\d+$/.test(i) && t > 0) times[i] = +t;
      sd.ranks = ranks; sd.times = times; sd.unlocked = Math.max(1, Math.floor(+sd.unlocked) || 1);
    }
    return data;
  }
};

/* ------------------------- panel ------------------------- */
const Panel = {
  tab: 'sound', waiting: null,
  tabs: [['sound', 'Sound'], ['display', 'Display'], ['keys', 'Keys'], ['touch', 'Touch'], ['assist', 'Assist'], ['save', 'Save']],
  open() { this.draw(); Screens.open('ovSettings'); },
  row(title, note, control, id) {
    const row = document.createElement('div'), text = document.createElement('div'), ctl = document.createElement('div');
    row.className = 'set-row'; ctl.className = 'set-ctl';
    text.innerHTML = '<b></b>' + (note ? '<small></small>' : ''); text.firstChild.textContent = title; if (note) text.lastChild.textContent = note;
    text.firstChild.id = 'set-' + id; ctl.append(...[].concat(control)); row.append(text, ctl);
    for (const c of ctl.querySelectorAll('input,.switch,.seg')) c.setAttribute('aria-labelledby', 'set-' + id);
    return row;
  },
  slider(key, title, note, min, max, step) {
    const input = document.createElement('input'), out = document.createElement('output'), pct = v => Math.round(v * 100) + '%';
    Object.assign(input, { type: 'range', min, max, step, value: Settings.get(key), id: 'opt-' + key }); out.textContent = pct(input.value); input.setAttribute('aria-valuetext', out.textContent);
    input.oninput = () => { Settings.set(key, +input.value); out.textContent = pct(input.value); input.setAttribute('aria-valuetext', out.textContent); };
    if (key === 'sfx') input.onchange = () => { Audio.init(); Audio.gem(true); };
    return this.row(title, note, [input, out], key);
  },
  toggle(key, title, note, get = () => Settings.get(key), set = v => Settings.set(key, v)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'switch'; b.id = 'opt-' + key; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(!!get()));
    b.onclick = () => { set(!get()); b.setAttribute('aria-checked', String(!!get())); Audio.click(); };
    return this.row(title, note, b, key);
  },
  choice(key, title, note, options) {
    const seg = document.createElement('div'); seg.className = 'seg'; seg.setAttribute('role', 'group');
    for (const [value, label] of options) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', String(Settings.get(key) === value));
      b.onclick = () => { Settings.set(key, value); for (const x of seg.children) x.setAttribute('aria-pressed', String(x === b)); Audio.click(); }; seg.append(b);
    }
    return this.row(title, note, seg, key);
  },
  button(label, act, cls = 'btn ghost small') { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label; b.onclick = () => { Audio.click(); act(b); }; return b; },
  pages: {
    sound() { return [
      this.slider('music', 'Music', 'Changes with each realm and builds as you near the last crystal.', 0, 1, 0.05),
      this.slider('sfx', 'Effects', 'Jumps, crystals, switches and doors.', 0, 1, 0.05),
      this.toggle('muted', 'Mute everything', '', () => Audio.muted, () => Game.toggleMute())]; },
    display() { return [
      this.toggle('shapes', 'Colour-blind shapes', 'Adds a flame or a drop to everything that belongs to one hero.'),
      this.choice('motion', 'Motion', 'Reduced motion calms drifting scenery and menu animation.', [['auto', 'Device'], ['reduce', 'Reduced'], ['full', 'Full']]),
      this.toggle('shake', 'Screen shake', ''), this.toggle('flash', 'Flashes', 'Short full-screen flashes on big moments.')]; },
    touch() { return [
      this.slider('padScale', 'Button size', '', 0.85, 1.3, 0.05), this.slider('padOpacity', 'Button opacity', '', 0.3, 1, 0.05),
      this.toggle('padFlip', 'Swap sides', 'Puts Fire Jay on the right and Water Jac on the left.')]; },
    assist() { return [
      this.slider('speed', 'Game speed', 'Slower play gives you more time to think and react.', 0.6, 1, 0.05),
      this.toggle('takeHit', 'Take a hit', 'A hero who touches something deadly returns to safe ground. The room does not restart.'),
      Object.assign(document.createElement('p'), { className: 'tip', textContent: 'Assisted clears open the next level and show as assisted. They do not set ranks, times or medals, and slowed arcade runs do not set records. Assist is off in online rooms.' })]; },
    keys() {
      const cols = document.createElement('div'); cols.className = 'key-cols';
      for (const [group, rows] of Keys.groups) {
        const col = document.createElement('section'), h = document.createElement('h3'); h.textContent = group; col.append(h);
        for (const [code, label] of rows) {
          const row = document.createElement('div'), b = document.createElement('button'); row.className = 'key-row'; row.append(label, b);
          b.type = 'button'; b.className = 'key-btn'; b.dataset.code = code; b.textContent = keyFor(code); b.setAttribute('aria-label', `${group}, ${label}: ${keyFor(code)}. Change`);
          b.onclick = () => this.listen(b, code); col.append(row);
        }
        cols.append(col);
      }
      const note = document.createElement('p'); note.className = 'key-note'; note.id = 'keyNote'; note.setAttribute('role', 'status'); note.textContent = 'Pick an action, then press its new key.';
      const reset = this.button('Reset keys', () => { Keys.reset(); this.draw(); $('keyNote').textContent = 'Keys are back to their defaults.'; }); reset.id = 'btnKeysReset';
      return [cols, note, reset];
    },
    save() {
      const out = document.createElement('textarea'), msg = document.createElement('p'); msg.className = 'key-note'; msg.setAttribute('role', 'status');
      out.className = 'save-box'; out.id = 'saveText'; out.spellcheck = false; out.setAttribute('aria-label', 'Save text');
      const intro = document.createElement('p'); intro.className = 'tip'; intro.textContent = 'Your progress lives in this browser. Copy it as text to move it to another device, or paste text from another device and load it here.';
      const copy = this.button('Copy my save', async () => { out.value = SaveText.write(); out.select(); try { await navigator.clipboard.writeText(out.value); msg.textContent = 'Copied. Paste it somewhere safe.'; } catch (e) { msg.textContent = 'Select the text above and copy it.'; } }); copy.id = 'btnSaveExport';
      const load = this.button('Load this text', async () => {
        let data; try { data = SaveText.read(out.value); } catch (e) { msg.textContent = e.message; return; }
        if (!await Screens.confirm({ title: 'Replace your progress?', text: 'The save you pasted replaces everything stored in this browser, including records and settings.', yes: 'Replace', danger: true })) return;
        Save.data = data; Save.save(); location.reload();
      }); load.id = 'btnSaveImport';
      const row = document.createElement('div'); row.className = 'row'; row.style.justifyContent = 'flex-start'; row.append(copy, load);
      return [intro, out, row, msg];
    }
  },
  draw(tab = this.tab) {
    this.tab = tab; this.stopListening();
    const ov = $('ovSettings');
    ov.querySelector('.set-tabs').replaceChildren(...this.tabs.map(([id, label]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'set-tab'; b.setAttribute('role', 'tab'); b.id = 'tab-' + id; b.textContent = label;
      b.setAttribute('aria-selected', String(id === tab)); b.tabIndex = id === tab ? 0 : -1; b.onclick = () => { Audio.click(); this.draw(id); $('tab-' + id).focus({ preventScroll: true }); }; return b;
    }));
    const body = ov.querySelector('.panel-body'); body.replaceChildren(...this.pages[tab].call(this)); body.setAttribute('aria-labelledby', 'tab-' + tab); body.scrollTop = 0;
  },
  listen(button, code) {
    this.stopListening(); button.classList.add('waiting'); button.textContent = 'Press a key'; $('keyNote').textContent = `Press a key for ${Keys.nameOf(code)}. Esc cancels.`;
    this.waiting = e => {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      const taken = !e.code || Keys.reserved.test(e.code);
      if (taken) { $('keyNote').textContent = 'That key is reserved. Try another.'; return; }
      let text = 'Nothing changed.';
      if (e.code !== 'Escape') { const moved = Keys.bind(code, e.code); text = `${Keys.nameOf(code)} is now ${keyFor(code)}.` + (moved ? ` ${Keys.nameOf(moved)} moved to ${keyFor(moved)}.` : ''); }
      this.draw(); $('keyNote').textContent = text; $('ovSettings').querySelector(`[data-code="${code}"]`).focus({ preventScroll: true });
    };
    window.addEventListener('keydown', this.waiting, true);
  },
  stopListening() { if (this.waiting) window.removeEventListener('keydown', this.waiting, true); this.waiting = null; }
};
Menu.overlay('ovSettings', '<div class="card panel-card"><header class="panel-head"><h2>Settings</h2><button type="button" class="btn ghost small" data-back data-focus>Done</button></header><div class="set-tabs" role="tablist" aria-label="Settings sections"></div><div class="panel-body" role="tabpanel"></div></div>');
$('ovSettings').querySelector('[data-back]').onclick = () => { Audio.click(); Panel.stopListening(); Screens.back(); };
$('ovSettings').querySelector('.set-tabs').addEventListener('keydown', e => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step) return;
  e.preventDefault(); e.stopPropagation(); const i = Panel.tabs.findIndex(t => t[0] === Panel.tab), next = Panel.tabs[(i + step + Panel.tabs.length) % Panel.tabs.length][0];
  Panel.draw(next); $('tab-' + next).focus({ preventScroll: true });
});
Menu.titleButton('btnSettings', '⚙ Settings', () => Panel.open());
$('btnPauseSettings').onclick = () => { Audio.click(); Panel.open(); };
{
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.id = 'btnArcSettings'; b.textContent = '⚙ Settings';
  b.onclick = () => { Audio.click(); Panel.open(); }; $('btnArcRestart').before(b);
}
