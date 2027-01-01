'use strict';
/* =========================================================================
   music.js — a generated soundtrack, one theme per realm.
     Compose  turns a theme into notes. No audio objects, so it can be tested.
              Melodies use the key's five-note scale, land on chord tones on the
              beat, and never sit a semitone from a chord note.
     BANDS    the Season 5 bosses each have their own players
     Synth    plays a bar of notes into any AudioContext, live or offline
     Music    picks the theme, schedules bars ahead, ducks and layers
   ========================================================================= */
const MODES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], mixo: [0, 2, 4, 5, 7, 9, 10] };
const FIVE = { major: [0, 2, 4, 7, 9], mixo: [0, 2, 4, 7, 9], minor: [0, 3, 5, 7, 10], dorian: [0, 3, 5, 7, 10] };
// root: MIDI note · chords: scale degrees, one per bar, for the A and B halves of a 16-bar tune
const THEMES = {
  '1:0': { bpm: 84, root: 50, mode: 'major', a: [0, 4, 5, 3], b: [3, 0, 3, 4], lead: 'pluck' },
  '1:1': { bpm: 90, root: 45, mode: 'minor', a: [0, 5, 2, 6], b: [3, 0, 5, 6], lead: 'pluck' },
  '1:2': { bpm: 94, root: 52, mode: 'dorian', a: [0, 3, 0, 6], b: [2, 3, 6, 0], lead: 'flute' },
  '1:3': { bpm: 76, root: 55, mode: 'major', a: [0, 3, 1, 4], b: [5, 3, 0, 4], lead: 'bell' },
  '1:4': { bpm: 72, root: 47, mode: 'minor', a: [0, 5, 3, 4], b: [2, 5, 3, 0], lead: 'bell' },
  '2:0': { bpm: 88, root: 53, mode: 'major', a: [0, 5, 3, 4], b: [1, 4, 0, 3], lead: 'flute' },
  '2:1': { bpm: 106, root: 50, mode: 'dorian', a: [0, 0, 3, 3], b: [2, 6, 3, 0], lead: 'pluck', tick: true },
  '2:2': { bpm: 78, root: 52, mode: 'major', a: [0, 2, 3, 4], b: [5, 2, 3, 0], lead: 'bell' },
  '2:3': { bpm: 82, root: 48, mode: 'minor', a: [0, 5, 6, 2], b: [3, 0, 5, 4], lead: 'flute' },
  '3:0': { bpm: 74, root: 57, mode: 'major', a: [0, 3, 0, 4], b: [5, 3, 1, 4], lead: 'bell' },
  '3:1': { bpm: 100, root: 43, mode: 'minor', a: [0, 6, 5, 6], b: [2, 6, 3, 0], lead: 'pluck', tick: true },
  '3:2': { bpm: 86, root: 54, mode: 'dorian', a: [0, 3, 6, 0], b: [2, 3, 0, 6], lead: 'bell' },
  '3:3': { bpm: 70, root: 49, mode: 'major', a: [0, 4, 3, 5], b: [3, 1, 4, 0], lead: 'flute' },
  '4:0': { bpm: 92, root: 50, mode: 'minor', a: [0, 5, 6, 0], b: [3, 5, 2, 6], lead: 'flute' },
  '4:1': { bpm: 98, root: 52, mode: 'dorian', a: [0, 6, 3, 0], b: [2, 3, 6, 6], lead: 'pluck' },
  '4:2': { bpm: 80, root: 46, mode: 'major', a: [0, 2, 5, 3], b: [1, 4, 5, 4], lead: 'bell' },
  '4:3': { bpm: 104, root: 45, mode: 'minor', a: [0, 2, 5, 6], b: [3, 0, 6, 4], lead: 'flute', tick: true },
  '5:0': { bpm: 102, root: 55, mode: 'major', a: [0, 3, 0, 4], b: [5, 3, 4, 0], lead: 'flute' },
  '5:1': { bpm: 108, root: 57, mode: 'mixo', a: [0, 6, 3, 0], b: [3, 0, 6, 4], lead: 'pluck' },
  '5:2': { bpm: 80, root: 50, mode: 'dorian', a: [0, 3, 6, 0], b: [2, 3, 0, 6], lead: 'bell' },
  '5:3': { bpm: 112, root: 53, mode: 'major', a: [0, 4, 5, 3], b: [3, 4, 0, 4], lead: 'flute', tick: true },
  // The four bosses of Season 5. `style` picks their band in BANDS; `motif` is written down instead of drawn by lot: [eighth, lean] for the four kinds of bar.
  '5:15': { bpm: 108, root: 53, mode: 'major', a: [0, 3, 4, 0], b: [5, 1, 4, 4], style: 'clumsy', mid: 58, range: [50, 67], motif: [[[0, 0], [1, 1], [2, 1], [4, -2]], [[0, 1], [2, -1], [3, 1], [4, 2], [6, -2]], [[0, 2], [3, -2], [4, 2], [7, -2]], [[0, 1], [2, 0], [4, -2]]] },
  '5:30': { bpm: 92, root: 50, mode: 'major', a: [0, 4, 5, 2], b: [3, 0, 1, 4], style: 'pompous', mid: 69, range: [60, 79], motif: [[[0, 0], [1.5, 0], [2, 1], [3.5, 0], [4, 2]], [[0, 1], [3, 1], [3.5, -1], [4, -1], [6, 1]], [[0, 2], [1.5, -1], [2, 1], [3.5, -1], [4, 1], [5.5, -1], [6, -1]], [[0, 1], [2, -1], [4, -2]]] },
  '5:45': { bpm: 96, root: 52, mode: 'minor', a: [0, 0, 3, 4], b: [5, 3, 6, 4], style: 'sneaky', mid: 67, range: [59, 78], motif: [[[0, 0], [1, 1], [3, -1]], [[0, 1], [2, -1], [3, -1]], [[0, 2], [1, -1], [2, 1], [3, -2]], [[0, 0], [2, -2]]] },
  '5:60': { bpm: 66, root: 55, mode: 'major', a: [0, 3, 0, 4], b: [5, 3, 1, 4], style: 'lullaby', steps: 6, mid: 71, range: [64, 80], motif: [[[0, -1], [2, 1], [3, 1]], [[0, 1], [2, -1], [3, -1], [5, -1]], [[0, 2], [1, -1], [2, -1], [3, -1]], [[0, 1], [3, -2]]] },
  'arcade:0': { bpm: 122, root: 48, mode: 'mixo', a: [0, 6, 3, 0], b: [3, 0, 6, 4], lead: 'pluck', tick: true, floor: 1 },
  'arcade:1': { bpm: 116, root: 45, mode: 'dorian', a: [0, 3, 0, 6], b: [2, 3, 6, 0], lead: 'pluck', tick: true, floor: 1 }
};

