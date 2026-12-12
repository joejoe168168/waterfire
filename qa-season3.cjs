// Fast pure-Node.js real-physics verifier for all 60 Season 3 levels.
// Extracts the exact physics engine from ember-tide.html and replays full cooperative routes
// from qa-season3-routes.js — verifying every level collects all crystals (including white),
// reaches both doors simultaneously with 0 deaths, and finishes under par.
// Usage:
//   node qa-season3.cjs          verify all defined levels & routes
//   node qa-season3.cjs 5        verify just level 5
//   node qa-season3.cjs 1-15     verify range 1..15
//   node qa-season3.cjs --solo  swap one hero at a time with Shift (can combine with --delayed)
//   node qa-season3.cjs --delayed  wait six seconds before moving in each room
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, 'ember-tide.html'), 'utf8');
const s3Src = fs.readFileSync(path.join(__dirname, 'season3-levels.js'), 'utf8');
const routesPath = path.join(__dirname, 'qa-season3-routes.js');
const routesSrc = fs.existsSync(routesPath) ? fs.readFileSync(routesPath, 'utf8') : '[]';

const mConst = html.indexOf('const T = 36');
const mConstEnd = html.indexOf('const $ = id');
const mPhys = html.indexOf('/* ------------------------- physics constants');
const mRender = html.indexOf('/* ------------------------- rendering');
if (mConst < 0 || mPhys < 0 || mRender < 0) throw new Error('Could not locate engine sections in ember-tide.html');

const keysStart = html.indexOf('  onKey(code) {', html.indexOf('const Game = {'));
const keysEnd = html.indexOf('  loop(now) {', keysStart);
if (keysStart < 0 || keysEnd < 0) throw Error('Could not locate Game.onKey in ember-tide.html');

const engineCode = [
  html.slice(mConst, mConstEnd),
  'const Audio = { init(){}, resume(){}, jump(){}, land(){}, gem(){}, lever(){}, button(){}, door(){}, die(){}, win(){}, swap(){}, spring(){}, bridge(){}, grav(){}, cannon(){}, phase(){}, click(){} };',
  'const UI = { toast(){}, hud(){}, show(){}, hideAll(){} };',
  'const Game = { solo: false, active: "fire", season: 3, level: null, state: "play", fairySel: 0, fairyDrag: null, startLevel(){}, levelComplete(){} };',
  'Object.assign(Game, {' + html.slice(keysStart, keysEnd) + '});',
  'const Input = { down: {}, pressed: {}, flush(){ this.pressed = {}; } };',
  html.slice(mPhys, html.indexOf('/* ------------------------- input')),
  html.slice(html.indexOf('/* ------------------------- level runtime'), mRender),
  fs.readFileSync(path.join(__dirname, 'player-experience.js'), 'utf8').match(/const carryPlatform[\s\S]*?^\};/m)[0],
  s3Src,
  'globalThis.__engine = { T, COLS, ROWS, W, H, Level, Platform, Pulley, Player, Input, Game, SEASON3_LEVELS };'
].join('\n');

const ctx = vm.createContext({ Math, Object, Array, Set, Map, Number, String, Boolean, Error, console, setTimeout: () => {}, clearTimeout: () => {} });
vm.runInContext(engineCode, ctx);
const { T, COLS, ROWS, Level, Input, Game, SEASON3_LEVELS } = ctx.__engine;

