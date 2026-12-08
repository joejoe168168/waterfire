# Season 3: difficulty audit and replay evidence

Campaign numbering, the 60 names, both hero roles, existing save keys and all par times are unchanged. Baseline: local revision `718429f`. Verification: `node qa-season3.cjs`, using the same physics and controls as the game. Each recorded full route collects every white and colored crystal, reaches both matching doors and incurs zero deaths.

## What changed

Season 1 teaches one mechanic and then assigns one hero a dependency the other cannot solve alone (for example The Shaft, Ferry Relay, Prism Relay and Whiteout). Season 3 now uses that shape with its own gravity, phase, element-field, cannon and fairy mechanics. The starting rooms stay forgiving; some later rooms are intentional recovery beats, not a strict per-level stopwatch ladder.

White shards are mandatory gates, not an increase in score gems. The baseline required one on only six of sixty levels. The upper galleries have permanent waiting piers, visible controls, and parked support roles compatible with alternating heroes. A missed crossing can typically be retried from the portal; other native hazards still behave as before.

| Levels | Median before | Median after | Rooms with mandatory shards | Shards total | Rooms with non-ground exits |
|---|---:|---:|---:|---:|---:|
| 1–15 | 11.2s | 11.2s | 7/15 | 7 | 0 |
| 16–30 | 13.6s | 14.0s | 15/15 | 22 | 3 |
| 31–45 | 11.0s | 15.5s | 15/15 | 29 | 7 |
| 46–60 | 14.3s | 20.5s | 15/15 | 32 | 9 |

18 new split-height or high-exit relay rooms; late fairy variants need both a hero and a fairy. Levels 22, 43 and 52 have bespoke native-course handoffs rather than obstructing their flight paths. The finale adds a partner-held belay and a fairy-controlled crest, not a stricter timer.

## All 60 rooms

Times are deterministic replay seconds for a known, all-crystals solution, not minimum solve times or observations of children. A shard on the existing optimal route can make a floor-level shortcut invalid without lengthening this replay. The interlock tests independently exercise missing-helper cases. People may find alternate solutions. The next tuning signal is first-attempt completion and retries from a real child/parent pair, particularly at levels 9, 25, 44 and 60.

