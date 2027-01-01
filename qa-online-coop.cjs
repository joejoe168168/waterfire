'use strict';
/* =========================================================================
   qa-online-coop.cjs — Pure-Node 2-Phone & TV-Remote Sync Verifier
   Simulates two independent phone instances connected over a 35ms network
   link, verifying room join, QR generation, hero swap, pings, TV 2-pad mode,
   and full co-op level completion on both Season 1 and Season 3!
   ========================================================================= */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = __dirname;
const html = fs.readFileSync(path.join(dir, 'ember-tide.html'), 'utf8');
const s2Src = fs.readFileSync(path.join(dir, 'season2-levels.js'), 'utf8');
const s3Src = fs.readFileSync(path.join(dir, 'season3-levels.js'), 'utf8');
const qrSrc = fs.readFileSync(path.join(dir, 'vendor', 'qrcode.js'), 'utf8');
const netSrc = fs.readFileSync(path.join(dir, 'online-coop.js'), 'utf8');

const mConst = html.indexOf('const T = 36');
const mConstEnd = html.indexOf('const $ = id');
const mPhys = html.indexOf('/* ------------------------- physics constants');
const mInput = html.indexOf('/* ------------------------- input');
const mLevel = html.indexOf('/* ------------------------- level runtime');
const mRender = html.indexOf('/* ------------------------- rendering');
const mLevels = html.indexOf('const LEVELS = [');
const mLevelsEnd = html.indexOf('/* -------------------------', mLevels + 10);
const carryCode = fs.readFileSync(path.join(dir, 'player-experience.js'), 'utf8').match(/const carryPlatform[\s\S]*?^\};/m)[0];

// Simulated internet bus with configurable one-way latency (ms)
class SimNetBus {
  constructor(latencyMs = 35) {
    this.latencyMs = latencyMs;
    this.now = 1000;
    this.queue = [];
    this.channels = new Map(); // channelName -> Set<BroadcastChannelMock>
  }
  deliverDue() {
    const due = [];
    const keep = [];
    for (const item of this.queue) {
      if (item.at <= this.now) due.push(item);
      else keep.push(item);
    }
    this.queue = keep;
    for (const item of due) item.fn();
  }
  advance(ms) {
    let rem = ms;
    while (rem > 0) {
      const step = Math.min(5, rem);
      this.now += step;
      rem -= step;
      this.deliverDue();
    }
  }
  makeBroadcastChannelClass() {
    const bus = this;
    return class MockBroadcastChannel {
      constructor(name) {
        this.name = name;
        this.onmessage = null;
        if (!bus.channels.has(name)) bus.channels.set(name, new Set());
        bus.channels.get(name).add(this);
      }
      postMessage(data) {
        const copy = JSON.parse(JSON.stringify(data));
        const targets = [...(bus.channels.get(this.name) || [])].filter(c => c !== this);
        for (const t of targets) {
          bus.queue.push({
            at: bus.now + bus.latencyMs,
            fn: () => { if (t.onmessage) t.onmessage({ data: copy }); }
          });
        }
      }
      close() {
        const set = bus.channels.get(this.name);
        if (set) set.delete(this);
      }
    };
  }
}

