'use strict';
// Browser check for menus, settings, key remapping, gamepads, assist, trophies, music and offline play.
// PW_CHROMIUM=/path/to/chrome node qa-ux.cjs
const assert = require('node:assert/strict'), fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require(process.env.WATERFIRE_PLAYWRIGHT || 'playwright');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const name = req.url.split('?')[0] === '/' ? 'index.html' : path.normalize(req.url.split('?')[0]).replace(/^[/\\]+/, '');
  fs.readFile(path.join(__dirname, name), (e, data) => { if (e || name.startsWith('..')) { res.writeHead(404).end(); return; } res.writeHead(200, { 'Content-Type': mime[path.extname(name)] || 'application/octet-stream' }); res.end(data); });
});
const done = name => console.log('PASS ' + name);

async function features(browser, url) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' }), page = await context.newPage(), errors = [];
  await context.route(/fonts\.g/, r => r.abort());
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { window.__pads = []; Object.defineProperty(navigator, 'getGamepads', { value: () => window.__pads }); });
  const open = async () => { await page.goto(url); await page.waitForFunction(() => Game.last > 0 && Art.pending === 0 && document.getElementById('btnOnline')); };
  const shown = () => page.evaluate(() => Screens.current());
  await open();

  // Title: nothing to continue yet, one tab per shipped season, panels open and close with Esc.
  assert(await page.locator('#btnContinue').isHidden());
  assert.equal(await page.locator('#ovTitle .season-tab').count(), await page.evaluate(() => Game.seasons().length));
  for (const [button, id] of [['#btnHow', 'ovHow'], ['#btnSettings', 'ovSettings'], ['#btnTrophies', 'ovTrophies']]) {
    await page.click(button); assert.equal(await shown(), id);
    assert(await page.evaluate(() => document.querySelector('.overlay.show').contains(document.activeElement)), id + ' takes focus');
    await page.keyboard.press('Escape'); assert.equal(await shown(), 'ovTitle');
    assert.equal(await page.evaluate(() => '#' + document.activeElement.id), button, 'focus returns');
  }
  done('title panels open, take focus and close');

  // Season 1 atlas and the confirm dialog.
  await page.click('#btnPlay');
  assert.equal(await page.locator('.celestial-realm').count(), 5);
  assert.equal(await page.locator('.celestial-level').count(), 19);
  await page.click('#btnUnlockAll'); await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => Save.data.unlocked), 1, 'Esc cancels');
  await page.click('#btnUnlockAll'); await page.click('#btnConfirmYes');
  assert.equal(await page.evaluate(() => Save.data.unlocked), 60);
  await page.locator('.celestial-realm').last().click();
  assert.equal(await page.locator('.celestial-level-number').last().textContent(), '60');
  await page.evaluate(() => { Save.data.ranks[0] = 'A'; Settings.set('sfx', 0.5); });
  await page.click('#btnResetSave'); await page.click('#btnConfirmYes');
  assert.deepEqual(await page.evaluate(() => [Save.data.unlocked, Object.keys(Save.data.ranks).length, Settings.get('sfx')]), [1, 0, 0.5], 'reset keeps settings');
  done('Season 1 realms, unlock and reset dialogs');

  // Coach, then key remapping with a conflict.
  await page.locator('.celestial-launch').click();
  assert(await page.locator('#coach').isVisible());
  const tip = await page.locator('#coach p').textContent();
  await page.keyboard.down('ArrowRight'); await page.keyboard.down('KeyD');
  await page.waitForFunction(t => document.querySelector('#coach p').textContent !== t, tip);
  await page.keyboard.up('ArrowRight'); await page.keyboard.up('KeyD');
  await page.keyboard.press('Escape'); await page.click('#btnPauseSettings'); await page.click('#tab-keys');
  await page.click('[data-code="ArrowRight"]'); await page.keyboard.press('KeyD');
  assert.equal(await page.locator('[data-code="ArrowRight"]').textContent(), 'D');
  assert.equal(await page.locator('[data-code="KeyD"]').textContent(), '→', 'conflicting keys trade places');
  await page.click('[data-code="ArrowUp"]'); await page.keyboard.press('Space');
  await page.keyboard.press('Escape'); assert.equal(await shown(), 'ovPause'); await page.keyboard.press('Escape');
  await page.evaluate(() => { Game.startLevel(0); });
  const start = await page.evaluate(() => [Game.level.fire.x, Game.level.water.x]);
  await page.keyboard.down('KeyD'); await page.waitForFunction(x => Game.level.fire.x > x + 20, start[0]); await page.keyboard.up('KeyD');
  assert.equal(await page.evaluate(() => Game.level.water.x), start[1], 'the old key only moves its new hero');
  await page.keyboard.press('ArrowUp'); assert(!(await page.evaluate(() => !!Input.down.ArrowUp || Game.level.fire.vy < 0)), 'unbound key does nothing');
  await page.keyboard.down('Space'); await page.waitForFunction(() => Game.level.fire.vy < 0); await page.keyboard.up('Space');
  await page.evaluate(() => Keys.reset());
  done('coach advances; keys remap, trade and reset');

  // Assist: a hit returns the hero to safe ground; the clear is marked and sets no records.
  const hit = await page.evaluate(() => {
    Settings.set('takeHit', true); Game.startLevel(0); const l = Game.level, p = l.water; for (let i = 0; i < 60; i++) l.update(1 / 120);
    p.x = 8 * T; p.y = 18.2 * T; l.update(1 / 120);
    const out = { same: Game.level === l, dead: p.dead, x: p.x, assisted: l.assisted, deaths: l.deaths };
    l.gems.forEach(g => { g.got = true; }); l.time = 5; Game.levelComplete(l);
    return { ...out, rank: Save.data.ranks[0], time: Save.data.times[0] || null, medals: Save.data.medals[0] || null, open: Save.data.unlocked, mark: Save.data.assisted[0], text: $('winAdvice').textContent };
  });
  assert(hit.same && !hit.dead && hit.x < 6 * 36 && hit.assisted && hit.deaths === 0, JSON.stringify(hit));
  assert.deepEqual([hit.rank, hit.time, hit.medals, hit.open, hit.mark], ['C', null, null, 2, true]); assert.match(hit.text, /assist/);
  const slow = await page.evaluate(() => {
    const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; // step the clock by hand
    const run = speed => { Settings.set('speed', speed); Game.startLevel(1); Game.last = 1000; for (let i = 1; i <= 60; i++) Game.loop(1000 + i * 1000 / 60); return Game.level.time; };
    Settings.set('takeHit', false); const full = run(1), slowed = run(0.6), marked = Game.level.assisted; Settings.set('speed', 1); Game.last = performance.now(); window.requestAnimationFrame = raf; return { ratio: slowed / full, marked };
  });
  assert(Math.abs(slow.ratio - 0.6) < 0.03 && slow.marked, JSON.stringify(slow));
  // A clean run then replaces the assisted mark; the win screen explains the grade.
  const win = await page.evaluate(() => { Game.startLevel(0); const l = Game.level; l.gems[0].got = true; l.time = 70; Game.levelComplete(l); return [$('winAdvice').textContent, Save.data.assisted[0] === undefined, Save.data.times[0]]; });
  assert.deepEqual(win, ['For an A: collect 3 more crystals and finish 30s faster.', true, 70]);
  await page.waitForFunction(() => document.getElementById('winTime').textContent === '1:10');
  done('assist, assisted records and win advice');

  // Continue points at the first room still open.
  await page.evaluate(() => Game.toMap()); await page.click('#btnBackTitle');
  assert.match(await page.locator('#continueLabel').textContent(), /Level 2, Crate Expectations/);
  await page.click('#btnContinue'); assert.equal(await page.evaluate(() => Game.current), 1);
  done('Continue');

  // Gamepads.
  const press = (pad, changes) => page.evaluate(async ([i, c]) => {
    const p = window.__pads[i] ??= { index: i, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    if (c.axes) p.axes = c.axes; for (const [b, on] of Object.entries(c.buttons || {})) p.buttons[b] = { pressed: on, value: on ? 1 : 0 };
    for (let k = 0; k < 3; k++) await new Promise(r => requestAnimationFrame(r)); // let the poll see it
  }, [pad, changes]);
  await press(0, {}); await press(1, {}); await page.waitForFunction(() => Pads.slots.length === 2);
  const from = await page.evaluate(() => { Game.solo = false; Game.startLevel(0); return [Game.level.fire.x, Game.level.water.x]; });
  await press(0, { axes: [1, 0, 0, 0] }); await page.waitForFunction(x => Game.level.fire.x > x + 20, from[0]);
  assert.equal(await page.evaluate(() => Game.level.water.x), from[1]);
  await press(0, { axes: [0, 0, 0, 0] }); await press(1, { buttons: { 0: true } }); await page.waitForFunction(() => Game.level.water.vy < 0); await press(1, { buttons: { 0: false } });
  await press(0, { buttons: { 9: true } }); await page.waitForFunction(() => Game.paused); await press(0, { buttons: { 9: false } });
  await press(0, { buttons: { 14: true } }); await press(0, { buttons: { 14: false } });
  assert.notEqual(await page.evaluate(() => document.activeElement.id), 'btnResume', 'd-pad moves menu focus');
  await press(0, { buttons: { 1: true } }); await page.waitForFunction(() => !Game.paused); await press(0, { buttons: { 1: false } });
  await page.evaluate(() => { Game.solo = true; Game.startLevel(0); }); await press(0, { buttons: { 5: true } }); await page.waitForFunction(() => Game.active === 'water'); await press(0, { buttons: { 5: false } });
  await page.evaluate(() => { window.__pads = []; }); await page.waitForFunction(() => Game.paused && !Pads.slots.length);
  done('two gamepads, menus by d-pad, swap, unplug pauses');

  // Trophies and stats follow play.
  const earned = await page.evaluate(() => { Game.solo = false; Game.startLevel(0); const l = Game.level; l.gems.forEach(g => { g.got = true; }); l.time = 12; Game.levelComplete(l); return Object.keys(Trophies.earned); });
  for (const id of ['first', 'rankA', 'triple', 'half', 'perfectPair', 'coop']) assert(earned.includes(id), id + ' in ' + earned);
  await page.waitForFunction(() => document.getElementById('trophyPop').classList.contains('show'));
  done('trophies');

  // Save text survives a round trip; nonsense is refused.
  const code = await page.evaluate(() => SaveText.write());
  assert.deepEqual(await page.evaluate(c => [SaveText.read(c).ranks[0], (() => { try { SaveText.read('hello'); } catch (e) { return e.message; } })()], code), ['A', 'That is not a waterfire save.']);
  for (const season of ['s2', 's3', 's4', 's5']) assert.equal(await page.evaluate(([c, k]) => { const d = SaveText.read(c); d[k] = null; try { SaveText.read(SaveText.tag + btoa(JSON.stringify(d))); } catch (e) { return e.message; } }, [code, season]), 'That is not a waterfire save.', season + ': null is refused in plain words');
  await page.evaluate(() => { localStorage.clear(); Save.data = { ranks: {}, times: {}, medals: {}, unlocked: 1 }; Menu.backToTitle(); });
  await page.click('#btnSettings'); await page.click('#tab-save'); await page.fill('#saveText', code); await page.click('#btnSaveImport');
  await Promise.all([page.waitForNavigation(), page.click('#btnConfirmYes')]); await page.waitForFunction(() => Game.last > 0);
  assert.equal(await page.evaluate(() => Save.data.ranks[0]), 'A');
  done('save export and import');

  // Every theme renders at a sane level, calm and busy. Volumes reach their own buses.
  const levels = await page.evaluate(async () => {
    const out = [];
    for (const key of Object.keys(THEMES)) for (const intensity of [0, 2]) {
      const len = 240 / THEMES[key].bpm, ctx = new OfflineAudioContext(2, Math.ceil(22050 * len * 3), 22050), rig = Synth.rig(ctx, ctx.destination);
      for (let i = 0, t = 0; i < 3; i++) t += Synth.bar(ctx, rig, key, i + 6, t, intensity);
      const d = (await ctx.startRendering()).getChannelData(0); let peak = 0, sum = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
      out.push({ key, intensity, peak: +peak.toFixed(3), db: +(10 * Math.log10(sum / d.length)).toFixed(1) });
    }
    return out;
  });
  for (const l of levels) assert(l.peak < 0.66 && l.peak > 0.08 && l.db > -36 && l.db < -14, JSON.stringify(l)); // music tops out at 1.5x
  console.log('  music peak ' + Math.max(...levels.map(l => l.peak)) + ', loudness ' + Math.min(...levels.map(l => l.db)) + ' to ' + Math.max(...levels.map(l => l.db)) + ' dB');
  await page.click('#btnPlay'); await page.waitForFunction(() => Music.out && Music.deck); // a click starts audio
  const mix = await page.evaluate(async () => { Settings.set('sfx', 0); Settings.set('music', 1); await new Promise(r => setTimeout(r, 900)); const a = [Audio.master.gain.value, Music.out.gain.value]; Game.toggleMute(); await new Promise(r => setTimeout(r, 900)); return [...a, Music.out.gain.value]; });
  assert(mix[0] === 0 && mix[1] > 1.2 && mix[2] < 0.05, mix.join());
  const themes = await page.evaluate(() => { const seen = []; for (const i of [0, 20, 32, 44, 59]) { Game.setSeason(1); Game.startLevel(i); seen.push(Music.key()); } for (const i of [0, 20, 40, 59]) { Game.setSeason(3); Game.startLevel(i); seen.push(Music.key()); } return seen; });
  assert.equal(new Set(themes).size, 9, themes.join());
  done('music levels, buses and themes');
  assert.deepEqual(errors, []); await context.close();
}

