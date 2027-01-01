'use strict';
/* =========================================================================
   achievements.js — trophies, lifetime stats and the screen that shows them.
   Everything is driven by Bus events. Other modules can call
   Trophies.award('id') or emit:
     workshop:save {} · workshop:clear {} · daily:complete { streak }
   ========================================================================= */
const Stats = {
  get data() { const s = Save.data.stats = Save.data.stats || {}; for (const [k, v] of Object.entries({ time: 0, gems: 0, white: 0, clears: 0, solo: 0, coop: 0, online: 0, hits: 0, rounds: 0, dailies: 0 })) if (typeof s[k] !== 'number') s[k] = v; s.deaths = s.deaths || {}; return s; },
  add(key, n = 1) { this.data[key] += n; },
  // Totals read straight from saved progress, so older saves count too.
  progress() {
    const out = { cleared: 0, a: 0, flawless: 0, stars: 0, total: 0, finales: {}, realmsA: 0 };
    for (const { id } of Game.seasons()) {
      const pack = Game.seasonPack(id), sd = Save.seasonData(id), size = 15; out.total += Object.keys(pack).length;
      const ranks = pack.map((_, i) => sd.assisted?.[i] ? null : sd.ranks?.[i]);
      pack.forEach((_, i) => { if (sd.ranks?.[i]) out.cleared++; if (ranks[i] === 'A') out.a++; if (sd.medals?.[i]?.[1]) out.flawless++; });
      if (sd.ranks?.[pack.length - 1]) out.finales[id] = true;
      if (id === 5) out.eggs = Object.values(sd.eggs || {}).filter(v => v === true).length;
      for (let i = 0; i + 5 <= pack.length; i += size) { const part = ranks.slice(i, i + size); if (part.every(r => r === 'A') && Object.keys(part).length === part.length) out.realmsA++; } // a realm with rooms still to come does not count
    }
    return out;
  }
};

