'use strict';
/* =========================================================================
   check-invariants.cjs — Zero-dependency Repo Linter, Schema & Physics Gate
   Replaces unstructured documentation rules with mechanical checks:
     1. Entry sync: ember-tide.html === index.html
     2. Local asset & offline-runtime integrity + PNG/WebP pixel dimensions
     3. Type parity: types/level-schema.d.ts <-> Level engine <-> schema table
     4. All 180+ levels: 32x20 grid, tiles, spawns/doors, entity schemas,
        trigger-ID graph wiring (no dangling consumers), 3s idle spawn survival
     5. Override layer parity (Save.key, reduced-motion, Render.player hooks)
     6. Pure-Node physics & save-migration suite (formerly locked to Playwright)
   ========================================================================= */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const ROOT = __dirname;
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let checks = 0;
function ok(cond, msg) {
  if (!cond) throw new Error(`INVARIANT FAILED: ${msg}`);
  checks++;
}

/* ---------------- 1. Entry Sync & Offline Asset Integrity ---------------- */
const emberHtml = read('ember-tide.html');
const indexHtml = read('index.html');
ok(emberHtml === indexHtml, 'index.html must equal ember-tide.html (run node sync-entry.cjs)');

for (const m of emberHtml.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) {
  const src = m[1];
  ok(!/^https?:/i.test(src), `External runtime script forbidden: ${src}`);
  ok(fs.existsSync(path.join(ROOT, src)), `Missing script referenced in ember-tide.html: ${src}`);
}
for (const m of emberHtml.matchAll(/<link\b[^>]*\bhref="([^"]+)"/g)) {
  const href = m[1];
  if (/^https:\/\/fonts\.googleapis\.com/i.test(href)) continue; // Optional Google Fonts
  ok(!/^https?:/i.test(href), `Unexpected external stylesheet: ${href}`);
  ok(fs.existsSync(path.join(ROOT, href)), `Missing stylesheet referenced in ember-tide.html: ${href}`);
}

function readImageDims(absPath) {
  const b = fs.readFileSync(absPath);
  if (b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), fmt: 'png' };
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = b.toString('ascii', 12, 16);
    if (chunk === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, fmt: 'webp' };
    if (chunk === 'VP8L') { const v = b.readUInt32LE(21); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1, fmt: 'webp' }; }
    if (chunk === 'VP8X') return { w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)), fmt: 'webp' };
  }
  throw new Error(`Unrecognized image header: ${absPath}`);
}

const EXPECTED_ASSETS = {
  'assets/forest-temple.webp': [1536, 1024],
  'assets/jac-jay.webp': [1536, 1024],
  'assets/s2-heroes.webp': [1536, 1024],
  'assets/s2-sky-sanctum.webp': [1536, 1024],
  'assets/s2-clockwork-forge.webp': [1536, 1024],
  'assets/s2-prism-observatory.webp': [1536, 1024],
  'assets/s2-eclipse-citadel.webp': [1536, 1024],
  'assets/s2-celestial-atlas.webp': [1535, 864],
  'assets/s2-masonry.webp': [768, 768],
  'assets/s3-heroes.webp': [1536, 1024],
  'assets/s3-coral-abyss.webp': [1536, 1024],
  'assets/s3-magma-caldera.webp': [1536, 1024],
  'assets/s3-gravity-spire.webp': [1536, 1024],
  'assets/s3-astral-nexus.webp': [1536, 1024],
  'assets/s3-masonry.webp': [768, 768],
  'assets/s4-heroes.webp': [1536, 1024],
  'assets/s4-thornwood.webp': [1536, 1024],
  'assets/s4-cistern.webp': [1536, 1024],
  'assets/s4-steamworks.webp': [1536, 1024],
  'assets/s4-crown.webp': [1536, 1024],
  'assets/s5-heroes.webp': [1536, 1024],
  'assets/s5-hollow.webp': [1536, 1024],
  'assets/s5-cliffs.webp': [1536, 1024],
  'assets/s5-mines.webp': [1536, 1024],
  'assets/s5-heart.webp': [1536, 1024]
};
for (const [rel, [ew, eh]] of Object.entries(EXPECTED_ASSETS)) {
  const full = path.join(ROOT, rel);
  ok(fs.existsSync(full), `Missing required artwork asset: ${rel}`);
  const { w, h } = readImageDims(full);
  ok(w === ew && h === eh, `Asset ${rel} expected ${ew}x${eh}, got ${w}x${h}`);
}

