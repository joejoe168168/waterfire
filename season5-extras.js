'use strict';
/* =========================================================================
   Season 5 — The Last Dragon: the rewards around the rooms.
     PipLook    golden eggs open colours and hats for Pip; what he wears, here and on both phones
     Extras     watches a room and notices teamwork, falls in one place, petting and mushroom tunes.
                It only reads the room, so rules, replays and online play stay exactly as they are
                (qa-season5-extras.cjs proves it). It needs no page: the Node test runs it as it is.
     below      what the player sees: the wardrobe, Pip's tips, the finish screen, and Pip showing how
   Hooks elsewhere: drawPip and grownPip ask PipLook.on(); online-coop.js sends PipLook.mine() along.
   ========================================================================= */
const PipLook = {
  // [golden eggs, skin or hat, its name in PipArt, its name for people]
  ITEMS: [
    [2, 'hat', 'flowers', 'Flower crown'], [4, 'skin', 'sky', 'Sky blue'], [6, 'hat', 'party', 'Party hat'], [9, 'skin', 'rose', 'Rose pink'], [12, 'hat', 'beanie', 'Woolly hat'],
    [15, 'skin', 'sun', 'Sunny yellow'], [18, 'hat', 'pot', 'Flower pot'], [21, 'skin', 'lilac', 'Lilac'], [25, 'hat', 'propeller', 'Propeller cap'], [29, 'skin', 'ember', 'Ember red'],
    [33, 'hat', 'pirate', 'Pirate hat'], [37, 'skin', 'snow', 'Snow white'], [41, 'hat', 'wizard', 'Wizard hat'], [45, 'skin', 'night', 'Starry night'], [50, 'hat', 'crown', 'Golden crown']
  ].map(([eggs, kind, name, label]) => ({ eggs, kind, name, label })),
  theirs: null, // online, the guest sees what the host chose
  store: () => typeof Save === 'undefined' ? null : Save.data.s5,
  eggs() { const e = this.store()?.eggs; return e && typeof e === 'object' ? Object.values(e).filter(v => v === true).length : 0; },
  find(kind, name) { return this.ITEMS.find(i => i.kind === kind && i.name === name) || null; },
  open(kind, name, eggs = this.eggs()) { const i = this.find(kind, name); return !!i && i.eggs <= eggs; },
  next(eggs = this.eggs()) { return this.ITEMS.find(i => i.eggs > eggs) || null; },
  between(before, after) { return this.ITEMS.filter(i => i.eggs > before && i.eggs <= after); },
  // Anything unknown or still shut counts as Pip's own look.
  mine() { const p = this.store()?.pip || {}, n = this.eggs(); return { skin: this.open('skin', p.skin, n) ? p.skin : 'mint', hat: this.open('hat', p.hat, n) ? p.hat : null }; },
  now() { return this.theirs || this.mine(); },
  wear(kind, name) {
    const s5 = Save.seasonData(5), pip = s5.pip && typeof s5.pip === 'object' && !Array.isArray(s5.pip) ? s5.pip : (s5.pip = {});
    if (name && name !== 'mint' && !this.open(kind, name)) return false;
    pip[kind] = name && name !== 'mint' ? name : null; Save.save(); this.changed?.(); return true;
  },
  fromHost(look) { if (!look || typeof look !== 'object') return; this.theirs = { skin: this.find('skin', look.skin) ? look.skin : 'mint', hat: this.find('hat', look.hat) ? look.hat : null }; },
  on(p) { const { skin, hat } = this.now(), glad = Extras.petted === p && p.onGround && Math.abs(p.vx) < 8; return glad ? { skin, hat, pose: 'happy' } : { skin, hat }; }
};

if (typeof window !== 'undefined') window.PipLook = PipLook; // for online-coop.js