const Trophies = {
  queue: [], showing: false,
  list: [
    ['Campaign', [
      ['first', '🚪', 'Through the doors', 'Clear any level.', p => p.cleared >= 1],
      ['ten', '🧭', 'Finding a rhythm', 'Clear 10 levels.', p => p.cleared >= 10],
      ['fifty', '⛰️', 'Seasoned', 'Clear 50 levels.', p => p.cleared >= 50],
      ['hundred', '🗺️', 'Well travelled', 'Clear 100 levels.', p => p.cleared >= 100],
      ['finale1', '🌿', 'The Grand Temple', 'Clear the last level of Season 1.', p => p.finales[1]],
      ['finale2', '✨', 'Celestial Confluence', 'Clear the last level of Season 2.', p => p.finales[2]],
      ['finale3', '🌌', 'Odyssey complete', 'Clear the last level of Season 3.', p => p.finales[3]],
      ['finale4', '⛈️', 'The Storm Crown', 'Clear the last level of Season 4.', p => p.finales[4], () => !!Game.seasonPack(4)?.length],
      ['golden', '🥚', 'Egg hunter', 'Find three golden eggs in Season 5.', p => p.eggs >= 3, () => !!Game.seasonPack(5)?.length]
    ]],
    ['Mastery', [
      ['rankA', '🅰️', 'Top marks', 'Earn a rank A.', p => p.a >= 1],
      ['rankA25', '🎖️', 'Straight A team', 'Earn 25 rank A clears.', p => p.a >= 25],
      ['rankA100', '👑', 'Hall of fame', 'Earn 100 rank A clears.', p => p.a >= 100],
      ['realmA', '🏛️', 'Realm keeper', 'Rank A on 15 levels in a row.', p => p.realmsA >= 1],
      ['flawless10', '🕊️', 'Untouched', 'Earn the no-death medal on 10 levels.', p => p.flawless >= 10],
      ['triple', '🔱', 'Triple crown', 'Earn all three medals in a single run.'],
      ['half', '⚡', 'Ahead of time', 'Rank A in half the par time.'],
      ['photo', '📸', 'Photo finish', 'Beat par with less than a second to spare.'],
      ['stubborn', '🪨', 'Never give up', 'Clear a level after 10 deaths in it.']
    ]],
    ['Along the way', [
      ['gems', '💎', 'Crystal hoard', 'Collect 500 crystals.', (p, s) => s.gems >= 500],
      ['white', '🤍', 'Seal breaker', 'Take 25 white crystals.', (p, s) => s.white >= 25],
      ['goo', '🟢', 'Goo enthusiast', 'Fall in the goo 25 times.', (p, s) => (s.deaths.goo || 0) >= 25],
      ['hours', '⏳', 'Temple regular', 'Play for five hours.', (p, s) => s.time >= 18000]
    ]],
    ['Together', [
      ['coop', '🤝', 'Better together', 'Clear a level in co-op.', (p, s) => s.coop >= 1],
      ['solo', '🎭', 'Two-hero act', 'Clear 10 levels in Solo.', (p, s) => s.solo >= 10],
      ['online', '📡', 'Long distance', 'Clear a level in an online room.', (p, s) => s.online >= 1],
      ['perfectPair', '💞', 'Perfect pair', 'Rank A without a death in co-op.']
    ]],
    ['Arcade and workshop', [
      ['coin', '🎮', 'One more round', 'Finish an arcade round.', (p, s) => s.rounds >= 1],
      ['cabinet', '🕹️', 'Full cabinet', 'Play every arcade game.', () => Arcade.games.length > 1 && Arcade.games.every(g => Save.data.arcade?.plays?.[g.id])],
      ['record', '🏅', 'Personal best', 'Beat one of your arcade records.'],
      ['builder', '🔨', 'Architect', 'Save a level in the Workshop.', null, () => !!$('btnWorkshop')],
      ['tested', '🧪', 'Quality tested', 'Clear a Workshop level.', null, () => !!$('btnWorkshop')],
      ['daily', '📅', 'Daily visitor', 'Finish a daily challenge.', (p, s) => s.dailies >= 1, () => !!$('btnDaily')],
      ['streak', '🔥', 'Seven in a row', 'Finish the daily seven days running.', null, () => !!$('btnDaily')]
    ]]
  ],
  all() { return this.list.flatMap(([, rows]) => rows).filter(r => !r[5] || r[5]()); },
  get earned() { return Save.data.achievements = Save.data.achievements || {}; },
  award(id, quiet = false) {
    if (this.earned[id]) return false;
    const row = this.list.flatMap(([, rows]) => rows).find(r => r[0] === id); if (!row) return false;
    this.earned[id] = Date.now(); Save.save();
    if (!quiet) { this.queue.push(row); this.next(); }
    this.label(); return true;
  },
  check(quiet = false) { const p = Stats.progress(), s = Stats.data; for (const row of this.all()) if (row[4] && !this.earned[row[0]] && row[4](p, s)) this.award(row[0], quiet); },
  next() {
    if (this.showing || !this.queue.length) return;
    this.showing = true; const [, icon, name, text] = this.queue.shift(), pop = $('trophyPop');
    pop.querySelector('.badge').textContent = icon; pop.querySelector('b').textContent = name; pop.querySelector('.what').textContent = text;
    pop.classList.add('show'); [784, 988, 1175, 1568].forEach((f, i) => Audio.tone(f, 0.3, 'triangle', 0.09, 0, i * 0.08));
    setTimeout(() => { pop.classList.remove('show'); setTimeout(() => { this.showing = false; this.next(); }, 450); }, 3400);
  },
  label() { const b = $('btnTrophies'), rows = this.all(); if (b) b.textContent = `🏆 Trophies ${rows.filter(r => this.earned[r[0]]).length}/${rows.length}`; },
  draw() {
    const s = Stats.data, p = Stats.progress(), body = $('ovTrophies').querySelector('.panel-body'), h = Math.floor(s.time / 3600), m = Math.floor(s.time / 60) % 60;
    const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const grid = el('div', 'trophy-stats');
    for (const [label, value] of [['Time played', h ? `${h}h ${m}m` : `${m}m`], ['Levels cleared', `${p.cleared}/${p.total}`], ['Rank A', p.a], ['Crystals', s.gems], ['Lost to lava', s.deaths.lava || 0], ['Lost to water', s.deaths.water || 0], ['Lost to goo', s.deaths.goo || 0], ['Arcade rounds', s.rounds]]) {
      const d = el('div', ''); d.append(el('b', '', value), label); grid.append(d);
    }
    body.replaceChildren(grid);
    for (const [group, rows] of this.list) {
      const shown = rows.filter(r => !r[5] || r[5]()); if (!shown.length) continue;
      const list = el('div', 'trophy-list');
      for (const [id, icon, name, text] of shown) {
        const got = this.earned[id], card = el('div', 'trophy' + (got ? ' earned' : ''));
        const badge = el('span', 'badge', icon); badge.setAttribute('aria-hidden', 'true');
        card.append(badge, el('b', '', name), el('span', '', text)); card.setAttribute('role', 'group'); card.setAttribute('aria-label', `${name}. ${text} ${got ? 'Earned.' : 'Not earned yet.'}`); list.append(card);
      }
      body.append(el('h3', 'trophy-group', group), list);
    }
    body.scrollTop = 0;
  }
};
Menu.overlay('ovTrophies', '<div class="card panel-card"><header class="panel-head"><h2>Trophies</h2><button type="button" class="btn ghost small" data-back data-focus>Done</button></header><div class="panel-body" tabindex="0" aria-label="Stats and trophies"></div></div>');
$('ovTrophies').querySelector('[data-back]').onclick = () => { Audio.click(); Screens.back(); };
{ const pop = document.createElement('div'); pop.id = 'trophyPop'; pop.setAttribute('role', 'status'); pop.innerHTML = '<span class="badge" aria-hidden="true"></span><b></b><span class="what"></span>'; $('stage').append(pop); }
Menu.titleButton('btnTrophies', '🏆 Trophies', () => { Trophies.draw(); Screens.open('ovTrophies'); });

