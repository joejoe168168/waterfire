# Season 2 difficulty audit

Based on the 60 authored stages at 718429f. Level numbers, realm boundaries and save keys are unchanged. Times are deterministic, all-crystal cooperative reference replays, not estimates of how long children will take. Colored gems are optional in normal play; **every white seal is required to open either door**. Par affects the time star, never access to the next level.

| Realm | Median reference clear before → now | Median mandatory seals before → now |
|---|---:|---:|
| Sky Sanctum 1–15 | 13.6s → 13.2s | 0 → 0 |
| Clockwork Foundry 16–30 | 21.1s → 21.1s | 0 → 1 |
| Prism Observatory 31–45 | 18.4s → 22.5s | 0 → 2 |
| Eclipse Citadel 46–60 | 27.2s → 27.2s | 0 → 3 |

Previously only 16 rooms gated their exits on a white seal, at most one per room. Now 48 rooms use seals and 16 have revised device logic. A short room can remain a breather: increases are by realm rather than insisting on a slower clear in every consecutive stage. The main pacing reference from Season 1 was its split routes, partner-operated gates, and reuse of a taught device in a later combination. No Season 1 data changed.

The timed star uses hand-authored fixed pars calibrated against the reference run: around 3× the clean run plus a learning allowance early, easing toward about 1.8× plus an allowance late. No timeout was added. The next useful tuning evidence is first-time players’ wrong turns, retries, solo-switch comfort and mobile finger reach; a reference bot cannot measure these.

