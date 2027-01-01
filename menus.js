'use strict';
/* =========================================================================
   menus.js — screens that sit on top of the game.
     Screens   stackable panels with a Back action, plus Screens.confirm()
     Continue, How to play, the win screen and the first-level coach
   ========================================================================= */

/* ------------------------- stackable screens ------------------------- */
const Screens = {
  stack: [], moving: false, answer: null,
  current() { return document.querySelector('.overlay.show')?.id || null; },
  go(id) { this.moving = true; try { if (id) UI.show(id); else UI.hideAll(); } finally { this.moving = false; } },
  open(id) {
    if (this.current() === id) return;
    this.stack.push({ id: this.current(), focus: document.activeElement });
    this.go(id);
  },
  back() {
    const from = this.stack.pop();
    if (!from) return false;
    const reply = this.answer; this.answer = null;
    this.go(from.id);
    if (from.focus && from.focus.isConnected) from.focus.focus({ preventScroll: true });
    if (reply) reply(false);
    return true;
  },
  // Resolves true only when the player presses the confirming button.
  confirm({ title, text, yes = 'OK', no = 'Cancel', danger = false }) {
    const ov = Menu.overlay('ovConfirm');
    ov.querySelector('h2').textContent = title; ov.querySelector('p').textContent = text;
    $('btnConfirmYes').textContent = yes; $('btnConfirmNo').textContent = no;
    $('btnConfirmYes').classList.toggle('danger', danger);
    return new Promise(resolve => {
      this.open('ovConfirm'); this.answer = resolve;
      $('btnConfirmNo').focus({ preventScroll: true });
    });
  },
  agree() { const reply = this.answer; this.answer = null; this.back(); if (reply) reply(true); }
};
Menu.overlay('ovConfirm', '<div class="card confirm-card" role="alertdialog" aria-labelledby="confirmTitle"><h2 id="confirmTitle"></h2><p class="tip"></p><div class="row"><button type="button" class="btn ghost" id="btnConfirmNo" data-back data-focus></button><button type="button" class="btn" id="btnConfirmYes"></button></div></div>');
$('btnConfirmNo').onclick = () => { Audio.click(); Screens.back(); };
$('btnConfirmYes').onclick = () => { Audio.click(); Screens.agree(); };
{
  // Any navigation that did not come from Screens closes the whole stack.
  const forget = () => { if (Screens.moving) return; Screens.stack.length = 0; const reply = Screens.answer; Screens.answer = null; if (reply) reply(false); };
  const show = UI.show, hide = UI.hideAll;
  UI.show = function (id) { forget(); show.call(this, id); };
  UI.hideAll = function () { forget(); hide.call(this); };
  const onKey = Game.onKey;
  Game.onKey = function (code) {
    if (Screens.stack.length) { if (code === 'Escape' || code === 'KeyP') Screens.back(); return; }
    onKey.call(this, code);
  };
}