/* ------------------------- what happens in play ------------------------- */
Bus.on('level:gem', ({ level, gem }) => { if (level.replay) return; Stats.add('gems'); if (gem.kind === 'white') Stats.add('white'); });
Bus.on('level:death', ({ cause }) => { if (Game.state !== 'play') return; const d = Stats.data.deaths; d[cause] = (d[cause] || 0) + 1; Save.save(); });
Bus.on('level:hit', () => Stats.add('hits'));
Bus.on('level:complete', ({ level, rank }) => {
  const online = !!window.NetCoop?.active; Stats.add('clears'); Stats.add(online ? 'online' : Game.solo ? 'solo' : 'coop');
  if (!level.assisted) {
    const all = level.gems.every(g => g.got), spare = level.def.par - level.time;
    if (all && level.deaths === 0 && spare >= 0) { Trophies.award('triple'); if (online || !Game.solo) Trophies.award('perfectPair'); }
    if (rank === 'A' && level.time <= level.def.par / 2) Trophies.award('half');
    if (spare >= 0 && spare < 1) Trophies.award('photo');
    if (level.deaths >= 10) Trophies.award('stubborn');
  }
  Trophies.check(); Save.save();
});
Bus.on('arcade:end', ({ id, players, record }) => { Stats.add('rounds'); if (record && Trophies.bests[id + ':' + players]) Trophies.award('record'); Trophies.check(); Save.save(); });
Trophies.bests = {};
Bus.on('arcade:start', ({ id }) => { const key = id + ':' + Arcade.opts.players; Trophies.bests[key] = !!Save.data.arcade?.[key]; });
Bus.on('workshop:save', () => Trophies.award('builder'));
Bus.on('workshop:clear', () => Trophies.award('tested'));
Bus.on('daily:complete', ({ streak } = {}) => { Stats.add('dailies'); if (streak >= 7) Trophies.award('streak'); Trophies.check(); Save.save(); });
{
  let mark = performance.now(), unsaved = 0;
  setInterval(() => {
    const now = performance.now(), dt = Math.min(2, (now - mark) / 1000); mark = now;
    if (document.hidden || !((Game.state === 'play' && !Game.paused) || (Game.state === 'arcade' && !Arcade.paused && !Arcade.over))) return;
    Stats.add('time', dt); unsaved += dt; if (unsaved > 15) { unsaved = 0; Trophies.check(); Save.save(); }
  }, 1000);
}
// Progress from before trophies existed counts, without a burst of pop-ups.
addEventListener('load', () => { Trophies.check(true); Trophies.label(); });
