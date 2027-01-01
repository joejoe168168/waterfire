# waterfire — Water Jac and Fire Jay

A cooperative elemental puzzle platformer with **260 levels across five seasons**, four arcade games, a level editor,
a daily challenge and two-phone online co-op. It is a static site with no build step.

Open `index.html` in a modern browser, or publish this folder with GitHub Pages or Vercel. Served over HTTPS it can be
installed and played offline.

## What's in it

| Mode | What you do |
|---|---|
| **Seasons 1–3** | 60 levels each, co-op or solo |
| **Season 4: The Storm Crown** | 20 levels where the elements act on the room: burn thorns, grow leaf lifts, light braziers, melt ice, cool lava, boil kettles, carry lightning |
| **Season 5: The Last Dragon** | 60 rooms in four realms, each with a boss or a finale. Jay dashes, Jac glides, both leap on steam, fallen heroes come back in a bubble, and Pip the baby dragon helps and can be dressed up |
| **Rising Tide** (arcade) | Endless climb above a tide that turns from lava to water to goo |
| **Crystal Rush** (arcade) | 90-second gem frenzy; take turns to build the chain |
| **Splash Clash** (arcade) | Turf war, two players or against the computer |
| **Guardians** (arcade) | Three bosses that need both elements |
| **Workshop** | Build, test and share levels as a code, link or QR |
| **Daily Trial** | Three levels a day with twists, the same for everyone |

Also: ghosts of your best runs, instant replay, trophies, adaptive music, two gamepads, key remapping, assist options,
colour-blind shapes, reduced motion, and save export and import.

## Editing the code

- `ember-tide.html` is the source of the page and engine. After any change, run `npm run sync`. It copies the file to
  `index.html` and rebuilds the offline file list and version in `sw.js`.
- `core-kit.js` holds what the other modules share: event bus, settings, screen effects and the arcade framework.
- Feature modules are listed near the end of `ember-tide.html`: `arcade-*.js`, `workshop.js`, `daily.js`, `ghosts.js`,
  `render-plus.js`, `music.js`, `gamepad.js`, `settings-panel.js`, `achievements.js`, `season4-*.js`, `season5-*.js`.
- `npm test` runs the checks that need only Node. `npm run test:browser` plays the game in a real browser; its setup
  is described at the top of `test-browser.cjs`.

## Two-Phone Online Co-op & Remote Gamepad Mode

Tap **📱 2-Phone Online** on the title screen (or **📱 Online** inside the Pause menu) to connect two phones over the internet or Wi-Fi with zero server setup:

- **📱↔📱 Two Phones (Internet Sync)**:
  - Phone 1 creates a **5-digit Room Code** with an instant scannable **QR code** and **1-tap Share Link** (`?room=12345`).
  - Phone 2 scans the QR code, opens the shared link, or enters the 5-digit code to join immediately.
  - Each phone renders the full synced 60 fps game with a **dedicated single-hero 2-thumb control pad** (slideable `◀ / ▶` rocker on the left thumb, large `▲ JUMP` button on the right thumb, plus `⇄ Swap Hero`).
  - **Hybrid Physics Sync**: Each player moves and jumps their own hero locally on frame 0 (`0 ms` input delay), while Host authoritatively syncs puzzle world state (`boxes`, `levers`, `buttons`, `timers`, `plats`, `pulleys`, `crumbles`, `frost`, `gems`, `fairies`, `deaths`, and `win`) at 30 Hz over WebRTC DataChannels (`PeerJS` + Google/Cloudflare STUN, with automatic `BroadcastChannel` local-tab link).
  - **Tap-to-Ping Callouts (`📍`)**: Send quick callouts (`👋 Here!`, `⚡ Switch!`, `🚪 Door!`) or tap `📍 Point` and touch anywhere on the temple to place a glowing directional beacon on both screens.
- **🖥️+📱📱 Screen + 2 Phone Gamepads**:
  - Open the game on a Laptop, iPad, or TV in **Screen + 2 Phone Gamepads** mode (`?room=12345&pad=1`), and scan the QR code with up to **two phones** to turn each phone into a full-screen tactile elemental controller (including a live **Fairy Touchpad** on fairy levels). Either phone in 2-Phone mode can also toggle **🎮 Pad** view anytime.