/* ------------------------- continue ------------------------- */
const Continue = {
  stats() { return Save.data.stats = Save.data.stats || {}; },
  // The room played last, or the next one when that room is already cleared.
  target() {
    let last = this.stats().last;
    if (!last) {
      const played = Game.seasons().filter(t => Object.keys(Save.seasonData(t.id).ranks || {}).length).pop();
      if (!played) return null;
      last = { s: played.id, i: 0, solo: false };
    }
    const pack = Game.seasonPack(last.s);
    if (!pack || !pack.length) return null;
    const sd = Save.seasonData(last.s), open = Math.min(pack.length, sd.unlocked || 1);
    let i = clamp(last.i, 0, open - 1);
    if (!pack[i]) i = pack.findIndex(Boolean); // a season still being built has gaps
    if (sd.ranks && sd.ranks[i]) { const next = pack.findIndex((def, k) => def && k < open && !sd.ranks[k]); if (next >= 0) i = next; }
    return { s: last.s, i, solo: !!last.solo, name: pack[i].name };
  },
  refresh() {
    const t = this.target(), b = $('btnContinue');
    b.hidden = !t;
    $('btnPlay').classList.toggle('ghost', !!t);
    if (t) $('continueLabel').textContent = `Season ${t.s} · Level ${t.i + 1}, ${t.name} · ${t.solo ? 'Solo' : 'Co-op'}`;
  }
};
Bus.on('level:start', ({ level, restart }) => {
  if (restart || level.custom || window.NetCoop?.active) return;
  Continue.stats().last = { s: level.season, i: level.index, solo: Game.solo }; Save.save();
});
$('btnContinue').onclick = () => {
  const t = Continue.target(); if (!t) return;
  if (window.NetCoop?.active) NetCoop.disconnectAll(true);
  Audio.init(); Audio.resume(); Audio.click();
  Game.solo = t.solo; if (Game.season !== t.s) Game.setSeason(t.s); Game.startLevel(t.i);
};
{
  const show = UI.show;
  UI.show = function (id) { if (id === 'ovTitle') Continue.refresh(); show.call(this, id); };
}
addEventListener('load', () => {
  const t = Continue.target();
  if (t && t.s !== Game.season) Game.setSeason(t.s);
  Continue.refresh();
});

