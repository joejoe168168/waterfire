'use strict';

(() => {
  const campaigns = {
    2: {
      name: 'The Celestial Sanctum', artLabel: 'Water Jac and Fire Jay on a floating marble terrace',
      intro: 'Explore four realms and 60 levels. Reach both exits together. In Solo, use Shift to swap heroes.',
      realms: [
        { name: 'The Sky Sanctum', image: 's2-sky-sanctum.webp', accent: '#efd09a', stone: '#536979', seam: '#263c51' },
        { name: 'The Clockwork Foundry', image: 's2-clockwork-forge.webp', accent: '#ffba7f', stone: '#715347', seam: '#392823' },
        { name: 'The Prism Observatory', image: 's2-prism-observatory.webp', accent: '#cbc4ff', stone: '#535278', seam: '#292643' },
        { name: 'The Eclipse Citadel', image: 's2-eclipse-citadel.webp', accent: '#f1acd4', stone: '#67465f', seam: '#311e37' }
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
    },
    4: {
      name: 'The Storm Crown', artLabel: 'Water Jac and Fire Jay beneath the eye of a violet storm', realmSize: 5,
      intro: 'Here the elements do the work. Jay burns, melts and boils. Jac grows, fills and carries lightning. Neither gets far alone.',
      realms: [
        { name: 'The Thornwood', image: 's4-thornwood.webp', accent: '#c3dc92', stone: '#3f5549', seam: '#182620', masonry: [3, 0] },
        { name: 'The Sunken Cisterns', image: 's4-cistern.webp', accent: '#9deaf0', stone: '#2f5b68', seam: '#10303d', masonry: [2, 0] },
        { name: 'The Steamworks', image: 's4-steamworks.webp', accent: '#ffc58a', stone: '#6a4a3c', seam: '#2b1a17', masonry: [2, 1] },
        { name: 'The Storm Crown', image: 's4-crown.webp', accent: '#cbb8ff', stone: '#4b4178', seam: '#17122f', masonry: [3, 2] }
      ]
    },
    // Bright rooms, painted by season5-scenery.js: no stone atlas and almost no room shade.
    5: {
      name: 'The Last Dragon', artLabel: 'Water Jac, Fire Jay and the baby dragon Pip in a dawn meadow', painted: true,
      intro: 'New moves, new friend! Jay dashes, Jac glides, and a little dragon called Pip needs both of you to get home.',
      realms: [
        { name: 'Hatchling Hollow', image: 's5-hollow.webp', accent: '#ffe08a', stone: '#a8744c', seam: '#4a2f3c', shade: 0, bright: true },
        { name: 'Windmill Cliffs', image: 's5-cliffs.webp', accent: '#ffe6b0', stone: '#c07f5a', seam: '#5a3430', shade: 0, bright: true },
        { name: 'Echo Mines', image: 's5-mines.webp', accent: '#8ff0e0', stone: '#5d4f8a', seam: '#241c44', shade: .05, bright: true },
        { name: 'Dragon’s Heart', image: 's5-heart.webp', accent: '#ffdf8a', stone: '#b0645c', seam: '#54263a', shade: 0, bright: true }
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
    ],
    4: [
      'M4 21C5 12 10 6 20 4M8 13l-4-1m7-3-2-4m5 2 1 4m-7 4 4 1',
      'M12 3c4 6 6 8 6 12a6 6 0 0 1-12 0c0-4 2-6 6-12z M9 16a3 3 0 0 0 3 3',
      'M5 10h14l-2 9H7z M8 7c0-2 2-2 2-4m4 4c0-2 2-2 2-4M9 21h6',
      'M3 18l1-11 4 5 4-8 4 8 4-5 1 11z M12 11l-2 4h4l-2 4'
    ],
    5: [
      'M12 3c4 3 6 7 6 11a6 6 0 0 1-12 0c0-4 2-8 6-11z M7 13l3 2 2-3 2 3 3-2',
      'M12 11L8 3l7 1zM12 11l8-3-1 7zM12 11l4 8-7-1zM12 11l-8 4 1-8zM12 11v10',
      'M4 20L14 10M10 5c4-2 8 0 10 4M5 12a3 3 0 0 0-3 3m6-6a6 6 0 0 0-2 2',
      'M12 20C5 15 3 11 4 8c1-4 6-4 8 0 2-4 7-4 8 0 1 3-1 7-8 12z M9 11l3 3 3-3'
    ]
  };
  // Season 1's own chapters. Painting still treats Season 1 separately; only menus use this.
  const forest = {
    name: 'The Forest Temple', artLabel: 'Water Jac and Fire Jay in the enchanted forest temple',
    intro: 'Learn the temple together: one hero for lava, one for water, and two doors to reach.',
    realms: [
      { name: 'The Forest Temple', image: 'forest-temple.webp', accent: '#a9e6b4', size: 19, crop: '50% 60%' },
      { name: 'Cinder & Crystal', image: 'forest-temple.webp', accent: '#ffb98a', size: 10, crop: '100% 85%', wash: '#6b2a1238' },
      { name: 'Wind & Mirror', image: 'forest-temple.webp', accent: '#b9e4ff', size: 10, crop: '55% 0%', wash: '#1b4f7a45' },
      { name: 'Light & Frost', image: 'forest-temple.webp', accent: '#ffe9a6', size: 10, crop: '30% 45%', wash: '#3d6c8a3d' },
      { name: 'Fairy & Shadow', image: 'forest-temple.webp', accent: '#dcbcff', size: 11, crop: '0% 80%', wash: '#3a1b6352' }
    ]
  };
  const forestMarks = [
    'M12 21V11m0 0C7 12 4 9 5 4c5 0 7 3 7 7zm0 3c0-5 3-7 7-7 0 5-3 7-7 7z',
    'M12 3l5 6-5 12L7 9z M7 9h10',
    'M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3',
    'M12 3v18M4 7.5l16 9M20 7.5l-16 9',
    'M16 3a8 8 0 1 0 5 13A9 9 0 1 1 16 3z'
  ];
  const chapterOf = season => season === 1 ? forest : campaigns[season];
  // A realm holds 15 levels unless its campaign or the realm itself says otherwise.
  function realmList(season, count) {
    const list = [];
    let start = 0;
    for (const realm of chapterOf(season).realms) {
      if (start >= count) break;
      const end = Math.min(count, start + (realm.size || sizeOf(season)));
      list.push({ ...realm, start, end });
      start = end;
    }
    if (list.length) list[list.length - 1].end = count;
    return list;
  }
  // A season still being built has gaps in its list: the level itself, or the closest one before it, or the first after it.
  const nearest = (levels, i) => { for (let k = i; k >= 0; k--) if (levels[k]) return k; return levels.findIndex(Boolean); };
  const realmIndex = (realms, level) => Math.max(0, realms.findIndex(r => level < r.end));
  const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  function emblem(season, realm) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    path.setAttribute('d', (season === 1 ? forestMarks : realmMarks[season])?.[realm] || 'M12 3l9 9-9 9-9-9z');
    svg.append(path);
    return svg;
  }
  // Seasons may have realms of different lengths.
  const sizeOf = season => campaigns[season]?.realmSize || 15;
  const realmOf = (index, season = Game.season) => Math.min(3, Math.max(0, Math.floor((index || 0) / sizeOf(season))));
  // Season 1 temples bring their own palette from render-plus.js.
  const paletteOf = level => campaigns[level.season]?.realms[realmOf(level.index, level.season)] || Render.temple(level);
  Render.paletteOf = paletteOf;
  const hud = $('hud'), stage = $('stage'), toast = $('toast');
  const portrait = matchMedia('(max-width:650px) and (orientation:portrait)');
  const atlases = {};
  const navigation = {};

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

  // Preview the actual chamber, not a stock image. Stay out of the game loop:
  // constructing a Level here would also generate particles and random phases.
  function paintSurvey(canvas, def, palette) {
    const g = canvas.getContext('2d');
    const floor = { '#': palette.accent, x: '#a59589', L: '#ff6842', '~': '#49c5ff', G: '#b4e257' };
    const fire = '#ff9653', water = '#65e5ff';
    g.setTransform(10, 0, 0, 10, 0, 0);
    g.clearRect(0, 0, COLS, ROWS);
    for (const entity of def.ents) {
      if (!['plat', 'bridge', 'belt', 'phase'].includes(entity.t)) continue;
      g.fillStyle = entity.t === 'phase' ? '#d3abff' : '#efcd83';
      g.fillRect(entity.x, entity.y, entity.w || 2, entity.h || .55);
    }
    def.map.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const cell = row[x];
        if (floor[cell] || cell === ICE) {
          g.fillStyle = cell === ICE ? '#e2fcff' : floor[cell];
          g.globalAlpha = cell === '#' ? .7 : 1;
          g.fillRect(x, y, 1, 1);
          g.globalAlpha = 1;
        } else if (cell === 'f' || cell === 'w') {
          g.strokeStyle = cell === 'f' ? fire : water;
          g.lineWidth = .45;
          g.beginPath();
          g.roundRect(x + .1, y - 1.2, 1.8, 2.1, [.8, .8, 0, 0]);
          g.stroke();
        } else if ('FW*rb'.includes(cell)) {
          const hero = cell === 'F' || cell === 'W';
          g.fillStyle = cell === '*' ? '#fff' : 'Fr'.includes(cell) ? fire : water;
          g.beginPath();
          if (hero) g.arc(x + .5, y + .2, .8, 0, 2 * Math.PI);
          else {
            const size = cell === '*' ? .95 : .55;
            g.moveTo(x + .5, y + .5 - size);
            g.lineTo(x + .5 + size, y + .5);
            g.lineTo(x + .5, y + .5 + size);
            g.lineTo(x + .5 - size, y + .5);
          }
          g.fill();
        }
      }
    });
  }

  const mobileBar = element('div', 'celestial-mobile-bar');
  mobileBar.hidden = true;
  $('app').append(mobileBar);
  portrait.addEventListener('change', () => Game.fit());

  UI.buildMap = function () {
    const map = $('map');
    const season = Game.season;
    const campaign = chapterOf(season);
    map.classList.add('celestial-map');

    const levels = Game.seasonLevels();
    const realms = realmList(season, levels.length);
    const realmOf = index => realmIndex(realms, index);
    const view = navigation[season] ??= { selected: 0, unlocked: 0 };
    const progress = Save.seasonData(season);
    const unlocked = Math.min(levels.length, progress.unlocked || 1);
    // Unlock-all is for exploration. It must not silently send an unfinished run to the finale.
    const next = levels.findIndex((def, i) => def && i < unlocked && !progress.ranks?.[i]);
    if (view.returnTo === 'room') view.selected = Game.current;
    else if (unlocked !== view.unlocked || view.returnTo === 'next') view.selected = next < 0 ? unlocked - 1 : next;
    view.selected = nearest(levels, view.selected);
    view.returnTo = null;
    view.next = next;
    view.unlocked = unlocked;

    $('mapTitle').textContent = campaign.name;
    $('totalStars').textContent = Object.keys(progress.ranks || {}).length + ' / ' + Game.levelCount(season) + ' cleared';
    const realmRow = element('div', 'celestial-realms');
    realmRow.style.setProperty('--realms', realms.length);
    realmRow.setAttribute('role', 'group');
    realmRow.setAttribute('aria-label', 'Choose a realm');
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
    const survey = element('canvas', 'celestial-survey');
    survey.width = COLS * 10;
    survey.height = ROWS * 10;
    survey.setAttribute('role', 'img');
    details.append(detailText, survey, play, note);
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
    map.replaceChildren(realmRow, chamber);

    const realmButtons = realms.map((realm, index) => {
      const { start, end } = realm;
      const built = Object.keys(levels.slice(start, end)).length;
      const cleared = levels.slice(start, end).filter((_, offset) => progress.ranks?.[start + offset]).length;
      const button = action('celestial-realm', undefined, () => {
        if (realmOf(view.selected) === index) return;
        const firstOpen = levels.findIndex((def, i) => def && i >= start && i < Math.min(end, unlocked) && !progress.ranks?.[i]);
        view.selected = nearest(levels, firstOpen < 0 ? Math.max(start, Math.min(unlocked - 1, end - 1)) : firstOpen);
        showRealm(index);
      });
      button.style.setProperty('--realm-image', 'url("assets/' + realm.image + '")');
      button.style.setProperty('--realm-accent', realm.accent);
      if (realm.crop) button.style.setProperty('--realm-crop', realm.crop);
      if (realm.wash) button.style.setProperty('--realm-wash', realm.wash);
      const range = 'Levels ' + (start + 1) + '–' + end;
      const badge = element('span', 'celestial-realm-seal');
      badge.setAttribute('aria-hidden', 'true');
      badge.append(emblem(season, index), element('span', '', numerals[index]));
      const track = element('span', 'celestial-realm-track');
      track.setAttribute('aria-hidden', 'true');
      track.style.setProperty('--cleared', (100 * cleared / Math.max(1, built)) + '%');
      button.append(badge, element('span', 'celestial-realm-name', realm.name),
        element('span', 'celestial-realm-progress', range + ' · ' + cleared + '/' + built), track);
      realmRow.append(button);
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
      const palette = realms[realmOf(index)];
      survey.setAttribute('aria-label', 'Chamber preview: ' + levels[index].name);
      survey.style.setProperty('--survey-art', 'url("assets/' + palette.image + '")');
      paintSurvey(survey, levels[index], palette);
      awards.textContent = locked ? 'Clear level ' + (nearest(levels, index - 1) + 1) + ' to unlock this level.'
        : [progress.assisted?.[index] ? 'Cleared with assist' : rank ? 'Rank ' + rank : '', best ? 'Best ' + fmtTime(best) : '', 'Par ' + fmtTime(levels[index].par), progress.eggs?.[index] === true ? '🥚 Golden egg' : ''].filter(Boolean).join(' · ');
      medals.hidden = locked || !rank;
      medalBadges.forEach((badge, medal) => {
        badge.classList.toggle('earned', !!earned[medal]);
        badge.setAttribute('aria-label', medalNames[medal] + (earned[medal] ? ', earned' : ', available'));
      });
      play.disabled = locked;
      play.textContent = locked ? 'Locked' : rank ? 'Replay level' : 'Play level';
    }

    function showRealm(realm) {
      const { start, end } = realms[realm];
      realmButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(realm === index)));
      chamber.style.setProperty('--realm-accent', realms[realm].accent);
      chapter.textContent = 'Realm ' + numerals[realm] + ' · ' + realms[realm].name;
      grid.setAttribute('aria-label', 'Levels in ' + realms[realm].name);
      grid.setAttribute('aria-description', 'Arrow keys move between levels. Home and End select the first and last level in this realm.');
      grid.replaceChildren();
      for (let i = start; i < end; i++) {
        if (!levels[i]) continue;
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
      const cells = [...grid.children], at = cells.indexOf(event.target);
      const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -5, ArrowDown: 5 };
      if (!(key in delta) && key !== 'Home' && key !== 'End') return;
      event.preventDefault();
      event.stopPropagation();
      const dest = cells[key === 'Home' ? 0 : key === 'End' ? cells.length - 1 : Math.max(0, Math.min(cells.length - 1, at + delta[key]))];
      select(Number(dest.dataset.level));
      dest.focus();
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
  // A live objective in the spare portrait space, not on the playfield.
  const course = element('div', 'celestial-course');
  const courseTitle = element('div', 'celestial-course-title');
  const courseGoal = element('strong', 'celestial-course-goal');
  course.append(courseTitle, courseGoal);
  const fieldNote = element('p', 'celestial-course-note');
  const partner = element('span', 'celestial-partner');
  partner.hidden = true;
  $('timer').parentElement.append(partner);
  stage.append(course, fieldNote);
  let courseLevel, courseState;
  // A long first hint can cover a high platform. Dismiss it when play starts;
  // the full note is always available from Pause. Keep collectible feedback.
  function startMoving() {
    if (Game.state !== 'play' || Game.paused) return;
    const hint = Game.level?.def.hint;
    if (hint && toast.textContent.startsWith(hint)) toast.classList.remove('show');
  }
  $('touch').addEventListener('pointerdown', event => {
    if (event.target.closest('.tb')) startMoving();
  });
  window.addEventListener('keydown', event => {
    if (!event.repeat && /^(Arrow(Up|Left|Right)|Key[WAD])$/.test(event.code)) startMoving();
  });
  function updateCourse(level, found, total) {
    if (!chapterOf(level.season)) return;
    if (courseLevel !== level) {
      courseLevel = level;
      const realms = realmList(level.season, Game.seasonLevels().length);
      const realm = realmIndex(realms, level.index);
      const palette = realms[realm];
      courseTitle.replaceChildren(emblem(level.season, realm), palette.name);
      fieldNote.textContent = level.def.hint || '';
      stage.style.setProperty('--course-art', 'url("assets/' + palette.image + '")');
      stage.style.setProperty('--course-accent', palette.accent);
    }
    const waiting = level.doors.find(d => d.occupied && !level.done);
    const missing = total - found;
    const objective = missing ? 'Collect ' + missing + (missing === 1 ? ' white seal' : ' white seals') + ' to open both exits.'
      : waiting ? (waiting.kind === 'fire' ? 'Jay is home. Guide Jac to the blue door.' : 'Jac is home. Guide Jay to the orange door.')
      : 'Jay to the orange door. Jac to the blue.';
    if (objective !== courseState) {
      courseGoal.textContent = courseState = objective;
      partner.hidden = !waiting;
      partner.textContent = waiting ? (waiting.kind === 'fire' ? 'Waiting for Jac' : 'Waiting for Jay') : '';
    }
  }

  const sealCount = element('span', 'celestial-seal-count');
  sealCount.hidden = true;
  $('timer').parentElement.append(sealCount);
  let sealState;
  const updateHud = UI.hud;
  UI.hud = function (level) {
    updateHud.call(this, level);
    const [found, total] = level.gemCount('white');
    updateCourse(level, found, total);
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
    for (const overlay of stage.querySelectorAll('.overlay')) overlay.inert = !overlay.classList.contains('show');
    hud.inert = Game.paused || Game.state !== 'play';
  }

  const setSeason = Game.setSeason;
  Game.setSeason = function (season) {
    setSeason.call(this, season);
    loadPaintings(this.season);
    const chapter = chapterOf(this.season);
    // A realm may borrow a quarter of another season's stone atlas: masonry [season, realm].
    for (const source of new Set((campaigns[this.season]?.painted ? [] : campaigns[this.season]?.realms || []).map(realm => realm.masonry?.[0] || this.season))) {
      if (atlases[source]) continue;
      const atlas = new Image();
      atlas.onload = () => { Render.terrainKey = Render.sceneKey = null; };
      atlas.src = 'assets/s' + source + '-masonry.webp';
      atlases[source] = atlas;
    }
    $('titleSub').textContent = 'Season ' + this.season + ' · ' + chapter.name;
    $('titleTip').textContent = chapter.intro;
    $('titleArt').setAttribute('aria-label', chapter.artLabel);
    $('btnMenu').title = 'Back to level map';
    syncMenus();
    this.fit();
  };

  const fit = Game.fit;
  Game.fit = function () {
    fit.call(this);
    const playing = this.state === 'play' && !this.paused;
    // A narrow desktop window is not a phone. Keep circles round and aim
    // points true rather than stretching the field to the window's shape.
    if (playing && innerWidth <= 960 && matchMedia('(pointer:fine)').matches && !window.NetCoop?.active) {
      stage.style.transform = 'scale(' + Math.min(innerWidth / W, innerHeight / H) + ')';
    }
    const compact = playing && portrait.matches;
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
    if (id === 'ovPause' && Game.level) {
      const level = Game.level;
      const touch = matchMedia('(pointer: coarse)').matches;
      $('pauseMode').textContent = 'Season ' + Game.season + ' · ' + (Game.solo
        ? 'Solo · ' + (touch ? 'Tap ⇄ to swap heroes' : 'Shift swaps heroes') : 'Co-op mode');
      if (!Game.solo && !window.NetCoop?.active) {
        $('pauseMode').textContent += touch ? '  |  Jay: left pad  /  Jac: right pad' : '  |  Jay: arrow keys  /  Jac: A W D';
      }
      pauseLabel.textContent = 'Level ' + (level.index + 1) + ' · Field note';
      pauseClue.textContent = level.def.hint || 'Bring both heroes to their matching exits.';
      pauseFairy.hidden = !level.fairies?.length;
      pauseFairy.textContent = !level.fairies?.length ? '' : touch
        ? 'Drag a fairy to steer it.' : 'Drag a fairy or steer with I J K L.' + (level.fairies.length > 1 ? ' U switches fairies.' : '');
    }
    const target = id === 'ovMap' ? $('mapTitle') : id === 'ovPause' ? $('btnResume')
      : id === 'ovWin' ? $('winName') : id === 'ovTitle' ? ($('btnContinue').hidden ? $('btnPlay') : $('btnContinue'))
      : $(id).querySelector('[data-focus],h2,button');
    if (!target) return;
    if (target.tabIndex < 0) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    $(id).scrollTop = 0;
  };
  UI.hideAll = function () {
    hide.call(this);
    syncMenus();
  };

  Render.isTemple = level => !campaigns[level?.season];
  Render.atmosphere = function (level) {
    const campaign = campaigns[level?.season];
    if (!campaign) return this.templeMotes(level);
    const realm = realmOf(level.index, level.season);
    const t = motionPreference.matches ? 0 : this.t;
    ctx.save();
    ctx.fillStyle = campaign.realms[realm].accent;
    for (let i = 0; i < (this.quality ? 28 : 10); i++) {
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

  // Stamp the costly facets, light blooms and stone arches once. Animation just
  // moves the little sprites. None of these canvases participate in collision.
  const stamps = new Map();
  function stamp(key, size, draw) {
    if (!stamps.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size * 2;
      const g = canvas.getContext('2d');
      g.setTransform(2, 0, 0, 2, size, size);
      g.lineJoin = g.lineCap = 'round';
      draw(g);
      stamps.set(key, canvas);
    }
    return stamps.get(key);
  }
  function stroke(g, path, colour, width) {
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.stroke(new Path2D(path));
  }
  function facet(g, path, colour) {
    g.fillStyle = colour;
    g.fill(new Path2D(path));
  }
  function halo(g, colour, radius) {
    const paint = g.createRadialGradient(0, 0, 2, 0, 0, radius);
    paint.addColorStop(0, colour + 'b8');
    paint.addColorStop(.48, colour + '49');
    paint.addColorStop(1, colour + '00');
    g.fillStyle = paint;
    g.fillRect(-radius, -radius, radius * 2, radius * 2);
  }
  const crystalColours = {
    fire: ['#ff8440', '#ffdf77', '#f9621e', '#b22220', '#8f1d35'],
    water: ['#46bfff', '#bffbff', '#219bea', '#1354c5', '#3539a6'],
    white: ['#cbe5ff', '#ffffff', '#c9e8ff', '#74a4ff', '#826ae4']
  };
  function carveCrystal(g, kind) {
    const [glow, light, mid, dark, shade] = crystalColours[kind];
    const white = kind === 'white';
    halo(g, glow, white ? 39 : 30);
    if (white) {
      // The broken gold halo and tall six-sided cut distinguish seals without colour.
      stroke(g, 'M-11 -16 A19 19 0 0 0 -11 16 M11 -16 A19 19 0 0 1 11 16', '#1b2c4e', 4.5);
      stroke(g, 'M-11 -16 A19 19 0 0 0 -11 16 M11 -16 A19 19 0 0 1 11 16', '#ffe4a4', 2.3);
      g.scale(1, 1.27);
    }
    const outline = 'M0 -13 L11 -5 10 3 0 13 -10 3 -11 -5 Z';
    stroke(g, outline, '#101729', 4);
    facet(g, outline, shade);
    facet(g, 'M0 -13 L11 -5 -11 -5Z', light);
    facet(g, 'M0 -13 L6 -5 0 -1 -5 -5Z', '#fffde5');
    facet(g, 'M-11 -5 L-5 -5 0 13 -10 3Z', mid);
    facet(g, 'M11 -5 L5 -5 0 13 10 3Z', dark);
    facet(g, 'M-5 -5 L5 -5 0 13Z', light);
    facet(g, 'M-11 -5 L-5 -5 -10 2Z', '#ffffffba');
    facet(g, 'M0 -13 L5 -5 11 -5Z', mid);
    stroke(g, outline, light, 1.1);
  }
  Render.gems = function (level) {
    for (const gem of level.gems) {
      if (gem.got) continue;
      const x = gem.x, y = gem.y + Math.sin(this.t * 3 + gem.ph) * 2.5;
      const sprite = stamp(gem.kind, 80, g => carveCrystal(g, gem.kind));
      ctx.drawImage(sprite, x - 40, y - 40, 80, 80);
    }
  };

  // A matching flame or drop on the keystone identifies each exit even
  // when a hero is in front of it. Only white seals lock the doors.
  function carveArch(g, kind, locked) {
    const fire = kind === 'fire';
    const [glow, light, mid, dark] = crystalColours[kind];
    const metal = fire ? '#f1c489' : '#a3e2ef';
    const arch = 'M-32 37 L-32 -7 Q-32 -30 0 -45 Q32 -30 32 -7 L32 37Z';
    const vault = 'M-24 35 L-24 -6 Q-24 -27 0 -36 Q24 -27 24 -6 L24 35Z';
    halo(g, glow, 64);
    facet(g, arch, '#0a1426');
    stroke(g, arch, metal, 2.2);
    const pool = g.createLinearGradient(0, -28, 0, 40);
    pool.addColorStop(0, '#08142b');
    pool.addColorStop(.64, locked ? '#1d2d40' : dark);
    pool.addColorStop(1, locked ? '#455063' : glow);
    facet(g, vault, pool);
    stroke(g, vault, locked ? '#8590a7' : light, 2);
    for (const sign of [-1, 1]) {
      g.save();
      g.scale(sign, 1);
      facet(g, 'M24 -8 L32 -8 32 28 24 28Z', '#364255');
      stroke(g, 'M26 -8 L26 26 M23 -10 L33 -10 M24 -6 L32 -6', metal, 1.65);
      facet(g, 'M21 35 L24 26 32 26 35 35Z', '#25304a');
      stroke(g, 'M22 33 L24 26 33 26 35 33 M25 31 L32 31', metal, 1.6);
      stroke(g, 'M-2 -40 Q22 -30 28 -15', glow, 2);
      facet(g, 'M28 -21 L32 -13 28 -8 24 -13Z', metal);
      g.restore();
    }
    stroke(g, 'M-34 35 H34', light, 2);
    // Element medallion, raised above the lock.
    facet(g, 'M0 -54 L17 -38 0 -21 -17 -38Z', '#14223a');
    stroke(g, 'M0 -54 L17 -38 0 -21 -17 -38Z', metal, 2);
    facet(g, fire ? 'M0 -48 Q11 -37 4 -32 Q0 -29 -5 -32 Q-10 -36 -5 -42 L-4 -37 Q0 -42 0 -48Z'
      : 'M0 -48 Q13 -33 0 -31 Q-13 -33 0 -48Z', glow);
    stroke(g, 'M-3 -37 Q-3 -34 0 -34', '#fffde1', 1.7);
    if (locked) {
      stroke(g, 'M-21 -7 L21 16 M21 -7 L-21 16', '#90a3bc', 2.5);
      stroke(g, 'M-7 3 V-3 A7 7 0 0 1 7 -3 V3', '#fff', 3);
      const lock = 'M-11 1 H11 V18 H-11Z';
      facet(g, lock, '#0f1d36');
      stroke(g, lock, '#f3f6ff', 2.5);
      facet(g, 'M0 3 L5 9 0 15 -5 9Z', '#f1f8ff');
    } else {
      stroke(g, 'M-11 5 L0 -6 11 5 M-11 16 L0 5 11 16', light, 2.8);
    }
  }
  Render.doors = function (level) {
    const locked = level.gems.some(gem => gem.kind === 'white' && !gem.got);
    ctx.save();
    for (const door of level.doors) {
      const x = door.x + door.w / 2, y = door.y + door.h / 2;
      const sprite = stamp(door.kind + (locked ? '-sealed' : '-open'), 128, g => carveArch(g, door.kind, locked));
      ctx.drawImage(sprite, x - 64, y - 64, 128, 128);
      if (locked) continue;
      const complete = level.gems.every(gem => gem.kind !== door.kind || gem.got);
      if (!complete && !door.occupied && !door.open) continue;
      ctx.strokeStyle = door.occupied ? '#ddffe2' : crystalColours[door.kind][1];
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const phase = (this.t * .55 + i / 3) % 1;
        ctx.globalAlpha = (.4 + door.open * .5) * (1 - phase);
        ctx.beginPath();
        ctx.ellipse(x, y + 32 - phase * 46, 18, 4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (door.occupied) {
        ctx.save();
        ctx.translate(x, y - 38);
        ctx.fillStyle = '#184439';
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        stroke(ctx, 'M-7 -1 L-2 5 7 -5', '#bcffdf', 3);
        ctx.restore();
      }
    }
    ctx.restore();
  };

  // Carved coping and small brackets stay entirely within solid cells.
  function ledge(g, palette, px, py, left, right) {
    g.save();
    g.translate(px, py);
    g.fillStyle = palette.seam;
    g.fillRect(0, 0, T, 7);
    g.fillStyle = palette.accent;
    g.fillRect(0, 0, T, 2.5);
    g.fillStyle = palette.accent + '63';
    g.fillRect(0, 4, T, 1);
    if (left || right) {
      for (const side of [-1, 1]) {
        if (side === -1 ? !left : !right) continue;
        g.save();
        if (side === 1) { g.translate(T, 0); g.scale(-1, 1); }
        facet(g, 'M0 2 H16 L7 13 0 26Z', palette.seam);
        stroke(g, 'M2 21 V4 H14 M2 16 L11 5', palette.accent, 1.5);
        facet(g, 'M2 6 H6 L2 11Z', '#fff0c4');
        g.restore();
      }
    } else {
      stroke(g, 'M2 7 Q9 11 18 11 Q27 11 34 7', palette.accent + '6a', 1);
      facet(g, 'M15 8 L18 6 21 8 18 11Z', palette.accent + 'ad');
    }
    g.restore();
  }

  function paintTerrain(g, level) {
    const realm = realmOf(level.index, level.season);
    const palette = campaigns[level.season].realms[realm];
    const [source, quarter] = palette.masonry || [level.season, realm];
    const atlas = atlases[source];
    const imageReady = atlas?.complete && atlas.naturalWidth > 0;
    const cellWidth = (atlas?.naturalWidth || 0) / 4;
    const cellHeight = (atlas?.naturalHeight || 0) / 4;
    // Ice and crumbling blocks draw on their own passes and can change during play.
    const isMasonry = (x, y) => level.grid[y]?.[x] === SOLID;
    const etching = new Path2D(realmMarks[level.season][realm]);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (!isMasonry(x, y)) continue;
      const px = x * T, py = y * T;
      g.fillStyle = palette.stone;
      g.fillRect(px, py, T, T);
      if (imageReady) {
        const sx = ((quarter % 2) * 2 + x % 2) * cellWidth;
        const sy = (Math.floor(quarter / 2) * 2 + y % 2) * cellHeight;
        g.drawImage(atlas, sx + 4, sy + 4, cellWidth - 8, cellHeight - 8, px, py, T, T);
        if (palette.masonry) { g.globalCompositeOperation = 'multiply'; g.fillStyle = palette.accent; g.globalAlpha = .72; g.fillRect(px, py, T, T); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
      }
      const top = y > 0 && !isMasonry(x, y - 1);
      g.fillStyle = top ? '#070e2119' : '#070e2155';
      g.fillRect(px, py, T, T);
      // Shallow carved relief in solid walls only: no new markers over traversable space.
      if ((x + y * 3 + realm) % 7 === 0 && (y === 0 || isMasonry(x, y - 1))) {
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
        if (level.season >= 3) {
          g.fillStyle = palette.accent + 'a0';
          g.fillRect(px, py + T - 2, T, 2);
        }
      }
      if (top) ledge(g, palette, px, py, !isMasonry(x - 1, y), !isMasonry(x + 1, y));
    }
  }

  // render-plus.js caches the result and repaints it when the masonry changes.
  Render.paintRealm = function (g, level) {
    if (!campaigns[level.season]) return false;
    paintTerrain(g, level);
    return true;
  };

  Render.torches = function (level) {
    const palette = paletteOf(level), lamp = palette.lamp || palette.accent;
    ctx.save();
    for (const { x, y } of level.torches) {
      this.glow(x, y, 40 + Math.sin(this.t * 9 + x) * 1.5, lamp, .42);
      ctx.fillStyle = palette.seam;
      ctx.fillRect(x - 2, y + 4, 4, 15);
      ctx.strokeStyle = lamp;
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
      ctx.fillStyle = lamp;
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 2.7, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  Render.lockBadge = function (level, id, x, y) {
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
  for (const pass of ['springs', 'bridges', 'doors', 'gems', 'torches']) {
    const draw = Render[pass];
    Render[pass] = function (level) {
      if (!motionPreference.matches) return draw.call(this, level);
      const time = this.t;
      this.t = 0;
      try { draw.call(this, level); } finally { this.t = time; }
    };
  }
})();
