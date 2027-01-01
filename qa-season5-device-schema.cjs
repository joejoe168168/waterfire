// Fields of the Season 5 devices of Realms II to IV, for check-invariants.cjs and qa-season5-devices.cjs.
// SCHEMAS: what each entity needs and may have; USES: the fields that hold a trigger expression; check(): the rest of the rules.
'use strict';
const COLS = 32, ROWS = 20;
const SCHEMAS = {
  // Realm II (season5-mechanics-2.js)
  gust:    { req: ['t', 'x', 'y', 'w', 'h'], opt: ['dir', 'on', 'off', 'phase', 'force', 'when', 'until', 'crates'], role: 'none' },
  seesaw:  { req: ['t', 'x', 'y'], opt: ['w', 'low'], role: 'none' },
  bell:    { req: ['t', 'x', 'y', 'len'], opt: ['id'], role: 'prod' },
  mill:    { req: ['t', 'x', 'y', 'r'], opt: ['arms', 'sec', 'dir', 'when'], role: 'none' },
  sway:    { req: ['t', 'x', 'y', 'w'], opt: [], role: 'none' },
  target:  { req: ['t', 'x', 'y'], opt: ['id'], role: 'prod' },
  storm:   { req: ['t'], opt: ['from', 'speed', 'start'], role: 'none' },
  baron:   { req: ['t', 'x'], opt: ['id'], role: 'prod' }, // season5-baron.js
  // Realm III (season5-mechanics-3.js)
  echo:    { req: ['t', 'x', 'y'], opt: ['sec', 'who'], role: 'none' },
  cart:    { req: ['t', 'path'], opt: ['speed', 'loop', 'id', 'alt'], role: 'prod' },
  glow:    { req: ['t', 'x', 'y', 'w'], opt: ['sec', 'h', 'when'], role: 'none' },
  chime:   { req: ['t', 'x', 'y', 'note'], opt: [], role: 'none' },
  song:    { req: ['t', 'notes', 'id'], opt: ['x', 'y'], role: 'prod' },
  // Realm IV (season5-mechanics-4.js)
  beat:    { req: ['t', 'x', 'y', 'w', 'phase'], opt: ['h', 'bpm', 'beats'], role: 'none' },
  shift:   { req: ['t', 'blocks'], opt: ['id', 'when', 'every'], role: 'cons' },
  pour:    { req: ['t', 'x', 'y', 'h'], opt: ['when'], role: 'none' },
  pip:     { req: ['t', 'x', 'y'], opt: ['egg', 'hide', 'grown'], role: 'none' },
  heart:   { req: ['t', 'x', 'y', 'id'], opt: [], role: 'prod' },
  sneeze:  { req: ['t'], opt: ['from', 'speed', 'start', 'end', 'warn', 'hurry'], role: 'none' },
  // Room 45 (season5-copycat.js)
  copycat: { req: ['t', 'x', 'y', 'id', 'plates'], opt: [], role: 'prod' },
  // Rooms 55 and 60 (season5-mother.js)
  mother:  { req: ['t', 'x', 'y', 'id', 'back'], opt: [], role: 'prod' }
};
const USES = { gust: e => [e.when, e.until], mill: e => [e.when], storm: e => [e.start], cart: e => [e.alt?.when], glow: e => [e.when], copycat: e => e.plates.map(p => p.on), shift: e => [e.when], pour: e => [e.when], sneeze: e => [e.start] };
const inside = p => Array.isArray(p) && p.length > 0 && p.every(q => q.x >= 0 && q.x < COLS && q.y >= 0 && q.y < ROWS);
const RULES = {
  gust: e => [!e.dir || ['left', 'right', 'up'].includes(e.dir), !e.force || e.force === 1 || e.force === 2, (e.on ?? 2.5) > 0 && (e.off ?? 2) >= 0],
  seesaw: e => [(e.w ?? 7) >= 3, !e.low || e.low === 'left' || e.low === 'right'],
  bell: e => [e.len >= 3, e.y + e.len < ROWS], mill: e => [e.r >= 2, (e.sec ?? 14) >= 6], sway: e => [e.w >= 4 && e.x + e.w <= COLS],
  echo: e => [!e.who || e.who === 'fire' || e.who === 'water', (e.sec ?? 6) >= 1 && (e.sec ?? 6) <= 12],
  cart: e => [inside(e.path) && e.path.length > 1, !e.alt || (inside(e.alt.path) && Number.isInteger(e.alt.at) && e.alt.at >= 0 && e.alt.at < e.path.length && !!e.alt.when)],
  glow: e => [(e.sec ?? 4) > 1], chime: e => [Number.isInteger(e.note) && e.note >= 1 && e.note <= 5], song: e => [Array.isArray(e.notes) && e.notes.length > 1 && e.notes.every(n => Number.isInteger(n) && n >= 1 && n <= 5)],
  beat: e => [e.phase === 0 || e.phase === 1, (e.beats ?? 4) * 60 / (e.bpm ?? 96) >= 1], pour: e => [e.h >= 2],
  shift: e => [inside(e.blocks) && inside(e.blocks.map(b => b.to)), !!(e.id || e.when || e.every), !e.every || e.every >= 2.5], sneeze: e => [!e.end || e.end < COLS - 3, !e.warn || (e.warn >= 2 && !!e.start && !(e.hurry < e.speed))],
  copycat: e => [inside(e.plates) && e.plates.length === 2, e.plates.map(p => p.phase).sort().join() === '1,2'],
  mother: e => [e.back.w >= 4 && e.back.x + e.back.w < COLS && e.back.y < ROWS]
};
// Switch names made by something other than `id`
const makes = e => e.t === 'cart' && e.alt?.id ? [e.alt.id] : [];
// ok(test, message); uses(name) is called for every switch name the entity listens to
function check(e, ok, uses = () => { }) {
  (RULES[e.t]?.(e) || []).forEach((fine, i) => ok(fine, `${e.t} breaks rule ${i + 1} of qa-season5-device-schema.cjs`));
  for (const expr of USES[e.t]?.(e) || []) if (expr) String(expr).split(/[&|]/).filter(Boolean).forEach(uses);
}
module.exports = { SCHEMAS, check, makes };