const Extras = {
  TIP: 3, SHOW: 5, AGAIN: 3,            // falls in one place: a tip, then an offer to show how, then once more every so often
  PLACE: { X: 3.5 * T, Y: 3 * T },      // how close two falls are to count as one place
  QUIET: 20,                            // s between two messages about teamwork
  PET: { NEAR: 12, FAR: 58, TIME: 2, GLAD: 2.4, AGAIN: 5 }, // px between the middles, s
  TUNE: 4, SCALE: [0, 2, 4, 5, 7, 9, 11, 12], // s until a mushroom tune is over; the notes of a major scale
  room: null, places: [], petted: null,
  tell() { },                           // (what, details): the page below turns this into pictures and sound
  clock: level => level.time,           // the page uses real seconds
  watches: level => !!level?.powers && !level.replay && Game.level === level,
  name: p => p.kind === 'fire' ? 'Jay' : 'Jac',
  mid: b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 }),

  /* ---- falls in one place, kept over a restart of the same room ---- */
  enter(key, again) { if (!again || this.room !== key) this.places = []; this.room = key; },
  fell(level, p, x, y) {
    let at = this.places.find(q => Math.abs(q.x - x) < this.PLACE.X && Math.abs(q.y - y) < this.PLACE.Y);
    if (at) { at.n++; at.x += (x - at.x) / at.n; at.y += (y - at.y) / at.n; } else this.places.push(at = { x, y, n: 1 });
    at.kind = p.kind;
    if (at.n === this.TIP) this.tell('tip', { level, at }); else if (at.n >= this.SHOW && (at.n - this.SHOW) % this.AGAIN === 0) this.tell('offer', { level, at });
    return at;
  },

  /* ---- teamwork ---- */
  notes: new WeakMap(),
  note(level) {
    let n = this.notes.get(level);
    if (!n) this.notes.set(level, n = { said: -Infinity, best: null, tune: null, pet: 0, rest: 0, heroes: new Map(level.players.map(p => [p, { seen: new Set(), top: p.y + p.h, up: false, hop: null, fall: null }])) });
    return n;
  },
  // Two tiles wide, one surface: landing anywhere on the same ledge is the same place.
  cell: p => Math.floor((p.x + p.w / 2) / T / 2) + ',' + Math.round((p.y + p.h) / T),
  good(level, what, hero, score) {
    const n = this.note(level), mate = level.mate(hero), now = this.clock(level), deed = { what, hero: hero.kind, mate: mate.kind, score, time: level.time };
    if (!n.best || score > n.best.score) n.best = deed;
    if (now - n.said < this.QUIET) return;
    n.said = now; this.tell('good', { level, deed, at: this.mid(hero) });
  },
  // Called for everything the rules report.
  heard(level, name, x, y, p) {
    const n = this.note(level);
    if (name === 'jelly' && n.heroes.has(p)) this.played(level, n, x, y);
    const h = n.heroes.get(p); if (!h) return;
    if (name === 'hop') h.hop = { feet: y };
    if (name === 'fling') { h.hop = null; this.good(level, 'throw', p, 3); }
    if (name === 'rescue') {
      const mate = level.mate(p), f = h.fall; h.fall = h.hop = null; if (!f) return;
      const ran = Math.hypot(mate.x - f.x, mate.y - f.y) / T, leap = !mate.onGround;
      if (p.bubT < 3.2 && ran > 2.5) this.good(level, 'rescue', p, 3 + (leap ? 1.5 : 0) + Math.min(1, ran / 12));
    }
  },
  // Is this bridge or lift where it is because the partner stands on its button?
  held(level, s, mate) { return !!s?.id && level.buttons.some(b => b.pressed && s.id.split(/[&|]/).includes(b.id) && !mate.dead && mate.onGround && overlap({ x: mate.x, y: mate.y, w: mate.w, h: mate.h }, { x: b.x, y: b.y, w: T, h: T })); },
  // Called once for every picture.
  look(level, dt) {
    if (!this.watches(level) || level.done) return;
    const n = this.note(level);
    for (const [p, h] of n.heroes) {
      if (p.dead) { h.hop = null; h.up = false; continue; }
      const feet = p.y + p.h;
      if (p.ride) { h.up = false; h.hop = null; h.top = feet; continue; }
      if (!p.onGround) { h.top = h.up ? Math.min(h.top, feet) : feet; h.up = true; continue; }
      const cell = this.cell(p), fresh = !h.seen.has(cell); h.seen.add(cell);
      if (!h.up) { h.hop = null; continue; }
      h.up = false; const mate = level.mate(p), rise = h.hop ? (h.hop.feet - feet) / T : 0, drop = (feet - h.top) / T; h.top = feet;
      if (fresh && rise >= 1.5) this.good(level, 'hop', p, 2 + Math.min(1.5, rise / 5));
      else if (drop >= 3 && p.standing && this.held(level, p.standing, mate)) this.good(level, 'catch', p, 4);
      h.hop = null;
    }
    this.pets(level, n, dt);
  },

  /* ---- silly things ---- */
  pets(level, n, dt) {
    const P = this.PET, pip = level.pips?.find(q => !q.egg && !q.hide && !(q.hatch > 0 || q.flame > 0 || q.balloon > 0 || q.munch > 0 || q.pop > 0) && q.onGround && Math.abs(q.vx) < 8 && level.players.some(h => {
      const dx = q.x + q.w / 2 - h.x - h.w / 2, d = Math.abs(dx);
      return !h.dead && h.onGround && Math.abs(h.vx) < 8 && d >= P.NEAR && d <= P.FAR && Math.sign(dx) === h.face && Math.abs(q.y + q.h - h.y - h.h) < 12;
    }));
    n.glad = Math.max(0, (n.glad || 0) - dt); if (!n.glad) this.petted = null;
    if (!pip) { n.pet = 0; return; }
    n.pet += dt; if (n.pet < P.TIME) return;
    n.pet = P.TIME - P.AGAIN; n.glad = P.GLAD; this.petted = pip; this.tell('pet', { level, pip });
  },
  played(level, n, x, y) {
    const j = level.jellies.reduce((a, b) => Math.abs(b.x + b.w / 2 - x) + Math.abs(b.y - y) < Math.abs(a.x + a.w / 2 - x) + Math.abs(a.y - y) ? b : a), now = level.time, was = n.tune;
    const fresh = !was || now - was.at > this.TUNE, step = fresh ? 0 : was.j === j ? was.step : (was.step + 1) % this.SCALE.length;
    n.tune = { j, step, at: now }; this.tell('note', { level, x, y, step, hz: 523.25 * 2 ** (this.SCALE[step] / 12), last: step === this.SCALE.length - 1 && !(was && was.j === j) });
  }
};
{
  const cue = Level.prototype.cue;
  Level.prototype.cue = function (name, x, y, info) { cue.call(this, name, x, y, info); if (Extras.watches(this)) Extras.heard(this, name, x, y, info); };
  // Every fall, on either phone, comes through here. Afterwards the hero is parked off the board.
  const bubbleUp = Level.prototype.bubbleUp;
  Level.prototype.bubbleUp = function (p) {
    const at = Extras.mid(p), mate = this.mate(p), live = Extras.watches(this) && !p.bubbled; bubbleUp.call(this, p);
    if (!live) return;
    Extras.note(this).heroes.get(p).fall = { x: mate.x, y: mate.y }; Extras.fell(this, p, at.x, at.y);
  };
}

