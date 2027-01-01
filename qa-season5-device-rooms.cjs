'use strict';
// Small test rooms for the devices of Realms II to IV: used by qa-season5-devices.cjs and, for pictures, by device-room.cjs.
// Not part of the game. room(ents, edits, more): walls all round, floor at row 19, Jay and Jac at the left, doors at the right.
const COLS = 32, ROWS = 20;
function room(ents = [], edits = [], more = {}) {
  const map = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => !x || !y || x === COLS - 1 || y === ROWS - 1 ? '#' : '.'));
  map[18][2] = 'F'; map[18][4] = 'W'; map[18][26] = 'f'; map[18][29] = 'w';
  for (const [x, y, c, w = 1, h = 1] of edits) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) map[y + j][x + i] = c;
  return { name: 'Device room', par: 60, hint: '', powers: true, map: map.map(r => r.join('')), ents, ...more };
}
// name -> { no: a room number of the realm (for its colours), def, shots }. A shot for device-room.cjs: act(lv, go, place) plays, `s` more seconds
// pass, then the picture is taken; `cut` [x, y, w, h] in tiles is the piece for the sheet, `label` its name there.
const ROOMS = {
  gust: { no: 16, def: room([{ t: 'gust', x: 7, y: 13, w: 16, h: 6, on: 3, off: 2 }, { t: 'gust', x: 25, y: 4, w: 3, h: 12, dir: 'up', off: 0 }, { t: 'box', x: 17, y: 18 }], [[1, 9, '#', 6], [10, 19, '~', 3]]), shots: [{ act: (l, go, place) => { place(l.fire, 19.2); place(l.water, 26); go(1.7); } }, { act: (l, go, place) => { go(1); place(l.water, 11, 13.5); go(.1); go(.3, { water: { jump: true } }); }, cut: [6, 10.5, 18, 9], label: 'Gust: Jay sheltered by a crate, Jac gliding' }] },
  seesaw: { no: 17, def: room([{ t: 'seesaw', x: 12, y: 18, w: 7 }, { t: 'box', x: 10, y: 14 }, { t: 'seesaw', x: 21, y: 18, w: 5 }, { t: 'target', x: 9, y: 8, id: 'A' }], [[16, 11, '#', 5]]), shots: [{ act: (l, go, place) => { place(l.water, 9.5, 18); place(l.fire, 15.4, 12); go(.25); }, cut: [6, 7, 12, 12], label: 'Seesaw and target' }] },
  bell: { no: 18, def: room([{ t: 'bell', x: 12, y: 10, len: 7, id: 'B' }, { t: 'crack', x: 17, y: 14, h: 5 }, { t: 'bell', x: 24, y: 6, len: 6 }], [[11, 9, '#', 3], [23, 5, '#', 3]]), shots: [{ act: (l, go, place) => { place(l.fire, 9); l.bells[0].v = 3.2; go(.3); }, cut: [7, 8, 12, 12], label: 'Bell with a rideable crown' }] },
  mill: { no: 20, def: room([{ t: 'mill', x: 15, y: 11, r: 5 }], [[1, 9, '#', 6], [24, 8, '#', 7]]), shots: [{ act: (l, go, place) => { const d = l.mills[0].arms[0]; place(l.fire, 15.5, d.y / 36); go(1.2); }, cut: [8, 4, 15, 15], label: 'Windmill' }] },
  sway: { no: 28, def: room([{ t: 'sway', x: 8, y: 13, w: 9 }, { t: 'box', x: 10, y: 11 }], [[1, 13, '#', 7], [17, 13, '#', 14]]), shots: [{ act: (l, go, place) => { place(l.fire, 13, 13); place(l.water, 14.4, 13); go(1); }, cut: [6, 9, 13, 9], label: 'Rope bridge' }] },
  storm: { no: 25, def: room([{ t: 'storm' }], [[12, 18, '#', 3], [20, 17, '#', 3, 2]]), shots: [{ act: (l, go, place) => { place(l.fire, 9); place(l.water, 13.5, 18); l.fire.x += 70; go(5.5); }, cut: [0, 4, 16, 16], label: 'Storm wall' }] },
  kite: { no: 19, def: room([{ t: 'pip', x: 6, y: 18 }, { t: 'snack', x: 8, y: 18, kind: 'dew' }, { t: 'gust', x: 5, y: 4, w: 22, h: 12, off: 0 }]), shots: [{ act: (l, go, place) => { const p = l.pips[0]; place(l.water, 9); p.target = l.water; go(3.2); }, cut: [6, 7, 16, 12], label: 'Kite Pip' }] },
  echo: { no: 31, def: room([{ t: 'echo', x: 8, y: 18, sec: 4 }, { t: 'button', x: 14, y: 18, id: 'A' }, { t: 'plat', x: 19, y: 15, h: 4, to: { x: 19, y: 11 }, id: 'A' }, { t: 'echo', x: 24, y: 18, who: 'water' }, { t: 'box', x: 17, y: 18 }], [[10, 13, '#', 4]]),
    shots: [{ act: (l, go, place) => { place(l.fire, 7.5); go(1.5, { fire: { dir: 1 } }); go(.6); } }, { act: (l, go, place) => { go(2); place(l.fire, 5); go(1.35, { fire: { dir: 1, jump: true } }); }, cut: [6, 11, 15, 9], label: 'Echo plate, recorded hero as an echo' }] },
  cart: { no: 32, def: room([{ t: 'cart', path: [{ x: 6, y: 18 }, { x: 12, y: 18 }, { x: 17, y: 14 }, { x: 24, y: 14 }], id: 'A', alt: { at: 1, path: [{ x: 22, y: 18 }], when: 'L', id: 'B' } }, { t: 'lever', x: 9, y: 18, id: 'L' }, { t: 'box', x: 11, y: 10 }], [[25, 15, '#', 5], [9, 11, '#', 4]]),
    shots: [{ act: (l, go, place) => { place(l.fire, 6.1, 18.5); place(l.water, 6.9, 18.5); go(2.7); }, cut: [5, 11, 15, 9], label: 'Mine cart with a branch' }] },
  cartloop: { no: 42, def: room([{ t: 'cart', loop: true, speed: 120, path: [{ x: 6, y: 16 }, { x: 24, y: 16 }, { x: 24, y: 9 }, { x: 6, y: 9 }], id: 'A' }], [[9, 14, '#', 12]]) },
  glow: { no: 33, def: room([{ t: 'glow', x: 7, y: 16, w: 3 }, { t: 'glow', x: 12, y: 14, w: 3, sec: 6 }, { t: 'glow', x: 17, y: 11, w: 3 }, { t: 'glow', x: 22, y: 15, w: 2, h: 3 }, { t: 'brazier', x: 18, y: 18, id: 'F' }], [], { dark: .6 }),
    shots: [{ act: (l, go, place) => { place(l.fire, 8.5, 15.7); place(l.water, 13.4, 13.7); l.braziers[0].on = true; go(.5); }, cut: [6, 9, 15, 11], label: 'Glowing platforms in a dark room' }] },
  chime: { no: 34, def: room([1, 3, 5, 2, 4].map((note, i) => ({ t: 'chime', x: 8 + 3 * i, y: 18, note })).concat([{ t: 'song', notes: [1, 3, 5], id: 'S', x: 15, y: 13 }, { t: 'echo', x: 6, y: 18, sec: 3 }])),
    shots: [{ act: (l, go, place) => { place(l.water, 24); place(l.fire, 7.9); go(1, { fire: { dir: 1 } }); }, cut: [6, 11, 17, 9], label: 'Chimes and the board with their song' }] },
  beat: { no: 46, def: room([{ t: 'beat', x: 7, y: 15, w: 3, phase: 0 }, { t: 'beat', x: 11, y: 13, w: 3, phase: 1 }, { t: 'beat', x: 15, y: 11, w: 3, phase: 0 }, { t: 'beat', x: 20, y: 16, w: 2, h: 3, phase: 1 }]),
    shots: [{ act: (l, go, place) => { place(l.fire, 8.5, 15); place(l.water, 6); go(2.1); }, cut: [6, 9, 17, 11], label: 'Heartbeat blocks: one set about to go' }] },
  shift: { no: 48, def: room([{ t: 'shift', id: 'A', blocks: [{ x: 8, y: 16, w: 3, h: 1, to: { x: 14, y: 13 } }, { x: 20, y: 15, w: 2, h: 3, to: { x: 20, y: 11 } }] }, { t: 'shift', every: 4, blocks: [{ x: 7, y: 9, w: 4, h: 1, to: { x: 16, y: 9 } }] }, { t: 'button', x: 6, y: 18, id: 'A' }, { t: 'box', x: 9, y: 13 }]),
    shots: [{ act: (l, go, place) => { place(l.water, 6.5); place(l.fire, 10.3, 16); go(.7); }, cut: [5, 10, 18, 10], label: 'Sliding scales rumble and show where to' }] },
  pour: { no: 47, def: room([{ t: 'pour', x: 9, y: 9, h: 10 }, { t: 'pour', x: 22, y: 12, h: 7, when: 'A' }, { t: 'lever', x: 27, y: 18, id: 'A' }, { t: 'gust', x: 5, y: 13, w: 16, h: 7, on: 3, off: 2 }], [[7, 19, 'L', 13], [1, 9, '#', 8], [12, 5, '#', 3]]),
    shots: [{ act: (l, go, place) => { place(l.water, 4, 9); place(l.fire, 4); go(3.1); place(l.fire, (l.clouds[0].deck.x + 45) / 36, l.clouds[0].deck.y / 36); go(.3); }, cut: [3, 9, 16, 11], label: 'Water on lava: a cloud rides the wind' }] },
  grown: { no: 49, def: room([{ t: 'pip', x: 7, y: 18, grown: true }, { t: 'brazier', x: 13, y: 18, id: 'F' }, { t: 'bramble', x: 20, y: 16, w: 1, h: 3 }, { t: 'iceblock', x: 24, y: 17, w: 1, h: 2 }], [[16, 12, '#', 5]]),
    shots: [{ act: (l, go, place) => { place(l.fire, 11.7); place(l.water, 17); go(1.4); }, cut: [7, 13, 12, 7], label: 'Grown Pip lights a bowl by itself' }, { act: (l, go, place) => { const p = l.pips[0]; go(1.5); place(l.water, (p.x + 17) / 36, p.y / 36 - .3); go(1, { water: { dir: 1 } }); }, cut: [9, 9, 11, 10], label: 'and carries whoever jumps on its back' }] },
  heart: { no: 60, def: room([{ t: 'heart', x: 11, y: 18, id: 'A' }, { t: 'heart', x: 17, y: 18, id: 'B' }]),
    shots: [{ act: (l, go, place) => { place(l.fire, 16.9); place(l.water, 18); go(.2); place(l.water, 11.1); place(l.fire, 15); go(.6); }, cut: [7, 13, 14, 7], label: 'Hearts: touched by one, woken by two' }] },
  sneeze: { no: 59, def: room([{ t: 'sneeze', end: 20 }], [[10, 18, '#', 3], [15, 17, '#', 2, 2]]),
    shots: [{ act: (l, go, place) => { place(l.fire, 7); place(l.water, 11.5, 18); l.fire.x += 70; go(5); }, cut: [0, 5, 15, 15], label: 'The sneeze' }, { act: (l, go, place) => { place(l.fire, 21); place(l.water, 22); go(1.45); } }] },
  copycat: { no: 45, def: room([{ t: 'copycat', x: 15, y: 13, id: 'K', plates: [{ x: 8, y: 18, phase: 1 }, { x: 23, y: 18, phase: 2, on: 'B' }] }, { t: 'button', x: 5, y: 18, id: 'B' }], [[13, 14, '#', 5]]),
    shots: [{ act: (l, go, place) => { place(l.water, 27); place(l.fire, 11); go(2.2); go(.5, { fire: { dir: -1 } }); go(1, { fire: { dir: 1, jump: true } }); go(5); }, cut: [3, 8, 18, 12], label: 'The Copycat, six seconds behind Jay' }] },
  mother: { no: 60, def: room([{ t: 'heart', x: 6, y: 18, id: 'H' }, { t: 'mother', x: 15, y: 17, id: 'M', back: { x: 12, y: 18, w: 7 } }, { t: 'shift', id: 'M', blocks: [{ x: 12, y: 18, w: 7, h: 1, to: { x: 12, y: 9 } }] }]),
    shots: [{ act: (l, go, place) => { place(l.fire, 6.2); place(l.water, 7); go(1); place(l.fire, 14, 18); place(l.water, 16, 18); go(4); }, cut: [3, 5, 18, 15], label: 'The mother dragon wakes' }] }
};
module.exports = { room, ROOMS };
