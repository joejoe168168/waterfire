'use strict';
/* =========================================================================
   Season 4 — The Storm Crown: rooms where the elements themselves act.
     bramble   solid thorns. Fire Jay sets them alight by touch; flame runs along
               connected thorns and lights braziers beside them. Water Jac regrows
               them from a bulb.
     plant     a pot. Water Jac's touch grows a leaf lift; Fire Jay's touch wilts it.
     brazier   a switch with an opinion: Fire Jay lights it, Water Jac puts it out.
     iceblock  solid ice. Fire Jay melts it, a switch in its own right. Some blocks freeze over again.
     basin     fills with water while powered and drains when not. Crates float up with it.
     crust     lava that hardens to obsidian while powered. Fire Jay melts it underfoot.
     kettle    Water Jac fills it, Fire Jay boils it: steam for a few seconds.
     rod/coil  lightning leaps from rods across iron orbs, dead relay posts — and Water Jac —
               to the coils it powers.
   Pure rules, no drawing (that is season4-scenery.js), so the Node verifier runs this file as is.
   Loaded after the engine; Level.extend() is the constructor's hook for season modules.
   ========================================================================= */
const STORM = {
  THORN: 'B', ICEBLOCK: 'I', OBSIDIAN: 'O',
  SPREAD: 0.16, BURN: 0.6,              // seconds: flame to the next thorn / thorn to ash
  MELT: 0.6, FILL: 0.55,                 // seconds: touch to melt a block / each basin row to fill
  UNDERFOOT: 0.28, RECAST: 2.4,         // seconds: Jay's weight to melt obsidian / before it sets again
  LEAF: 95, FLOAT: 90, REACH: 4.6 * T   // px/s leaf growth, px/s crates rise in filling water, px a spark can leap
};