For cross-device QR invites, open the game from an HTTP(S) address both devices can reach. The default internet connection uses STUN. A host deployment can set `window.WATERFIRE_ICE_SERVERS` before loading the game to provide a TURN relay for networks that block direct connections.

## Season 5 — The Last Dragon (60 Levels)

Rooms with `powers: true` give the heroes new moves, all on the jump button:

- **Dash** (Jay): press jump again in the air. Crosses six tiles of water and breaks cracked stone.
- **Glide** (Jac): press jump again in the air and hold. One second of slow fall per airtime.
- **Steam hop**: one hero stands still, the other jumps from the same spot and flies twice as high.
- **Bubble rescue**: a fallen hero floats back to the partner. Touch the bubble to go on; the fall still counts. If both are down, the room restarts.

Four realms of 15 rooms: Hatchling Hollow (Grumble the Mole), Windmill Cliffs (Baron Bluster), Echo Mines (the Copycat) and Dragon's Heart (the sneeze chase and the mother dragon).

Realm I adds mushrooms, swinging vines, Pip (follows, presses buttons, breathes fire after a pepper, floats after a dew drop), cracked stone, rolling eggs and boulders, Grumble the mole (`mole`: warns, charges, gets dizzy on cracked stone, loses a hat to a steam hop), and one hidden golden egg per room. Progress is in `Save.data.s5`.

| File | What it holds |
|---|---|
| `season5-powers.js` | The four moves; every tuning number is in `POWERS` at the top |
| `season5-mechanics.js` | The entities, one function each in `build`; tuning in `HOLLOW` |
| `season5-mechanics-2.js` | The same for the devices of Realm II (`CLIFFS`), and `S5Kit`, what all later realms share |
| `season5-mechanics-3.js` | Realm III (`MINES`): echo, mine cart, glowing platforms, chimes |
| `season5-mechanics-4.js` | Realm IV (`HEARTLAND`): heartbeat blocks, sliding scales, water and clouds, grown Pip, heart, sneeze |
| `season5-baron.js`, `season5-copycat.js`, `season5-mother.js` | The rules of the bosses of Realms II to IV; each has a `-view.js` for pictures and sounds |
| `season5-levels-1.js` to `-4.js` | The rooms, one file per realm. `no` fixes a room's place on the map; missing numbers are left out |
| `season5-view.js` | Connects rules to sound, sparks, poses and the drawing functions |
| `season5-view-2.js` | Drawing, sparks and sounds of the devices of Realms II to IV; uses `season5-scenery-art.js` |
| `season5-extras.js` | Pip's wardrobe, his tips and demonstrations, teamwork messages and small surprises. Only reads the rooms, never changes them |
| `season5-demos.js` | Generated by `build-demos.cjs` (part of `npm run sync`) from the recorded clears; loaded only when a player asks Pip to show how |
| `season5-scenery-art.js` | The artwork (`S5Art`): backdrops, stone, mushrooms, vines, snacks, eggs, effects for all four realms |
| `season5-pip-art.js`, `season5-boss-art.js` | Pip (`PipArt`) and the four bosses (`BossArt`), drawn in code |
| `season5-scenery.js` | Turns what the rules know into the measures `S5Art` and `BossArt` want; also gates and bridges |

`node qa-season5-devices.cjs` measures every device in a small room; `node device-room.cjs` takes its picture. `node qa-season5-baron.cjs` tests Baron Bluster's fight.

`node qa-season5.cjs` tests every rule, replays a recorded clear of every room, checks that neither hero gets home alone, that seasons 1–4 play exactly as before, and the online state. `--rules`, `--rooms`, `--random` and `--old` run single parts. After editing a room, update its steps in `qa-season5-plans.cjs` (`-2`, `-3`, `-4` for the later realms) and run `node qa-season5-record.cjs <room>`.

## Season 4 — The Storm Crown (20 Levels)

In earlier seasons the heroes differ in what kills them. Here the elements do the work. Season 4 keeps its own progress in `Save.data.s4`.