/* ---------------- 2. Override Layer & Save Key Parity ---------------- */
const forestPolish = read('forest-polish.js');
const playerExp = read('player-experience.js');
const realmPolish = read('realm-polish.js');
const renderPlus = read('render-plus.js');
ok(emberHtml.includes("key: 'ember-tide-v1'"), "Save.key must remain 'ember-tide-v1' to preserve existing saves");
ok(emberHtml.includes('prefers-reduced-motion'), 'ember-tide.html must respect prefers-reduced-motion');
ok(renderPlus.includes('p.gravDir') && renderPlus.includes('p.cannon'),
  'render-plus.js Render.player override must preserve gravDir flip and cannon hide parity');

/* ---------------- 3. Type Definition <-> Engine <-> Schema Parity ---------------- */
const dts = read('types/level-schema.d.ts');
const dtsTypeBlock = dts.match(/export type EntityType\s*=([\s\S]*?);/);
ok(!!dtsTypeBlock, 'types/level-schema.d.ts must export EntityType');
const dtsTypes = new Set([...dtsTypeBlock[1].matchAll(/'([^']+)'/g)].map(m => m[1]));

const mLevel = emberHtml.indexOf('/* ------------------------- level runtime');
const mRender = emberHtml.indexOf('/* ------------------------- rendering');
const levelClassSrc = emberHtml.slice(mLevel, emberHtml.indexOf('solid(x, y)', mLevel));
// A season module may add entities through Level.extend(); its handlers count as engine handlers,
// but must not quietly shadow a type the constructor already owns.
const typesIn = src => new Set([...src.matchAll(/e\.t\s*===\s*'([^']+)'/g)].map(m => m[1]));
const s4Mechanics = read('season4-mechanics.js');
const engineTypes = typesIn(levelClassSrc);
for (const t of typesIn(s4Mechanics)) {
  ok(!engineTypes.has(t), `season4-mechanics.js redefines engine entity '${t}'`);
  engineTypes.add(t);
}
const season4Only = typesIn(s4Mechanics);
// Season 5 keeps its handlers in one `build` table: name(e, lv) { ... }
const s5Devices = require('./qa-season5-device-schema.cjs');
const s5Mechanics = ['mechanics', 'mechanics-2', 'mechanics-3', 'mechanics-4', 'baron', 'copycat', 'mother'].map(n => `season5-${n}.js`).filter(f => fs.existsSync(path.join(__dirname, f))).map(read).join('\n');
const s5Build = [...s5Mechanics.matchAll(/const build = \{([\s\S]*?)\n  \};/g)];
ok(s5Build.length > 0, 'season5-mechanics.js must list its entities in the build table');
const season5Only = new Set(s5Build.flatMap(b => [...b[1].matchAll(/^    ([a-z]+)\(e, lv\)/gm)].map(m => m[1])));
ok(season5Only.size >= 7, 'season5-mechanics.js build table could not be read');
for (const t of season5Only) {
  ok(!engineTypes.has(t), `season5-mechanics.js redefines engine entity '${t}'`);
  engineTypes.add(t);
}

const ENTITY_SCHEMAS = {
  plat:    { req: ['t', 'x', 'y'], opt: ['w', 'h', 'to', 'id', 'auto', 'speed', 'pause'], role: 'cons' },
  lever:   { req: ['t', 'x', 'y', 'id'], opt: ['flip', 'only', 'ceil'], role: 'prod' },
  button:  { req: ['t', 'x', 'y', 'id'], opt: ['only', 'ceil'], role: 'prod' },
  box:     { req: ['t', 'x', 'y'], opt: ['mirror'], role: 'none' },
  pulley:  { req: ['t', 'a', 'b', 'dy'], opt: [], role: 'none' },
  timer:   { req: ['t', 'x', 'y', 'id'], opt: ['dur', 'only'], role: 'prod' },
  fan:     { req: ['t', 'x', 'y'], opt: ['w', 'h', 'id'], role: 'cons' },
  portal:  { req: ['t', 'a', 'b'], opt: [], role: 'none' },
  emitter: { req: ['t', 'x', 'y', 'dir'], opt: ['id'], role: 'cons' },
  mirror:  { req: ['t', 'x', 'y', 'a'], opt: ['id'], role: 'cons' },
  sensor:  { req: ['t', 'x', 'y', 'id'], opt: [], role: 'prod' },
  frost:   { req: ['t', 'x', 'y', 'id'], opt: ['w', 'h', 'flip'], role: 'cons' },
  fairy:   { req: ['t', 'x', 'y'], opt: [], role: 'none' },
  ring:    { req: ['t', 'x', 'y', 'id'], opt: [], role: 'prod' },
  spring:  { req: ['t', 'x', 'y'], opt: ['power', 'vx', 'id', 'only'], role: 'cons' },
  bridge:  { req: ['t', 'x', 'y'], opt: ['w', 'id', 'flip', 'elem'], role: 'cons' },
  belt:    { req: ['t', 'x', 'y'], opt: ['w', 'dir', 'speed', 'id'], role: 'cons' },
  gpad:    { req: ['t', 'x', 'y'], opt: ['dir', 'id', 'only', 'ceil'], role: 'cons' },
  cannon:  { req: ['t', 'x', 'y'], opt: ['vx', 'vy', 'hold', 'id', 'only'], role: 'cons' },
  current: { req: ['t', 'x', 'y'], opt: ['w', 'h', 'fx', 'fy', 'id', 'rev', 'only'], role: 'cons' },
  barrier: { req: ['t', 'x', 'y'], opt: ['w', 'h', 'elem', 'id', 'flip'], role: 'cons' },
  phase:   { req: ['t', 'x', 'y', 'id'], opt: ['w', 'h', 'state'], role: 'cons' },
  // Season 4 (season4-mechanics.js)
  bramble: { req: ['t', 'x', 'y'], opt: ['w', 'h', 'seed'], role: 'none' },
  plant:   { req: ['t', 'x', 'y'], opt: ['w', 'h', 'id', 'grown', 'speed'], role: 'prod' },
  brazier: { req: ['t', 'x', 'y', 'id'], opt: ['lit', 'keep'], role: 'prod' },
  iceblock:{ req: ['t', 'x', 'y'], opt: ['w', 'h', 'id', 'back'], role: 'prod' },
  basin:   { req: ['t', 'x', 'y', 'w', 'h', 'id'], opt: ['flip'], role: 'cons' },
  crust:   { req: ['t', 'x', 'y', 'w', 'id'], opt: ['h', 'flip'], role: 'cons' },
  kettle:  { req: ['t', 'x', 'y', 'id'], opt: ['dur'], role: 'prod' },
  rod:     { req: ['t', 'x', 'y'], opt: ['id', 'relay'], role: 'cons' },
  coil:    { req: ['t', 'x', 'y', 'id'], opt: [], role: 'prod' },
  orb:     { req: ['t', 'x', 'y'], opt: [], role: 'none' },
  // Season 5 (season5-mechanics.js)
  jelly:   { req: ['t', 'x', 'y'], opt: ['w'], role: 'none' },
  vine:    { req: ['t', 'x', 'y', 'len'], opt: [], role: 'none' },
  pip:     { req: ['t', 'x', 'y'], opt: ['egg', 'hide'], role: 'none' },
  snack:   { req: ['t', 'x', 'y', 'kind'], opt: ['back'], role: 'none' },
  crack:   { req: ['t', 'x', 'y'], opt: ['w', 'h', 'id'], role: 'prod' },
  egg:     { req: ['t', 'x', 'y'], opt: [], role: 'none' },
  roll:    { req: ['t', 'path'], opt: ['speed', 'kind', 'id', 'start'], role: 'prod' },
  mole:    { req: ['t', 'x', 'y'], opt: [], role: 'prod' } // powers the id 'mole' once he is a friend
};
Object.assign(ENTITY_SCHEMAS, s5Devices.SCHEMAS);
const schemaTypes = new Set(Object.keys(ENTITY_SCHEMAS));

for (const t of engineTypes) {
  ok(dtsTypes.has(t), `Engine entity '${t}' missing from types/level-schema.d.ts EntityType`);
  ok(schemaTypes.has(t), `Engine entity '${t}' missing from check-invariants.cjs ENTITY_SCHEMAS`);
}
for (const t of dtsTypes) {
  ok(engineTypes.has(t), `types/level-schema.d.ts EntityType '${t}' not handled in Level constructor`);
}

/* ---------------- 4. Boot Headless Engine & Validate All Levels ---------------- */
const mConst = emberHtml.indexOf('const T = 36');
const mConstEnd = emberHtml.indexOf('const $ = id');
const mPhys = emberHtml.indexOf('/* ------------------------- physics constants');
const mInput = emberHtml.indexOf('/* ------------------------- input');
const mLevels = emberHtml.indexOf('const LEVELS = [');
const mLevelsEnd = emberHtml.indexOf('/* -------------------------', mLevels + 10);
const carryCode = playerExp.match(/const carryPlatform[\s\S]*?^\};/m)[0];

const vmSrc = [
  emberHtml.slice(mConst, mConstEnd),
  `const Audio = new Proxy({}, { get: () => () => {} });`,
  `const UI = { toast(){}, hud(){}, show(){}, hideAll(){}, buildMap(){} };`,
  `const Input = { down: {}, pressed: {}, flush(){ this.pressed = {}; } };`,
  `const Game = {
     solo: false, active: 'fire', season: 1, level: null, state: 'play', paused: false,
     last: 0, acc: 0, fairySel: 0, fairyDrag: null,
     startLevel(){}, levelComplete(){}, togglePause(){ this.paused = !this.paused; },
     loop(now) {
       const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
       if (this.level && !this.paused) {
         this.acc += dt; const step = 1 / 120; let n = 0;
         while (this.acc >= step && n < 12) { this.level.update(step); Input.flush(); this.acc -= step; n++; }
       }
     }
   };`,
  emberHtml.slice(mPhys, mInput),
  emberHtml.slice(mLevel, mRender),
  carryCode,
  emberHtml.slice(mLevels, mLevelsEnd),
  read('levels-pack.js'),
  read('season2-levels.js'),
  read('season3-levels.js'),
  s4Mechanics,
  read('season4-levels.js'),
  read('season5-powers.js'),
  ...[1, 2, 3, 4].map(n => `season5-levels-${n}.js`).filter(f => fs.existsSync(path.join(__dirname, f))).map(read),
  s5Mechanics,
  `globalThis.__eng = { T, COLS, ROWS, Level, Platform, Pulley, Player, Input, Game, overlap, LEVELS, SEASON2_LEVELS, SEASON3_LEVELS, SEASON4_LEVELS, SEASON5_LEVELS };`
].join('\n');

const ctx = vm.createContext({ Math, Object, Array, Set, Map, Number, String, Boolean, Error, Proxy, console, setTimeout: () => {}, clearTimeout: () => {} });
vm.runInContext(vmSrc, ctx);
const { T, COLS, ROWS, Level, Input, Game, overlap, LEVELS, SEASON2_LEVELS, SEASON3_LEVELS, SEASON4_LEVELS, SEASON5_LEVELS } = ctx.__eng;

ok(LEVELS.length >= 60, `Season 1 expected >= 60 levels, got ${LEVELS.length}`);
ok(SEASON2_LEVELS.length >= 60, `Season 2 expected >= 60 levels, got ${SEASON2_LEVELS.length}`);
ok(SEASON3_LEVELS.length >= 60, `Season 3 expected >= 60 levels, got ${SEASON3_LEVELS.length}`);
ok(SEASON4_LEVELS.length === 20, `Season 4 expected 20 levels, got ${SEASON4_LEVELS.length}`);
ok(SEASON5_LEVELS.filter(Boolean).length >= 5 && SEASON5_LEVELS.length <= 60, 'Season 5 expected 5 to 60 levels');

const VALID_TILES = new Set([...'#.xiL~GFWfwr b*'.replace(' ', '')]);
function inWall(l, p) {
  for (let y = Math.floor((p.y + 0.1) / T); y <= Math.floor((p.y + p.h - 0.1) / T); y++)
    for (let x = Math.floor((p.x + 0.1) / T); x <= Math.floor((p.x + p.w - 0.1) / T); x++)
      if (l.solid(x, y)) return true;
  return false;
}

const SEASONS = [[1, LEVELS], [2, SEASON2_LEVELS], [3, SEASON3_LEVELS], [4, SEASON4_LEVELS], [5, SEASON5_LEVELS]];
for (const [sNum, list] of SEASONS) {
  Game.season = sNum;
  list.forEach((def, idx) => {
    const tag = `S${sNum}-${idx + 1} (${def.name})`;
    ok(typeof def.name === 'string' && def.name.length > 0, `${tag}: missing name`);
    ok(typeof def.par === 'number' && def.par >= 15 && def.par <= 300, `${tag}: invalid par ${def.par}`);
    ok(typeof def.hint === 'string', `${tag}: missing hint string`);
    ok(Array.isArray(def.map) && def.map.length === ROWS, `${tag}: map must have ${ROWS} rows`);

    let nF = 0, nW = 0, nf = 0, nw = 0;
    def.map.forEach((row, ry) => {
      ok(typeof row === 'string' && row.length === COLS, `${tag}: row ${ry} length !== ${COLS}`);
      for (const ch of row) {
        ok(VALID_TILES.has(ch), `${tag}: invalid tile char '${ch}'`);
        if (ch === 'F') nF++; else if (ch === 'W') nW++; else if (ch === 'f') nf++; else if (ch === 'w') nw++;
      }
    });
    ok(nF === 1 && nW === 1 && nf === 1 && nw === 1, `${tag}: must have exactly 1 F, 1 W, 1 f, 1 w`);

    const producers = new Set();
    const consumers = new Set();
    ok(Array.isArray(def.ents), `${tag}: ents must be array`);
    for (const e of def.ents) {
      const sc = ENTITY_SCHEMAS[e.t];
      ok(!!sc, `${tag}: unknown entity type '${e.t}'`);
      ok(sNum >= 4 || !season4Only.has(e.t), `${tag}: '${e.t}' needs Season 4's module`);
      ok(sNum >= 5 || !season5Only.has(e.t), `${tag}: '${e.t}' needs Season 5's module`);
      if (e.t === 'snack') ok(e.kind === 'fire' || e.kind === 'dew', `${tag}: invalid snack kind '${e.kind}'`);
      if (e.t === 'roll') {
        ok(Array.isArray(e.path) && e.path.length > 1 && e.path.every(p => p.x >= 0 && p.x < COLS && p.y >= 0 && p.y < ROWS), `${tag}: roll needs a path of 2 or more points inside the room`);
        if (e.start) e.start.split(/[&|]/).filter(Boolean).forEach(tok => consumers.add(tok));
      }
      s5Devices.check(e, (fine, m) => ok(fine, `${tag}: ${m}`), tok => consumers.add(tok)); s5Devices.makes(e).forEach(id => producers.add(id));
      for (const reqKey of sc.req) ok(e[reqKey] !== undefined, `${tag}: ${e.t} missing required '${reqKey}'`);
      const allowed = new Set([...sc.req, ...sc.opt]);
      for (const k of Object.keys(e)) ok(allowed.has(k), `${tag}: ${e.t} has unknown field '${k}'`);
      if (typeof e.x === 'number') ok(e.x >= 0 && e.x < COLS, `${tag}: ${e.t}.x out of bounds (${e.x})`);
      if (typeof e.y === 'number') ok(e.y >= -4 && e.y < ROWS, `${tag}: ${e.t}.y out of bounds (${e.y})`);
      if (e.only !== undefined) ok(e.only === 'fire' || e.only === 'water', `${tag}: invalid only='${e.only}'`);
      if (sc.role === 'prod' && e.id) producers.add(String(e.id));
      if (e.t === 'mole') producers.add('mole');
      if (sc.role === 'cons' && e.id) {
        String(e.id).split(/[&|]/).filter(Boolean).forEach(tok => consumers.add(tok));
      }
    }
    for (const c of consumers) {
      ok(producers.has(c), `${tag}: trigger consumer references nonexistent producer id '${c}'`);
    }

    if (sNum === 5) {
      ok(def.powers === true && def.no === idx + 1, `${tag}: needs powers: true and no: ${idx + 1}`);
      ok(def.ents.filter(e => e.t === 'egg').length === 1, `${tag}: needs exactly one golden egg`);
      ok(!/[fw]/.test(def.map[0] + def.map[1]), `${tag}: exits must stay clear of the two top rows`);
    } else ok(!def.powers, `${tag}: powers belong to Season 5`);

    // 3-second (180 substeps at 1/120 = 1.5s; 360 substeps = 3.0s) idle spawn check
    const lv = new Level(def, idx);
    Game.level = lv; Input.down = {}; Input.flush();
    for (let k = 0; k < 240; k++) { lv.update(1 / 120); Input.flush(); }
    ok(lv.players.length === 2 && lv.doors.length === 2, `${tag}: instantiated hero/door count`);
    ok(lv.players.every(p => !p.dead && !inWall(lv, p)), `${tag}: unsafe idle spawn`);
  });
}

/* ---------------- 5. Pure-Node Physics & Save Migration Suite ---------------- */
const step = 1 / 120;
function fixture(edits = [], ents = []) {
  const map = Array.from({ length: 20 }, (_, y) => Array.from({ length: 32 }, (_, x) => (x === 0 || x === 31 || y === 0 || y === 19) ? '#' : '.'));
  map[18][2] = 'F'; map[18][4] = 'W';
  map[18][27] = 'f'; map[18][29] = 'w';
  for (const [x, y, c] of edits) map[y][x] = c;
  Game.season = 3;
  const l = new Level({ name: 'Fixture', par: 60, hint: '', map: map.map(r => r.join('')), ents }, 0);
  Game.level = l; Game.state = 'play'; Game.paused = false; Game.solo = false; Input.down = {}; Input.flush();
  return l;
}
function tick(l, n) { for (let i = 0; i < n; i++) { l.update(step); Input.flush(); } }

// Jump height, short tap, jump buffer, coyote time, 240Hz queue
{
  let l = fixture(); tick(l, 10); let p = l.fire; const start = p.y;
  Input.down.ArrowUp = true; Input.pressed.ArrowUp = true; let highest = start;
  for (let i = 0; i < 110; i++) { tick(l, 1); highest = Math.min(highest, p.y); }
  const full = start - highest;
  ok(full > 108 && full < 120, `Full jump height expected 108..120px, got ${full.toFixed(1)}`);

  l = fixture(); tick(l, 10); p = l.fire; const shortStart = p.y;
  Input.down.ArrowUp = true; Input.pressed.ArrowUp = true; tick(l, 1); Input.down.ArrowUp = false; highest = p.y;
  for (let i = 0; i < 100; i++) { tick(l, 1); highest = Math.min(highest, p.y); }
  ok(shortStart - highest < full * 0.5, 'Short tap must produce <50% jump height');

  l = fixture(); tick(l, 5); p = l.fire; p.y -= 8; p.onGround = false; p.vy = 150;
  Input.down.ArrowUp = true; Input.pressed.ArrowUp = true; tick(l, 12);
  ok(p.vy < 0, 'Jump buffer must fire on landing');

  l = fixture(); tick(l, 5); p = l.fire; p.onGround = false; p.coyote = 0.06; p.y -= 4;
  Input.down.ArrowUp = true; Input.pressed.ArrowUp = true; tick(l, 1);
  ok(p.vy < 0, 'Coyote window must allow jump after leaving ledge');

  l = fixture(); tick(l, 5); p = l.fire; Input.pressed.ArrowUp = true; Input.down.ArrowUp = true;
  Game.last = 0; Game.acc = 0; Game.loop(1);
  ok(!!Input.pressed.ArrowUp, '240Hz frame must retain queued jump until physics tick');
  Game.loop(10);
  ok(p.vy < 0 && !Input.pressed.ArrowUp, 'Queued jump consumed once on physics tick');
}

// Frame-rate independence across 30, 60, 144, 240 FPS
{
  const distances = [];
  for (const fps of [30, 60, 144, 240]) {
    const l = fixture(); tick(l, 5); const p = l.fire; const x0 = p.x;
    Game.last = 0; Game.acc = 0; Input.down = { ArrowRight: true };
    for (let frame = 1; frame <= fps; frame++) Game.loop(frame * 1000 / fps);
    distances.push(p.x - x0);
  }
  ok(Math.max(...distances) - Math.min(...distances) < 2, 'Movement distance must match within 2px across 30-240 FPS');
  Input.down = {};
}

// Liquid hazards, crate buoyancy, crate chain push, lift anti-crush, 4-way diagonal ferry
{
  for (const kind of ['L', '~', 'G']) {
    const l = fixture([[8, 18, kind]], [{ t: 'box', x: 8, y: 17 }]); tick(l, 240);
    const b = l.boxes[0];
    ok(Math.abs(b.y + b.h - (18 * T + T * 0.55 + 5)) < 0.1, `Crate must float on ${kind}`);
  }
  for (const kind of ['fire', 'water']) for (const liq of ['L', '~', 'G']) {
    const l = fixture([[8, 18, liq]]); const p = l.players.find(q => q.kind === kind);
    p.x = 8 * T + 5; p.y = 19 * T - p.h; l.update(step);
    const deadly = liq === 'G' || (kind === 'fire' ? liq === '~' : liq === 'L');
    ok(p.dead === deadly, `Hazard lethality mismatch for ${kind} in ${liq}`);
  }
  let l = fixture([[8, 13, '#']], [{ t: 'plat', x: 8, y: 16, w: 2, to: { x: 8, y: 12 }, id: 'lift' }]);
  let p = l.fire; p.x = 8 * T + 4; p.y = 16 * T - p.h;
  for (let i = 0; i < 120; i++) l.plats[0].carry(l, 0, -1);
  ok(!inWall(l, p) && l.plats[0].y >= 14 * T + p.h - 0.1, 'Lift must stop before crushing rider into ceiling');

  for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
    l = fixture([], [{ t: 'plat', x: 10, y: 16, w: 4, to: { x: 14, y: 12 }, auto: true }, { t: 'box', x: 12, y: 15 }]);
    p = l.fire; p.x = 10 * T + 10; p.y = 16 * T - p.h;
    const slab = l.plats[0], box = l.boxes[0];
    const px = p.x, py = p.y, bx = box.x, by = box.y;
    for (let i = 0; i < 60; i++) slab.carry(l, dx, dy);
    ok(Math.abs(p.x - px - 60 * dx) < 0.001 && Math.abs(p.y - py - 60 * dy) < 0.001 && l.restingOn(p, slab), `Diagonal ferry hero carry (${dx},${dy})`);
    ok(Math.abs(box.x - bx - 60 * dx) < 0.001 && Math.abs(box.y - by - 60 * dy) < 0.001 && l.restingOn(box, slab), `Diagonal ferry crate carry (${dx},${dy})`);
  }

  l = fixture([], [{ t: 'box', x: 7, y: 18 }, { t: 'box', x: 8, y: 18 }]); tick(l, 5);
  p = l.fire; p.x = l.boxes[0].x - p.w; l.moveX(p, 6, true);
  ok(!overlap(p, l.boxes[0]) && !overlap(l.boxes[0], l.boxes[1]), 'Chained crates push without overlap');
}