/* ------------------------- how to play ------------------------- */
const KEY_NAMES = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt', Escape: 'Esc', Space: 'Space', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' };
// The label printed on whichever key currently does this job.
const keyFor = code => { const key = typeof Keys !== 'undefined' ? Keys.keyOf(code) : code; return KEY_NAMES[key] || key.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '); };
const kbd = (...codes) => codes.map(c => `<kbd>${keyFor(c).replace(/[<&]/g, m => m === '<' ? '&lt;' : '&amp;')}</kbd>`).join('');
const isTouch = () => matchMedia('(pointer:coarse)').matches;
function buildHowTo() {
  const touch = isTouch();
  const hero = (cls, name, safe, danger, codes, side) => `<section class="how-hero ${cls}"><h3>${name}</h3>
    <p class="how-keys">${touch ? side : `${kbd(codes[0], codes[1])} move ${kbd(codes[2])} jump`}</p><p>${safe}<br>${danger}</p></section>`;
  $('ovHow').querySelector('.how-body').innerHTML = `
    <div class="how-heroes">
      ${hero('water', 'Water Jac', 'Safe in water.', 'Lava is deadly.', ['KeyA', 'KeyD', 'KeyW'], 'Right-hand buttons')}
      ${hero('fire', 'Fire Jay', 'Safe in lava.', 'Water is deadly.', ['ArrowLeft', 'ArrowRight', 'ArrowUp'], 'Left-hand buttons')}
    </div>
    <ul class="how-list">
      <li><b>Goal</b><span>Bring both heroes to their own doors. Green goo is deadly to both.</span></li>
      <li><b>New moves</b><span>In Season 5, press jump again in the air. Jay dashes. Jac glides while you hold it. Jump from the same spot as a partner who stands still for a steam hop. A fallen hero floats back in a bubble: touch it.</span></li>
      <li><b>Crystals</b><span>Orange ones are Jay's, blue ones are Jac's. A white crystal seals the doors until someone takes it.</span></li>
      <li><b>Switches</b><span>Walk through a lever to push it. Stand on a button, or park a crate on it.</span></li>
      <li><b>Solo</b><span>${touch ? 'Tap ⇄' : `Press ${kbd('ShiftLeft')}`} to swap heroes.${touch ? '' : ' Either set of keys moves the active one.'}</span></li>
      <li><b>Fairies</b><span>Drag one${touch ? '.' : `, or fly it with ${kbd('KeyI', 'KeyJ', 'KeyK', 'KeyL')}. ${kbd('KeyU')} picks the next fairy.`}</span></li>
      <li><b>Gamepad</b><span>Stick to move, A to jump, a shoulder button to swap. Two pads, two heroes.</span></li>
      ${touch ? '' : `<li><b>Keys</b><span>${kbd('KeyR')} restart, ${kbd('Escape')} pause, ${kbd('KeyH')} show what each switch controls, ${kbd('KeyM')} mute.</span></li>`}
      <li><b>Rank A</b><span>Every crystal, under par time.</span></li>
    </ul>`;
}
Menu.overlay('ovHow', '<div class="card panel-card"><header class="panel-head"><h2>How to play</h2><button type="button" class="btn ghost small" data-back data-focus>Done</button></header><div class="how-body panel-body"></div></div>');
$('ovHow').querySelector('[data-back]').onclick = () => { Audio.click(); Screens.back(); };
Menu.titleButton('btnHow', 'How to play', () => { buildHowTo(); Screens.open('ovHow'); });

/* ------------------------- win screen ------------------------- */
const WinScreen = {
  advice(level, rank) {
    if (level.assisted) return 'Cleared with assist. The next level is open. Play without assist to earn a rank and medals.';
    const left = level.gems.filter(g => !g.got).length, over = level.time - level.def.par;
    if (rank === 'A') return level.deaths ? 'Rank A. Finish without a death for the Flawless medal.' : 'Every medal earned in one run.';
    const need = [];
    if (left) need.push(`collect ${left} more crystal${left > 1 ? 's' : ''}`);
    if (over > 0) need.push(`finish ${Math.ceil(over)}s faster`);
    return 'For an A: ' + need.join(' and ') + '.';
  },
  count(el, to, format) {
    const t0 = performance.now(), token = this.run;
    const tick = now => { if (token !== this.run) return; const k = clamp((now - t0) / 700, 0, 1), e = 1 - (1 - k) ** 3; el.textContent = format(to * e); if (k < 1) requestAnimationFrame(tick); else el.textContent = format(to); };
    requestAnimationFrame(tick);
  },
  run: 0,
  show(level, before) {
    this.run++;
    const rank = $('winRank').textContent, best = $('winBest'), secs = v => v.toFixed(1) + 's';
    $('winAdvice').textContent = this.advice(level, rank);
    $('ovWin').classList.toggle('assisted', !!level.assisted);
    const now = Save.seasonData().times?.[level.index];
    best.textContent = now ? fmtTime(now) : '–';
    const delta = document.createElement('small');
    delta.textContent = level.assisted ? 'assisted run' : !before ? 'first clear' : level.time < before ? secs(before - level.time) + ' faster' : level.time > before ? secs(level.time - before) + ' slower' : 'matched';
    delta.className = !level.assisted && (!before || level.time < before) ? 'good' : '';
    best.append(delta);
    if (motionPreference.matches) return;
    const total = level.gems.filter(g => g.kind !== 'white'), got = total.filter(g => g.got).length;
    this.count($('winTime'), level.time, fmtTime);
    if (got) this.count($('winGems'), got, v => Math.round(v) + '/' + total.length);
    const stars = [...$('winStars').querySelectorAll('.on')];
    $('ovWin').querySelector('.win-grade').classList.remove('pop'); void $('ovWin').offsetWidth;
    $('ovWin').querySelector('.win-grade').classList.add('pop');
    stars.forEach((s, i) => { s.style.animationDelay = 0.35 + i * 0.16 + 's'; Audio.tone(660 * 1.25 ** i, 0.18, 'triangle', 0.12, 0, 0.4 + i * 0.16); });
  }
};
{
  const complete = Game.levelComplete;
  Game.levelComplete = function (level) {
    const was = this.state, before = Save.seasonData().times?.[level.index];
    complete.call(this, level);
    if (was === 'play' && this.state === 'win') WinScreen.show(level, before);
  };
}

/* ------------------------- first-level coach ------------------------- */
// Short prompts for the first three rooms. Each waits for the action it describes.
const Coach = {
  el: null, level: null, steps: [], at: 0, clock: 0,
  script(level) {
    const touch = isTouch(), solo = Game.solo, f = level.fire, w = level.water, home = { f: f.x, w: w.x };
    const moved = (p, x) => Math.abs(p.x - x) > 40, jac = touch ? 'right buttons' : kbd('KeyA', 'KeyD'), jay = touch ? 'left buttons' : kbd('ArrowLeft', 'ArrowRight');
    if (level.index === 0) return [
      solo ? [`Move ${touch ? 'with the left buttons' : 'with ' + jay + ' or ' + jac}.`, () => moved(f, home.f) || moved(w, home.w)]
        : [`Fire Jay moves with ${touch ? 'the ' + jay : jay}. Water Jac moves with ${touch ? 'the ' + jac : jac}.`, () => moved(f, home.f) && moved(w, home.w)],
      [`Jump with ${touch ? '▲' : solo ? kbd('ArrowUp') + ' or ' + kbd('KeyW') : kbd('ArrowUp') + ' for Jay, ' + kbd('KeyW') + ' for Jac'}. Hold it to jump higher.`, () => f.vy < -300 || w.vy < -300],
      ...(solo ? [[`You play both heroes. ${touch ? 'Tap ⇄' : 'Press ' + kbd('ShiftLeft')} to swap.`, () => Game.active === 'water']] : []),
      ['Jay can walk through lava. Jac can walk through water. Jump over the other one.', () => f.x > 16 * T && w.x > 16 * T],
      ['Stand on the red button to raise the lift. Your partner rides it up.', () => level.levers[0].state],
      ['The lever raised a second lift. Take both heroes to their own doors.', () => level.done]
    ];
    if (level.index === 1) return [
      ['Walk into a crate to push it.', () => level.boxes.some((b, i) => Math.abs(b.x - level.def.ents.filter(e => e.t === 'box')[i].x * T) > 24)],
      ['Crates float. Push one into a pool and use it as a step.', () => level.buttons[0].pressed],
      ['The gate stays open while something sits on the button.', () => level.done]
    ];
    if (level.index === 2) return [
      ['Green goo hurts both heroes. Never touch it.', () => this.clock > 6],
      ['Levers and buttons can share a gate. Either one opens it.', () => level.levers[1].state],
      ['The ferry never stops. Wait for it, then step on.', () => level.done]
    ];
    return [];
  },
  /* Season 5: each new move is explained once, in the room that needs it. [who may see it online, text, done] */
  scripts: {
    5(level) {
      const solo = Game.solo, f = level.fire, w = level.water, mine = window.NetCoop?.active ? NetCoop.ownHero() : null, pad = typeof Pads !== 'undefined' && Pads.slots.length;
      // The button that really makes this hero jump right now.
      const jump = kind => isTouch() ? '▲' : pad && (Pads.slots.length > 1 || solo || (kind === 'fire') !== Pads.flipped) ? '<kbd>A</kbd>' : solo ? kbd('ArrowUp') + ' or ' + kbd('KeyW') : kbd(mine || kind === 'fire' ? 'ArrowUp' : 'KeyW');
      const swap = pad ? 'a shoulder button' : isTouch() ? '⇄' : kbd('ShiftLeft');
      const at0 = { hops: f.hops + w.hops, eggs: level.cracks.length };
      const seen = (key, test) => () => this[key] = this[key] || test();
      this.dashed = this.glided = this.bounced = this.hung = false;
      const room = {
        1: [
          ['fire', `The water is too wide to jump. Jay can dash: jump, then press ${jump('fire')} again in the air!`, seen('dashed', () => f.dashT > 0)],
          ...(solo ? [[null, `Now bring Jac. Swap with ${swap}.`, () => Game.active === 'water' || w.x > 15 * T]] : []),
          [null, 'Jay’s lever makes the steps. Climb up together.', () => w.y < 9 * T && w.x > 21 * T],
          ['water', `Jac can glide: jump, then press ${jump('water')} again in the air and hold it!`, seen('glided', () => w.gliding)],
          [null, 'If someone falls, they float back in a bubble. Touch it!', () => level.levers[1].state === 0]
        ],
        2: [
          [null, solo ? `Steam hop! Put both heroes on the same spot below the ledge. Swap with ${swap}, then jump.` : `Steam hop! One hero stands still. The other goes to the same spot and jumps with ${mine ? jump(mine) : jump('fire') + (jump('fire') === jump('water') ? '' : ' or ' + jump('water'))}.`, () => f.hops + w.hops > at0.hops],
          [null, 'Now Jay can reach his lever up there. It drops steps for Jac.', () => level.levers[0].state],
          [null, 'On the next ledge it is Jac who must go first.', () => level.levers[1].state]
        ],
        3: [[null, 'Jump on a mushroom and keep bouncing. Each bounce goes higher.', seen('bounced', () => f.vy < -700 || w.vy < -700)], [null, 'Jay goes up on the left, Jac on the right. Each lever helps the other one.', () => level.levers[0].state && !level.levers[1].state]],
        5: [
          [null, 'Walk into the egg to start it rolling.', () => level.rolls[0].going],
          ['fire', `Cracked stone! Jay breaks it with a dash: jump, then ${jump('fire')} again in the air.`, () => level.cracks[0].on],
          ['water', `Glide over the lava: jump, then hold ${jump('water')} in the air. Jac’s lever makes the bridge.`, () => level.levers[0].state]
        ],
        4: [
          ['fire', 'Jump to the vine and hold on. Keep one direction pressed: the swing grows by itself.', seen('hung', () => !!f.ride || f.x > 20 * T)],
          ['fire', `Let go on the way up with ${jump('fire')}. Jac can swim, Jay cannot!`, () => f.x > 20 * T && f.onGround],
          [null, 'Jac’s button under water opens the gate. Jay’s dash breaks the stone, then it stays open.', () => level.cracks[0].on]
        ],
        6: [
          [null, 'Go down to the right. Pip stops at the edge, right on the button!', () => level.cracks[0].on],
          ['water', 'Jac waters the little plant in the den. It opens the way for good.', () => level.plants[0].on]
        ],
        7: [
          ['water', 'Lead Pip to the pepper, then walk on: his fire goes the way he walks.', () => level.thorns.slice(0, 3).some(c => c.state)],
          ['fire', 'Jay’s buttons up here make the bridges below. Hold them for Jac!', () => level.braziers[0].on]
        ],
        11: [
          [null, 'Push the crate onto the mushroom.', () => level.boxes.some(b => b.vy < -300)],
          [null, 'Jac’s button in the pond shuts the hatch. Wait until the crate is above it!', () => level.boxes.some(b => b.y < 12 * T && b.vy === 0)]
        ],
        12: [[null, 'Jac can wade through the pool. Jay and Pip need a bridge: its button is upstairs.', () => w.x > 25 * T], ['fire', 'Lead Pip to the blue dew drop and hold on to him.', () => f.ride || level.thorns.some(c => c.state)]],
        15: [
          [null, 'Grumble digs after whoever runs. When the ground shakes, jump over a cracked stone!', () => level.moles[0].state === 'dizzy'],
          [null, solo ? `He is dizzy! Both heroes on one spot beside him, swap with ${swap}, and steam hop onto his hat.` : 'He is dizzy! Steam hop together onto his hat.', () => level.moles[0].hats < 3]
        ],
        // Realm II
        16: [[null, 'Yellow arrows: the wind is coming. Jump, and it carries you!', () => level.players.some(p => p.x > 17 * T)]],
        17: [[null, 'One stands on the low end, the other jumps on the high end!', () => level.seesaws.some(s => s.throws)]],
        18: [['fire', 'Jump and dash into the bell: it breaks the cracked stone.', () => level.cracks[0].on]],
        19: [['fire', 'Lead Pip to the dew drop, then touch him and hold on!', () => level.pips[0].hero]],
        20: [[null, 'Hop on a sail when it comes by, hop off when it is high.', () => level.players.some(p => p.onGround && p.y < 9 * T)]],
        22: [[null, 'Stay close behind the crate and push: no wind there!', () => level.boxes[0].y > 16.5 * T || level.boxes[0].x > 20 * T]],
        28: [[null, 'Meet in the middle of the rope, then steam hop!', () => level.players.some(p => p.hops)]],
        30: [
          ['water', 'When he blows, drop to the floor and ride to the far wall.', () => level.barons[0].hits || w.gliding],
          ['water', 'Glide up the wall, fly over him and pull his tassel!', () => level.barons[0].hits || level.barons[0].state === 'dizzy'],
          ['fire', 'Once he is dizzy, jump and dash into the bell: BONG!', () => level.barons[0].hits]
        ],
        // Realm III
        31: [
          ['fire', 'The crystal clock remembers you! Touch it, then run to the red button and wait.', () => level.echoes[0].state !== 'idle'],
          [null, 'Now wait at the gate. Your echo does it all again and holds the button for you.', () => !level.barriers[0].active],
          [null, 'The same trick again: clock, button, then onto the lift while your echo holds it.', () => level.players.some(p => p.onGround && p.y < 8 * T)],
          [null, 'Each of you has a lever for the other one’s gate.', () => level.barriers.slice(1).every(b => !b.active)]
        ],
        32: [
          ['fire', 'Jay lights the clock rune, then jumps into the cart. Hurry through the gate!', () => level.levers[0].state],
          ['water', 'The cart comes to whoever waits at its rail. Jac rides too.', () => w.deck === level.carts[0].deck],
          ['water', 'Jac can brake: run against the ride and the cart stops. Stop below the lever!', () => !level.barriers[1].active]
        ],
        33: [
          [null, 'Touch a dark stone and it glows. It is solid only while it glows!', () => level.glows.some(g => g.on)],
          [null, 'Jay climbs over the lava side, Jac over the water. Each lever lays a bridge for the other.', () => level.bridges.every(b => b.active)]
        ],
        38: [
          [null, 'One rides. The other holds the button: then the arrow turns and the cart goes uphill.', () => level.carts[0].side.on],
          [null, 'Now the one up there helps the one down here.', () => level.players.every(p => p.y < 9 * T)]
        ],
        39: [
          [null, 'Ring the crystals in order: 1 red, 2 orange, 3 yellow, 4 green, 5 blue.', () => level.songs[0].k > 1],
          ['water', 'The yellow one is far away. Record Jac ringing it, then run back down!', () => level.songs[0].on]
        ],
        42: [
          ['water', 'Jac steers the cart: run against the ride to brake, let go to roll on.', () => level.carts[0].mode === 'halt'],
          ['fire', 'Waterfalls push Jay off! Hop out before one, and back in after it.', () => f.deck === level.carts[0].deck]
        ],
        45: [
          ['fire', 'It does what Jay did six seconds ago. Run over the glowing plate, then get away!', () => level.copycats[0].hits > 0],
          [null, 'Stand still and it cannot hurt you. Now Jay holds the button, and Jac runs over the other plate.', () => level.copycats[0].hits > 1],
          [null, 'Two kittens! Be on both plates at the same time, then both run.', () => level.copycats[0].hits > 2]
        ],
        // Realm IV
        46: [[null, 'Two sets of stones take turns. When yours starts to blink, jump to the next one!', () => level.players.some(p => p.onGround && p.y < 11 * T)]],
        47: [
          ['water', 'Jac’s rune lets water fall on the lava. Look: a cloud!', () => level.clouds.some(c => c.life > 0)],
          ['fire', 'Wait until the water stops. Then hop on the cloud: it carries you up.', () => f.deck?.cloud || f.y < 12 * T]
        ],
        48: [[null, 'One of you stands on the gold scale. Hold it, and the floor slides into stairs!', () => level.shifts[0].side === 1]],
        55: [
          ['fire', 'Jay dashes through the cracked stone. His rune tickles her nose!', () => level.sneezes[0].ah > 0],
          [null, 'Run! Jac steam hops from Jay onto the nose. Her rune makes a step for Jay.', () => w.x > 25 * T],
          [null, 'Both of you to the tip of her nose!', () => level.sneezes[0].thrown]
        ],
        57: [
          [null, 'Leap onto Pip’s back! Steer left and right: Pip flies for three seconds.', () => level.pips[0].flight > 0],
          [null, 'Pip lights the torch all by itself. Then the bridges appear.', () => level.braziers[0].on]
        ],
        60: [
          [null, 'Touch a heart together and it wakes. On the left: Jay steam hops up to the lever.', () => level.hearts.some(h => h.on)],
          [null, 'One voice sings! Wake the other hearts in any order you like.', () => level.hearts.filter(h => h.on).length > 1]
        ],
        8: [
          [null, 'Pip follows whoever is nearer. Lead Pip to the blue dew drop, and stay close.', () => level.pips[0].balloon > 0 || level.pips[0].hero],
          [null, `Touch Pip to hold on. Press ${mine ? jump(mine) : jump('fire') + (solo || jump('fire') === jump('water') ? '' : ' or ' + jump('water'))} to let go over a ledge.`, () => level.players.some(p => p.onGround && p.y < 8 * T)],
          [null, 'Only Pip fits the little tunnel. Stand above the button, and Pip goes in. Your partner takes the lift!', () => level.players.every(p => p.y < 8 * T)]
        ]
      }[level.def.no] || [];
      return room.filter(([who]) => !who || !mine || who === mine).map(s => s.slice(1));
    }
  },
  start(level, restart) {
    const keep = restart && this.room === level.index && this.of === level.season ? this.at : 0; // a restart keeps your place
    this.stop(); this.room = level.index; this.of = level.season;
    const sd = Save.seasonData(level.season), extra = this.scripts[level.season];
    if (level.custom || Continue.stats().coachOff || Game.level !== level || sd.ranks[level.index]) return;
    if (!extra && (level.season !== 1 || level.index > 2 || window.NetCoop?.active)) return;
    this.level = level; this.steps = extra ? extra.call(this, level) : this.script(level); this.at = keep; this.clock = 0;
    if (keep >= this.steps.length) return this.stop();
    $('toast').classList.remove('show'); this.paint();
  },
  paint() { this.el.hidden = !this.level; if (this.level) this.el.querySelector('p').innerHTML = this.steps[this.at][0]; },
  stop() { this.level = null; if (this.el) this.el.hidden = true; },
  tick(level) {
    if (this.level !== level) return;
    this.clock += 1 / 60;
    if (level.done || Game.state !== 'play') return this.stop();
    if (!this.steps[this.at][1]()) return;
    if (++this.at >= this.steps.length) return this.stop();
    this.paint(); Audio.tone(880, 0.09, 'sine', 0.08);
  }
};
Coach.el = document.createElement('div'); Coach.el.id = 'coach'; Coach.el.hidden = true; Coach.el.setAttribute('role', 'status');
Coach.el.innerHTML = '<p></p><button type="button">Hide tips</button>';
Coach.el.querySelector('button').onclick = e => { Continue.stats().coachOff = true; Save.save(); Coach.stop(); e.currentTarget.blur(); };
$('stage').append(Coach.el);
Bus.on('level:start', ({ level, restart }) => Coach.start(level, restart));
Bus.on('arcade:start', () => Coach.stop());
{
  const toMap = Game.toMap;
  Game.toMap = function () { Coach.stop(); toMap.call(this); };
  const hud = UI.hud;
  UI.hud = function (level) { hud.call(this, level); Coach.tick(level); };
}

/* ------------------------- offline play ------------------------- */
// Only on a real site: files opened from disk have no service worker.
if (/^https?:$/.test(location.protocol) && 'serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