- **Thorns** hold Jac and burn away under Jay. Flame runs along connected thorns and lights a brazier beside them. Jac regrows them from a bulb.
- **Leaf lifts** grow when Jac waters the pot and fold when Jay touches it.
- **Braziers** are switches with an opinion: Jay lights them, Jac puts them out. Hop over one to leave it alone.
- **Ice, basins and obsidian**: Jay melts ice, meltwater fills basins and floats rafts, and cooled lava holds Jac until Jay stands on it.
- **Kettles**: Jac fills one, Jay boils it, and steam lifts anyone over the grates until it runs dry.
- **Lightning** leaps from rods to coils through iron orbs, relay posts, and Jac herself.

Four realms of five levels: The Thornwood, The Sunken Cisterns, The Steamworks, The Storm Crown. Rules are in `season4-mechanics.js`, drawing in `season4-scenery.js`, levels in `season4-levels.js`.

`node qa-season4.cjs` tests each rule, then replays a recorded clear of every level with the shipped physics (all crystals, no deaths, under par). It also checks that each clear fails without either hero and with any one element made inert, and runs seeded random play. `--solo` adds a long search of what one hero can reach alone. After editing a room, update its steps in `qa-season4-plans.cjs` and run `node qa-season4-record.cjs <level>`.

## Season 3 — The Astral Odyssey (60 Levels)

Switch freely between **Season 1**, **Season 2**, and **Season 3** from the title screen, the level map, or the pause menu. Season 3 keeps its own independent progress, medals, ranks, and best times (`Save.data.s3`) while preserving Season 1 and Season 2 saves intact.

### Four Progressive Realms (Beginner → Master)
1. **The Coral Abyss** (Levels 1–15) — Introductory & foundational co-op: directional jet currents, elemental forcefield barriers, Sun/Moon phase blocks, reef launch cannons, and upside-down gravity pads.
2. **The Magma Caldera** (Levels 16–30) — Intermediate volcanic machinery: thermal updrafts, obsidian cannons, inverted ceiling crates, basalt phase gates, and crossfire slingshots.
3. **The Gravity Spire** (Levels 31–45) — Advanced anti-gravity relays: inverted ceiling switches, upside-down portals & hard-light bridges, ceiling mirrors, and orbital crate cannons.
4. **The Astral Nexus** (Levels 46–60) — Master cosmic trials: starlight currents, nebula phase gauntlets, fairies, dark chambers, timed gravity spires, and full multi-mechanic syntheses culminating in **60 · Odyssey Finale**.

### Season 3 Physics & Cooperative Mechanics
- **Gravity Inversion Pads & Ceiling Switches**: luminous violet pads that invert gravity for heroes and pushable crates (`gravDir = -1`), letting them walk on ceilings, jump downward, and trigger upside-down ceiling levers and pressure plates.
- **Elemental Launch Cannons**: brass-and-obsidian barrels that briefly charge and fire heroes or crates along calibrated ballistic arcs with visible trajectory pips; some cannons require a partner's switch or filter by element.
- **Directional Currents / Jet Streams**: glowing aquatic, thermal, or cosmic force fields that propel heroes and crates horizontally or vertically; switch-linked currents can toggle on/off or reverse flow mid-puzzle.
- **Elemental Forcefield Barriers**: shimmering vertical energy walls tuned to Fire (`fire`), Water (`water`), Crates (`box`), or Solid (`solid`) that let only the matching hero or crate pass through unless toggled by a switch.
- **Sun / Moon Phase Blocks**: alternating golden Sun and indigo Moon crystal blocks where one phase is solid while the other is ghosted; flipping a linked switch or timer swaps them instantaneously with safe anti-crush pass-through.

### Season 3 Artwork & Verification
Season 3's title and four realm paintings use WebP at their original dimensions. The realm picker shows saved ranks, medals and times. Each realm has its own terrain material, and floor and ceiling edges stay readable under inverted gravity. In play, phase blocks and forcefields show their current collision state, and gravity pads indicate which way they send a hero. The artwork is documented in `assets/PROMPTS.md`.

