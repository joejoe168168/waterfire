'use strict';
// Optional browser QA. Uses the same Playwright installation as the seasonal visual suites.
// Set PW_CHROMIUM to a local executable, or pass a folder argument to also capture sample PNGs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require(process.env.WATERFIRE_PLAYWRIGHT || 'playwright');
const previews = process.argv[2];
const routes = /^\/(?:(?:index|ember-tide)\.html|[a-z][\w.-]*\.(?:css|js)|(?:assets|vendor)\/[a-zA-Z0-9._-]+)$/;
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (!routes.test(url.pathname)) { res.writeHead(404).end(); return; }
  const filename = path.join(__dirname, url.pathname.slice(1));
  if (!fs.existsSync(filename)) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', mime[path.extname(filename)] || 'application/octet-stream');
  fs.createReadStream(filename).pipe(res);
});
async function snap(page, name) {
  if (!previews) return;
  fs.mkdirSync(previews, { recursive: true });
  await page.screenshot({ path: path.join(previews, name + '.png'), animations: 'disabled' });
}
// Mobile regression: in the previous layout the two center controls collided
// at 320px, and both spawns and both exits sat under controls in landscape.
async function checkLocalPads(page, client, season) {
  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [568, 320], [844, 390]]) {
    const upright = height > width;
    await page.setViewportSize({ width, height });
    for (const solo of [true, false]) {
      await page.evaluate(one => {
        Game.solo = one;
        Game.startLevel(59);
        Render.frame(Game.level, 0);
      }, solo);
      await page.locator(upright && width <= 650 ? '.celestial-mobile-bar #hud' : '#stage > #hud').waitFor({ state: 'visible' });
      const layout = await page.evaluate(() => {
        const rect = e => e.getBoundingClientRect().toJSON();
        const visible = s => Array.from(document.querySelectorAll(s), rect).filter(b => b.width && b.height);
        return {
          width: innerWidth, height: innerHeight,
          field: rect(document.querySelector('#game')),
          hud: rect(document.querySelector('#hud')),
          buttons: visible('#hud button'),
          pads: visible('#touch .pad .tb'),
          tools: visible('#touch .touch-tools button')
        };
      });
      const label = 'S' + season + ' ' + width + 'x' + height + ' ' + (solo ? 'solo' : 'co-op');
      const separate = (a, b) => a.right <= b.left + .1 || a.left >= b.right - .1 || a.bottom <= b.top + .1 || a.top >= b.bottom - .1;
      const fits = b => b.left >= -.1 && b.top >= -.1 && b.right <= width + .1 && b.bottom <= height + .1;
      assert.deepEqual([layout.width, layout.height], [width, height], label + ': emulated viewport');
      assert(fits(layout.field) && separate(layout.field, layout.hud), label + ': HUD must clear the room');
      assert(Math.abs(layout.field.width / layout.field.height - 1.6) < .002, label + ': field aspect ratio');
      assert.equal(layout.pads.length, solo ? 4 : 6, label + ': local controls');
      assert.equal(layout.tools.length, 0, label + ': no duplicate pause or help buttons');
      assert(layout.buttons.length >= 5, label + ': HUD actions');
      const controls = [...layout.pads, ...layout.buttons];
      for (const [i, a] of controls.entries()) {
        assert(fits(a) && a.width >= 44 && a.height >= 44, label + ': target ' + i + ', ' + JSON.stringify(a));
        assert(separate(a, layout.field), label + ': target over the field');
        assert(controls.slice(i + 1).every(b => separate(a, b)), label + ': overlapping targets');
      }
      if (solo) {
        await page.locator('#touch [data-k="ShiftLeft"]').tap();
        assert.equal(await page.evaluate(() => Game.active), 'water', label + ': tap swap');
      } else {
        const points = await page.evaluate(() => ['ArrowRight', 'KeyW'].map((code, id) => {
          const b = document.querySelector('#touch [data-k="' + code + '"]').getBoundingClientRect();
          return { x: b.x + b.width / 2, y: b.y + b.height / 2, id: id + 1 };
        }));
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
        await page.waitForFunction(() => Input.down.ArrowRight && Input.down.KeyW, null, { timeout: 8000, polling: 50 }).catch(() => assert.fail(label + ': simultaneous pads'));
        await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await page.waitForFunction(() => !Input.down.ArrowRight && !Input.down.KeyW, null, { timeout: 8000, polling: 50 }).catch(() => assert.fail(label + ': cancel releases both pads'));
        if (previews) {
          const png = await page.screenshot({ animations: 'disabled' });
          assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height]);
          fs.writeFileSync(path.join(previews, 's' + season + '-coop-' + width + 'x' + height + '.png'), png);
        }
      }
    }
  }
}
async function run(browser, origin, entry, season, phone) {
  const context = await browser.newContext({
    viewport: phone ? { width: 360, height: 800 } : { width: 1366, height: 864 },
    hasTouch: phone, isMobile: phone, deviceScaleFactor: 1, reducedMotion: 'reduce'
  });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); // draw only the frames being tested
  page.setDefaultTimeout(9000);
  try {
    await page.goto(origin + '/' + entry);
    await page.waitForFunction(() => typeof Game !== 'undefined' && Game.last > 0 && Art.pending === 0, undefined, { polling: 60 });
    await page.locator('#ovTitle [data-season="' + season + '"]').click();
    await page.locator('#btnSolo').click();
    const selected = page.locator('.celestial-level[aria-pressed="true"]');
    const next = page.locator('.celestial-level[aria-current="step"]');
    assert.equal(await selected.getAttribute('data-level'), '0');
    assert.equal(await next.getAttribute('data-level'), '0');
    assert.equal(await page.locator('.celestial-realm svg').count(), 4);
    assert(await page.locator('.celestial-realm-seal svg').first().isVisible());
    assert.equal(await page.locator('.celestial-realm-track').count(), 4);
    const chart = () => page.locator('.celestial-survey').evaluate(el => el.toDataURL());
    const openingChart = await chart();
    assert(openingChart.length > 500);
    await page.locator('.celestial-note-toggle').click();
    assert.equal(await page.locator('#celestial-map-clue').innerText(), await page.evaluate(() => Game.seasonLevels()[0].hint));
    await page.locator('.celestial-realm').last().click();
    assert(await page.locator('.celestial-launch').isDisabled());
    assert(await page.locator('.celestial-note-toggle').isHidden());
    await page.locator('.celestial-recall').click();
    assert.equal(await selected.getAttribute('data-level'), '0');
    assert(await selected.evaluate(el => el === document.activeElement));
    await page.keyboard.press('ArrowDown');
    assert.equal(await selected.getAttribute('data-level'), '5');
    assert.notEqual(await chart(), openingChart, 'Chamber preview should track the selected level');
    await page.keyboard.press('End');
    assert.equal(await selected.getAttribute('data-level'), '14');
    await page.keyboard.press('Home');
    assert(await page.locator('#celestial-map-clue').isHidden());
    await page.locator('#ovMap').evaluate(el => { el.scrollTop = 0; });
    await snap(page, 's' + season + '-atlas-' + (phone ? 'phone' : 'desktop'));
    // Opening everything is not the same as clearing anything.
    await page.locator('#btnUnlockAll').click();
    await page.locator('#btnConfirmYes').click();
    assert.equal(await selected.getAttribute('data-level'), '0');
    assert.equal(await page.locator('#totalStars').innerText(), '0 / 60 cleared');
    if (phone) {
      assert(await page.evaluate(() => {
        const overlay = document.querySelector('#ovMap'), b = document.querySelector('.celestial-level').getBoundingClientRect();
        return overlay.scrollWidth <= overlay.clientWidth + 1 && b.width >= 44 && b.height >= 44;
      }));
    }
    await page.locator('.celestial-launch').click();
    await page.evaluate(() => { Render.frame(Game.level, 0); });
    await page.locator('#hud .celestial-pause').click();
    assert.equal(await page.locator('.celestial-pause-help .celestial-note-text').innerText(), await page.evaluate(() => Game.level.def.hint));
    assert.equal(await page.locator('.celestial-pause-fairy').isVisible(), await page.evaluate(() => Game.level.fairies.length > 0));
    assert.equal(await page.locator('.celestial-touch-pause').isVisible(), phone);
    assert.match(await page.locator('#pauseMode').innerText(), phone ? /Tap .* to swap heroes/ : /Shift swaps heroes/);
    assert(await page.locator('#btnResume').evaluate(el => el === document.activeElement));
    await page.locator('#btnResume').click();
    await page.evaluate(() => { Game.level.time = 20; Game.levelComplete(Game.level); });
    await page.locator('#btnWinMap').click();
    assert.equal(await selected.getAttribute('data-level'), '1');
    assert.equal(await page.locator('#totalStars').innerText(), '1 / 60 cleared');
    // Keep a replay selected when returning without completing it; each season has its own save.
    await page.locator('.celestial-level[data-level="0"]').click();
    await page.locator('.celestial-launch').click();
    await page.locator('#btnMenu').click();
    assert.equal(await selected.getAttribute('data-level'), '0');
    // Inspect every authored hint, still render one actual level per realm.
    const rendered = await page.evaluate(() => {
      const defs = Game.seasonLevels();
      let frames = 0;
      for (let i = 0; i < defs.length; i += 15) {
        Game.startLevel(i);
        UI.toast('', 0);
        Render.frame(Game.level, 0);
        frames++;
      }
      return { count: defs.filter(d => typeof d.hint === 'string' && d.hint.trim()).length, frames };
    });
    assert.deepEqual(rendered, { count: 60, frames: 4 });
    await snap(page, 's' + season + '-field-' + (phone ? 'phone' : 'desktop'));
    if (phone) {
      // Change the emulated device, not the native Windows headless-shell window.
      const client = await context.newCDPSession(page);
      await client.send('Emulation.setDeviceMetricsOverride', {
        width: 800, height: 360, screenWidth: 800, screenHeight: 360, deviceScaleFactor: 1,
        mobile: true, screenOrientation: { type: 'landscapePrimary', angle: 90 }
      });
      await page.locator('#stage > #hud').waitFor({ state: 'visible' });
      await checkLocalPads(page, client, season);
    }
    // Exercise the real collection loop without depending on tuning or solving a whole level.
    const seals = await page.evaluate(() => {
      Game.startLevel(0);
      const level = Game.level, p = level.players[0], spawn = { x: p.x, y: p.y };
      const white = () => ({ x: -1000, y: -1000, kind: 'white', got: false, ph: 0 });
      const a = white(), b = white();
      level.gems = [a, b, { ...white(), kind: 'fire' }]; // leave a coloured gem to avoid the all-crystals toast
      const snapshot = () => {
        UI.hud(level);
        return [document.querySelector('.celestial-seal-count').textContent, document.querySelector('#toast').textContent];
      };
      const out = [snapshot()[0]];
      for (const gem of [a, b]) {
        gem.x = spawn.x + p.w / 2; gem.y = spawn.y + p.h / 2;
        level.update(1 / 120);
        out.push(...snapshot());
      }
      return out;
    });
    assert.equal(seals[0], 'Seals 0/2');
    assert.equal(seals[1], 'Seals 1/2');
    assert.match(seals[2], /White seal 1 of 2/);
    assert.equal(seals[3], 'Seals 2/2');
    assert.match(seals[4], /Exit seals released/);
    await page.evaluate(() => { Game.toMap(); Game.setSeason(1); });
    assert.equal(await page.locator('.celestial-level').count(), 19);
    assert.equal(await page.evaluate(() => Save.seasonData(1).unlocked), 1);
    assert.deepEqual(errors, []);
    console.log('PASS: ' + entry + ', Season ' + season + ', ' + (phone ? '360px phone + landscape' : '1366px desktop') + ', 60 hints, 4 realm renders.');
  } finally {
    await context.close();
  }
}
(async () => {
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  let browser;
  try {
    const origin = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launch(process.env.PW_CHROMIUM ? { headless: true, executablePath: process.env.PW_CHROMIUM } : { channel: 'msedge', headless: true });
    for (const [entry, season, phone] of [['index.html', 2, false], ['ember-tide.html', 3, false], ['ember-tide.html', 2, true], ['index.html', 3, true]]) {
      await run(browser, origin, entry, season, phone);
    }
  } finally {
    try { if (browser) await browser.close(); } finally { await new Promise(resolve => server.close(resolve)); }
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