// Structural validation on all Season 3 levels
const seenNames = new Set();
for (let i = 0; i < SEASON3_LEVELS.length; i++) {
  const d = SEASON3_LEVELS[i];
  const tag = `S3 Level ${i + 1} (${d.name})`;
  if (seenNames.has(d.name)) throw new Error(`${tag}: duplicate name`);
  seenNames.add(d.name);
  if (d.map.length !== ROWS) throw new Error(`${tag}: height ${d.map.length} !== ${ROWS}`);
  for (let r = 0; r < ROWS; r++) {
    const row = d.map[r];
    if (row.length !== COLS) throw new Error(`${tag}: row ${r} width ${row.length} !== ${COLS}`);
    if (!/^[#.xiL~GFWfwrb*]+$/.test(row)) throw new Error(`${tag}: invalid char in row ${r}: ${row}`);
  }
  const flat = d.map.join('');
  for (const c of 'FWfw') if (flat.split(c).length - 1 !== 1) throw new Error(`${tag}: must have exactly one '${c}'`);
  if (!(d.par > 0 && d.hint)) throw new Error(`${tag}: par and hint required`);
  const sources = new Set(d.ents.filter(e => ['button', 'lever', 'timer', 'sensor', 'ring'].includes(e.t)).map(e => e.id));
  for (const e of d.ents) {
    if (['plat', 'fan', 'mirror', 'frost', 'emitter', 'spring', 'bridge', 'belt', 'gpad', 'cannon', 'current', 'barrier', 'phase'].includes(e.t) && e.id) {
      for (const part of e.id.split(/[&|]/)) {
        if (!sources.has(part)) throw new Error(`${tag}: ${e.t} references missing trigger '${part}' (from '${e.id}')`);
      }
    }
  }
  // Safe idle spawn check (180 substeps = 1.5s)
  const lv = new Level(d, i);
  Game.level = lv; Input.down = {}; Input.flush();
  // Waiting to read a hint should not launch an unattended teammate.
  const spawn = lv.players.map(p => [p.x, p.y]);
  for (let k = 0; k < 180; k++) {
    lv.update(1 / 120); Input.flush();
    lv.players.forEach((p, i) => {
      if (Math.abs(p.x - spawn[i][0]) > T/4 || Math.abs(p.y - spawn[i][1]) > T/4)
        throw Error(tag+': moved '+p.kind+' without input');
    });
  }
  const inWall = p => {
    for (let y = Math.floor((p.y + 0.1) / T); y <= Math.floor((p.y + p.h - 0.1) / T); y++)
      for (let x = Math.floor((p.x + 0.1) / T); x <= Math.floor((p.x + p.w - 0.1) / T); x++)
        if (lv.solid(x, y)) return true;
    return false;
  };
  if (lv.players.some(p => p.dead || inWall(p))) throw new Error(`${tag}: unsafe idle spawn!`);
}
console.log(`Structure & idle-spawn OK for ${SEASON3_LEVELS.length} Season 3 level(s).`);

// Isolate the new cooperative condition in the *game* Level runtime. These
// are deliberately negative tests: an intended route passing says nothing
// about whether the cooldowns, fields or helper are actually required.
function testRelayInterlocks() {
  let checks = 0;
  for (const [i,d] of SEASON3_LEVELS.entries()) {
    const n=i+1, lv=new Level(d,i), source=id=>d.ents.find(e=>e.id===id);
    const ok=(test,msg)=>{ if(!test) throw Error('S3-'+n+' '+msg); checks++; };
    const step=(frames)=>{for(let j=0;j<frames;j++){lv.update(1/120);Input.flush();}};
    Game.level=lv; Input.down={};Input.flush();
    const pad=d.ents.find(e=>e.t==='gpad' && e.id && e.id.split('&').includes('Dock'+n));
    if(pad) {
      const p=lv[pad.only];
      p.x=(pad.x+0.5)*T-p.w/2;p.y=(pad.y+1)*T-p.h;
      step(30);
      ok(p.gravDir===1 && !lv.gpads.find(q=>q.id===pad.id).on,'ignores the partner at the inversion pad');
    }
    const phase=d.ents.find(e=>e.t==='phase' && e.state===1 && e.id.includes('Astral'+n));
    if(phase) {
      step(6);
      ok(!lv.phases.find(p=>p.id===phase.id && p.state===1).active,'second span starts open without a handoff');
    }
    const field=d.ents.find(e=>e.t==='barrier' && e.id==='First'+n);
    if(field) {
      // Walk the *wrong* hero straight into the unlatched upper field.
      // They must stop before it; the positive completion replay then
      // exercises the matching hero opening it from the other side.
      const p=lv[field.elem==='fire'?'water':'fire'];
      p.x=6.5*T-p.w/2;p.y=4*T-p.h;Input.down[p.kind==='fire'?'ArrowRight':'KeyD']=true;
      step(100);Input.down={};
      ok((p.x+p.w/2)/T < field.x+0.5 && !lv.trigger(field.id),'wrong hero crossed a closed field');
    }
    // The two combined cannon branches require a partner on one or the
    // other plate. Powered stars/timer alone must not activate the launcher.
    if(n===43 || n===52) {
      const cn=lv.cannons.find(c=>c.x===17*T);
      lv.states={CP43:true,TS52B:true,Return52:true};
      ok(!lv.trigger(cn.id),'cannon accepts an unattended crossing');
      lv.states['Launch'+n]=true;ok(lv.trigger(cn.id),'first cannon handoff never arms');
      delete lv.states['Launch'+n];lv.states['Land'+n]=true;
      ok(lv.trigger(cn.id),'return cannon handoff never arms');
    }
    // Independently specify the intended controls, rather than deriving
    // them from the signal string under test. Missing a plate, a ring or
    // an earlier latch must block the first crossing.
    const checkGate = (type, x, y, required, latch) => {
      const e = d.ents.find(o => o.t===type && o.x===x && o.y===y);
      const tag = type+' at '+x+','+y;
      if (!e || !e.id || (type==='barrier' && !e.flip) || (type==='phase' && e.state!==1))
        throw Error('S3-'+n+' missing interlock on '+tag);
      lv.states = Object.fromEntries(required.map(key=>[key,true]));
      ok(lv.trigger(e.id),tag+' never opens');
      for (const key of required) {
        lv.states[key]=false;
        ok(!lv.trigger(e.id),tag+' bypasses '+key);
        lv.states[key]=true;
      }
      if (latch) {
        lv.states = { [latch]: true };
        ok(lv.trigger(e.id),tag+' cannot stay open on the return trip');
      }
    };
    if (n===14) checkGate('current',19,11,['L14A','Anchor14'],'L14B');
    if (n===18) checkGate('phase',16,16,['TM18','Catch18'],'G18');
    if (n===21 || n===51) {
      checkGate('barrier',8,16,n===21?['BL21','Ready21']:['CC51','Drive51']);
      // A slow solo player must not lose the crate off a moving belt.
      step(600);
      const box=lv.boxes[0], x=(box.x+box.w/2)/T;
      ok(x>7 && x<8 && !lv.trigger('BR'+n),'unattended crate leaked past its stop or rolled away');
    }
    if (n===23) checkGate('cannon',8,18,['PL23F','Relay23']);
    if (n===26) checkGate('spring',29,18,['BR26','Spring26']);
    if (n===30) checkGate('cannon',25,8,['CN30','Anchor30']);
    if (n===37) {
      checkGate('barrier',11,7,['North37'],'TC37A');
      checkGate('barrier',11,13,['TC37A']);
      checkGate('barrier',21,7,['South37'],'West37');
      checkGate('barrier',22,13,['West37']);
    }
    if (n===38 || n===43) {
      const ferry=lv.plats.find(p=>p.id===(n===38?'Astral38':'Ferry43'));
      step(45);
      ok(ferry && ferry.x===ferry.ax,'ferry leaves without a pilot');
      if (n===43) {
        const place=(p,x)=>{ p.x=(x+0.5)*T-p.w/2; p.y=5*T-p.h; p.vx=p.vy=0; };
        place(lv.fire,24); step(35);
        ok(ferry.x===ferry.ax,'wrong pilot can drive the outbound ferry');
        place(lv.fire,26); place(lv.water,24); step(35);
        ok(ferry.x<ferry.ax,'Water cannot send the ferry');
        place(lv.water,26); step(60);
        ok(ferry.x===ferry.ax,'empty ferry cannot return');
        place(lv.fire,4); step(35);
        ok(ferry.x<ferry.ax,'Fire cannot recover the second rider');
      }
    }
    if (n===41) checkGate('bridge',17,15,['PF41','Prism41'],'Shine41');
    if ([42,48,53,56].includes(n)) {
      const controls=[];
      if(n!==48) controls.push('Release'+n);
      if(n!==42) controls.push('Arc'+n);
      checkGate('barrier',18,1,controls);
    }
    if (n===46 || n===54) {
      // The floor gate must stay down under a teammate parked near its
      // edge even after the fairy leaves the ring to change the top span.
      checkGate('plat',25,15,[n===46?'SC46B':'FR54'],'Dock'+n);
    }
    if (n===47) checkGate('phase',16,17,['NP47','Peak47']);
    if (n===50) checkGate('bridge',22,15,['Dive50','Low50','G50']);
    if (n===52) {
      checkGate('phase',8,5,['Guide52','West52']);
      checkGate('phase',18,5,['Lead52','West52','East52']);
    }
    if (n===57) {
      checkGate('cannon',12,18,['PN57F','Start57','GL57']);
      checkGate('cannon',25,18,['PN57W','Lift57','GR57']);
      checkGate('spring',5,10,['Pass57']);
      checkGate('spring',23,10,['Peak57']);
      checkGate('phase',4,5,['Roof57','Land57']);
    }
    if (n===58) {
      checkGate('phase',3,4,['Arch58','G58B']);
      checkGate('phase',20,4,['Rest58','Step58','G58A','G58B']);
    }
    if (n===60) {
      checkGate('phase',3,4,['K60F','K60W','Catch60','Crest60']);
      checkGate('phase',20,4,['K60F','K60W','Bow60','East60']);
    }
  }
  console.log('Season 3 native relay interlock assertions: '+checks+' passed.');
}
testRelayInterlocks();

// Parse filter arg
let minL = 1, maxL = SEASON3_LEVELS.length;
const delayed = process.argv.includes('--delayed');
const solo = process.argv.includes('--solo');
const range = process.argv.slice(2).find(arg => arg !== '--delayed' && arg !== '--solo');
if (range) {
  [minL, maxL = minL] = range.split('-').map(Number);
  if (!/^\d+(-\d+)?$/.test(range) || minL < 1 || maxL < minL || maxL > SEASON3_LEVELS.length)
    throw Error('Expected a level or range within 1-60');
}
if (delayed) console.log('Waiting six simulated seconds before each route.');

if (solo) console.log('Solo input: one hero per turn, using Shift to switch.');
const KEYS = { fire: ['ArrowLeft', 'ArrowRight', 'ArrowUp'], water: ['KeyA', 'KeyD', 'KeyW'] };

function runRoute(idx, routeFn) {
  const d = SEASON3_LEVELS[idx];
  const level = new Level(d, idx);
  Game.level = level; Game.state = 'play'; Game.solo = solo; Game.active = 'fire'; Game.fairySel = 0; Game.fairyDrag = null;

  const pos = () => level.players.map(p => `${p.kind}(${((p.x + p.w / 2) / T).toFixed(2)},${((p.y + p.h) / T).toFixed(2)},g=${p.gravDir || 1})`).join(' ') + (level.boxes.length ? ' box(' + level.boxes.map(b => `${((b.x + b.w / 2) / T).toFixed(1)},${((b.y + b.h) / T).toFixed(1)}`).join(';') + ')' : '') + ` t=${level.time.toFixed(1)}`;
  const feet = k => (level[k].y + level[k].h) / T;
  const top = k => level[k].y / T;
  const cx = k => (level[k].x + level[k].w / 2) / T;
  const grav = k => level[k].gravDir || 1;
  const plat = i => level.plats[i];
  const box = i => level.boxes[i];
  const lit = id => level.trigger(id);

  function tick(actions) {
    Input.down = {}; Input.pressed = {};
    if (solo && actions) {
      const moving = ['fire','water'].filter(k => actions[k] && (actions[k].dir || actions[k].jump));
      if (moving.length > 1) throw Error('simultaneous solo input');
      if (moving.length && moving[0] !== Game.active) {
        Game.onKey('ShiftLeft');
        if (Game.active !== moving[0]) throw Error('hero swap failed');
        wait(15); // a quarter-second to lift the previous input and switch
        if (level.done) return;
      }
    }
    for (const kind of ['fire', 'water']) {
      const c = actions && actions[kind]; if (!c) continue;
      const k = KEYS[solo ? 'fire' : kind]; // one set of arrows in Solo
      if (c.dir > 0) Input.down[k[1]] = true; else if (c.dir < 0) Input.down[k[0]] = true;
      if (c.jump) { Input.down[k[2]] = true; if (level[kind].onGround) Input.pressed[k[2]] = true; }
    }
    level.update(1 / 120); Input.flush();
    level.update(1 / 120); Input.flush();
    if (level.deaths > 0) throw new Error('DEATH at ' + pos());
  }
  function wait(n = 30, actions) { for (let i = 0; i < n; i++) { if (level.done) return; tick(actions); } }
  function until(test, limit = 3000, actions) {
    for (let i = 0; i < limit; i++) { if (level.done || test()) return; tick(actions); }
    throw new Error('until timed out; ' + pos());
  }
  function go(kind, x, o = {}) {
    const { jump = false, feet: f, top: tp, limit = 1600, tol = 5, other = null } = o;
    const p = level[kind], target = x * T;
    for (let i = 0; i < limit; i++) {
      if (level.done) return;
      const d = target - (p.x + p.w / 2);
      const yOk = (f === undefined || Math.abs((p.y + p.h) / T - f) < 0.2) && (tp === undefined || Math.abs(p.y / T - tp) < 0.2);
      if (Math.abs(d) < tol && yOk && p.onGround) { wait(4, other ? { [other.kind]: other } : null); return; }
      const a = { [kind]: { dir: Math.abs(d) < 3 ? 0 : Math.sign(d), jump } };
      if (other) a[other.kind] = other;
      tick(a);
    }
    throw new Error(`${kind} cannot reach ${x}${f !== undefined ? '@' + f : ''}; ${pos()}`);
  }
  function goBoth(xf, xw, o = {}) {
    const { jump = false, jumpF, jumpW, ff, fw, limit = 1800 } = o;
    if (solo) {
      if (xf != null) go('fire', xf, { jump: jumpF ?? jump, feet: ff, limit });
      if (xw != null) go('water', xw, { jump: jumpW ?? jump, feet: fw, limit });
      return;
    }
    for (let i = 0; i < limit; i++) {
      if (level.done) return;
      const a = {}; let done = true;
      for (const [kind, x, f, j] of [['fire', xf, ff, jumpF === undefined ? jump : jumpF], ['water', xw, fw, jumpW === undefined ? jump : jumpW]]) {
        if (x === undefined || x === null) { a[kind] = { dir: 0 }; continue; }
        const p = level[kind], d = x * T - (p.x + p.w / 2);
        const at = Math.abs(d) < 5 && (f === undefined || Math.abs((p.y + p.h) / T - f) < 0.2) && p.onGround;
        if (!at) done = false;
        a[kind] = { dir: at || Math.abs(d) < 3 ? 0 : Math.sign(d), jump: at ? false : j };
      }
      if (done) { wait(4); return; }
      tick(a);
    }
    throw new Error('goBoth timed out; ' + pos());
  }
  function hop(kind, dir, n = 35, o = {}) {
    const { hold = n, other = null } = o;
    for (let i = 0; i < n; i++) {
      if (level.done) return;
      const a = { [kind]: { dir, jump: i < hold } };
      if (other) a[other.kind] = other;
      tick(a);
    }
  }
  function springTo(kind, springX, landX, landY, o = {}) {
    const { limit = 800, holdDir = null } = o;
    const p = level[kind];
    for (let i = 0; i < 600; i++) {
      if (level.done) return;
      if (!p.onGround && p.vy < -150) break;
      const d = springX * T - (p.x + p.w / 2);
      tick({ [kind]: { dir: Math.abs(d) < 3 ? 0 : Math.sign(d), jump: false } });
    }
    for (let i = 0; i < limit; i++) {
      if (level.done) return;
      const d = landX * T - (p.x + p.w / 2);
      const cleared = (p.y + p.h) / T <= landY + 0.05;
      const dir = (holdDir !== null && !cleared && p.vy < 0) ? holdDir : (Math.abs(d) < 4 ? 0 : Math.sign(d));
      tick({ [kind]: { dir, jump: false } });
      if (p.onGround && Math.abs((p.y + p.h) / T - landY) < 0.35 && Math.abs(d) < 28) { wait(4); return; }
    }
    throw new Error(`${kind} springTo(${springX}->${landX}@${landY}) failed; ${pos()}`);
  }
  function enterCannon(kind, cannonX, cond, limit = 900) {
    const p = level[kind];
    for (let i = 0; i < 500; i++) {
      if (level.done || p.cannon) break;
      const d = cannonX * T - (p.x + p.w / 2);
      tick({ [kind]: { dir: Math.abs(d) < 3 ? 0 : Math.sign(d) } });
    }
    if (!p.cannon) throw new Error(`${kind} never entered cannon at ${cannonX}; ${pos()}`);
    for (let i = 0; i < limit; i++) {
      if (level.done || cond()) return;
      tick();
    }
    throw new Error(`${kind} enterCannon(${cannonX}) flight timed out; ${pos()}`);
  }
  function walkTo(kind, targetX, cond, limit = 900) {
    const p = level[kind];
    for (let i = 0; i < limit; i++) {
      if (level.done || cond()) return;
      const d = targetX * T - (p.x + p.w / 2);
      tick({ [kind]: { dir: Math.abs(d) < 3 ? 0 : Math.sign(d) } });
    }
    throw new Error(`${kind} walkTo(${targetX}) timed out; ${pos()}`);
  }
  function pushBox(kind, bi, targetX, o = {}) {
    const { limit = 1600, tol = 6 } = o;
    const b = level.boxes[bi], p = level[kind];
    const dir = Math.sign(targetX * T - (b.x + b.w / 2));
    if (!dir) return;
    go(kind, (b.x + b.w / 2) / T - dir * 1.15, { tol: 10, limit: 1000 });
    for (let i = 0; i < limit; i++) {
      if (level.done) return;
      const bc = b.x + b.w / 2;
      if (dir * (bc - targetX * T) >= -tol) { wait(4); return; }
      tick({ [kind]: { dir } });
    }
    throw new Error(`${kind} pushBox(${bi}->${targetX}) failed; box@(${((b.x + b.w / 2) / T).toFixed(2)},${((b.y + b.h) / T).toFixed(2)}) ${pos()}`);
  }
  function portal(kind, i, o = {}) {
    const p = level[kind], pt = level.portals[i], dir = Math.sign(pt.cx - (p.x + p.w / 2)) || 1;
    for (let n = 0; n < (o.limit || 900); n++) {
      if (p.portalLock === pt.to) { wait(4); return; }
      tick({ [kind]: { dir, jump: !!o.jump } });
    }
    throw new Error(kind + ' never went through portal ' + i + '; ' + pos());
  }
  function land(kind, limit = 600, dir = 0) {
    const p = level[kind];
    until(() => !p.cannon && p.onGround, limit, dir ? { [kind]: { dir } } : null);
    wait(4);
  }
  function fairy(i, x, y) {
    if (solo) {
      // One drag at a time through the same target path as the canvas.
      Game.fairyDrag = { i, x: x * T, y: y * T };
      wait(3);
      Game.fairyDrag = null;
    } else {
      const f = level.fairies[i]; f.tx = x * T; f.ty = y * T;
    }
  }
  function fairyAt(i, limit = 1800) { const f = level.fairies[i]; until(() => Math.hypot(f.x - f.tx, f.y - f.ty) < 2, limit); }
  function ride(kind, x, f, o = {}) {
    const p = level[kind];
    const lift = level.plats.find(s => x * T >= s.x - 2 && x * T <= s.x + s.w + 2 && (s.auto || s.pulley || s.by !== s.ay));
    if (lift && !level.restingOn(p, lift)) {
      const fl = (p.y + p.h) / T;
      go(kind, p.x + p.w / 2 < lift.x ? lift.x / T - 0.8 : (lift.x + lift.w) / T + 0.8);
      until(() => Math.abs(lift.y / T - fl) < 0.25);
      go(kind, x, { jump: true });
    }
    until(() => Math.abs((p.y + p.h) / T - f) < 0.2 && p.onGround, o.limit || 2400);
  }

  wait(delayed ? 364 : 4);
  routeFn({ level, T, cx, feet, top, grav, plat, box, lit, wait, until, go, goBoth, hop, springTo, walkTo, enterCannon, pushBox, portal, land, fairy, fairyAt, ride, tick });
  wait(8);
  if (!level.done) throw new Error('doors not both occupied; ' + pos());
  const missed = level.gems.filter(g => !g.got);
  if (missed.length) throw new Error('missed ' + missed.length + ' crystal(s) at ' + missed.map(g => `${g.kind}(${(g.x / T).toFixed(1)},${(g.y / T).toFixed(1)})`).join(', '));
  if (!(level.time <= d.par)) throw new Error(`over par: ${level.time.toFixed(1)}s / ${d.par}s`);
  return `PASS S3-${idx + 1} ${d.name}: all ${level.gems.length} crystals, both exits, 0 deaths, ${level.time.toFixed(1)}s / par ${d.par}s`;
}

const routes = vm.runInContext(`(${routesSrc})`, vm.createContext({ Math }));
if (SEASON3_LEVELS.length !== 60 || routes.length !== 60) throw Error('Season 3 needs 60 levels and 60 completion routes');
let passed = 0, failed = 0;
for (let i = minL - 1; i < Math.min(maxL, SEASON3_LEVELS.length); i++) {
  if (typeof routes[i] !== 'function') throw Error('Missing full completion route for S3-'+(i+1));
  try {
    console.log(runRoute(i, routes[i]));
    passed++;
  } catch (err) {
    console.error(`FAIL S3-${i + 1} ${SEASON3_LEVELS[i].name}: ${err.message}`);
    failed++;
  }
}
console.log(`\nSummary: ${passed} passed, ${failed} failed (of ${SEASON3_LEVELS.length} levels defined).`);
if (failed) process.exit(1);