| # | Stage | Before → now (seconds) | Current par | Required white seals | Main beat / reason retained |
|---:|---|---:|---:|---:|---|
| 1 | Skyward Steps | 13.6 → 8.0 | 35 | 0 | Dry two-lift exchange; Water starts on the lift. |
| 2 | Twin Altars | 10.8 → 10.8 | 45 | 0 | Safe two-altar practice. |
| 3 | Steam Launch | 13.9 → 13.9 | 50 | 0 | Independent launches, then meet on the summit. |
| 4 | Lightspan | 9.0 → 9.0 | 35 | 0 | One holds a bridge, the other latches it. |
| 5 | Beltway | 13.2 → 13.2 | 50 | 0 | Deliver the first belt crate. |
| 6 | Bouncing Cargo | 17.7 → 17.7 | 60 | 0 | Launch a crate, then use it as a weight. |
| 7 | Elemental Veil | 10.2 → 10.2 | 40 | 0 | Colored lanes teach opposite-role gates. |
| 8 | Sanctum Gate | 22.0 → 22.0 | 75 | 1 | First white seal on west balcony. |
| 9 | Spring Relay | 13.1 → 13.1 | 50 | 0 | Alternate the partner-controlled springs. |
| 10 | Reverse Cargo | 25.5 → 25.5 | 80 | 0 | Reverse a belt to deliver a crate. |
| 11 | Shatter Span | 9.0 → 9.0 | 35 | 0 | Middle island allows Water to hold while Fire latches the last span. |
| 12 | Weight of Gold | 15.1 → 15.1 | 50 | 1 | Mandatory seal on the spring-deck branch. |
| 13 | Curtain Leap | 11.5 → 11.5 | 40 | 0 | Route through both elemental curtains. |
| 14 | Skyline Ferry | 42.2 → 42.2 | 125 | 1 | Ferry and bridge to the west seal. |
| 15 | Cloudspire Arch | 25.8 → 25.8 | 80 | 1 | Cargo, partner pad and balcony seal. |
| 16 | Assembly Line | 44.5 → 41.2 | 120 | 0 | One logistics crate and a blue upper pad in place of two cargo runs. |
| 17 | Thermal Pistons | 25.0 → 25.0 | 75 | 1 | Timed lift plus mid-deck seal. |
| 18 | Pressure Valve | 26.0 → 26.0 | 80 | 1 | Pressure valve plus upper branch. |
| 19 | Crossfire Belts | 14.1 → 14.1 | 50 | 2 | Collect both lower-island seals; a sprint across the top no longer completes the room. |
| 20 | Piston Vault | 21.8 → 21.8 | 70 | 1 | Follow the high piston route for its seal. |
| 21 | The Brass Seal | 21.1 → 21.1 | 65 | 1 | First single summit-seal vault. |
| 22 | Foundry Floor | 21.1 → 21.1 | 65 | 1 | Air-column and upper-deck seal. |
| 23 | Portal Express | 18.0 → 18.0 | 55 | 1 | Portal cargo and upper portal seal. |
| 24 | Spring Portal | 19.3 → 19.3 | 60 | 1 | Spring-portal reinforcement. |
| 25 | Double Piston | 15.0 → 15.0 | 50 | 1 | Partner must hold or latch the upper spring. |
| 26 | Clockwork Cascade | 35.1 → 35.1 | 100 | 1 | Fan, bridge and ledge seal. |
| 27 | Smelter Split | 11.4 → 11.4 | 40 | 2 | Both separated wings now have a required seal. |
| 28 | Trapdoor Works | 18.9 → 18.9 | 55 | 1 | Moving cargo opens the seal route. |
| 29 | Overclocked | 30.1 → 30.1 | 85 | 2 | Summit plus upper balcony are mandatory. |
| 30 | The Grand Forge | 27.6 → 27.6 | 75 | 2 | A cargo relay and two upper objectives. |
| 31 | Hard Light | 5.0 → 8.1 | 30 | 2 | Prism bridge, Water latch and a separate Fire balcony. |
| 32 | Prism Conveyor | 27.6 → 27.6 | 75 | 2 | Conveyor and two locations above the floor. |
| 33 | Refraction Spring | 12.5 → 12.7 | 40 | 2 | Stage both heroes at opposite altars before either final spring will fire. |
| 34 | Twin Beams | 18.4 → 18.4 | 55 | 2 | Both mirror balconies are required. |
| 35 | Solar Switchboard | 30.8 → 30.8 | 80 | 2 | Lantern, cargo, summit and a second branch. |
| 36 | Mirror Drop | 17.7 → 17.7 | 50 | 2 | Mirror-trapdoor branches carry two seals. |
| 37 | Prism Portal | 18.1 → 22.5 | 60 | 3 | Water holds the exit latch; Fire returns over the mirror crate without shifting the beam. |
| 38 | Kaleidoscope | 29.9 → 29.9 | 80 | 2 | Steer the mirrors to claim two seals. |
| 39 | Glacier Launch | 17.7 → 17.7 | 50 | 2 | Upper spring listens to both ice-bridge levers. |
| 40 | Frost Bridge | 8.3 → 9.5 | 30 | 2 | Fire unlocks Water's rescue spring; Water unlocks Fire's rooftop jump. |
| 41 | Cold Conveyor | 27.2 → 27.2 | 70 | 2 | Cargo and two conveyor-deck targets. |
| 42 | Cryo Prism | 8.3 → 12.8 | 40 | 2 | Water relatches the far bank; Fire returns to the high west exit. |
| 43 | Shatterfrost | 30.5 → 30.5 | 75 | 2 | Timed bridge and the two high branches. |
| 44 | Permafrost Vault | 29.7 → 29.7 | 75 | 2 | Two frost channels, two branches. |
| 45 | Observatory Crown | 40.0 → 40.0 | 95 | 3 | Mirror conveyor and three required upper objectives. |
| 46 | Starlight Guide | 8.4 → 13.0 | 40 | 2 | Three wisp positions plus central Fire pad and Water latch. |
| 47 | Geyser Wisp | 22.5 → 22.5 | 55 | 3 | Opposite ledges and summit all count. |
| 48 | Belt Sprite | 23.6 → 23.6 | 60 | 3 | Route through lower and upper cargo lanes. |
| 49 | Twin Wisps | 31.3 → 31.3 | 75 | 3 | Both wisps, two balconies and summit. |
| 50 | Shadow Span | 10.6 → 13.1 | 35 | 2 | Swap wisp rings across diagonal lanes; both heroes need the safe midpoint. |
| 51 | Eclipse Beams | 27.2 → 27.2 | 65 | 3 | Aim the lantern and retrieve three separate lane seals. |
| 52 | Nocturne Relay | 25.5 → 25.5 | 60 | 3 | Dual launch and both portal branches. |
| 53 | Polarized | 29.3 → 29.3 | 70 | 3 | Element veils lead to three mandatory pickups. |
| 54 | Chrono Forge | 30.4 → 30.4 | 70 | 3 | Timer, cargo handoff and three branch seals. |
| 55 | Shattered Prism | 11.3 → 12.3 | 35 | 3 | Two ice banks, Fire's latch and Water's western underwater extraction. |
| 56 | Gravity Well | 30.7 → 30.7 | 70 | 3 | Fan/portal ascent, two balcony seals, then summit. |
| 57 | The Twin Citadel | 14.7 → 16.7 | 40 | 3 | Water opens a second launch for Fire above the western tower. |
| 58 | Umbra Engine | 41.3 → 44.3 | 95 | 3 | The Fire altar takes over the light so the wisp can power a different ring. |
| 59 | Ascension | 27.9 → 30.6 | 65 | 3 | The wisp no longer starts on its objective; low boarding then high portal/cargo relay. |
| 60 | Celestial Confluence | 31.8 → 40.4 | 85 | 4 | Unlock both altars, board the summit, then use the crown ring and two new high exits. |

## Reproduce

Run `node qa-season2.cjs` from the repository root. It executes the real game physics, safe-spawn checks and all 60 all-gem, both-exit, zero-death, under-par replays. The runner rejects missing routes, tests that the first of two seals does not prematurely unlock the doors, and removes one critical control in each of stages 31, 37, 50, 55, 59 and 60 to verify the normal solution is blocked. These negative checks do not prove the absence of every possible speedrun shortcut.