| Lvl | Room | Change or decision | White shards | Before → after |
|---:|---|---|---:|---:|
| 1 | Tidal Drift | Teach the lagoon lever and current; no white objective. | 0 | 7.6 → 7.6s |
| 2 | Coral Forcefield | Teach matching forcefields; colored-gem detours remain optional. | 0 | 11.2 → 11.2s |
| 3 | Sun & Moon Reef | Teach two phase states on a permanent central pier. | 0 | 13.1 → 13.1s |
| 4 | Reef Cannon | Teach a single water-enabled cannon crossing. | 0 | 7.4 → 7.4s |
| 5 | Upside-Down Tide | Teach gravity reversal and visible ceiling return. | 0 | 9.2 → 9.2s |
| 6 | Cargo Current | First safe cargo/current exercise; no extra exit objective. | 0 | 7.8 → 7.8s |
| 7 | Amber Vault | Let players apply a crate and a spring before adding seals. | 0 | 14.9 → 14.9s |
| 8 | Twin Cannons | Mark the cannon landing with the first required shard. | 1 | 9.9 → 9.9s |
| 9 | Phase Ladder | Optional color-gem staircase remains an early advanced challenge. | 0 | 21.5 → 21.5s |
| 10 | Ceiling Delivery | Place a required shard along the raised cargo route. | 1 | 8.6 → 8.6s |
| 11 | Riptide Relay | Make the jet-stream balcony part of the actual finish. | 1 | 13.4 → 13.4s |
| 12 | Cannonball Crate | Require a shard along the crate-powered bridge. | 1 | 11.8 → 11.8s |
| 13 | Tidal Flip | Require the inverted passage rather than a floor-only clear. | 1 | 9.8 → 9.8s |
| 14 | Sunken Sluice | Require the middle ledge in the two-lever sluice. | 1 | 16.2 → 16.2s |
| 15 | Abyssal Arch | Keep the original multistage reef crown as a first mastery test. | 1 | 22.3 → 22.3s |
| 16 | Thermal Draft | Trace the thermal crossing with a single white shard. | 1 | 7.7 → 7.7s |
| 17 | Obsidian Cannon | Place the single objective on the cannon arc. | 1 | 8.0 → 8.0s |
| 18 | Basalt Phase | Require the timed phase span rather than just the end doors. | 1 | 10.3 → 10.3s |
| 19 | Magma Shield | Place the seal on the high forcefield route. | 1 | 16.6 → 16.6s |
| 20 | Volcanic Inversion | Use the lower partner plate to power the new ceiling exit. | 2 | 8.8 → 14.0s |
| 21 | Ash Conveyor | Trace the crate-enabled crossing with its first compulsory shard. | 1 | 13.6 → 13.6s |
| 22 | Caldera Crossfire | Repair the wind direction; plate first, far latch second. Move gems into the corrected flight path. | 1 | 39.7 → 16.1s |
| 23 | Pyro Launch | Visit both elevated launch destinations, not just the floor. | 2 | 13.9 → 13.9s |
| 24 | Upside-Down Crate | Support the upper hero by changing phase at the stable middle pier. | 2 | 14.1 → 19.8s |
| 25 | Smelter Phase | Mark the smelter phase path with a compulsory shard. | 1 | 14.5 → 14.5s |
| 26 | Thermal Vault | Confirm the cargo bridge is traversed. | 1 | 12.7 → 12.7s |
| 27 | Obsidian Lock | Require a ceiling visit between the two native lever paths. | 1 | 10.1 → 10.1s |
| 28 | Ember Slingshot | Pair complementary fields, directed levers and upper exits. | 2 | 8.2 → 17.4s |
| 29 | Lava Labyrinth | Collect an upper and middle objective on the portal route. | 2 | 15.1 → 15.1s |
| 30 | Caldera Crown | Collect the crown and both approach seals before regrouping. | 3 | 19.9 → 19.9s |
| 31 | Zero-G Atrium | Combine zero gravity with a partner-operated high exit. | 2 | 10.6 → 15.5s |
| 32 | Inverted Portal | Use the lower and upper parts of the inversion route. | 2 | 13.5 → 13.5s |
| 33 | Gravity Bridge | Coordinate the native gravity bridge, then a partner-operated two-state exit. | 2 | 9.6 → 15.8s |
| 34 | Ceiling Mirror | Follow the ceiling mirror with a two-hero upper field lock. | 2 | 10.1 → 19.2s |
| 35 | Phase Gravity | Require the upper phase and lower inverted paths. | 2 | 16.1 → 16.1s |
| 36 | Spire Slingshot | Combine the slingshot with the other hero powering the upper gravity pad. | 2 | 8.8 → 14.1s |
| 37 | Twin Ceilings | Cover both ceiling lanes. | 2 | 10.5 → 10.5s |
| 38 | Cryo Current | Use the cryo route, then time the phase change from a permanent perch. | 2 | 8.4 → 14.1s |
| 39 | Orbital Relay | Mark the orbital trajectory; this short room is a recovery beat. | 1 | 15.4 → 15.4s |
| 40 | Anti-G Cargo | Follow the cargo puzzle with two complementary field crossings upstairs. | 2 | 12.3 → 21.4s |
| 41 | Prism Forcefield | Require both elevated ends of the prism room. | 2 | 16.2 → 16.2s |
| 42 | Pendulum Spire | Pair the pendulum traversal with a partner-powered ceiling exit. | 2 | 11.0 → 15.8s |
| 43 | Chromatic Phase | Keep the cannon arc clear: far plate takes over from the starting hero while the timer runs. | 1 | 8.4 → 8.5s |
| 44 | Weightless Vault | Visit the ceiling and the frozen route. | 2 | 13.4 → 13.4s |
| 45 | Spire Zenith | Require both approach shards in addition to the existing crown. | 3 | 24.1 → 24.1s |
| 46 | Starlight Current | Introduce fairy retargeting while a partner holds the lower plate. | 2 | 9.3 → 15.5s |
| 47 | Nebula Phase | Require seals on both sides of the existing phase sequence. | 2 | 15.4 → 15.4s |
| 48 | Void Cannon | Unlock the portal ceiling route with both a fairy and the parked partner. | 2 | 10.0 → 17.5s |
| 49 | Astral Inversion | Open complementary fields upstairs, with a fairy-controlled bridge between them. | 2 | 13.0 → 25.1s |
| 50 | Star-Gate Barrier | Require both sides of the portal/field crossing. | 2 | 11.7 → 11.7s |
| 51 | Cosmic Conveyor | Add a fairy-operated phase handoff to the cargo bridge. | 2 | 13.6 → 21.5s |
| 52 | Twin Starlights | Water supports the outbound cannon; Fire and the repositioned return fairy support the return shot. | 1 | 7.2 → 8.4s |
| 53 | Event Horizon | Operate the exit-side gravity route with both a partner plate and a fairy. | 2 | 13.1 → 20.5s |
| 54 | Aurora Beams | Combine mirror/frost, a parked partner and a mid-span fairy handoff. | 2 | 14.3 → 22.4s |
| 55 | Gravity Cannonball | Combine the cargo route with two element-specific fields and a fairy span. | 2 | 17.4 → 27.0s |
| 56 | Eclipse Drift | Combine portal gravity, the parked partner and a correctly placed fairy. | 2 | 15.6 → 22.5s |
| 57 | Polarized Nexus | Use the corresponding high shard in each separate hero chamber. | 2 | 15.3 → 15.3s |
| 58 | Chrono Spire | Require the center timing path as well as the crown. | 2 | 19.6 → 19.6s |
| 59 | The Astral Gate | Fire must hold the middle belay while Water takes the final cannon. | 3 | 26.2 → 26.4s |
| 60 | Odyssey Finale | Water holds the center; the second fairy changes from launch to return to crest while Fire collects the far-left final shard. | 4 | 23.8 → 34.3s |
