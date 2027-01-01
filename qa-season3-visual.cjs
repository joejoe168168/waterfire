const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const launchOptions = process.env.PW_CHROMIUM
  ? { headless: true, executablePath: process.env.PW_CHROMIUM, args: ['--no-sandbox'] }
  : { channel: 'msedge', headless: true };
const previews = process.argv[2];
const entry = pathToFileURL(path.join(__dirname, 'index.html')).href;

async function capture(page, name) {
  if (!previews) return;
  fs.mkdirSync(previews, { recursive: true });
  await page.screenshot({ path: path.join(previews, name + '.png'), animations: 'disabled' });
}

async function open(page) {
  await page.goto(entry);
  await page.locator('#ovTitle [data-season="3"]').click();
  // Frames are switched off on these pages, and waiting would otherwise look only once: poll on a timer.
  await page.waitForFunction(() => Art.pending === 0 && paintedS3.every(art => art.naturalWidth > 0), null, { polling: 100 });
  await page.waitForFunction(async () => {
    await Promise.all(['s3-heroes.webp', 's3-masonry.webp'].map(file => {
      const img = new Image();
      img.src = 'assets/' + file;
      return img.decode();
    }));
    return true;
  });
}

(async () => {
  const browser = await chromium.launch(launchOptions);
  const errors = [];
  try {
    const desktop = await browser.newPage({ viewport: { width: 1440, height: 940 }, reducedMotion: 'reduce' });
    desktop.on('pageerror', error => errors.push(error.message));
    await desktop.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await open(desktop);
    await capture(desktop, 'season3-title');
    await desktop.locator('#btnSolo').click();
    await capture(desktop, 'season3-map');
    assert.equal(await desktop.locator('.celestial-realm').count(), 4);
    await desktop.getByRole('button', { name: /Astral Nexus/ }).click();
    assert.equal(await desktop.locator('.celestial-level-number').last().textContent(), '60');
    assert(await desktop.locator('.celestial-launch').isDisabled());
    await desktop.getByRole('button', { name: /Coral Abyss/ }).click();
    await desktop.locator('.celestial-launch').focus();
    await desktop.keyboard.press('Enter');
    assert.equal(await desktop.evaluate(() => Game.level.index), 0);

    for (let i = 0; i < 60; i++) {
      await desktop.evaluate(index => {
        Game.startLevel(index);
        UI.toast('', 0);
        Render.frame(Game.level, 0);
      }, i);
      if ([1, 18, 34, 45, 47].includes(i)) await capture(desktop, 'season3-level-' + (i + 1));
    }
    const rendered = await desktop.evaluate(() => {
      function sample(pass, key, index) {
        const level = new Level(SEASON3_LEVELS[index], index);
        const feature = level[key][0];
        level[key] = [feature];
        const pixel = (active, anim) => {
          // Reset the canvas before sampling the vector effect by itself.
          canvas.width = W * DPR;
          ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
          Object.assign(feature, { active, anim });
          Render[pass](level);
          return ctx.getImageData((feature.x + feature.w * .5) * DPR, (feature.y + feature.h * .30) * DPR, 1, 1).data[3];
        };
        return { solid: pixel(true, 0), ghosted: pixel(false, 1) };
      }
      return [sample('phases', 'phases', 2), sample('barriers', 'barriers', 1)];
    });
    for (const { solid, ghosted } of rendered) {
      assert(solid > 230 && ghosted < 50, 'Collision state should drive the solid/ghosted render immediately');
    }
    await desktop.close();

    const phone = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion: 'reduce'
    });
    phone.on('pageerror', error => errors.push(error.message));
    await open(phone);
    await phone.locator('#btnSolo').tap();
    await capture(phone, 'season3-map-phone');
    const tile = await phone.locator('.celestial-level').first().boundingBox();
    assert(tile.width >= 44 && tile.height >= 44);
    await phone.locator('.celestial-launch').tap();
    assert(await phone.locator('.celestial-mobile-bar #hud').isVisible());
    await phone.setViewportSize({ width: 844, height: 390 });
    await phone.locator('#stage > #hud').waitFor({ state: 'visible' });
    assert.deepEqual(errors, []);
    console.log('PASS: Season 3 assets, 60 renders, immediate phase and forcefield states, map navigation and phone layout.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
