const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const launchOptions = process.env.PW_CHROMIUM
  ? { headless: true, executablePath: process.env.PW_CHROMIUM, args: ['--no-sandbox'] }
  : { channel: 'msedge', headless: true };
const previews = process.argv[2];

async function capture(page, name) {
  if (!previews) return;
  fs.mkdirSync(previews, { recursive: true });
  await page.screenshot({ path: path.join(previews, name + '.png'), animations: 'disabled' });
}

async function open(page, entry) {
  await page.goto(pathToFileURL(path.join(__dirname, entry)).href);
  await page.locator('#ovTitle [data-season="2"]').click();
  await page.waitForFunction(() => Art.pending === 0 && paintedS2.every(art => art.naturalWidth > 0));
  await page.waitForFunction(async () => {
    await Promise.all(['s2-celestial-atlas.webp', 's2-masonry.webp'].map(file => {
      const img = new Image();
      img.src = 'assets/' + file;
      return img.decode();
    }));
    return true;
  });
}

async function desktop(browser, entry) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 940 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await open(page, entry);
    if (entry === 'ember-tide.html') await capture(page, 'season2-title');
    await page.locator('#btnSolo').click();
    if (entry === 'ember-tide.html') await capture(page, 'season2-map');
    await page.keyboard.press('Tab');
    assert(await page.evaluate(() => document.activeElement.matches('#ovMap .season-tab')));
    assert.equal(await page.locator('.celestial-realm').count(), 4);
    assert.equal(await page.locator('.celestial-level').count(), 15);
    await page.getByRole('button', { name: /Eclipse Citadel/ }).click();
    assert.equal(await page.locator('.celestial-level-number').first().textContent(), '46');
    assert(await page.locator('.celestial-launch').isDisabled());
    await page.getByRole('button', { name: /Sky Sanctum/ }).click();
    await page.locator('.celestial-launch').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => Game.level.index), 0);
    await page.keyboard.press('Shift');
    assert.equal(await page.evaluate(() => Game.active), 'water');
    await page.locator('#hud .celestial-pause').click();
    assert(await page.locator('#btnResume').evaluate(button => document.activeElement === button));
    await page.locator('#btnResume').click();
    await page.evaluate(() => {
      Game.level.gems.forEach(gem => { gem.got = true; });
      Game.level.time = 20;
      Game.levelComplete(Game.level);
    });
    await page.locator('#btnWinMap').click();
    assert.equal(await page.locator('.celestial-level[aria-pressed=true] .celestial-level-number').textContent(), '2');
    assert.equal(await page.locator('#totalStars').textContent(), '1 / 60 cleared');
    assert.equal(await page.evaluate(() => Save.seasonData(1).unlocked), 1);
    assert.deepEqual(await page.evaluate(() => Save.seasonData(2).medals[0]), [true, true, true]);

    for (let i = 0; i < 60; i++) {
      await page.evaluate(index => {
        Game.startLevel(index);
        UI.toast('', 0);
        Render.frame(Game.level, 0);
      }, i);
      if (entry === 'ember-tide.html' && [1, 18, 33, 50].includes(i)) await capture(page, 'season2-level-' + (i + 1));
    }
    await page.locator('#btnMenu').click();
    await page.locator('#ovMap [data-season="1"]').click();
    assert.equal(await page.locator('.celestial-level').count(), 19);
    assert.equal(await page.locator('.celestial-realm').count(), 5);
    if (await page.locator('#ovMap [data-season="3"]').count()) {
      await page.locator('#ovMap [data-season="3"]').click();
      assert.equal(await page.locator('#mapTitle').textContent(), 'The Astral Odyssey');
      assert.equal(await page.locator('.celestial-realm').count(), Math.ceil(await page.evaluate(() => SEASON3_LEVELS.length) / 15));
      assert.equal(await page.locator('.celestial-level[aria-pressed=true] .celestial-level-number').textContent(), '1');
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function phone(browser) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion: 'reduce'
  });
  try {
    await open(page, 'index.html');
    await capture(page, 'season2-title-phone');
    await page.locator('#btnSolo').tap();
    await capture(page, 'season2-map-phone');
    const levels = page.locator('.celestial-level');
    const tile = await levels.first().boundingBox();
    assert(tile.width >= 44 && tile.height >= 44);
    await page.locator('.celestial-launch').tap();
    assert(await page.locator('.celestial-mobile-bar #hud').isVisible());
    const hud = await page.locator('#hud').boundingBox();
    const toast = await page.locator('#toast').boundingBox();
    assert(toast.y >= hud.y + hud.height);
    await capture(page, 'season2-game-phone');
    await page.setViewportSize({ width: 844, height: 390 });
    await page.locator('#stage > #hud').waitFor({ state: 'visible' });
    assert(await page.locator('#touch .pad.l').isVisible());
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch(launchOptions);
  try {
    await desktop(browser, 'ember-tide.html');
    await desktop(browser, 'index.html');
    await phone(browser);
    console.log('PASS: both entry points, Season 2 artwork and all 60 renders, realm browsing, keyboard launch, pause, progress, season switching and phone layout.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
