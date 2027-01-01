'use strict';
/* =========================================================================
   Water Jac and Fire Jay — 2-Phone Online Co-op & TV/Laptop Remote System
   - WebRTC P2P DataChannels (PeerJS + STUN) + same-device BroadcastChannel
   - Host-authoritative puzzle world + 0ms client-predicted local hero
   - Ergonomic single-hero 2-thumb slide pad + Pure Gamepad remote view
   - Live co-op tap-to-ping beacons across all 180 levels (Seasons 1, 2, 3)
   ========================================================================= */
(() => {
  if (typeof window === 'undefined' || typeof Game === 'undefined') return;

  const PEER_PREFIX = 'wf-agy-v4-';
  const BC_PREFIX = 'wf-agy-v4-bc-';
  const ROOM_TIMEOUT = 12000;
  const INPUT_TIMEOUT = 500;
  const SAID_MS = 1500; // how long the guest's last word about its own hero is trusted over the host's guess
  const TRAIL_MS = 1000; // how far back the guest remembers where its hero was
  const DEFAULT_ICE = window.WATERFIRE_ICE_SERVERS || [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ];

  const clientId = Math.random().toString(36).slice(2, 10);
  const newRemoteInput = () => ({ l: 0, r: 0, j: 0, jSeq: 0, lastSeq: 0 });

  // Everything below arrives from another device: check the shape once, here, before it reaches the world.
  const heroName = h => h === 'fire' || h === 'water';
  const listOf = (v, ok) => v === undefined || (Array.isArray(v) && v.every(ok));
  const nums = n => v => Array.isArray(v) && v.length >= n && v.every(Number.isFinite);
  const bits = v => typeof v === 'string';
  // Season 5: who is in a bubble, vines, Pip, snacks, cracked stone, rolling things, golden eggs.
  const validTale = s => s === undefined || (Array.isArray(s) && s.length >= 9 && [0, 3, 4, 5, 7].every(i => Array.isArray(s[i])) &&
    s[0].length >= 2 && s[0].every(nums(3)) && Number.isFinite(s[1]) && Number.isFinite(s[2]) && s[3].every(nums(3)) &&
    s[4].every(nums(9)) && s[5].every(Number.isFinite) && bits(s[6]) && s[7].every(nums(4)) && bits(s[8]));
  const validSnapshot = st => validTale(st.s5) && Number.isFinite(st.tm) && Number.isFinite(st.d) && nums(9)(st.f) && nums(9)(st.w) && bits(st.gm) &&
    listOf(st.hc, Number.isFinite) && listOf(st.bx, nums(5)) && listOf(st.lv, Number.isFinite) && listOf(st.bt, Number.isFinite) &&
    listOf(st.tr, Number.isFinite) && listOf(st.pl, nums(4)) && listOf(st.pu, Number.isFinite) && listOf(st.cr, nums(3)) &&
    listOf(st.fr, bits) && listOf(st.fa, nums(4));
  const REJOIN_DELAYS = [1800, 3000, 5000, 8000, 12000, 20000];

  const NetCoop = {
    active: false,
    role: null,          // 'host' | 'guest'
    mode: 'coop',        // 'coop' (2 phones full game) | 'tv' (screen + up to 2 phone gamepads)
    code: '',
    hostHero: 'fire',    // In 'coop' mode, hero controlled by Host
    myHero: 'fire',      // Hero controlled by THIS device
    padView: false,      // True when showing full-screen Pure Gamepad remote view
    pingArmed: false,    // True when next canvas tap sends a location ping
    rtt: 0,
    peer: null,
    bc: null,
    peers: new Map(),    // cid -> { cid, slot, hero, pad, ctrl, fast, viaBc, rtt, lastSeen }
    hostLink: null,      // Guest's link to host: { cid, ctrl, fast, viaBc }
    vPad: { l: false, r: false, j: false, jSeq: 0, lastProcessedSeq: 0 },
    remoteInputs: { fire: newRemoteInput(), water: newRemoteInput() },
    peerTarget: null,    // Guest's interpolation target for Host's hero
    pings: [],           // Active visual beacons: { x, y, hero, text, t, maxT }
    fairyLease: { i: -1, owner: null, until: 0 },
    _lastSnapAt: 0,
    _lastInputAt: 0,
    myTrail: [],
    _lastPingAt: 0,
    _applyingHost: false,
    generation: 0,
    round: 0,
    assignment: 0,
    pauseEpoch: 0,
    inputSerial: 0,
    snapshotSerial: 0,
    awaitingWorld: false,
    padResets: [],
    rejoins: 0,          // Attempts made since the link to the host was lost

    // Run a navigation change on the host's authority. Never leaves that authority switched on.
    asHost(fn) {
      this._applyingHost = true;
      try { return fn(); } finally { this._applyingHost = false; }
    },

    // Levels both devices can open. An older cached copy may lack the host's newest season.
    hasLevel(season, index) {
      const pack = Game.seasonPack(season);
      return !!pack && (index === undefined || (Number.isInteger(index) && !!pack[index]));
    },

    // The one hero this device moves, or null when it moves both or none (shared screen, pad).
    ownHero() { return this.active && this.mode === 'coop' && !this.padView ? this.myHero : null; },

    // Is this hero moved by the other phone? Then its powers come from there as well and are not guessed
    // here from its buttons. A partner who only holds a pad sends buttons, so that hero stays ours to move.
    puppet(p) {
      if (!this.active || this.mode !== 'coop') return false;
      if (this.role === 'guest') return !this.padView && p.kind !== this.myHero;
      if (p.kind === this.myHero) return false;
      for (const rec of this.peers.values()) if (rec.hero === p.kind) return !rec.pad;
      return false;
    },

    missingLevel() {
      UI.toast('This phone has an older version of the game. Reload the page to play this level.', 4200);
      this.setStatus('Reload this page: the host has a newer version of the game.', 'warn');
    },

    otherHero(h) { return h === 'fire' ? 'water' : 'fire'; },

    playTone(freqs, dur = 0.12, vol = 0.14) {
      try {
        if (Audio.muted) return;
        Audio.init(); Audio.resume();
        freqs.forEach((f, idx) => Audio.tone(f, dur, 'triangle', vol, 0, idx * 0.065));
      } catch (_) {}
    },

    haptic(ms = 10) {
      try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {}
    },

    // A TV host receives no touches of its own; without this the screen dims mid-level.
    keepAwake(on) {
      if (on === !!this._wantAwake) return;
      this._wantAwake = on;
      if (!on) { try { this._wake?.release()?.catch?.(() => {}); } catch (_) {} this._wake = null; return; }
      try {
        navigator.wakeLock?.request('screen').then(lock => {
          if (!this._wantAwake) { lock.release(); return; }
          this._wake = lock;
          lock.addEventListener?.('release', () => { this._wake = null; this._wantAwake = false; });
        }).catch(() => {});
      } catch (_) {}
    },

    ensurePeerLib() {
      if (typeof window.Peer !== 'undefined') return Promise.resolve(true);
      if (this.peerLibPromise) return this.peerLibPromise;
      this.peerLibPromise = new Promise(resolve => {
        const s = document.createElement('script');
        s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
        s.onload = () => resolve(typeof window.Peer !== 'undefined');
        s.onerror = () => resolve(false);
        setTimeout(() => resolve(false), 6000);
        document.head.appendChild(s);
      });
      return this.peerLibPromise.then(loaded => {
        if (!loaded) this.peerLibPromise = null;
        return loaded;
      });
    },

    randomCode() {
      return String(10000 + Math.floor(Math.random() * 90000));
    },

    inviteUrl(code = this.code, forcePad = this.mode === 'tv') {
      const u = new URL(window.location.href);
      u.search = '';
      u.hash = '';
      u.searchParams.set('room', code);
      if (forcePad) u.searchParams.set('pad', '1');
      return u.toString();
    },

    renderQR(container, text) {
      if (!container) return;
      if (typeof window.qrcode === 'function') {
        try {
          const qr = window.qrcode(0, 'M');
          qr.addData(text);
          qr.make();
          container.innerHTML = qr.createSvgTag(4, 1);
          const svg = container.querySelector('svg');
          if (svg) { svg.removeAttribute('width'); svg.removeAttribute('height'); }
          return;
        } catch (_) {}
      }
      container.textContent = text;
    },

    disconnectAll(silent = false) {
      this.generation++;
      if (this.role === 'host') this.broadcastCtrl({ t: 'bye' });
      else if (this.role === 'guest') this.sendHostCtrl({ t: 'bye', cid: clientId });
      const bc = this.bc, peer = this.peer;
      this.bc = this.peer = null;
      this.peers.clear();
      this.hostLink = null;
      this.active = false;
      this.role = null;
      this.round = this.assignment = this.pauseEpoch = this.inputSerial = this.snapshotSerial = this.rtt = 0;
      this._lastSnapAt = this._lastInputAt = this._lastPingAt = 0;
      this.padView = false;
      this.pingArmed = false;
      this.peerTarget = null;
      this.pings.length = 0;
      this.awaitingWorld = false;
      this.resetInputs();
      try { bc?.close(); } catch (_) {}
      try { peer?.destroy(); } catch (_) {}
      this.syncBodyClasses();
      this.updateLobbyUI();
      this.updateHudPill();
      if (!silent) UI.toast('Disconnected from online room', 1800);
    },

    resetInputs() {
      this.releaseLocalInput();
      this.vPad.jSeq = this.vPad.lastProcessedSeq = 0;
      this.fairyLease = { i: -1, owner: null, until: 0 };
      this.pings.length = 0;
      this.pingArmed = false;
      $('netPingPop')?.classList.add('hidden');
      for (const k of ['fire', 'water']) this.remoteInputs[k] = newRemoteInput();
    },

    releaseLocalInput() {
      // A lost/rotated touch must not resume movement when its old finger moves again.
      for (const cancel of this.padResets) cancel();
      this.vPad.l = this.vPad.r = this.vPad.j = false;
      this.vPad.lastProcessedSeq = this.vPad.jSeq;
      Input.down = {};
      Input.flush();
      Game.fairyDrag = null;
      document.querySelectorAll('#netTouch .pressed, #ovGamepad .pressed').forEach(el => el.classList.remove('pressed'));
    },

    showTitle() {
      Game.state = 'title';
      Game.paused = false;
      if ($('hud')) $('hud').style.display = 'none';
      UI.show('ovTitle');
    },

    request(k) {
      const req = { t: 'req', k, round: this.round };
      if (k === 'pause') { req.paused = !Game.paused; req.pauseEpoch = this.pauseEpoch; }
      this.sendHostCtrl(req);
    },

    /* ---------------- Host Room Creation ---------------- */
    async createRoom(preferredCode) {
      this.disconnectAll(true);
      const generation = this.generation;
      this.active = true;
      this.role = 'host';
      this.code = preferredCode || this.randomCode();
      this.myHero = this.hostHero;
      this.padView = false;
      Game.solo = false;

      this.openBroadcastChannel(this.code);
      this.setStatus('Creating room #' + this.code + '…', '');
      this.updateLobbyUI();
      this.syncBodyClasses();
      this.updateHudPill();

      const hasPeer = await this.ensurePeerLib();
      if (this.generation !== generation) return;
      if (!hasPeer) {
        if (!this.peers.size) this.setStatus('Same-browser rooms only. Internet signaling is unavailable.', 'warn');
        return;
      }

      const peer = new window.Peer(PEER_PREFIX + this.code, {
        config: { iceServers: DEFAULT_ICE }
      });
      this.peer = peer;

      peer.on('open', () => {
        if (this.peer !== peer) return;
        if (!this.peers.size) this.setStatus('Waiting for partner phone to join #' + this.code + '…', '');
        this.updateLobbyUI();
      });

      peer.on('connection', conn => {
        if (this.peer !== peer) return;
        this.bindIncomingPeerConn(conn);
      });

      // Phones drop the signalling socket when they sleep. Without it nobody can join or rejoin.
      let tries = 0;
      peer.on('open', () => { tries = 0; });
      peer.on('disconnected', () => {
        setTimeout(() => {
          if (this.peer !== peer || peer.destroyed || !peer.disconnected) return;
          try { peer.reconnect(); } catch (_) {}
        }, Math.min(15000, 1000 * 2 ** tries++));
      });

      peer.on('error', err => {
        if (this.peer !== peer) return;
        if (err && err.type === 'unavailable-id') {
          this.createRoom(this.randomCode());
          return;
        }
        this.setStatus('Signaling note: ' + (err?.type || 'retrying'), 'warn');
      });
    },

    bindIncomingPeerConn(conn) {
      const generation = this.generation;
      const fast = conn.label === 'fast';
      if (!fast && conn.label !== 'ctrl') { conn.close(); return; }
      let bound;
      conn.on('data', msg => {
        if (this.generation !== generation || !msg || typeof msg.cid !== 'string') return;
        if (!bound) {
          if (msg.t !== (fast ? 'bind_fast' : 'hello')) return;
          let existing = this.peers.get(msg.cid);
          if (existing && (existing.viaBc || existing.peerId !== conn.peer)) {
            if (fast) return;
            // The same phone on a new connection (it changed network before the old link timed out).
            const old = [existing.ctrl, existing.fast];
            existing.ctrl = existing.fast = null;
            existing.viaBc = false;
            for (const link of old) try { link?.close(); } catch (_) {}
          }
          bound = fast ? existing : (existing || this.registerGuest(msg.cid, !!msg.pad));
          if (!bound) {
            if (!fast) conn.send({ t: 'full' });
            return;
          }
          bound.peerId = conn.peer;
          if (fast) bound.fast = conn;
          else bound.ctrl = conn;
        }
        if (this.peers.get(bound.cid) !== bound || bound.cid !== msg.cid) return;
        if ((fast ? bound.fast : bound.ctrl) !== conn) return;
        bound.lastSeen = performance.now();
        this.onHostReceive(bound, msg);
      });
      const cleanup = () => {
        if (!bound || this.peers.get(bound.cid) !== bound) return;
        if (fast && bound.fast === conn) bound.fast = null;
        else if (!fast && bound.ctrl === conn) this.removeGuest(bound.cid);
      };
      conn.on('close', cleanup);
      conn.on('error', cleanup);
    },

    registerGuest(cid, wantPad) {
      const maxGuests = this.mode === 'tv' ? 2 : 1;
      if (!this.peers.has(cid) && this.peers.size >= maxGuests) return null;
      let rec = this.peers.get(cid);
      if (!rec) {
        const usedHeroes = new Set();
        if (this.mode === 'coop') usedHeroes.add(this.hostHero);
        for (const p of this.peers.values()) usedHeroes.add(p.hero);
        const hero = this.mode === 'coop'
          ? this.otherHero(this.hostHero)
          : (!usedHeroes.has('fire') ? 'fire' : 'water');
        rec = {
          cid,
          hero,
          pad: this.mode === 'tv' ? true : !!wantPad,
          ctrl: null,
          fast: null,
          viaBc: false,
          rtt: 0,
          lastSeen: performance.now()
        };
        this.peers.set(cid, rec);
        this.playTone([523.25, 659.25, 783.99], 0.13, 0.09);
        UI.toast((rec.hero === 'fire' ? '🔥 Fire Jay' : '💧 Water Jac') + ' phone connected!', 2200);
      }
      this.updateLobbyUI();
      this.updateHudPill();
      this.syncBodyClasses();
      return rec;
    },

    removeGuest(cid) {
      const rec = this.peers.get(cid);
      if (!rec) return;
      this.peers.delete(cid);
      this.remoteInputs[rec.hero] = newRemoteInput();
      if (this.fairyLease.owner === cid) this.fairyLease = { i: -1, owner: null, until: 0 };
      try { rec.ctrl?.close(); } catch (_) {}
      try { rec.fast?.close(); } catch (_) {}
      const pauseForPartner = Game.state === 'play' && !Game.paused && Game.level && !Game.level.done;
      if (pauseForPartner) Game.togglePause();
      UI.toast((pauseForPartner ? 'Paused for your partner. ' : 'Partner left. ') +
        'Rejoin room ' + this.code, 3200);
      this.setStatus(this.peers.size ? 'One controller connected. Scan to add the other.' :
        'Partner left. Rejoin with code ' + this.code + '.', 'warn');
      this.updateLobbyUI();
      this.updateHudPill();
    },

    /* ---------------- Guest Room Join ---------------- */
    async joinRoom(rawCode, wantPad = false, again = false) {
      if (!again) this.reconnecting = false;
      this._rejoinFor = null;
      const code = String(rawCode || '').trim();
      if (!/^\d{5}$/.test(code)) {
        this.setStatus('Enter the 5-digit Room Code shown on Phone 1', 'warn');
        return;
      }
      const rejoins = this.rejoins;
      this.disconnectAll(true);
      this.rejoins = rejoins;
      const generation = this.generation;
      this.active = true;
      this.role = 'guest';
      this.code = code;
      $('netRoomInput').value = code;
      this.padView = !!wantPad;
      Game.solo = false;

      this.setStatus('Connecting to Room #' + code + '…', '');
      this.updateLobbyUI();
      this.syncBodyClasses();
      this.updateHudPill();

      // 1. Instant local same-browser channel (works offline & across local tabs)
      this.openBroadcastChannel(code);
      this.sendBc({ t: 'hello', to: 'host', cid: clientId, pad: this.padView });
      setTimeout(() => {
        if (this.generation === generation && !this.hostLink?.ready && !this.scheduleRejoin()) {
          this.setStatus('Could not connect to Room #' + code + '. Check the code and try again.', 'warn');
        }
      }, ROOM_TIMEOUT);

      // 2. Internet WebRTC DataChannels via PeerJS
      const hasPeer = await this.ensurePeerLib();
      if (this.generation !== generation || !hasPeer || this.hostLink?.viaBc) return;

      const peer = new window.Peer({ config: { iceServers: DEFAULT_ICE } });
      this.peer = peer;

      peer.on('open', () => {
        if (this.peer !== peer || (this.hostLink && this.hostLink.viaBc)) return;
        const hostId = PEER_PREFIX + code;
        const ctrl = peer.connect(hostId, { label: 'ctrl', reliable: true, serialization: 'json' });
        const fast = peer.connect(hostId, { label: 'fast', reliable: false, serialization: 'json' });
        const link = { ctrl, fast, viaBc: false, ready: false, lastSeen: performance.now() };

        ctrl.on('open', () => {
          if (this.peer !== peer) return;
          if (!this.hostLink || !this.hostLink.viaBc) {
            this.hostLink = link;
            ctrl.send({ t: 'hello', cid: clientId, pad: this.padView });
          }
        });
        const receive = msg => {
          if (this.peer !== peer || this.hostLink !== link) return;
          this.onGuestReceive(msg);
          if (msg?.t === 'welcome' && fast.open) fast.send({ t: 'bind_fast', cid: clientId });
        };
        ctrl.on('data', receive);
        fast.on('open', () => {
          if (this.hostLink === link) fast.send({ t: 'bind_fast', cid: clientId });
        });
        fast.on('data', receive);

        const onDrop = () => {
          if (this.hostLink === link && this.active && this.role === 'guest') {
            this.retryGuest();
          }
        };
        ctrl.on('close', onDrop);
        ctrl.on('error', onDrop);
      });

      peer.on('error', err => {
        if (this.peer !== peer || (this.hostLink && this.hostLink.viaBc)) return;
        if (this.scheduleRejoin()) return;
        const msg = err?.type === 'peer-unavailable'
          ? 'Room #' + code + ' not found — check code on Host phone'
          : 'Network error (' + (err?.type || 'retry') + ')';
        this.setStatus(msg, 'warn');
      });
    },

    retryGuest() {
      if (!this.hostLink) return;
      const { code } = this;
      this.hostLink = null;
      this.rejoins = 0;
      this.reconnecting = true;
      this.peerTarget = null;
      this.resetInputs();
      Game.state = 'online';
      UI.show('ovOnline');
      this.updateLobbyUI();
      this.setStatus('Connection lost — retrying #' + code + '…', 'warn');
      this.updateHudPill();
      this.scheduleRejoin();
    },

    // After losing a working link, keep trying for a minute; the host may only have locked their phone.
    scheduleRejoin() {
      if (!this.reconnecting || this.rejoins >= REJOIN_DELAYS.length) { this.reconnecting = false; return false; }
      const { code, padView, generation } = this;
      if (this._rejoinFor === generation) return true;
      this._rejoinFor = generation;
      this.setStatus('Looking for room #' + code + ' again…', 'warn');
      setTimeout(() => {
        if (this.generation !== generation || this.hostLink?.ready) return;
        this.joinRoom(code, padView, true);
      }, REJOIN_DELAYS[this.rejoins++]);
      return true;
    },

    /* ---------------- BroadcastChannel (Same-Device / Local Tab Instant Link) ---------------- */
    openBroadcastChannel(code) {
      if (typeof BroadcastChannel === 'undefined') return;
      try {
        const bc = new BroadcastChannel(BC_PREFIX + code);
        this.bc = bc;
        bc.onmessage = ev => {
          const msg = ev.data;
          if (this.bc !== bc || !msg || msg.from === clientId) return;
          if (this.role === 'host') {
            if (msg.to !== 'host') return;
            const cid = msg.cid;
            if (typeof cid !== 'string' || cid !== msg.from) return;
            let rec = this.peers.get(cid);
            if (!rec) {
              if (msg.t !== 'hello') return;
              rec = this.registerGuest(cid, !!msg.pad);
              if (!rec) { this.sendBc({ t: 'full', to: cid }); return; }
            }
            if (rec.ctrl) return;
            rec.viaBc = true;
            rec.lastSeen = performance.now();
            this.onHostReceive(rec, msg);
          } else if (this.role === 'guest') {
            if (msg.to !== clientId) return;
            if (msg.t === 'welcome' && !this.hostLink?.ready) {
              this.hostLink = { viaBc: true, cid: msg.from, ready: false };
            }
            if (msg.t !== 'full' && (!this.hostLink?.viaBc || this.hostLink.cid !== msg.from)) return;
            this.onGuestReceive(msg);
          }
        };
      } catch (_) {}
    },

    sendBc(payload) {
      if (!this.bc) return false;
      try { this.bc.postMessage(Object.assign({ from: clientId }, payload)); return true; } catch (_) { return false; }
    },

    sendToGuest(rec, payload, fast = false) {
      if (!rec) return;
      if (rec.viaBc && this.bc) {
        this.sendBc(Object.assign({ to: rec.cid }, payload));
        return;
      }
      const ch = (fast && rec.fast && rec.fast.open) ? rec.fast : rec.ctrl;
      if (ch && ch.open) {
        try { ch.send(payload); } catch (_) {}
      }
    },

    broadcastCtrl(payload) {
      for (const rec of this.peers.values()) this.sendToGuest(rec, payload, false);
    },

    broadcastFast(payload) {
      for (const rec of this.peers.values()) this.sendToGuest(rec, payload, true);
    },

    sendHostCtrl(payload) {
      if (!this.hostLink) return;
      const pkt = Object.assign({ cid: clientId }, payload);
      if (this.hostLink.viaBc && this.bc) { this.sendBc(Object.assign({ to: 'host' }, pkt)); return; }
      if (this.hostLink.ctrl && this.hostLink.ctrl.open) {
        try { this.hostLink.ctrl.send(pkt); } catch (_) {}
      }
    },

    sendHostFast(payload) {
      if (!this.hostLink) return;
      const pkt = Object.assign({ cid: clientId }, payload);
      if (this.hostLink.viaBc && this.bc) { this.sendBc(Object.assign({ to: 'host' }, pkt)); return; }
      const ch = (this.hostLink.fast && this.hostLink.fast.open) ? this.hostLink.fast : this.hostLink.ctrl;
      if (ch && ch.open) {
        try { ch.send(pkt); } catch (_) {}
      }
    },

    /* ---------------- Protocol Handlers ---------------- */
    buildWelcome(rec) {
      return {
        t: 'welcome',
        mode: this.mode,
        code: this.code,
        hero: rec.hero,
        hostHero: this.hostHero,
        pad: this.mode === 'tv' ? true : rec.pad,
        season: Game.season,
        state: Game.state,
        current: Game.current,
        paused: Game.paused,
        round: this.round,
        assignment: this.assignment,
        pauseEpoch: this.pauseEpoch,
        look: window.PipLook?.mine() // what Pip wears in Season 5
      };
    },

    onHostReceive(rec, msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'hello') {
        rec.lastInputSerial = 0; // a rejoining phone counts its packets from one again
        if (typeof msg.pad === 'boolean' && this.mode !== 'tv') rec.pad = msg.pad;
        this.sendToGuest(rec, this.buildWelcome(rec), false);
        if (Game.level && (Game.state === 'play' || Game.state === 'win')) {
          this.sendToGuest(rec, this.buildWorldSnapshot(Game.level), false);
          if (Game.level.dying > 0) {
            const fallen = Game.level.players.find(p => p.dead);
            if (fallen) this.sendToGuest(rec, { t: 'ev', k: 'kill', round: this.round, hero: fallen.kind, deaths: Game.level.deaths, falls: Game.level.falls });
          }
          if (Game.level.done) this.sendToGuest(rec, this.winPacket(Game.level), false);
        }
        this.setStatus(this.mode === 'tv' && this.peers.size < 2
          ? 'One pad ready. Add another or use the keyboard.'
          : 'Team ready. Choose a level together.', 'ready');
        this.updateLobbyUI();
        return;
      }
      if (msg.t === 'ping') {
        this.sendToGuest(rec, { t: 'pong', ts: msg.ts }, true);
        return;
      }
      if (msg.t === 'bye') {
        this.removeGuest(rec.cid);
        return;
      }
      if (msg.t === 'swap_req' && this.mode === 'coop') {
        this.swapHeroes();
        return;
      }
      if (msg.t === 'in') {
        if (Game.state !== 'play' || Game.paused || msg.round !== this.round || msg.assignment !== this.assignment ||
            (msg.pauseEpoch !== undefined && msg.pauseEpoch !== this.pauseEpoch) ||
            !Number.isSafeInteger(msg.serial) || msg.serial <= (rec.lastInputSerial || 0)) return;
        rec.lastInputSerial = msg.serial;
        rec.lastInputAt = performance.now();
        const dst = this.remoteInputs[rec.hero];
        dst.l = msg.l ? 1 : 0;
        dst.r = msg.r ? 1 : 0;
        dst.j = msg.j ? 1 : 0;
        if (Number.isSafeInteger(msg.jSeq) && msg.jSeq > dst.jSeq) dst.jSeq = msg.jSeq;
        if (!rec.pad && this.mode === 'coop' && [msg.x, msg.y, msg.vx, msg.vy].every(Number.isFinite)) {
          rec.said = { x: msg.x, y: msg.y, level: Game.level, at: rec.lastInputAt };
          this.reconcileGuestHeroOnHost(rec.hero, msg);
        }
        if (msg.fd && Game.state === 'play' && Game.level?.fairies.length &&
            Number.isInteger(msg.fd.i) && Number.isFinite(msg.fd.x) && Number.isFinite(msg.fd.y)) {
          const now = performance.now();
          if (this.fairyLease.owner === rec.cid || now > this.fairyLease.until) {
            this.fairyLease = { i: msg.fd.i || 0, owner: rec.cid, until: now + 260 };
            const f = Game.level.fairies[this.fairyLease.i];
            if (f) { f.tx = clamp(msg.fd.x, 12, W - 12); f.ty = clamp(msg.fd.y, 12, H - 12); }
          }
        }
        return;
      }
      if (msg.t === 'callout') {
        if (Game.state !== 'play' || Game.paused ||
            (msg.round !== undefined && msg.round !== this.round)) return;
        const now = performance.now();
        if (rec.lastCalloutAt !== undefined && now - rec.lastCalloutAt < 250) return;
        if (!Number.isFinite(msg.x) || !Number.isFinite(msg.y) || typeof msg.text !== 'string') return;
        rec.lastCalloutAt = now;
        const ping = { t: 'callout', round: this.round, x: clamp(msg.x, 28, W - 28), y: clamp(msg.y, 28, H - 28),
          hero: rec.hero, text: msg.text.slice(0, 60) };
        this.spawnPing(ping.x, ping.y, ping.hero, ping.text, false);
        for (const other of this.peers.values()) {
          if (other.cid !== rec.cid) this.sendToGuest(other, ping, false);
        }
        return;
      }
      if (msg.t === 'req') {
        if (msg.round !== this.round) return;
        if (msg.k === 'restart' && Game.state === 'play' && Game.level) Game.startLevel(Game.current, true, Game.level.deaths);
        else if (msg.k === 'pause' && Game.state === 'play' &&
            (msg.pauseEpoch === undefined || msg.pauseEpoch === this.pauseEpoch) &&
            (typeof msg.paused !== 'boolean' || msg.paused !== Game.paused)) Game.togglePause();
        else if (msg.k === 'next' && Game.state === 'win') $('btnWinNext').click();
        else if (msg.k === 'retry' && Game.state === 'win') Game.startLevel(Game.current);
      }
    },

    onGuestReceive(msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'full') {
        if (this.hostLink?.ready) return;
        const code = this.code;
        this.disconnectAll(true);
        this.setStatus('Room #' + code + ' is full', 'warn');
        return;
      }
      const link = this.hostLink;
      if (!link || (!link.ready && msg.t !== 'welcome')) return;
      link.lastSeen = performance.now();
      if (msg.t === 'bye') {
        this.disconnectAll(true);
        UI.toast('Host closed the online room', 2400);
        this.showTitle();
        return;
      }
      if (msg.t === 'pong') {
        if (!Number.isFinite(msg.ts)) return;
        this.rtt = Math.max(1, Math.round(performance.now() - msg.ts));
        this.updateHudPill();
        this.updateGamepadHUD();
        return;
      }
      if (msg.t === 'welcome' || msg.t === 'look') window.PipLook?.fromHost(msg.look);
      if (msg.t === 'welcome' || msg.t === 'role') {
        if (!heroName(msg.hero) || !Number.isSafeInteger(msg.assignment)) return;
        if (msg.t === 'welcome') {
          if (!Number.isSafeInteger(msg.round)) return;
          link.ready = true;
          this.reconnecting = false;
          this.round = msg.round;
          this.pauseEpoch = Number.isSafeInteger(msg.pauseEpoch) ? msg.pauseEpoch : 0;
        }
        if (this.assignment !== msg.assignment || msg.t === 'welcome') this.resetInputs();
        this.assignment = msg.assignment;
        this.peerTarget = null;
        if (msg.mode === 'tv' || msg.mode === 'coop') this.mode = msg.mode;
        this.myHero = msg.hero;
        this.hostHero = heroName(msg.hostHero) ? msg.hostHero : this.otherHero(this.myHero);
        if (msg.mode === 'tv') this.padView = true;
        this.playTone([523.25, 659.25, 783.99], 0.12, 0.08);
        this.setStatus('Connected as ' + (this.myHero === 'fire' ? '🔥 Fire Jay' : '💧 Water Jac') + '!', 'ready');
        this.syncBodyClasses();
        this.updateLobbyUI();
        this.updateHudPill();

        // A partner can play the host's choice without importing the host's unlocks.
        const playing = msg.state === 'play' || msg.state === 'win';
        if (msg.season !== undefined && !this.hasLevel(msg.season, playing ? msg.current : undefined)) {
          this.missingLevel();
          return;
        }
        if (msg.season !== undefined && Game.season !== msg.season) this.asHost(() => Game.setSeason(msg.season));
        if (playing && msg.season !== undefined) {
          // Joining in progress starts at the local spawn. Do not feed that spawn
          // back to the host before receiving the actual position and puzzle state.
          this.awaitingWorld = true;
          this.asHost(() => {
            Game.startLevel(msg.current, false, 0);
            if (msg.paused && !Game.paused) Game.togglePause();
          });
        } else if (msg.state === 'map') {
          this.asHost(() => Game.toMap());
        }
        this.syncGamepadVisibility();
        return;
      }
      if (msg.t === 'nav') {
        if (msg.season !== undefined && !this.hasLevel(msg.season, msg.k === 'start' ? msg.i : undefined)) {
          this.missingLevel();
          return;
        }
        if (msg.k === 'start') {
          if (msg.season === undefined || !Number.isSafeInteger(msg.round)) return;
          this.round = msg.round;
          this.awaitingWorld = false;
          this.peerTarget = null;
          this.resetInputs();
        } else if (msg.round !== this.round) return;
        this.asHost(() => {
          if (msg.season !== undefined && Game.season !== msg.season) Game.setSeason(msg.season);
          if (msg.k === 'start') {
            Game.startLevel(msg.i, !!msg.restart, Number.isSafeInteger(msg.deaths) ? msg.deaths : 0);
          } else if (msg.k === 'map') {
            Game.toMap();
          } else if (msg.k === 'pause') {
            if (Number.isSafeInteger(msg.pauseEpoch)) this.pauseEpoch = msg.pauseEpoch;
            if (Game.state === 'play' && Game.paused !== !!msg.paused) Game.togglePause();
          } else if (msg.k === 'season') {
            if (Game.state === 'map') UI.buildMap();
          } else if (msg.k === 'title') {
            this.showTitle();
          }
        });
        this.syncGamepadVisibility();
        this.updateGamepadHUD();
        return;
      }
      if (msg.t === 'ev') {
        const lv = Game.level;
        if (!lv || msg.round !== this.round || Game.state !== 'play') return;
        this.asHost(() => {
          if (msg.k === 'kill' && heroName(msg.hero)) {
            const victim = lv[msg.hero];
            // With bubbles a hero falls and returns often: a late message must not knock it out again.
            const old = lv.powers && Number.isSafeInteger(msg.falls) && msg.falls <= lv.falls;
            if (victim && !victim.dead && !lv.done && !old) {
              lv.deaths = Math.max(0, (Number.isSafeInteger(msg.deaths) ? msg.deaths : 1) - 1);
              lv.kill(victim, typeof msg.liq === 'string' ? msg.liq : 'goo');
            }
            this.haptic(35);
          } else if (msg.k === 'win') {
            if (Number.isFinite(msg.tm)) lv.time = msg.tm;
            if (Number.isSafeInteger(msg.deaths)) lv.deaths = msg.deaths;
            if (bits(msg.gems)) {
              for (let i = 0; i < lv.gems.length && i < msg.gems.length; i++) lv.gems[i].got = msg.gems[i] === '1';
            }
            if (!lv.done) lv.win();
            this.haptic(25);
          }
        });
        this.updateGamepadHUD();
        return;
      }
      if (msg.t === 'callout') {
        if (Game.state !== 'play' || Game.paused ||
            (msg.round !== undefined && msg.round !== this.round)) return;
        if (!Number.isFinite(msg.x) || !Number.isFinite(msg.y) || typeof msg.text !== 'string') return;
        this.spawnPing(clamp(msg.x, 28, W - 28), clamp(msg.y, 28, H - 28), heroName(msg.hero) ? msg.hero : 'fire', msg.text.slice(0, 60), false);
        return;
      }
      if (msg.t === 'st') {
        if (msg.round !== this.round || msg.assignment !== this.assignment ||
            (msg.pauseEpoch !== undefined && msg.pauseEpoch !== this.pauseEpoch) ||
            !Number.isSafeInteger(msg.serial) || msg.serial <= this.snapshotSerial || !validSnapshot(msg)) return;
        this.snapshotSerial = msg.serial;
        this.applyWorldSnapshot(msg);
      }
    },

    swapHeroes() {
      if (this.role !== 'host' || this.mode !== 'coop') return;
      this.hostHero = this.otherHero(this.hostHero);
      this.myHero = this.hostHero;
      this.assignment++;
      this.resetInputs();
      for (const rec of this.peers.values()) {
        rec.hero = this.otherHero(this.hostHero);
        this.sendToGuest(rec, { t: 'role', mode: this.mode, hero: rec.hero, hostHero: this.hostHero, assignment: this.assignment }, false);
      }
      this.syncBodyClasses();
      this.updateLobbyUI();
      this.updateHudPill();
      UI.toast('Swapped roles! You are now ' + (this.myHero === 'fire' ? '🔥 Fire Jay' : '💧 Water Jac'), 1800);
    },

    /* ---------------- Hybrid Physics Sync ---------------- */
    winPacket(level) {
      return { t: 'ev', k: 'win', round: this.round, tm: +level.time.toFixed(2), deaths: level.deaths,
        gems: level.gems.map(g => g.got ? '1' : '0').join('') };
    },

    touchingAnyBox(lv, x, y, w, h) {
      const probe = { x: x - 2, y: y - 2, w: w + 4, h: h + 4 };
      for (const b of lv.boxes) if (overlap(probe, b)) return true;
      return false;
    },

    clearCorrectionPath(level, hero, dx, dy) {
      const solids = level.solidsFor(hero);
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (T / 4)));
      const inset = 0.15; // Snapshots round positions to tenths of a pixel.
      const body = { w: hero.w - 2 * inset, h: hero.h - 2 * inset };
      for (let i = 1; i <= steps; i++) {
        body.x = hero.x + inset + dx * i / steps;
        body.y = hero.y + inset + dy * i / steps;
        for (let y = Math.floor(body.y / T); y <= Math.floor((body.y + body.h) / T); y++) {
          for (let x = Math.floor(body.x / T); x <= Math.floor((body.x + body.w) / T); x++) {
            if (level.solid(x, y)) return false;
          }
        }
        if (solids.some(solid => overlap(body, solid))) return false;
      }
      return true;
    },

    // Where would this hero be in something it cannot stand? The same test as the hazards of Level.update.
    inHazard(lv, p, x, y) {
      if (y > H + 50 || y < -120) return true;
      const rows = [[y + p.h - 1, 1]]; if ((p.gravDir || 1) < 0) rows.push([y + 2, 0]);
      for (const [at, feet] of rows) {
        const ty = Math.floor(at / T); if (feet && y + p.h < ty * T + T * 0.55) continue;
        for (let tx = Math.floor((x + 8) / T); tx <= Math.floor((x + p.w - 8) / T); tx++) {
          const liq = lv.liquidAt(tx, ty); if (liq === 'goo' || (liq === 'lava' && p.kind === 'water') || (liq === 'water' && p.kind === 'fire')) return true;
        }
      }
      return false;
    },

    // While a message is late the host walks the guest's hero on, maybe over an edge the guest has already jumped from.
    // So a fall into water, lava or goo counts once the guest's own phone is in it too, or has been silent for SAID_MS.
    guestStillSafe(lv, p) {
      if (this.role !== 'host' || this.mode !== 'coop' || p.ride || p.cannon || !this.inHazard(lv, p, p.x, p.y)) return false;
      const said = [...this.peers.values()].find(rec => rec.hero === p.kind && !rec.pad)?.said;
      if (!said || said.level !== lv || performance.now() - said.at > SAID_MS || this.inHazard(lv, p, said.x, said.y)) return false;
      if (this.clearCorrectionPath(lv, { x: said.x, y: said.y, w: p.w, h: p.h, kind: p.kind }, 0, 0)) { p.x = said.x; p.y = said.y; p.vx = p.vy = 0; }
      return true;
    },

    reconcileGuestHeroOnHost(heroKind, pkt) {
      const lv = Game.level;
      if (!lv || Game.state !== 'play' || Game.paused || lv.done || lv.dying > 0) return;
      const p = heroKind === 'fire' ? lv.fire : lv.water;
      if (!p || p.dead || p.cannon || pkt.cn) return;
      lv.onDeck?.(p, pkt); // on a moving floor: the same spot of that floor here
      const dx = pkt.x - p.x, dy = pkt.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 190) return; // Ignore stale packet across respawn/teleport
      if (lv.powers && Array.isArray(pkt.pw)) {
        // Stone the guest dashed through breaks here too, before it can stand in the way of the correction.
        if (pkt.pw[0] > 0 || p.missedDash(pkt.pw, lv)) lv.dashInto({ x: Math.min(p.x, pkt.x) - 7, y: Math.min(p.y, pkt.y) + 2, w: p.w + Math.abs(dx) + 14, h: p.h + Math.abs(dy) - 4 });
        p.takePower(pkt.pw, lv);
        if (p.ride) return; // the vine or Pip carries the hero
      }

      // Check if Guest hero is riding a moving platform on Host (never pull rider down through a rising lift!)
      const onMovingPlat = lv.plats.find(pl => pl.moving && lv.restingOn(p, pl));
      const nearBox = this.touchingAnyBox(lv, pkt.x, pkt.y, p.w, p.h) || this.touchingAnyBox(lv, p.x, p.y, p.w, p.h);

      if (!nearBox) {
        const blend = dist > 48 ? 1 : 0.72;
        const shiftX = dx * blend, shiftY = onMovingPlat ? 0 : dy * blend;
        if (!this.clearCorrectionPath(lv, p, shiftX, shiftY)) return;
        p.x += shiftX;
        if (!onMovingPlat) {
          p.y += shiftY;
          p.vy = clamp(pkt.vy, -2400, 2400);
        }
        p.vx = clamp(pkt.vx, -2400, 2400);
      } else if (!onMovingPlat && this.clearCorrectionPath(lv, p, 0, dy * 0.5)) {
        p.y += dy * 0.5;
      }

      // Ensure reconciliation never embeds feet slightly inside a rising slab
      for (const pl of lv.plats) {
        if (p.gravDir !== -1 && p.x + p.w > pl.x + 1 && p.x < pl.x + pl.w - 1 && p.y + p.h > pl.y && p.y + p.h < pl.y + 14) {
          p.y = pl.y - p.h;
          p.vy = Math.min(0, p.vy);
        }
      }

      if (pkt.gd === 1 || pkt.gd === -1) p.gravDir = pkt.gd;
      if (pkt.fc === 1 || pkt.fc === -1) p.face = pkt.fc;
      p.onGround = onMovingPlat ? true : !!pkt.og;
    },

    buildWorldSnapshot(lv) {
      const packHero = p => [
        +p.x.toFixed(1), +p.y.toFixed(1), Math.round(p.vx), Math.round(p.vy),
        p.face, p.onGround ? 1 : 0, p.gravDir || 1, p.dead ? 1 : 0,
        p.cannon ? lv.cannons.indexOf(p.cannon.c) : -1
      ];
      const crumb = [];
      for (let i = 0; i < lv.crumbles.length; i++) {
        const k = lv.crumbles[i];
        if (k.load > 0.01 || k.broken > 0.01) crumb.push([i, +k.load.toFixed(2), +k.broken.toFixed(2)]);
      }
      return {
        t: 'st',
        round: this.round, assignment: this.assignment, pauseEpoch: this.pauseEpoch, serial: ++this.snapshotSerial,
        i: lv.index,
        s: lv.season,
        tm: +lv.time.toFixed(2),
        d: lv.deaths,
        f: packHero(lv.fire),
        w: packHero(lv.water),
        hc: [this.vPad.l || Input.down.ArrowLeft || Input.down.KeyA ? 1 : 0,
             this.vPad.r || Input.down.ArrowRight || Input.down.KeyD ? 1 : 0,
             this.vPad.j || Input.down.ArrowUp || Input.down.KeyW || Input.down.Space ? 1 : 0],
        bx: lv.boxes.map(b => [+b.x.toFixed(1), +b.y.toFixed(1), Math.round(b.vx), Math.round(b.vy), b.gravDir || 1]),
        lv: lv.levers.map(l => l.state ? 1 : 0),
        bt: lv.buttons.map(b => b.pressed ? 1 : 0),
        tr: lv.timers.map(t => +t.left.toFixed(2)),
        pl: lv.plats.map(p => [+p.x.toFixed(1), +p.y.toFixed(1), p.dir, +p.wait.toFixed(2)]),
        pu: lv.pulleys.map(p => +p.off.toFixed(1)),
        cr: crumb,
        gm: lv.gems.map(g => g.got ? '1' : '0').join(''),
        fr: lv.frosts.map(f => f.cells.map(c => c.frozen ? '1' : '0').join('')),
        fa: lv.fairies.map(f => [+f.x.toFixed(1), +f.y.toFixed(1), +f.tx.toFixed(1), +f.ty.toFixed(1)]),
        s5: lv.packTale?.(), // Season 5: bubbles, vines, Pip, snacks, cracked stone, rolling things, golden eggs
        pw: lv.powers ? lv[this.hostHero].packPower(lv) : undefined,
        el: lv.packStorm?.() // Season 4: thorns, leaves, fires, ice, water, obsidian
      };
    },

    applyWorldSnapshot(st) {
      const lv = Game.level;
      if (!lv || lv.done || Game.state !== 'play' || st.i !== lv.index || st.s !== lv.season) return;
      lv.time = st.tm;
      lv.deaths = st.d;
      // Who is in a bubble comes first: everything below only concerns heroes on their feet.
      if (st.s5 && !this.padView) lv.applyTale?.(st.s5, this.awaitingWorld ? null : lv[this.myHero], [st.f, st.w]);

      // Pad callouts need the live location, not the local start position.
      // On reconnect, snap both heroes once instead of lerping back from spawn.
      if (this.awaitingWorld || this.padView) {
        for (const [hero, state] of [[lv.fire, st.f], [lv.water, st.w]]) {
          if (!hero || !state) continue;
          [hero.x, hero.y, hero.vx, hero.vy, hero.face] = state;
          hero.onGround = !!state[5];
          hero.gravDir = state[6];
        }
        this.awaitingWorld = false;
      }
      if (this.padView) {
        for (let i = 0; i < lv.gems.length && i < st.gm.length; i++) lv.gems[i].got = st.gm[i] === '1';
        this.updateGamepadHUD();
        return;
      }

      // 1. Partner hero interpolation target + local hero gentle sanity check
      const peerKind = this.otherHero(this.myHero);
      const peerArr = peerKind === 'fire' ? st.f : st.w;
      const myArr = this.myHero === 'fire' ? st.f : st.w;
      const peerP = peerKind === 'fire' ? lv.fire : lv.water;
      const myP = this.myHero === 'fire' ? lv.fire : lv.water;

      if (peerP && peerP.dead && lv.powers) this.peerTarget = null;
      else if (peerP && peerArr && !(lv.powers && peerArr[7])) {
        this.peerTarget = {
          x: peerArr[0], y: peerArr[1], vx: peerArr[2], vy: peerArr[3],
          face: peerArr[4], onGround: !!peerArr[5], gravDir: peerArr[6], dead: !!peerArr[7],
          cannonIdx: peerArr[8]
        };
        if (lv.powers) peerP.takePower(st.pw, lv);
        if (Math.hypot(peerArr[0] - peerP.x, peerArr[1] - peerP.y) > 95) {
          peerP.x = peerArr[0]; peerP.y = peerArr[1];
        }
        peerP.vx = peerArr[2]; peerP.vy = peerArr[3];
        peerP.face = peerArr[4]; peerP.onGround = !!peerArr[5]; peerP.gravDir = peerArr[6];
        if (st.hc) {
          this.remoteInputs[peerKind].l = st.hc[0];
          this.remoteInputs[peerKind].r = st.hc[1];
          this.remoteInputs[peerKind].j = st.hc[2];
        }
      }

      if (myP && myArr && !myP.cannon && myArr[8] < 0 && !(lv.powers && (myP.dead || myArr[7] || myP.ride))) {
        // Only nudge Guest's own hero on extreme divergence (> 110px, e.g. forced portal/gate shove)
        // A place it passed a moment ago is no divergence, only a late message: pulling it back there would spoil the jump.
        const near = q => Math.hypot(myArr[0] - q.x, myArr[1] - q.y) <= 110, since = performance.now() - TRAIL_MS;
        if (!near(myP) && !this.myTrail.some(q => q.level === lv && q.at > since && near(q))) {
          myP.x = lerp(myP.x, myArr[0], 0.5);
          myP.y = lerp(myP.y, myArr[1], 0.5);
        }
      }

      // 2. Pulleys & Platforms (carry local hero smoothly if standing on a slab)
      if (st.pu) {
        for (let i = 0; i < lv.pulleys.length && i < st.pu.length; i++) lv.pulleys[i].off = st.pu[i];
      }
      if (st.pl) {
        for (let i = 0; i < lv.plats.length && i < st.pl.length; i++) {
          const p = lv.plats[i], q = st.pl[i];
          const mx = q[0] - p.x, my = q[1] - p.y;
          if (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05) {
            const oldY = p.y;
            const riding = myP && !myP.dead && lv.restingOn(myP, p);
            const sweptUp = my < 0 && myP && !myP.dead && myP.x + myP.w > q[0] + 1 && myP.x < q[0] + p.w - 1 &&
              myP.y + myP.h >= q[1] - 2 && myP.y + myP.h <= oldY + 10;
            p.x = q[0]; p.y = q[1];
            if (riding) {
              lv.moveX(myP, mx, true, p);
              lv.moveY(myP, my);
              if (my < 0) myP.y = Math.min(myP.y, p.y - myP.h);
            } else if (sweptUp) {
              myP.y = p.y - myP.h;
              myP.vy = Math.min(0, myP.vy);
              myP.onGround = true;
            }
          }
          p.dir = q[2]; p.wait = q[3];
        }
      }

      // 3. Crates
      if (st.bx) {
        for (let i = 0; i < lv.boxes.length && i < st.bx.length; i++) {
          const b = lv.boxes[i], q = st.bx[i];
          const d = Math.hypot(q[0] - b.x, q[1] - b.y);
          if (d > 42) { b.x = q[0]; b.y = q[1]; }
          else if (d > 0.5) { b.x = lerp(b.x, q[0], 0.42); b.y = lerp(b.y, q[1], 0.42); }
          b.vx = q[2]; b.vy = q[3]; b.gravDir = q[4];
        }
      }

      // 4. Switches, Runes, Crumbles, Frost, Gems, Fairies
      if (st.el) lv.applyStorm?.(st.el);
      if (st.lv) {
        for (let i = 0; i < lv.levers.length && i < st.lv.length; i++) {
          const l = lv.levers[i];
          if (lv.overruled(l, st.lv[i], l.state)) { l.state = st.lv[i]; Audio.lever(); lv.burst(l.x + T / 2, l.y + T / 2, '#ffd166', 6, 60); }
        }
      }
      if (st.bt) {
        for (let i = 0; i < lv.buttons.length && i < st.bt.length; i++) {
          const b = lv.buttons[i], pressed = !!st.bt[i];
          if (lv.overruled(b, pressed, b.pressed)) b.pressed = pressed;
        }
      }
      if (st.tr) {
        for (let i = 0; i < lv.timers.length && i < st.tr.length; i++) {
          const tm = lv.timers[i];
          // The moment a charge runs out only moves when the rune is struck again.
          const ends = st.tr[i] > 0 ? st.tm + st.tr[i] : 0, said = ends && Math.abs(ends - tm.said) < 0.25 ? tm.said : ends;
          const mine = tm.left > 0 ? (Math.abs(st.tm + tm.left - said) < 0.5 ? said : -1) : 0;
          if (!lv.overruled(tm, said, mine) && said !== mine) continue;
          if (tm.left <= 0 && st.tr[i] > 0.2) { Audio.lever(); lv.burst(tm.x + T / 2, tm.y + T / 2, '#ffd166', 8, 70, true); }
          tm.left = st.tr[i];
        }
      }
      if (st.cr) {
        const activeIdx = new Set();
        for (const [idx, load, broken] of st.cr) {
          const k = lv.crumbles[idx];
          if (!k) continue;
          activeIdx.add(idx);
          k.load = load; k.broken = broken;
        }
        for (let i = 0; i < lv.crumbles.length; i++) {
          if (!activeIdx.has(i)) { lv.crumbles[i].load = 0; lv.crumbles[i].broken = 0; }
        }
      }
      if (st.fr) {
        for (let i = 0; i < lv.frosts.length && i < st.fr.length; i++) {
          const f = lv.frosts[i], bits = st.fr[i];
          for (let j = 0; j < f.cells.length && j < bits.length; j++) {
            const cell = f.cells[j], want = bits[j] === '1';
            if (!lv.overruled(cell, want, !!cell.frozen)) continue;
            if (want) {
              cell.frozen = true; lv.grid[cell.y][cell.x] = ICE;
              const ix = lv.liquids.indexOf(cell); if (ix >= 0) lv.liquids.splice(ix, 1);
            } else {
              cell.frozen = false; lv.grid[cell.y][cell.x] = '~';
              if (!lv.liquids.includes(cell)) lv.liquids.push(cell);
            }
          }
        }
      }
      if (st.gm) {
        for (let i = 0; i < lv.gems.length && i < st.gm.length; i++) {
          const g = lv.gems[i], got = st.gm[i] === '1';
          if (!lv.overruled(g, got, g.got)) continue;
          if (!got) {
            // The host may have rejected our predicted pickup (e.g. a sealed exit).
            g.got = false;
          } else {
            g.got = true;
            Audio.gem(g.kind === 'fire');
            lv.burst(g.x, g.y, g.kind === 'fire' ? '#ffb36b' : '#9fe6ff', 12, 110, true);
          }
        }
      }
      if (st.fa && !Game.fairyDrag) {
        for (let i = 0; i < lv.fairies.length && i < st.fa.length; i++) {
          const f = lv.fairies[i], q = st.fa[i];
          f.x = lerp(f.x, q[0], 0.5); f.y = lerp(f.y, q[1], 0.5);
          f.tx = q[2]; f.ty = q[3];
        }
      }
    },

    tickNetwork(now, dt) {
      this.keepAwake(this.active && Game.state === 'play' && !Game.paused);
      if (!this.active) return;

      // Update visual pings
      for (let i = this.pings.length - 1; i >= 0; i--) {
        this.pings[i].t += dt;
        if (this.pings[i].t >= this.pings[i].maxT) this.pings.splice(i, 1);
      }

      if (this.role === 'host') {
        for (const rec of this.peers.values()) {
          if (now - rec.lastSeen > ROOM_TIMEOUT) this.removeGuest(rec.cid);
          else if (rec.lastInputAt !== undefined && now - rec.lastInputAt > INPUT_TIMEOUT) {
            const input = this.remoteInputs[rec.hero];
            input.l = input.r = input.j = 0;
            input.lastSeq = input.jSeq;
          }
        }
        if (Game.state === 'play' && Game.level && !Game.paused && now - this._lastSnapAt >= 33) {
          this._lastSnapAt = now;
          this.broadcastFast(this.buildWorldSnapshot(Game.level));
        }
      } else if (this.role === 'guest') {
        if (!this.hostLink?.ready) return;
        if (now - this.hostLink.lastSeen > ROOM_TIMEOUT) {
          this.retryGuest();
          return;
        }
        // Smoothly blend partner hero toward latest snapshot between frames
        if (this.peerTarget && Game.level && Game.state === 'play' && !Game.paused && !this.padView) {
          const peerKind = this.otherHero(this.myHero);
          const peerP = peerKind === 'fire' ? Game.level.fire : Game.level.water;
          if (peerP && !peerP.cannon && !peerP.ride && !peerP.bubbled) {
            peerP.x = lerp(peerP.x, this.peerTarget.x, Math.min(1, dt * 18));
            peerP.y = lerp(peerP.y, this.peerTarget.y, Math.min(1, dt * 18));
          }
        }
        // Send local input + hero state at ~45 Hz
        if (this.padView && Game.state === 'play' && !Game.paused &&
            (Input.pressed.ArrowUp || Input.pressed.KeyW || Input.pressed.Space)) {
          this.vPad.jSeq++;
          delete Input.pressed.ArrowUp;
          delete Input.pressed.KeyW;
          delete Input.pressed.Space;
        }
        if (now - this._lastInputAt >= 22) {
          this.flushGuestInput(now);
        }
        // Measure RTT every 2s
        if (now - this._lastPingAt >= 2000) {
          this._lastPingAt = now;
          this.sendHostFast({ t: 'ping', ts: now });
        }
      }
    },

    readLocalSingleHeroRaw() {
      const l = !!(this.vPad.l || Input.down.ArrowLeft || Input.down.KeyA);
      const r = !!(this.vPad.r || Input.down.ArrowRight || Input.down.KeyD);
      const j = !!(this.vPad.j || Input.down.ArrowUp || Input.down.KeyW || Input.down.Space);
      if (Input.pressed.ArrowUp || Input.pressed.KeyW || Input.pressed.Space) this.vPad.jSeq++;
      const jp = this.vPad.jSeq !== this.vPad.lastProcessedSeq;
      this.vPad.lastProcessedSeq = this.vPad.jSeq;
      return { l, r, j, jp, jSeq: this.vPad.jSeq };
    },

    flushGuestInput(now = performance.now()) {
      if (this.role !== 'guest' || !this.hostLink?.ready || Game.state !== 'play' || Game.paused) return;
      this._lastInputAt = now;
      const l = (this.vPad.l || Input.down.ArrowLeft || Input.down.KeyA) ? 1 : 0;
      const r = (this.vPad.r || Input.down.ArrowRight || Input.down.KeyD) ? 1 : 0;
      const j = (this.vPad.j || Input.down.ArrowUp || Input.down.KeyW || Input.down.Space) ? 1 : 0;
      const pkt = { t: 'in', l, r, j, jSeq: this.vPad.jSeq, round: this.round,
        assignment: this.assignment, pauseEpoch: this.pauseEpoch, serial: ++this.inputSerial };
      const lv = Game.level;
      if (lv && Game.state === 'play' && !this.padView && !this.awaitingWorld) {
        const me = this.myHero === 'fire' ? lv.fire : lv.water;
        if (me) {
          pkt.x = +me.x.toFixed(1); pkt.y = +me.y.toFixed(1);
          pkt.vx = Math.round(me.vx); pkt.vy = Math.round(me.vy);
          pkt.gd = me.gravDir || 1; pkt.og = me.onGround ? 1 : 0;
          pkt.fc = me.face || 1; pkt.cn = me.cannon ? 1 : 0;
          if (lv.powers) pkt.pw = me.packPower(lv);
          this.myTrail.push({ x: me.x, y: me.y, level: lv, at: now });
          while (now - this.myTrail[0].at > TRAIL_MS) this.myTrail.shift();
        }
      }
      if (Game.fairyDrag) {
        pkt.fd = { i: Game.fairyDrag.i || 0, x: Math.round(Game.fairyDrag.x), y: Math.round(Game.fairyDrag.y) };
      }
      this.sendHostFast(pkt);
    },

    consumeRemoteFor(kind) {
      const s = this.remoteInputs[kind];
      const jp = s.jSeq !== s.lastSeq;
      s.lastSeq = s.jSeq;
      return { l: !!s.l, r: !!s.r, j: !!s.j, jp };
    },

    /* ---------------- Co-op Beacons / Tap-to-Ping ---------------- */
    markObjective() {
      const lv = Game.level;
      if (!lv || Game.state !== 'play' || Game.paused) return;
      const me = this.myHero === 'water' ? lv.water : lv.fire;
      const x = me.x + me.w / 2, y = me.y + me.h / 2;
      const distance = g => Math.hypot(g.x - x, g.y - y);
      const seal = lv.gems.filter(g => g.kind === 'white' && !g.got)
        .sort((a, b) => distance(a) - distance(b))[0];
      if (seal) this.sendCallout('Seal!', seal);
      else this.sendCallout('🚪 Door!');
    },

    sendCallout(kindOrLabel, customXY = null) {
      const lv = Game.level;
      let x = W / 2, y = H / 2, text = kindOrLabel;
      if (lv) {
        const me = (this.myHero === 'water' ? lv.water : lv.fire) || lv.fire;
        if (customXY) {
          x = customXY.x; y = customXY.y;
        } else if (kindOrLabel === '🚪 Door!') {
          const d = lv.doors.find(dr => dr.kind === this.myHero) || lv.doors[0];
          if (d) { x = d.x + d.w / 2; y = d.y + 18; }
        } else if (me) {
          x = me.x + me.w / 2; y = me.y - 14;
        }
      }
      x = Math.round(clamp(x, 28, W - 28));
      y = Math.round(clamp(y, 28, H - 28));
      this.spawnPing(x, y, this.myHero, text, true);
      if (this.role === 'host') this.broadcastCtrl({ t: 'callout', round: this.round, x, y, hero: this.myHero, text });
      else if (this.role === 'guest') this.sendHostCtrl({ t: 'callout', round: this.round, x, y, text });
    },

    spawnPing(x, y, hero, text, local) {
      this.pings.push({ x, y, hero: hero || 'fire', text: text || '📍 Here!', t: 0, maxT: 2.8 });
      this.playTone(hero === 'water' ? [659.25, 987.77] : [440, 659.25], 0.11, 0.08);
      if (local) this.haptic(12);
    },

    drawPings(ctx) {
      if (!this.pings.length) return;
      ctx.save();
      for (const p of this.pings) {
        const k = p.t / p.maxT;
        const alpha = k < 0.75 ? 1 : (1 - k) / 0.25;
        const col = p.hero === 'water' ? '#5ed6ff' : '#ff9c4a';
        const r1 = 12 + ((p.t * 52) % 38);
        const r2 = 8 + ((p.t * 52 + 19) % 38);

        ctx.globalAlpha = alpha * (1 - (r1 - 12) / 38);
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(p.x, p.y, r1, 0, Math.PI * 2); ctx.stroke();

        ctx.globalAlpha = alpha * (1 - (r2 - 8) / 38);
        ctx.beginPath(); ctx.arc(p.x, p.y, r2, 0, Math.PI * 2); ctx.stroke();

        ctx.globalAlpha = alpha;
        const bob = Math.sin(p.t * 8) * 4;
        const label = (p.hero === 'water' ? '💧 ' : '🔥 ') + p.text;
        ctx.font = '800 13px Nunito, sans-serif';
        const tw = ctx.measureText(label).width + 16;
        const bx = clamp(p.x - tw / 2, 8, W - tw - 8);
        const by = clamp(p.y - 34 + bob, 8, H - 30);

        ctx.fillStyle = 'rgba(7, 20, 30, 0.88)';
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, 24, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + tw / 2, by + 12.5);
      }
      ctx.restore();
    },

    /* ---------------- DOM UI Construction & Updates ---------------- */
    setStatus(text, cls) {
      const el = $('netStatus');
      if (!el) return;
      el.className = 'net-status' + (cls ? ' ' + cls : '');
      el.textContent = text;
    },

    syncBodyClasses() {
      const singlePad = this.active && !(this.role === 'host' && this.mode === 'tv') && !this.padView;
      document.body.classList.toggle('net-single-pad', singlePad);
      const nt = $('netTouch');
      if (nt) {
        nt.classList.toggle('fire', this.myHero === 'fire');
        nt.classList.toggle('water', this.myHero === 'water');
        nt.classList.toggle('playing', singlePad && Game.state === 'play' && !Game.paused);
      }
      this.syncGamepadVisibility();
      Game.fit();
    },

    syncGamepadVisibility() {
      const gp = $('ovGamepad');
      if (!gp) return;
      const show = this.active && this.padView && (Game.state === 'play' || Game.state === 'map' || Game.state === 'win');
      gp.classList.toggle('show', show);
      gp.classList.toggle('fire', this.myHero === 'fire');
      gp.classList.toggle('water', this.myHero === 'water');
      if (show) this.updateGamepadHUD();
    },

    updateGamepadHUD() {
      const gp = $('ovGamepad');
      if (!gp || !gp.classList.contains('show')) return;
      $('gpHeroBadge').textContent = (this.myHero === 'fire' ? '🔥 FIRE JAY' : '💧 WATER JAC') + ' · #' + this.code;
      const lv = Game.level;
      if (Game.state === 'play' && lv) {
        const [gf, tf] = lv.gemCount('fire'), [gw, tw] = lv.gemCount('water');
        const [seals, need] = lv.gemCount('white');
        const sealLine = need ? ' | Seals ' + seals + '/' + need : '';
        const clock = Game.paused ? 'Paused' : fmtTime(lv.time);
        $('gpStats').textContent = ($('lvlName').textContent || 'Playing') + ' | ' + clock +
          ' | Gems ' + (gf + gw) + '/' + (tf + tw) + sealLine;
        $('gpFairyPad').classList.toggle('hidden', !lv.fairies || lv.fairies.length === 0);
      } else if (Game.state === 'win') {
        $('gpStats').textContent = Game.current + 1 < Game.seasonLevels().length ?
          'Level cleared! Tap Next.' : 'Season cleared!';
        $('gpFairyPad').classList.add('hidden');
      } else {
        $('gpStats').textContent = '🗺️ Waiting for Host to start a level…' + (this.rtt ? ' · ' + this.rtt + 'ms' : '');
        $('gpFairyPad').classList.add('hidden');
      }
      const playing = Game.state === 'play';
      const next = Game.state === 'win' && Game.current + 1 < Game.seasonLevels().length;
      $('gpNextBtn').style.display = next ? '' : 'none';
      $('gpRestartBtn').style.display = $('gpPauseBtn').style.display = playing ? '' : 'none';
      $('gpPauseBtn').textContent = Game.paused ? 'Resume' : 'Pause';
      gp.classList.toggle('idle', !playing || Game.paused);
    },

    lobbyTab: 'host',    // 'host' | 'join' | 'tv'
    _pingPopTimer: null,

    toggleFullscreen(autoOnly = false) {
      const doc = document;
      const el = doc.documentElement;
      if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
        try {
          const req = el.requestFullscreen || el.webkitRequestFullscreen;
          if (req) {
            const p = req.call(el);
            if (p && p.catch) p.catch(() => {});
          }
          if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock('landscape').catch(() => {});
          }
        } catch (_) {}
      } else if (!autoOnly) {
        try {
          const ex = doc.exitFullscreen || doc.webkitExitFullscreen;
          if (ex) ex.call(doc);
        } catch (_) {}
      }
      setTimeout(() => Game.fit(), 120);
    },

    updateHudPill() {
      const pill = $('netHudPill');
      if (!pill) return;
      pill.classList.toggle('hidden', !this.active);
      const pausePadBtn = $('btnPausePad');
      if (pausePadBtn) pausePadBtn.style.display = this.active && !(this.role === 'host' && this.mode === 'tv') ? '' : 'none';
      if (!this.active) {
        $('netMapBanner')?.classList.add('hidden');
        return;
      }
      const connected = this.role === 'host' ? this.peers.size > 0 : !!this.hostLink?.ready;
      $('netHudDot').className = 'net-hud-dot' + (connected ? '' : ' wait');
      const heroIcon = this.mode === 'tv' && this.role === 'host'
        ? `🖥️ ${this.peers.size}/2`
        : (this.myHero === 'fire' ? '🔥' : '💧');
      const rttTxt = this.role === 'guest' && this.rtt ? `·${this.rtt}ms` : '';
      $('netHudText').textContent = `${heroIcon} #${this.code}${rttTxt}`;
      const pingBtn = $('netHudPingBtn');
      if (pingBtn) pingBtn.classList.toggle('armed', this.pingArmed);

      const banner = $('netMapBanner');
      if (banner) {
        banner.classList.toggle('hidden', !this.active);
        if (this.active) {
          banner.textContent = this.role === 'host'
            ? `🟢 #${this.code} (${this.peers.size} joined) — Tap a level to play full screen!`
            : `🟢 #${this.code} (${this.myHero === 'fire' ? '🔥 Fire Jay' : '💧 Water Jac'}) — Waiting for Host`;
        }
      }
    },

    updateLobbyUI() {
      const codeEl = $('netCodeVal');
      if (!codeEl) return;
      if (this.role === 'guest' && this.lobbyTab !== 'join') this.lobbyTab = 'join';
      else if (this.mode === 'tv' && this.role === 'host') this.lobbyTab = 'tv';

      document.querySelectorAll('.net-role-tab').forEach(b => {
        const chosen = b.dataset.tab === this.lobbyTab;
        b.classList.toggle('active', chosen);
        b.setAttribute('aria-pressed', String(chosen));
        b.disabled = !chosen && (this.peers.size > 0 || !!this.hostLink?.ready);
      });

      const showJoin = this.lobbyTab === 'join';
      const joined = this.role === 'guest' && !!this.hostLink?.ready;
      $('netJoinForm').classList.toggle('hidden', joined);
      $('netJoined').classList.toggle('hidden', !joined);
      if (joined) $('netJoined').textContent =
        'Room ' + this.code + ' | ' + (this.myHero === 'fire' ? 'Fire Jay' : 'Water Jac') +
        (this.padView ? ' controller' : '');
      $('netTitleHeading').textContent = this.lobbyTab === 'tv' ? 'Play on the big screen' :
        showJoin ? (joined ? 'Team connected' : 'Join a room') : 'Two-phone co-op';
      $('netSteps').textContent = showJoin ? (joined ? 'Your host picks the level.' : 'Enter the code or paste an invite link.') :
        this.lobbyTab === 'tv' ? 'Scan once per controller. Play on this screen.' :
        'Share this code. Your partner chooses Join.';
      $('netHostPane')?.classList.toggle('hidden', showJoin);
      $('netJoinPane')?.classList.toggle('hidden', !showJoin);

      const isHost = this.role === 'host';
      codeEl.textContent = isHost ? this.code : '-----';
      if (isHost && this.code) {
        this.renderQR($('netQrBox'), this.inviteUrl(this.code, this.mode === 'tv'));
      } else {
        $('netQrBox').textContent = '';
      }

      // Roster preview with inline Swap button
      const roster = $('netRoster');
      if (roster) {
        if (this.mode === 'tv') {
          const fireOn = [...this.peers.values()].some(p => p.hero === 'fire');
          const waterOn = [...this.peers.values()].some(p => p.hero === 'water');
          roster.innerHTML = `
            <div class="net-slot fire ${fireOn ? 'online' : ''}"><span class="dot"></span><span class="txt">🔥 Pad 1: ${fireOn ? 'Ready' : 'Scan QR'}</span></div>
            <span style="color:#8ec5d2;font-size:12px">🖥️</span>
            <div class="net-slot water ${waterOn ? 'online' : ''}"><span class="dot"></span><span class="txt">💧 Pad 2: ${waterOn ? 'Ready' : 'Scan QR'}</span></div>`;
        } else {
          const fireMine = (isHost ? this.hostHero : this.myHero) === 'fire';
          const p2On = isHost ? this.peers.size > 0 : !!this.hostLink?.ready;
          roster.innerHTML = `
            <div class="net-slot fire ${(fireMine || p2On) ? 'online' : ''}"><span class="dot"></span><span class="txt">🔥 ${fireMine ? 'You' : (p2On ? 'Partner' : 'Waiting…')}</span></div>
            <button type="button" class="net-mini-btn" id="btnNetSwapInline" aria-label="Swap Fire and Water" title="Swap Fire & Water">⇄</button>
            <div class="net-slot water ${(!fireMine || p2On) ? 'online' : ''}"><span class="dot"></span><span class="txt">💧 ${!fireMine ? 'You' : (p2On ? 'Partner' : 'Waiting…')}</span></div>`;
          const sw = $('btnNetSwapInline');
          if (sw) sw.onclick = () => {
            Audio.click();
            if (this.role === 'host') this.swapHeroes();
            else if (this.role === 'guest') this.sendHostCtrl({ t: 'swap_req' });
          };
        }
      }

      $('btnNetGoMap').style.display = isHost ? '' : 'none';
      $('btnNetGoMap').disabled = !isHost || !this.peers.size;
      $('btnNetGoMap').textContent = this.peers.size ? 'Choose level' : 'Waiting for player';
      $('btnNetLeave').style.display = joined || this.peers.size ? '' : 'none';
      $('btnNetNewCode').disabled = !!this.peers.size;
    },

    buildUI() {
      // 1. Title screen "2-Phone Online" button
      const playRow = $('btnPlay')?.parentElement;
      if (playRow && !$('btnOnline')) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn';
        b.id = 'btnOnline';
        b.textContent = '📱 2-Phone Online';
        b.onclick = () => {
          Audio.init(); Audio.click();
          if (!this.active) { this.mode = 'coop'; this.lobbyTab = 'host'; this.createRoom(); }
          Game.state = 'online';
          UI.show('ovOnline');
          this.updateLobbyUI();
        };
        playRow.appendChild(b);
      }

      // Disconnect online room automatically if user chooses local Play Co-op or Play Solo
      for (const localBtnId of ['btnPlay', 'btnSolo']) {
        const lb = $(localBtnId);
        if (lb) {
          const prev = lb.onclick;
          lb.onclick = e => {
            if (this.active) this.disconnectAll(true);
            if (prev) prev.call(lb, e);
          };
        }
      }

      // Pause menu "📱 Online" & "🎮 Pad" shortcuts (keeps gameplay screen uncluttered!)
      const pauseRow = $('btnResume')?.parentElement;
      if (pauseRow && !$('btnPauseOnline')) {
        const pb = document.createElement('button');
        pb.type = 'button';
        pb.className = 'btn ghost';
        pb.id = 'btnPauseOnline';
        pb.textContent = '📱 Online';
        pb.onclick = () => {
          Audio.click();
          if (!this.active) { this.mode = 'coop'; this.lobbyTab = 'host'; this.createRoom(); }
          this._returnFromOnline = 'pause';
          UI.show('ovOnline');
          this.updateLobbyUI();
        };
        pauseRow.insertBefore(pb, $('btnResume'));

        const padBtn = document.createElement('button');
        padBtn.type = 'button';
        padBtn.className = 'btn ghost';
        padBtn.id = 'btnPausePad';
        padBtn.style.display = 'none';
        padBtn.textContent = '🎮 Pad View';
        padBtn.onclick = () => {
          Audio.click();
          if (Game.paused) Game.togglePause();
          this.releaseLocalInput();
          this.padView = true;
          this.syncBodyClasses();
        };
        pauseRow.insertBefore(padBtn, $('btnResume'));
      }

      // 2. Zero-Scroll Illustrative Lobby Overlay (#ovOnline)
      const stage = $('stage');
      const ov = document.createElement('div');
      ov.className = 'overlay';
      ov.id = 'ovOnline';
      ov.innerHTML = `
        <div class="card net-card">
          <h2 id="netTitleHeading" tabindex="-1" style="margin:0">📱 Two-Phone Co-op</h2>
          <div class="net-visual-steps" id="netSteps">Share this code. Your partner chooses Join.</div>
          <div class="net-role-tabs" role="group" aria-label="Room type">
            <button type="button" class="net-role-tab active" data-tab="host">Host</button>
            <button type="button" class="net-role-tab" data-tab="join">Join</button>
            <button type="button" class="net-role-tab" data-tab="tv">TV + pads</button>
          </div>

          <div class="net-pane" id="netHostPane">
            <div class="net-code-row">
              <div class="net-qr" id="netQrBox" role="img" aria-label="Scan to join this room"></div>
              <div class="net-code-box">
                <div class="net-code-label">Room Code</div>
                <div class="net-code-val" id="netCodeVal">-----</div>
                <div class="net-mini-btns">
                  <button type="button" class="net-mini-btn" id="btnNetShare">📤 Share</button>
                  <button type="button" class="net-mini-btn" id="btnNetCopy">Copy link</button>
                  <button type="button" class="net-mini-btn" id="btnNetNewCode" aria-label="Generate new room code" title="Generate new code">↻</button>
                </div>
              </div>
            </div>
            <div class="net-roster" id="netRoster"></div>
          </div>

          <div class="net-pane hidden" id="netJoinPane">
            <div id="netJoined" class="hidden"></div>
            <div id="netJoinForm">
              <label class="net-code-label" for="netRoomInput">5-digit room code</label>
              <input id="netRoomInput" class="net-join-input" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="5" autocomplete="off" enterkeyhint="go" placeholder="12345" aria-describedby="netStatus" />
              <div class="row">
                <button type="button" class="btn small" id="btnNetJoin">Join game</button>
                <button type="button" class="btn ghost small" id="btnNetJoinPad" title="Use this phone as a controller">Pad only</button>
              </div>
            </div>
          </div>

          <div class="net-status" id="netStatus" role="status">Ready to connect.</div>

          <div class="row" style="margin-top:2px">
            <button type="button" class="btn ghost small" id="btnNetBack">◀ Back</button>
            <button type="button" class="btn ghost small" id="btnNetLeave" style="display:none">✕ Leave</button>
            <button type="button" class="btn small" id="btnNetGoMap">▶ Choose Level &amp; Play</button>
          </div>
        </div>`;
      stage.appendChild(ov);

      // 3. Map Sync Banner
      const mapHeader = $('ovMap')?.querySelector('.map-header');
      if (mapHeader) {
        const banner = document.createElement('div');
        banner.id = 'netMapBanner';
        banner.className = 'net-map-banner hidden';
        mapHeader.after(banner);
      }

      // 4. Top HUD: Fullscreen button + Compact Network Pill + Non-blocking Ping Popover
      const soloBadge = $('soloBadge');
      if (soloBadge && soloBadge.parentElement) {
        const pill = document.createElement('span');
        pill.id = 'netHudPill';
        pill.className = 'net-hud-pill hidden';
        pill.innerHTML = `
          <span class="net-hud-dot" id="netHudDot"></span>
          <span id="netHudText">#-----</span>
          <button type="button" class="net-hud-btn" id="netHudPingBtn" aria-label="Ping partner" title="Ping partner">📍</button>
          <div class="net-ping-pop hidden" id="netPingPop">
            <button type="button" class="net-hud-btn" id="popPingGoal" title="Mark a remaining seal or your door">Goal</button>
            <button type="button" class="net-hud-btn" id="popPingHere" aria-label="I am here" title="I am here">👋</button>
            <button type="button" class="net-hud-btn" id="popPingSwitch" aria-label="Use the switch" title="Use the switch">⚡</button>
            <button type="button" class="net-hud-btn" id="popPingPoint" aria-label="Point to the map" title="Point to the map">📍Map</button>
          </div>`;
        soloBadge.before(pill);

        const fsBtn = document.createElement('button');
        fsBtn.type = 'button';
        fsBtn.id = 'btnFullscreen';
        fsBtn.title = 'Full Screen';
        fsBtn.setAttribute('aria-label', 'Toggle Full Screen');
        fsBtn.textContent = '⛶';
        fsBtn.onclick = () => { Audio.click(); this.toggleFullscreen(false); };
        $('btnMute')?.after(fsBtn);
      }

      // 5. Clean See-Through Corner Controls (#netTouch) — NO center quickbar blocking the screen!
      const nt = document.createElement('div');
      nt.id = 'netTouch';
      nt.className = 'fire';
      nt.innerHTML = `
        <div class="nt-rocker" id="ntRocker">
          <div class="nt-btn" id="ntLeft">◀</div>
          <div class="nt-btn" id="ntRight">▶</div>
        </div>
        <div class="nt-actions">
          <button type="button" class="net-mini-btn" id="ntPause" aria-label="Pause game">Pause</button>
          <button type="button" class="net-mini-btn" id="ntGoal" title="Mark a remaining seal or your door">Ping goal</button>
        </div>
        <div class="nt-jump-wrap">
          <div class="nt-jump" id="ntJump">▲</div>
        </div>`;
      document.body.appendChild(nt);

      // 6. Full-Screen Pure Gamepad Remote View (#ovGamepad)
      const gp = document.createElement('div');
      gp.id = 'ovGamepad';
      gp.className = 'fire';
      gp.innerHTML = `
        <div class="gp-top">
          <div class="gp-hero-badge" id="gpHeroBadge">🔥 FIRE JAY</div>
          <div class="gp-stats" id="gpStats">Connected</div>
          <div class="gp-actions">
            <button type="button" class="net-mini-btn" id="gpNextBtn" style="display:none">Next ▶</button>
            <button type="button" class="net-mini-btn" id="gpRestartBtn">↻ Restart</button>
            <button type="button" class="net-mini-btn" id="gpPauseBtn">Ⅱ Pause</button>
            <button type="button" class="net-mini-btn" id="gpViewBtn">🖼️ Screen</button>
          </div>
        </div>
        <div class="gp-mid">
          <div class="gp-dpad" id="gpDpad">
            <div class="gp-dir" id="gpLeft">◀</div>
            <div class="gp-dir" id="gpRight">▶</div>
          </div>
          <div class="gp-center-col">
            <div class="gp-fairy-pad hidden" id="gpFairyPad">✨ Drag here to steer Fairy</div>
            <div class="gp-pings">
              <button type="button" class="net-mini-btn" data-callout="👋 Here!">👋 Here!</button>
              <button type="button" class="net-mini-btn" data-callout="⚡ Switch!">⚡ Switch!</button>
              <button type="button" class="net-mini-btn" id="gpGoal" title="Mark a remaining seal or your door">Ping goal</button>
            </div>
          </div>
          <div class="gp-jump" id="gpJump">▲<span>JUMP</span></div>
        </div>`;
      document.body.appendChild(gp);

      this.bindUIEvents();
    },

    bindSlideRocker(rockerEl, leftEl, rightEl) {
      let activeId = null;
      const updateDir = clientX => {
        const r = rockerEl.getBoundingClientRect();
        const goLeft = clientX < r.left + r.width / 2;
        const changed = (this.vPad.l !== goLeft) || (this.vPad.r !== !goLeft);
        this.vPad.l = goLeft;
        this.vPad.r = !goLeft;
        leftEl.classList.toggle('pressed', goLeft);
        rightEl.classList.toggle('pressed', !goLeft);
        if (changed) {
          this.haptic(6);
          if (this.role === 'guest') this.flushGuestInput();
        }
      };
      this.padResets.push(() => { activeId = null; });
      const release = e => {
        if (activeId === null || e.pointerId !== activeId) return;
        activeId = null;
        this.vPad.l = false;
        this.vPad.r = false;
        leftEl.classList.remove('pressed');
        rightEl.classList.remove('pressed');
        if (this.role === 'guest') this.flushGuestInput();
      };
      rockerEl.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (activeId !== null || !this.active || Game.state !== 'play' || Game.paused) return;
        Audio.init(); Audio.resume();
        activeId = e.pointerId;
        try { rockerEl.setPointerCapture(e.pointerId); } catch (_) {}
        updateDir(e.clientX);
      });
      rockerEl.addEventListener('pointermove', e => {
        if (e.pointerId === activeId) updateDir(e.clientX);
      });
      rockerEl.addEventListener('pointerup', release);
      rockerEl.addEventListener('pointercancel', release);
      rockerEl.addEventListener('lostpointercapture', release);
    },

    bindJumpButton(btnEl) {
      let activeId = null;
      btnEl.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (activeId !== null || !this.active || Game.state !== 'play' || Game.paused) return;
        Audio.init(); Audio.resume();
        activeId = e.pointerId;
        try { btnEl.setPointerCapture(e.pointerId); } catch (_) {}
        if (!this.vPad.j) {
          this.vPad.j = true;
          this.vPad.jSeq++;
          this.haptic(10);
          if (this.role === 'guest') this.flushGuestInput();
        }
        btnEl.classList.add('pressed');
      });
      this.padResets.push(() => { activeId = null; });
      const release = e => {
        if (activeId === null || e.pointerId !== activeId) return;
        activeId = null;
        this.vPad.j = false;
        btnEl.classList.remove('pressed');
        if (this.role === 'guest') this.flushGuestInput();
      };
      btnEl.addEventListener('pointerup', release);
      btnEl.addEventListener('pointercancel', release);
      btnEl.addEventListener('lostpointercapture', release);
    },

    bindUIEvents() {
      // Role tabs (Host Phone 1 / Join Phone 2 / TV + 2 Pads)
      document.querySelectorAll('.net-role-tab').forEach(tab => {
        tab.onclick = () => {
          const t = tab.dataset.tab;
          Audio.click();
          this.lobbyTab = t;
          if (t === 'join') {
            if (this.hostLink?.ready) return;
            if (this.role === 'host' && this.peers.size === 0) this.disconnectAll(true);
            this.mode = 'coop';
            this.setStatus('Enter the 5-digit Room Code from Phone 1', '');
            this.updateLobbyUI();
            setTimeout(() => $('netRoomInput')?.focus(), 40);
          } else {
            const nextMode = t === 'tv' ? 'tv' : 'coop';
            if (this.role !== 'host' || this.mode !== nextMode) {
              this.mode = nextMode;
              this.createRoom(this.role === 'host' ? this.code : undefined);
            } else {
              this.updateLobbyUI();
            }
          }
        };
      });

      $('btnNetNewCode').onclick = () => { Audio.click(); this.createRoom(); };

      const copyLink = async shareNative => {
        if (!this.code) return;
        const url = this.inviteUrl(this.code, this.mode === 'tv');
        if (shareNative && navigator.share) {
          try {
            await navigator.share({
              title: 'Water Jac & Fire Jay — Co-op Invite',
              text: `Join my Water Jac & Fire Jay room (#${this.code})!`,
              url
            });
            return;
          } catch (_) {}
        }
        try {
          await navigator.clipboard.writeText(url);
          UI.toast('Invite link copied! Send it to Phone 2', 2200);
        } catch (_) {
          UI.toast('Room Code: ' + this.code, 2500);
        }
      };
      $('btnNetShare').onclick = () => copyLink(true);
      $('btnNetCopy').onclick = () => copyLink(false);

      $('btnNetJoin').onclick = () => { Audio.click(); this.joinRoom($('netRoomInput').value, false); };
      $('btnNetJoinPad').onclick = () => { Audio.click(); this.joinRoom($('netRoomInput').value, true); };
      const input = $('netRoomInput');
      input.addEventListener('paste', e => {
        const raw = e.clipboardData?.getData('text')?.trim();
        if (!raw) return;
        // Extract the code only, never navigate to a pasted URL.
        let value = raw.replace(/[\s-]/g, '');
        try { value = new URL(raw).searchParams.get('room') || ''; } catch (_) {}
        e.preventDefault();
        input.value = /^\d{5}$/.test(value) ? value : '';
        this.setStatus(input.value ? 'Code ready. Join the game or use this phone as a pad.' :
          'Paste a five-digit room code or a game invite link.', input.value ? '' : 'warn');
      });
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.isComposing && !e.repeat) {
          e.preventDefault();
          this.joinRoom(input.value, false);
        }
      });

      $('btnNetBack').onclick = () => {
        Audio.click();
        if (this._returnFromOnline === 'pause' && Game.level) {
          this._returnFromOnline = null;
          Game.state = 'play';
          if (!Game.paused) Game.paused = true;
          UI.show('ovPause');
          return;
        }
        this._returnFromOnline = null;
        if (!this.peers.size && !this.hostLink?.ready) this.disconnectAll(true);
        this.showTitle();
      };
      $('btnNetLeave').onclick = () => {
        Audio.click();
        this.lobbyTab = 'join';
        this.disconnectAll(false);
        this.setStatus('You left the room. Enter a code or choose Host.', '');
      };
      $('btnNetGoMap').onclick = () => {
        if (this.role !== 'host' || !this.peers.size) return;
        this._returnFromOnline = null;
        Audio.click();
        Game.toMap();
      };

      // Compact Top-Right Ping Popover (never blocks playfield!)
      const closePop = () => {
        clearTimeout(this._pingPopTimer);
        $('netPingPop')?.classList.add('hidden');
      };
      $('netHudPingBtn').onclick = e => {
        e.stopPropagation();
        const pop = $('netPingPop');
        if (!pop) return;
        const willShow = pop.classList.contains('hidden');
        pop.classList.toggle('hidden', !willShow);
        clearTimeout(this._pingPopTimer);
        if (willShow) this._pingPopTimer = setTimeout(closePop, 3200);
      };
      $('popPingHere').onclick = () => { closePop(); this.sendCallout('👋 Here!'); };
      $('popPingSwitch').onclick = () => { closePop(); this.sendCallout('⚡ Switch!'); };
      $('popPingPoint').onclick = () => {
        closePop();
        this.pingArmed = !this.pingArmed;
        this.updateHudPill();
        if (this.pingArmed) UI.toast('Tap anywhere on map to ping!', 1500);
      };

      $('gpViewBtn').onclick = () => {
        this.releaseLocalInput();
        if (this.role === 'guest') {
          this.flushGuestInput();
          this.awaitingWorld = true;
        }
        this.padView = false;
        this.syncBodyClasses();
      };

      const reqPause = () => {
        if (this.role === 'guest') this.request('pause');
        else Game.togglePause();
      };
      const reqRestart = () => {
        if (this.role === 'guest') this.request('restart');
        else if (Game.level) Game.startLevel(Game.current, true, Game.level.deaths);
      };
      $('gpPauseBtn').onclick = reqPause;
      $('ntPause').onclick = reqPause;
      $('ntGoal').onclick = $('gpGoal').onclick = () => this.markObjective();
      $('popPingGoal').onclick = () => { closePop(); this.markObjective(); };
      $('gpRestartBtn').onclick = reqRestart;
      $('gpNextBtn').onclick = () => {
        if (this.role === 'guest') this.request('next');
        else $('btnWinNext').click();
      };

      document.querySelectorAll('#ovGamepad [data-callout]').forEach(b => {
        b.onclick = () => this.sendCallout(b.dataset.callout);
      });

      // Slide rockers & Jump buttons on both #netTouch and #ovGamepad
      this.bindSlideRocker($('ntRocker'), $('ntLeft'), $('ntRight'));
      this.bindJumpButton($('ntJump'));
      this.bindSlideRocker($('gpDpad'), $('gpLeft'), $('gpRight'));
      this.bindJumpButton($('gpJump'));

      // Gamepad Fairy Touchpad relative/mapped steering
      const fp = $('gpFairyPad');
      let fpId = null;
      const steerFairy = e => {
        const r = fp.getBoundingClientRect();
        const nx = clamp((e.clientX - r.left) / r.width, 0.03, 0.97) * W;
        const ny = clamp((e.clientY - r.top) / r.height, 0.03, 0.97) * H;
        Game.fairyDrag = { i: Game.fairySel || 0, x: nx, y: ny };
        if (this.role === 'guest') this.flushGuestInput();
      };
      fp.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (fpId !== null || Game.state !== 'play' || Game.paused) return;
        fpId = e.pointerId;
        try { fp.setPointerCapture(e.pointerId); } catch (_) {}
        steerFairy(e);
      });
      fp.addEventListener('pointermove', e => { if (e.pointerId === fpId) steerFairy(e); });
      this.padResets.push(() => { fpId = null; });
      const endFp = e => {
        if (fpId !== e.pointerId) return;
        fpId = null;
        Game.fairyDrag = null;
      };
      fp.addEventListener('pointerup', endFp);
      fp.addEventListener('pointercancel', endFp);
      fp.addEventListener('lostpointercapture', endFp);

      // Canvas tap-to-ping (capture phase when armed, or double-click/Alt+click on desktop)
      const gameCanvas = $('game');
      if (gameCanvas) gameCanvas.addEventListener('pointerdown', e => {
        if (!this.active || Game.state !== 'play' || Game.paused) return;
        if (this.pingArmed || e.altKey) {
          const r = gameCanvas.getBoundingClientRect();
          const gx = (e.clientX - r.left) * W / r.width;
          const gy = (e.clientY - r.top) * H / r.height;
          this.pingArmed = false;
          this.updateHudPill();
          this.sendCallout('📍 Look!', { x: gx, y: gy });
          e.stopImmediatePropagation();
          e.preventDefault();
        }
      }, true);
    },

    /* ---------------- Engine Method Hooks ---------------- */
    installHooks() {
      // Clear held controls immediately when a phone switches apps or a tab loses focus.
      const release = () => {
        if (this.active) {
          this.releaseLocalInput();
          if (this.role === 'guest') this.flushGuestInput();
        }
      };
      window.addEventListener('blur', release);
      window.addEventListener('pagehide', release);
      window.addEventListener('orientationchange', release);
      window.screen?.orientation?.addEventListener?.('change', release);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) return;
        release();
        // A hidden tab stops simulating, so the partner would be left playing with a statue.
        if (this.active && Game.state === 'play' && !Game.paused) Game.togglePause();
      });

      const fit = Game.fit;
      Game.fit = function () {
        fit.call(this);
        if (!NetCoop.active || NetCoop.padView || (NetCoop.role === 'host' && NetCoop.mode === 'tv') ||
            this.state !== 'play' || this.paused || !(window.innerWidth > window.innerHeight) ||
            (window.innerWidth > 960 && !matchMedia('(pointer:coarse)').matches)) return;
        // Keep the whole floor and both exit doors above the two touch targets.
        const buttons = document.querySelector('#netTouch.playing .nt-jump');
        if (!buttons) return;
        const bottom = Math.min(buttons.getBoundingClientRect().top,
          $('ntRocker').getBoundingClientRect().top) - 4;
        const visible = Math.max(1, Math.min(window.innerHeight, bottom));
        const sx = Math.min(window.innerWidth / W, visible / H * 1.4);
        const sy = Math.min(visible / H, sx);
        $('stage').style.transform = 'translateY(' + (visible - window.innerHeight) / 2 +
          'px) scale(' + sx + ',' + sy + ')';
      };

      // 2. Player.prototype.controls
      const origControls = Player.prototype.controls;
      Player.prototype.controls = function () {
        if (!NetCoop.active) return origControls.call(this);

        if (NetCoop.role === 'host') {
          if (NetCoop.mode === 'tv') {
            const rem = NetCoop.consumeRemoteFor(this.kind);
            const kb = origControls.call(this);
            return { l: rem.l || kb.l, r: rem.r || kb.r, j: rem.j || kb.j, jp: rem.jp || kb.jp };
          }
          if (this.kind === NetCoop.myHero) {
            return NetCoop.readLocalSingleHeroRaw();
          }
          return NetCoop.consumeRemoteFor(this.kind);
        }

        // Guest
        if (NetCoop.padView) return { l: 0, r: 0, j: 0, jp: 0 };
        if (this.kind === NetCoop.myHero) {
          return NetCoop.readLocalSingleHeroRaw();
        }
        const peer = NetCoop.remoteInputs[this.kind];
        return { l: !!peer.l, r: !!peer.r, j: !!peer.j, jp: false };
      };

      // 3. Level kill & win authority (Host decides, Guest executes exact event)
      const origKill = Level.prototype.kill;
      Level.prototype.kill = function (p, liq) {
        if (NetCoop.active && NetCoop.role === 'guest' && !NetCoop._applyingHost) return;
        if (NetCoop.active && !p.dead && NetCoop.guestStillSafe(this, p)) return;
        const falls = this.falls;
        origKill.call(this, p, liq);
        if (this.powers && this.falls === falls) return; // safe this time: nothing to report
        if (NetCoop.active && NetCoop.role === 'host') {
          NetCoop.broadcastCtrl({ t: 'ev', k: 'kill', round: NetCoop.round, hero: p.kind, liq, deaths: this.deaths, falls: this.falls });
          NetCoop.haptic(35);
        }
      };

      const origWin = Level.prototype.win;
      Level.prototype.win = function () {
        if (NetCoop.active && NetCoop.role === 'guest' && !NetCoop._applyingHost) return;
        origWin.call(this);
        if (NetCoop.active && NetCoop.role === 'host') {
          NetCoop.broadcastCtrl(NetCoop.winPacket(this));
          NetCoop.haptic(25);
        }
      };
      const origRestart = Level.prototype.restart;
      Level.prototype.restart = function () {
        if (NetCoop.role === 'guest') {
          this.dying = 1 / 120;
          return;
        }
        origRestart.call(this);
      };

      // 4. Game navigation hooks (startLevel, toMap, setSeason, togglePause, levelComplete)
      const origStartLevel = Game.startLevel;
      Game.startLevel = function (i, isRestart = false, deaths = 0) {
        if (NetCoop.active && NetCoop.role === 'guest' && !NetCoop._applyingHost) {
          NetCoop.request(isRestart ? 'restart' : 'retry');
          return;
        }
        if (NetCoop.role === 'host') {
          NetCoop.round++;
          NetCoop.resetInputs();
        }
        origStartLevel.call(this, i, isRestart, deaths);
        if (!isRestart && matchMedia('(pointer:coarse)').matches) {
          NetCoop.toggleFullscreen(true);
        }
        if (NetCoop.active && NetCoop.role === 'host') {
          NetCoop.broadcastCtrl({
            t: 'nav', k: 'start', season: this.season,
            i, restart: !!isRestart, deaths: deaths || 0, round: NetCoop.round
          });
        }
        NetCoop.syncBodyClasses();
        NetCoop.updateHudPill();
      };

      const origToMap = Game.toMap;
      Game.toMap = function () {
        if (NetCoop.role === 'guest' && !NetCoop._applyingHost) {
          UI.toast('The host controls level selection', 1600);
          return;
        }
        origToMap.call(this);
        if (NetCoop.active && NetCoop.role === 'host') {
          NetCoop.broadcastCtrl({ t: 'nav', k: 'map', season: this.season, round: NetCoop.round });
        }
        NetCoop.syncBodyClasses();
        NetCoop.updateHudPill();
      };

      const origSetSeason = Game.setSeason;
      Game.setSeason = function (s) {
        if (NetCoop.active && NetCoop.role === 'guest' && !NetCoop._applyingHost) {
          UI.toast('Host controls Season selection in Online Co-op', 1600);
          return;
        }
        origSetSeason.call(this, s);
        if (NetCoop.active && NetCoop.role === 'host') {
          NetCoop.broadcastCtrl({ t: 'nav', k: 'season', season: this.season, round: NetCoop.round });
        }
      };

      const origTogglePause = Game.togglePause;
      Game.togglePause = function () {
        if (this.state !== 'play') return;
        if (NetCoop.active && NetCoop.role === 'guest' && !NetCoop._applyingHost) {
          NetCoop.request('pause');
          return;
        }
        origTogglePause.call(this);
        if (NetCoop.active) NetCoop.resetInputs();
        if (NetCoop.role === 'host') {
          // A fast channel packet from before a pause can arrive after resume.
          // Keep this separate from hero assignments: older clients only
          // understand assignment changes when the players swap heroes.
          NetCoop.pauseEpoch++;
          NetCoop.broadcastCtrl({ t: 'nav', k: 'pause', paused: this.paused,
            round: NetCoop.round, pauseEpoch: NetCoop.pauseEpoch });
        }
        NetCoop.syncBodyClasses();
      };

      const origShow = UI.show;
      UI.show = function (id) {
        if (id === 'ovOnline') {
          document.querySelectorAll('.overlay').forEach(o => {
            const on = o.id === 'ovOnline';
            o.classList.toggle('show', on);
            o.inert = !on;
          });
          $('stage').classList.add('menu');
          $('touch').classList.remove('playing');
          $('netTitleHeading').focus({ preventScroll: true });
          NetCoop.syncBodyClasses();
          return;
        }
        origShow.call(this, id);
        const online = $('ovOnline');
        if (online) online.inert = true;
        NetCoop.syncBodyClasses();
        NetCoop.updateHudPill();
      };

      const origHideAll = UI.hideAll;
      UI.hideAll = function () {
        origHideAll.call(this);
        const ovOn = $('ovOnline');
        if (ovOn) ovOn.inert = true;
        NetCoop.syncBodyClasses();
      };

      // 5. Render hook for pings & Game loop network tick
      const origFrame = Render.frame;
      Render.frame = function (level, dt) {
        origFrame.call(this, level, dt);
        if (NetCoop.active) NetCoop.drawPings(ctx);
      };

      const origLoop = Game.loop;
      Game.loop = function (now) {
        const dt = Math.min(0.1, (now - (this._netLast || now)) / 1000);
        this._netLast = now;
        try { NetCoop.tickNetwork(now, dt); } catch (e) { console.error(e); }
        if (NetCoop.role === 'guest' && NetCoop.padView && Game.state === 'play' &&
            typeof window.requestAnimationFrame === 'function') {
          // A controller already has authoritative HUD updates and no visible world.
          // Don't simulate or paint a second, unseen game behind its buttons.
          this.last = now;
          this.acc = 0;
          Input.flush();
          window.requestAnimationFrame(t => this.loop(t));
          return;
        }
        origLoop.call(this, now);
      };

      const backTitle = $('btnBackTitle');
      if (backTitle) {
        const prevBack = backTitle.onclick;
        backTitle.onclick = e => {
          if (NetCoop.role === 'guest') {
            NetCoop.disconnectAll(true);
            NetCoop.showTitle();
            return;
          }
          if (prevBack) prevBack.call(backTitle, e);
          if (NetCoop.role === 'host') NetCoop.broadcastCtrl({ t: 'nav', k: 'title', round: NetCoop.round });
        };
      }
      // Win screen "Next ▶" support when Guest clicks it
      const winNext = $('btnWinNext');
      if (winNext) {
        const prevNext = winNext.onclick;
        winNext.onclick = e => {
          if (NetCoop.active && NetCoop.role === 'guest') {
            NetCoop.request('next');
            return;
          }
          if (prevNext) prevNext.call(winNext, e);
        };
      }
    },

    checkUrlAutoJoin() {
      const params = new URLSearchParams(window.location.search);
      const room = params.get('room');
      if (!room) return;
      const wantPad = params.get('pad') === '1';
      if (wantPad) this.mode = 'tv';
      this.lobbyTab = 'join';
      $('netRoomInput').value = room.replace(/\D/g, '').slice(0, 5);
      Game.state = 'online';
      UI.show('ovOnline');
      this.joinRoom(room, wantPad);
    }
  };

  window.NetCoop = NetCoop;

  const boot = () => {
    NetCoop.buildUI();
    NetCoop.installHooks();
    NetCoop.checkUrlAutoJoin();
  };

  if (document.readyState === 'complete') setTimeout(boot, 0);
  else window.addEventListener('load', () => setTimeout(boot, 0));
})();