function createPhoneInstance(bus, search = '', Peer = undefined) {
  const listeners = {};
  const listen = (k, fn) => (listeners[k] = listeners[k] || []).push(fn);
  const els = new Map();
  const makeEl = (id = '') => {
    const el = {
      id, tagName: 'DIV', textContent: '', innerHTML: '', value: '', className: '',
      disabled: false, inert: false, hidden: false, tabIndex: 0,
      dataset: {}, style: { setProperty() {} },
      children: [], parentElement: null,
      classList: {
        _s: new Set(),
        add(...cs) { cs.forEach(c => c && this._s.add(c)); },
        remove(...cs) { cs.forEach(c => this._s.delete(c)); },
        toggle(c, f) { const on = f === undefined ? !this._s.has(c) : !!f; if (on) this._s.add(c); else this._s.delete(c); return on; },
        contains(c) { return this._s.has(c); }
      },
      appendChild(ch) { ch.parentElement = this; this.children.push(ch); registerIds(ch); return ch; },
      append(...chs) { chs.forEach(c => this.appendChild(c)); },
      prepend(ch) { ch.parentElement = this; this.children.unshift(ch); registerIds(ch); return ch; },
      insertBefore(ch) { return this.appendChild(ch); },
      after(ch) { if (this.parentElement) this.parentElement.appendChild(ch); else registerIds(ch); },
      before(ch) { if (this.parentElement) this.parentElement.appendChild(ch); else registerIds(ch); },
      replaceChildren(...chs) { this.children = []; chs.forEach(c => this.appendChild(c)); },
      setAttribute() {}, getAttribute() { return ''; }, removeAttribute() {},
      addEventListener(ev, fn) { (this._l || (this._l = {}))[ev] = fn; },
      setPointerCapture() {}, focus() {},
      getBoundingClientRect() { return { left: 0, top: 0, width: 200, height: 100 }; },
      querySelector(sel) {
        if (sel === 'svg') return this.innerHTML.includes('<svg') ? makeEl() : null;
        if (sel === '.map-header') return getEl('mapHeader');
        return null;
      },
      querySelectorAll() { return []; },
      click() { if (this.onclick) this.onclick({}); }
    };
    if (id) els.set(id, el);
    return el;
  };

  function registerIds(el) {
    if (!el || typeof el !== 'object') return;
    if (el.id) els.set(el.id, el);
    if (typeof el.innerHTML === 'string') {
      const re = /id="([^"]+)"/g;
      let m;
      while ((m = re.exec(el.innerHTML)) !== null) {
        if (!els.has(m[1])) makeEl(m[1]);
      }
    }
  }

  const getEl = id => els.get(id) || makeEl(id);
  // Seed core IDs expected by Game & online-coop.js
  const stage = getEl('stage');
  const playRow = makeEl('playRow');
  playRow.appendChild(getEl('btnPlay'));
  playRow.appendChild(getEl('btnSolo'));
  stage.appendChild(playRow);
  const ovMap = getEl('ovMap');
  ovMap.appendChild(getEl('mapHeader'));
  stage.appendChild(ovMap);
  const hudRight = makeEl('hudRight');
  hudRight.appendChild(getEl('gemW'));
  hudRight.appendChild(getEl('soloBadge'));
  const pauseRow = makeEl('pauseRow');
  pauseRow.appendChild(getEl('btnResume'));
  getEl('btnWinNext');
  getEl('touch');
  getEl('lvlName');

  const ctx2d = {
    save() {}, restore() {}, beginPath() {}, arc() {}, stroke() {}, fill() {},
    roundRect() {}, fillText() {}, measureText(s) { return { width: s.length * 7 }; },
    setTransform() {}, fillRect() {}, drawImage() {}
  };
  const canvas = getEl('game');
  canvas.getContext = () => ctx2d;

  const sandbox = {
    Math, Object, Array, Set, Map, Number, String, Boolean, Error, JSON, URL, URLSearchParams,
    console,
    performance: { now: () => bus.now },
    setTimeout: (fn, ms = 0) => { bus.queue.push({ at: bus.now + Math.max(1, ms), fn }); return 1; },
    clearTimeout: () => {},
    BroadcastChannel: bus.makeBroadcastChannelClass(),
    Peer, // Left undefined this exercises BroadcastChannel + fallback cleanly without external network sockets
    navigator: { vibrate() {}, clipboard: { writeText: async () => {} } },
    matchMedia: () => ({ matches: true, addEventListener() {} }),
    addEventListener: listen,
    document: {
      readyState: 'complete',
      body: makeEl('body'),
      head: makeEl('head'),
      createElement: tag => { const e = makeEl(''); e.tagName = tag.toUpperCase(); return e; },
      getElementById: id => getEl(id),
      querySelectorAll: sel => {
        if (sel === '.overlay') return ['ovTitle', 'ovMap', 'ovWin', 'ovPause', 'ovOnline'].map(getEl);
        if (sel === '.net-mode-tab') return [
          Object.assign(makeEl(), { dataset: { mode: 'coop' } }),
          Object.assign(makeEl(), { dataset: { mode: 'tv' } })
        ];
        return [];
      },
      addEventListener: listen
    }
  };
  sandbox.window = sandbox;
  sandbox.window.location = { href: 'http://127.0.0.1:8765/index.html' + search, search };
  sandbox.$ = id => getEl(id);

  const bootCode = [
    html.slice(mConst, mConstEnd),
    'const Save = { data: { ranks:{}, times:{}, unlocked:60, s2:{ranks:{},times:{},unlocked:60}, s3:{ranks:{},times:{},unlocked:60} }, seasonData(s){ return s===3?this.data.s3:s===2?this.data.s2:this.data; }, save(){} };',
    'const Audio = { muted: false, init(){}, resume(){}, tone(){}, jump(){}, land(){}, gem(){}, lever(){}, button(){}, door(){}, die(){}, win(){}, swap(){}, spring(){}, bridge(){}, grav(){}, cannon(){}, phase(){}, click(){} };',
    'const canvas = $("game"); const ctx = canvas.getContext("2d");',
    'const Render = { t: 0, frame(lv, dt){} };',
    'const UI = { toast(){}, hud(){}, buildMap(){}, show(id){}, hideAll(){} };',
    'const Input = { down: {}, pressed: {}, flush(){ this.pressed = {}; } };',
    html.slice(mPhys, mInput),
    html.slice(mLevel, mRender),
    carryCode,
    html.slice(mLevels, mLevelsEnd),
    s2Src,
    s3Src,
    `const Game = {
      state: 'title', season: 1, level: null, solo: false, active: 'fire', current: 0, paused: false, fairySel: 0, fairyDrag: null,
      seasonPack(s) { return { 1: LEVELS, 2: SEASON2_LEVELS, 3: SEASON3_LEVELS }[s] || null; },
      seasonLevels() { return this.season === 3 ? SEASON3_LEVELS : this.season === 2 ? SEASON2_LEVELS : LEVELS; },
      setSeason(s) { this.season = s; },
      fit() {},
      toMap() { this.state = 'map'; this.paused = false; },
      startLevel(i, isRestart = false, deaths = 0) {
        const lvls = this.seasonLevels();
        this.current = i; this.level = new Level(lvls[i], i); this.level.deaths = deaths;
        this.state = 'play'; this.paused = false;
      },
      levelComplete() { this.state = 'win'; },
      togglePause() { this.paused = !this.paused; },
      loop(now) {
        if (this.level && (this.state === 'play' || this.state === 'win') && !this.paused) {
          this.level.update(1 / 120); Input.flush();
          this.level.update(1 / 120); Input.flush();
          Render.frame(this.level, 1 / 60);
        }
      }
    };`,
    qrSrc,
    netSrc,
    'globalThis.__api = { Game, NetCoop, Input, Save, T, els: null };'
  ].join('\n');

  const ctx = vm.createContext(sandbox);
  vm.runInContext(bootCode, ctx);
  bus.advance(5); // trigger boot()
  return { ...ctx.__api, getEl, sandbox, emit: (type, e = {}) => { for (const fn of listeners[type] || []) fn(e); } };
}

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