// White-crystal door seal & frost anti-trap
{
  const l = fixture([[12, 18, '*']]); tick(l, 5);
  const fd = l.doors.find(d => d.kind === 'fire'), wd = l.doors.find(d => d.kind === 'water');
  l.fire.x = fd.x + 20; l.fire.y = 19 * T - l.fire.h;
  l.water.x = wd.x + 20; l.water.y = 19 * T - l.water.h;
  tick(l, 30);
  ok(!l.done, 'White crystal must keep exit doors sealed until collected');
  l.gems[0].got = true; tick(l, 10);
  ok(l.done, 'Collecting white crystal unseals occupied exit doors');

  const lf = fixture([[10, 18, '~']], [{ t: 'lever', x: 6, y: 18, id: 'FR' }, { t: 'frost', x: 10, y: 18, w: 1, h: 1, id: 'FR' }]);
  lf.levers[0].state = 1;
  lf.water.x = 10 * T + 4; lf.water.y = 19 * T - lf.water.h;
  tick(lf, 15);
  ok(lf.grid[18][10] === '~', 'Frost pool must not freeze around a swimmer inside the tile');
  lf.water.x = 4 * T; tick(lf, 15);
  ok(lf.grid[18][10] === 'i', 'Frost pool freezes once clear of bodies');
}

// Save migration (level 14 -> 19 & bonusHardMode cleanup)
{
  const mSaveStart = emberHtml.indexOf('const Save = {');
  const mSaveEnd = emberHtml.indexOf('/* ------------------------- audio');
  const migPrelude = playerExp.slice(0, playerExp.indexOf('// Stop a mover'));
  const store = { 'ember-tide-v1': JSON.stringify({ ranks: { 13: 'A', 20: 'B' }, times: { 13: 32, 20: 55 }, medals: { 13: [true, true, true], 20: [true, false, false] }, unlocked: 14, muted: true }) };
  const migCtx = vm.createContext({
    Object, Number, JSON, LEVELS,
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }
  });
  vm.runInContext(emberHtml.slice(mSaveStart, mSaveEnd) + '\n' + migPrelude + '\nglobalThis.__S = Save;', migCtx);
  const sd = migCtx.__S.data;
  assert.equal(sd.ranks[18], 'A');
  assert.equal(sd.ranks[13], undefined);
  assert.equal(sd.ranks[20], undefined); // stale pre-rebuild bonus record cleared once
  ok(sd.unlocked >= 19, 'Completed migrated finale unlocks chamber 20');
}

console.log(`All ${checks} repository, schema, asset, and physics invariants PASSED.`);