/* ------------------------- what the player sees ------------------------- */
if (typeof document !== 'undefined') {
  const TAU = Math.PI * 2, calm = () => motionPreference.matches, online = () => !!window.NetCoop?.active, guest = () => online() && NetCoop.role === 'guest';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const button = (cls, text, act) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = act; return b; };
  Extras.clock = () => performance.now() / 1000;

  /* ---- Pip in a small picture ---- */
  const TALL = [33, 40, 50, 66];
  const grown = () => Math.min(3, Math.floor(((Save.data.s5?.unlocked || 1) - 1) / 15)); // as old as in the furthest realm
  const aged = level => Math.min(3, Math.floor((level?.index || 0) / 15));
  // Fills the canvas with Pip: `part` is the share of the height he stands in, without his hat.
  function portrait(c, o = {}, part = .66) {
    const k = Math.max(2, devicePixelRatio || 1), w = c.clientWidth || +c.dataset.w || 64, h = c.clientHeight || +c.dataset.h || 64;
    if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
    const g = c.getContext('2d'), age = o.age ?? grown(); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
    PipArt.draw(g, { x: w / 2, y: h * .92, s: h * part / TALL[age], face: 1, pose: 'idle', t: 0, still: calm(), ...PipLook.now(), ...o, age });
  }

  /* ---- the wardrobe ---- */
  const KINDS = [['skin', 'Colours', { kind: 'skin', name: 'mint', label: 'Mint green', eggs: 0 }], ['hat', 'Hats', { kind: 'hat', name: null, label: 'No hat', eggs: 0 }]];
  const eggsText = n => `${n} golden egg${n === 1 ? '' : 's'}`;
  const label = (kind, name) => (name && PipLook.find(kind, name) || KINDS.find(k => k[0] === kind)[2]).label;
  const Wardrobe = {
    el: null, glad: 0, raf: 0, seen: 0,
    fresh() { const seen = Save.data.s5?.pip?.seen || 0; return PipLook.between(seen, PipLook.eggs()).length; },
    open() {
      this.build(); this.seen = Save.data.s5?.pip?.seen || 0; Screens.open('ovWardrobe');
      const s5 = Save.seasonData(5); PipLook.wear('hat', PipLook.mine().hat); s5.pip.seen = PipLook.eggs(); Save.save(); if (door) dress(); // from now on no longer new
      this.size(); cancelAnimationFrame(this.raf); this.live();
    },
    build() {
      if (this.el) return;
      const ov = this.el = Menu.overlay('ovWardrobe', '<div class="card panel-card wardrobe" role="dialog" aria-labelledby="wardTitle"><header class="panel-head"><h2 id="wardTitle">Pip’s wardrobe</h2><span class="ward-eggs"></span><button type="button" class="btn ghost small" data-back data-focus>Done</button></header><div class="panel-body ward-body"><div class="ward-mirror"><canvas role="img"></canvas><p class="ward-says" role="status"></p><div class="ward-bar" aria-hidden="true"><i></i></div><p class="ward-next"></p></div><div class="ward-racks"></div></div></div>');
      ov.querySelector('[data-back]').onclick = () => { Audio.click(); Screens.back(); };
      ov.querySelector('.ward-mirror canvas').onclick = () => this.cheer();
      for (const [kind, title, own] of KINDS) {
        const box = el('section', 'ward-rack'), head = el('h3', '', title), row = el('div', 'ward-row'); head.id = 'ward-' + kind; row.dataset.kind = kind;
        row.setAttribute('role', 'group'); row.setAttribute('aria-labelledby', head.id); row.setAttribute('aria-description', 'Arrow keys move between the choices.');
        for (const item of [own, ...PipLook.ITEMS.filter(i => i.kind === kind)]) {
          const b = button('ward-item', '', () => this.pick(item)), c = el('canvas'); b.dataset.name = item.name || 'none'; c.setAttribute('aria-hidden', 'true'); c.dataset.w = c.dataset.h = 64;
          b.append(c, el('span', 'ward-name', item.label), el('span', 'ward-cost')); b.item = item; row.append(b);
        }
        row.addEventListener('keydown', e => this.step(e, row)); box.append(head, row); ov.querySelector('.ward-racks').append(box);
      }
    },
    items() { return [...this.el.querySelectorAll('.ward-item')]; },
    paint() {
      const eggs = PipLook.eggs(), look = PipLook.mine(), next = PipLook.next(eggs), { seen } = this, age = grown();
      this.el.querySelector('.ward-eggs').textContent = '🥚 ' + eggs; this.el.querySelector('.ward-eggs').append(el('span', '', eggsText(eggs).replace(/^\d+/, '')));
      const before = [...PipLook.ITEMS].reverse().find(i => i.eggs <= eggs)?.eggs || 0;
      this.el.querySelector('.ward-next').textContent = next ? `${next.label}: ${eggsText(next.eggs - eggs)} to go` : 'Everything is open. What a collection!';
      this.el.querySelector('.ward-bar i').style.width = (next ? (eggs - before) / (next.eggs - before) * 100 : 100) + '%';
      for (const b of this.items()) {
        const { item } = b, shut = item.eggs > eggs, on = look[item.kind] === item.name;
        b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-disabled', String(shut)); b.tabIndex = on ? 0 : -1;
        b.classList.toggle('new', !shut && item.eggs > seen); b.querySelector('.ward-cost').textContent = shut ? '🥚 ' + item.eggs : on ? '✓' : '';
        b.setAttribute('aria-label', item.label + (shut ? `, opens at ${eggsText(item.eggs)}` : on ? ', worn now' : item.eggs > seen ? ', new' : ''));
        portrait(b.querySelector('canvas'), { ...look, [item.kind]: item.name, pose: 'idle', still: true, t: 0, age }, item.kind === 'hat' ? .6 : .68);
      }
      const hat = look.hat ? ` with a ${label('hat', look.hat).toLowerCase()}` : ''; this.el.querySelector('.ward-mirror canvas').setAttribute('aria-label', `Pip, ${label('skin', look.skin).toLowerCase()}${hat}`);
      if (!this.said) this.says(guest() ? 'In this room Pip wears what your partner chose. Your own choice is kept for your own game.' : eggs < 2 ? 'Every room hides a golden egg. Two of them open the first hat.' : 'Pick something! Pip wears it in every room.');
    },
    says(text) { this.el.querySelector('.ward-says').textContent = text; },
    pick(item) {
      const eggs = PipLook.eggs();
      if (!PipLook.wear(item.kind, item.name)) { Audio.tone(300, .12, 'triangle', .1, -50); this.says(`${item.label} opens at ${eggsText(item.eggs)}. ${item.eggs - eggs} more to go!`); return; }
      this.said = true; this.says(item.name && item.name !== 'mint' ? `Pip loves it: ${item.label}!` : item.kind === 'hat' ? 'No hat today. Fresh air!' : 'Mint green, like the day he hatched.');
      this.paint(); this.cheer();
    },
    cheer() { this.glad = performance.now() + 1300; [1180, 1400, 1180, 1480].forEach((f, i) => Audio.tone(f, .07, 'sine', .08, 120, i * .1)); if (calm()) this.draw(0); },
    step(e, row) {
      const all = [...row.children], at = all.indexOf(document.activeElement); if (at < 0) return;
      const wide = all.filter(b => b.offsetTop === all[0].offsetTop).length, move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: wide, ArrowUp: -wide }[e.key];
      let to = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : move ? at + move : -1;
      if (!move && to < 0) return; e.preventDefault(); e.stopPropagation();
      if (to < 0 || to >= all.length) { const racks = this.items(), n = racks.indexOf(all[at]) + Math.sign(move); to = -1; if (racks[n] && !all.includes(racks[n])) this.focus(racks[n]); }
      else this.focus(all[to]);
    },
    focus(b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); },
    size() { for (const b of this.items()) { const c = b.querySelector('canvas'); if (c.clientWidth) { c.dataset.w = c.clientWidth; c.dataset.h = c.clientHeight; } } this.paint(); },
    draw(t) { portrait(this.el.querySelector('.ward-mirror canvas'), { ...PipLook.mine(), pose: performance.now() < this.glad ? 'happy' : 'idle', t }, .62); },
    live() { // he only breathes and blinks while somebody is looking
      if (!this.el.classList.contains('show')) { this.said = false; if (Game.state === 'map') dress(); return; }
      this.draw(performance.now() / 1000); this.raf = requestAnimationFrame(() => this.live());
    }
  };
  // The way in: on the map, beside the name of the realm.
  let door = null;
  function dress() {
    if (!door) { door = button('ward-door', '', () => { Audio.init(); Audio.click(); Wardrobe.open(); }); door.id = 'btnWardrobe'; const c = el('canvas'); c.dataset.w = c.dataset.h = 38; c.setAttribute('aria-hidden', 'true'); door.append(c, el('span', 'ward-door-name', 'Pip’s wardrobe'), el('span', 'ward-door-eggs')); }
    const eggs = PipLook.eggs(), n = Wardrobe.fresh(); door.classList.toggle('new', n > 0);
    door.lastChild.textContent = n ? 'New!' : '🥚 ' + eggs; door.setAttribute('aria-label', `Pip’s wardrobe, ${eggsText(eggs)}${n ? ', something new inside' : ''}`);
    portrait(door.firstChild, { ...PipLook.mine(), still: true });
  }
  const buildMap = UI.buildMap;
  UI.buildMap = function () { buildMap.call(this); if (Game.season !== 5) return; const at = $('map').querySelector('.celestial-route'); if (at) { dress(); at.append(door); dress(); } };
  PipLook.changed = () => { if (online() && NetCoop.role === 'host') NetCoop.broadcastCtrl({ t: 'look', look: PipLook.mine() }); };

  /* ---- a few words near the heroes, drawn into the room ---- */
  const GOOD = {
    hop: [d => `Up you go, ${d.hero}!`, d => `Lovely lift, ${d.mate}!`, () => 'What a hop!'], rescue: [() => 'Saved just in time!', d => `Thank you, ${d.mate}!`, d => `${d.mate} to the rescue!`],
    catch: [d => `Great catch, ${d.mate}!`, () => 'Caught safe and sound!'], throw: [d => `Good throw, ${d.mate}!`, d => `Whee! Fly, ${d.hero}!`]
  };
  const BEST = { hop: d => `${d.mate} lifted ${d.hero} up with a steam hop`, rescue: d => `${d.mate} saved ${d.hero} just in time`, catch: d => `${d.mate} caught ${d.hero}`, throw: d => `${d.mate} threw ${d.hero} into the air` };
  const named = d => ({ hero: d.hero === 'fire' ? 'Jay' : 'Jac', mate: d.mate === 'fire' ? 'Jay' : 'Jac' });
  const aloud = el('p', 'sr-note'); aloud.id = 'teamSay'; aloud.setAttribute('role', 'status'); $('stage').append(aloud);
  let words = null, hearts = [], turn = 0;
  const TELL = {
    good({ level, deed, at }) {
      const list = GOOD[deed.what], text = list[turn++ % list.length](named(deed)); words = { level, text, x: at.x, y: at.y - 46, at: performance.now() }; aloud.textContent = text;
      [659, 880, 1109].forEach((f, i) => Audio.tone(f, .3, 'sine', .11, 0, .05 + i * .09)); Render.fx.sparkle(at.x, at.y, '#fff3b0', calm() ? 3 : 12);
    },
    pet({ level, pip }) { hearts = [0, 1, 2, 3, 4].map(i => ({ level, x: pip.x + pip.w / 2 + [2, -15, 14, -6, 20][i], y: pip.y - 4, at: performance.now() + i * 170, turn: i })); [880, 1047, 1319, 1175, 1319].forEach((f, i) => Audio.tone(f, .1, 'sine', .08, 90, i * .12)); },
    note({ x, y, hz, step, last }) {
      Audio.tone(hz, .5, 'triangle', .13, 0, .03); Audio.tone(hz * 2, .7, 'sine', .07, 0, .03); Render.fx.ring(x, y - 16, ['#ef6f86', '#ffb13d', '#ffe27a', '#8fe36b', '#47c49a', '#6fb4ff', '#bea2fb', '#ffffff'][step], 30 + step * 5, .5);
      if (last) { [1047, 1319, 1568, 2093].forEach((f, i) => Audio.tone(f, .3, 'triangle', .09, 0, .18 + i * .08)); Render.fx.sparkle(x, y - 20, '#fff3b0', 20); }
    },
    tip({ level, at }) { Helper.tip(level, at); },
    offer({ level, at }) { Helper.offer(level, at); }
  };
  Extras.tell = (what, o) => TELL[what]?.(o);
  function heart(x, y, r) { ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 1.9, y - r * .2, x - r, y - r * 1.4, x, y - r * .5); ctx.bezierCurveTo(x + r, y - r * 1.4, x + r * 1.9, y - r * .2, x, y + r); ctx.fillStyle = '#ff7f9f'; ctx.fill(); ctx.strokeStyle = '#7c2c5c'; ctx.lineWidth = 2; ctx.stroke(); }
  function above(level) {
    const now = performance.now(); ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    hearts = hearts.filter(h => h.level === level && now - h.at < 1300);
    for (const h of hearts) { const k = (now - h.at) / 1300; if (k < 0) continue; ctx.globalAlpha = Math.min(1, 3 - 3 * k); calm() ? heart(h.x, h.y - 20 - h.turn % 2 * 12, 6) : heart(h.x + Math.sin(k * 7 + h.turn) * 5, h.y - 10 - k * 44, 5 + h.turn % 3); }
    if (words && (words.level !== level || now - words.at > 2600)) words = null;
    if (words) {
      const k = (now - words.at) / 2600, size = clamp(17 * W / (canvas.getBoundingClientRect().width || W), 25, 50), pop = calm() ? 1 : Math.min(1, .6 + k * 8) + Math.sin(Math.min(1, k * 9) * Math.PI) * .1;
      ctx.font = `800 ${size}px ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`; const half = ctx.measureText(words.text).width / 2 + 14;
      ctx.globalAlpha = Math.min(1, (1 - k) * 5); ctx.translate(clamp(words.x, half, W - half), clamp(words.y - (calm() ? 0 : k * 18), size + 64, H - 30)); ctx.scale(pop, pop); ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      ctx.lineWidth = size / 4.4; ctx.strokeStyle = '#2b1f3d'; ctx.strokeText(words.text, 0, 0); ctx.fillStyle = '#fff3b0'; ctx.fillText(words.text, 0, 0);
    }
    ctx.restore();
  }
  const frame = Render.frame;
  Render.frame = function (level, dt) { frame.call(this, level, dt); if ((words || hearts.length) && level === Game.level && Game.state === 'play') above(level); };

  /* ---- Pip's tips ---- */
  Settings.define('pipHelp', true);
  const Helper = {
    box: null, until: 0, want: null, guide: null,
    build() {
      const box = this.box = el('div'); box.id = 'pipSays'; box.hidden = true;
      const c = el('canvas'); c.dataset.w = c.dataset.h = 54; c.setAttribute('aria-hidden', 'true');
      const p = el('p'); p.setAttribute('role', 'status'); // the region stays in the page, so each new text is read out
      const yes = button('pip-show', '', e => { e.currentTarget.blur(); this.show(); }), no = button('pip-shut', '✕', e => { e.currentTarget.blur(); this.hide(); }); no.setAttribute('aria-label', 'Close Pip’s tip');
      box.append(c, p, yes, no); $('stage').append(box);
      const pause = button('btn ghost', 'Pip, show me', () => { Audio.click(); Game.togglePause(); this.show(); }); pause.id = 'btnPauseShow'; pause.hidden = true; $('btnPauseRestart').after(pause);
    },
    on: level => Settings.get('pipHelp') && level?.season === 5 && !level.custom && !window.NetCoop?.padView, // a phone that is only a controller shows no room
    // The room's own tips, followed silently: the first one that has not happened yet fits best. When it is on screen already, the room's hint.
    follow(level, again) {
      const g = this.guide, at = again && g && g.index === level.index ? g.at : 0; this.guide = null;
      if (!this.on(level) || !Coach.scripts[5]) return;
      const self = {}; try { this.guide = { level, index: level.index, at, steps: Coach.scripts[5].call(self, level) }; } catch (e) { }
    },
    tick(level) { const g = this.guide; if (g?.level === level && g.steps[g.at]?.[1]()) g.at++; if (this.box && !this.box.hidden && performance.now() > this.until) this.hide(); },
    text(level, second) {
      const g = this.guide, step = g?.level === level && g.steps[g.at]?.[0], shown = Coach.level === level ? Coach.steps[Coach.at]?.[0] : null, plain = (level.def.hint || '').replace(/[<&]/g, m => m === '<' ? '&lt;' : '&amp;');
      const list = [step, plain].filter(t => t && t !== shown); return list[second ? list.length - 1 : 0] || plain;
    },
    say(level, html, ms, ask) {
      if (!this.box) this.build();
      const [c, p, yes] = this.box.children; this.box.hidden = false; this.until = performance.now() + ms; p.innerHTML = html; yes.hidden = !ask;
      if (ask) yes.innerHTML = 'Show me' + (isTouch() ? '' : ' <kbd>Enter</kbd>');
      portrait(c, { pose: 'point', still: true, age: aged(level) }, .78); [740, 988].forEach((f, i) => Audio.tone(f, .1, 'sine', .08, 120, i * .1));
    },
    hide() { if (this.box) this.box.hidden = true; },
    tip(level) { if (this.on(level)) this.say(level, this.text(level), 11000); },
    offer(level, at) {
      if (!this.on(level)) return;
      if (online()) return this.say(level, this.text(level, true), 11000); // a shared room cannot stand still
      this.want = { level, at }; this.say(level, 'That is a tricky bit! Shall I show you?', 14000, true); $('btnPauseShow').hidden = false;
    },
    asked() { return !!this.box && !this.box.hidden && !this.box.children[2].hidden; },
    async show() {
      const { want } = this, level = Game.level; if (!want || want.level.index !== level?.index || want.level.season !== level.season || Game.state !== 'play' || online()) return this.hide();
      this.hide(); $('btnPauseShow').hidden = true; const done = await Demo.play(level, want.at);
      if (done === false && Game.level === level && Game.state === 'play') this.say(level, this.text(level, true), 9000); // no recording here: words will have to do
    },
    leave() { this.hide(); this.want = null; if (this.box) $('btnPauseShow').hidden = true; }
  };

  /* ---- Pip shows how: a few seconds of a recorded clear, see-through, over the room as it stands ----
     The room itself is paused. The ghosts live in a room of their own that no other part of the game knows about. */
  const Demo = {
    now: null, text: null, STEP: 1 / 120, FILE: 'season5-demos.js',
    load() { // asked for once, and only when somebody wants to see it
      if (window.S5Demos) return Promise.resolve(window.S5Demos);
      return this.text || (this.text = new Promise((ok, no) => { const s = document.createElement('script'); s.src = this.FILE; s.onload = () => window.S5Demos ? ok(window.S5Demos) : no(); s.onerror = no; document.head.append(s); }).catch(() => { this.text = null; return null; }));
    },
    // The inputs, one byte per sixtieth of a second for each hero: see qa-season5-routes.js.
    read(code) { const out = []; for (const [, c, n] of code.matchAll(/([a-\x84])(\d*)/g)) { const v = c.charCodeAt(0) - 97; for (let i = +(n || 1); i--;) out.push(v); } return out; },
    room(level, keys) {
      const lv = new Level(level.def, level.index); lv.custom = true; lv.replay = { level: lv, steps: [], fairies: new Map() }; lv.at = 0; lv.cue = lv.burst = lv.spawnAmbient = lv.updateParticles = () => { }; lv.particles = [];
      for (const p of lv.players) p.controls = () => {
        const i = lv.at >> 1, shift = v => v === undefined ? 1 : p.kind === 'fire' ? Math.floor(v / 6) : v % 6, a = shift(keys[i]), was = i ? shift(keys[i - 1]) : 1;
        return { l: a % 3 === 0, r: a % 3 === 2, j: a >= 3, jp: a >= 3 && was < 3 && !(lv.at & 1) };
      };
      return lv;
    },
    // Steps that nobody hears: no sound, no message, no shaking and no news for the rest of the game.
    quietly(work) {
      const was = [Audio.maxVoices, UI.toast, Fx.shake, Fx.flash, Bus.emit, Game.solo]; Audio.maxVoices = -1; UI.toast = Fx.shake = Fx.flash = Bus.emit = () => { }; Game.solo = false;
      try { return work(); } finally { [Audio.maxVoices, UI.toast, Fx.shake, Fx.flash, Bus.emit, Game.solo] = was; }
    },
    step(lv, n) { this.quietly(() => { for (; n > 0; n--) { lv.update(this.STEP); lv.at++; } }); },
    async play(level, at) {
      const paused = Game.paused; if (!paused) { Game.paused = true; Game.acc = 0; } Input.down = {}; Input.flush();
      const me = this.now = { level, at, lv: null, from: 0, to: 0 }; this.bar(true);
      const demos = await this.load(), code = demos?.[level.def.no]; if (this.now !== me) return null;
      if (!code) { this.stop(); return false; }
      try { me.keys = this.read(code); const cut = await this.search(me); if (this.now !== me) return null; if (!cut) { this.stop(); return false; } } catch (e) { console.error('Pip shows how', e); if (this.now === me) this.stop(); return false; }
      // The paused room does not change, so one picture of it is enough. render-plus.js keeps its painted scene for one room at a time: hence the null.
      Render.sceneKey = null; frame.call(Render, level, 0); me.still = document.createElement('canvas'); me.still.width = canvas.width; me.still.height = canvas.height; me.still.getContext('2d').drawImage(canvas, 0, 0);
      me.size = canvas.width; Render.sceneKey = null; me.acc = 0; me.ready = true; return new Promise(ok => { me.end = ok; });
    },
    // First through the whole clear to see where this hero passes the place, then again up to a calm moment before it.
    async search(me) {
      const { level, at, keys } = me, kind = at.kind, seen = [], slices = async (lv, steps, each) => {
        while (lv.at < steps) { const t = performance.now(); while (lv.at < steps && performance.now() - t < 12) { this.step(lv, 2); if (each && !each(lv)) return false; } await new Promise(r => setTimeout(r)); if (this.now !== me) return false; }
        return true;
      };
      const first = this.room(level, keys);
      await slices(first, keys.length * 2, lv => { const p = lv[kind]; if (lv.deaths || lv.falls) return false; seen.push({ d: Math.hypot(p.x + p.w / 2 - at.x, (p.y + p.h / 2 - at.y) * .6), ground: p.onGround || !!p.ride, still: p.onGround && Math.abs(p.vx) < 20 }); return !lv.done; });
      if (this.now !== me || seen.length < 60) return false;
      const near = Math.min(...seen.map(s => s.d)), i = seen.findIndex(s => s.d <= near + 12), back = (from, to, test) => { for (let k = from; k >= Math.max(0, to); k--) if (test(seen[k])) return k; return -1; };
      let from = back(i - 50, i - 210, s => s.still); if (from < 0) from = back(i - 70, i - 240, s => s.ground); if (from < 0) from = Math.max(0, i - 110);
      let to = seen.findIndex((s, k) => k > i + 15 && s.ground); if (to < 0) to = seen.length - 1;
      to = Math.min(seen.length - 1, Math.max(to + 36, from + 130), from + 420); me.from = Math.max(0, from - 12) * 2; me.to = to * 2;
      me.lv = this.room(level, keys); return slices(me.lv, me.from);
    },
    frame(dt) {
      const me = this.now, { level, lv } = me; if (Game.level !== level || Game.state !== 'play' || !Game.paused || document.querySelector('.overlay.show')) return this.stop(true);
      if (me.ready) { me.acc += dt * .85; const n = Math.min(12, Math.floor(me.acc / this.STEP)); me.acc -= n * this.STEP; if (n) { this.step(lv, n); for (const p of lv.players) p.animate?.(0); } }
      if (!me.ready) return; // the room stands still: nothing to paint yet
      if (canvas.width !== me.size) return this.stop(); // the quality has changed under it
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(me.still, 0, 0);
      {
        this.ghost(lv, me); this.el.querySelector('i').style.width = clamp((lv.at - me.from) / (me.to - me.from), 0, 1) * 100 + '%'; if (lv.at >= me.to || lv.done || lv.falls) this.stop();
      }
    },
    ghost(lv, me) {
      const box = this.sheet || (this.sheet = document.createElement('canvas')), main = ctx, solo = Game.solo; if (box.width !== canvas.width || box.height !== canvas.height) { box.width = canvas.width; box.height = canvas.height; }
      ctx = box.getContext('2d'); Game.solo = false; try { ctx.setTransform(1, 0, 0, 1, 0, 0); frame.call(Render, lv, 0); } finally { ctx = main; Game.solo = solo; }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = .62; ctx.drawImage(box, 0, 0); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1;
      for (const p of me.level.players) Render.player(me.level, p); // the heroes who are waiting stay solid
      const p = lv[me.at.kind]; if (!p.dead) { const x = p.x + p.w / 2, y = p.y - 24 + (calm() ? 0 : Math.sin(performance.now() / 160) * 4); ctx.globalAlpha = .95; ctx.beginPath(); ctx.moveTo(x, y + 9); ctx.lineTo(x - 10, y - 5); ctx.lineTo(x + 10, y - 5); ctx.closePath(); ctx.fillStyle = '#ffe27a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#2b1f3d'; ctx.stroke(); }
      ctx.restore();
    },
    bar(on) {
      let b = this.el; if (!b) { b = this.el = el('div'); b.id = 'demoBar'; b.append(el('b', '', 'Pip shows how'), el('span'), button('', 'Stop', () => this.stop())); b.children[1].append(el('i')); b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'Pip shows how'); $('stage').append(b); }
      b.hidden = !on; $('stage').classList.toggle('demo', on); if (on) { b.querySelector('i').style.width = 0; aloud.textContent = 'Pip shows how. The room waits for you.'; const me = this.now; setTimeout(() => { if (this.now === me) b.querySelector('button').focus({ preventScroll: true }); }, 350); } // later, or the Enter that opened it would press it
    },
    // `kept`: somebody else has taken over, so the pause is theirs to end.
    stop(kept) {
      const me = this.now; if (!me) return; this.now = null; Render.sceneKey = null; this.el.contains(document.activeElement) && document.activeElement.blur(); this.bar(false); Input.down = {}; Input.flush();
      if (!kept && Game.level === me.level) { Game.paused = false; Game.acc = 0; if (document.hidden || !document.hasFocus()) Game.togglePause(); } if (me.ready && !kept) UI.toast('Your turn!', 1400); me.end?.(true);
    }
  };
  const loop = Game.loop;
  Game.loop = function (now) {
    if (!Demo.now) return loop.call(this, now);
    requestAnimationFrame(t => this.loop(t)); const dt = Math.min(.1, (now - this.last) / 1000); this.last = now; Input.flush(); Demo.frame(dt);
  };
  const onKey = Game.onKey;
  Game.onKey = function (code) {
    if (Demo.now) { if (code === 'KeyM') this.toggleMute(); else if (['Escape', 'Enter', 'Space', 'KeyP'].includes(code)) Demo.stop(); return; }
    if (code === 'Enter' && this.state === 'play' && !this.paused && Helper.asked()) { Helper.show(); return; }
    onKey.call(this, code);
  };

  /* ---- joining in with the rest of the game ---- */
  Bus.on('level:start', ({ level, restart }) => { Extras.petted = null; words = null; hearts = []; aloud.textContent = ''; Extras.enter(level.season + ':' + level.index, restart); if (!restart) Helper.leave(); Helper.follow(level, restart); });
  Bus.on('level:hit', ({ level, hero }) => { const p = level[hero], at = Extras.mid(p); if (Extras.watches(level)) Extras.fell(level, p, at.x, at.y); }); // "Take a hit" puts the hero back instead
  const hud = UI.hud; let last = 0;
  UI.hud = function (level) { hud.call(this, level); if (level.season !== 5) return; const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; Extras.look(level, dt); Helper.tick(level); };
  const toMap = Game.toMap; Game.toMap = function () { Helper.leave(); toMap.call(this); };
  const assist = Panel.pages.assist;
  Panel.pages.assist = function () { const rows = assist.call(this); rows.splice(2, 0, this.toggle('pipHelp', 'Pip helps', 'After three falls in one place in Season 5, Pip has a tip. This is no assist: ranks and medals stay the same.')); return rows; };

  /* ---- the finish screen: something new to wear, and the best moment together ---- */
  const extra = el('div'); extra.id = 'winPip'; extra.hidden = true; extra.append(el('canvas'), el('p'), button('btn ghost small', 'Wear it', () => {
    PipLook.wear(extra.item.kind, extra.item.name); Wardrobe.glad = performance.now() + 1300; extra.children[2].hidden = true; extra.children[1].textContent = `Pip wears it: ${extra.item.label}!`; paintWin(); Audio.click(); $('btnWinNext').focus({ preventScroll: true });
  })); extra.firstChild.setAttribute('aria-hidden', 'true'); extra.firstChild.dataset.w = extra.firstChild.dataset.h = 64;
  const team = el('p', 'win-team'); team.hidden = true; $('winAdvice').after(team, extra);
  const paintWin = () => { const i = extra.item; portrait(extra.firstChild, { ...PipLook.mine(), [i.kind]: i.name, pose: 'happy', t: performance.now() / 1000 }, .6); };
  const livePip = () => { if (extra.hidden || !$('ovWin').classList.contains('show')) return; paintWin(); if (!calm()) requestAnimationFrame(livePip); };
  const complete = Game.levelComplete;
  Game.levelComplete = function (level) {
    const was = this.state, eggs = PipLook.eggs(); complete.call(this, level); if (was !== 'play' || this.state !== 'win') return;
    Helper.leave(); Extras.places = []; const best = level.season === 5 ? Extras.notes.get(level)?.best : null, fresh = level.season === 5 ? PipLook.between(eggs, PipLook.eggs()) : [];
    team.hidden = !best; if (best) { const text = BEST[best.what](named(best)); team.textContent = `Best teamwork: ${text}, at ${fmtTime(best.time)}.`; }
    extra.hidden = !fresh.length; if (!fresh.length) return;
    extra.item = fresh[fresh.length - 1]; extra.children[1].textContent = `New for Pip: ${extra.item.label}!`; extra.children[1].setAttribute('role', 'status'); extra.children[2].hidden = guest();
    paintWin(); if (!calm()) requestAnimationFrame(livePip); [784, 988, 1175, 1568].forEach((f, i) => Audio.tone(f, .25, 'triangle', .1, 0, .9 + i * .1));
  };
  // Leaving an online room: Pip wears our own choice again.
  setInterval(() => { if (PipLook.theirs && !guest()) PipLook.theirs = null; }, 500);

  Object.assign(Extras, { Wardrobe, Helper, Demo });
  const css = document.createElement('style'); css.textContent = `
.sr-note { position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.ward-door { display: inline-flex; align-items: center; gap: 8px; margin-left: auto; min-height: 44px; padding: 2px 14px 2px 6px; border: 1px solid var(--celestial-border); border-radius: 999px; background: var(--tile); color: var(--celestial-ink); font: 800 14px var(--font); cursor: pointer; }
.ward-door:hover { border-color: var(--celestial-gold); } .ward-door canvas { width: 38px; height: 38px; } .ward-door-eggs { color: var(--celestial-gold); white-space: nowrap; }
.ward-door.new { border-color: var(--celestial-gold); } .ward-door.new .ward-door-eggs { padding: 2px 8px; border-radius: 99px; background: var(--celestial-gold); color: #16201f; }
#stage .wardrobe { width: 940px; height: 660px; } .wardrobe .panel-head h2 { margin-right: auto; white-space: nowrap; } .ward-eggs { font-weight: 800; color: var(--celestial-gold); }
.ward-body { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 24px; }
.ward-mirror { position: sticky; top: 0; align-self: start; display: grid; justify-items: center; gap: 8px; text-align: center; }
.ward-mirror canvas { width: 290px; height: 270px; border-radius: 20px; background: radial-gradient(circle at 50% 42%, #fff6d6, #b9e6dc 62%, #7fc0bd); cursor: pointer; }
.ward-says { min-height: 42px; margin: 4px 0 0; font-size: 15px; font-weight: 700; line-height: 1.4; text-wrap: balance; } .ward-next { margin: 0; font-size: 14px; color: var(--celestial-gold); }
.ward-bar { width: 220px; height: 8px; border-radius: 8px; background: #0006; overflow: hidden; } .ward-bar i { display: block; height: 100%; border-radius: 8px; background: var(--celestial-gold); }
.ward-rack h3 { margin: 0 0 8px; font: 700 17px var(--display); color: var(--celestial-gold); } .ward-rack + .ward-rack { margin-top: 16px; }
.ward-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; }
.ward-item { position: relative; display: grid; justify-items: center; align-content: start; gap: 2px; padding: 6px 4px 8px; border: 2px solid transparent; border-radius: 13px; background: var(--tile); color: var(--celestial-ink); font: 700 12.5px/1.2 var(--font); cursor: pointer; }
.ward-item canvas { width: 64px; height: 64px; } .ward-item:hover { border-color: var(--celestial-border); } .ward-cost { position: absolute; top: 5px; right: 7px; font-weight: 800; color: var(--celestial-gold); }
.ward-item[aria-pressed="true"] { border-color: var(--celestial-gold); } .ward-item[aria-disabled="true"] { background: var(--tile-off); color: var(--celestial-muted); } .ward-item[aria-disabled="true"] canvas { opacity: .38; filter: grayscale(.7); }
.ward-item.new::before { content: 'New'; position: absolute; top: 5px; left: 6px; padding: 1px 6px; border-radius: 99px; background: var(--celestial-gold); color: #16201f; font-size: 11px; }
#winPip { display: flex; align-items: center; justify-content: center; gap: 12px; margin: 10px auto 0; padding: 4px 14px 4px 8px; width: fit-content; border: 1px solid var(--celestial-gold); border-radius: 16px; background: #0004; } #winPip[hidden] { display: none; }
#winPip canvas { width: 64px; height: 64px; } #winPip p { margin: 0; font-weight: 800; text-align: left; } #winPip .btn { white-space: nowrap; box-shadow: none; } .win-team { margin: 6px auto 0; font-size: 14px; text-wrap: balance; } .win-team[hidden] { display: none; }
#pipSays { position: absolute; z-index: 2; left: 50%; bottom: 14px; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; box-sizing: border-box; width: max-content; max-width: 82%; padding: 5px 8px 5px 8px; border: 3px solid #2b1f3d; border-radius: 20px; background: #fffaf0; color: #2b1f3d; }
#pipSays[hidden], #stage.menu #pipSays, #stage.demo #pipSays, #demoBar[hidden], #stage.demo #coach, #stage:has(#pipSays:not([hidden])) #coach { display: none; }
#pipSays canvas { flex: none; width: 54px; height: 54px; } #pipSays p { margin: 0; font-size: 16px; font-weight: 700; line-height: 1.4; text-wrap: pretty; }
#pipSays button { flex: none; min-height: 40px; border: 2px solid #2b1f3d; border-radius: 12px; background: #ffe27a; color: #2b1f3d; font: 800 14px var(--font); padding: 4px 12px; cursor: pointer; } #pipSays button[hidden] { display: none; } #pipSays .pip-shut { min-width: 40px; padding: 4px; background: transparent; border-color: transparent; }
#pipSays button:focus-visible, #demoBar button:focus-visible { outline: 3px solid #1f6fb0; outline-offset: 2px; }
body.campaign #pipSays kbd { background: #fff; border-color: #2b1f3d; color: #2b1f3d; }
#demoBar { position: absolute; z-index: 3; left: 50%; top: 60px; transform: translateX(-50%); display: flex; align-items: center; gap: 12px; padding: 6px 8px 6px 18px; border: 3px solid #2b1f3d; border-radius: 99px; background: #fffaf0; color: #2b1f3d; font-size: 15px; white-space: nowrap; }
#demoBar span { width: 150px; height: 8px; border-radius: 8px; background: #2b1f3d33; overflow: hidden; } #demoBar i { display: block; height: 100%; background: #ef8f2f; } #demoBar button { min-height: 36px; border: 0; border-radius: 99px; background: #2b1f3d; color: #fff; font: 800 14px var(--font); padding: 4px 16px; cursor: pointer; }
@media (pointer: coarse) { #pipSays { max-width: min(94vw, 138vh); bottom: 2px; gap: 7px; padding: 2px 4px 2px 6px; border-width: 2px; } #pipSays canvas { width: 42px; height: 42px; } #pipSays p { font-size: 13px; line-height: 1.25; } #pipSays button { min-height: 44px; font-size: 13px; } #pipSays .pip-shut { min-width: 44px; } #demoBar { top: calc(var(--field-top, 48px) + 4px); padding: 3px 4px 3px 14px; border-width: 2px; font-size: 13px; } #demoBar span { width: 90px; } #demoBar button { min-height: 44px; } }
@media (pointer: coarse) and (orientation: portrait) { #pipSays { bottom: auto; top: calc(var(--field-top, 48px) + 62.5vw + 4px); } }
@media (pointer: coarse) and (orientation: portrait) and (max-width: 650px) { #pipSays { top: calc(var(--field-top, 48px) - 4px); transform: translate(-50%, -100%); width: 96vw; max-width: 96vw; } #pipSays p { flex: 1; } #demoBar { top: calc(var(--field-top, 48px) - 4px); transform: translate(-50%, -100%); } }
@media (max-width: 650px) and (orientation: portrait), (pointer: coarse) and (max-height: 520px) {
  #stage.menu .wardrobe { width: 100%; height: calc(100dvh - 16px); } .ward-door { font-size: 13px; }
  .ward-body { grid-template-columns: 216px minmax(0, 1fr); gap: 14px; padding-top: 10px; } .ward-mirror { gap: 4px; } .ward-mirror canvas { width: 200px; height: min(170px, 44dvh); } .ward-says { font-size: 13px; min-height: 36px; margin: 0; } .ward-bar { width: 170px; }
  #winPip { margin-top: 6px; padding-block: 1px; } #winPip canvas { width: 42px; height: 42px; } #winPip p { font-size: 14px; } .win-team { margin-top: 3px; font-size: 13px; } #winPip .btn { min-height: 44px; }
}
@media (pointer: coarse) and (max-height: 520px) { #stage.menu #ovWin .card:has(#winPip:not([hidden])) { padding-block: 10px; } #stage.menu #ovWin .card:has(#winPip:not([hidden])) .row { margin-top: 8px !important; } }
@media (max-width: 650px) and (orientation: portrait) { .ward-eggs span { display: none; } #stage.menu .ward-body { display: flex; flex-direction: column; gap: 10px; overflow: hidden; } .ward-mirror { position: static; align-self: center; } .ward-mirror canvas { width: 240px; height: 190px; } .ward-racks { flex: 1; min-height: 0; overflow: auto; width: 100%; } .ward-row { grid-template-columns: repeat(4, 1fr); gap: 6px; } .ward-item { font-size: 11.5px; } }
`; document.head.append(css);
}