module.exports = { SimNetBus, createPhoneInstance };

if (require.main === module) (async () => {
  const bus = new SimNetBus(35); // 35ms one-way (70ms RTT) internet simulation!
  const phone1 = createPhoneInstance(bus);
  const phone2 = createPhoneInstance(bus);

  // 1. Host creates room & generates QR SVG
  phone1.NetCoop.createRoom('48291');
  bus.advance(20);
  assert(phone1.NetCoop.role === 'host' && phone1.NetCoop.code === '48291', 'Host created room 48291');
  assert(phone1.getEl('netQrBox').innerHTML.includes('<svg'), 'Host generated inline SVG QR code');

  // 2. Phone 2 joins room 48291 over 35ms simulated link
  phone2.Save.data.unlocked = 1;
  phone2.NetCoop.joinRoom('48291', false);
  bus.advance(120);
  assert(phone1.NetCoop.peers.size === 1, 'Host registered Phone 2');
  assert(phone2.NetCoop.myHero === 'water', 'Phone 2 assigned Water Jac');
  assert(phone1.NetCoop.myHero === 'fire', 'Phone 1 assigned Fire Jay');

  assert(phone2.Save.data.unlocked === 1, 'A guest does not import the host campaign unlocks');
  assert(phone2.getEl('netJoinForm').classList.contains('hidden'), 'A connected guest cannot double-join from the form');
  assert(!phone1.getEl('btnNetGoMap').disabled, 'Host can choose a level after joining');

  // 3. Test Hero Swap (Fire <-> Water) and swap back
  phone1.NetCoop.swapHeroes();
  bus.advance(80);
  assert(phone1.NetCoop.myHero === 'water' && phone2.NetCoop.myHero === 'fire', 'Hero swap synced to Phone 2');
  phone1.NetCoop.swapHeroes();
  bus.advance(80);
  assert(phone1.NetCoop.myHero === 'fire' && phone2.NetCoop.myHero === 'water', 'Hero swapped back cleanly');

  // Helper to advance both phones simultaneously at 60fps over the 35ms network
  function stepFrames(n, ctrlFn) {
    for (let i = 0; i < n; i++) {
      if (ctrlFn) ctrlFn(i);
      phone1.Game.loop(bus.now);
      phone2.Game.loop(bus.now);
      bus.advance(1000 / 60);
    }
  }

  function steerPhone(phone, targetX, jumpWhen = false) {
    const lv = phone.Game.level;
    const me = phone.NetCoop.myHero === 'fire' ? lv.fire : lv.water;
    const cx = (me.x + me.w / 2) / phone.T;
    const d = targetX - cx;
    phone.NetCoop.vPad.l = d < -0.1;
    phone.NetCoop.vPad.r = d > 0.1;
    const wantJump = typeof jumpWhen === 'function' ? jumpWhen(cx, me) : !!jumpWhen;
    if (wantJump) {
      if (!phone.NetCoop.vPad.j) {
        phone.NetCoop.vPad.j = true;
        phone.NetCoop.vPad.jSeq++;
      }
    } else {
      phone.NetCoop.vPad.j = false;
    }
  }

  // 5. Play Season 1 Level 1 ("First Steps") end-to-end across 2 phones with 35ms latency!
  phone1.Game.setSeason(1);
  phone1.Game.startLevel(0);
  bus.advance(80);
  assert(phone2.Game.state === 'play' && phone2.Game.current === 0, 'Phone 2 launched Season 1 Level 1 automatically');
  // 4. Test Co-op Tap-to-Ping beacon sync
  phone2.NetCoop.sendCallout('⚡ Switch!', { x: 420, y: 300 });
  bus.advance(80);
  assert(phone1.NetCoop.pings.length === 1 && phone1.NetCoop.pings[0].text === '⚡ Switch!', 'Co-op ping arrived on Phone 1');

  const priorAssignment = phone1.NetCoop.assignment;
  const guest = [...phone1.NetCoop.peers.values()][0];
  phone1.NetCoop.swapHeroes();
  phone1.NetCoop.onHostReceive(guest, {
    t: 'in', round: phone1.NetCoop.round, assignment: priorAssignment,
    serial: 1, r: 1, jSeq: 1
  });
  assert(!phone1.NetCoop.remoteInputs.fire.r && !phone1.NetCoop.consumeRemoteFor('fire').jp,
    'In-flight controls from before a hero swap cannot drive the newly assigned hero');
  phone1.NetCoop.swapHeroes();
  bus.advance(80);
  const opening = phone1.Game.level;
  assert(!phone1.NetCoop.clearCorrectionPath(opening, opening.water, 0, phone1.T),
    'Position correction cannot push a remote hero through the floor');

  // Step A: Water jumps lava (7..10) AND hops onto Lift A slab (18..21); Fire jumps water (12..15) to wait at 16.8
  stepFrames(300, () => {
    steerPhone(phone1, 16.8, cx => cx > 11.1 && cx < 15.6);
    steerPhone(phone2, 19.4, (cx, me) => (cx > 6.1 && cx < 10.8) || (cx > 17.0 && cx < 19.3 && me.y / 36 > 16.9));
  });
  // Step B: Fire hops onto Button A (21.5) -> Lift A carries Water up to row 13; Water jumps from Lift A (20.4) across gap (21..24) onto cliff (25.5)!
  stepFrames(340, () => {
    steerPhone(phone1, 21.5, (cx, me) => cx > 17.0 && cx < 19.5 && me.y / 36 > 16.9);
    const atTop = phone2.Game.level.water.y / 36 < 12.1;
    steerPhone(phone2, atTop ? 25.5 : 19.8, cx => atTop && cx > 20.3 && cx < 23.9);
  });
  // Step C: Fire hops onto Lift B (22.9); Water pulls Lever B (27.6) and goes to Water door (28.5)
  stepFrames(160, () => {
    steerPhone(phone1, 22.9, (cx, me) => cx > 21.3 && cx < 23.2 && me.y / 36 > 16.9);
    steerPhone(phone2, 25.5, false);
  });
  stepFrames(220, () => {
    steerPhone(phone1, 22.9, false);
    steerPhone(phone2, 28.5, false);
  });
  // Step D: Fire steps off Lift B into Fire door (24.5); Water waits in Water door (28.5)
  stepFrames(160, () => {
    steerPhone(phone1, 24.5, false);
    steerPhone(phone2, 28.5, false);
  });

  if (!(phone1.Game.level.done && phone2.Game.level.done)) {
    const lv1 = phone1.Game.level, lv2 = phone2.Game.level;
    throw new Error(`S1-1 state: P1 fire(${(lv1.fire.x/36).toFixed(2)},${(lv1.fire.y/36).toFixed(2)}) water(${(lv1.water.x/36).toFixed(2)},${(lv1.water.y/36).toFixed(2)}) deaths=${lv1.deaths} | P2 fire(${(lv2.fire.x/36).toFixed(2)},${(lv2.fire.y/36).toFixed(2)}) water(${(lv2.water.x/36).toFixed(2)},${(lv2.water.y/36).toFixed(2)})`);
  }
  assert(phone1.Game.level.deaths === 0 && phone2.Game.level.deaths === 0, 'Zero deaths on S1-1');
  console.log('PASS 2-Phone Online Sync (35ms latency) — Season 1 Level 1 (First Steps)');

  // 6. Switch to Season 3 Level 1 ("Tidal Drift") and complete across 2 phones!
  phone1.Game.setSeason(3);
  phone1.Game.startLevel(0);
  bus.advance(80);
  assert(phone2.Game.season === 3 && phone2.Game.current === 0 && phone2.Game.state === 'play', 'Phone 2 synced to Season 3 Level 1');

  // Water walks through lever to 29.0 (activating Fire's current), then Fire rides current across to 27.0!
  stepFrames(280, () => {
    steerPhone(phone1, 3.0, false);
    steerPhone(phone2, 29.0, false);
  });
  stepFrames(360, () => {
    steerPhone(phone1, 27.0, false);
    steerPhone(phone2, 29.0, false);
  });

  assert(phone1.Game.level.done && phone2.Game.level.done, 'Both phones completed S3-1 Tidal Drift in sync!');
  console.log('PASS 2-Phone Online Sync (35ms latency) — Season 3 Level 1 (Tidal Drift)');

  // What the guest touches must change once on the guest's screen too, not flicker until the host has caught up.
  const row = (y, edits) => { const r = [...(y < 12 || y > 16 ? '#' : '#' + '.'.repeat(30) + '#').padEnd(32, '#')]; for (const [x, c] of edits) r[x] = c; return r.join(''); };
  const touchRoom = { name: 'Touch', par: 60, hint: '', ents: [{ t: 'lever', x: 7, y: 16, id: 'A' }, { t: 'timer', x: 10, y: 16, id: 'B', dur: 2 },
    { t: 'button', x: 13, y: 16, id: 'C' }, { t: 'frost', x: 18, y: 17, w: 4, h: 1, id: 'A' }],
    map: Array.from({ length: 20 }, (_, y) => row(y, y === 16 ? [[2, 'F'], [4, 'W'], [16, 'b'], [29, 'f'], [30, 'w']] : y === 17 ? [[18, '~'], [19, '~'], [20, '~'], [21, '~'], [25, 'x']] : y === 18 ? [[25, '.']] : [])) };
  phone1.Game.setSeason(1);
  bus.advance(80);
  for (const p of [phone1, phone2]) p.Game.seasonLevels()[0] = touchRoom;
  phone1.Game.startLevel(0);
  bus.advance(120);
  const parts = { lever: lv => lv.levers[0].state, timer: lv => lv.timers[0].left > 0, plate: lv => lv.buttons[0].pressed, crystal: lv => lv.gems[0].got,
    ice: lv => lv.frosts[0].cells.map(c => c.frozen ? 1 : 0).join(''), crumbling: lv => lv.crumbles[0].broken > 0 };
  const seen = [phone1, phone2].map(() => Object.fromEntries(Object.keys(parts).map(k => [k, []])));
  const look = () => [phone1, phone2].forEach((p, i) => { for (const k in parts) { const v = parts[k](p.Game.level), list = seen[i][k]; if (list.at(-1) !== v) list.push(v); } });
  for (let i = 0; i < 420; i++) {
    steerPhone(phone2, 25.5);
    phone1.Game.loop(bus.now); phone2.Game.loop(bus.now); look();
    bus.advance(1000 / 60); look();
  }
  for (const k in parts) {
    assert(seen[0][k].length > 1, `The guest reached the ${k}`);
    assert(JSON.stringify(seen[1][k]) === JSON.stringify(seen[0][k]), `${k} changes once for the guest: ${seen[1][k]} (host ${seen[0][k]})`);
  }
  const [hostLv, guestLv] = [phone1, phone2].map(p => p.Game.level), frames = n => { for (let i = 0; i < n; i++) { phone1.Game.loop(bus.now); phone2.Game.loop(bus.now); bus.advance(1000 / 60); } };
  phone2.NetCoop.vPad.r = phone2.NetCoop.vPad.l = false;
  hostLv.levers[0].state = 0; frames(8);
  assert(guestLv.levers[0].state === 0, 'News from the host shows at once');
  guestLv.levers[0].state = 1; guestLv.timers[0].left = 2; guestLv.gems[0].got = false; frames(45);
  assert(guestLv.levers[0].state === 0 && guestLv.timers[0].left === 0 && guestLv.gems[0].got, 'The host has the last word on what it never confirms');
  console.log('PASS the guest sees each of their own touches once: lever, timer, plate, crystal, ice, crumbling stone');

  // Late messages: the host does not drop the guest's hero into water the guest never touched, and the guest is not pulled back to where it was.
  {
    const host = phone1.NetCoop, guest = phone2.NetCoop, kind = guest.myHero, liquid = kind === 'fire' ? '~' : 'L', rec = [...host.peers.values()].find(r => r.hero === kind);
    phone1.Game.startLevel(0, true); bus.advance(200); frames(20); const lv = phone1.Game.level, me = lv[kind], own = phone2.Game.level[kind], deaths = lv.deaths, x = me.x, y = me.y;
    assert(rec.said?.level === lv && Math.abs(rec.said.x - own.x) < 30, 'The host keeps the guest’s last word');
    const ty = Math.floor((y + me.h - 1) / 36) - 4, row = lv.grid[ty], was = row.slice(), lower = lv.grid[ty + 1], wasLower = lower.slice(); for (const r of [row, lower]) for (let i = 1; i < r.length - 1; i++) r[i] = liquid;
    const dip = () => { me.x = x; me.y = (ty + 1) * 36 - me.h + 20; me.vx = me.vy = 0; lv.kill(me, liquid === '~' ? 'water' : 'lava'); };
    rec.said = { x, y, level: lv, at: bus.now }; dip(); assert(!me.dead && lv.deaths === deaths && Math.abs(me.y - y) < 1, 'A guess of the host is no fall while the guest is safe');
    rec.said = { x, y, level: lv, at: bus.now - 1600 }; assert(!host.guestStillSafe(lv, Object.assign(me, { y: (ty + 1) * 36 - me.h + 20 })), 'A guest silent for long is not waited for');
    rec.said = { x, y: me.y, level: lv, at: bus.now }; assert(!host.guestStillSafe(lv, me), 'In the water on its own phone it is a fall'); const mate = lv[kind === 'fire' ? 'water' : 'fire'], my = mate.y; mate.y = me.y; assert(!host.guestStillSafe(lv, mate), 'The host’s own hero needs no second word'); mate.y = my;
    dip(); assert(me.dead && lv.deaths === deaths + 1, 'A real fall still counts'); row.splice(0, row.length, ...was); lower.splice(0, lower.length, ...wasLower);
    phone1.Game.startLevel(0, true); bus.advance(200); frames(20); const there = phone2.Game.level, hero = there[kind], from = hero.x, word = at => { const s = JSON.parse(JSON.stringify(host.buildWorldSnapshot(phone1.Game.level))); s[kind === 'fire' ? 'f' : 'w'][0] = at; guest.applyWorldSnapshot(s); };
    guest.flushGuestInput(bus.now); hero.x = from + 200; word(from); assert(hero.x === from + 200, 'A place passed a moment ago does not pull the guest back');
    word(from + 420); assert(hero.x > from + 250, 'A place it never was still corrects the guest'); hero.x = from + 200; bus.now += 1100; word(from); assert(hero.x < from + 150, 'After a second an old place corrects it too');
    phone1.Game.startLevel(0, true); bus.advance(200); frames(5);
    console.log('PASS late messages: no false fall on the host, no pull back on the guest');
  }

  // 7. Test TV / Laptop Screen + 2 Phone Pure Gamepad Remotes mode
  const tvScreen = createPhoneInstance(bus);
  tvScreen.NetCoop.mode = 'tv';
  tvScreen.NetCoop.createRoom('77777');
  bus.advance(20);

  const padFire = createPhoneInstance(bus, '?room=77777&pad=1');
  bus.advance(90);
  const padWater = createPhoneInstance(bus, '?room=77777&pad=1');
  bus.advance(90);

  assert(tvScreen.NetCoop.peers.size === 2, 'TV Host connected both Phone Gamepads (2/2)');
  assert(padFire.NetCoop.padView && padWater.NetCoop.padView, 'Both phones entered Pure Gamepad Remote view via ?pad=1');
  assert(new Set([padFire.NetCoop.myHero, padWater.NetCoop.myHero]).size === 2, 'Pad 1 = Fire Jay & Pad 2 = Water Jac');

  tvScreen.Game.setSeason(1);
  tvScreen.Game.startLevel(0);
  bus.advance(80);
  const fx0 = tvScreen.Game.level.fire.x, wx0 = tvScreen.Game.level.water.x;
  padFire.NetCoop.vPad.r = true; padFire.NetCoop.flushGuestInput();
  padWater.NetCoop.vPad.r = true; padWater.NetCoop.flushGuestInput();
  for (let i = 0; i < 45; i++) {
    tvScreen.Game.loop(bus.now);
    padFire.Game.loop(bus.now);
    padWater.Game.loop(bus.now);
    bus.advance(1000 / 60);
  }
  assert(tvScreen.Game.level.fire.x > fx0 + 40 && tvScreen.Game.level.water.x > wx0 + 40, 'Both remote phone pads drove Fire Jay & Water Jac on TV Host!');
  console.log('PASS TV/Laptop Screen + 2 Phone Pure Gamepad Remotes mode');

  const extraPad = createPhoneInstance(bus, '?room=77777&pad=1');
  bus.advance(100);
  assert(!extraPad.NetCoop.active && !extraPad.NetCoop.hostLink && tvScreen.NetCoop.peers.size === 2,
    'Third pad is rejected without disturbing the two connected pads');

  const oldRound = tvScreen.NetCoop.round;
  const water = [...tvScreen.NetCoop.peers.values()].find(rec => rec.hero === 'water');
  assert(!!tvScreen.NetCoop.remoteInputs.water.r, 'The remote had an active held direction');
  // Stop delivering input from one pad, as when a phone loses the network.
  bus.advance(600);
  tvScreen.NetCoop.tickNetwork(bus.now, 0);
  assert(!tvScreen.NetCoop.remoteInputs.water.r, 'Missing input releases the held direction');
  assert(tvScreen.NetCoop.peers.size === 2, 'A short interruption preserves the room slot');

  tvScreen.Game.startLevel(0, true);
  tvScreen.NetCoop.onHostReceive(water, {
    t: 'in', round: oldRound, assignment: tvScreen.NetCoop.assignment,
    serial: water.lastInputSerial + 1, r: 1, jSeq: 1
  });
  assert(!tvScreen.NetCoop.remoteInputs.water.r && !tvScreen.NetCoop.consumeRemoteFor('water').jp,
    'A delayed packet from the previous run is ignored');
  bus.advance(90);
  assert(padWater.NetCoop.round === tvScreen.NetCoop.round && !padWater.NetCoop.vPad.r,
    'The guest adopts the new run and clears held controls');
  padWater.Game.toMap();
  assert(padWater.Game.state === 'play', 'Opening the map locally cannot desynchronize a guest');
  padWater.Input.pressed.KeyW = true;
  padWater.NetCoop.tickNetwork(bus.now, 0);
  bus.advance(90);
  assert(tvScreen.NetCoop.consumeRemoteFor('water').jp && !tvScreen.NetCoop.consumeRemoteFor('water').jp,
    'A keyboard jump in gamepad view arrives exactly once');

  const prePause = tvScreen.NetCoop.pauseEpoch;
  const oldRole = tvScreen.NetCoop.assignment;
  const pauseMsg = { t: 'req', k: 'pause', paused: true, round: tvScreen.NetCoop.round, pauseEpoch: prePause };
  tvScreen.NetCoop.onHostReceive(water, pauseMsg);
  tvScreen.NetCoop.onHostReceive(water, pauseMsg);
  bus.advance(80);
  assert(tvScreen.Game.paused && padWater.Game.paused && padFire.Game.paused,
    'Two pause requests at once must not cancel each other');
  assert(padWater.getEl('gpPauseBtn').textContent === 'Resume', 'Controller offers resume while paused');
  padWater.getEl('gpDpad')._l.pointerdown({ pointerId: 4, clientX: 170, preventDefault() {} });
  assert(!padWater.NetCoop.vPad.r, 'Control pad ignores gestures while paused');
  padWater.getEl('gpPauseBtn').click();
  bus.advance(100);
  assert(!tvScreen.Game.paused && !padWater.Game.paused, 'Controller resumed all clients');
  tvScreen.NetCoop.onHostReceive(water, {
    t: 'in', round: tvScreen.NetCoop.round, assignment: oldRole, pauseEpoch: prePause, serial: 999999, r: 1, jSeq: 999
  });
  assert(!tvScreen.NetCoop.remoteInputs.water.r && !tvScreen.NetCoop.consumeRemoteFor('water').jp,
    'Fast data delayed from before pause cannot move or jump on resume');
  tvScreen.NetCoop.onHostReceive(water, pauseMsg);
  assert(!tvScreen.Game.paused && tvScreen.NetCoop.assignment === oldRole &&
    padWater.NetCoop.pauseEpoch === tvScreen.NetCoop.pauseEpoch,
    'Late requests cannot re-pause a game or change the hero assignment');
  const rock = padWater.getEl('gpDpad')._l;
  rock.pointerdown({ pointerId: 7, clientX: 165, preventDefault() {} });
  assert(padWater.NetCoop.vPad.r, 'Pad takes right input after resume');
  rock.pointerdown({ pointerId: 9, clientX: 1, preventDefault() {} });
  rock.pointerup({ pointerId: 9 });
  assert(padWater.NetCoop.vPad.r, 'An extra finger cannot take over or release a held rocker');
  padWater.NetCoop.releaseLocalInput();
  rock.pointermove({ pointerId: 7, clientX: 165 });
  assert(!padWater.NetCoop.vPad.r, 'A stale touch move cannot start a new movement after focus loss');
  const tvLevel = tvScreen.Game.level;
  tvLevel.water.x += 65;
  const seal = { kind: 'white', x: 425, y: 195, got: false };
  tvLevel.gems.push({ ...seal });
  padWater.Game.level.gems.push({ ...seal });
  tvScreen.NetCoop.broadcastFast(tvScreen.NetCoop.buildWorldSnapshot(tvLevel));
  bus.advance(70);
  assert(Math.abs(padWater.Game.level.water.x - tvLevel.water.x) < 0.1,
    'Controller uses the live hero position');
  assert(padWater.getEl('gpStats').textContent.includes('Seals 0/1'), 'The pad includes mandatory white seals');
  padWater.getEl('gpGoal').click();
  bus.advance(70);
  assert(tvScreen.NetCoop.pings.at(-1)?.x === 425 && tvScreen.NetCoop.pings.at(-1)?.y === 195,
    'Goal ping points to remaining white seal');
  bus.advance(300);
  tvLevel.gems.at(-1).got = true;
  tvScreen.NetCoop.broadcastFast(tvScreen.NetCoop.buildWorldSnapshot(tvLevel));
  bus.advance(70);
  padWater.NetCoop.markObjective();
  bus.advance(70);
  const waterDoor = tvLevel.doors.find(door => door.kind === 'water');
  assert(tvScreen.NetCoop.pings.at(-1)?.x === Math.round(waterDoor.x + waterDoor.w / 2),
    'Once seals are claimed, the goal ping marks the assigned hero door');
  tvLevel.gems.pop();
  padWater.Game.level.gems.pop();
  console.log('PASS paused-packet isolation, gesture cancellation, live controller status and team beacons');

  bus.advance(12500);
  tvScreen.NetCoop.tickNetwork(bus.now, 0);
  assert(tvScreen.NetCoop.peers.size === 0, 'Silent disconnects free room slots');
  assert(tvScreen.Game.paused, 'An unexpected disconnect protects the remaining player by pausing');
  const returning = createPhoneInstance(bus, '?room=77777&pad=1');
  bus.advance(100);
  assert(returning.NetCoop.hostLink?.ready && returning.Game.state === 'play', 'A new pad can join the ongoing level');

  assert(returning.Game.paused && !returning.NetCoop.awaitingWorld &&
    returning.NetCoop.pauseEpoch === tvScreen.NetCoop.pauseEpoch, 'A returning pad joins the correct paused world');

  const lateHost = createPhoneInstance(bus);
  lateHost.NetCoop.createRoom('58312');
  lateHost.Game.setSeason(2);
  lateHost.Game.startLevel(0);
  lateHost.Game.level.water.x += 125;
  lateHost.Game.level.fire.x += 97;
  const lateGuest = createPhoneInstance(bus);
  lateGuest.Save.data.s2.unlocked = 1;
  lateGuest.NetCoop.joinRoom('58312');
  bus.advance(110);
  assert(lateGuest.Game.season === 2 && lateGuest.Save.data.s2.unlocked === 1,
    'Joining mid-level does not overwrite seasonal progression');
  for (const hero of ['fire', 'water']) {
    assert(Math.abs(lateHost.Game.level[hero].x - lateGuest.Game.level[hero].x) < 0.1,
      'First snapshot places ' + hero + ' at the live position, not spawn');
  }
  lateGuest.NetCoop.onGuestReceive({t:'callout', round: lateGuest.NetCoop.round - 1, x: 40, y: 40, text: 'Old beacon'});
  assert(!lateGuest.NetCoop.pings.length, 'Previous round beacons are ignored');
  console.log('PASS S2 live rejoin restores the actual world, not old input or unlocks');

  const lonelyA = createPhoneInstance(bus, '?room=86342&pad=1');
  const lonelyB = createPhoneInstance(bus, '?room=86342&pad=1');
  bus.advance(13000);
  assert(!lonelyA.NetCoop.hostLink && !lonelyB.NetCoop.hostLink, 'Two controllers waiting alone never become each other’s host');
  console.log('PASS room capacity, lost input, stale packets, keyboard jump, and rejoining an ongoing level');

  console.log('\nAll 2-Phone Online Co-op & Remote Gamepad checks PASSED!');
})();