/* ------------------------- composing ------------------------- */
const Compose = {
  rng(seed) { let s = 2166136261; for (const c of seed) s = Math.imul(s ^ c.charCodeAt(0), 16777619); return () => { s = Math.imul(s ^ (s >>> 15), 2246822507); s = Math.imul(s ^ (s >>> 13), 3266489909); return ((s ^= s >>> 16) >>> 0) / 4294967296; }; },
  chord(th, degree) { const m = MODES[th.mode]; return [0, 2, 4].map(k => (th.root + m[(degree + k) % 7]) % 12); },
  near(pc, target) { let n = target - ((target - pc) % 12 + 12) % 12; return target - n > 6 ? n + 12 : n; },
  // Rhythms in eighth notes. Early ones are sparse, later ones busier.
  rhythms: [[0, 3, 4], [0, 4, 6], [0, 2, 4], [0, 3, 6], [0, 2, 3, 4, 6], [0, 4, 5, 6]],
  cache: {},
  tune(key) {
    if (this.cache[key]) return this.cache[key];
    const th = THEMES[key], rand = this.rng(key), bars = [], half = [...th.a, ...th.a, ...th.b, ...th.a];
    const size = th.steps || 8, mid = th.mid || 74, [low, high] = th.range || [67, 84], motif = th.motif ? th.motif.map(m => m.map(([step, lean]) => ({ step, lean }))) : [0, 1, 2, 3].map(() => { const r = this.rhythms[Math.floor(rand() * this.rhythms.length)]; return r.map(step => ({ step, lean: Math.floor(rand() * 5) - 2 })); });
    // A A' B A: the ear gets the same idea back, with a new last bar each time.
    const plan = [0, 1, 0, 2, 0, 1, 0, 3, 2, 1, 2, 3, 0, 1, 0, 2];
    const five = FIVE[th.mode].map(s => (th.root + s) % 12);
    let last = this.near(th.root % 12, mid);
    half.forEach((degree, bar) => {
      const pcs = this.chord(th, degree), lead = [];
      const rest = bar % 8 === 7; // breathe at the end of each phrase
      for (const n of motif[plan[bar]]) {
        if (rest && n.step > 3) continue;
        const strong = n.step % (size / 2) === 0;
        const pool = strong ? pcs : five.filter(p => !pcs.some(c => { const d = (p - c + 12) % 12; return d === 1 || d === 11; }));
        const want = clamp(last + n.lean * 2, low, high), cost = m => Math.abs(m - want) + (m === last ? 2.4 : 0); // keep the line moving
        const pick = (pool.length ? pool : pcs).map(p => this.near(p, want)).sort((a, b) => cost(a) - cost(b))[0];
        last = clamp(pick, low - 3, high + 2) === pick ? pick : this.near(pcs[0], mid);
        lead.push({ step: n.step, midi: last });
      }
      lead.forEach((n, i) => { n.len = ((lead[i + 1] ? lead[i + 1].step : size) - n.step); });
      const pad = pcs.map(p => this.near(p, 61)).sort((a, b) => a - b);
      bars.push({ lead, pad, bass: this.near(pcs[0], 41), arp: [0, 1, 2, 1, 2, 1, 0, 2].map((k, i) => ({ step: i, midi: pad[k] + 12 })) });
    });
    return this.cache[key] = bars;
  }
};