{
  const storm = STORM;
  const grown = (r, n) => ({ x: r.x - n, y: r.y - n, w: r.w + 2 * n, h: r.h + 2 * n });
  const tileRect = (x, y, w = 1, h = 1) => ({ x: x * T, y: y * T, w: w * T, h: h * T });
  const FX = { fire: '#ffb36b', water: '#9fe6ff', leaf: '#a8f08a', steam: '#e9f7ff', spark: '#d9ccff' };

  const extend = Level.prototype.extend;
  Level.prototype.extend = function (def) {
    extend.call(this, def);
    this.thorns = []; this.thornAt = new Map(); this.bulbs = []; this.plants = []; this.braziers = [];
    this.iceblocks = []; this.basins = []; this.crusts = []; this.kettles = []; this.rods = []; this.coils = []; this.arcs = [];
    for (const e of def.ents) {
      const w = e.w || 1, h = e.h || 1, at = { x: e.x * T, y: e.y * T };
      if (e.t === 'bramble') {
        const cells = [];
        for (let y = e.y; y < e.y + h; y++) for (let x = e.x; x < e.x + w; x++) {
          const c = { x, y, state: 0, t: 0 };            // 0 alive, 1 burning, 2 ash
          cells.push(c); this.thorns.push(c); this.thornAt.set(x + ',' + y, c); this.grid[y][x] = storm.THORN;
        }
        for (const s of [].concat(e.seed || [])) this.bulbs.push({ x: s.x * T, y: s.y * T, cells, anim: 0, near: false });
      } else if (e.t === 'plant') {
        const slab = new Platform({ x: e.x, y: e.y, w, to: { x: e.x, y: e.y - (e.h || 4) }, speed: e.speed || storm.LEAF, id: '#leaf' + this.plants.length });
        const plant = { id: slab.id, power: e.id || null, on: !!e.grown, slab, x: (e.x + (w - 1) / 2) * T, y: at.y, anim: 0 };
        slab.leaf = plant; if (plant.on) slab.y = slab.by;
        this.plats.push(slab); this.plants.push(plant); this.sources.push(plant);
        if (e.id) this.sources.push({ id: e.id, get on() { return plant.on; } });
      } else if (e.t === 'brazier') {
        const b = { ...at, id: e.id, on: !!e.lit, heat: e.lit ? 1 : 0, near: {} };
        this.braziers.push(b); this.sources.push(b);
      } else if (e.t === 'iceblock') {
        const b = { ...at, w: w * T, h: h * T, tx: e.x, ty: e.y, tw: w, th: h, heat: 0, melted: false, back: e.back || 0, rest: 0, id: e.id || null, on: false };
        for (let y = e.y; y < e.y + h; y++) for (let x = e.x; x < e.x + w; x++) this.grid[y][x] = storm.ICEBLOCK;
        this.iceblocks.push(b); if (b.id) this.sources.push(b);
      } else if (e.t === 'basin') {
        const rows = [];
        for (let y = e.y + h - 1; y >= e.y; y--) {
          const row = [];
          for (let x = e.x; x < e.x + w; x++) if (this.grid[y][x] === '.') row.push({ x, y, kind: 'water' });
          rows.push(row);
        }
        const b = { ...at, w: w * T, h: h * T, id: e.id, flip: !!e.flip, rows, level: 0, depth: 0, flow: 0 };
        this.basins.push(b);
      } else if (e.t === 'crust') {
        const cells = [];
        for (const l of this.liquids) if (l.kind === 'lava' && l.x >= e.x && l.x < e.x + w && l.y >= e.y && l.y < e.y + h) cells.push({ l, hard: false, load: 0, rest: 0, glow: 0 });
        this.crusts.push({ ...at, w: w * T, h: h * T, id: e.id, flip: !!e.flip, cells, age: 0 });
      } else if (e.t === 'kettle') {
        const k = { ...at, id: e.id, dur: e.dur || 6, full: false, boil: 0, near: {}, hiss: 0, on: false };
        this.kettles.push(k); this.sources.push(k);
      } else if (e.t === 'orb') {
        this.boxes.push({ x: at.x + (T - BOX) / 2, y: at.y + T - BOX, w: BOX, h: BOX, vx: 0, vy: 0, gravDir: 1, gLock: 0, cannon: null, cannonCd: 0, on: null, isBox: true, mirror: null, orb: true, live: false });
      } else if (e.t === 'rod') this.rods.push({ ...at, id: e.id || null, relay: !!e.relay, live: false });
      else if (e.t === 'coil') { const c = { ...at, id: e.id, on: false, glow: 0 }; this.coils.push(c); this.sources.push(c); }
    }
    // a crystal sunk in a pool sits in liquid, not in a bubble of air
    for (const g of this.gems) {
      const x = Math.floor(g.x / T), y = Math.floor(g.y / T), kind = this.liquidAt(x - 1, y);
      if (kind && this.grid[y][x] === '.' && this.liquidAt(x + 1, y) === kind && this.liquidAt(x, y - 1) === kind) { this.grid[y][x] = { lava: 'L', water: '~', goo: 'G' }[kind]; this.liquids.push({ x, y, kind }); }
    }
    this.stormy = !!(this.thorns.length || this.plants.length || this.braziers.length || this.iceblocks.length || this.basins.length || this.crusts.length || this.kettles.length || this.rods.length);
    if (this.rods.length) this.traceArcs();
    // rooms open settled: basins that start powered start full, crusts that start powered start hard
    for (const s of this.sources) if (s.on) this.states[s.id] = true;
    for (const b of this.basins) if (this.trigger(b.id) !== b.flip) this.setDepth(b, (b.rows.length - 0.45) * T);
    for (const k of this.crusts) if (this.trigger(k.id) !== k.flip) for (const c of k.cells) this.hardenCrust(c);
  };

  const solid = Level.prototype.solid;
  Level.prototype.solid = function (x, y) {
    if (this.stormy && x >= 0 && x < COLS && y >= 0 && y < ROWS) {
      const c = this.grid[y][x];
      if (c === storm.THORN || c === storm.ICEBLOCK || c === storm.OBSIDIAN) return true;
    }
    return solid.call(this, x, y);
  };

  const update = Level.prototype.update;
  Level.prototype.update = function (dt) {
    const live = !this.done && this.dying <= 0;
    update.call(this, dt);
    if (this.stormy && live && !this.done && this.dying <= 0 && (Game.level === this || this.replay)) this.updateStorm(dt);
  };

  Object.assign(Level.prototype, {
    updateStorm(dt) {
      const { fire, water } = this;
      const bodies = [...this.players, ...this.boxes];
      this.burnThorns(dt, bodies);
      for (const b of this.bulbs) {
        b.anim = Math.max(0, b.anim - dt * 2);
        const near = overlap(water, tileRect(b.x / T, b.y / T));
        if (near && b.cells.some(c => c.state === 2)) this.regrow(b, bodies);
        b.near = near;
      }
      for (const p of this.plants) {
        // Jac can water it from either side of a folded leaf; only the pot itself can be scorched.
        const wet = overlap(water, { x: p.slab.ax - 7, y: p.y + 4, w: p.slab.w + 14, h: T - 4 });
        const hot = overlap(fire, { x: p.x + 4, y: p.y + 4, w: T - 8, h: T - 4 });
        if (wet !== hot && p.on !== wet) {
          p.on = wet; p.anim = 1;
          if (wet) Audio.bridge(); else Audio.land();
          this.burst(p.x + T / 2, p.y + 8, wet ? FX.leaf : FX.fire, 14, 110, true);
        }
        p.anim = Math.max(0, p.anim - dt * 2);
      }
      for (const b of this.braziers) {
        const bowl = { x: b.x + 5, y: b.y + 4, w: T - 10, h: T - 4 };
        for (const p of this.players) {
          const near = overlap(p, bowl), lights = p.kind === 'fire';
          if (near && !b.near[p.kind] && b.on !== lights) this.setBrazier(b, lights);
          b.near[p.kind] = near;
        }
        b.heat = lerp(b.heat, b.on ? 1 : 0, Math.min(1, dt * 9));
      }
      this.meltIce(dt); this.fillBasins(dt);
      this.setCrust(dt, bodies);
      for (const k of this.kettles) {
        const pot = { x: k.x + 3, y: k.y + 4, w: T - 6, h: T - 4 };
        const wet = overlap(water, pot), hot = overlap(fire, pot);
        if (wet && !k.full && k.boil <= 0) { k.full = true; Audio.button(); this.burst(k.x + T / 2, k.y + 6, FX.water, 10, 80, true); }
        if (hot && !k.near.fire) {
          if (k.full) { k.full = false; k.boil = k.dur; Audio.spring(); this.burst(k.x + T / 2, k.y, FX.steam, 20, 150, true); }
          else if (k.boil <= 0) { k.hiss = 1; Audio.land(); }
        }
        k.near.fire = hot;
        if (k.boil > 0) { const was = k.boil; k.boil = Math.max(0, k.boil - dt); if (was > 1.5 && k.boil <= 1.5) Audio.button(); }
        k.on = k.boil > 0; k.hiss = Math.max(0, k.hiss - dt * 2);
      }
      if (this.rods.length) this.traceArcs();
      for (const c of this.coils) c.glow = lerp(c.glow, c.on ? 1 : 0, Math.min(1, dt * 10));
    },

    /* ---- thorns ---- */
    ignite(c) {
      if (!c || c.state !== 0) return;
      c.state = 1; c.t = 0;
      this.burst(c.x * T + T / 2, c.y * T + T / 2, FX.fire, 5, 90, true);
    },
    burnThorns(dt, bodies) {
      if (!this.thorns.length) return;
      const reach = grown(this.fire, 3);
      let lit = false;
      for (const c of this.thorns) if (c.state === 0 && !this.fire.dead && overlap(reach, tileRect(c.x, c.y))) { this.ignite(c); lit = true; }
      if (lit) Audio.noise ? Audio.noise(0.3, 0.12, 0, 900) : 0;
      for (const c of this.thorns) {
        if (c.state !== 1) continue;
        const was = c.t; c.t += dt;
        if (was < storm.SPREAD && c.t >= storm.SPREAD) {
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            this.ignite(this.thornAt.get((c.x + dx) + ',' + (c.y + dy)));
            for (const b of this.braziers) if (!b.on && b.x === (c.x + dx) * T && b.y === (c.y + dy) * T) this.setBrazier(b, true);
          }
        }
        if (c.t >= storm.BURN) { c.state = 2; this.grid[c.y][c.x] = '.'; }
      }
    },
    regrow(bulb, bodies) {
      let grew = false;
      for (const c of bulb.cells) {
        if (c.state !== 2 || bodies.some(b => overlap(b, tileRect(c.x, c.y))) || overlap(grown(this.fire, 5), tileRect(c.x, c.y))) continue;
        c.state = 0; c.t = 0; this.grid[c.y][c.x] = storm.THORN; grew = true;
        this.burst(c.x * T + T / 2, c.y * T + T / 2, FX.leaf, 3, 50);
      }
      if (grew) { bulb.anim = 1; Audio.bridge(); }
    },
    setBrazier(b, on) {
      b.on = on;
      if (on) Audio.lever(); else Audio.land();
      this.burst(b.x + T / 2, b.y + 6, on ? FX.fire : FX.steam, 12, 100, true);
    },

    /* ---- ice, basins and obsidian ---- */
    addWater(l) { if (!this.liquids.includes(l)) { this.liquids.push(l); this.grid[l.y][l.x] = '~'; } },
    dryWater(l) { const i = this.liquids.indexOf(l); if (i >= 0) { this.liquids.splice(i, 1); this.grid[l.y][l.x] = '.'; } },
    freeze(b) {
      b.melted = b.on = false; b.heat = 0; Audio.bridge();
      for (let y = b.ty; y < b.ty + b.th; y++) for (let x = b.tx; x < b.tx + b.tw; x++) this.grid[y][x] = storm.ICEBLOCK;
      this.burst(b.x + b.w / 2, b.y + b.h / 2, '#e8fbff', 10, 70);
    },
    thaw(b) {
      b.melted = b.on = true; b.heat = 1; b.rest = 0;
      for (let y = b.ty; y < b.ty + b.th; y++) for (let x = b.tx; x < b.tx + b.tw; x++) this.grid[y][x] = '.';
    },
    meltIce(dt) {
      for (const b of this.iceblocks) {
        if (!b.melted) {
          b.heat = clamp(b.heat + (overlap(grown(this.fire, 3), b) ? dt / storm.MELT : -dt * 0.3), 0, 1);
          if (b.heat >= 1) { this.thaw(b); Audio.door(); this.burst(b.x + b.w / 2, b.y + b.h / 2, FX.water, 26, 160, true); }
        } else if (b.back) {
          // a glacier's breath: the block closes again once nobody is standing in the gap
          b.rest += dt;
          if (overlap(grown(this.fire, 5), b) || overlap(this.water, b) || this.boxes.some(c => overlap(c, b))) b.rest = Math.min(b.rest, b.back - 0.4);
          else if (b.rest >= b.back) this.freeze(b);
        }
      }
    },
    pourRow(b) { for (const l of b.rows[b.level++]) this.addWater(l); },
    drainRow(b) { for (const l of b.rows[--b.level]) this.dryWater(l); },
    // The surface moves smoothly; a row of tiles turns to water as the surface reaches its waterline.
    setDepth(b, depth) {
      b.depth = depth;
      const level = clamp(Math.floor(depth / T + 0.45), 0, b.rows.length);
      while (b.level < level) this.pourRow(b);
      while (b.level > level) this.drainRow(b);
    },
    fillBasins(dt) {
      for (const b of this.basins) {
        const goal = this.trigger(b.id) !== b.flip ? (b.rows.length - 0.45) * T : 0, step = T / storm.FILL * dt;
        b.flow = clamp(b.flow + (b.depth === goal ? -dt * 2 : dt * 6), 0, 1);
        if (b.depth !== goal) this.setDepth(b, b.depth < goal ? Math.min(goal, b.depth + step) : Math.max(goal, b.depth - step));
        if (!b.depth) continue;
        // crates float: they ride the surface up and down, with whoever stands on them
        const surface = b.y + b.h - b.depth + 5;
        for (const c of this.boxes) {
          if (c.x + c.w <= b.x || c.x >= b.x + b.w || c.y + c.h <= surface || c.y > b.y + b.h) continue;
          const dy = -Math.min(storm.FLOAT * dt, c.y + c.h - surface);
          const riders = this.players.filter(p => !p.dead && this.restingOn(p, c));
          for (const p of riders) this.moveY(p, dy);
          if (!this.moveY(c, dy)) c.vy = -GRAV * dt;      // cancels next tick's gravity: the crate hangs in the water
          for (const p of riders) p.y = Math.min(p.y, c.y - p.h);
        }
      }
    },
    setCrust(dt, bodies) {
      for (const k of this.crusts) {
        const want = this.trigger(k.id) !== k.flip;
        k.age = want ? k.age + dt : 0;
        k.cells.forEach((c, i) => {
          const r = tileRect(c.l.x, c.l.y);
          if (c.hard) {
            const stood = !this.fire.dead && overlap({ x: this.fire.x + 4, y: this.fire.y + this.fire.h, w: this.fire.w - 8, h: 4 }, r);
            c.load = stood || !want ? c.load + dt : Math.max(0, c.load - dt * 0.5);
            if (c.load >= (want ? storm.UNDERFOOT : 0.7)) this.meltCrust(c);
          } else {
            c.rest = Math.max(0, c.rest - dt);
            if (want && c.rest <= 0 && k.age > i * 0.07 && !bodies.some(b => overlap(b, r))) this.hardenCrust(c);
          }
          c.glow = c.hard ? c.load / storm.UNDERFOOT : 1;
        });
      }
    },
    hardenCrust(c) {
      c.hard = true; c.load = 0; this.grid[c.l.y][c.l.x] = storm.OBSIDIAN;
      const i = this.liquids.indexOf(c.l); if (i >= 0) this.liquids.splice(i, 1);
      this.burst(c.l.x * T + T / 2, c.l.y * T + 6, FX.steam, 4, 60);
    },
    meltCrust(c) {
      c.hard = false; c.load = 0; c.rest = storm.RECAST; this.grid[c.l.y][c.l.x] = 'L';
      if (!this.liquids.includes(c.l)) this.liquids.push(c.l);
      this.burst(c.l.x * T + T / 2, c.l.y * T + 6, '#ff8a3d', 5, 80, true);
    },

    /* ---- lightning ---- */
    clearShot(a, b) {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 9);
      for (let i = 1; i < n; i++) {
        const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n;
        if (this.solid(Math.floor(x / T), Math.floor(y / T))) return false;
        for (const g of this.plats) if (g.gate && x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h) return false;
      }
      return true;
    },
    traceArcs() {
      // Every conductor is a node with a leap point; the storm walks outward from live rods.
      const nodes = [];
      for (const r of this.rods) nodes.push({ o: r, x: r.x + T / 2, y: r.y + T / 2, rod: !r.relay });
      for (const c of this.coils) nodes.push({ o: c, x: c.x + T / 2, y: c.y + T / 2, coil: true });
      for (const b of this.boxes) if (b.orb) nodes.push({ o: b, x: b.x + b.w / 2, y: b.y + b.h / 2 });
      if (!this.water.dead) nodes.push({ o: this.water, x: this.water.x + this.water.w / 2, y: this.water.y + this.water.h / 2 });
      this.arcs.length = 0;
      for (const n of nodes) n.live = false;
      const queue = nodes.filter(n => n.rod && (!n.o.id || this.trigger(n.o.id)));
      for (const n of queue) n.live = true;
      while (queue.length) {
        const a = queue.shift();
        for (const b of nodes) {
          if (b.live || Math.hypot(a.x - b.x, a.y - b.y) > storm.REACH || !this.clearShot(a, b)) continue;
          b.live = true; if (!b.coil) queue.push(b);          // a coil drinks the spark; everything else passes it on
          this.arcs.push([a.x, a.y, b.x, b.y]);
        }
      }
      for (const n of nodes) {
        if (n.coil) { if (n.live && !n.o.on) { Audio.phase(); this.burst(n.x, n.y, FX.spark, 10, 110, true); } n.o.on = n.live; }
        else if (n.o === this.water) this.water.charged = n.live;
        else n.o.live = n.live;
      }
    },

    /* ---- online co-op: the host's element state, compact ---- */
    packStorm() {
      if (!this.stormy) return undefined;
      const bits = a => a.map(v => v ? 1 : 0).join('');
      return [this.thorns.map(c => c.state).join(''), bits(this.plants.map(p => p.on)), bits(this.braziers.map(b => b.on)),
        this.kettles.map(k => [k.full ? 1 : 0, +k.boil.toFixed(1)]),
        bits(this.iceblocks.map(b => b.melted)), this.basins.map(b => Math.round(b.depth)),
        this.crusts.map(k => bits(k.cells.map(c => c.hard)))];
    },
    applyStorm(s) {
      if (!s || !this.stormy) return;
      const [thorns, plants, braziers, kettles, ice, basins, crusts] = s;
      this.thorns.forEach((c, i) => {
        const v = Number(thorns[i]); if (!this.overruled(c, v, c.state) || (v === 1 && c.state === 2)) return; // ours burned out first
        if (v === 1) this.ignite(c);
        c.state = v; this.grid[c.y][c.x] = v === 2 ? '.' : storm.THORN;
      });
      this.plants.forEach((p, i) => { const on = plants[i] === '1'; if (this.overruled(p, on, p.on)) p.on = on; });
      this.braziers.forEach((b, i) => { const on = braziers[i] === '1'; if (this.overruled(b, on, b.on)) this.setBrazier(b, on); });
      this.kettles.forEach((k, i) => {
        if (!kettles[i]) return;
        const [full, boil] = kettles[i], mood = (f, b) => (f ? 'full' : '') + (b > 0 ? 'boil' : ''), said = mood(full, boil), mine = mood(k.full, k.boil);
        if (this.overruled(k, said, mine) || said === mine) { k.full = !!full; k.boil = boil; k.on = boil > 0; }
      });
      this.iceblocks.forEach((b, i) => { const gone = ice[i] === '1'; if (this.overruled(b, gone, b.melted)) gone ? this.thaw(b) : this.freeze(b); });
      this.basins.forEach((b, i) => { if (Math.abs(b.depth - basins[i]) > 3) this.setDepth(b, basins[i]); });
      this.crusts.forEach((k, i) => k.cells.forEach((c, j) => { const hard = crusts[i]?.[j] === '1'; if (this.overruled(c, hard, c.hard)) hard ? this.hardenCrust(c) : this.meltCrust(c); }));
    }
  });
}
