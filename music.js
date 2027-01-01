'use strict';
/* =========================================================================
   music.js — a generated soundtrack, one theme per realm.
     Compose  turns a theme into notes. No audio objects, so it can be tested.
              Melodies use the key's five-note scale, land on chord tones on the
              beat, and never sit a semitone from a chord note.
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
    const motif = [0, 1, 2, 3].map(() => { const r = this.rhythms[Math.floor(rand() * this.rhythms.length)]; return r.map(step => ({ step, lean: Math.floor(rand() * 5) - 2 })); });
    // A A' B A: the ear gets the same idea back, with a new last bar each time.
    const plan = [0, 1, 0, 2, 0, 1, 0, 3, 2, 1, 2, 3, 0, 1, 0, 2];
    const five = FIVE[th.mode].map(s => (th.root + s) % 12);
    let last = this.near(th.root % 12, 74);
    half.forEach((degree, bar) => {
      const pcs = this.chord(th, degree), lead = [];
      const rest = bar % 8 === 7; // breathe at the end of each phrase
      for (const n of motif[plan[bar]]) {
        if (rest && n.step > 3) continue;
        const strong = n.step % 4 === 0;
        const pool = strong ? pcs : five.filter(p => !pcs.some(c => { const d = (p - c + 12) % 12; return d === 1 || d === 11; }));
        const want = clamp(last + n.lean * 2, 67, 84), cost = m => Math.abs(m - want) + (m === last ? 2.4 : 0); // keep the line moving
        const pick = (pool.length ? pool : pcs).map(p => this.near(p, want)).sort((a, b) => cost(a) - cost(b))[0];
        last = clamp(pick, 64, 86) === pick ? pick : this.near(pcs[0], 74);
        lead.push({ step: n.step, midi: last });
      }
      lead.forEach((n, i) => { n.len = ((lead[i + 1] ? lead[i + 1].step : 8) - n.step); });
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
    const th = THEMES[key], b = Compose.tune(key)[index % 16], e = 30 / th.bpm, len = e * 8;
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

/* ------------------------- playback ------------------------- */
const Music = {
  out: null, deck: null, duck: 1,
  key() {
    if (Game.state === 'arcade' && Arcade.def) return 'arcade:' + Arcade.games.indexOf(Arcade.def) % 2;
    const s = Game.season; let realm = 0;
    if (Game.level && (Game.state === 'play' || Game.state === 'win')) {
      const i = Game.level.index;
      realm = s === 1 ? (i < 19 ? 0 : Math.min(4, 1 + Math.floor((i - 19) / 10))) : Math.min(3, s === 5 ? Math.floor(i / 15) : Math.floor(i / Math.max(1, Game.seasonLevels().length) * 4));
    }
    return THEMES[s + ':' + realm] ? s + ':' + realm : '1:0';
  },
  intensity() {
    const th = THEMES[this.deck.key];
    if (Game.state === 'arcade') { const v = Arcade.session?.intensity; return typeof v === 'number' ? clamp(Math.round(v), 0, 2) : Math.max(1, th.floor || 0); }
    if (Game.state !== 'play' || !Game.level) return 0;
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
