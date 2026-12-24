'use strict';
// Optional. Run with playwright, express and peer installed on NODE_PATH and Edge available
// (or PW_CHROMIUM pointing at another Chromium build).
// Uses the shipped PeerJS bundle with local signaling; there is no public room or external relay.
// Set WF_COOP_SHOTS to a temporary directory to save screenshots for visual review.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const express = require('express');
const { ExpressPeerServer } = require('peer');

async function run() {
  const app = express(), server = http.createServer(app);
  app.use('/signal', ExpressPeerServer(server, { path: '/' }));
  app.use(express.static(__dirname));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  const origin = 'http://127.0.0.1:' + port;
  const browser = await chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : { channel: 'msedge' }), headless: true,
    args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  const errors = [];
  const view = (width, height) => ({ width, height });
  const setup = async (size, suffix = '', hasTouch = true) => {
    // Separate contexts deliberately rule out the same-browser BroadcastChannel shortcut.
    const context = await browser.newContext({ viewport: size, hasTouch, reducedMotion: 'reduce' });
    await context.route('**/*', route => route.request().url().startsWith(origin + '/')
      ? route.continue() : route.abort());
    await context.addInitScript(({ port }) => {
      let Peer;
      Object.defineProperty(window, 'Peer', {
        configurable: true,
        get: () => Peer,
        set: PeerClass => {
          Peer = new Proxy(PeerClass, { construct(Target, args) {
            const opt = { host: '127.0.0.1', port, path: '/signal', secure: false,
              config: { iceServers: [] } };
            return typeof args[0] === 'string' ? new Target(args[0], opt) : new Target(opt);
          } });
        }
      });
    }, { port });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(origin + '/index.html' + suffix);
    await page.waitForFunction(() => window.NetCoop && document.getElementById('btnOnline'));
    return page;
  };
  async function shot(page, name) {
    if (!process.env.WF_COOP_SHOTS) return;
    fs.mkdirSync(process.env.WF_COOP_SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(process.env.WF_COOP_SHOTS, name + '.png') });
  }
  async function fit(page, selectors, label) {
    const bad = await page.evaluate(selectors => selectors.flatMap(sel => {
      const el = document.querySelector(sel), b = el.getBoundingClientRect();
      if (b.width < 1 || b.height < 1 || b.left < -1 || b.top < -1 ||
          b.right > innerWidth + 1 || b.bottom > innerHeight + 1 ||
          !el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)))
        return [{ sel, rect: b.toJSON() }];
      return [];
    }), selectors);
    assert.deepEqual(bad, [], label + ': off-screen or covered items ' + JSON.stringify(bad));
  }
  const peerReady = page => page.waitForFunction(() => window.NetCoop.hostLink?.ready &&
    !NetCoop.hostLink.viaBc && NetCoop.hostLink.ctrl.open);
  const play = page => page.waitForFunction(() => Game.state === 'play' && !Game.paused);
  const online = async (p, season) => {
    await p.click('#ovTitle .s' + season);
    await p.click('#btnOnline');
    await p.waitForFunction(() => NetCoop.peer?.open);
  };
  async function begin(p) {
    await p.click('#btnNetGoMap');
    await p.click('.celestial-launch');
    await play(p);
  }
  async function heldTouches(page, selectors) {
    const session = await page.context().newCDPSession(page);
    const touchPoints = [];
    for (const selector of selectors) {
      const rect = await page.locator(selector).boundingBox();
      assert(rect, selector + ' missing');
      touchPoints.push({ id: touchPoints.length + 1, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
    }
    return async (type = 'touchEnd') => {
      await session.send('Input.dispatchTouchEvent', { type, touchPoints: [] });
      await session.detach();
    };
  }
  try {
    const host = await setup(view(1280, 780), '', false);
    await online(host, 2);
    const code = await host.evaluate(() => NetCoop.code);
    assert.match(code, /^\d{5}$/);
    assert(await host.isDisabled('#btnNetGoMap'));
    await shot(host, 'host');
    const guest = await setup(view(320, 568));
    await online(guest, 3);
    await shot(guest, 'phone-lobby');
    await fit(guest, ['#netCodeVal', '#btnNetShare', '#btnNetNewCode', '#btnNetGoMap'], 'portrait lobby');
    await guest.setViewportSize(view(568,320));
    await shot(guest, 'phone-landscape-lobby');
    await fit(guest, ['#btnNetShare', '#btnNetNewCode', '#btnNetGoMap', '#btnNetBack'], 'landscape lobby');
    await guest.click('.net-role-tab[data-tab="join"]');
    await guest.setViewportSize(view(320,568));
    await guest.fill('#netRoomInput', '54');
    await guest.press('#netRoomInput', 'Enter');
    assert.match(await guest.textContent('#netStatus'), /5-digit/);
    await guest.evaluate(code => {
      const dt = new DataTransfer();
      dt.setData('text/plain', location.origin + '/index.html?room=' + code);
      document.getElementById('netRoomInput').dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    }, code);
    assert.equal(await guest.inputValue('#netRoomInput'), code);
    await shot(guest, 'join');
    await guest.press('#netRoomInput', 'Enter');
    await peerReady(guest);
    await guest.waitForFunction(() => NetCoop.myHero === 'water' && Game.season === 2);
    await host.click('#btnNetSwapInline');
    await guest.waitForFunction(() => NetCoop.myHero === 'fire');
    await host.click('#btnNetSwapInline');
    await guest.waitForFunction(() => NetCoop.myHero === 'water');
    await begin(host);
    await play(guest);
    await guest.setViewportSize(view(844, 390));
    await guest.waitForFunction(() => document.querySelector('#ntRocker').getBoundingClientRect().top >=
      document.querySelector('#game').getBoundingClientRect().bottom - 1);
    await shot(guest, 'phone-game');
    await fit(guest, ['#ntLeft', '#ntRight', '#ntJump', '#ntGoal', '#ntPause'], 'landscape controls');
    await guest.click('#ntGoal');
    await host.waitForFunction(() => NetCoop.pings.some(p => p.text.includes('Door')));
    await guest.click('#ntPause');
    await host.waitForFunction(() => Game.paused);
    await host.click('#btnResume');
    await play(guest);
    const release = await heldTouches(guest, ['#ntRight', '#ntJump']);
    await host.waitForFunction(() => NetCoop.remoteInputs.water.r && NetCoop.remoteInputs.water.j);
    await guest.evaluate(() => window.dispatchEvent(new Event('orientationchange')));
    await host.waitForFunction(() => !NetCoop.remoteInputs.water.r && !NetCoop.remoteInputs.water.j);
    await release('touchCancel');
    await guest.keyboard.down('ArrowRight');
    await host.waitForFunction(() => NetCoop.remoteInputs.water.r);
    await guest.evaluate(() => window.dispatchEvent(new Event('blur')));
    await host.waitForFunction(() => !NetCoop.remoteInputs.water.r);
    await guest.keyboard.up('ArrowRight');
    await host.keyboard.press('Escape');
    await guest.waitForFunction(() => Game.paused);
    await guest.click('#btnResume');
    await play(host);
    await play(guest);
    const oldRound = await guest.evaluate(() => NetCoop.round);
    await guest.keyboard.press('r');
    await host.waitForFunction(n => NetCoop.round > n, oldRound);
    await guest.waitForFunction(n => NetCoop.round > n, oldRound);
    await guest.evaluate(() => NetCoop.hostLink.ctrl.close());
    await guest.waitForFunction(() => Game.state === 'online');
    await peerReady(guest);
    await guest.waitForFunction(() => Game.state === 'play' && !NetCoop.awaitingWorld);
    assert.equal(await host.evaluate(() => NetCoop.peers.size), 1);
    await host.waitForFunction(() => Game.paused);
    await host.click('#btnResume');
    await play(guest);
    console.log('PASS real two-context WebRTC: lobby, pasted invite, swap, touch, rotate, blur, pause, restart, reconnect');
    await guest.context().close();
    await host.context().close();

    const tv = await setup(view(1300, 800), '', false);
    await online(tv, 3);
    await tv.click('[data-tab="tv"]');
    await tv.waitForFunction(() => NetCoop.peer?.open && NetCoop.mode === 'tv');
    const query = await tv.evaluate(() => new URL(NetCoop.inviteUrl()).search);
    const pad1 = await setup(view(320, 568), query);
    await peerReady(pad1);
    const pad2 = await setup(view(568, 320), query);
    await peerReady(pad2);
    await tv.waitForFunction(() => NetCoop.peers.size === 2);
    await begin(tv);
    await Promise.all([play(pad1), play(pad2)]);
    for (const [page, hero] of [[pad1, 'fire'], [pad2, 'water']]) {
      assert.equal(await page.evaluate(() => NetCoop.myHero), hero);
      await shot(page, 'pad-' + hero);
      await fit(page, ['#gpLeft', '#gpRight', '#gpJump', '#gpPauseBtn', '#gpRestartBtn', '#gpViewBtn'], hero);
    }
    const xr = await tv.evaluate(() => Game.level.players.map(p => p.x));
    const ends = await Promise.all([heldTouches(pad1, ['#gpRight']), heldTouches(pad2, ['#gpRight'])]);
    await tv.waitForFunction(pos => Game.level.players.every((p, i) => p.x > pos[i] + 12), xr);
    await Promise.all(ends.map(end => end()));
    await pad2.click('#gpPauseBtn');
    await tv.waitForFunction(() => Game.paused);
    await pad1.waitForFunction(() => document.querySelector('#gpPauseBtn').textContent === 'Resume');
    await pad1.click('#gpPauseBtn');
    await play(tv);
    await pad2.click('#gpViewBtn');
    await pad2.waitForFunction(() => !NetCoop.padView && !NetCoop.awaitingWorld);
    await fit(pad2, ['#ntLeft', '#ntRight', '#ntJump'], 'pad back to game');
    console.log('PASS local TV host + two WebRTC controller tabs: distinct roles, movement, controller pause and return');
    await Promise.all([tv, pad1, pad2].map(p => p.context().close()));

    const shared = await setup(view(844, 390));
    await shared.click('#ovTitle .s3');
    await shared.click('#btnPlay');
    await shared.click('.celestial-launch');
    await play(shared);
    await shared.keyboard.down('KeyD');
    await shared.keyboard.down('ArrowRight');
    await shared.waitForFunction(() => Game.level.players.every(p => p.vx > 0));
    await shared.keyboard.up('KeyD');
    await shared.keyboard.up('ArrowRight');
    const stop = await heldTouches(shared, ['#touch [data-k="ArrowRight"]', '#touch [data-k="KeyD"]']);
    await shared.waitForFunction(() => Input.down.ArrowRight && Input.down.KeyD);
    await stop('touchCancel');
    await shared.waitForFunction(() => !Input.down.ArrowRight && !Input.down.KeyD);
    console.log('PASS shared-screen S3 keyboard, two fingertips and cancellation');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.close();
  }
}
run().then(() => process.exit(0), err => { console.error(err); process.exit(1); });