Run the pure-Node physics verifier (no Playwright required) to simulate all 60 Season 3 levels end-to-end (every crystal collected, zero deaths, under par):

```text
node qa-season3.cjs
node qa-season3.cjs 1-15
node qa-season3.cjs 60
```

With Playwright and Edge available, run `node qa-season3-visual.cjs` to check the interface, all 60 scenes, and the phase and forcefield visuals. Pass a folder path to save preview screenshots.

## Season 2 — The Celestial Sanctum (60 Levels)

Switch freely between **Season 1** and **Season 2** from the title screen, the level map, or the pause menu. Season 2 keeps its own independent progress, medals, ranks, and best times while preserving Season 1 saves intact.

### Four Progressive Realms (Beginner → Master)
1. **The Sky Sanctum** (Levels 1–15) — Introductory & foundational co-op: elemental switches, steam springs, angled crate launches, and dual-lock doors.
2. **The Clockwork Foundry** (Levels 16–30) — Intermediate mechanical puzzles: reversible conveyor belts, trapdoor bridges, crate logistics, and pulley timing.
3. **The Prism Observatory** (Levels 31–45) — Advanced multi-layer relays: hard-light & elemental bridges, light beams, frost pools, portals, and dual-lock synchronization.
4. **The Eclipse Citadel** (Levels 46–60) — Master trials: fairies, dark chambers, crumbling spires, and full multi-mechanic gauntlets culminating in **60 · Celestial Confluence**.

### Season 2 Cooperative Mechanics
- **Elemental Switches**: pressure plates, levers, and runes tuned exclusively to Fire Jay or Water Jac (marked with glowing flame or droplet sigils).
- **Dual-Lock Gates (`A&B` / `A&B|L`)**: gates and bridges requiring both heroes (or a crate + partner) to hold linked switches together, indicated by twin status orbs.
- **Steam Springs**: brass steam vents that launch heroes and crates upward or across gaps in parabolic arcs; some only arm while a partner powers them.
- **Hard-Light & Elemental Bridges**: shimmering retracting walkways, trapdoors, and element-filtered bridges (solid for Fire, Water, or both).
- **Reversible Conveyor Belts**: geared stone tracks that carry heroes and crates and reverse direction when their linked switch is triggered.

### Season 2 Artwork & Verification
Season 2 has an illustrated realm map with per-level ranks, medals, and times. The four realms use different terrain materials and lanterns alongside their original painted backgrounds. The generated campaign map and texture atlas are documented in `assets/PROMPTS.md`.

Run the pure-Node physics verifier (no Playwright required) to simulate all 60 Season 2 levels end-to-end (every crystal collected, zero deaths, under par):

```text
node qa-season2.cjs
node qa-season2.cjs 1-15
node qa-season2.cjs 60
```

With Playwright and Edge available, run `node qa-season2-visual.cjs` to check both game entry points, the four realm pickers, all 60 renders, and the phone layout. Pass a folder path to save preview screenshots.

## Visual edition
Generated forest-temple artwork now appears in gameplay, the title screen and the level map.
The illustrated hero panel introduces Water Jac and Fire Jay. Gameplay retains the articulated
characters, with running, jumping, blinking and squash/stretch animation, plus new elemental
trails, drifting mist and ambient motes. New ambient motion respects reduced-motion settings.
The original save key and level physics are preserved so existing progress continues to work.

`render-plus.js` paints what every season and mode shares. Season 1 now moves through ten temple looks
(forest, cinder, crystal, wind, elements, light, frost, fairy, dark and the grand finale), all graded in
code from one painting. Pools are continuous bodies with one surface, masonry is joined, lifts show their
route, and the heroes lean, push, worry, cheer and look for each other. Still scenery is flattened into a
single image per room, so a frame costs one blit plus whatever moves.

Two options live in `Settings`: `shapes` adds flame, drop and cross marks to crystals, exits, pools and
element-only devices for players who cannot rely on colour, and `quality` is `auto`, `high` or `low`
(`auto` lowers pixel density, then ambient light, when frames run long).

