'use strict';
/* =========================================================================
   level-tools.js — pure, DOM-free level utilities (runs in the browser and in Node)
     LevelTools.sanitize(raw)      strict schema check; returns a freshly built level or a reason
     LevelTools.encode / decode    share codes ("WF1d…"): compact, checksummed, size-limited
     LevelTools.mirror(def)        left-right mirror image of a level, every entity included
     LevelTools.lint(def)          plain-language problems for the Workshop
     LevelTools.links              boolean switch expressions ("A&B|C") as lists
     LevelTools.moon               the low-gravity step used by the Daily Trial
   Codes and links come from strangers: nothing here evaluates input, copies unknown keys,
   or trusts a length. Positional codes depend on the ORDER below: only ever append.
   ========================================================================= */
const LevelTools = (() => {
  const COLS_ = 32, ROWS_ = 20;
  const TILES = '#.xiL~GFWfwrb*';
  const LIMITS = { name: 40, hint: 300, ents: 120, id: 120, code: 16000, json: 60000 };
  const num = (min, max) => ({ k: 'num', min, max }), pick = (...v) => ({ k: 'pick', v });
  const X = num(0, 31), Y = num(0, 19), HERO = pick('fire', 'water'), ID = { k: 'id' }, YES = { k: 'bool' };
  const PT = { k: 'obj', f: { x: num(-4, 36), y: num(-8, 24) } }, SPOT = { k: 'obj', f: { x: X, y: num(1, 19) } };
  const ARM = { k: 'obj', f: { x: X, y: num(0, 20), w: num(1, 12) } };
  // Mirrors types/level-schema.d.ts. `!` marks required fields.
  const SCHEMA = {
    plat: { '!x': X, '!y': num(-8, 20), w: num(1, 30), h: num(1, 18), to: PT, id: ID, auto: YES, speed: num(10, 600), pause: num(0, 20) },
    lever: { '!x': X, '!y': Y, '!id': ID, flip: YES, only: HERO, ceil: YES },
    button: { '!x': X, '!y': Y, '!id': ID, only: HERO, ceil: YES },
    box: { '!x': X, '!y': Y, mirror: pick('/', '\\') },
    pulley: { '!a': ARM, '!b': ARM, '!dy': num(1, 12) },
    timer: { '!x': X, '!y': Y, '!id': ID, dur: num(0.5, 60), only: HERO },
    fan: { '!x': X, '!y': Y, w: num(1, 30), h: num(1, 19), id: ID },
    portal: { '!a': SPOT, '!b': SPOT },
    emitter: { '!x': X, '!y': Y, '!dir': pick('r', 'l', 'u', 'd'), id: ID },
    mirror: { '!x': X, '!y': Y, '!a': pick('/', '\\'), id: ID },
    sensor: { '!x': X, '!y': Y, '!id': ID },
    frost: { '!x': X, '!y': Y, w: num(1, 30), h: num(1, 18), '!id': ID, flip: YES },
    fairy: { '!x': X, '!y': Y },
    ring: { '!x': X, '!y': Y, '!id': ID },
    spring: { '!x': X, '!y': Y, power: num(200, 1600), vx: num(-1200, 1200), id: ID, only: HERO },
    bridge: { '!x': X, '!y': Y, w: num(1, 30), id: ID, flip: YES, elem: pick('fire', 'water', 'both') },
    belt: { '!x': X, '!y': Y, w: num(1, 30), dir: pick(1, -1), speed: num(10, 400), id: ID },
    gpad: { '!x': X, '!y': Y, dir: pick(-1, 0, 1), id: ID, only: HERO, ceil: YES },
    cannon: { '!x': X, '!y': Y, vx: num(-1600, 1600), vy: num(-1600, 1600), hold: num(0.05, 3), id: ID, only: HERO },
    current: { '!x': X, '!y': Y, w: num(1, 30), h: num(1, 18), fx: num(-600, 600), fy: num(-600, 600), id: ID, rev: YES, only: HERO },
    barrier: { '!x': X, '!y': Y, w: num(1, 30), h: num(1, 18), elem: pick('fire', 'water', 'box', 'solid'), id: ID, flip: YES },
    phase: { '!x': X, '!y': Y, w: num(1, 30), h: num(1, 18), '!id': ID, state: pick(0, 1) }
  };
  const TYPES = Object.keys(SCHEMA);
  const FIELDS = {};
  for (const t of TYPES) FIELDS[t] = Object.entries(SCHEMA[t]).map(([k, d]) => ({ name: k.replace('!', ''), need: k[0] === '!', d }));
  const PRODUCERS = ['lever', 'button', 'timer', 'sensor', 'ring'];
  const CONSUMERS = ['plat', 'fan', 'emitter', 'mirror', 'frost', 'spring', 'bridge', 'belt', 'gpad', 'cannon', 'current', 'barrier', 'phase'];
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const plain = o => !!o && typeof o === 'object' && !Array.isArray(o);

  /* ---------------- strict validation ---------------- */
  class Bad extends Error { }
  const bad = msg => { throw new Bad(msg); };
  const reserved = id => id in {}; // "constructor", "__proto__"… would read as always-on switches
  function cleanText(v, max, what) {
    if (typeof v !== 'string') bad(what + ' is not text');
    const s = v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, '');
    if (s.length > max) bad(what + ' is too long');
    return s;
  }
  function cleanValue(d, v, what) {
    switch (d.k) {
      case 'num': if (typeof v !== 'number' || !Number.isFinite(v) || v < d.min || v > d.max) bad(what + ' is out of range'); return v || 0;
      case 'pick': if (!d.v.includes(v)) bad(what + ' has an unknown value'); return v;
      case 'bool': if (typeof v !== 'boolean') bad(what + ' must be on or off'); return v;
      case 'id':
        if (typeof v !== 'string' || v.length > LIMITS.id || !/^(?:[A-Za-z0-9_]+(?:[&|][A-Za-z0-9_]+)*)?$/.test(v)) bad(what + ' has a bad switch link');
        if (v.split(/[&|]/).some(p => p && reserved(p))) bad(what + ' has a bad switch link');
        return v;
      case 'obj': {
        if (!plain(v)) bad(what + ' is missing a position');
        for (const k of Object.keys(v)) if (!own(d.f, k)) bad(what + ' has an unknown part');
        const o = {}; for (const k of Object.keys(d.f)) { if (!own(v, k)) bad(what + ' is missing a position'); o[k] = cleanValue(d.f[k], v[k], what); }
        return o;
      }
    }
  }
  function cleanEntity(e) {
    if (!plain(e) || typeof e.t !== 'string' || !own(SCHEMA, e.t)) bad('it uses an object this game does not know');
    const out = { t: e.t }, allowed = new Set(['t', ...FIELDS[e.t].map(f => f.name)]);
    for (const k of Object.keys(e)) if (!allowed.has(k)) bad('a ' + e.t + ' has an unknown setting');
    for (const f of FIELDS[e.t]) {
      if (!own(e, f.name) || e[f.name] === undefined) { if (f.need) bad('a ' + e.t + ' is missing its ' + f.name); continue; }
      out[f.name] = cleanValue(f.d, e[f.name], 'a ' + e.t);
    }
    if (PRODUCERS.includes(e.t) && /[&|]/.test(out.id)) bad('a ' + e.t + ' has a bad switch name');
    return out;
  }
  // Returns { ok, level } or { ok:false, error }. The level is rebuilt field by field.
  function sanitize(raw) {
    try {
      if (!plain(raw)) bad('it is not a level');
      const name = cleanText(raw.name, LIMITS.name, 'The name').trim() || 'Untitled';
      const hint = cleanText(raw.hint === undefined ? '' : raw.hint, LIMITS.hint, 'The hint');
      const par = cleanValue(num(5, 999), raw.par, 'The par time');
      if (!Array.isArray(raw.map) || raw.map.length !== ROWS_) bad('the room is the wrong size');
      const map = raw.map.map(r => {
        if (typeof r !== 'string' || r.length !== COLS_) bad('the room is the wrong size');
        for (const c of r) if (!TILES.includes(c)) bad('the room has an unknown block');
        return r;
      });
      const flat = map.join('');
      for (const [c, what] of [['F', 'Fire Jay'], ['W', 'Water Jac'], ['f', 'orange door'], ['w', 'blue door']])
        if (flat.split(c).length !== 2) bad('it needs exactly one ' + what);
      if (!Array.isArray(raw.ents) || raw.ents.length > LIMITS.ents) bad('it has too many objects');
      const level = { name, par, hint, map, ents: raw.ents.map(cleanEntity) };
      if (raw.dark) level.dark = cleanValue(num(0, 0.95), raw.dark, 'The darkness');
      const th = raw.theme;
      level.theme = plain(th) && [1, 2, 3].includes(th.s) && [0, 1, 2, 3].includes(th.r) && !(th.s === 1 && th.r > 2) ? { s: th.s, r: th.r } : { s: 1, r: 0 };
      return { ok: true, level };
    } catch (e) {
      if (e instanceof Bad) return { ok: false, error: e.message };
      return { ok: false, error: 'it could not be read' };
    }
  }
  const entityOk = e => { try { cleanEntity(e); return true; } catch (x) { return false; } };
  const themeIndex = th => th.s === 1 ? [0, 7, 14][th.r] : th.r * 15;
  const themeOf = (season, index) => season === 1 ? { s: 1, r: index < 7 ? 0 : index < 14 ? 1 : 2 } : { s: Math.min(3, season), r: Math.min(3, Math.floor(index / 15)) };

  /* ---------------- share codes ---------------- */
  const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36).padStart(7, '0'); };
  const toB64 = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const fromB64 = s => { const t = atob(s.replace(/-/g, '+').replace(/_/g, '/')), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; };
  async function pipe(bytes, stream, limit) {
    const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(), parts = []; let n = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      n += value.length; if (n > limit) { reader.cancel().catch(() => { }); bad('it is far too big'); }
      parts.push(value);
    }
    const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
  }
  const packValue = (d, v) => v === undefined ? null : d.k === 'bool' ? +v : d.k === 'obj' ? Object.keys(d.f).map(k => v[k]) : v;
  function unpackValue(d, v) {
    if (d.k === 'bool') { if (v !== 0 && v !== 1) bad('it is damaged'); return !!v; }
    if (d.k === 'obj') { const ks = Object.keys(d.f); if (!Array.isArray(v) || v.length !== ks.length) bad('it is damaged'); return Object.fromEntries(ks.map((k, i) => [k, v[i]])); }
    return v;
  }
  function pack(level, cleared) {
    const ents = level.ents.map(e => { const a = [TYPES.indexOf(e.t), ...FIELDS[e.t].map(f => packValue(f.d, e[f.name]))]; while (a[a.length - 1] === null) a.pop(); return a; });
    return [1, level.name, level.par, level.hint, level.dark || 0, level.theme.s, level.theme.r, level.map.join(''), ents, cleared ? 1 : 0];
  }
  function unpack(a) {
    if (!Array.isArray(a) || a.length !== 10 || a[0] !== 1 || typeof a[7] !== 'string' || a[7].length !== COLS_ * ROWS_ || !Array.isArray(a[8]) || a[8].length > LIMITS.ents) bad('it is damaged');
    const map = []; for (let y = 0; y < ROWS_; y++) map.push(a[7].slice(y * COLS_, (y + 1) * COLS_));
    const ents = a[8].map(p => {
      if (!Array.isArray(p) || !Number.isInteger(p[0]) || !TYPES[p[0]]) bad('it uses an object this game does not know');
      const t = TYPES[p[0]], e = { t }; if (p.length > FIELDS[t].length + 1) bad('it is damaged');
      FIELDS[t].forEach((f, i) => { const v = p[i + 1]; if (v !== null && v !== undefined) e[f.name] = unpackValue(f.d, v); });
      return e;
    });
    return { name: a[1], par: a[2], hint: a[3], dark: a[4], theme: { s: a[5], r: a[6] }, map, ents };
  }
  // Codes carry `cleared`: the author's own claim that they beat this exact level.
  async function encode(level, cleared) {
    const bytes = new TextEncoder().encode(JSON.stringify(pack(level, cleared)));
    let mode = 'j', out = bytes;
    if (typeof CompressionStream !== 'undefined') { try { out = await pipe(bytes, new CompressionStream('deflate-raw'), 1e6); mode = 'd'; } catch (e) { out = bytes; mode = 'j'; } }
    const body = 'WF1' + mode + toB64(out); return body + '.' + fnv(body);
  }
  async function decode(text) {
    try {
      if (typeof text !== 'string') bad('there is no code there');
      if (text.length > LIMITS.code * 2) bad('it is far too long');
      let s = text.trim(); const at = s.indexOf('#level='); if (at >= 0) s = s.slice(at + 7);
      s = s.replace(/\s+/g, '');
      const m = /^(WF1([dj])([A-Za-z0-9_-]+))\.([0-9a-z]{7})$/.exec(s);
      if (!m || s.length > LIMITS.code) bad(/^WF1/.test(s) ? 'part of the code is missing' : 'that does not look like a level code');
      if (fnv(m[1]) !== m[4]) bad('part of the code is missing or was changed');
      let bytes; try { bytes = fromB64(m[3]); } catch (e) { bad('it is damaged'); }
      if (m[2] === 'd') {
        if (typeof DecompressionStream === 'undefined') bad('this browser is too old to open level codes');
        try { bytes = await pipe(bytes, new DecompressionStream('deflate-raw'), LIMITS.json); } catch (e) { if (e instanceof Bad) throw e; bad('it is damaged'); }
      }
      if (bytes.length > LIMITS.json) bad('it is far too big');
      let raw; try { raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); } catch (e) { bad('it is damaged'); }
      const res = sanitize(unpack(raw)); if (!res.ok) return res;
      return { ok: true, level: res.level, cleared: raw[9] === 1 };
    } catch (e) { return { ok: false, error: e instanceof Bad ? e.message : 'it could not be read' }; }
  }

  /* ---------------- switch expressions ---------------- */
  // "A&B|C" <-> [['A','B'],['C']]: any group works, every switch in a group is needed.
  const links = {
    parse: expr => (expr || '').split('|').filter(Boolean).map(g => g.split('&').filter(Boolean)),
    format: groups => [...new Set(groups.filter(g => g.length).map(g => [...new Set(g)].join('&')))].join('|'),
    ids: expr => [...new Set((expr || '').split(/[&|]/).filter(Boolean))],
    mode(expr) { const g = links.parse(expr); return g.length < 2 && (g[0] || []).length < 2 ? 'one' : g.every(x => x.length === 1) ? 'any' : g.length === 1 ? 'all' : 'mix'; },
    add(expr, id, mode) { const g = links.parse(expr); if ((mode || links.mode(expr)) === 'all' && g.length) g[0].push(id); else g.push([id]); return links.format(g); },
    remove: (expr, id) => links.format(links.parse(expr).map(g => g.filter(x => x !== id))),
    setMode(expr, mode) { const ids = links.ids(expr); return mode === 'all' ? ids.join('&') : ids.join('|'); },
    // every use of `id` also accepts `twin` (used when switches that shared a name are told apart)
    alias: (expr, id, twin) => links.format(links.parse(expr).flatMap(g => g.includes(id) ? [g, g.map(x => x === id ? twin : x)] : [g]))
  };

  /* ---------------- mirror image ---------------- */
  // Physics is symmetric, so a mirrored level plays exactly like the original with left and right swapped.
  // Returns null for the few rooms where something shares a door's second tile and cannot be moved safely.
  function mirror(def) {
    const flipX = (x, w = 1) => Math.round((COLS_ - x - w) * 1000) / 1000, turn = a => a === '/' ? '\\' : '/';
    const map = [];
    for (const row of def.map) {
      const out = [...row].reverse();
      for (const c of 'fw') {
        const x = row.indexOf(c); if (x < 0) continue; // a door fills x and x+1, so its anchor becomes 30-x
        if (x > 30 || row[x + 1] !== '.') return null;
        out[31 - x] = '.'; out[30 - x] = c;
      }
      map.push(out.join(''));
    }
    const ents = def.ents.map(src => {
      const e = JSON.parse(JSON.stringify(src));
      if (e.t === 'pulley') { e.a.x = flipX(e.a.x, e.a.w); e.b.x = flipX(e.b.x, e.b.w); return e; }
      if (e.t === 'portal') { e.a.x = flipX(e.a.x); e.b.x = flipX(e.b.x); return e; }
      const w = { plat: 1, fan: 1, frost: 1, barrier: 1, bridge: 2, belt: 3, current: 2, phase: 2 }[e.t]; // engine default widths
      e.x = flipX(e.x, w ? e.w || w : 1);
      if (e.to) e.to.x = flipX(e.to.x, e.w || 1);
      if (e.t === 'lever') { if (e.flip) delete e.flip; else e.flip = true; } // "on" is pushed the other way
      if (e.t === 'belt') e.dir = -(e.dir || 1);
      if (e.vx) e.vx = -e.vx;
      if (e.fx) e.fx = -e.fx;
      if (e.t === 'emitter') e.dir = { l: 'r', r: 'l' }[e.dir] || e.dir;
      if (e.t === 'mirror') e.a = turn(e.a);
      if (e.mirror) e.mirror = turn(e.mirror);
      return e;
    });
    return { ...def, map, ents };
  }
  // Low gravity: hand back 30% of the pull while airborne. Runs after each physics step.
  function moon(level, dt) {
    const lift = 1500 * 0.3 * dt;
    for (const p of level.players) if (!p.dead && !p.cannon && !p.onGround) p.vy -= (p.gravDir || 1) * lift;
    for (const b of level.boxes) if (!b.cannon && b.vy) b.vy -= (b.gravDir || 1) * lift;
  }

  /* ---------------- plain-language checks ---------------- */
  const NAMES = { plat: 'lift', lever: 'lever', button: 'button', box: 'crate', pulley: 'pulley', timer: 'rune', fan: 'fan', portal: 'portal', emitter: 'light lamp', mirror: 'mirror', sensor: 'light crystal', frost: 'freezing pool', fairy: 'fairy', ring: 'fairy ring', spring: 'spring', bridge: 'bridge', belt: 'conveyor', gpad: 'gravity pad', cannon: 'cannon', current: 'jet stream', barrier: 'forcefield', phase: 'sun/moon block' };
  // stop: must be fixed before playing · fix: probably a mistake · tip: worth knowing
  function lint(def) {
    const out = [], say = (level, text, ref) => out.push({ level, text, ref }), flat = def.map.join(''), at = (x, y) => def.map[Math.floor(y)]?.[Math.floor(x)];
    const has = t => def.ents.some(e => e.t === t);
    for (const [c, what] of [['F', 'Fire Jay has no starting place.'], ['W', 'Water Jac has no starting place.'], ['f', 'The orange door is missing. Fire Jay needs a way out.'], ['w', 'The blue door is missing. Water Jac needs a way out.']])
      if (!flat.includes(c)) say('stop', what);
    const slabUnder = (x, y) => def.ents.some(e => ['plat', 'bridge', 'belt', 'phase'].includes(e.t) && x >= e.x && x < e.x + (e.w || 2) && Math.abs(e.y - y) < 0.3);
    def.map.forEach((row, y) => [...row].forEach((c, x) => {
      const under = at(x, y + 1), floor = under === undefined || '#xi'.includes(under);
      if ((c === 'f' || c === 'w')) {
        if (!floor && !slabUnder(x, y + 1)) say('fix', 'The ' + (c === 'f' ? 'orange' : 'blue') + ' door has no floor under it, so nobody can stand in it.', { x, y });
        if (x > 30 || '#xi'.includes(row[x + 1])) say('fix', 'The ' + (c === 'f' ? 'orange' : 'blue') + ' door is pushed into a wall. It is two blocks wide.', { x, y });
      }
      if (c === 'F' && '~G'.includes(under)) say('fix', 'Fire Jay starts right above danger.', { x, y });
      if (c === 'W' && 'LG'.includes(under)) say('fix', 'Water Jac starts right above danger.', { x, y });
    }));
    const made = new Set(def.ents.filter(e => PRODUCERS.includes(e.t)).map(e => e.id)), used = new Set();
    for (const e of def.ents) if (CONSUMERS.includes(e.t)) links.ids(e.id).forEach(i => used.add(i));
    def.ents.forEach((e, i) => {
      const n = NAMES[e.t], ref = { ent: i };
      if (PRODUCERS.includes(e.t) && !used.has(e.id)) say('fix', 'This ' + n + ' is not connected to anything. Use Connect to link it.', ref);
      if (CONSUMERS.includes(e.t)) {
        if (links.ids(e.id).some(id => !made.has(id))) say('fix', 'This ' + n + ' listens to a switch that no longer exists.', ref);
        if (!e.id && (e.t === 'frost' || e.t === 'phase')) say('fix', 'This ' + n + ' needs a switch to change it.', ref);
        if (e.t === 'plat' && e.to && !e.id && !e.auto) say('fix', 'This lift never moves. Connect a switch, or turn on “Always moving”.', ref);
        if (e.t === 'plat' && (e.id || e.auto) && (!e.to || (e.to.x === e.x && e.to.y === e.y))) say('fix', 'This lift has nowhere to go. Drag its dashed outline to a destination.', ref);
      }
      if (e.t === 'frost') { let wet = false; for (let y = e.y; y < e.y + (e.h || 1); y++) for (let x = e.x; x < e.x + (e.w || 1); x++) if (at(x, y) === '~') wet = true; if (!wet) say('fix', 'This freezing pool is not over any water.', ref); }
      if (['lever', 'button', 'timer', 'sensor', 'ring', 'box', 'spring', 'gpad'].includes(e.t) && '#x'.includes(at(e.x, e.y))) say('fix', 'This ' + n + ' is buried inside stone.', ref);
      if (e.t === 'button' && !e.ceil && !'#xi'.includes(at(e.x, e.y + 1) ?? '#') && !slabUnder(e.x, e.y + 1)) say('fix', 'This button floats in the air, so nobody can stand on it.', ref);
      if (e.t === 'portal') for (const p of [e.a, e.b]) if ('#x'.includes(at(p.x, p.y))) say('fix', 'One end of this portal is buried inside stone.', ref);
    });
    if (has('sensor') && !has('emitter')) say('fix', 'Light crystals need a light lamp to shine on them.');
    if (has('ring') && !has('fairy')) say('fix', 'Fairy rings need a fairy to visit them.');
    if (!/[rb*]/.test(flat)) say('tip', 'Add a few crystals so there is something to collect.');
    if (!def.hint) say('tip', 'Write a short hint to help new players.');
    return out;
  }
  return { SCHEMA, FIELDS, TYPES, TILES, LIMITS, PRODUCERS, CONSUMERS, NAMES, sanitize, entityOk, themeIndex, themeOf, encode, decode, fnv, links, mirror, moon, lint };
})();
if (typeof module !== 'undefined') module.exports = LevelTools;
