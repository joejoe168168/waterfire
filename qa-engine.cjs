'use strict';
/* =========================================================================
   qa-engine.cjs — Node-only regressions for engine, input, saves and rooms.
   Boots the shipped scripts (not copies of them) against a tiny DOM stand-in.
     node qa-engine.cjs
   ========================================================================= */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { SimNetBus, createPhoneInstance } = require('./qa-online-coop.cjs');

const root = process.env.WF_ROOT || __dirname;
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('ember-tide.html'), playerExp = read('player-experience.js');
const at = s => { const i = html.indexOf(s); if (i < 0) throw Error('Marker missing: ' + s); return i; };

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; } catch (e) {
    failed++; console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n')[0]);
  }
}

/* ---------------- the real page, minus drawing ---------------- */
function boot(saved, options = {}) {
  class Element {
    constructor(id = '') {
      const classes = new Set();
      Object.assign(this, { id, dataset: {}, style: {}, textContent: '', innerHTML: '', className: '', kids: [], on: {}, kind: 'div' });
      this.classList = { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c),
        toggle: (c, f) => { const v = f === undefined ? !classes.has(c) : !!f; v ? classes.add(c) : classes.delete(c); return v; } };
    }
    addEventListener(k, fn) { (this.on[k] = this.on[k] || []).push(fn); }
    setAttribute() {} appendChild(c) { this.kids.push(c); return c; } setPointerCapture() {}
    closest(sel) { return sel.split(',').some(s => s.trim().startsWith(this.kind)) ? this : null; }
    matches(sel) { return sel.split(',').some(s => s.trim().split(/[:[]/)[0] === this.kind); }
    getBoundingClientRect() { return { left: 0, top: 0, width: 1152, height: 720 }; }
    getContext() { return new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }); }
    click() { if (this.onclick) this.onclick({}); }
  }
  const els = {}, listeners = {}, timers = [], frames = [], store = { 'ember-tide-v1': saved };
  const listen = (k, fn) => (listeners[k] = listeners[k] || []).push(fn);
  const get = id => els[id] || (els[id] = new Element(id));
  const audio = { nodes: 0, buffers: 0, live: [] };
  class FakeAudioContext {
    constructor() { this.currentTime = 0; this.sampleRate = 8000; this.state = 'running'; this.destination = {}; }
    node(extra) {
      audio.nodes++;
      const p = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
      return Object.assign({ gain: p(), frequency: p(), connect() {}, disconnect() {}, start() { audio.live.push(this); }, stop() {} }, extra);
    }
    createGain() { return this.node(); } createOscillator() { return this.node(); }
    createBiquadFilter() { return this.node(); } createBufferSource() { return this.node(); }
    createBuffer(c, n) { audio.buffers++; const d = new Float32Array(n); return { getChannelData: () => d }; }
    resume() { this.state = 'running'; return Promise.resolve(); }
  }
  const sandbox = {
    Math, Object, Array, Set, Map, Number, String, Boolean, Error, JSON, Proxy, Float32Array, Promise, isFinite, Element,
    console: { ...console, error: (...a) => (sandbox.logged = sandbox.logged || []).push(a.join(' ')) },
    localStorage: options.storage || { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } },
    performance: { now: () => 0 }, confirm: () => true, innerWidth: 1280, innerHeight: 800,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout() {},
    requestAnimationFrame: fn => { frames.push(fn); return frames.length; },
    addEventListener: listen, matchMedia: () => ({ matches: false, addEventListener() {} }),
    AudioContext: FakeAudioContext,
    document: { hidden: false, body: new Element(), documentElement: new Element(), getElementById: get, createElement: () => new Element(), querySelectorAll: () => [], querySelector: () => null, addEventListener: listen, activeElement: null }
  };
  sandbox.window = sandbox;
  const code = html.slice(at('const T = 36'), at('/* ------------------------- vector art'))
    + '\nconst motionPreference = matchMedia("");\nconst Render = { t: 0, bgLevel: -1, bgCache: null, frame(){}, background(){}, liquids(){}, tiles(){}, doors(){}, particles(){}, vignette(){} };\nconst canvas = $("game"); let ctx = canvas.getContext("2d"); let DPR = 1; function setupCanvas(){}\n'
    + html.slice(at('const LEVELS = ['), at('/* ------------------------- rendering'))
    + html.slice(at('/* ------------------------- UI --'), html.indexOf('</script>', at('const Game = {')))
    + '\n' + read('season2-levels.js') + '\n' + read('season3-levels.js')
    + '\n' + playerExp.slice(playerExp.indexOf('// Stop a mover'), playerExp.indexOf('// Touch controls'))
    + '\nUI.buildMap = () => {};\nglobalThis.__p = { Save, Audio, Input, Level, Game, UI, Render, LEVELS, T, COLS, ROWS, W, H, overlap };';
  vm.runInContext(code, vm.createContext(sandbox));
  const fire = (type, e = {}) => {
    const ev = Object.assign({ type, target: null, prevented: false, preventDefault() { this.prevented = true; } }, e);
    for (const fn of listeners[type] || []) fn(ev);
    return ev;
  };
  fire('load');
  const p = sandbox.__p;
  return { ...p, $: get, Element, sandbox, store, timers, frames, audio, fire,
    key: (code, extra) => fire('keydown', { code, ...extra }), keyup: (code, extra) => fire('keyup', { code, ...extra }),
    runTimers() { for (const t of timers.splice(0)) t.fn(); } };
}