/* ------------------------- instruments ------------------------- */
const Synth = {
  hz: m => 440 * 2 ** ((m - 69) / 12),
  // Bus with a soft room. Returns the node to play into.
  rig(ctx, dest) {
    const input = ctx.createGain(), wet = ctx.createGain(), room = ctx.createConvolver(), n = Math.floor(ctx.sampleRate * 1.8), ir = ctx.createBuffer(2, n, ctx.sampleRate), rand = Compose.rng('room');
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { low += ((rand() * 2 - 1) - low) * 0.35; d[i] = low * (1 - i / n) ** 3; } }
    room.buffer = ir; wet.gain.value = 0.34; input.connect(dest); input.connect(room); room.connect(wet); wet.connect(dest);
    const len = Math.floor(ctx.sampleRate * 0.12), hiss = ctx.createBuffer(1, len, ctx.sampleRate), h = hiss.getChannelData(0); for (let i = 0; i < len; i++) h[i] = rand() * 2 - 1;
    return { input, hiss, wet };
  },
  voice(ctx, rig, t, dur, vol, attack, release, partials, cutoff) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, Math.max(t + attack, t + dur)); g.gain.linearRampToValueAtTime(0, Math.max(t + attack, t + dur) + release);
    let out = g; if (cutoff) { out = ctx.createBiquadFilter(); out.type = 'lowpass'; out.frequency.value = cutoff; g.connect(out); } out.connect(rig.input);
    const end = Math.max(t + attack, t + dur) + release + 0.02;
    for (const [type, f, a, detune] of partials) { const o = ctx.createOscillator(), k = ctx.createGain(); o.type = type; o.frequency.value = f; o.detune.value = detune || 0; k.gain.value = a; o.connect(k); k.connect(g); o.start(t); o.stop(end); }
  },
  struck(ctx, rig, t, f, vol, decay, partials) {
    for (const [mult, a, k] of partials) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = mult === 0 ? 'triangle' : 'sine'; o.frequency.value = f * (mult || 1);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0002, t + decay * k); g.gain.linearRampToValueAtTime(0, t + decay * k + 0.02);
      o.connect(g); g.connect(rig.input); o.start(t); o.stop(t + decay * k + 0.03);
    }
  },
  lead(ctx, rig, kind, t, midi, dur, vol) {
    const f = this.hz(midi);
    if (kind === 'bell') this.struck(ctx, rig, t, f, vol * 0.95, 1.9, [[1, 1, 1], [2, 0.28, 0.6], [3, 0.12, 0.35]]);
    else if (kind === 'pluck') this.struck(ctx, rig, t, f, vol * 1.05, 0.85, [[0, 0.8, 1], [2, 0.2, 0.5]]);
    else this.voice(ctx, rig, t, dur * 0.8, vol * 0.8, 0.07, 0.22, [['sine', f, 1], ['triangle', f, 0.22, 4], ['sine', f * 2, 0.1]]);
  },
  noise(ctx, rig, t, vol, decay, freq) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = rig.hiss; f.type = 'highpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0004, t + decay); s.connect(f); f.connect(g); g.connect(rig.input); s.start(t); s.stop(t + decay + 0.01); },
  drum(ctx, rig, t, vol) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.11); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g); g.connect(rig.input); o.start(t); o.stop(t + 0.22); },
  // intensity 0: pad, bass, tune · 1: running notes and a shaker · 2: a soft drum and a second voice
  bar(ctx, rig, key, index, t, intensity) {
    const th = THEMES[key], b = Compose.tune(key)[index % 16], e = 30 / th.bpm, len = e * (th.steps || 8);
    if (th.style) { BANDS[th.style](ctx, rig, b, index % 16, t, e, intensity); return len; }
    for (const m of b.pad) this.voice(ctx, rig, t, len - 0.45, 0.045, 0.5, 0.75, [['triangle', this.hz(m), 1, -5], ['triangle', this.hz(m), 1, 5]], 1500);
    this.voice(ctx, rig, t, e * 2.6, 0.13, 0.025, 0.3, [['sine', this.hz(b.bass), 1], ['triangle', this.hz(b.bass), 0.25]], 600);
    this.voice(ctx, rig, t + e * 4, e * 2.2, 0.1, 0.025, 0.3, [['sine', this.hz(b.bass), 1], ['triangle', this.hz(b.bass), 0.25]], 600);
    for (const n of b.lead) this.lead(ctx, rig, th.lead, t + n.step * e, n.midi, n.len * e, n.step % 4 ? 0.1 : 0.125);
    if (intensity >= 1) {
      for (const n of b.arp) this.struck(ctx, rig, t + n.step * e, this.hz(n.midi), n.step % 4 ? 0.03 : 0.042, 0.45, [[0, 1, 1]]);
      for (let i = 0; i < 8; i++) this.noise(ctx, rig, t + i * e, i % 2 ? 0.02 : 0.011, th.tick ? 0.035 : 0.06, th.tick ? 8000 : 6200);
    }
    if (intensity >= 2) {
      for (const s of th.tick ? [0, 3, 4] : [0, 4]) this.drum(ctx, rig, t + s * e, 0.17);
      for (const n of b.lead) if (n.step % 4 === 0) this.lead(ctx, rig, 'bell', t + n.step * e, n.midi + 12, n.len * e, 0.035);
    }
    return len;
  }
};