Artwork and generation prompts are documented in `assets/PROMPTS.md`.
`title-preview.png` and `game-preview.png` show the verified desktop layout.
Run `node visual-check.cjs` with Playwright available and Microsoft Edge installed to check
asset loading, movement, solo swapping, pause, all level renders and reduced-motion rendering.

## GitHub upload

Create a repository named `waterfire`, then from this folder run:

```text
git init
git add .
git commit -m "Create Water Jac and Fire Jay game"
git branch -M main
git remote add origin https://github.com/<your-account>/waterfire.git
git push -u origin main
```

## Controls and layout audit

Jump taps are buffered until the next physics tick, with consistent movement across 30–240 FPS.
Short taps make smaller jumps; a brief coyote window makes ledge jumps forgiving.
Holding pause/swap keys triggers once. Losing focus automatically pauses and clears input.
Touch controls retain finger-sized targets and pointer capture; phone menus use a readable
portrait layout. Crates float in all pools. Moving platforms stop when a rider would be pinned
inside a wall. Diagonal ferries carry both heroes and crates without pushing their own riders off.
The map uses five rows on desktop and a scrollable grid on phones.
Existing finale awards migrate from level 14 to level 19 once, preserving progress.

With Playwright and Edge available, run:

```text
node sync-entry.cjs
node physics-check.cjs
node visual-check.cjs
node layout-check.cjs
node qa-bonus-levels.cjs
```

These cover all 60 map structures, safe idle spawns and rendering, focused movement and
hazard scenarios, save migration, keyboard selection, and simultaneous touch move/jump.
The bonus completion check (`qa-bonus-levels.cjs`, routes in `qa-bonus-routes.js`) plays
levels 20–60 through the shipped browser physics, collecting every crystal (including the
white one) and reaching both exits without deaths, under par time. `node qa-bonus-levels.cjs 27`
runs a single chamber. The checks use Microsoft Edge; set `PW_CHROMIUM=/path/to/chrome`
to run them with another Chromium build.

## Controls
- Fire Jay: ← → move, ↑ jump — walks through lava, dies in water
- Water Jac: A D move, W jump — swims through water, dies in lava
- Green goo kills both. R restart · P/Esc pause · M mute · Shift/Tab swap hero in Solo mode
- Fairies (levels 50+): drag a fairy with the mouse or a finger, or steer it with I J K L; U switches fairy
- H or the HUD's ? button toggles connections between switches and their platforms.

## Replay challenges and feedback
Each level now saves three independent medals: collect every crystal, finish without dying,
and beat the level's par time. Earn them across separate runs; previously earned medals stay
on the map. The HUD shows your current clean-run status, par and saved best time.
Crystal pickups show floating feedback, alternating between heroes celebrates teamwork,
and completing each hero's crystal collection lights up their exit. Occupied exits tell
the other player that their friend is waiting. These are optional goals: both heroes can
still finish a level without collecting every crystal.
In the bonus chambers the white crystal is the exception: the doors stay sealed until one
of the heroes takes it. When the bonus chambers were rebuilt as hard levels, saved times,
ranks and medals for levels 20–39 were cleared once (unlocks are kept), because they
described the old rooms.

The second visual pass adds articulated chibi heroes with fluid crests, swaying foliage,
glowing flowers, exit energy rings and the optional animated switch connections.

## Mechanics
Elemental pools, red/blue gems, walk-through levers, hold-buttons, elevators & gates,
auto-cycling ferries, pushable crates (they float in any pool and can hold buttons),
counterweight plates (weight on A sinks A and lifts B), paired exit doors.

Bonus-chamber mechanics (levels 20–39), several borrowed from the original temples:
- **Runes** (timer switches): touching one powers its gate, lift or fan for a few seconds;
  the charge drains no matter what, and a rune-driven lift falls back when it dies.
- **Crumbling stone**: gives way 0.4 s after a hero or crate stops on it and rebuilds 3.2 s
  later. It remembers weight, so the second hero cannot follow the first straight across.
- **Ice** (Ice Temple): Fire Jay skates — fast, long jumps, hard to stop — while Water Jac
  trudges at half speed.
- **Fans** (Wind Temple): updrafts that lift heroes and crates; some only blow while a partner
  holds the switch.
