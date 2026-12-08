'use strict';

(() => {
  const campaigns = {
    2: {
      name: 'The Celestial Sanctum', artLabel: 'Water Jac and Fire Jay on a floating marble terrace',
      intro: 'Explore four realms and 60 levels. Reach both exits together. In Solo, use Shift to swap heroes.',
      realms: [
        { name: 'The Sky Sanctum', image: 's2-sky-sanctum.png', accent: '#efd09a', stone: '#536979', seam: '#263c51' },
        { name: 'The Clockwork Foundry', image: 's2-clockwork-forge.png', accent: '#ffba7f', stone: '#715347', seam: '#392823' },
        { name: 'The Prism Observatory', image: 's2-prism-observatory.png', accent: '#cbc4ff', stone: '#535278', seam: '#292643' },
        { name: 'The Eclipse Citadel', image: 's2-eclipse-citadel.png', accent: '#f1acd4', stone: '#67465f', seam: '#311e37' }
      ]
    },
    3: {
      name: 'The Astral Odyssey', artLabel: 'Water Jac and Fire Jay on a coral terrace beneath a star field',
      intro: 'Ride tidal currents, launch through ruins, and flip gravity as you journey from the Coral Abyss to the Astral Nexus.',
      realms: [
        { name: 'The Coral Abyss', image: 's3-coral-abyss.webp', accent: '#8eecdf', stone: '#32616c', seam: '#173540' },
        { name: 'The Magma Caldera', image: 's3-magma-caldera.webp', accent: '#ffbe83', stone: '#675049', seam: '#35242d' },
        { name: 'The Gravity Spire', image: 's3-gravity-spire.webp', accent: '#dbc0ff', stone: '#585075', seam: '#2c2343' },
        { name: 'The Astral Nexus', image: 's3-astral-nexus.webp', accent: '#9fddff', stone: '#3d5076', seam: '#141f3e' }
      ]
    }
  };
  // The same seals appear on the atlas and in the stonework. They are decoration, not switches.
  const realmMarks = {
    2: [
      'M3 16q6-8 19-9-4 9-14 10m3-2 7-6M3 20l11-7',
      'M9 5l1-2h4l1 2 3 2 2 1 1 4-2 2-1 3-1 2-4 2-2-2-3-1-2-1-1-4 2-2 1-3z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0z',
      'M12 3l9 15H3z M12 3l-3 15m3-15 3 15M6 13h12',
      'M16 3a8 8 0 1 0 5 13A9 9 0 1 1 16 3z M18 5v4m-2-2h4'
    ],
    3: [
      'M12 21V6m0 10-5-3V8m0 3L4 9V6m8 6 5-2V5m0 3 3-2V3',
      'M3 19l6-10 3 4 3-7 6 13z M11 4l-1-2m5 2 1-2',
      'M6 18V5m-3 4 3-4 3 4m9-3v13m-3-4 3 4 3-4M11 12h2',
      'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z'
    ]
  };
  const numerals = ['I', 'II', 'III', 'IV'];
  function emblem(season, realm) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    path.setAttribute('d', realmMarks[season][realm]);
    svg.append(path);
    return svg;
  }
  const realmSize = 15;
  const realmOf = index => Math.floor(index / realmSize);
  const hud = $('hud'), stage = $('stage'), toast = $('toast');
  const portrait = matchMedia('(max-width:650px) and (orientation:portrait)');
  const atlases = {};
  const navigation = {};
  let terrain = null;
  let terrainLevel = null;

  function element(tag, className, content) {
    const el = document.createElement(tag);
    el.className = className;
    if (content !== undefined) el.textContent = content;
    return el;
  }

  function action(className, label, activate) {
    const button = element('button', className, label);
    button.type = 'button';
    if (activate) button.addEventListener('click', activate);
    return button;
  }

  const mobileBar = element('div', 'celestial-mobile-bar');
  mobileBar.hidden = true;
  $('app').append(mobileBar);
  portrait.addEventListener('change', () => Game.fit());

  const buildMap = UI.buildMap;
  UI.buildMap = function () {
    const map = $('map');
    const season = Game.season;
    const campaign = campaigns[season];
    map.classList.toggle('celestial-map', !!campaign);
    if (!campaign) return buildMap.call(this);

    const levels = Game.seasonLevels();
    const realms = campaign.realms.slice(0, Math.ceil(levels.length / realmSize));
    const view = navigation[season] ??= { selected: 0, unlocked: 0 };
    const progress = Save.seasonData(season);
    const unlocked = Math.min(levels.length, progress.unlocked || 1);
    // Unlock-all is for exploration. It must not silently send an unfinished run to the finale.
    const next = levels.findIndex((_, i) => i < unlocked && !progress.ranks?.[i]);
    if (view.returnTo === 'room') view.selected = Game.current;
    else if (unlocked !== view.unlocked || view.returnTo === 'next') view.selected = next < 0 ? unlocked - 1 : next;
    view.returnTo = null;
    view.next = next;
    view.unlocked = unlocked;

    $('mapTitle').textContent = campaign.name;
    $('totalStars').textContent = Object.keys(progress.ranks || {}).length + ' / ' + levels.length + ' cleared';
    map.classList.remove('dense', 'expanded');
    const realmList = element('div', 'celestial-realms');
    realmList.setAttribute('role', 'group');
    realmList.setAttribute('aria-label', 'Choose a realm');
    const grid = element('div', 'celestial-levels');
    grid.setAttribute('role', 'group');
    const details = element('div', 'celestial-details');
    const detailText = element('div', 'celestial-detail-text');
    const status = element('p', 'celestial-status');
    status.setAttribute('aria-live', 'polite');
    const name = element('h3', 'celestial-level-name');
    const awards = element('p', 'celestial-awards');
    const peek = action('celestial-note-toggle', 'Show level hint', () => {
      clue.hidden = !clue.hidden;
      peek.setAttribute('aria-expanded', String(!clue.hidden));
      peek.textContent = clue.hidden ? 'Show level hint' : 'Hide level hint';
    });
    const clue = element('p', 'celestial-note-text');
    clue.id = 'celestial-map-clue';
    peek.setAttribute('aria-controls', clue.id);
    const medals = element('div', 'celestial-medals');
    const medalNames = ['All crystals', 'No deaths', 'Under par'];
    const medalBadges = ['◆', '✦', '◷'].map((icon, index) => {
      const badge = element('span', 'celestial-medal', icon);
      badge.setAttribute('role', 'img');
      badge.title = medalNames[index];
      medals.append(badge);
      return badge;
    });
    const play = action('btn celestial-launch', 'Play level', () => {
      if (view.selected >= unlocked) return;
      Audio.click();
      Game.startLevel(view.selected);
    });
    detailText.append(status, name, awards, medals);
    const note = element('div', 'celestial-note');
    note.append(peek, clue);
    details.append(detailText, play, note);
    const chamber = element('div', 'celestial-chamber');
    const route = element('div', 'celestial-route');
    const chapter = element('span', 'celestial-route-title');
    const recall = action('celestial-recall', 'Find next level', () => {
      if (next < 0) return;
      view.selected = next;
      showRealm(realmOf(next));
      grid.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    });
    route.append(chapter, recall);
    chamber.append(route, grid, details);
    map.replaceChildren(realmList, chamber);

    const realmButtons = realms.map((realm, index) => {
      const start = index * realmSize;
      const end = Math.min(levels.length, start + realmSize);
      const cleared = levels.slice(start, end).filter((_, offset) => progress.ranks?.[start + offset]).length;
      const button = action('celestial-realm', undefined, () => {
        if (realmOf(view.selected) === index) return;
        const firstOpen = levels.findIndex((_, i) => i >= start && i < Math.min(end, unlocked) && !progress.ranks?.[i]);
        view.selected = firstOpen < 0 ? Math.max(start, Math.min(unlocked - 1, end - 1)) : firstOpen;
        showRealm(index);
      });
      button.style.setProperty('--realm-image', 'url("assets/' + realm.image + '")');
      button.style.setProperty('--realm-accent', realm.accent);
      const range = 'Levels ' + (start + 1) + '–' + end;
      const badge = element('span', 'celestial-realm-seal');
      badge.setAttribute('aria-hidden', 'true');
      badge.append(emblem(season, index), element('span', '', numerals[index]));
      const track = element('span', 'celestial-realm-track');
      track.setAttribute('aria-hidden', 'true');
      track.style.setProperty('--cleared', (100 * cleared / (end - start)) + '%');
      button.append(badge, element('span', 'celestial-realm-name', realm.name),
        element('span', 'celestial-realm-progress', range + ' · ' + cleared + '/' + (end - start) + ' cleared'), track);
      realmList.append(button);
      return button;
    });

    function select(index) {
      view.selected = index;
      for (const button of grid.children) {
        const selected = Number(button.dataset.level) === index;
        button.setAttribute('aria-pressed', String(selected));
        button.tabIndex = selected ? 0 : -1;
      }
      const locked = index >= unlocked;
      const rank = progress.ranks?.[index];
      const best = progress.times?.[index];
      const earned = progress.medals?.[index] || [];
      status.textContent = 'Level ' + (index + 1) + ' · ' + (locked ? 'Locked' : rank ? 'Cleared' : index === next ? 'Next to play' : 'Ready to play');
      recall.hidden = next < 0 || index === next;
      recall.textContent = next < 0 ? '' : 'Find level ' + (next + 1) + ' →';
      recall.setAttribute('aria-label', 'Return to your next level, ' + (next + 1));
      note.hidden = locked || !levels[index].hint;
      clue.textContent = levels[index].hint || '';
      clue.hidden = true;
      peek.setAttribute('aria-expanded', 'false');
      peek.textContent = 'Show level hint';
      name.textContent = levels[index].name;
      awards.textContent = locked ? 'Clear level ' + index + ' to unlock this level.'
        : [rank ? 'Rank ' + rank : '', best ? 'Best ' + fmtTime(best) : '', 'Par ' + fmtTime(levels[index].par)].filter(Boolean).join(' · ');
      medals.hidden = locked || !rank;
      medalBadges.forEach((badge, medal) => {
        badge.classList.toggle('earned', !!earned[medal]);
        badge.setAttribute('aria-label', medalNames[medal] + (earned[medal] ? ', earned' : ', available'));
      });
      play.disabled = locked;
      play.textContent = locked ? 'Locked' : rank ? 'Replay level' : 'Play level';
    }

    function showRealm(realm) {
      const start = realm * realmSize;
      const end = Math.min(start + realmSize, levels.length);
      realmButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(realm === index)));
      chamber.style.setProperty('--realm-accent', realms[realm].accent);
      chapter.textContent = 'Realm ' + numerals[realm] + ' · ' + realms[realm].name;
      grid.setAttribute('aria-label', 'Levels in ' + realms[realm].name);
      grid.setAttribute('aria-description', 'Arrow keys move between levels. Home and End select the first and last level in this realm.');
      grid.replaceChildren();
      for (let i = start; i < end; i++) {
        const rank = progress.ranks?.[i];
        const locked = i >= unlocked;
        const button = action('celestial-level' + (locked ? ' is-locked' : ''), undefined, () => select(i));
        button.dataset.level = i;
        button.setAttribute('aria-label', (i + 1) + ' ' + levels[i].name + (locked ? ', locked' : rank ? ', rank ' + rank : i === next ? ', next to play' : ''));
        button.append(element('span', 'celestial-level-number', i + 1));
        if (i === next) {
          button.setAttribute('aria-current', 'step');
          const marker = element('span', 'celestial-next-mark', 'NEXT');
          marker.setAttribute('aria-hidden', 'true');
          button.append(marker);
        }
        if (rank || locked) button.append(element('span', 'celestial-level-mark', locked ? '' : rank));
        grid.append(button);
      }
      select(view.selected);
    }
    // One Tab stop for the level grid; arrows use the same five columns drawn by CSS.
    grid.addEventListener('keydown', event => {
      const key = event.key, i = Number(event.target.dataset.level);
      if (!Number.isInteger(i)) return;
      const start = realmOf(i) * realmSize, end = Math.min(start + realmSize, levels.length) - 1;
      const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -5, ArrowDown: 5 };
      if (!(key in delta) && key !== 'Home' && key !== 'End') return;
      event.preventDefault();
      event.stopPropagation();
      const dest = key === 'Home' ? start : key === 'End' ? end : Math.max(start, Math.min(end, i + delta[key]));
      select(dest);
      grid.children[dest - start].focus();
    });
    showRealm(realmOf(view.selected));
  };

  const pauseGuide = $('ovPause').querySelector('.card > p.tip');
  pauseGuide.classList.add('celestial-key-pause');
  pauseGuide.after(element('p', 'tip celestial-touch-pause', 'Tap Resume to return to the room.'));
  const gameplayHelp = element('div', 'celestial-pause-help');
  const pauseLabel = element('p', 'celestial-status');
  const pauseClue = element('p', 'celestial-note-text');
  const pauseFairy = element('small', 'celestial-pause-fairy');
  gameplayHelp.append(pauseLabel, pauseClue, pauseFairy);
  $('pauseMode').after(gameplayHelp);
  const sealCount = element('span', 'celestial-seal-count');
  sealCount.hidden = true;
  $('timer').parentElement.append(sealCount);
  let sealState;
  const updateHud = UI.hud;
  UI.hud = function (level) {
    updateHud.call(this, level);
    const [found, total] = campaigns[level.season] ? level.gemCount('white') : [0, 0];
    const key = found + '/' + total;
    if (key === sealState) return;
    sealState = key;
    sealCount.hidden = !total;
    sealCount.textContent = total ? 'Seals ' + key : '';
    sealCount.title = !total ? '' : found === total ? 'Exit seals released' : 'Both doors need every white seal';
    sealCount.classList.toggle('complete', !!total && found === total);
  };
  const pause = action('celestial-pause', 'Ⅱ', () => Game.togglePause());
  pause.setAttribute('aria-label', 'Pause game');
  pause.title = 'Pause (Esc)';
  $('btnRestart').before(pause);

  function syncMenus() {
    const celestial = !!campaigns[Game.season];
    for (const overlay of stage.querySelectorAll('.overlay')) {
      overlay.inert = celestial && !overlay.classList.contains('show');
    }
    hud.inert = celestial && (Game.paused || Game.state !== 'play');
  }

  const setSeason = Game.setSeason;
  Game.setSeason = function (season) {
    setSeason.call(this, season);
    const campaign = campaigns[this.season];
    if (campaign) {
      if (!atlases[this.season]) {
        const atlas = new Image();
        atlas.onload = () => { terrainLevel = null; };
        atlas.src = 'assets/s' + this.season + '-masonry.webp';
        atlases[this.season] = atlas;
      }
      $('titleSub').textContent = 'Season ' + this.season + ' · ' + campaign.name;
      $('titleTip').textContent = campaign.intro;
    }
    $('titleArt').setAttribute('aria-label', campaign?.artLabel || 'Water Jac and Fire Jay in the enchanted forest temple');
    $('btnMenu').title = campaign ? 'Back to level map' : 'Back to map (Esc)';
    syncMenus();
    this.fit();
  };

  const fit = Game.fit;
  Game.fit = function () {
    fit.call(this);
    const compact = !!campaigns[this.season] && portrait.matches && this.state === 'play' && !this.paused;
    mobileBar.hidden = !compact;
    const parent = compact ? mobileBar : stage;
    if (hud.parentElement === parent) return;
    if (compact) parent.append(hud, toast);
    else $('ovTitle').before(hud, toast);
  };

  const toMap = Game.toMap;
  Game.toMap = function () {
    if (navigation[this.season]) {
      const view = navigation[this.season];
      view.returnTo = this.level?.season !== this.season ? null
        : this.state === 'win' && view.next === this.current ? 'next'
        : this.state === 'play' || this.state === 'win' ? 'room' : null;
    }
    toMap.call(this);
  };
  const show = UI.show, hide = UI.hideAll;
  UI.show = function (id) {
    show.call(this, id);
    syncMenus();
    if (!campaigns[Game.season]) return;
    if (id === 'ovPause' && Game.level) {
      const level = Game.level;
      const touch = matchMedia('(pointer: coarse)').matches;
      $('pauseMode').textContent = 'Season ' + Game.season + ' · ' + (Game.solo
        ? 'Solo · ' + (touch ? 'Tap ⇄ to swap heroes' : 'Shift swaps heroes') : 'Co-op mode');
      pauseLabel.textContent = 'Level ' + (level.index + 1) + ' · Field note';
      pauseClue.textContent = level.def.hint || 'Bring both heroes to their matching exits.';
      pauseFairy.hidden = !level.fairies?.length;
      pauseFairy.textContent = !level.fairies?.length ? '' : touch
        ? 'Drag a fairy to steer it.' : 'Drag a fairy or steer with I J K L.' + (level.fairies.length > 1 ? ' U switches fairies.' : '');
    }
    const target = id === 'ovMap' ? $('mapTitle') : id === 'ovPause' ? $('btnResume')
      : id === 'ovWin' ? $('winName') : $('btnPlay');
    if (target.tabIndex < 0) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    $(id).scrollTop = 0;
  };
  UI.hideAll = function () {
    hide.call(this);
    syncMenus();
  };

  const atmosphere = Render.atmosphere;
  Render.atmosphere = function (level) {
    const campaign = campaigns[level?.season];
    if (!campaign) return atmosphere.call(this);
    const realm = realmOf(level.index);
    const t = motionPreference.matches ? 0 : this.t;
    ctx.save();
    ctx.fillStyle = campaign.realms[realm].accent;
    for (let i = 0; i < 28; i++) {
      const x = (hash(i, 26) * W + (t * (realm === 0 ? 7 : 2)) % W) % W;
      const y = (hash(i, 54) * H + H - (t * (3 + hash(i, 7) * 7)) % H) % H;
      ctx.globalAlpha = .14 + .3 * (.5 + .5 * Math.sin(t + i));
      const size = 1 + hash(i, 13) * 1.7;
      ctx.beginPath();
      if (realm < 2) ctx.ellipse(x, y, realm === 0 ? size * 2 : size, size * .6, -.35, 0, Math.PI * 2);
      else {
        ctx.moveTo(x, y - size * 2);
        ctx.lineTo(x + size, y);
        ctx.lineTo(x, y + size * 2);
        ctx.lineTo(x - size, y);
        ctx.closePath();
      }
      ctx.fill();
    }
    ctx.restore();
  };

  function paintTerrain(level) {
    const realm = realmOf(level.index);
    const palette = campaigns[level.season].realms[realm];
    const atlas = atlases[level.season];
    const imageReady = atlas?.complete && atlas.naturalWidth > 0;
    const cellWidth = (atlas?.naturalWidth || 0) / 4;
    const cellHeight = (atlas?.naturalHeight || 0) / 4;
    const scale = Math.min(DPR, 2);
    terrain = document.createElement('canvas');
    terrain.width = W * scale;
    terrain.height = H * scale;
    const g = terrain.getContext('2d');
    g.scale(scale, scale);
    // Ice and crumbling blocks draw on their own passes and can change during play.
    const isMasonry = (x, y) => level.grid[y]?.[x] === SOLID;
    const etching = level.season === 2 ? new Path2D(realmMarks[2][realm]) : null;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (!isMasonry(x, y)) continue;
      const px = x * T, py = y * T;
      g.fillStyle = palette.stone;
      g.fillRect(px, py, T, T);
      if (imageReady) {
        const sx = ((realm % 2) * 2 + x % 2) * cellWidth;
        const sy = (Math.floor(realm / 2) * 2 + y % 2) * cellHeight;
        g.drawImage(atlas, sx + 4, sy + 4, cellWidth - 8, cellHeight - 8, px, py, T, T);
      }
      const top = y > 0 && !isMasonry(x, y - 1);
      g.fillStyle = top ? '#070e2119' : '#070e2155';
      g.fillRect(px, py, T, T);
      // Shallow carved relief in solid walls only: no new markers over traversable space.
      if (etching && (x + y * 3 + realm) % 7 === 0 && (y === 0 || isMasonry(x, y - 1))) {
        g.save();
        g.translate(px + (T - 22) / 2, py + (T - 22) / 2);
        g.scale(22 / 24, 22 / 24);
        g.lineJoin = g.lineCap = 'round';
        g.lineWidth = 1.35;
        g.strokeStyle = palette.seam;
        g.stroke(etching);
        g.translate(0, .8);
        g.strokeStyle = palette.accent + '69';
        g.stroke(etching);
        g.restore();
      }
      g.fillStyle = palette.seam;
      if (x > 0 && !isMasonry(x - 1, y)) g.fillRect(px, py, 2, T);
      if (x + 1 < COLS && !isMasonry(x + 1, y)) g.fillRect(px + T - 2, py, 2, T);
      if (y + 1 < ROWS && !isMasonry(x, y + 1)) {
        g.fillRect(px, py + T - 4, T, 4);
        if (level.season === 3) {
          g.fillStyle = palette.accent + 'a0';
          g.fillRect(px, py + T - 2, T, 2);
        }
      }
      if (top) {
        g.fillStyle = palette.seam;
        g.fillRect(px, py, T, 6);
        g.fillStyle = palette.accent;
        g.fillRect(px, py, T, 2);
        g.globalAlpha = .55;
        g.fillRect(px + 3, py + 4, T - 6, 1);
        g.globalAlpha = 1;
      }
    }
    terrainLevel = level;
  }

  const tiles = Render.tiles;
  Render.tiles = function (level) {
    if (!campaigns[level.season]) {
      terrain = terrainLevel = null;
      return tiles.call(this, level);
    }
    if (terrainLevel !== level) paintTerrain(level);
    ctx.drawImage(terrain, 0, 0, W, H);
  };

  const platforms = Render.platforms;
  Render.platforms = function (level) {
    if (!campaigns[level.season]) return platforms.call(this, level);
    const palette = campaigns[level.season].realms[realmOf(level.index)];
    ctx.save();
    for (const p of level.plats) {
      const { x, y, w, h } = p;
      const powered = p.id && level.trigger(p.id);
      if (p.by !== p.ay || p.pulley) {
        ctx.strokeStyle = palette.seam;
        ctx.globalAlpha = .65;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        for (const rail of [x + 7, x + w - 9]) {
          ctx.moveTo(rail, 0);
          ctx.lineTo(rail, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
      const metal = ctx.createLinearGradient(0, y, 0, y + h);
      metal.addColorStop(0, palette.stone);
      metal.addColorStop(1, palette.seam);
      ctx.fillStyle = metal;
      ctx.fillRect(x, y, w, h);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = palette.accent;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = palette.seam;
      if (p.gate) {
        for (let py = y + 8; py < y + h - 8; py += 16) ctx.fillRect(x + 5, py, w - 10, 2);
        ctx.strokeStyle = powered ? '#a2ffd2' : '#ff9d85';
        ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
      } else {
        ctx.fillRect(x + 3, y + h - 5, w - 6, 3);
        ctx.fillStyle = palette.accent;
        for (let px = x + 8; px < x + w - 4; px += 24) ctx.fillRect(px, y + 5, 3, 3);
      }
      if (p.id?.includes('&')) this.lockBadge(level, p.id, x + w / 2, y + h / 2);
    }
    ctx.restore();
  };

  const torches = Render.torches;
  Render.torches = function (level) {
    if (!campaigns[level.season]) return torches.call(this, level);
    const palette = campaigns[level.season].realms[realmOf(level.index)];
    ctx.save();
    for (const { x, y } of level.torches) {
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 36);
      glow.addColorStop(0, palette.accent + '50');
      glow.addColorStop(1, palette.accent + '00');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 36, y - 36, 72, 72);
      ctx.fillStyle = palette.seam;
      ctx.fillRect(x - 2, y + 4, 4, 15);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y - 11);
      ctx.lineTo(x + 7, y - 3);
      ctx.lineTo(x + 5, y + 7);
      ctx.lineTo(x - 5, y + 7);
      ctx.lineTo(x - 7, y - 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 2.7, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const lockBadge = Render.lockBadge;
  Render.lockBadge = function (level, id, x, y) {
    if (!campaigns[level.season]) return lockBadge.call(this, level, id, x, y);
    const groups = id.split('|');
    const sources = groups.find(group => group.includes('&')).split('&');
    const bypassed = groups.some(group => !group.includes('&') && level.trigger(group));
    const width = 9 + sources.length * 11;
    ctx.save();
    ctx.fillStyle = '#0c1525';
    ctx.strokeStyle = bypassed ? '#a9ffcf' : '#f3d69f';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y - 8, width, 16, 8);
    ctx.fill();
    ctx.stroke();
    sources.forEach((source, index) => {
      const active = bypassed || !!level.states[source];
      const cx = x - width / 2 + 10 + index * 11;
      ctx.beginPath();
      if (active) {
        ctx.strokeStyle = '#a9ffcf';
        ctx.moveTo(cx - 3, y);
        ctx.lineTo(cx - 1, y + 2.5);
        ctx.lineTo(cx + 3, y - 2.5);
      } else {
        ctx.strokeStyle = '#ffab96';
        ctx.arc(cx, y, 2.5, 0, Math.PI * 2);
      }
      ctx.stroke();
    });
    ctx.restore();
  };

  // Freeze decorative phase offsets while keeping gameplay-driven state visible.
  for (const pass of ['liquids', 'springs', 'bridges', 'doors', 'gems']) {
    const draw = Render[pass];
    Render[pass] = function (level) {
      if (!campaigns[level.season] || !motionPreference.matches) return draw.call(this, level);
      const time = this.t;
      this.t = 0;
      try { draw.call(this, level); } finally { this.t = time; }
    };
  }
})();
