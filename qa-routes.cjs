// Shared headless harness: replays every verified completion route (S1 20-60, S2, S3) on altered levels.
// It borrows the route drivers from the existing suites, so there is one source of truth for the routes.
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const Tools = require('./level-tools.js');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

function season(n) { // season2/season3 suites: everything above the final loop, minus their long self-tests
  const src = read(`qa-season${n}.cjs`), cut = src.lastIndexOf('const routes = ');
  if (cut < 0) throw Error(`qa-season${n}.cjs changed shape`);
  const m = { exports: {} }, quiet = { ...console, log() { } };
  // Season 3 exposes runRoute(); Season 2 drives a module-level `level`.
  const tail = n === 3 ? `const routes = vm.runInContext('(' + routesSrc + ')', vm.createContext({ Math })); module.exports.run = i => runRoute(i, routes[i]); module.exports.runRoute = runRoute;`
    : `const routes = eval(routesSrc); module.exports.run = i => { const d = SEASON2_LEVELS[i]; Game.solo = false; level = new Level(d, i); Game.level = level;
        wait(4); routes[i](); wait(8);
        if (!level.done) throw Error('not finished'); if (level.gems.some(g => !g.got)) throw Error('missed crystals'); if (!(level.time <= d.par)) throw Error('over par'); };`;
  new Function('require', 'module', '__dirname', 'console', 'process', src.slice(0, cut) + `
    Object.assign(module.exports, { Level, Input, Game, levels: SEASON${n}_LEVELS }); ${tail}`)(require, m, __dirname, quiet, { argv: ['node', 'x'], exit: process.exit });
  return Object.assign(m.exports, { season: n, first: 0 });
}
function season1() {
  const html = read('ember-tide.html'), at = s => { const i = html.indexOf(s); if (i < 0) throw Error('missing ' + s); return i; };
  const mL = at('const LEVELS = ['), qa = read('qa-bonus-levels.cjs');
  const dsl = qa.slice(qa.indexOf('let level=null;'), qa.indexOf('const routes=eval(routesSrc);'));
  const src = [html.slice(at('const T = 36'), at('const $ = id')),
    'const Audio = new Proxy({}, { get: () => () => {} }); const UI = { toast(){} }; const Input = { down:{}, pressed:{}, flush(){ this.pressed = {}; } };',
    'const Game = { solo:false, active:"fire", season:1, level:null, state:"play", fairySel:0, fairyDrag:null, startLevel(){}, levelComplete(){} };',
    html.slice(at('/* ------------------------- physics constants'), at('/* ------------------------- input')),
    html.slice(at('/* ------------------------- level runtime'), at('/* ------------------------- rendering')),
    read('player-experience.js').match(/const carryPlatform[\s\S]*?^\};/m)[0], html.slice(mL, html.indexOf('/* -------------------------', mL + 10)), read('levels-pack.js'),
    dsl, `const routes = ${read('qa-bonus-routes.js')};
    globalThis.E = { Level, Input, Game, levels: LEVELS, routes, run(i) { const d = LEVELS[i]; level = new Level(d, i); Game.level = level;
      wait(4); routes[i - 19](); wait(6);
      if (!level.done) throw Error('not finished'); if (level.gems.some(g => !g.got)) throw Error('missed crystals'); if (!(level.time < d.par)) throw Error('over par'); } };`].join('\n');
  const ctx = vm.createContext({ console: { ...console, log() { } }, setTimeout() { }, clearTimeout() { } }); vm.runInContext(src, ctx);
  return { ctx, ...ctx.E, season: 1, first: 19 };
}
const SWAP = { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft', KeyA: 'KeyD', KeyD: 'KeyA' };

// Run a route while recording inputs, then hand the recording to `check`.
function record(eng, i, after) {
  const proto = eng.Level.prototype, orig = proto.update, log = [];
  proto.update = function (dt) {
    log.push({ d: { ...eng.Input.down }, p: { ...eng.Input.pressed }, f: this.fairies.map(f => [f.tx, f.ty]) });
    orig.call(this, dt); if (after && !this.done && !(this.dying > 0)) after(this, dt);
  };
  try { eng.run(i); } finally { proto.update = orig; }
  return { log, level: eng.Game.level };
}
function replayMirrored(eng, i, def, log) {
  eng.Game.season = eng.season; const lv = new eng.Level(def, i); eng.Game.level = lv; eng.Game.solo = false;
  const swap = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [SWAP[k] || k, v]));
  for (const s of log) {
    eng.Input.down = swap(s.d); eng.Input.pressed = swap(s.p); s.f.forEach(([x, y], n) => { lv.fairies[n].tx = 1152 - x; lv.fairies[n].ty = y; });
    lv.update(1 / 120); eng.Input.flush();
  }
  if (lv.deaths) throw Error('death'); if (!lv.done) throw Error('not finished'); if (lv.gems.some(g => !g.got)) throw Error('missed crystals');
  return lv;
}
module.exports = { season, season1, engines: () => [season1(), season(2), season(3)], record, replayMirrored, Tools };

if (require.main === module) {
  const out = { mirror: {}, moon: {} };
  for (const eng of module.exports.engines()) {
    const S = eng.season; out.mirror[S] = []; out.moon[S] = []; const why = [];
    for (let i = eng.first; i < 60; i++) {
      let rec; try { rec = record(eng, i); } catch (e) { why.push(`${S}-${i + 1} BASE ${e.message}`); continue; }
      const m = Tools.mirror(eng.levels[i]);
      if (m) try { replayMirrored(eng, i, m, rec.log); out.mirror[S].push(i); } catch (e) { why.push(`${S}-${i + 1} mirror ${e.message}`); }
      try { record(eng, i, Tools.moon); out.moon[S].push(i); } catch (e) { }
    }
    console.log(`S${S}: mirror ${out.mirror[S].length}, moon ${out.moon[S].length}`, why.join(' | '));
  }
  console.log(JSON.stringify(out));
}