- **Crystal portals** (Crystal Temple): linked pairs that carry heroes and crates both ways —
  often the only way to get a crate onto a button nobody can reach.
- **White crystal**: either hero can take it, and the doors stay sealed until someone does.

Temple mechanics for levels 40–60, from the newer games:
- **Light beams** (Light Temple): lanterns fire beams that mirrors bounce into light crystals, which
  open gates and move lifts. Levers, buttons and runes swing mirrors; mirror crates can be pushed
  into the beam; plain crates and gates block it. Some rooms are shut *while* lit.
- **Freezing pools** (Ice Temple): water that freezes into walkable ice while its switch or crystal is
  powered and melts the instant it isn't. It will not freeze around a swimmer or a crate.
- **Fairies and fairy rings** (Fairy Tales): fairies fly through walls and power whatever their ring
  drives while they hover in it. Plan where the fairy is needed next — it takes time to fly there.
- **Dark rooms** (Fairy Tales dark levels): only the light around the heroes, fairies, doors, lava,
  beams and runes shows the way. Send the fairy ahead as a lantern.
Rank A = all gems + under par, B = one of the two, C = finished. Progress saved in localStorage.

## Levels
1 First Steps · 2 Crate Expectations · 3 Goo Gully · 4 The Shaft · 5 Counterweight
6 Bridge of Goo · 7 Twin Towers · 8 River Crossing · 9 Crate Tower · 10 Curtain Call
11 Crate Ferry · 12 Gatekeepers · 13 Split Shaft · 14 Tidal Pools · 15 Lava Falls
16 Ferry Relay · 17 Crate Lift · 18 Double Cross · 19 The Final Chamber

Bonus chambers — hard mode. Full-screen, multi-tier levels with 12–14 crystals each and a
white crystal guarding the doors; par times rise from 65 s to 140 s.
- Forest & Cinder: 20 Cinder Steps · 21 Rune of Haste · 22 Borrowed Time · 23 Brittle Crossing · 24 Two Clocks
- Ice & Crystal: 25 Cargo Clock · 26 Elemental Divide · 27 Collapsing Spiral · 28 Counterweight Clock · 29 Sluice Relay
- Wind & Mirror: 30 Mirror Mechanism · 31 The Vault · 32 Contrary Orders · 33 Sluiceworks · 34 Pendulum Gauntlet
- The Elements: 35 Drowned Switches · 36 The Broken Crown · 37 Crate Escalator · 38 High Road, Low Road · 39 Confluence

The newer temples — harder again, 14–16 crystals each; par rises from 135 s to 200 s.
- The Light Temple: 40 First Light · 41 Prism Relay · 42 Mirror Crate · 43 Eclipse · 44 Sun Clock
- The Frost Temple: 45 Thin Ice · 46 Freeze Frame · 47 Cold Light · 48 Glacier Lift · 49 Whiteout
- The Fairy Grove: 50 Fairy Ring · 51 Two Wings · 52 Will-o'-the-Wisp · 53 Enchanted Loom · 54 Midsummer
- The Dark Temple: 55 Lights Out · 56 Lantern Bearers · 57 Night Ferry · 58 Moonless Maze · 59 The Hollow Crown
- 60 The Grand Temple — the finale, one stage per temple under a dusk sky

Completing the previous finale automatically unlocks the next new chamber. Existing
level numbers, ranks, medals and best times are preserved.

Curtains: a vertical column of lava/water tiles (a tile with the same liquid above it) renders as a
falling curtain — only the matching hero can walk through it.

## Editing levels
Levels live in the `LEVELS` array inside the file: a 32×20 ASCII map
(`#` stone, `x` crumbling stone, `i` ice, `L` lava, `~` water, `G` goo, `F/W` spawns,
`f/w` doors, `r/b` gems, `*` white crystal) plus an `ents` list
(plat / lever / button / timer / fan / portal / box / pulley / emitter / mirror / sensor / frost /
fairy / ring), and an optional `dark` level setting. See the legend comment above the array.

## License

[MIT](LICENSE). The libraries in `vendor/` keep their own licences, listed in [vendor/LICENSES.txt](vendor/LICENSES.txt).
