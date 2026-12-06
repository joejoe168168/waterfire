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

function createPhoneInstance(bus, search = '') {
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
    Peer: undefined, // Exercises BroadcastChannel + fallback cleanly without external network sockets
    navigator: { vibrate() {}, clipboard: { writeText: async () => {} } },
    matchMedia: () => ({ matches: true, addEventListener() {} }),
    addEventListener: () => {},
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
      addEventListener: () => {}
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
    'globalThis.__api = { Game, NetCoop, Input, T, els: null };'
  ].join('\n');

  const ctx = vm.createContext(sandbox);
  vm.runInContext(bootCode, ctx);
  bus.advance(5); // trigger boot()
  return { ...ctx.__api, getEl };
}

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

(async () => {
  const bus = new SimNetBus(35); // 35ms one-way (70ms RTT) internet simulation!
  const phone1 = createPhoneInstance(bus);
  const phone2 = createPhoneInstance(bus);

  // 1. Host creates room & generates QR SVG
  phone1.NetCoop.createRoom('48291');
  bus.advance(20);
  assert(phone1.NetCoop.role === 'host' && phone1.NetCoop.code === '48291', 'Host created room 48291');
  assert(phone1.getEl('netQrBox').innerHTML.includes('<svg'), 'Host generated inline SVG QR code');

  // 2. Phone 2 joins room 48291 over 35ms simulated link
  phone2.NetCoop.joinRoom('48291', false);
  bus.advance(120);
  assert(phone1.NetCoop.peers.size === 1, 'Host registered Phone 2');
  assert(phone2.NetCoop.myHero === 'water', 'Phone 2 assigned Water Jac');
  assert(phone1.NetCoop.myHero === 'fire', 'Phone 1 assigned Fire Jay');

  // 3. Test Hero Swap (Fire <-> Water) and swap back
  phone1.NetCoop.swapHeroes();
  bus.advance(80);
  assert(phone1.NetCoop.myHero === 'water' && phone2.NetCoop.myHero === 'fire', 'Hero swap synced to Phone 2');
  phone1.NetCoop.swapHeroes();
  bus.advance(80);
  assert(phone1.NetCoop.myHero === 'fire' && phone2.NetCoop.myHero === 'water', 'Hero swapped back cleanly');

  // 4. Test Co-op Tap-to-Ping beacon sync
  phone2.NetCoop.sendCallout('⚡ Switch!', { x: 420, y: 300 });
  bus.advance(80);
  assert(phone1.NetCoop.pings.length === 1 && phone1.NetCoop.pings[0].text === '⚡ Switch!', 'Co-op ping arrived on Phone 1');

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

  bus.advance(12500);
  tvScreen.NetCoop.tickNetwork(bus.now, 0);
  assert(tvScreen.NetCoop.peers.size === 0, 'Silent disconnects free room slots');
  const returning = createPhoneInstance(bus, '?room=77777&pad=1');
  bus.advance(100);
  assert(returning.NetCoop.hostLink?.ready && returning.Game.state === 'play', 'A new pad can join the ongoing level');

  const lonelyA = createPhoneInstance(bus, '?room=86342&pad=1');
  const lonelyB = createPhoneInstance(bus, '?room=86342&pad=1');
  bus.advance(13000);
  assert(!lonelyA.NetCoop.hostLink && !lonelyB.NetCoop.hostLink, 'Two controllers waiting alone never become each other’s host');
  console.log('PASS room capacity, lost input, stale packets, keyboard jump, and rejoining an ongoing level');

  console.log('\nAll 2-Phone Online Co-op & Remote Gamepad checks PASSED!');
})();
