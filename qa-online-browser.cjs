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
  // Season 5: the guest's own moves show on the host; bubbles, Pip and cracked stone follow the host.
  async function season5() {
    const host = await setup(view(1152, 720), '', false), guest = await setup(view(844, 390)), both = [host, guest];
    await online(host, 5);
    const code = await host.evaluate(() => NetCoop.code);
    await guest.click('#btnOnline'); await guest.click('.net-role-tab[data-tab="join"]');
    await guest.fill('#netRoomInput', code); await guest.press('#netRoomInput', 'Enter');
    await peerReady(guest); await guest.waitForFunction(() => NetCoop.myHero === 'water' && Game.season === 5);
    for (const p of both) await p.evaluate(() => { window.cues = []; const cue = Level.prototype.cue; Level.prototype.cue = function (n, ...a) { if (this === Game.level) cues.push(n); cue.call(this, n, ...a); }; });
    const open = async no => { await host.evaluate(i => Game.startLevel(i), no - 1); for (const p of both) { await p.waitForFunction(i => Game.state === 'play' && Game.current === i && Game.level.time > .2, no - 1); await p.evaluate(() => { cues.length = 0; }); } };
    const at = (kind, x, feet) => Promise.all(both.map(p => p.evaluate(([k, x, f]) => { const h = Game.level[k], d = Math.abs(h.x + h.w / 2 - x * T) + Math.abs(h.y + h.h - f * T); return !h.ride && d < 8; }, [kind, x, feet])));
    // Move a hero on both phones; a packet still on its way may put one back, so look again.
    const put = async (kind, x, feet) => { for (let n = 0; n < 10; n++) { await Promise.all(both.map(p => p.evaluate(([k, x, f]) => { const h = Game.level[k]; h.x = x * T - h.w / 2; h.y = f * T - h.h; h.vx = h.vy = 0; }, [kind, x, feet]))); await guest.waitForTimeout(150); if ((await at(kind, x, feet)).every(Boolean)) return; } throw Error('could not place ' + kind); };
    const heard = (p, name) => p.waitForFunction(n => cues.includes(n), name);
    // Jump, let go after `up` physics steps and press again, which stays held. Counted inside the physics loop, so slow frames on a
    // busy computer do not spoil the moves. `after`: start once Jay is past this tile.
    const second = (up = 31, after = 0) => guest.evaluate(([up, after]) => new Promise((ok, no) => {
      const key = d => window.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: 'ArrowUp', key: 'ArrowUp', bubbles: true })), step = Level.prototype.update; let n = -1;
      const stop = end => { clearTimeout(late); Level.prototype.update = step; end(); }, late = setTimeout(() => stop(() => no(Error('the jump never came'))), 10000);
      Level.prototype.update = function (dt) {
        if (this === Game.level) { if (n >= 0) n++; else if (this.fire.x > after * T) { n = 0; key(true); } if (n === up) key(false); if (n === up + 3) { key(true); stop(ok); } }
        return step.call(this, dt);
      };
    }), [up, after]);
    const same = async (kind, d = 30) => { for (let i = 0; i < 40; i++) { const [a, b] = await Promise.all(both.map(p => p.evaluate(k => [Game.level[k].x, Game.level[k].y, +Game.level[k].dead], kind))); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < d && a[2] === b[2]) return; await guest.waitForTimeout(50); } throw Error(kind + ' is not in the same place on both phones'); };

    await open(1);
    assert.match(await guest.textContent('#coach p'), /lever/, 'tips online leave out the partner’s moves');
    await second(); await Promise.all(both.map(p => heard(p, 'glide'))); await host.waitForFunction(() => Game.level.water.gliding); await guest.keyboard.up('ArrowUp'); await host.waitForFunction(() => !Game.level.water.gliding && Game.level.water.onGround); await same('water');
    await put('fire', 4, 17); await put('water', 4.2, 17); await guest.waitForTimeout(250); await guest.keyboard.down('ArrowUp'); await Promise.all(both.map(p => heard(p, 'hop'))); await host.waitForFunction(() => Game.level.water.y < 12 * T); await guest.keyboard.up('ArrowUp'); await host.waitForFunction(() => Game.level.water.onGround); await same('water');
    // a fall is a bubble on both phones, and the host's touch ends it on both
    await host.evaluate(() => Game.level.kill(Game.level.water, 'lava')); await guest.waitForFunction(() => Game.level.water.bubbled && Game.level.deaths === 1);
    await Promise.all(both.map(p => p.waitForFunction(() => Game.level.saves === 1 && !Game.level.water.dead))); await same('water');
    assert.equal(await guest.evaluate(() => Game.level.dying), 0);
    // both down: the host starts the room again, once
    const round = await host.evaluate(() => NetCoop.round); await host.evaluate(() => { Game.level.water.grace = Game.level.fire.grace = 0; Game.level.kill(Game.level.water, 'lava'); Game.level.kill(Game.level.fire, 'water'); });
    await Promise.all(both.map(p => p.waitForFunction(n => NetCoop.round === n + 1 && Game.level.players.every(h => !h.dead), round)));

    // the guest as Jay: dash over the water, then through cracked stone
    await host.evaluate(() => NetCoop.swapHeroes()); await guest.waitForFunction(() => NetCoop.myHero === 'fire');
    await open(1); await put('fire', 7.4, 17); await guest.keyboard.down('ArrowRight'); await second(36, 8.75);
    await Promise.all(both.map(p => p.waitForFunction(() => Game.level.fire.onGround && Game.level.fire.x > 14.5 * T))); await guest.keyboard.up('ArrowRight'); await guest.keyboard.up('ArrowUp');
    for (const p of both) assert.deepEqual(await p.evaluate(() => [cues.includes('dash'), Game.level.deaths]), [true, 0]);
    await same('fire');
    await open(5); await put('fire', 8.3, 5); await guest.keyboard.down('ArrowRight'); await second(5); await Promise.all(both.map(p => p.waitForFunction(() => Game.level.cracks[0].on))); await guest.keyboard.up('ArrowRight'); await guest.keyboard.up('ArrowUp'); await same('fire');
    await guest.waitForTimeout(800); assert(await guest.evaluate(() => Game.level.cracks[0].on), 'the stone stays broken');

    // balloon Pip carries the guest up on both phones until a jump lets go
    await open(8); await put('water', 18, 17); await put('fire', 14.6, 17); await host.evaluate(() => { const l = Game.level, p = l.pips[0]; if (p.hero) p.hero.letGo(0, 0); Object.assign(p, { x: 13.4 * T, y: 17 * T - p.h, vx: 0, vy: 0, balloon: 0, flutter: false, leap: 0, waiting: false }); l.snacks.forEach(s => { s.left = 0; }); });
    await Promise.all(both.map(p => p.waitForFunction(() => Game.level.fire.ride === Game.level.pips[0] && Game.level.fire.y < 12 * T))); await same('fire', 45); await shot(guest, 's5-balloon');
    await guest.keyboard.press('ArrowUp'); await Promise.all(both.map(p => p.waitForFunction(() => !Game.level.fire.ride && !Game.level.pips[0].hero))); await host.waitForFunction(() => Game.level.fire.onGround); await same('fire');
    const pip = await Promise.all(both.map(p => p.evaluate(() => [Game.level.pips[0].x, Game.level.pips[0].y]))); assert(Math.hypot(pip[0][0] - pip[1][0], pip[0][1] - pip[1][1]) < 80, 'Pip is in the same place');

    // Grumble: one mood on both phones; the guest takes a hat off, and the host's word opens the way home
    await open(15); const mood = s => Promise.all(both.map(p => p.waitForFunction(s => Game.level.moles[0].state === s, s)));
    await put('water', 3, 17); await put('fire', 15, 17); await mood('dig'); await mood('rumble'); await put('fire', 8, 17); await shot(guest, 's5-mole');
    await host.evaluate(() => { const m = Game.level.moles[0]; Object.assign(m, { state: 'charge', t: 0, x: 14.5 * T, y: 17 * T - m.h, face: -1, vx: 0, vy: 0 }); HOLLOW.MOLE.DIZZY = [30, 30, 30]; }); await mood('dizzy');
    await Promise.all(both.map(p => p.waitForFunction(() => Game.level.cracks[1].on))); await put('water', 15.9, 17); await put('fire', 16, 17); await guest.waitForTimeout(250);
    await guest.keyboard.down('ArrowUp'); await guest.waitForFunction(() => Game.level.fire.hopAir); await guest.keyboard.down('ArrowLeft'); await guest.waitForFunction(() => Game.level.fire.x < 14.3 * T); await guest.keyboard.up('ArrowLeft'); await guest.keyboard.up('ArrowUp');
    await Promise.all(both.map(p => p.waitForFunction(() => Game.level.moles[0].hats === 2))); for (const p of both) assert.equal(await p.evaluate(() => Game.level.deaths), 0);
    await host.evaluate(() => Object.assign(Game.level.moles[0], { state: 'giggle', t: .3, hats: 0 })); await mood('friend'); await Promise.all(both.map(p => p.waitForFunction(() => Game.level.barriers.every(b => !b.active) && Game.level.bridges[0].active))); await shot(guest, 's5-party');

    // Baron Bluster: one mood, one wind and the same puffs on both phones; the host's Jac tugs, the guest's dash rings the bell on him
    await open(30); const baron = s => Promise.all(both.map(p => p.waitForFunction(s => Game.level.barons[0].state === s, s))), dash = async side => { await put('fire', 15.5 - 3 * side, 14); const key = side > 0 ? 'ArrowRight' : 'ArrowLeft'; await guest.keyboard.down(key); await second(24); await guest.waitForTimeout(250); await guest.keyboard.up(key); await guest.keyboard.up('ArrowUp'); };
    for (const p of both) await p.evaluate(() => { BLUSTER.TIME.dizzy = [30, 30, 30]; });
    await put('fire', 12, 14); await put('water', 19, 14); await baron('breath'); await baron('blow'); await Promise.all(both.map(p => p.waitForFunction(() => Game.level.puffs.some(q => q.on)))); await shot(guest, 's5-baron');
    const cloud = await Promise.all(both.map(p => p.evaluate(() => Game.level.puffs.find(q => q.on).x))); assert(Math.abs(cloud[0] - cloud[1]) < 60, 'the puff is in the same place');
    await put('water', 30, 10); await baron('dizzy'); await dash(1); await Promise.all(both.map(p => p.waitForFunction(() => Game.level.barons[0].hits === 1))); await Promise.all(both.map(p => p.waitForFunction(() => Game.level.barons[0].side === -1)));
    await host.evaluate(() => { const l = Game.level, b = l.barons[0]; b.hits = 2; b.side = 1; l.baronTo(b, 'dizzy'); }); await baron('dizzy'); await guest.waitForTimeout(1500); await dash(1);
    await Promise.all(both.map(p => p.waitForFunction(() => Game.level.barons[0].hits === 3 && Game.level.trigger('K')))); await baron('friend'); await Promise.all(both.map(p => p.waitForFunction(() => Game.level.bridges.every(b => b.active) && Game.level.barriers.every(b => !b.active) && !Game.level.puffs.some(q => q.on)))); for (const p of both) assert.equal(await p.evaluate(() => Game.level.deaths), 0); await shot(guest, 's5-baron-friend');
    // Realm IV: the sneeze catches both without a fall and then blows both home; the mother dragon wakes, rises and flies on both phones
    const all = async (f, a) => { try { await Promise.all(both.map(p => p.waitForFunction(f, a, { timeout: 30000 }))); } catch (e) { throw Error(`not on both phones: ${f} ${JSON.stringify(await Promise.all(both.map(p => p.evaluate(() => [Game.state, Game.level.time, Game.level.players.map(h => [h.x / T, h.y / T, h.dead]), Game.level.sneezes?.[0] && { ...Game.level.sneezes[0], deck: 0 }, Game.level.mothers?.[0], cues.slice(-8)]))))}`); } };
    // Realm III: the Copycat runs after each of them on both phones, a double catch costs only the round, and the third hit opens both gates
    const cat = (state, hits) => all(([s, n]) => Game.level.copycats[0].state === s && Game.level.copycats[0].hits === n, [state, hits]);
    await open(45); await put('fire', 9, 17); await put('water', 22.5, 17); await cat('copy', 0); await put('fire', 3.5, 11); await guest.waitForTimeout(400); await put('fire', 9, 17); await all(() => Game.level.kittens[0].mode === 'run'); await shot(guest, 's5-copycat'); await cat('dizzy', 1); await all(() => cues.includes('catUhOh') && cues.includes('catDizzy'));
    await cat('nap', 1); await host.evaluate(() => Game.level.catAgain(Game.level.copycats[0])); await all(() => Game.level.copycats[0].again === 1 && cues.includes('catAgain') && !Game.level.copycats[0].held && Game.level.copycats[0].hits === 1 && Game.level.falls === 0); await same('fire'); await same('water');
    await host.evaluate(() => { const l = Game.level, c = l.copycats[0]; c.hits = 2; l.catTo(c, 'copy'); }); await cat('copy', 2); await put('fire', 3.5, 11); await put('water', 28.5, 11); await guest.waitForTimeout(700); await put('fire', 9, 17); await put('water', 22.5, 17); await all(() => Game.level.kittens.every(k => k.live && k.mode === 'run')); await shot(guest, 's5-copycat-two');
    await cat('friend', 3); await all(() => Game.level.barriers.every(b => !b.active) && Game.level.players.every(p => !p.dead)); await put('fire', 13.9, 17); await put('water', 17.9, 17); await all(() => Game.state === 'win' && Game.level.index === 44); assert.equal(await guest.evaluate(() => Game.level.deaths), 0);
    await open(55); await put('fire', 23.5, 15); await all(() => Game.level.sneezes[0].ah > 0 && cues.includes('ah')); await host.evaluate(() => { Game.level.sneezes[0].ah = 2.8; }); await all(() => Game.level.sneezes[0].going); await shot(guest, 's5-sneeze');
    await host.evaluate(() => { Game.level.sneezes[0].x = Game.level.water.x + 40; }); await all(() => Game.level.sneezes[0].puffs === 1 && cues.includes('puffBack')); await all(() => !Game.level.sneezes[0].puff && Game.level.fire.x < 5 * T && !Game.level.trigger('A') && Game.level.falls === 0); await same('fire'); await same('water');
    await put('fire', 27.5, 10); await put('water', 28.6, 10); await host.evaluate(() => { Object.assign(Game.level.sneezes[0], { ah: 2.9 }); }); await all(() => cues.includes('sneeze')); await all(() => Game.state === 'win' && Game.level.index === 54); assert.equal(await guest.evaluate(() => Game.level.deaths), 0);
    await open(60); await host.evaluate(() => { Game.level.hearts.slice(0, 3).forEach(h => { h.on = true; }); }); await put('fire', 24.9, 5); await put('water', 25.9, 5); await all(() => Game.level.hearts.every(h => h.on) && Game.level.mothers[0].state >= 1); await all(() => Game.level.mothers[0].state === 2); await shot(guest, 's5-mother-awake');
    await put('fire', 14, 17); await put('water', 17, 17); await all(() => Game.level.mothers[0].on && cues.includes('motherUp')); await all(() => Game.level.shifts[0].slabs[0].y <= 5 * T + 1 && Game.level.players.every(p => p.onGround && Math.abs(p.y + p.h - 5 * T) < 3)); await same('fire'); await same('water'); await shot(guest, 's5-mother-up');
    await put('fire', 9.9, 5); await put('water', 21.9, 5); await all(() => Game.state === 'win' && MotherFlight.on); await guest.waitForTimeout(900); await shot(guest, 's5-flight'); await guest.click('#skipFlight'); await guest.waitForFunction(() => !MotherFlight.on && getComputedStyle(document.querySelector('#ovWin')).visibility === 'visible');
    assert(await host.evaluate(() => MotherFlight.on), 'the other phone flies on'); await host.keyboard.press('Enter'); await host.waitForFunction(() => !MotherFlight.on && Game.state === 'win' && document.querySelector('#ovWin').classList.contains('show')); assert.equal(await host.evaluate(() => Save.seasonData(5).ranks[59] !== undefined), true);
    console.log('PASS Season 5 on two phones: glide, steam hop, dash, bubble rescue, both down, cracked stone, balloon Pip, Grumble, Baron Bluster, the Copycat, the sneeze, the mother dragon');
    await Promise.all(both.map(p => p.context().close()));
  }
  try {
    if (process.argv.includes('--s5')) { await season5(); assert.deepEqual(errors, []); return; }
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
    await season5();
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.close();
  }
}
run().then(() => process.exit(0), err => { console.error(err); process.exit(1); });