const STEP = 1 / 120;
function fixture(g, edits = [], ents = []) {
  const map = Array.from({ length: 20 }, (_, y) => Array.from({ length: 32 }, (_, x) => (x === 0 || x === 31 || y === 0 || y === 19) ? '#' : '.'));
  map[18][2] = 'F'; map[18][4] = 'W'; map[18][27] = 'f'; map[18][29] = 'w';
  for (const [x, y, c] of edits) map[y][x] = c;
  const l = new g.Level({ name: 'Fixture', par: 60, hint: '', map: map.map(r => r.join('')), ents }, 0);
  g.Game.level = l; g.Game.state = 'play'; g.Game.paused = false; g.Game.solo = false; g.Input.down = {}; g.Input.flush();
  return l;
}
const inWall = (g, l, p) => {
  for (let y = Math.floor((p.y + 0.1) / g.T); y <= Math.floor((p.y + p.h - 0.1) / g.T); y++)
    for (let x = Math.floor((p.x + 0.1) / g.T); x <= Math.floor((p.x + p.w - 0.1) / g.T); x++) if (l.solid(x, y)) return true;
  return false;
};

(async () => {
  /* ---------------- saves ---------------- */
  for (const [label, raw] of [['null', 'null'], ['a string', '"hello"'], ['an array', '[1,2]'], ['truncated JSON', '{"ranks":'],
    ['wrong field types', '{"ranks":null,"times":7,"medals":"x","unlocked":"lots","s2":{},"s3":[],"muted":"no"}'],
    ['out-of-range values', '{"ranks":{"0":"Z"},"times":{"0":-4,"1":"soon"},"unlocked":-3,"s2":{"unlocked":1e99}}']]) {
    await test('a save holding ' + label + ' still boots and records a win in every season', () => {
      const g = boot(raw);
      assert.equal(typeof g.Save.data.unlocked, 'number');
      for (const s of [1, 2, 3]) {
        g.Game.setSeason(s); g.Game.startLevel(0); g.Game.level.time = 12; g.Game.levelComplete(g.Game.level);
        const sd = g.Save.seasonData();
        assert.equal(sd.times[0], 12); assert.match(sd.ranks[0], /^[AB]$/); assert(sd.unlocked >= 2 && sd.unlocked <= 60);
      }
    });
  }
  await test('unknown save fields from other features survive cleaning', () => {
    const g = boot('{"unlocked":5,"settings":{"shake":false},"s4":{"ranks":{"2":"A"},"unlocked":4}}');
    assert.equal(g.Save.data.settings.shake, false); assert.equal(g.Save.data.s4.ranks[2], 'A'); assert.equal(g.Save.seasonData(4).unlocked, 4);
    assert(g.Save.seasonData(4).times);
  });
  await test('blocked storage does not stop the game', () => {
    const g = boot(null, { storage: { getItem() { throw Error('denied'); }, setItem() { throw Error('denied'); } } });
    g.Game.startLevel(0); g.Game.level.time = 9; g.Game.levelComplete(g.Game.level); assert.equal(g.Game.state, 'win');
  });

  /* ---------------- input ---------------- */
  await test('browser shortcuts are not game input', () => {
    const g = boot(); g.Game.startLevel(0); const lv = g.Game.level;
    g.key('KeyR', { ctrlKey: true }); assert.equal(g.Game.level, lv, 'Ctrl+R restarted the level');
    g.key('KeyD', { metaKey: true }); assert(!g.Input.down.KeyD, 'Cmd+D leaves D held because macOS never sends its keyup');
  });
  await test('releasing Cmd clears keys whose keyup macOS swallowed', () => {
    const g = boot(); g.Game.startLevel(0); g.key('KeyD'); g.keyup('MetaLeft'); assert(!g.Input.down.KeyD);
  });
  await test('typing in a text box neither triggers shortcuts nor loses the cursor keys', () => {
    const g = boot(); const box = new g.Element(); box.kind = 'input'; const was = g.Audio.muted;
    g.key('KeyM', { target: box }); assert.equal(g.Audio.muted, was);
    assert(!g.key('ArrowLeft', { target: box }).prevented); assert(!g.key('Space', { target: box }).prevented);
  });
  await test('Tab moves focus in every menu, and is only captured during play', () => {
    const g = boot(); assert(!g.key('Tab').prevented, 'title'); g.keyup('Tab');
    g.Game.toMap(); assert(!g.key('Tab').prevented, 'map'); g.keyup('Tab');
    g.Game.startLevel(0); assert(g.key('Tab').prevented, 'play'); g.keyup('Tab');
    g.Game.togglePause(); assert(!g.key('Tab').prevented, 'pause');
  });
  await test('Shift+Tab through the pause menu does not swap the solo hero', () => {
    const g = boot(); g.Game.solo = true; g.Game.startLevel(0); g.Game.togglePause(); g.key('ShiftLeft'); assert.equal(g.Game.active, 'fire');
  });
  await test('a solo restart keeps the hero you were playing', () => {
    const g = boot(); g.Game.solo = true; g.Game.startLevel(0); g.key('ShiftLeft'); assert.equal(g.Game.active, 'water');
    g.Game.level.kill(g.Game.level.water, 'lava'); for (let i = 0; i < 200; i++) g.Game.level.update(STEP);
    assert.equal(g.Game.active, 'water'); assert.equal(g.Game.level.deaths, 1); g.Game.startLevel(1); assert.equal(g.Game.active, 'fire');
  });

  /* ---------------- game flow ---------------- */
  for (const [label, leave] of [['the map', g => g.Game.toMap()], ['a restart', g => g.key('KeyR')], ['another season', g => { g.Game.setSeason(2); g.Game.toMap(); }]]) {
    await test('a cleared level still counts when you leave for ' + label + ' during the victory pause', () => {
      const g = boot(); g.Game.startLevel(2); g.Game.level.time = 20; g.Game.level.win(); leave(g); g.runTimers();
      assert.equal(g.Save.data.times[2], 20); assert(g.Save.data.unlocked >= 4); assert(!g.Save.data.s2?.times?.[2]);
      assert.notEqual(g.Game.state, 'win');
    });
  }
  await test('pausing during the victory pause cannot leave the results screen paused', () => {
    const g = boot(); g.Game.startLevel(0); g.Game.level.win(); g.Game.togglePause(); g.runTimers();
    assert.equal(g.Game.state, 'win'); assert.equal(g.Game.paused, false);
  });
  await test('Enter on the last level of a season opens the map instead of replaying it', () => {
    const g = boot(); g.Game.startLevel(59); g.Game.levelComplete(g.Game.level); g.key('Enter'); assert.equal(g.Game.state, 'map');
  });
  await test('one bad frame does not stop the game loop', () => {
    const g = boot(); g.Game.startLevel(0); g.Render.frame = () => { throw Error('boom'); };
    const n = g.frames.length; try { g.Game.loop(16); } catch (_) {} assert.equal(g.frames.length, n + 1);
  });
  await test('an unknown season falls back to Season 1', () => {
    const g = boot(); assert(!g.Game.seasonPack(9)); g.Game.setSeason(9); assert.equal(g.Game.season, 1);
    g.Game.setSeason('x'); assert.equal(g.Game.season, 1);
  });

  /* ---------------- audio ---------------- */
  await test('sound effects reuse noise and cap simultaneous voices', () => {
    const g = boot(); g.Audio.init(); for (let i = 0; i < 400; i++) { g.Audio.land(); g.Audio.jump(true); }
    assert(g.audio.buffers <= 4, g.audio.buffers + ' noise buffers built'); assert(g.audio.live.length <= 64, g.audio.live.length + ' voices at once');
    for (const v of g.audio.live) v.onended && v.onended(); const n = g.audio.live.length; g.Audio.jump(true); assert(g.audio.live.length > n, 'voices are released');
  });

  /* ---------------- physics found by fuzzing all 180 levels ---------------- */
  await test('a portal under a low ceiling never puts a hero inside the stone', () => {
    const g = boot(); const roof = []; for (let x = 10; x < 31; x++) for (let y = 14; y < 17; y++) roof.push([x, y, '#']);
    for (const rise of [20, 34, 60, 71]) {
      const l = fixture(g, roof, [{ t: 'portal', a: { x: 6, y: 18 }, b: { x: 20, y: 18 } }]), p = l.fire;
      p.x = 6 * g.T + 5; p.y = 19 * g.T - p.h - rise; p.vy = rise > 60 ? 200 : -300; l.update(STEP);
      assert(p.x > 18 * g.T, 'hero went through'); assert(!inWall(g, l, p), 'embedded at rise ' + rise);
    }
  });
  await test('a crate carried into a rising hero nudges them aside instead of burying them', () => {
    const g = boot(); const l = fixture(g, [], [{ t: 'belt', x: 14, y: 18, w: 8, dir: -1 }, { t: 'box', x: 18, y: 17 }]), p = l.fire, b = l.boxes[0];
    for (let i = 0; i < 30; i++) l.update(STEP);
    p.x = b.x - p.w - 0.2; p.y = b.y - 13; p.vy = -120; const y0 = p.y, x0 = p.x;
    for (let i = 0; i < 8; i++) { l.update(STEP); assert(Math.abs(p.y - y0) < 25 && Math.abs(p.x - x0) < 25, 'teleported to ' + p.x + ',' + p.y); }
    assert(!inWall(g, l, p));
  });

  /* ---------------- rooms ---------------- */
  const pair = (guestSearch = '') => {
    const bus = new SimNetBus(20), host = createPhoneInstance(bus), guest = createPhoneInstance(bus);
    host.NetCoop.createRoom('31313'); bus.advance(10); guest.NetCoop.joinRoom('31313', !!guestSearch); bus.advance(100);
    assert(guest.NetCoop.hostLink?.ready, 'joined'); return { bus, host, guest };
  };
  await test('malformed or hostile host messages are ignored', () => {
    for (const pad of ['', 'pad']) {
      const { bus, host, guest } = pair(pad); host.Game.startLevel(0); bus.advance(60);
      const n = guest.NetCoop, lv = guest.Game.level, ok = host.NetCoop.buildWorldSnapshot(host.Game.level), r = n.round;
      const st = extra => ({ ...ok, serial: n.snapshotSerial + 1, ...extra });
      const junk = [null, 7, [], { t: 'nav', k: 'start', round: r + 1, i: 9999, season: 1 }, { t: 'nav', k: 'start', round: r + 1, i: -1 },
        { t: 'nav', k: 'start', round: r + 1, i: 'x' }, { t: 'nav', k: 'start', round: r + 1, i: 0, season: 77 },
        { t: 'welcome', season: 1, state: 'play', current: 5000 }, { t: 'welcome', hero: '<b>', mode: {}, hostHero: 3, assignment: 0, round: r },
        { t: 'ev', k: 'win', round: r, gems: 5, tm: 1 / 0 }, { t: 'ev', k: 'kill', round: r, hero: 'nobody', liq: {} },
        { t: 'callout', round: r, text: { a: 1 }, x: null, y: 'q' }, { t: 'callout', round: r, text: 'x'.repeat(1e6), x: 1e9, y: 1 },
        st({ f: null }), st({ f: [null, null] }), st({ gm: undefined }), st({ pl: [null] }), st({ bx: [[null]] }), st({ cr: 5 }), st({ cr: [[-1, 'x', {}]] }), st({ fr: [9] }), st({ fa: [[]] }), st({ tm: null })];
      for (const m of junk) { try { n.onGuestReceive(m); } catch (e) { throw Error(JSON.stringify(m)?.slice(0, 90) + ' threw ' + e.message); } assert(!n._applyingHost, 'host authority left switched on'); }
      const now = guest.Game.level; assert(now && now.def, 'level lost');
      for (const p of now.players) assert([p.x, p.y, p.vx, p.vy].every(Number.isFinite), 'hero position corrupted');
      for (const p of [...now.plats, ...now.boxes]) assert(Number.isFinite(p.x) && Number.isFinite(p.y), 'platform or crate corrupted');
      assert(n.pings.every(p => typeof p.text === 'string' && p.text.length <= 60 && Number.isFinite(p.x) && Number.isFinite(p.y)), 'ping corrupted');
      assert(['fire', 'water'].includes(n.myHero) && ['coop', 'tv'].includes(n.mode)); assert(lv);
    }
  });
  await test('malformed guest messages are ignored by the host', () => {
    const { bus, host } = pair(); host.Game.startLevel(0); bus.advance(60); const n = host.NetCoop, rec = [...n.peers.values()][0], base = { round: n.round, assignment: n.assignment };
    for (const m of [{ t: 'in', ...base, serial: 1, fd: { i: 1e9, x: 1, y: 1 } }, { t: 'in', ...base, serial: 2, x: 1, y: 1, vx: 1, vy: 1, gd: 'up' }, { t: 'req', k: {}, round: n.round }, { t: {} }, { t: 'ping' }]) n.onHostReceive(rec, m);
    assert(host.Game.level.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
  });
  await test('a guest without the host\'s season is told, not dropped into the wrong level', () => {
    const { host, guest } = pair(); guest.Game.state = 'map'; const lv = guest.Game.level;
    guest.NetCoop.onGuestReceive({ t: 'nav', k: 'start', round: 3, i: 0, season: 6 }); assert.equal(guest.Game.level, lv); assert.notEqual(guest.Game.state, 'play'); assert(host);
  });
  await test('a guest whose link blinked is heard again after rejoining', () => {
    const { bus, host, guest } = pair('pad'); host.Game.startLevel(0); bus.advance(60);
    for (let i = 0; i < 40; i++) { guest.NetCoop.flushGuestInput(); bus.advance(5); }
    guest.NetCoop.retryGuest(); bus.advance(2200); assert(guest.NetCoop.hostLink?.ready, 'rejoined'); if (host.Game.paused) { host.Game.togglePause(); bus.advance(60); }
    guest.NetCoop.vPad.r = true; guest.NetCoop.flushGuestInput(); bus.advance(60);
    assert(host.NetCoop.remoteInputs[guest.NetCoop.myHero].r, 'the host still ignores the rejoined controller');
  });
  await test('a guest keeps looking for a host that takes a while to return', () => {
    const { bus, host, guest } = pair(); host.NetCoop.disconnectAll(true); guest.NetCoop.hostLink = guest.NetCoop.hostLink || { viaBc: true, ready: true, lastSeen: 0 };
    guest.NetCoop.active = true; guest.NetCoop.role = 'guest'; guest.NetCoop.code = '31313'; guest.NetCoop.openBroadcastChannel('31313'); guest.NetCoop.retryGuest();
    bus.advance(9000); assert(!guest.NetCoop.hostLink?.ready); host.NetCoop.createRoom('31313'); bus.advance(16000); assert(guest.NetCoop.hostLink?.ready, 'gave up after one attempt');
  });
  await test('jumping with Space on the host reaches the guest as a held jump', () => {
    const { bus, host } = pair(); host.Game.startLevel(0); bus.advance(40); host.Input.down.Space = true;
    assert.equal(host.NetCoop.buildWorldSnapshot(host.Game.level).hc[2], 1);
  });
  await test('putting a phone away pauses the shared game', () => {
    for (const who of ['host', 'guest']) {
      const g = pair(); g.host.Game.startLevel(0); g.bus.advance(60); const d = g[who].sandbox.document; d.hidden = true; g[who].emit('visibilitychange'); g.bus.advance(80);
      assert(g.host.Game.paused && g.guest.Game.paused, who + ' hidden');
    }
  });

  // PeerJS stand-in: enough of the API to drive joins, drops and signalling loss.
  function peerWorld() {
    const ids = new Map(); let auto = 0;
    class Em { constructor() { this.h = {}; } on(k, f) { (this.h[k] = this.h[k] || []).push(f); } emit(k, v) { for (const f of this.h[k] || []) f(v); } }
    return class Peer extends Em {
      constructor(id) { super(); if (typeof id !== 'string') id = 'auto' + (++auto); this.id = id; this.reconnects = 0; Peer.all.push(this);
        Promise.resolve().then(() => { if (this.destroyed) return; if (ids.has(id)) return this.emit('error', { type: 'unavailable-id' }); ids.set(id, this); this.emit('open', id); }); }
      connect(to, o) { const a = new Em(), b = new Em(); for (const [c, d, peer] of [[a, b, to], [b, a, this.id]]) { c.peer = peer; c.label = o.label; c.open = false; c.send = m => { const m2 = JSON.parse(JSON.stringify(m)); Promise.resolve().then(() => c.open && !c.dead && d.emit('data', m2)); }; c.close = () => { if (!c.open) return; c.open = d.open = false; c.emit('close'); if (!c.dead) d.emit('close'); }; }
        Promise.resolve().then(() => { const t = ids.get(to); if (!t) return this.emit('error', { type: 'peer-unavailable' }); t.emit('connection', b); a.open = b.open = true; b.emit('open'); a.emit('open'); }); return a; }
      reconnect() { this.reconnects++; this.disconnected = false; ids.set(this.id, this); }
      destroy() { this.destroyed = true; if (ids.get(this.id) === this) ids.delete(this.id); }
    };
  }
  const settle = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
  const internet = async () => {
    const Peer = peerWorld(); Peer.all = []; const busA = new SimNetBus(5), busB = new SimNetBus(5);
    const host = createPhoneInstance(busA, '', Peer), guest = createPhoneInstance(busB, '', Peer);
    host.NetCoop.createRoom('45454'); await settle(); guest.NetCoop.joinRoom('45454'); await settle();
    assert(guest.NetCoop.hostLink?.ready && host.NetCoop.peers.size === 1, 'joined over WebRTC'); return { Peer, busA, busB, host, guest };
  };
  await test('a phone that changes network can rejoin before the host notices the drop', async () => {
    const { busB, host, guest } = await internet(); const { ctrl, fast } = guest.NetCoop.hostLink; ctrl.dead = fast.dead = true; // host hears nothing
    ctrl.emit('close'); busB.advance(2000); await settle(); await settle();
    assert(guest.NetCoop.hostLink?.ready, 'the host silently refused the returning phone'); assert.equal(host.NetCoop.peers.size, 1);
    const rec = [...host.NetCoop.peers.values()][0]; assert(rec.ctrl.open, 'host talks to the new link');
  });
  await test('a host dropped by the signalling server registers its room again', async () => {
    const { Peer, busA } = await internet(); const hostPeer = Peer.all[0]; hostPeer.disconnected = true; hostPeer.emit('disconnected'); busA.advance(10000); assert(hostPeer.reconnects >= 1);
  });

  console.log(`qa-engine: ${passed} passed, ${failed} failed.`);
  if (failed) process.exitCode = 1;
})();
