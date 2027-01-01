// Shows every Season 5 device of Realms II to IV in its test room and takes pictures of it.
//   node device-room.cjs                 all rooms into qa/devices/<name>.png
//   node device-room.cjs gust cart       only these
//   --calm --shapes --low      with reduced motion, colour-blind shapes, low quality
//   --sheet file.png                     one sheet with a labelled piece of every room
// Needs Playwright; PW_CHROMIUM may name the browser, like the other browser tests.
'use strict';
const { chromium } = require('playwright'), path = require('node:path'), fs = require('node:fs'), { pathToFileURL } = require('node:url');
const { ROOMS } = require('./qa-season5-device-rooms.cjs');
const args = process.argv.slice(2), flag = f => args.includes(f), sheetAt = args.indexOf('--sheet'), sheet = sheetAt < 0 ? null : path.resolve(args[sheetAt + 1]);
const names = args.filter((a, i) => !a.startsWith('--') && i !== sheetAt + 1 || (sheetAt < 0 && !a.startsWith('--')));
const launch = process.env.PW_CHROMIUM ? { headless: true, executablePath: process.env.PW_CHROMIUM, args: ['--no-sandbox'] } : { channel: 'msedge', headless: true };
(async () => {
  const browser = await chromium.launch(launch), dir = path.join(__dirname, 'qa', 'devices'), errors = [], pieces = []; fs.mkdirSync(dir, { recursive: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1176, height: 735 }, reducedMotion: flag('--calm') ? 'reduce' : 'no-preference' });
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(__dirname, 'ember-tide.html')).href); await page.waitForFunction(() => Art.pending === 0);
    for (const [name, r] of Object.entries(ROOMS)) {
      if (names.length && !names.includes(name)) continue;
      const shots = [].concat(r.shots || { s: 1 });
      await page.evaluate(({ def, no, shapes, low }) => {
        if (low) Object.defineProperty(Render, 'quality', { get: () => 0, set() { }, configurable: true }); if (shapes) Settings.set?.('shapes', true);
        Game.season = 5; UI.hideAll(); document.getElementById('hud').style.display = 'none'; Game.state = 'play'; Game.current = no; Game.solo = false; Render.bgLevel = -1;
        window.lv = Game.level = new Level(def, no); Game.paused = true; Input.down = {}; Input.flush(); window.held = {};
        window.go = (s, a = {}) => { // `s` seconds with these keys: { fire: { dir, jump }, water: ... }
          const K = { fire: ['ArrowLeft', 'ArrowRight', 'ArrowUp'], water: ['KeyA', 'KeyD', 'KeyW'] };
          for (let i = 0; i < Math.round(s * 60); i++) {
            Input.down = {}; Input.flush(); for (const k in K) { const c = a[k] || {}; if (c.dir) Input.down[K[k][c.dir > 0 ? 1 : 0]] = true; if (c.jump) { Input.down[K[k][2]] = true; if (!held[k]) Input.pressed[K[k][2]] = true; } held[k] = !!c.jump; }
            lv.update(1 / 120); Input.flush(); lv.update(1 / 120); Render.frame(lv, 1 / 60);
          }
          Input.down = {};
        };
        window.place = (p, x, feet = 19) => Object.assign(p, { x: x * T - p.w / 2, y: feet * T - p.h, vx: 0, vy: 0, lastX: undefined, drop: 0 });
      }, { def: r.def, no: r.no, shapes: flag('--shapes'), low: flag('--low') });
      for (const [i, shot] of shots.entries()) {
        await page.evaluate(([s, act]) => { if (act) (0, eval)('(' + act + ')')(lv, go, place); if (s) go(s); Render.frame(lv, 0); }, [shot.s || 0, shot.act?.toString()]);
        const file = path.join(dir, name + (i ? '-' + (i + 1) : '') + '.png'), box = await page.locator('canvas').first().boundingBox(), k = box.width / 1152;
        await page.screenshot({ path: file, clip: box });
        if (shot.cut) { const [x, y, w, h] = shot.cut; pieces.push({ label: shot.label || name, src: 'data:image/png;base64,' + (await page.screenshot({ clip: { x: box.x + x * 36 * k, y: box.y + y * 36 * k, width: w * 36 * k, height: h * 36 * k } })).toString('base64') }); }
      }
    }
    if (sheet) {
      const p = await browser.newPage({ viewport: { width: 1640, height: 200 } });
      await p.setContent(`<body style="margin:0;padding:18px;background:#2b1f3d;font:600 17px system-ui;color:#fff4dc"><div style="display:flex;flex-wrap:wrap;gap:14px">${pieces.map(q => `<figure style="margin:0"><img src="${q.src}" style="height:250px;display:block;border-radius:8px"><figcaption style="padding:5px 2px">${q.label}</figcaption></figure>`).join('')}</div>`);
      await p.screenshot({ path: sheet, fullPage: true });
    }
  } finally { await browser.close(); }
  if (errors.length) { console.error([...new Set(errors)].join('\n')); process.exitCode = 1; } else console.log('Device pictures are in ' + dir + (sheet ? ' and ' + sheet : ''));
})();