/* ------------------------- the bosses' own bands ------------------------- */
// (ctx, rig, bar of notes, its place in the 16, start, seconds per eighth, intensity 0..2, or 0..4 for the lullaby)
const BANDS = {
  hit(ctx, rig, t, m, vol, decay, partials = [[0, .8, 1], [2, .2, .5]]) { Synth.struck(ctx, rig, t, Synth.hz(m), vol, decay, partials); },
  // A reed or a horn: both from the same buzzing pair, told apart by the filter.
  reed(ctx, rig, t, m, dur, vol, cutoff = 900) { const f = Synth.hz(m); Synth.voice(ctx, rig, t, dur, vol, .018, .07, [['sawtooth', f, .55, -4], ['square', f, .3, 4], ['sine', f, .5]], cutoff); },
  // Grumble, room 15: a bassoon that stumbles over its own feet, a tuba, and a slide whistle when it trips.
  clumsy(ctx, rig, b, i, t, e, level) {
    const at = s => t + (s + (s % 2 ? .24 : 0)) * e, fifth = b.pad.map(m => m % 12).includes((b.bass + 7) % 12) ? 7 : 6;
    for (const [s, m] of [[0, b.bass], [4, b.bass + fifth - 12 < 33 ? b.bass + fifth : b.bass + fifth - 12]]) Synth.voice(ctx, rig, at(s), e * .7, .17, .02, .12, [['sine', Synth.hz(m), 1], ['triangle', Synth.hz(m), .5]], 700);
    for (const s of [2, 6]) for (const m of b.pad) this.hit(ctx, rig, at(s), m, .05, .22);
    for (const n of b.lead) this.reed(ctx, rig, at(n.step), n.midi, Math.min(n.len, 1.6) * e * .55, n.step % 4 ? .1 : .13);
    if (i % 4 === 3) { // trips, and lands on the beat of the next bar
      const o = ctx.createOscillator(), g = ctx.createGain(), s = at(5), up = i % 8 === 3; o.type = 'sine'; o.frequency.setValueAtTime(up ? 520 : 1180, s); o.frequency.exponentialRampToValueAtTime(up ? 1240 : 380, s + e * 2);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.05, s + .05); g.gain.setValueAtTime(.05, s + e * 1.6); g.gain.linearRampToValueAtTime(0, s + e * 2.1); o.connect(g); g.connect(rig.input); o.start(s); o.stop(s + e * 2.2);
    }
    if (level >= 1) for (const s of [1, 2, 5, 6]) this.hit(ctx, rig, at(s), s % 4 === 2 ? 84 : 79, .05, .09, [[1, 1, 1], [2.7, .4, .5]]); // wood block
    if (level >= 2) { for (const s of [0, 4]) Synth.drum(ctx, rig, at(s), .2); for (const n of b.lead) this.hit(ctx, rig, at(n.step) + .03, n.midi + 24, .045, .3); }
  },
  // The Cloud Baron, room 30: a march far too grand for him, horns in two parts and a snare.
  pompous(ctx, rig, b, i, t, e, level) {
    for (const s of [0, 2, 4, 6]) Synth.voice(ctx, rig, t + s * e, e * 1.1, s % 4 ? .09 : .14, .02, .12, [['sine', Synth.hz(s === 4 ? b.bass - 5 < 31 ? b.bass + 7 : b.bass - 5 : b.bass), 1], ['triangle', Synth.hz(b.bass), .3]], 650);
    for (const m of b.pad) for (const s of [2, 6]) this.reed(ctx, rig, t + s * e, m, e * .5, .022, 1100);
    for (const n of b.lead) {
      this.reed(ctx, rig, t + n.step * e, n.midi, n.len * e * .74, n.step % 4 ? .085 : .11, 1700);
      const under = b.pad.flatMap(m => [m - 12, m, m + 12]).filter(m => m <= n.midi - 3).pop(); if (under) this.reed(ctx, rig, t + n.step * e, under, n.len * e * .7, .045, 1200);
    }
    Synth.drum(ctx, rig, t, .16);
    if (level >= 1) { for (const s of [1.5, 2, 3.5, 4, 5.5, 6, 6.5, 7, 7.5]) Synth.noise(ctx, rig, t + s * e, s === 2 || s === 6 ? .05 : .022, .09, 2600); Synth.drum(ctx, rig, t + 4 * e, .16); }
    if (level >= 2) { for (const n of b.lead) this.reed(ctx, rig, t + n.step * e, n.midi + 12, n.len * e * .6, .03, 2600); if (i % 4 === 0) Synth.noise(ctx, rig, t, .07, 1.1, 5000); }
  },
  // The Copycat, room 45: on tiptoe, and every phrase is repeated by somebody who should not be there.
  sneaky(ctx, rig, b, i, t, e, level) {
    const at = s => t + (s + (s % 2 ? .3 : 0)) * e, next = b.bass + (i % 2 ? 7 : 3), fifth = b.pad.map(m => m % 12).includes((b.bass + 7) % 12) ? 7 : 6;
    for (const [s, m] of [[0, b.bass], [2, b.bass + fifth], [4, b.bass + 12], [6, i % 2 ? b.bass + fifth : next]]) this.hit(ctx, rig, at(s), m, s ? .2 : .26, .34, [[0, 1, 1], [2, .25, .4]]);
    for (const n of b.lead) { this.reed(ctx, rig, at(n.step), n.midi, e * .42, .14, 1100); this.hit(ctx, rig, at(n.step + 4), n.midi + 12, .1, .5, [[1, 1, 1], [3, .14, .4]]); }
    if (i % 4 === 3) for (const m of b.pad) this.hit(ctx, rig, at(7), m + 12, .045, .7, [[1, 1, 1], [4, .1, .3]]);
    if (level >= 1) for (const s of [2, 6]) Synth.noise(ctx, rig, at(s), .08, .05, 3200); // fingers
    if (level >= 2) { for (let s = 0; s < 8; s++) Synth.noise(ctx, rig, at(s), s % 2 ? .012 : .022, .03, 8500); for (const n of b.lead) this.reed(ctx, rig, at(n.step), n.midi - 12, e * .36, .05, 700); }
  },
  // Mother, room 60: a music box. Each heart that wakes brings in more of the orchestra.
  lullaby(ctx, rig, b, i, t, e, level) {
    for (const n of b.lead) this.hit(ctx, rig, t + n.step * e, n.midi, n.step % 3 ? .1 : .13, 2.1, [[1, 1, 1], [2, .24, .5], [4, .08, .25]]);
    Synth.voice(ctx, rig, t, e * 5.2, .1 + .012 * level, .08, .5, [['sine', Synth.hz(b.bass), 1], ['triangle', Synth.hz(b.bass), .18]], 500);
    for (const m of b.pad) Synth.voice(ctx, rig, t, e * 5.3, .02 + .01 * level, .7, .9, [['triangle', Synth.hz(m), 1, -5], ['triangle', Synth.hz(m), 1, 5]], 1000 + 260 * level);
    if (level >= 1) [b.bass + 12, b.pad[0], b.pad[1], b.pad[2], b.pad[1], b.pad[0]].forEach((m, s) => this.hit(ctx, rig, t + s * e, m + (s ? 12 : 0), s % 3 ? .036 : .05, .9, [[0, 1, 1]])); // harp
    if (level >= 2) for (const n of b.lead) Synth.lead(ctx, rig, 'flute', t + n.step * e, n.midi, n.len * e, .07);
    if (level >= 3) { const line = [b.pad[2], b.pad[1]]; line.forEach((m, k) => Synth.voice(ctx, rig, t + k * 3 * e, e * 2.7, .05, .18, .35, [['sawtooth', Synth.hz(m), .5, -7], ['sawtooth', Synth.hz(m), .5, 7], ['sine', Synth.hz(m), .6]], 1100)); Synth.drum(ctx, rig, t, .1); } // cellos, and her heartbeat
    if (level >= 4) { for (const n of b.lead) if (n.step % 3 === 0) this.hit(ctx, rig, t + n.step * e, n.midi + 12, .05, 1.6, [[1, 1, 1], [2, .2, .5]]); if (i % 4 === 0) Synth.noise(ctx, rig, t, .03, 1.6, 6000); }
  }
};

