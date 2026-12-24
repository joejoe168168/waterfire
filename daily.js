'use strict';
/* =========================================================================
   daily.js — Daily Trial: three campaign rooms with a twist, the same for everyone on a UTC day.
   Fairness rules (re-proved by qa-workshop.cjs):
     - rooms come only from levels that have a verified completion route
     - mirror  only rooms whose recorded route also finishes, left-right swapped, in the mirrored room
     - moon    only rooms whose route driver also finishes under low gravity
     - swift / dark / clock / treasure / one life leave each physics step untouched, and every verified
       route takes all crystals with no deaths under par, so they are always clearable
   Records live in Save.data.daily; campaign progress is never read or written.
   ========================================================================= */
const Daily = (() => {
  const span = (a, b, skip = []) => Array.from({ length: b - a + 1 }, (_, i) => a + i).filter(i => !skip.includes(i));
  // Zero-based level indexes per season, written by `node qa-routes.cjs`.
  const MIRROR = { 1: span(19, 59, [20, 41, 45, 46, 52]), 2: span(0, 58, [0, 37, 41, 42, 45, 46]), 3: span(0, 59) };
  const MOON = {
    1: [19, 20, 21, 22, 27, 28, 29, 30, 31, 33, 36, 42, 44, 49, 50, 52, 53, 55, 56, 57, 58, 59],
    2: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 15, 16, 17, 19, 22, 23, 24, 26, 27, 30, 35, 38, 41, 43, 45, 46, 47, 49, 50, 51, 53, 54, 55, 56],
    3: [1, 2, 4, 5, 6, 7, 9, 12, 13, 14, 15, 17, 18, 19, 21, 23, 24, 26, 28, 29, 30, 31, 32, 33, 34, 36, 37, 38, 39, 40, 41, 43, 44, 45, 46, 48, 49, 51, 52, 53, 54, 55, 56, 57, 58]
  };
  const room = s => i => [s, i];
  const TIERS = [
    { name: 'Warm-up', pool: [...span(0, 14).map(room(2)), ...span(0, 14).map(room(3))], twists: 1, from: ['mirror', 'moon', 'swift', 'treasure', 'dark'] },
    { name: 'Challenge', pool: [...span(15, 44).map(room(2)), ...span(15, 44).map(room(3))], twists: 1, from: ['mirror', 'moon', 'swift', 'treasure', 'dark', 'clock', 'life'] },
    { name: 'Master', pool: [...span(19, 59).map(room(1)), ...span(45, 59).map(room(2)), ...span(45, 59).map(room(3))], twists: 2, from: ['mirror', 'moon', 'treasure', 'dark', 'clock', 'life'] }
  ];
  const TWISTS = {
    mirror: { icon: '🪞', name: 'Mirror world', text: 'Left is right and right is left.' },
    moon: { icon: '🌙', name: 'Moon gravity', text: 'Everyone floats higher and falls slower.' },
    swift: { icon: '⚡', name: 'Swift', text: 'The whole temple runs 20% faster.' },
    treasure: { icon: '💎', name: 'Treasure hunt', text: 'The exits only count once every crystal is yours.' },
    dark: { icon: '🕯️', name: 'Lights out', text: 'You only see what glows nearby.' },
    clock: { icon: '⏳', name: 'Hourglass', text: 'Finish before the sand runs out.' },
    life: { icon: '♥', name: 'One life', text: 'One slip and the trial starts over.' }
  };
  const DAY = 864e5, keyOf = ms => new Date(ms).toISOString().slice(0, 10), dayNo = key => Math.round(Date.parse(key + 'T00:00:00Z') / DAY);
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const seedOf = s => parseInt(LevelTools.fnv(s), 36) | 0;
  const shuffled = (list, next) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // Pure: the same key gives the same trials on every device. `levels(season)` returns that season's list.
  function plan(key, levels) {
    const n = dayNo(key);
    return TIERS.map((tier, t) => {
      // Walk a shuffled deck so a room does not come back until its whole tier has been played.
      const deck = shuffled(tier.pool, rng(seedOf('deck:' + t + ':' + Math.floor(n / tier.pool.length))));
      const [season, index] = deck[n % deck.length], base = levels(season)[index];
      const ok = { mirror: MIRROR[season].includes(index), moon: MOON[season].includes(index), dark: !base.dark, treasure: base.map.some(r => /[rb]/.test(r)) };
      const twists = [];
      for (const m of shuffled(tier.from, rng(seedOf('twist:' + key + ':' + t)))) {
        if (twists.length === tier.twists) break;
        if (ok[m] === false || (m === 'mirror' && twists.includes('moon')) || (m === 'moon' && twists.includes('mirror'))) continue; // the pair is not proved together
        twists.push(m);
      }
      let def = twists.includes('mirror') ? LevelTools.mirror(base) : base;
      if (twists.includes('dark')) def = { ...def, dark: 0.82 };
      const rules = {
        moon: twists.includes('moon'), speed: twists.includes('swift') ? 1.2 : 1, treasure: twists.includes('treasure'), oneLife: twists.includes('life'),
        clock: twists.includes('clock') ? Math.ceil(base.par * 1.75 / 5) * 5 : 0
      };
      return { tier: tier.name, season, index, twists, def, rules, theme: LevelTools.themeOf(season, index) };
    });
  }

  /* ---------------- records ---------------- */
  // days[key] = [r, r, r], r = 0 (not cleared) or [stars, seconds, deaths]
  const fresh = () => ({ days: {}, best: 0 });
  const complete = d => Array.isArray(d) && d.length === 3 && d.every(Array.isArray);
  function data() {
    let d = Save.data.daily;
    if (!d || typeof d !== 'object' || !d.days || typeof d.days !== 'object') d = Save.data.daily = fresh();
    return d;
  }
  function streak(days, today) {
    let n = dayNo(today), c = 0; if (!complete(days[today])) n--; // today still counts as open
    while (complete(days[keyOf(n * DAY)])) { c++; n--; } return c;
  }
  function log(key, slot, res) {
    const d = data(), day = d.days[key] = Array.isArray(d.days[key]) ? d.days[key] : [0, 0, 0], old = day[slot], time = Math.round(res.time * 100) / 100;
    const better = !old || res.stars > old[0] || (res.stars === old[0] && time < old[1]);
    if (better) day[slot] = [res.stars, time, res.deaths];
    const keys = Object.keys(d.days).sort(); while (keys.length > 400) delete d.days[keys.shift()];
    d.best = Math.max(d.best || 0, streak(d.days, key)); Save.save(); return better;
  }
  function shareText(key, day, run) {
    const row = r => Array.isArray(r) ? '★'.repeat(r[0]) + '☆'.repeat(3 - r[0]) : '···', done = day.filter(Array.isArray);
    const total = done.reduce((s, r) => s + r[1], 0), date = new Date(key + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
    return `💧🔥 Water Jac & Fire Jay · Daily Trial\n${date}\n${day.map(row).join('  ')}\n${done.length}/3 cleared · ${Math.floor(total / 60)}:${String(Math.floor(total % 60)).padStart(2, '0')}${run > 1 ? ` · ${run}-day streak` : ''}`;
  }
  return { TIERS, TWISTS, MIRROR, MOON, plan, streak, complete, log, shareText, keyOf, dayNo, data, DAY };
})();

