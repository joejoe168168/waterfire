'use strict';
/* =========================================================================
   workshop.js — the in-game level editor.
     Workshop.open()            library, templates, remix, import
     Workshop.edit(level)       editor for one level (also used for "remix" and "save a copy")
     Workshop.receive(code)     preview card for a code or #level= link from somebody else
   The editor paints with the game's own renderer, tests through CustomRun, and keeps levels in
   Save.data.workshop.levels. All level data passes LevelTools.sanitize on the way in, and all level
   text reaches the page through textContent or input values only.
   ========================================================================= */
const Workshop = (() => {
  const LT = LevelTools, { links, PRODUCERS, CONSUMERS } = LT, MAX_LEVELS = 60, SOLIDS = '#xi';
  const copy = o => JSON.parse(JSON.stringify(o));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (label, act, cls = 'ws-b') => { const b = el('button', cls, label); b.type = 'button'; b.onclick = e => { Audio.init(); Audio.click(); act(e); }; return b; };

  /* ---------------- what can be placed ---------------- */
  const tile = (c, name, tip) => ({ key: 't' + c, c, name, tip }), thing = (key, name, tip, make) => ({ key, name, tip, make, t: make(0, 0).t });
  const PALETTE = [
    ['Blocks', [tile('#', 'Stone', 'Drag to build walls and floors.'), tile('x', 'Crumbly', 'Breaks a moment after someone stands on it.'), tile('i', 'Ice', 'Jay slides fast. Jac walks slowly.'), tile('L', 'Lava', 'Safe for Jay only.'), tile('~', 'Water', 'Safe for Jac only.'), tile('G', 'Goo', 'Dangerous for both heroes.')]],
    ['Crystals', [tile('r', 'Fire crystal', 'Only Jay can take it.'), tile('b', 'Water crystal', 'Only Jac can take it.'), tile('*', 'White seal', 'Either hero. The exits stay locked until every seal is taken.')]],
    ['Heroes', [tile('F', 'Jay starts here', 'Click where Fire Jay should start.'), tile('W', 'Jac starts here', 'Click where Water Jac should start.'), tile('f', 'Orange door', 'Fire Jay’s exit. Needs a floor.'), tile('w', 'Blue door', 'Water Jac’s exit. Needs a floor.')]],
    ['Switches', [
      thing('lever', 'Lever', 'Push right for on, left for off.', (x, y) => ({ t: 'lever', x, y })), thing('button', 'Button', 'On while a hero or crate stands on it.', (x, y) => ({ t: 'button', x, y })),
      thing('timer', 'Rune', 'Touch it, then hurry before it runs out.', (x, y) => ({ t: 'timer', x, y, dur: 6 })), thing('sensor', 'Light crystal', 'On while a light beam hits it.', (x, y) => ({ t: 'sensor', x, y })), thing('ring', 'Fairy ring', 'On while a fairy hovers inside.', (x, y) => ({ t: 'ring', x, y }))]],
    ['Moving', [
      thing('lift', 'Lift', 'Connect a switch, then drag the dashed outline to its destination.', (x, y) => ({ t: 'plat', x, y, w: 3, to: { x, y: Math.max(2, y - 4) }, speed: 90 })),
      thing('ferry', 'Ferry', 'Always moving back and forth.', (x, y) => ({ t: 'plat', x, y, w: 3, to: { x: Math.min(28, x + 6), y }, auto: true, speed: 90 })),
      thing('gate', 'Gate', 'A tall door. Connect a switch to slide it open.', (x, y) => ({ t: 'plat', x, y: Math.max(1, y - 2), h: 3, to: { x, y: Math.max(1, y - 2) - 3 }, speed: 130 })),
      thing('pulley', 'Pulley', 'Weight on the first plate lifts the second.', (x, y) => ({ t: 'pulley', a: { x, y, w: 2 }, b: { x: Math.min(29, x + 6), y: Math.min(19, y + 3), w: 2 }, dy: 3 })),
      thing('box', 'Crate', 'Push it onto buttons or use it as a step.', (x, y) => ({ t: 'box', x, y })), thing('mbox', 'Mirror crate', 'A crate that turns light beams.', (x, y) => ({ t: 'box', x, y, mirror: '/' }))]],
    ['Machines', [
      thing('bridge', 'Light bridge', 'Appears while its switch is on.', (x, y) => ({ t: 'bridge', x, y, w: 4 })), thing('barrier', 'Forcefield', 'Lets only one kind of traveller through.', (x, y) => ({ t: 'barrier', x, y: Math.max(1, y - 2), w: 1, h: 3, elem: 'fire', flip: true })),
      thing('phase', 'Sun & moon', 'Sun is solid while the switch is off, moon while it is on.', (x, y) => ({ t: 'phase', x, y, w: 3, h: 1, id: '', state: 0 })), thing('belt', 'Conveyor', 'Carries heroes and crates along.', (x, y) => ({ t: 'belt', x, y, w: 5 })),
      thing('spring', 'Spring', 'Launches whoever steps on it.', (x, y) => ({ t: 'spring', x, y })), thing('fan', 'Fan', 'Blows heroes and crates upward.', (x, y) => ({ t: 'fan', x, y, w: 2, h: Math.min(6, y) || 1 })),
      thing('cannon', 'Cannon', 'Drag its arrow to aim.', (x, y) => ({ t: 'cannon', x, y, vx: 420, vy: -620 })), thing('current', 'Jet stream', 'Pushes heroes and crates along.', (x, y) => ({ t: 'current', x, y: Math.max(1, y - 2), w: 5, h: 3, fx: 200 })),
      thing('gpad', 'Gravity pad', 'Flips a hero onto the ceiling and back.', (x, y) => ({ t: 'gpad', x, y })), thing('frost', 'Freezing pool', 'Place it over water. The water freezes while its switch is on.', (x, y) => ({ t: 'frost', x, y, w: 4, id: '' })),
      thing('portal', 'Portals', 'Step in one, come out of the other.', (x, y) => ({ t: 'portal', a: { x, y: Math.max(1, y) }, b: { x: Math.min(30, x + 6), y: Math.max(1, y) } })), thing('emitter', 'Light lamp', 'Shines a beam. Aim it at mirrors and light crystals.', (x, y) => ({ t: 'emitter', x, y, dir: 'r' })),
      thing('mirror', 'Mirror', 'Turns a light beam. A switch can flip it.', (x, y) => ({ t: 'mirror', x, y, a: '/' })), thing('fairy', 'Fairy', 'Players drag her with a finger or the mouse.', (x, y) => ({ t: 'fairy', x, y }))]]
  ];
  const ITEMS = Object.fromEntries(PALETTE.flatMap(([, list]) => list).map(i => [i.key, i]));
  const THEMES = [[1, 0, 'Forest'], [1, 1, 'Moonlit forest'], [1, 2, 'Ember forest'], [2, 0, 'Sky sanctum'], [2, 1, 'Clockwork'], [2, 2, 'Observatory'], [2, 3, 'Eclipse'], [3, 0, 'Coral reef'], [3, 1, 'Volcano'], [3, 2, 'Gravity spire'], [3, 3, 'Starlight']];
  const themeArt = th => th.s === 1 ? paintedForest.fetch() : (th.s === 2 ? paintedS2 : paintedS3)[th.r].fetch();

  /* ---------------- templates ---------------- */
  const room = (rows = {}) => Array.from({ length: 20 }, (_, y) => rows[y] || (y === 0 || y === 19 ? '#'.repeat(32) : '#' + '.'.repeat(30) + '#'));
  const TEMPLATES = [
    { name: 'Empty room', blurb: 'A floor, two heroes, two doors.', par: 60, hint: '', theme: { s: 1, r: 0 }, map: room({ 18: '#.F.W....................f..w..#' }), ents: [] },
    { name: 'Hold the door', blurb: 'A button, a gate and two pools.', par: 45, hint: 'Jac holds the first button so Jay can pass. Then Jay returns the favour.', theme: { s: 1, r: 1 },
      map: room({ 16: '#.......r......b.......r..b....#', 18: '#.F.W..LLL...~~~.........f..w..#' }),
      ents: [{ t: 'button', x: 11, y: 18, id: 's1' }, { t: 'button', x: 22, y: 18, id: 's2' }, { t: 'plat', x: 18, y: 16, h: 3, to: { x: 18, y: 13 }, speed: 130, id: 's1|s2' }] },
    { name: 'Up and over', blurb: 'A lever, a lift and an upstairs gate.', par: 60, hint: 'Push the lever to open the gate upstairs, then hop on the lift.', theme: { s: 2, r: 0 },
      map: room({ 9: '#...................b..r.......#', 11: '#..................*.....f..w..#', 12: '#...............################', 18: '#.F.W..........................#' }),
      ents: [{ t: 'lever', x: 8, y: 18, id: 's1' }, { t: 'plat', x: 12, y: 17, w: 4, to: { x: 12, y: 12 }, auto: true, speed: 90, pause: 1.6 }, { t: 'plat', x: 22, y: 9, h: 3, to: { x: 22, y: 6 }, speed: 130, id: 's1' }] },
    { name: 'Moon bridge', blurb: 'A lever, moon blocks and goo.', par: 60, hint: 'Push the lever to wake the moon blocks, then hop across the goo.', theme: { s: 3, r: 0 },
      map: room({ 13: '#.............r....b...........#', 18: '#.F.W.........GGGGGG.....f..w..#' }),
      ents: [{ t: 'lever', x: 9, y: 18, id: 's1' }, { t: 'phase', x: 14, y: 16, w: 6, h: 1, id: 's1', state: 1 }] }
  ];

  /* ---------------- library ---------------- */
  function shelf() {
    let w = Save.data.workshop; if (!w || typeof w !== 'object' || !Array.isArray(w.levels)) w = Save.data.workshop = { v: 1, levels: [] };
    return w;
  }
  const playKey = d => LT.fnv(JSON.stringify([d.map, d.ents])); // what a clear proves: the room itself, not its name or par
  const isCleared = d => !!d.clear && d.clear === playKey(d);
  function library() { // saved levels get the same check as strangers' levels: storage can be damaged too
    const w = shelf(), out = [];
    for (const raw of w.levels) { const r = LT.sanitize(raw); if (r.ok && typeof raw.id === 'string') out.push(Object.assign(r.level, { id: raw.id, at: +raw.at || 0, clear: typeof raw.clear === 'string' ? raw.clear : '', best: +raw.best || 0 })); }
    return out;
  }
  function store() {
    try { localStorage.setItem(Save.key, JSON.stringify(Save.data)); return true; } catch (e) { }
    if (window.Ghosts) { Ghosts.store.runs = {}; Ghosts.persist(); try { localStorage.setItem(Save.key, JSON.stringify(Save.data)); return true; } catch (e) { } }
    toast('This browser’s storage is full. Share the level as a code to keep it safe.', 5000); return false;
  }
  function keep(d) {
    const w = shelf(), rec = { id: d.id, at: Date.now(), clear: d.clear || '', best: d.best || 0, name: d.name, par: d.par, hint: d.hint, theme: d.theme, map: d.map, ents: d.ents }; if (d.dark) rec.dark = d.dark;
    const i = w.levels.findIndex(x => x && x.id === d.id);
    if (i < 0 && w.levels.length >= MAX_LEVELS) { toast('Your shelf is full (60 levels). Delete one first.', 3500); return false; }
    if (i < 0) w.levels.unshift(copy(rec)); else w.levels[i] = copy(rec); if (!store()) return false; Bus.emit('workshop:save', { id: d.id }); return true;
  }
  const newDocId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ---------------- page ---------------- */
  const root = el('div'); root.id = 'workshop'; root.hidden = true; document.body.append(root);
  const home = el('div', 'ws-home'), editor = el('div', 'ws-editor'), note = el('div', 'ws-toast'), sheet = el('div', 'ws-sheet'); note.setAttribute('role', 'status'); editor.hidden = true; sheet.hidden = true;
  root.append(home, editor, sheet, note);
  let noteT = 0;
  function toast(text, ms = 2600) { note.textContent = text; note.classList.add('on'); clearTimeout(noteT); noteT = setTimeout(() => note.classList.remove('on'), ms); }
  let sheetBack = null;
  function modal(title, body, buttons = []) {
    sheetBack = sheetBack || document.activeElement; const card = el('div', 'ws-card'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', title);
    const head = el('div', 'ws-cardhead'); const x = button('✕', closeModal, 'ws-x'); x.setAttribute('aria-label', 'Close'); head.append(el('h2', '', title), x);
    const foot = el('div', 'ws-foot'); foot.append(...buttons); card.append(head, body); if (buttons.length) card.append(foot);
    sheet.replaceChildren(card); sheet.hidden = false; home.inert = editor.inert = true; (foot.querySelector('.main') || card.querySelector('textarea,input,button:not(.ws-x)') || x).focus({ preventScroll: true });
  }
  function closeModal() { sheet.hidden = true; sheet.replaceChildren(); home.inert = editor.inert = false; const b = sheetBack; sheetBack = null; if (b && b.isConnected) b.focus({ preventScroll: true }); }
  sheet.addEventListener('pointerdown', e => { if (e.target === sheet) closeModal(); });

  function thumb(d, w = 224) {
    const c = el('canvas', 'ws-thumb'); c.width = w * 2; c.height = w * 1.25; const g = c.getContext('2d'), s = c.width / 32; c.setAttribute('aria-hidden', 'true');
    const paint = () => {
      g.fillStyle = '#0d1f2b'; g.fillRect(0, 0, c.width, c.height); const im = themeArt(d.theme); if (im && im.complete && im.naturalWidth) { g.globalAlpha = .65; g.drawImage(im, 0, 0, c.width, c.height); g.globalAlpha = 1; }
      const col = { '#': ['#5b7168', '#4d5272', '#3c6070'][d.theme.s - 1], x: '#8c7a5e', i: '#c7ecff', L: '#ff6a24', '~': '#2f9be8', G: '#86d13a' };
      d.map.forEach((r, y) => [...r].forEach((k, x) => { if (col[k]) { g.fillStyle = col[k]; const low = 'L~G'.includes(k) ? .4 : 0; g.fillRect(x * s, (y + low) * s, s + .5, s * (1 - low) + .5); } }));
      for (const e of d.ents) for (const p of parts(e)) { g.fillStyle = PRODUCERS.includes(e.t) ? '#ffd76b' : e.t === 'current' || e.t === 'fan' ? '#9ff0ff44' : e.t === 'box' ? '#c08a4a' : '#d7e6ff'; g.fillRect(p.x * s, p.y * s, p.w * s, Math.max(.35, p.h) * s); }
      d.map.forEach((r, y) => [...r].forEach((k, x) => {
        if (k === 'f' || k === 'w') { g.fillStyle = k === 'f' ? '#ff9a4d' : '#6fd0ff'; g.fillRect((x + .3) * s, (y - .8) * s, 1.4 * s, 1.8 * s); }
        if (k === 'F' || k === 'W') { g.fillStyle = k === 'F' ? '#ff7a2d' : '#37b6ff'; g.beginPath(); g.arc((x + .5) * s, (y + .4) * s, s * .62, 0, 7); g.fill(); }
        if ('rb*'.includes(k)) { g.fillStyle = k === 'r' ? '#ff8a5c' : k === 'b' ? '#7fd4ff' : '#fff'; g.beginPath(); g.arc((x + .5) * s, (y + .5) * s, s * .3, 0, 7); g.fill(); }
      }));
    };
    paint(); const im = themeArt(d.theme); if (im && !im.complete) im.addEventListener('load', paint, { once: true }); return c;
  }

  /* ---------------- geometry of placed things (tile units) ---------------- */
  const WIDTH = { plat: 1, fan: 1, frost: 1, barrier: 1, bridge: 2, belt: 3, current: 2, phase: 2 }, HEIGHT = { plat: 1, fan: 6, frost: 1, barrier: 1, current: 2, phase: 1 };
  const wOf = e => e.w || WIDTH[e.t] || 1, hOf = e => e.h || HEIGHT[e.t] || 1;
  function parts(e) {
    if (e.t === 'pulley') return ['a', 'b'].map(k => ({ key: k, x: e[k].x, y: e[k].y, w: e[k].w, h: .4 }));
    if (e.t === 'portal') return ['a', 'b'].map(k => ({ key: k, x: e[k].x, y: e[k].y - 1, w: 1, h: 2 }));
    if (e.t === 'fan') return [{ key: '', x: e.x, y: e.y - hOf(e) + 1, w: wOf(e), h: hOf(e) }];
    return [{ key: '', x: e.x, y: e.y, w: wOf(e), h: (e.t === 'plat' && hOf(e) === 1) || e.t === 'bridge' || e.t === 'belt' ? .4 : hOf(e) }];
  }
  const center = e => { const p = parts(e)[0]; return { x: p.x + p.w / 2, y: p.y + p.h / 2 }; };
  const sizable = e => ({ plat: hOf(e) > 1 ? 'wh' : 'w', bridge: 'w', belt: 'w', pulley: 'w', fan: 'wh', current: 'wh', barrier: 'wh', frost: 'wh', phase: 'wh' })[e.t];

  /* ---------------- editor state ---------------- */
  let doc = null, level = null, sel = -1, tool = 'select', brush = 'paint', undo = [], redo = [], issues = [], stroke = null, hover = null, armed = -1, stale = true, showLinks = true, saveT = 0, solo = false, linkClock = 0;
  const view = { z: 1, x: 0, y: 0, fit: 1 };
  const snap = () => JSON.stringify({ name: doc.name, par: doc.par, hint: doc.hint, dark: doc.dark, theme: doc.theme, map: doc.map, ents: doc.ents });
  let base = '';
  function commit() { // one finished edit
    const now = snap(); if (now === base) return; undo.push(base); if (undo.length > 120) undo.shift(); redo = []; base = now; changed();
  }
  function changed() {
    stale = true; issues = LT.lint(doc); clearTimeout(saveT); saveT = setTimeout(flush, 500); paintBar(); if (sel < 0) paintPanel(); else paintPanelStatus();
  }
  function flush() { clearTimeout(saveT); saveT = 0; if (doc && (undo.length || redo.length)) keep(doc); } // looking at a template does not fill the shelf
  function travel(from, to) {
    if (!from.length || stroke) return; to.push(base); base = from.pop(); const s = JSON.parse(base); delete doc.dark; Object.assign(doc, s); if (sel >= doc.ents.length) sel = -1; armed = -1; changed(); paintPanel();
  }
  const freeId = () => { const used = new Set(doc.ents.flatMap(e => links.ids(e.id))); let n = 1; while (used.has('s' + n)) n++; return 's' + n; };
  const cell = (x, y) => doc.map[y] && doc.map[y][x];
  const put = (x, y, c) => { doc.map[y] = doc.map[y].slice(0, x) + c + doc.map[y].slice(x + 1); };
  const inside = (x, y) => x > 0 && x < 31 && y > 0 && y < 19;
  function occupied(x, y) { // cells a hero or door needs to keep clear
    for (let yy = 0; yy < 20; yy++) for (const c of 'FWfw') { const i = doc.map[yy].indexOf(c); if (i >= 0) { const w = c === 'f' || c === 'w' ? 2 : 1; if (x >= i && x < i + w && (y === yy || y === yy - 1)) return c; } }
    return '';
  }
  function paintCell(x, y, c) {
    if (!inside(x, y)) return; if ('FWfw'.includes(cell(x, y))) return; if (c !== '.' && occupied(x, y)) return; if (cell(x, y) !== c) { put(x, y, c); stale = true; }
  }
  function placePiece(c, x, y) {
    const door = c === 'f' || c === 'w'; x = clamp(x, 1, door ? 29 : 30); y = clamp(y, 2, 18);
    const spots = []; for (let dx = 0; dx < (door ? 2 : 1); dx++) for (const dy of [0, -1]) spots.push([x + dx, y + dy]);
    if (spots.some(([a, b]) => { const o = occupied(a, b); return o && o !== c; })) return false;
    for (let yy = 0; yy < 20; yy++) { const i = doc.map[yy].indexOf(c); if (i >= 0) put(i, yy, '.'); }
    for (const [a, b] of spots) if (SOLIDS.includes(cell(a, b)) || (a === x && b === y)) put(a, b, '.');
    put(x, y, c); stale = true; return true;
  }
  function fill(x, y, c) {
    const from = cell(x, y); if (!inside(x, y) || from === c || 'FWfw'.includes(from)) return; const todo = [[x, y]], seen = new Set();
    while (todo.length) { const [a, b] = todo.pop(), k = a + ',' + b; if (seen.has(k) || !inside(a, b) || cell(a, b) !== from) continue; seen.add(k); todo.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
    for (const k of seen) { const [a, b] = k.split(',').map(Number); paintCell(a, b, c); }
  }
  function hit(fx, fy, slack = .12) { // top-most, smallest thing under the pointer
    let best = null; doc.ents.forEach((e, i) => { for (const p of parts(e)) { const h = Math.max(p.h, .7); if (fx >= p.x - slack && fx <= p.x + p.w + slack && fy >= p.y - slack && fy <= p.y + h + slack) { const a = p.w * h + (e.t === 'current' || e.t === 'fan' || e.t === 'frost' ? 50 : 0) - (i === sel ? .5 : 0); if (!best || a <= best.a) best = { i, key: p.key, a }; } } });
    return best;
  }
  function move(e, key, dx, dy, from) { // from = untouched copy taken when the drag began
    const n = copy(from), t = key === 'to' ? n.to : key ? n[key] : n; t.x += dx; t.y += dy;
    if (!key && n.to) { n.to.x += dx; n.to.y += dy; }
    const span = key === 'to' ? wOf(n) : (t.w || (key ? 1 : wOf(n)));
    const over = t.x < 0 ? -t.x : t.x + span > 32 ? 32 - span - t.x : 0; t.x += over; if (!key && n.to) n.to.x += over;
    if (key !== 'to') { const low = n.t === 'plat' ? 20 : 19, up = Math.min(0, low - t.y) + Math.max(0, (n.t === 'portal' ? 1 : n.t === 'fan' ? hOf(n) - 1 : n.t === 'plat' ? -2 : 0) - t.y); t.y += up; if (!key && n.to) n.to.y += up; }
    if (n.to) { n.to.x = clamp(n.to.x, -4, 36); n.to.y = clamp(n.to.y, -8, 24); }
    if (!LT.entityOk(n)) return false; for (const k of Object.keys(e)) delete e[k]; Object.assign(e, n); stale = true; return true;
  }
  function resize(e, key, fx, fy) {
    const t = key ? e[key] : e, how = sizable(e), old = copy(e); if (!how) return;
    t.w = clamp(Math.round(fx - t.x), 1, Math.min(e.t === 'pulley' ? 12 : 30, 32 - Math.ceil(t.x)));
    if (how === 'wh') e.h = e.t === 'fan' ? clamp(Math.round(e.y + 1 - fy), 1, e.y) : clamp(Math.round(fy - e.y), e.t === 'plat' ? 2 : 1, Math.max(1, Math.min(18, 20 - Math.floor(e.y))));
    if (!LT.entityOk(e)) { for (const k of Object.keys(e)) delete e[k]; Object.assign(e, old); } stale = true;
  }
  function addThing(item, x, y) {
    if (doc.ents.length >= LT.LIMITS.ents) { toast('That is the most objects one level can hold (120).'); return -1; }
    x = clamp(x, 1, 30); y = clamp(y, 1, 18); const e = item.make(x, y); if (PRODUCERS.includes(e.t)) e.id = freeId();
    for (const p of parts(e)) { const over = p.x + p.w - 31; if (over > 0) { const t = p.key ? e[p.key] : e; t.x = Math.max(1, t.x - over); if (!p.key && e.to && !e.auto) e.to.x = t.x; } }
    if (!LT.entityOk(e)) return -1;
    if (!['frost', 'current', 'fan', 'fairy', 'emitter'].includes(e.t)) for (const p of parts(e)) if (p.w * p.h <= 2) for (let yy = Math.floor(p.y); yy < p.y + p.h; yy++) for (let xx = Math.floor(p.x); xx < p.x + p.w; xx++) if (inside(xx, yy) && SOLIDS.includes(cell(xx, yy))) put(xx, yy, '.');
    doc.ents.push(e); stale = true; return doc.ents.length - 1;
  }
  function setExpr(e, expr) { if (expr) e.id = expr; else if (e.t === 'frost' || e.t === 'phase') e.id = ''; else delete e.id; }
  function removeThing(i) {
    const e = doc.ents[i]; if (!e) return; doc.ents.splice(i, 1);
    if (PRODUCERS.includes(e.t) && !doc.ents.some(o => PRODUCERS.includes(o.t) && o.id === e.id)) for (const c of doc.ents) if (CONSUMERS.includes(c.t) && links.ids(c.id).includes(e.id)) setExpr(c, links.remove(c.id, e.id));
    sel = -1; armed = -1; stale = true;
  }
  // Connect or disconnect a switch and a machine. Switches that shared a name in a remixed level are told apart first.
  function toggleLink(a, b) {
    let p = doc.ents[a], c = doc.ents[b]; if (!p || !c || a === b) return false; if (CONSUMERS.includes(p.t)) [p, c] = [c, p];
    if (!PRODUCERS.includes(p.t) || !CONSUMERS.includes(c.t)) { toast(PRODUCERS.includes(c.t) && PRODUCERS.includes(p.t) ? 'Those are both switches. Connect one to a machine.' : 'Connect a switch to a machine, like a lever to a lift.'); return false; }
    if (doc.ents.some(o => o !== p && PRODUCERS.includes(o.t) && o.id === p.id)) { const twin = freeId(), was = p.id; for (const m of doc.ents) if (CONSUMERS.includes(m.t) && links.ids(m.id).includes(was)) setExpr(m, links.alias(m.id, was, twin)); p.id = twin; }
    const on = !links.ids(c.id).includes(p.id), next = on ? links.add(c.id, p.id) : links.remove(c.id, p.id); if (next.length > LT.LIMITS.id) { toast('That machine already listens to plenty of switches.'); return false; }
    setExpr(c, next); if (on && c.auto) delete c.auto; stale = true; Audio.lever(); toast((on ? 'Connected: ' : 'Disconnected: ') + LT.NAMES[p.t] + (on ? ' → ' : ' ✕ ') + label(c)); return true;
  }
  const label = e => e.t === 'plat' ? (hOf(e) > 1 ? 'gate' : e.auto ? 'ferry' : 'lift') : e.t === 'box' && e.mirror ? 'mirror crate' : LT.NAMES[e.t];

  /* ---------------- editor page ---------------- */
  const bar = el('header', 'ws-bar'), shelfEl = el('nav', 'ws-palette'), stageEl = el('main', 'ws-view'), panel = el('aside', 'ws-panel'), tipEl = el('div', 'ws-tip'), cv = el('canvas', 'ws-canvas');
  shelfEl.setAttribute('aria-label', 'Things to place'); cv.setAttribute('aria-label', 'Level being edited'); cv.setAttribute('role', 'img'); stageEl.append(cv, tipEl); editor.append(bar, shelfEl, stageEl, panel);
  const nameIn = el('input', 'ws-name'); nameIn.maxLength = LT.LIMITS.name; nameIn.setAttribute('aria-label', 'Level name'); nameIn.oninput = () => { doc.name = nameIn.value || 'Untitled'; }; nameIn.onchange = () => { doc.name = nameIn.value.trim() || 'Untitled'; nameIn.value = doc.name; commit(); };
  const bUndo = button('↶', () => travel(undo, redo)), bRedo = button('↷', () => travel(redo, undo)), bZoom = button('🔍', () => { view.z = view.z > 1.05 ? 1 : 2; if (sel >= 0) focusOn(center(doc.ents[sel])); layout(); });
  const bSet = button('⚙', () => { sel = -1; armed = -1; panel.classList.toggle('open', !(panel.classList.contains('open') && panel.dataset.for === 'level')); paintPanel(); }), bMode = button('', () => { solo = !solo; paintBar(); }), bTest = button('▶ Test', () => test(), 'ws-b main'), bShare = button('Share', () => share(doc));
  for (const [b, t] of [[bUndo, 'Undo (Ctrl+Z)'], [bRedo, 'Redo (Ctrl+Y)'], [bZoom, 'Zoom in or out'], [bSet, 'Level settings'], [bMode, 'Test with two players or alone']]) { b.title = t; b.setAttribute('aria-label', t); }
  const bHelp = button('?', () => coach()); bHelp.title = 'How the Workshop works'; bHelp.setAttribute('aria-label', 'How the Workshop works');
  const bBack = button('◀', () => { flush(); closeEditor(); showHome(); }); bBack.title = 'My levels'; bBack.setAttribute('aria-label', 'Back to my levels'); bZoom.classList.add('ws-zoom'); bHelp.classList.add('ws-help');
  bar.append(bBack, nameIn, bUndo, bRedo, bZoom, bSet, bHelp, el('span', 'ws-gap'), bMode, bShare, bTest);
  function paintBar() { bUndo.disabled = !undo.length; bRedo.disabled = !redo.length; bMode.textContent = solo ? '👤 Solo' : '👥 Co-op'; bShare.textContent = isCleared(doc) ? '✓ Share' : 'Share'; if (document.activeElement !== nameIn) nameIn.value = doc.name; }

  /* palette icons are painted by the real renderer, so they always match the chosen realm */
  const STEPS = ['liquids', 'tiles', 'ice', 'crumbles', 'fans', 'currents', 'portals', 'doors', 'buttons', 'levers', 'timers', 'springs', 'gpads', 'belts', 'bridges', 'phases', 'barriers', 'platforms', 'boxes', 'cannons', 'optics', 'gems', 'rings', 'player', 'fairies'];
  function build(def) { const season = Game.season; Game.season = def.theme.s; try { const l = new Level(def, LT.themeIndex(def.theme)); l.particles = []; l.torches = l.torches || []; return l; } finally { Game.season = season; } }
  function icons(theme) {
    const list = Object.values(ITEMS), map = Array.from({ length: 20 }, () => '.'.repeat(32)), ents = [], spots = {}, set = (x, y, c) => { map[y] = map[y].slice(0, x) + c + map[y].slice(x + 1); };
    list.forEach((it, i) => {
      const x = (i % 8) * 4 + 1, y = Math.floor(i / 8) * 4 + 2;
      if (it.c) { set(x, y, it.c); spots[it.key] = it.c === 'f' || it.c === 'w' ? [x, y - 1.2, 2, 2.2] : 'FW'.includes(it.c) ? [x - .4, y - .8, 1.8, 1.8] : [x, y, 1, 1]; return; }
      const e = it.make(x, y); if (it.t === 'pulley') { e.a = { x, y: y - .4, w: 1 }; e.b = { x: x + 1.2, y: y + .4, w: 1 }; } else if (it.t === 'portal') e.b = { x: x + 1, y }; else if (it.t === 'plat') { e.x = x; e.y = hOf(e) > 1 ? y - 1 : y; if (hOf(e) > 1) e.h = 2; else e.w = 2; delete e.auto; delete e.to; }
      else { if (e.w) e.w = it.t === 'barrier' ? 1 : 2; if (e.h) e.h = 2; e.y = it.t === 'barrier' || it.t === 'current' ? y - 1 : y; } if (it.t === 'frost') { set(x, y, 'i'); set(x + 1, y, 'i'); }
      if (e.id === undefined && PRODUCERS.includes(e.t)) e.id = 'z'; ents.push(e); const ps = parts(e), x0 = Math.min(...ps.map(p => p.x)), y0 = Math.min(...ps.map(p => p.y)), x1 = Math.max(...ps.map(p => p.x + p.w)), y1 = Math.max(...ps.map(p => p.y + p.h)); spots[it.key] = [x0, y0, x1 - x0, y1 - y0];
    });
    const c = el('canvas'); c.width = W * DPR; c.height = H * DPR; const g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); const main = ctx, was = Game.solo; ctx = g; Game.solo = false;
    try { const lv = build({ name: '', par: 60, hint: '', map, ents: ents.filter(e => e.t !== 'frost'), theme }); lv.vines = []; for (const s of STEPS) if (typeof Render[s] === 'function') { try { if (s === 'player') for (const p of lv.players) Render.player(lv, p); else Render[s](lv); } catch (e) { } } } finally { ctx = main; Game.solo = was; }
    return key => { const [x, y, w, h] = spots[key], o = el('canvas', 'ws-ico'), S = 96, k = Math.min(S / ((w + .5) * T), S / ((h + .5) * T), 2.4), q = o.getContext('2d'); o.width = o.height = S; const cw = S / k, ch = S / k; q.drawImage(c, (x * T + w * T / 2 - cw / 2) * DPR, (y * T + h * T / 2 - ch / 2) * DPR, cw * DPR, ch * DPR, 0, 0, S, S); return o; };
  }
  let paletteFor = '';
  function paintPalette() {
    const k = doc.theme.s + ':' + doc.theme.r + ':' + (Art.pending > 0); if (paletteFor !== k) {
      paletteFor = k; const scroll = [shelfEl.scrollTop, shelfEl.scrollLeft], icon = icons(doc.theme), top = el('div', 'ws-tools'); shelfEl.replaceChildren(top);
      for (const [key, ico, name] of [['select', '✋', 'Move'], ['link', '🔗', 'Connect'], ['erase', '🧽', 'Erase']]) { const b = button('', () => setTool(key), 'ws-tool'); b.dataset.tool = key; b.append(el('i', '', ico), el('span', '', name)); top.append(b); }
      const modes = el('div', 'ws-modes'); modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', 'How blocks are painted'); for (const [key, ico, name] of [['paint', '✏️', 'Draw freely'], ['rect', '▭', 'Draw a rectangle'], ['fill', '🪣', 'Fill an area']]) { const b = button(ico, () => { brush = key; markTools(); }, 'ws-mode'); b.dataset.brush = key; b.title = name; b.setAttribute('aria-label', name); modes.append(b); }
      for (const [group, list] of PALETTE) { const box = el('section', 'ws-group' + (group === 'Heroes' ? ' two' : '')); box.append(el('h3', '', group)); if (group === 'Blocks') box.append(modes); const grid = el('div', 'ws-items'); for (const it of list) { const b = button('', () => setTool(it.key), 'ws-item'); b.dataset.tool = it.key; b.title = it.name + ': ' + it.tip; b.setAttribute('aria-label', it.name); b.append(icon(it.key), el('span', '', it.name)); grid.append(b); } box.append(grid); shelfEl.append(box); } [shelfEl.scrollTop, shelfEl.scrollLeft] = scroll;
    } markTools();
  }
  function markTools() { for (const b of shelfEl.querySelectorAll('[data-tool]')) { const on = b.dataset.tool === tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } for (const b of shelfEl.querySelectorAll('[data-brush]')) { const on = b.dataset.brush === brush; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } paintTip(); }
  function setTool(k) { tool = k; armed = -1; if (k !== 'select' && k !== 'link') { sel = -1; if (innerWidth < 1000) panel.classList.remove('open'); paintPanel(); } markTools(); if (innerHeight <= 500 && k !== 'select') toast(tipEl.textContent, 2400); }
  function paintTip() {
    const it = ITEMS[tool]; let s = it ? it.name + ' · ' + it.tip : tool === 'erase' ? 'Drag over anything to remove it.' : tool === 'link' ? (armed >= 0 ? 'Now tap what this ' + label(doc.ents[armed]) + ' should connect to.' : 'Drag from a switch to the machine it controls. Do it again to disconnect.') : sel >= 0 ? 'Drag to move. Drag the round handles to resize or aim.' : 'Tap anything to change it. Drag to move it.'; tipEl.textContent = s;
  }

  /* ---------------- the side panel ---------------- */
  const seg = (name, options, value, set) => { const f = el('div', 'ws-field'), row = el('div', 'ws-seg'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', name); f.append(el('label', '', name), row); for (const [v, text] of options) { const b = button(text, () => { set(v); commit(); paintPanel(); }, v === value ? 'on' : ''); b.setAttribute('aria-pressed', String(v === value)); row.append(b); } return f; };
  const slide = (name, value, min, max, step, show, set) => { const f = el('label', 'ws-field'), out = el('output', '', show(value)), r = el('input'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = value; r.oninput = () => { set(+r.value); out.textContent = show(+r.value); stale = true; }; r.onchange = () => commit(); const h = el('span', 'ws-lab', name); h.append(out); f.append(h, r); return f; };
  const flag = (name, value, set) => { const f = el('label', 'ws-check'), c = el('input'); c.type = 'checkbox'; c.checked = value; c.onchange = () => { set(c.checked); commit(); paintPanel(); }; f.append(c, el('span', '', name)); return f; };
  const opt = (e, k, v, normal) => { if (v === normal || v === undefined) delete e[k]; else e[k] = v; };
  const only = e => seg('Works for', [['', 'Both'], ['fire', 'Jay'], ['water', 'Jac']], e.only || '', v => opt(e, 'only', v || undefined));
  const px = v => (v / T).toFixed(1).replace('.0', '') + ' blocks/s';
  const INSPECT = {
    plat: e => [seg('It moves', [[0, 'With a switch'], [1, 'Always']], e.auto ? 1 : 0, v => { if (v) { e.auto = true; delete e.id; } else delete e.auto; if (!e.to) e.to = { x: e.x, y: e.y - 3 }; }), slide('Speed', e.speed || 110, 30, 300, 10, px, v => { e.speed = v; }), e.auto && slide('Rest at each end', e.pause || .8, 0.1, 4, .1, v => v.toFixed(1) + ' s', v => { e.pause = v; })],
    lever: e => [seg('Turns on when pushed', [[0, 'Right →'], [1, '← Left']], e.flip ? 1 : 0, v => opt(e, 'flip', !!v, false)), only(e), flag('On the ceiling', !!e.ceil, v => opt(e, 'ceil', v, false))],
    button: e => [only(e), flag('On the ceiling', !!e.ceil, v => opt(e, 'ceil', v, false))],
    timer: e => [slide('Stays on for', e.dur || 6, 1, 20, .5, v => v + ' s', v => { e.dur = v; }), only(e)],
    box: e => e.mirror ? [seg('Mirror leans', [['/', '╱'], ['\\', '╲']], e.mirror, v => { e.mirror = v; })] : [],
    pulley: e => [slide('How far it moves', e.dy, 1, 10, 1, v => v + ' blocks', v => { e.dy = v; })],
    emitter: e => [seg('Shines', [['l', '←'], ['r', '→'], ['u', '↑'], ['d', '↓']], e.dir, v => { e.dir = v; })],
    mirror: e => [seg('Mirror leans', [['/', '╱'], ['\\', '╲']], e.a, v => { e.a = v; })],
    frost: e => [seg('Without the switch it is', [[0, 'Water'], [1, 'Ice']], e.flip ? 1 : 0, v => opt(e, 'flip', !!v, false))],
    spring: e => [slide('Bounce', e.power || 910, 500, 1300, 10, v => '≈ ' + (v * v / 3000 / T).toFixed(0) + ' blocks', v => { e.power = v; }), slide('Throw sideways', e.vx || 0, -400, 400, 10, v => v ? (v < 0 ? '← ' : '→ ') + Math.abs(v) : 'straight up', v => opt(e, 'vx', v, 0)), only(e)],
    bridge: e => [seg('Without the switch it is', [[0, 'Hidden'], [1, 'Solid']], e.flip ? 1 : 0, v => opt(e, 'flip', !!v, false)), seg('Holds', [['', 'Both'], ['fire', 'Jay'], ['water', 'Jac']], e.elem === 'both' ? '' : e.elem || '', v => opt(e, 'elem', v || undefined))],
    belt: e => [seg('Runs', [[-1, '← Left'], [1, 'Right →']], e.dir || 1, v => opt(e, 'dir', v, 1)), slide('Speed', e.speed || 95, 30, 180, 5, px, v => { e.speed = v; })],
    gpad: e => [seg('Sends heroes', [[0, 'Flip'], [-1, '↑ Up'], [1, '↓ Down']], e.dir || 0, v => opt(e, 'dir', v, 0)), only(e), flag('On the ceiling', !!e.ceil, v => opt(e, 'ceil', v, false))],
    cannon: e => [slide('Sideways', e.vx || 0, -1000, 1000, 10, v => v ? (v < 0 ? '← ' : '→ ') + Math.abs(v) : 'none', v => { e.vx = v; }), slide('Upward', -(e.vy ?? -650), 0, 1400, 10, v => '↑ ' + v, v => { e.vy = -v || 0; }), only(e)],
    current: e => { const fx = e.fx || 0, fy = e.fy || 0, p = Math.max(60, Math.round(Math.hypot(fx, fy))), d = Math.abs(fx) >= Math.abs(fy) ? (fx < 0 ? 'l' : 'r') : fy < 0 ? 'u' : 'd', aim = (dir, n) => { e.fx = { l: -n, r: n }[dir] || 0; e.fy = { u: -n, d: n }[dir] || 0; }; return [seg('Pushes', [['l', '←'], ['r', '→'], ['u', '↑'], ['d', '↓']], d, v => aim(v, p)), slide('Strength', p, 60, 400, 10, px, v => { const k = v / (Math.hypot(e.fx || 0, e.fy || 0) || 1); e.fx = Math.round((e.fx || 0) * k); e.fy = Math.round((e.fy || 0) * k); }), e.id && flag('The switch turns it around', !!e.rev, v => opt(e, 'rev', v, false)), only(e)]; },
    barrier: e => [seg('Lets through', [['fire', 'Jay'], ['water', 'Jac'], ['box', 'Crates'], ['solid', 'Nobody']], e.elem || 'solid', v => { e.elem = v; }), e.id && seg('Without the switch it is', [[1, 'On'], [0, 'Off']], e.flip ? 1 : 0, v => opt(e, 'flip', !!v, false))],
    phase: e => [seg('Solid while the switch is', [[0, '☀ Off'], [1, '☾ On']], e.state ? 1 : 0, v => { e.state = v; })]
  };
  function chips(list) { const box = el('div', 'ws-chips'); for (const [i, act] of list) { const c = el('span', 'ws-chip'), go = button(label(doc.ents[i]), () => { sel = i; paintPanel(); }, ''), x = button('✕', act, 'ws-cut'); x.setAttribute('aria-label', 'Disconnect ' + label(doc.ents[i])); go.style.setProperty('--dot', colorOf(i)); c.append(go, x); box.append(c); } return box; }
  function paintLinks(e, i) {
    const box = el('div', 'ws-links'), isSwitch = PRODUCERS.includes(e.t), mine = doc.ents.map((o, n) => n).filter(n => { const o = doc.ents[n]; return isSwitch ? CONSUMERS.includes(o.t) && links.ids(o.id).includes(e.id) : PRODUCERS.includes(o.t) && links.ids(e.id).includes(o.id); });
    box.append(el('h3', '', isSwitch ? 'Controls' : 'Switches')); if (mine.length) box.append(chips(mine.map(n => [n, () => { toggleLink(i, n); commit(); paintPanel(); }]))); else box.append(el('p', 'ws-dim', isSwitch ? 'Nothing yet.' : e.t === 'plat' && !e.to ? 'None. It is a fixed ledge.' : 'None. It is always on.'));
    if (!isSwitch && mine.length > 1) { const m = links.mode(e.id); box.append(seg('Needs', [['any', 'Any of them'], ['all', 'All together']], m, v => { e.id = links.setMode(e.id, v); })); if (m === 'mix') box.append(el('p', 'ws-dim', 'This one uses a special mix from the original level. Pick an option to simplify it.')); }
    box.append(button('🔗 Connect to…', () => { setTool('link'); armed = i; paintTip(); if (innerWidth < 1000) panel.classList.remove('open'); toast(isSwitch ? 'Tap the machine this ' + label(e) + ' should control.' : 'Tap the switch that should control this ' + label(e) + '.'); }, 'ws-b wide')); return box;
  }
  function paintPanel() {
    if (!doc) return; const e = doc.ents[sel], kids = []; panel.dataset.for = e ? 'thing' : 'level';
    const close = button('✕', () => { panel.classList.remove('open'); sel = -1; }, 'ws-x ws-close'); close.setAttribute('aria-label', 'Close panel');
    if (e) {
      const n = label(e); kids.push(el('h2', '', n[0].toUpperCase() + n.slice(1)), el('div', 'ws-status'), ...(INSPECT[e.t] ? INSPECT[e.t](e).filter(Boolean) : []));
      if (PRODUCERS.includes(e.t) || CONSUMERS.includes(e.t)) kids.push(paintLinks(e, sel));
      const row = el('div', 'ws-rowb'); row.append(button('Duplicate', duplicate), button('🗑 Delete', () => { removeThing(sel); commit(); paintPanel(); }, 'ws-b danger')); kids.push(row); if (innerWidth < 1000 && !stroke) panel.classList.add('open'); // never slide in under a moving finger
    } else {
      kids.push(el('h2', '', 'Level settings'), el('div', 'ws-status'));
      const hint = el('textarea'); hint.rows = 3; hint.maxLength = LT.LIMITS.hint; hint.value = doc.hint; hint.placeholder = 'What should players know?'; hint.oninput = () => { doc.hint = hint.value.replace(/\s+/g, ' '); }; hint.onchange = commit; const hf = el('label', 'ws-field'); hf.append(el('span', 'ws-lab', 'Hint'), hint); kids.push(hf);
      kids.push(slide('Star time', clamp(doc.par, 10, 300), 10, 300, 5, fmtTime, v => { doc.par = v; }));
      const looks = el('div', 'ws-looks'); looks.setAttribute('role', 'group'); looks.setAttribute('aria-label', 'Look'); for (const [s, r, name] of THEMES) { const on = doc.theme.s === s && doc.theme.r === r, b = button('', () => { doc.theme = { s, r }; dress(s); commit(); paintPalette(); paintPanel(); }, on ? 'on' : ''), im = themeArt({ s, r }); b.title = name; b.setAttribute('aria-label', name); b.setAttribute('aria-pressed', String(on)); if (im) b.style.backgroundImage = 'linear-gradient(' + (s === 1 ? ['#0000,#0000', '#08204b88,#08204b88', '#3f1b0988,#3f1b0988'][r] : '#0000,#0000') + '),url("' + im.src + '")'; b.append(el('span', '', name)); looks.append(b); }
      const lf = el('div', 'ws-field'); lf.append(el('span', 'ws-lab', 'Look'), looks); kids.push(lf);
      kids.push(flag('Lights out: only glowing things can be seen', !!doc.dark, v => { if (v) doc.dark = .85; else delete doc.dark; }), flag('Show connections', showLinks, v => { showLinks = v; }));
    }
    panel.replaceChildren(close, ...kids); paintPanelStatus(); paintTip();
  }
  function paintPanelStatus() {
    const box = panel.querySelector('.ws-status'); if (!box) return; const list = sel >= 0 ? issues.filter(i => i.ref && i.ref.ent === sel) : issues; box.replaceChildren();
    if (sel < 0 && !issues.some(i => i.level !== 'tip')) box.append(el('p', 'ws-good', isCleared(doc) ? '✓ You have cleared this level.' : 'Looks good. Press Test to try it!'));
    for (const i of list.slice(0, 6)) { const b = button((i.level === 'tip' ? '💡 ' : '⚠ ') + i.text, () => { if (!i.ref) return; if (i.ref.ent !== undefined) { sel = i.ref.ent; focusOn(center(doc.ents[sel])); paintPanel(); } else focusOn({ x: i.ref.x, y: i.ref.y }); }, 'ws-issue ' + i.level); b.disabled = !i.ref || sel >= 0; box.append(b); }
    if (list.length > 6) box.append(el('p', 'ws-dim', 'and ' + (list.length - 6) + ' more'));
  }
  function duplicate() {
    const e = copy(doc.ents[sel]); if (doc.ents.length >= LT.LIMITS.ents) return toast('That is the most objects one level can hold (120).'); if (PRODUCERS.includes(e.t)) e.id = freeId();
    for (const dx of [1, -1]) { const c = copy(e); if (['a', 'b'].every(k => e[k] && e[k].x !== undefined)) { c.a.x += dx; c.b.x += dx; if (LT.entityOk(c)) { doc.ents.push(c); break; } } else if (move(c, '', dx * wOf(e), 0, e)) { doc.ents.push(c); break; } }
    sel = doc.ents.length - 1; stale = true; commit(); paintPanel();
  }

  /* ---------------- view ---------------- */
  // On phones the open drawer covers part of the room, so the room moves over to stay whole.
  function area() { const r = stageEl.getBoundingClientRect(), cover = innerWidth < 1000 && innerWidth > 650 && panel.classList.contains('open') ? panel.offsetWidth : 0; return { left: r.left, top: r.top, width: r.width - cover, height: r.height }; }
  new MutationObserver(() => { if (doc && !stroke) layout(); }).observe(panel, { attributes: true, attributeFilter: ['class'] });
  function layout() {
    const r = area(); if (r.width <= 0) return; const s = Math.min((r.width - 12) / W, (r.height - 12) / H); view.fit = s; const k = s * view.z, w = W * k, h = H * k;
    const lim = (size, box) => Math.max(0, (size - box) / 2 + 30); if (view.z <= 1.001) view.x = view.y = 0; view.x = clamp(view.x, -lim(w, r.width), lim(w, r.width)); view.y = clamp(view.y, -lim(h, r.height), lim(h, r.height));
    if (cv.width !== W * DPR) { cv.width = W * DPR; cv.height = H * DPR; } cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.style.transform = `translate(${(r.width - w) / 2 + view.x}px,${(r.height - h) / 2 + view.y}px)`; bZoom.classList.toggle('on', view.z > 1.05);
  }
  function focusOn(p) { if (view.z > 1.05) { const k = view.fit * view.z; view.x = (W / 2 - p.x * T) * k; view.y = (H / 2 - p.y * T) * k; layout(); } }
  function zoomAt(z, cx, cy) { const r = area(), nz = clamp(z, 1, 4), k = nz / view.z, ox = cx - r.left - r.width / 2, oy = cy - r.top - r.height / 2; view.x = ox - (ox - view.x) * k; view.y = oy - (oy - view.y) * k; view.z = nz; layout(); }
  const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 32, y: (e.clientY - r.top) / r.height * 20 }; };
  const reach = () => clamp(14 / (T * view.fit * view.z), .3, .9); // handles keep a finger-sized target when zoomed out
  function handles(e) {
    if (!e) return []; const out = [], add = (kind, key, x, y) => out.push({ kind, key, x, y });
    if (sizable(e)) for (const p of parts(e)) add('size', p.key, p.x + p.w, sizable(e) === 'w' ? p.y + .2 : e.t === 'fan' ? p.y : p.y + p.h);
    if (e.t === 'cannon') add('aim', '', e.x + .5 + (e.vx || 0) / 200, e.y + .5 + (e.vy ?? -650) / 200);
    if (PRODUCERS.includes(e.t)) add('link', '', e.x + 1.15, e.y - .15); return out;
  }

  /* ---------------- pointer ---------------- */
  const fingers = new Map(); let pinch = null;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    if (!doc) return; e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); Audio.init(); Audio.resume(); try { cv.setPointerCapture(e.pointerId); } catch (x) { }
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { cancelStroke(); const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: view.z, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return; } if (fingers.size > 2 || stroke) return;
    const p = at(e), x = Math.floor(p.x), y = Math.floor(p.y); hover = p; if (e.button === 1 || (e.button === 0 && e.altKey)) { stroke = { kind: 'pan', cx: e.clientX, cy: e.clientY }; return; }
    const it = ITEMS[e.button === 2 ? '' : tool], erase = tool === 'erase' || e.button === 2; stroke = { kind: '', id: e.pointerId, x0: x, y0: y, x, y, before: base };
    if (it && it.c) { if ('FWfw'.includes(it.c)) { stroke.kind = 'piece'; stroke.c = it.c; if (!placePiece(it.c, x, y)) toast('Something else is standing there.'); } else { stroke.c = it.c; stroke.kind = 'rb*'.includes(it.c) ? 'paint' : brush; if (stroke.kind === 'fill') { fill(x, y, it.c); stroke.kind = 'done'; } else if (stroke.kind === 'paint') paintCell(x, y, it.c); } return; }
    if (erase) { const h = hit(p.x, p.y, 0); if (h) { removeThing(h.i); stroke.kind = 'rub'; } else if ('FWfw'.includes(cell(x, y) || '?')) { toast('Every level needs both heroes and both doors. Move them with the hand tool.'); stroke.kind = 'done'; } else { stroke.kind = brush === 'rect' ? 'rect' : 'paint'; stroke.c = '.'; if (stroke.kind === 'paint') paintCell(x, y, '.'); } paintPanel(); return; }
    if (it) { const i = addThing(it, x, y); if (i >= 0) { Audio.button(); sel = i; if (!e.shiftKey) tool = 'select'; stroke.kind = 'move'; stroke.key = ''; stroke.from = copy(doc.ents[i]); stroke.new = true; markTools(); paintPanel(); } else stroke = null; return; }
    if (tool === 'link') { const h = hit(p.x, p.y, .25); if (armed >= 0 && h && h.i !== armed) { if (toggleLink(armed, h.i)) sel = armed; armed = -1; stroke.kind = 'done'; paintPanel(); return; } if (h && (PRODUCERS.includes(doc.ents[h.i].t) || CONSUMERS.includes(doc.ents[h.i].t))) { armed = h.i; stroke.kind = 'link'; } else { armed = -1; stroke.kind = 'done'; if (h) toast('A ' + label(doc.ents[h.i]) + ' does not use switches.'); } paintTip(); return; }
    // hand tool: handles first, then the destination outline, then whatever is under the pointer
    const cur = doc.ents[sel], g = handles(cur).find(q => Math.hypot(q.x - p.x, q.y - p.y) < reach());
    if (g) { if (g.kind === 'link') { armed = sel; stroke.kind = 'link'; stroke.back = true; } else { stroke.kind = g.kind; stroke.key = g.key; } return; }
    if (cur && cur.to) { const b = { x: cur.to.x, y: cur.to.y, w: wOf(cur), h: hOf(cur) > 1 ? hOf(cur) : .7 }, own = hit(p.x, p.y); if (p.x >= b.x - .1 && p.x <= b.x + b.w + .1 && p.y >= b.y - .15 && p.y <= b.y + b.h + .1 && !(own && own.i === sel)) { stroke.kind = 'move'; stroke.key = 'to'; stroke.from = copy(cur); return; } }
    const h = hit(p.x, p.y), piece = occupied(x, y);
    if (h && !(piece && h.a >= 50)) { sel = h.i; stroke.kind = 'move'; stroke.key = h.key; stroke.from = copy(doc.ents[h.i]); paintPanel(); return; }
    if (piece) { stroke.kind = 'piece'; stroke.c = piece; for (let yy = 0; yy < 20; yy++) { const i = doc.map[yy].indexOf(piece); if (i >= 0) { stroke.ox = x - i; stroke.oy = y - yy; } } sel = -1; paintPanel(); return; }
    if ('rb*'.includes(cell(x, y) || '?')) { stroke.kind = 'gem'; stroke.c = cell(x, y); sel = -1; paintPanel(); return; }
    if (view.z > 1.05) { stroke.kind = 'pan'; stroke.cx = e.clientX; stroke.cy = e.clientY; } else stroke.kind = 'done'; if (sel >= 0) { sel = -1; if (innerWidth < 1000) panel.classList.remove('open'); paintPanel(); }
  });
  cv.addEventListener('pointermove', e => {
    if (!doc) return; const p = at(e); hover = p; if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && fingers.size >= 2) { const [a, b] = [...fingers.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; view.x += mx - pinch.x; view.y += my - pinch.y; pinch.x = mx; pinch.y = my; zoomAt(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, mx, my); return; }
    if (!stroke) return; const x = Math.floor(p.x), y = Math.floor(p.y), cur = doc.ents[sel];
    if (stroke.kind === 'pan') { view.x += e.clientX - stroke.cx; view.y += e.clientY - stroke.cy; stroke.cx = e.clientX; stroke.cy = e.clientY; layout(); return; }
    if (stroke.kind === 'paint' && (x !== stroke.x || y !== stroke.y)) { const n = Math.max(Math.abs(x - stroke.x), Math.abs(y - stroke.y)); for (let i = 1; i <= n; i++) paintCell(Math.round(stroke.x + (x - stroke.x) * i / n), Math.round(stroke.y + (y - stroke.y) * i / n), stroke.c); }
    if (stroke.kind === 'rub') { const h = hit(p.x, p.y, 0); if (h) removeThing(h.i); }
    if (stroke.kind === 'move' && cur) move(cur, stroke.key, x - stroke.x0, y - stroke.y0, stroke.from);
    if (stroke.kind === 'size' && cur) resize(cur, stroke.key, p.x, p.y);
    if (stroke.kind === 'aim' && cur) { cur.vx = clamp(Math.round((p.x - cur.x - .5) * 20) * 10, -1400, 1400) || 0; cur.vy = clamp(Math.round((p.y - cur.y - .5) * 20) * 10, -1500, 600) || 0; stale = true; }
    if (stroke.kind === 'piece' && (x !== stroke.x || y !== stroke.y)) placePiece(stroke.c, x - (stroke.ox || 0), y - (stroke.oy || 0));
    if (stroke.kind === 'gem' && (x !== stroke.x || y !== stroke.y) && inside(x, y) && cell(x, y) === '.' && !occupied(x, y)) { const o = stroke.at || [stroke.x0, stroke.y0]; put(o[0], o[1], '.'); put(x, y, stroke.c); stroke.at = [x, y]; stale = true; }
    stroke.x = x; stroke.y = y;
  });
  function lift(e) {
    fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null; if (!stroke || !doc || (stroke.id !== undefined && stroke.id !== e.pointerId)) return; const s = stroke; stroke = null;
    if (s.kind === 'rect') for (let y = Math.min(s.y0, s.y); y <= Math.max(s.y0, s.y); y++) for (let x = Math.min(s.x0, s.x); x <= Math.max(s.x0, s.x); x++) { paintCell(x, y, s.c); if (s.c === '.') for (let h; (h = hit(x + .5, y + .5, 0)) && h.a < 50;) removeThing(h.i); }
    if (s.kind === 'link') { const p = at(e), h = hit(p.x, p.y, .3); if (h && h.i !== armed) { const from = armed; if (toggleLink(armed, h.i)) sel = from; armed = -1; } else if (s.back) armed = -1; if (s.back && armed < 0) markTools(); paintTip(); }
    commit(); if (sel >= 0 || s.kind === 'link') paintPanel();
  }
  function cancelStroke() { if (!stroke) return; stroke = null; armed = -1; const s = JSON.parse(base); delete doc.dark; Object.assign(doc, s); if (sel >= doc.ents.length) sel = -1; stale = true; paintPanel(); }
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', e => { fingers.delete(e.pointerId); pinch = null; cancelStroke(); }); cv.addEventListener('pointerleave', () => { if (!stroke) hover = null; });
  stageEl.addEventListener('wheel', e => { e.preventDefault(); zoomAt(view.z * Math.exp(-e.deltaY * .0016), e.clientX, e.clientY); }, { passive: false });
  addEventListener('resize', () => { if (doc) layout(); });

  /* ---------------- drawing ---------------- */
  const HUES = ['#ffd76b', '#7fe3ff', '#ff9fd0', '#a6f58a', '#ffb07a', '#c3b0ff', '#7ff0c8', '#ff8f8f'], colorOf = i => { const list = doc.ents.map((e, n) => n).filter(n => PRODUCERS.includes(doc.ents[n].t)); const k = list.indexOf(i); return k < 0 ? '#cfe0ea' : HUES[k % HUES.length]; };
  function rebuild() { stale = false; try { const l = build({ ...doc, dark: 0 }); l.updateFrost(); l.traceBeams(); l.particles = []; level = l; Render.bgCache = null; Render.bgLevel = -1; } catch (e) { console.error(e); } }
  function draw(dt) {
    if (stale) rebuild(); if (!level) return; if (paletteFor.endsWith('true') && !Art.pending) paintPalette();
    const g = cv.getContext('2d'), main = ctx, was = Game.solo; level.animate(dt); linkClock += dt; ctx = g; Game.solo = false; try { Render.frame(level, dt); } finally { ctx = main; Game.solo = was; }
    g.save(); g.setTransform(DPR * T, 0, 0, DPR * T, 0, 0); const px1 = 1 / (T * view.fit * view.z), cur = doc.ents[sel]; // everything below is in tile units
    if (tool !== 'select' || stroke) { g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = px1; g.beginPath(); for (let x = 1; x < 32; x++) { g.moveTo(x, 1); g.lineTo(x, 19); } for (let y = 1; y < 20; y++) { g.moveTo(1, y); g.lineTo(31, y); } g.stroke(); }
    doc.ents.forEach((e, i) => { // where movers go
      if (!e.to) return; const on = i === sel, a = parts(e)[0], b = { x: e.to.x, y: e.to.y }; g.globalAlpha = on ? 1 : .4; g.strokeStyle = '#ffe9a8'; g.lineWidth = px1 * (on ? 2 : 1.4); g.setLineDash([.18, .14]); g.beginPath(); g.moveTo(a.x + a.w / 2, a.y + a.h / 2); g.lineTo(b.x + a.w / 2, b.y + a.h / 2); g.stroke(); g.beginPath(); g.roundRect(b.x + .03, b.y + .02, a.w - .06, a.h, .08); g.stroke(); if (on) { g.fillStyle = '#ffe9a833'; g.fill(); } g.setLineDash([]);
    });
    if (showLinks || tool === 'link' || sel >= 0) doc.ents.forEach((c, ci) => { if (!CONSUMERS.includes(c.t) || !c.id) return; const ids = links.ids(c.id), q = center(c); doc.ents.forEach((p, pi) => { if (!PRODUCERS.includes(p.t) || !ids.includes(p.id)) return; const on = pi === sel || ci === sel || tool === 'link'; if (!on && !showLinks) return; wire(g, center(p), q, colorOf(pi), on ? 1 : .38, px1); }); });
    if (armed >= 0 && doc.ents[armed] && hover) wire(g, center(doc.ents[armed]), hover, '#ffffff', .95, px1);
    if (tool === 'link') doc.ents.forEach((e, i) => { const s = PRODUCERS.includes(e.t), m = CONSUMERS.includes(e.t); if (!s && !m) return; const a = doc.ents[armed], fits = !a || (PRODUCERS.includes(a.t) ? m : s); for (const p of parts(e)) { g.globalAlpha = i === armed ? 1 : fits ? .85 : .2; g.strokeStyle = s ? colorOf(i) : '#e8f4ff'; g.lineWidth = px1 * 2; g.beginPath(); g.roundRect(p.x - .08, p.y - .08, p.w + .16, Math.max(p.h, .5) + .16, .14); g.stroke(); } });
    if (cur && (cur.t === 'cannon' || cur.t === 'spring')) { let x = cur.x + .5, y = cur.y + (cur.t === 'cannon' ? .5 : .2), vx = (cur.vx || 0) / T, vy = (cur.t === 'cannon' ? cur.vy ?? -650 : -(cur.power || SPRING_V)) / T; g.globalAlpha = .9; g.fillStyle = '#fff3c4'; for (let n = 0; n < 150; n++) { vy = Math.min(MAX_FALL / T, vy + GRAV / T / 60); x += vx / 60; y += vy / 60; if (level.solid(Math.floor(x), Math.floor(y))) break; if (n % 5 === 4) { g.beginPath(); g.arc(x, y, .07, 0, 7); g.fill(); } } }
    for (const i of issues) if (i.level === 'fix' && i.ref) { const q = i.ref.ent !== undefined ? doc.ents[i.ref.ent] && parts(doc.ents[i.ref.ent])[0] : { x: i.ref.x, y: i.ref.y - 1, w: 1 }; if (q) { g.globalAlpha = 1; g.font = '.62px sans-serif'; g.textAlign = 'center'; g.fillText('⚠️', q.x + q.w / 2, q.y - .12); } }
    if (cur) {
      g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = px1 * 2; for (const p of parts(cur)) { g.beginPath(); g.roundRect(p.x - .06, p.y - .06, p.w + .12, p.h + .12, .12); g.stroke(); }
      for (const h of handles(cur)) { const r = clamp(8 * px1, .16, .42); if (h.kind === 'aim') { g.lineWidth = px1 * 2.5; g.strokeStyle = '#ffd76b'; g.beginPath(); g.moveTo(cur.x + .5, cur.y + .5); g.lineTo(h.x, h.y); g.stroke(); } g.beginPath(); g.arc(h.x, h.y, r, 0, 7); g.fillStyle = h.kind === 'size' ? '#fff' : '#ffd76b'; g.fill(); g.lineWidth = px1 * 1.5; g.strokeStyle = '#0a1d29'; g.stroke(); if (h.kind === 'link') { g.fillStyle = '#0a1d29'; g.font = 'bold ' + r * 1.5 + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+', h.x, h.y + r * .06); g.textBaseline = 'alphabetic'; } }
    }
    const it = ITEMS[tool], hx = hover && Math.floor(hover.x), hy = hover && Math.floor(hover.y);
    if (stroke && stroke.kind === 'rect') { g.globalAlpha = .9; g.fillStyle = stroke.c === '.' ? '#ff9a7a44' : '#ffffff44'; g.strokeStyle = '#fff'; g.lineWidth = px1 * 2; const x = Math.min(stroke.x0, stroke.x), y = Math.min(stroke.y0, stroke.y), w = Math.abs(stroke.x - stroke.x0) + 1, h = Math.abs(stroke.y - stroke.y0) + 1; g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); }
    else if (hover && !stroke && (it || tool === 'erase') && inside(hx, hy)) { g.globalAlpha = .85; g.strokeStyle = tool === 'erase' ? '#ff9a7a' : '#fff'; g.lineWidth = px1 * 1.6; const box = it && !it.c ? parts(it.make(hx, hy)) : it && 'fw'.includes(it.c) ? [{ x: hx, y: hy - 1, w: 2, h: 2 }] : [{ x: hx, y: hy, w: 1, h: 1 }]; for (const p of box) g.strokeRect(p.x, p.y, p.w, Math.max(p.h, .3)); }
    g.restore();
  }
  function wire(g, a, b, color, alpha, px1) { const my = Math.min(a.y, b.y) - 1.2; g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = px1 * (alpha > .5 ? 2.6 : 1.8); g.setLineDash([.28, .2]); g.lineDashOffset = motionPreference.matches ? 0 : -linkClock * .8; g.beginPath(); g.moveTo(a.x, a.y); g.bezierCurveTo(a.x, my, b.x, my, b.x, b.y); g.stroke(); g.setLineDash([]); g.fillStyle = color; g.beginPath(); g.arc(b.x, b.y, .14, 0, 7); g.fill(); }

  /* ---------------- screens ---------------- */
  // Wearing the level's season loads its stonework and keeps previews true to the real thing.
  let homeSeason = 0; const dress = s => { if (!homeSeason) homeSeason = Game.season; if (Game.season !== s) { Game.setSeason(s); setTimeout(() => { paletteFor = ''; if (doc && !editor.hidden) { paintPalette(); stale = true; } }, 900); } };
  function show() { root.hidden = false; Game.state = 'workshop'; Game.paused = false; Game.level = null; Input.down = {}; Input.flush(); UI.hideAll(); $('hud').style.display = 'none'; $('touch').classList.remove('playing'); }
  function hide() { root.hidden = true; if (!sheet.hidden) closeModal(); }
  function closeEditor() { if (doc) flush(); doc = null; level = null; editor.hidden = true; }
  function open() { if (CustomRun.blocked()) return; CustomRun.stop(); show(); if (doc) showEditor(); else showHome(); }
  function leave() { closeEditor(); hide(); if (homeSeason && Game.season !== homeSeason) Game.setSeason(homeSeason); homeSeason = 0; Render.bgCache = null; Render.bgLevel = -1; Menu.backToTitle(); }
  function showHome() {
    show(); editor.hidden = true; home.hidden = false; const mine = library(), head = el('header', 'ws-homehead'); head.append(el('h1', '', 'Level Workshop'), button('How it works', () => coach()), button('◀ Title', leave));
    const start = el('div', 'ws-grid starts'); for (const t of TEMPLATES) { const b = button('', () => edit({ ...copy(t), name: t.name === 'Empty room' ? 'My level' : t.name })), tx = el('span'); b.className = 'ws-start'; tx.append(el('b', '', t.name), el('small', '', t.blurb)); b.append(thumb(t), tx); start.append(b); }
    const more = el('div', 'ws-more'); more.append(button('🎨 Remix a campaign level', remix, 'ws-b big'), button('📋 Paste a level code', paste, 'ws-b big'));
    const list = el('div', 'ws-grid mine'); for (const d of mine) { const c = el('article', 'ws-lvl'), info = el('div', 'ws-lvlinfo'), row = el('div', 'ws-rowb'); info.append(el('b', '', d.name), el('small', '', isCleared(d) ? '✓ Cleared' + (d.best ? ' in ' + fmtTime(d.best) : '') : 'Not cleared yet')); const more = button('⋯', () => options(d), 'ws-b'); more.setAttribute('aria-label', 'More options for ' + d.name); row.append(button('Edit', () => edit(d, true), 'ws-b main'), button('▶ Play', () => play(d, showHome, true)), more); const t = button('', () => edit(d, true), 'ws-thumbb'); t.setAttribute('aria-label', 'Edit ' + d.name); t.append(thumb(d)); c.append(t, info, row); list.append(c); }
    home.replaceChildren(head, el('h2', '', 'Start something new'), start, more, el('h2', '', 'My levels' + (mine.length ? ' (' + mine.length + ')' : '')), mine.length ? list : el('p', 'ws-dim', 'Levels you make are kept here on this device. Share one as a code to send it to a friend.'));
    home.scrollTop = 0; (list.querySelector('button') || start.querySelector('button')).focus({ preventScroll: true });
  }
  function options(d) {
    const body = el('div', 'ws-stack'); body.append(thumb(d)); modal(d.name, body, [button('Share', () => share(d)), button('Make a copy', () => { const c = { ...copy(d), id: newDocId(), name: (d.name + ' copy').slice(0, LT.LIMITS.name) }; if (keep(c)) { closeModal(); showHome(); } }), button('🗑 Delete', () => modal('Delete this level?', el('p', '', '“' + d.name + '” will be gone for good. Share it as a code first if you might want it back.'), [button('Keep it', closeModal, 'ws-b main'), button('Delete', () => { const w = shelf(); w.levels = w.levels.filter(x => !x || x.id !== d.id); store(); closeModal(); showHome(); }, 'ws-b danger')]), 'ws-b danger')]);
  }
  function edit(raw, existing) {
    const r = LT.sanitize(raw); if (!r.ok) { toast('That level cannot be opened: ' + r.error + '.'); return false; }
    doc = Object.assign(r.level, { id: existing ? raw.id : newDocId(), clear: raw.clear || '', best: raw.best || 0 }); undo = []; redo = []; base = snap(); sel = -1; armed = -1; tool = 'select'; view.z = 1; view.x = view.y = 0; issues = LT.lint(doc); showEditor(); if (!shelf().seen) coach(); return true;
  }
  function showEditor() { show(); dress(doc.theme.s); home.hidden = true; editor.hidden = false; stale = true; paletteFor = ''; paintPalette(); paintBar(); paintPanel(); layout(); }
  function coach() {
    const steps = [['✏️', 'Paint', 'Pick a block on the left and drag in the room.'], ['🎯', 'Place', 'Add switches, lifts, springs and more. Tap one to change it.'], ['🔗', 'Connect', 'Drag from a switch to the machine it should control.'], ['▶', 'Test', 'Play it right away. Clear it yourself to earn the ✓ badge.']], box = el('ol', 'ws-coach'); for (const [i, t, s] of steps) { const li = el('li'); li.append(el('i', '', i), el('b', '', t), el('span', '', s)); box.append(li); }
    modal('Build your own temple', box, [button('Let’s build', () => { shelf().seen = true; Save.save(); closeModal(); }, 'ws-b main')]);
  }
  function remix() {
    let season = 1; const body = el('div', 'ws-stack'), tabs = el('div', 'ws-seg'), grid = el('div', 'ws-pick');
    const paint = () => {
      tabs.replaceChildren(...[1, 2, 3].filter(s => Game.seasonPack(s) && Game.seasonPack(s).length).map(s => { const b = button('Season ' + s, () => { season = s; paint(); }, s === season ? 'on' : ''); return b; }));
      grid.replaceChildren(...Game.seasonPack(season).map((d, i) => { const b = button('', () => { const r = LT.sanitize({ ...copy(d), theme: LT.themeOf(season, i) }); if (!r.ok) return toast('This room uses parts the Workshop does not have yet.'); closeModal(); edit({ ...r.level, name: (d.name + ' remix').slice(0, LT.LIMITS.name) }); }, 'ws-start small'); b.append(el('b', '', (i + 1) + '. ' + d.name)); return b; }));
    }; paint(); body.append(el('p', '', 'Open any room from the game and change whatever you like. The original stays as it is.'), tabs, grid); modal('Remix a campaign level', body);
  }
  function paste() {
    const body = el('div', 'ws-stack'), t = el('textarea'), msg = el('p', 'ws-bad'); t.rows = 5; t.placeholder = 'WF1d…'; t.setAttribute('aria-label', 'Level code or link'); t.maxLength = LT.LIMITS.code * 2; msg.setAttribute('role', 'alert'); body.append(el('p', '', 'Paste a level code or link from a friend.'), t, msg);
    modal('Paste a level code', body, [button('Open level', async () => { const r = await LT.decode(t.value); if (r.ok) offer(r); else msg.textContent = 'That code did not work: ' + r.error + '.'; }, 'ws-b main')]);
  }
  function offer(r) { // someone else's level: nothing runs until the player chooses
    const d = r.level, body = el('div', 'ws-stack'); body.append(thumb(d), el('p', r.cleared ? 'ws-good' : 'ws-dim', r.cleared ? '✓ Its author has cleared this level.' : 'Its author has not cleared this level yet, so it might be impossible.')); if (d.hint) body.append(el('p', '', d.hint));
    const mine = () => ({ ...copy(d), id: newDocId() }); modal(d.name, body, [button('▶ Play', () => { closeModal(); play(d, showHome, false); }, 'ws-b main'), button('Save to my levels', () => { if (keep(mine())) { closeModal(); showHome(); toast('Saved to your levels.'); } }), button('Edit a copy', () => { closeModal(); edit(d); })]);
  }
  async function receive(code) { if (CustomRun.blocked()) return; if (Arcade.session) Arcade.close(); CustomRun.stop(); closeEditor(); showHome(); const r = await LT.decode(code); if (r.ok) offer(r); else modal('That level link did not work', el('p', '', 'Sorry, ' + r.error + '. Ask your friend to send it again.'), [button('OK', closeModal, 'ws-b main')]); }
  async function share(d) {
    const stop = LT.lint(d).find(i => i.level === 'stop'); if (stop) return toast(stop.text); const done = isCleared(d), code = await LT.encode(d, done), web = /^https?:$/.test(location.protocol), url = location.href.split('#')[0].split('?')[0] + '#level=' + code, body = el('div', 'ws-stack');
    body.append(el('p', done ? 'ws-good' : 'ws-warn', done ? '✓ You cleared it, so friends will see the ✓ badge.' : 'Clear it yourself in a test to add the ✓ badge. You can still share it now.'));
    const row = el('div', 'ws-share'), left = el('div', 'ws-stack'), ta = el('textarea'); ta.readOnly = true; ta.rows = 4; ta.value = code; ta.setAttribute('aria-label', 'Level code'); ta.onfocus = () => ta.select(); left.append(ta); row.append(left);
    if (web && url.length < 1900 && typeof qrcode === 'function') { try { const q = qrcode(0, 'L'); q.addData(url); q.make(); const n = q.getModuleCount(), c = el('canvas', 'ws-qr'), k = 4, m = 4; c.width = c.height = (n + m * 2) * k; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#071420'; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + m) * k, (y + m) * k, k, k); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'QR code that opens this level'); row.append(c); } catch (e) { } }
    left.append(el('p', 'ws-dim', web ? 'Friends can open the link, scan the picture, or paste the code in their Workshop.' : 'Friends can paste this code in their Workshop. Links and QR codes work once the game is on a website.')); body.append(row);
    const say = async (text, ok) => toast(await CustomRun.copy(text) ? ok : 'Copying is blocked here. Select the code and copy it yourself.'); const buttons = [button('Copy code', () => say(code, 'Code copied.'), web ? 'ws-b' : 'ws-b main')]; if (web) buttons.unshift(button('Copy link', () => say(url, 'Link copied.'), 'ws-b main')); if (web && navigator.share) buttons.push(button('Send…', () => navigator.share({ title: d.name, url }).catch(() => { }))); modal('Share “' + d.name + '”', body, buttons);
  }

  /* ---------------- playing ---------------- */
  function play(d, back, own) {
    if (back !== showEditor) closeEditor(); hide(); const go = CustomRun.start({
      def: d, theme: d.theme, solo, name: d.name, back: back === showEditor ? 'Editor' : 'Workshop', onBack: () => { CustomRun.stop(); show(); back(); },
      onWin(res) {
        Bus.emit('workshop:clear', { own: !!own });
        let first = false; if (own && !res.assisted) { first = !isCleared(d); d.clear = playKey(d); d.best = first || !d.best ? res.time : Math.min(d.best, res.time); keep(d); }
        const buttons = [{ label: '↻ Again', act: () => CustomRun.retry() }]; if (own) buttons.push({ label: 'Share', act: () => { CustomRun.leave(); share(d); } }); buttons.push({ label: back === showEditor ? 'Keep building' : 'Workshop', main: true, act: () => CustomRun.leave() });
        return { title: own && first ? 'It works! You cleared it' : 'Level cleared!', sub: d.name, stars: res.stars, lines: [['Time', fmtTime(res.time)], ['Star time', fmtTime(res.par)], ['Crystals', res.got + '/' + res.total], ['Deaths', String(res.deaths)]], note: own && res.assisted ? 'Cleared with assist. Clear it without assist to earn the ✓ badge.' : own && first ? 'Your level now carries the ✓ badge until you change the room.' : own && res.time > res.par ? 'Tip: your star time is faster than you just were.' : '', buttons };
      }
    }); if (!go) { show(); back(); }
  }
  function test() { const stop = issues.find(i => i.level === 'stop'); if (stop) return toast(stop.text); flush(); play(doc, showEditor, true); }

  /* ---------------- keys ---------------- */
  addEventListener('keydown', e => {
    if (Game.state !== 'workshop') return; const typing = e.target instanceof Element && e.target.closest('input:not([type=range]):not([type=checkbox]),textarea'), k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey;
    // The game's own key handler must not swallow arrows, Space or Tab while somebody is typing here.
    e.stopImmediatePropagation(); Input.down = {}; if (k === 'escape') { e.preventDefault(); if (!sheet.hidden) closeModal(); else if (typing) e.target.blur(); else if (doc) { if (tool !== 'select' || armed >= 0) setTool('select'); else if (sel >= 0) { sel = -1; paintPanel(); } } else leave(); return; }
    if (!sheet.hidden && k === 'tab') { const f = [...sheet.querySelectorAll('button:not(:disabled),input,textarea')], i = f.indexOf(document.activeElement); if ((e.shiftKey && i <= 0) || (!e.shiftKey && i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } return; }
    if (typing || !doc || !sheet.hidden) return; if (cmd && k === 'z') { e.preventDefault(); e.shiftKey ? travel(redo, undo) : travel(undo, redo); return; } if (cmd && k === 'y') { e.preventDefault(); travel(redo, undo); return; } if (cmd && k === 'd' && sel >= 0) { e.preventDefault(); duplicate(); return; } if (cmd) return;
    if ((k === 'delete' || k === 'backspace') && sel >= 0) { e.preventDefault(); removeThing(sel); commit(); paintPanel(); return; }
    const step = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]; if (step && sel >= 0 && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); const c = doc.ents[sel], f = copy(c); if (f.a && f.b && typeof f.a === 'object') { move(c, 'a', ...step, f); move(c, 'b', ...step, copy(c)); } else move(c, '', ...step, f); commit(); return; }
    const quick = { v: 'select', c: 'link', e: 'erase', '1': 't#', '2': 'tL', '3': 't~', '4': 'tG' }[k]; if (quick) setTool(quick); else if (k === 'b') { brush = 'paint'; markTools(); } else if (k === 'r') { brush = 'rect'; markTools(); } else if (k === 'f') { brush = 'fill'; markTools(); } else if (k === 't') { e.preventDefault(); test(); }
  }, true);
  addEventListener('keyup', e => { if (Game.state === 'workshop') e.stopImmediatePropagation(); }, true);
  addEventListener('pagehide', () => { if (doc) flush(); });
  const loop = Game.loop;
  Game.loop = function (now) {
    if (this.state !== 'workshop') return loop.call(this, now); const dt = Math.min(.1, (now - this.last) / 1000); this.last = now; Input.flush(); if (doc && !editor.hidden && !document.hidden) draw(dt); requestAnimationFrame(t => this.loop(t));
  };
  // Links are only looked at after the game has booted, and only ever open a preview card.
  function fromUrl() { const m = /^#level=(.+)$/.exec(location.hash); if (!m) return; const code = m[1]; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; } receive(code); }
  addEventListener('hashchange', fromUrl); addEventListener('load', () => setTimeout(fromUrl, 60));
  Menu.titleButton('btnWorkshop', '🛠 Workshop', open);
  return { open, edit, receive, play, test, TEMPLATES, PALETTE, library, isCleared, get doc() { return doc; }, get sel() { return sel; }, get level() { return level; }, get issues() { return issues; } };
})();
window.Workshop = Workshop;
