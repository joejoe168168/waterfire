'use strict';
/* =========================================================================
   gamepad.js — controllers for play and menus (standard mapping).
     Two pads play one hero each. One pad plays Jay in co-op and both heroes in Solo.
     Stick / d-pad move · A jump · LB, RB swap · Start pause · Back trades heroes
     Right stick flies a fairy · R3 picks the next one
   Buttons feed the same Input codes as the keyboard, so every mode works.
   ========================================================================= */
const Pads = {
  slots: [],          // connected pad indexes in the order they arrived
  held: new Map(),    // game code -> true while any pad holds it
  menu: {},           // last menu buttons, for repeat timing
  flipped: false,
  list() { try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(p => p && p.connected !== false); } catch (e) { return []; } },
  heroCodes(slot) {
    const fire = this.flipped ? slot === 1 : slot === 0;
    return fire || Game.solo ? { l: 'ArrowLeft', r: 'ArrowRight', j: 'ArrowUp' } : { l: 'KeyA', r: 'KeyD', j: 'KeyW' };
  },
  on(pad, i) { const b = pad.buttons[i]; return !!b && (b.pressed || b.value > 0.5); },
  read(pad) {
    const x = pad.axes[0] || 0, y = pad.axes[1] || 0;
    return { l: x < -0.38 || this.on(pad, 14), r: x > 0.38 || this.on(pad, 15), u: y < -0.55 || this.on(pad, 12), d: y > 0.55 || this.on(pad, 13),
      a: this.on(pad, 0), b: this.on(pad, 1), y: this.on(pad, 3), lb: this.on(pad, 4) || this.on(pad, 6), rb: this.on(pad, 5) || this.on(pad, 7), back: this.on(pad, 8), start: this.on(pad, 9), r3: this.on(pad, 11), rx: pad.axes[2] || 0, ry: pad.axes[3] || 0 };
  },
  arrive(pad) {
    this.slots.push(pad.index);
    const second = this.slots.length > 1;
    UI.toast(second ? 'Second gamepad ready. One hero each.' : 'Gamepad ready. ' + (Game.solo ? 'Shoulder buttons swap heroes.' : 'It moves Fire Jay. Add a second pad or use the keyboard for Water Jac.'), 3200);
    Audio.tone(second ? 880 : 660, 0.12, 'triangle', 0.1);
  },
  leave(index) {
    this.slots = this.slots.filter(i => i !== index); this.release();
    UI.toast('Gamepad disconnected.', 2600);
    if (Game.state === 'play' && !Game.paused && !window.NetCoop?.active) Game.togglePause();
    if (Game.state === 'arcade' && !Arcade.paused && !Arcade.over) Arcade.togglePause();
  },
  release() { for (const code of this.held.keys()) Input.down[code] = false; this.held.clear(); },
  // Levels clear Input when they restart, so keep asserting what is still held.
  hold(want) {
    for (const code of want) {
      if (!this.held.has(code)) { this.held.set(code, true); if (!Input.down[code]) { Input.down[code] = true; Input.pressed[code] = true; Game.onKey(code); } }
      else Input.down[code] = true;
    }
    for (const code of [...this.held.keys()]) if (!want.has(code)) { this.held.delete(code); Input.down[code] = false; }
  },
  poll(now = performance.now()) {
    const pads = this.list();
    for (const p of pads) if (!this.slots.includes(p.index)) this.arrive(p);
    for (const i of [...this.slots]) if (!pads.some(p => p.index === i)) this.leave(i);
    if (!this.slots.length) { if (this.held.size) this.release(); return; }
    const states = this.slots.map(i => this.read(pads.find(p => p.index === i)));
    const ov = document.querySelector('.overlay.show');
    if (ov) { if (this.held.size) this.release(); this.menus(states, ov, now); this.wasMenu = true; return; }
    const want = new Set();
    states.slice(0, 2).forEach((s, slot) => {
      const c = this.heroCodes(slot);
      if (s.l) want.add(c.l); if (s.r) want.add(c.r); if (s.a) want.add(c.j);
      if (s.lb || s.rb) { if (Game.solo) want.add('ShiftLeft'); }
      if (s.start) want.add('Escape'); if (s.r3) want.add('KeyU');
      if (s.rx < -0.4) want.add('KeyJ'); if (s.rx > 0.4) want.add('KeyL'); if (s.ry < -0.4) want.add('KeyI'); if (s.ry > 0.4) want.add('KeyK');
    });
    const back = states.some(s => s.back);
    if (back && !this.wasBack && !Game.solo) {
      this.flipped = !this.flipped;
      UI.toast(states.length > 1 ? 'Gamepads traded heroes.' : 'Gamepad now moves ' + (this.flipped ? 'Water Jac.' : 'Fire Jay.'), 1600);
    }
    this.wasBack = back;
    // The press that closed a menu must not also jump.
    if (this.wasMenu) { if (states.some(s => s.a || s.b || s.start)) { for (const c of ['ArrowUp', 'KeyW', 'Escape']) want.delete(c); } else this.wasMenu = false; }
    this.hold(want);
  },
  menus(states, ov, now) {
    const s = { l: 0, r: 0, u: 0, d: 0, a: 0, b: 0, start: 0 };
    for (const st of states) for (const k in s) if (st[k]) s[k] = 1;
    for (const k in s) {
      const m = this.menu[k] || (this.menu[k] = { down: false, next: 0 });
      if (!s[k]) { m.down = false; continue; }
      const repeat = 'lrud'.includes(k) && m.down && now > m.next;
      if (m.down && !repeat) continue;
      // A menu that opens while a button is held waits for a fresh press.
      if (!m.down && !repeat) { m.down = true; m.next = now + 380; if (!this.wasMenu) continue; } else m.next = now + 130;
      document.body.classList.add('pad-nav');
      if (k === 'a') { const el = this.focused(ov); if (el) el.click(); }
      else if (k === 'b') this.back(ov);
      else if (k === 'start') this.start(ov);
      else this.move(ov, k);
      return;
    }
  },
  targets(ov) { return [...ov.querySelectorAll('button,input,textarea,a[href],[tabindex="0"]')].filter(e => !e.disabled && e.type !== 'text' && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'); },
  focused(ov) { const el = document.activeElement; return el && ov.contains(el) && this.targets(ov).includes(el) ? el : null; },
  move(ov, dir) {
    const list = this.targets(ov), from = this.focused(ov);
    if (!list.length) return;
    if (!from) { (ov.querySelector('.btn:not(.ghost):not([hidden])') || list[0]).focus({ preventScroll: true }); return; }
    if (from.type === 'range' && (dir === 'l' || dir === 'r')) { from.value = +from.value + (dir === 'r' ? 1 : -1) * from.step; from.dispatchEvent(new Event('input')); return; }
    const a = from.getBoundingClientRect(), ax = a.x + a.width / 2, ay = a.y + a.height / 2, across = dir === 'l' || dir === 'r', sign = dir === 'r' || dir === 'd' ? 1 : -1;
    let best = null, score = Infinity;
    for (const el of list) {
      if (el === from) continue;
      const b = el.getBoundingClientRect(), bx = b.x + b.width / 2, by = b.y + b.height / 2;
      const gap = across ? (sign > 0 ? b.left - a.right : a.left - b.right) : (sign > 0 ? b.top - a.bottom : a.top - b.bottom);
      const ahead = across ? (bx - ax) * sign : (by - ay) * sign;
      if (ahead < 4 || gap < -Math.min(a.height, b.height) * 0.4) continue;
      const side = across ? Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)) : Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right));
      const cost = Math.max(0, gap) + side * 3 + Math.abs(across ? by - ay : bx - ax) * 0.25;
      if (cost < score) { score = cost; best = el; }
    }
    if (!best) return;
    best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); Audio.tone(620, 0.04, 'triangle', 0.04);
  },
  back(ov) {
    if (Screens.stack.length) { Audio.click(); Screens.back(); return; }
    const exit = ov.querySelector('[data-back]') || { ovPause: $('btnResume'), ovArcadePause: $('btnArcResume'), ovMap: $('btnBackTitle'), ovArcade: $('btnArcBack'), ovArcadeEnd: $('btnArcEndHub'), ovWin: $('btnWinMap') }[ov.id];
    if (exit) exit.click(); else Game.onKey('Escape');
  },
  start(ov) {
    if (ov.id === 'ovPause') return $('btnResume').click();
    if (ov.id === 'ovArcadePause') return $('btnArcResume').click();
    const main = ov.id === 'ovMap' ? ov.querySelector('.celestial-launch') : [...ov.querySelectorAll('.btn:not(.ghost)')].find(b => b.getClientRects().length && !b.disabled);
    if (main) main.click();
  }
};
{
  // The mouse and keyboard bring their own focus styles.
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => document.body.classList.remove('pad-nav'), true);
  const poll = now => { Pads.poll(now); requestAnimationFrame(poll); };
  requestAnimationFrame(poll);
}