async function layouts(browser, url) {
  for (const [width, height, touch] of [[1280, 800, false], [1366, 768, false], [844, 390, true], [390, 844, true]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await context.route(/fonts\.g/, r => r.abort()); const page = await context.newPage(); await page.goto(url); await page.waitForFunction(() => Game.last > 0 && document.getElementById('btnOnline'));
    const problems = await page.evaluate(() => {
      const bad = [], check = name => {
        const ov = document.querySelector('.overlay.show'), card = ov.querySelector('.card');
        for (const b of ov.querySelectorAll('button,input')) { const r = b.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > innerWidth + 1)) bad.push(name + ': ' + (b.id || b.textContent) + ' off screen'); }
        if (card) { const r = card.getBoundingClientRect(); if (r.top < -1 || r.bottom > innerHeight + 1) bad.push(name + ': card is cut off'); if (!card.classList.contains('panel-card') && card.scrollHeight > card.clientHeight + 2) bad.push(name + ': content clipped'); }
      };
      Continue.stats().last = { s: 1, i: 0, solo: false }; Menu.backToTitle(); check('title');
      buildHowTo(); Screens.open('ovHow'); check('how'); Screens.back();
      for (const [tab] of Panel.tabs) { Panel.draw(tab); Screens.open('ovSettings'); check('settings ' + tab); Screens.back(); }
      Trophies.draw(); Screens.open('ovTrophies'); check('trophies'); Screens.back();
      Game.toMap(); check('map'); Game.startLevel(0); Game.togglePause(); check('pause'); Game.togglePause();
      const l = Game.level; l.time = 70; l.gems[0].got = true; Game.levelComplete(l); check('win'); return bad;
    });
    assert.deepEqual(problems, [], width + 'x' + height); await context.close();
  }
  done('menus fit 1280x800, 1366x768, 844x390 and 390x844');
}