/* ------------------------- playback ------------------------- */
const Music = {
  out: null, deck: null, duck: 1,
  key() {
    if (Game.state === 'arcade' && Arcade.def) return 'arcade:' + Arcade.games.indexOf(Arcade.def) % 2;
    const s = Game.season; let realm = 0;
    if (Game.level && (Game.state === 'play' || Game.state === 'win')) {
      const i = Game.level.index;
      if (s === 5 && i % 15 === 14 && THEMES['5:' + (i + 1)]) return '5:' + (i + 1); // a boss
      realm = s === 1 ? (i < 19 ? 0 : Math.min(4, 1 + Math.floor((i - 19) / 10))) : Math.min(3, s === 5 ? Math.floor(i / 15) : Math.floor(i / Math.max(1, Game.seasonLevels().length) * 4));
    }
    return THEMES[s + ':' + realm] ? s + ':' + realm : '1:0';
  },
  intensity() {
    const th = THEMES[this.deck.key];
    if (Game.state === 'arcade') { const v = Arcade.session?.intensity; return typeof v === 'number' ? clamp(Math.round(v), 0, 2) : Math.max(1, th.floor || 0); }
    if (Game.state !== 'play' || !Game.level) return th.style === 'lullaby' && Game.level ? 4 : 0;
    if (th.style === 'lullaby') { const h = Game.level.hearts || [], lit = h.filter(o => o.on).length; return h.length ? clamp(Math.ceil(lit / h.length * 4), 0, 4) : Math.min(4, Math.floor(this.deck.bar / 8)); } // the hearts that are awake, or simply time
    const gems = Game.level.gems, got = gems.filter(g => g.got).length;
    return !gems.length ? 1 : got === gems.length || (gems.length > 3 && got >= gems.length * 0.75) ? 2 : got ? 1 : 0;
  },
  volume() { return Audio.muted ? 0 : 1.5 * Settings.get('music') ** 1.4; },
  apply(time = 0.3) { if (this.out) this.out.gain.setTargetAtTime(this.volume() * this.duck, Audio.ctx.currentTime, time); },
  swap(key) {
    const ctx = Audio.ctx, now = ctx.currentTime, old = this.deck;
    if (old) { old.gain.gain.cancelScheduledValues(now); old.gain.gain.setTargetAtTime(0, now, 0.45); setTimeout(() => old.gain.disconnect(), 5000); }
    const gain = ctx.createGain(); gain.gain.setValueAtTime(0, now); gain.gain.setTargetAtTime(1, now, 0.5); gain.connect(this.out);
    this.deck = { key, gain, rig: Synth.rig(ctx, gain), bar: 0, next: now + (old ? 0.7 : 0.15) };
  },
  tick() {
    const ctx = Audio.ctx; if (!ctx || ctx.state !== 'running') return;
    if (!this.out) { this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(ctx.destination); this.apply(); }
    const paused = Game.paused || Arcade.paused, duck = paused ? 0.35 : Game.level?.dying > 0 ? 0.6 : 1;
    if (duck !== this.duck) { this.duck = duck; this.apply(0.2); }
    if (this.volume() === 0 || document.hidden) { if (this.deck) this.deck.next = Math.max(this.deck.next, ctx.currentTime + 0.1); return; }
    const key = this.key(); if (!this.deck || this.deck.key !== key) this.swap(key);
    const d = this.deck; if (d.next < ctx.currentTime) d.next = ctx.currentTime + 0.05; // the tab slept
    while (d.next < ctx.currentTime + 0.7) d.next += Synth.bar(ctx, d.rig, d.key, d.bar++, d.next, this.intensity());
  }
};
Bus.on('settings', ({ key }) => { if (key === 'music' || key === 'muted') Music.apply(0.08); });
setInterval(() => Music.tick(), 200);