if (typeof module !== 'undefined') module.exports = Daily;
else {
  const D = Daily; let day = '', trials = [];
  const today = () => D.keyOf(Date.now());
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const art = th => { const im = th.s === 1 ? paintedForest : (th.s === 2 ? paintedS2 : paintedS3)[th.r]; return im ? 'url("' + im.fetch().src + '")' : 'none'; };
  const solo = () => !!D.data().solo;

  D.open = function () {
    if (CustomRun.blocked()) return;
    CustomRun.stop(); day = today(); trials = D.plan(day, s => Game.seasonPack(s)); Game.level = null; Game.state = 'daily'; Game.paused = false; $('hud').style.display = 'none';
    D.paint(); UI.show('ovDaily'); ($('ovDaily').querySelector('.dt-card .btn') || $('btnDailyBack')).focus({ preventScroll: true });
  };
  D.paint = function () {
    const ov = $('ovDaily'), d = D.data(), rec = Array.isArray(d.days[day]) ? d.days[day] : [0, 0, 0], run = D.streak(d.days, day);
    ov.querySelector('.dt-date').textContent = new Date(day + 'T00:00:00Z').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
    ov.querySelector('.dt-streak b').textContent = run; ov.querySelector('.dt-streak span').textContent = 'day streak' + (d.best > 1 ? ' · best ' + d.best : '');
    const week = ov.querySelector('.dt-week'), n = D.dayNo(day);
    week.replaceChildren(...[6, 5, 4, 3, 2, 1, 0].map(back => {
      const k = D.keyOf((n - back) * D.DAY), r = d.days[k], stars = Array.isArray(r) ? r.reduce((s, x) => s + (Array.isArray(x) ? x[0] : 0), 0) : 0, el = make('div', 'dt-day' + (back ? '' : ' now') + (D.complete(r) ? ' full' : stars ? ' part' : ''));
      const date = new Date(k + 'T00:00:00Z'); el.append(make('small', '', date.toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' })), make('b', '', D.complete(r) ? '✓' : String(date.getUTCDate())), make('small', '', stars ? stars + '/9 ★' : '–'));
      return el;
    }));
    ov.querySelector('.dt-grid').replaceChildren(...trials.map((t, i) => {
      const card = make('article', 'dt-card'), r = rec[i], pic = make('div', 'dt-pic'); pic.style.backgroundImage = art(t.theme);
      pic.append(make('span', 'dt-tier', t.tier), make('span', 'dt-stars', Array.isArray(r) ? '★'.repeat(r[0]) + '☆'.repeat(3 - r[0]) : ''));
      const body = make('div', 'dt-body'); body.append(make('h3', '', t.def.name), make('small', '', 'Season ' + t.season + ' · Level ' + (t.index + 1) + ' · Par ' + fmtTime(t.def.par)));
      for (const m of t.twists) { const w = D.TWISTS[m], p = make('p', 'dt-twist'), txt = make('span'); txt.append(make('b', '', w.name), ' ' + (m === 'clock' ? 'Finish within ' + fmtTime(t.rules.clock) + '.' : w.text)); p.append(make('i', '', w.icon), txt); body.append(p); }
      const b = make('button', 'btn small' + (Array.isArray(r) ? ' ghost' : ''), Array.isArray(r) ? '↻ Beat ' + fmtTime(r[1]) : '▶ Play'); b.type = 'button'; b.onclick = () => { Audio.click(); D.play(i); };
      card.append(pic, body, b); return card;
    }));
    for (const [id, on] of [['btnDailyCoop', !solo()], ['btnDailySolo', solo()]]) { $(id).classList.toggle('active', on); $(id).setAttribute('aria-pressed', String(on)); }
    $('btnDailyShare').disabled = !rec.some(Array.isArray); D.tick();
  };
  D.tick = function () {
    const el = $('ovDaily').querySelector('.dt-next'), left = (D.dayNo(day) + 1) * D.DAY - Date.now();
    el.textContent = left > 0 ? 'New trials in ' + Math.floor(left / 36e5) + ' h ' + Math.floor(left / 6e4 % 60) + ' min' : 'New trials are ready!';
  };
  D.play = function (i) {
    const t = trials[i], key = day;
    CustomRun.start({
      def: t.def, theme: t.theme, solo: solo(), name: 'Trial ' + (i + 1) + ' · ' + t.def.name, rules: t.rules, back: 'Daily', onBack: D.open,
      onWin(res) {
        const before = D.data().days[key], had = Array.isArray(before) && before.every(Array.isArray), best = !res.assisted && D.log(key, i, res), rec = D.data().days[key] || [], next = [0, 1, 2].find(k => !Array.isArray(rec[k]) && !(res.assisted && k === i)), all = !res.assisted && next === undefined;
        if (all && !had) Bus.emit('daily:complete', { streak: D.streak(D.data().days, key) });
        const buttons = [{ label: 'Daily', act: () => CustomRun.leave() }, { label: '↻ Again', act: () => CustomRun.retry() }];
        if (next === undefined && !all) { /* assisted: nothing left to offer */ } else if (all) buttons.push({ label: 'Share result', main: true, act: () => D.share(key) }); else buttons.push({ label: 'Next trial ▶', main: true, act: () => { CustomRun.stop(); D.play(next); } });
        return { title: all ? 'All three cleared!' : 'Trial cleared!', sub: 'Daily Trial · ' + t.tier, stars: res.stars, lines: [['Time', fmtTime(res.time)], ['Par', fmtTime(res.par)], ['Crystals', res.got + '/' + res.total], ['Tries', String(res.tries)]], note: res.assisted ? 'Cleared with assist, so it does not count toward today’s results or your streak.' : all ? 'Your streak is ' + D.streak(D.data().days, key) + (D.streak(D.data().days, key) === 1 ? ' day.' : ' days.') + ' Come back tomorrow for three new trials.' : best && res.tries > 1 ? 'New best for today.' : 'Stars: finish, take every crystal, beat the par.', buttons };
      },
      onFail(why) {
        return { title: why === 'clock' ? 'The sand ran out' : 'So close!', sub: 'Daily Trial · ' + t.tier, note: why === 'clock' ? 'You had ' + fmtTime(t.rules.clock) + '. Try again for a faster route.' : 'This trial gives you one life. Take a breath and try again.', buttons: [{ label: 'Daily', act: () => CustomRun.leave() }, { label: '↻ Try again', main: true, act: () => CustomRun.begin(0, true) }] };
      }
    });
  };
  D.share = async function (key = day) {
    const text = D.shareText(key, D.data().days[key] || [0, 0, 0], D.streak(D.data().days, key));
    if (matchMedia('(pointer:coarse)').matches && navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    UI.toast(await CustomRun.copy(text) ? 'Result copied. Paste it to a friend!' : 'Copying is blocked in this browser.', 2400);
  };

  Menu.overlay('ovDaily', `<div class="dt-head"><div><h2>Daily Trial</h2><div class="dt-date"></div></div><div class="dt-week" aria-label="This week"></div><div class="dt-streak">🔥 <b>0</b> <span></span></div></div>
<div class="dt-grid"></div>
<div class="dt-foot"><button type="button" class="btn ghost small" id="btnDailyBack">◀ Title</button><div class="season-bar" role="group" aria-label="Players"><button type="button" class="season-tab" id="btnDailyCoop">Co-op</button><button type="button" class="season-tab" id="btnDailySolo">Solo</button></div><button type="button" class="btn ghost small" id="btnDailyShare">Share result</button><span class="dt-next"></span></div>`);
  const css = document.createElement('style');
  css.textContent = `#ovDaily{padding:24px 34px;box-sizing:border-box;gap:18px;background:linear-gradient(#0a1024d9,#070a18f2),url('assets/s2-celestial-atlas.webp') center/cover;backdrop-filter:none}
.dt-head,.dt-foot{display:flex;align-items:center;justify-content:space-between;gap:16px;width:100%;max-width:1040px;flex-wrap:wrap}.dt-head h2{margin:0}.dt-date{color:#c9d3ea;font-size:14px}
.dt-streak{font-size:15px;color:#ffe2ab;white-space:nowrap}.dt-streak b{font:900 28px var(--display);color:#ffcf6b}.dt-streak span{color:#c9d3ea;font-size:13px}
.dt-week{display:flex;gap:6px}.dt-day{display:flex;flex-direction:column;align-items:center;gap:1px;width:50px;padding:6px 0;border-radius:11px;background:#0c1631b8;border:1px solid #ffffff14;font-size:15px}.dt-day small{font-size:10.5px;color:#a9b6d3}
.dt-day.full{background:#3b2f12d9;border-color:#ffcf6b88}.dt-day.full b{color:#ffcf6b}.dt-day.part{border-color:#7fb7ff66}.dt-day.now{outline:2px solid #ffe2ab;outline-offset:1px}
.dt-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;width:100%;max-width:1040px}
.dt-card{display:flex;flex-direction:column;border-radius:16px;overflow:hidden;background:#0c1631ee;border:1px solid #8fa8e033;text-align:left}.dt-card>.btn{margin:auto 16px 18px}
.dt-pic{height:118px;background:#13213f center 40%/cover;position:relative}.dt-tier,.dt-stars{position:absolute;left:12px;bottom:10px;padding:3px 10px;border-radius:999px;background:#070c1cd9;font-size:12.5px;font-weight:800}.dt-stars{left:auto;right:12px;color:#ffcf6b;letter-spacing:2px}.dt-stars:empty{display:none}
.dt-body{padding:14px 16px 16px;display:flex;flex-direction:column;gap:8px}.dt-body h3{margin:0;font:700 20px var(--display)}.dt-body small{color:#a9b6d3;font-size:12.5px}
.dt-twist{margin:4px 0 0;display:flex;gap:10px;font-size:13.5px;line-height:1.4;color:#c9d3ea}.dt-twist i{font-style:normal;font-size:20px;line-height:1.2}.dt-twist b{display:block;color:#ffe2ab}
.dt-foot{justify-content:flex-start}.dt-foot .season-bar{margin:0}.dt-next{margin-left:auto;color:#a9b6d3;font-size:13px;font-variant-numeric:tabular-nums}#btnDailyShare:disabled{opacity:.45;cursor:default}
@media(max-width:650px) and (orientation:portrait),(pointer:coarse) and (max-height:500px){#stage.menu #ovDaily{padding:12px;gap:12px}#stage.menu .dt-head{gap:8px}#stage.menu .dt-pic{height:64px}#stage.menu .dt-body{padding:10px 12px}#stage.menu .dt-body h3{font-size:16px}#stage.menu .dt-twist{font-size:12px}#stage.menu .dt-card>.btn{margin:auto 12px 12px}#stage.menu .dt-day{width:40px;padding:3px 0;font-size:13px}#stage.menu .dt-grid{gap:10px}}
@media(max-width:650px) and (orientation:portrait){#stage.menu .dt-grid{grid-template-columns:1fr}}`;
  document.head.append(css);
  $('btnDailyBack').onclick = () => { Audio.click(); Menu.backToTitle(); };
  $('btnDailyCoop').onclick = () => { D.data().solo = false; Save.save(); D.paint(); }; $('btnDailySolo').onclick = () => { D.data().solo = true; Save.save(); D.paint(); };
  $('btnDailyShare').onclick = () => D.share();
  setInterval(() => { if (Game.state === 'daily') { if (today() !== day) D.open(); else D.tick(); } }, 15000);
  const onKey = Game.onKey;
  Game.onKey = function (code) { if (this.state === 'daily' && code === 'Escape') return Menu.backToTitle(); onKey.call(this, code); };
  Menu.titleButton('btnDaily', '📅 Daily', () => D.open());
}