// On phones a level opens with its hint, and often with a trophy from the level before. Each must be readable, and each once.
async function phoneHints(browser, url) {
  const problems = [];
  for (const [width, height] of [[390, 844], [844, 390]]) {
    const size = width + 'x' + height, context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    await context.route(/fonts\.g/, r => r.abort()); const page = await context.newPage(); await page.goto(url); await page.waitForFunction(() => Game.last > 0 && document.getElementById('btnOnline'));
    // Watch every frame while the opening hint leaves the banner: the standing copy must not be there as well.
    const hint = await page.evaluate(() => new Promise(done => {
      Save.seasonData(4).unlocked = 20; Game.setSeason(4); Game.startLevel(0); clearTimeout(UI.toastT);
      const toast = $('toast'), note = document.querySelector('.celestial-course-note'), seen = e => e.getClientRects().length && e.textContent ? +getComputedStyle(e).opacity : 0;
      let twice = 0, banner = 0, left = 0;
      const watch = now => {
        twice = Math.max(twice, Math.min(seen(toast), seen(note))); banner = Math.max(banner, seen(toast));
        if (!left && seen(toast) === 1) { left = now; toast.classList.remove('show'); }
        if (left && now - left > 1500) done({ twice, banner, after: seen(note) }); else requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    }));
    assert.equal(hint.banner, 1, size + ': the hint opens in the banner'); if (height > width) assert.equal(hint.after, 1, size + ': the hint stays below the banner');
    if (hint.twice > 0.1) problems.push(size + ': the opening hint shows twice');
    // Win, go on at once, and look while trophy and hint are both up.
    await page.evaluate(() => { const l = Game.level; l.gems.forEach(g => { g.got = true; }); l.time = 70; Game.levelComplete(l); $('btnWinNext').click(); clearTimeout(UI.toastT); });
    await page.waitForFunction(() => Game.current === 1 && ['toast', 'trophyPop'].every(id => $(id).classList.contains('show') && getComputedStyle($(id)).opacity === '1'));
    problems.push(...await page.evaluate(size => {
      const box = e => e.getBoundingClientRect(), pop = $('trophyPop'), c = box(canvas), bad = [];
      const long = Trophies.list.flatMap(([, rows]) => rows).sort((a, b) => b[3].length - a[3].length)[0], real = [...pop.children].map(e => e.textContent);
      const near = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      for (const text of [real, long.slice(1, 4)]) {
        [...pop.children].forEach((e, i) => { e.textContent = text[i]; }); const t = box(pop), name = `${size}: the trophy "${text[1]}" `;
        if (near(t, box($('toast')))) bad.push(name + 'covers the hint');
        if (Game.level.doors.some(d => near(t, { left: c.left + d.x * c.width / W, right: c.left + (d.x + d.w) * c.width / W, top: c.top + d.y * c.height / H, bottom: c.top + (d.y + d.h) * c.height / H }))) bad.push(name + 'covers a door');
        if ([...document.querySelectorAll('#touch .tb')].some(b => b.getClientRects().length && near(t, box(b)))) bad.push(name + 'covers a touch button');
        if (t.left < 0 || t.top < 0 || t.right > innerWidth || t.bottom > innerHeight || pop.scrollWidth > pop.clientWidth + 1) bad.push(name + 'is cut off');
      }
      return bad;
    }, size));
    await context.close();
  }
  assert.deepEqual(problems, []); done('phones show the opening hint once and a trophy beside it');
}

async function offline(browser, url) {
  const context = await browser.newContext(); await context.route(/fonts\.g/, r => r.abort()); const page = await context.newPage();
  await page.goto(url); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true); await page.reload(); await page.waitForFunction(() => Game.last > 0 && paintedForest.complete && paintedForest.naturalWidth > 0);
  await page.evaluate(() => { Game.setSeason(3); Game.startLevel(0); }); assert.equal(await page.evaluate(() => Game.state), 'play');
  await context.close(); done('installs and plays offline');
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + server.address().port + '/';
  let browser;
  try {
    browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM, args: ['--no-sandbox', '--autoplay-policy=user-gesture-required'] } : { channel: 'msedge' });
    await features(browser, url); await layouts(browser, url); await phoneHints(browser, url); await offline(browser, url); console.log('All menu and settings checks passed.'); } finally { if (browser) await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
