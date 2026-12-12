# Season 3 | Cooperative progression and replay evidence

Compared with `155c7b5`, 39 of 60 rooms have a changed layout or mechanism. The 60 names, indices, four realms, save keys and par times stay intact. The campaign takes the hand-off pattern of Season 1 (The Shaft, Gatekeepers, Ferry Relay, Prism Relay) into its own gravity, cannon and fairy puzzles.

## What the player learns

- **1-10:** Read the matching colors, try a current, flip gravity and collect a first required white shard. In 9, Fire now finishes at the top rather than backtracking across the room.
- **11-20:** Learn who must wait on a plate, then how a lever or the crate can take over. The room after a realm finale introduces a simpler version of the next trick.
- **21-30:** Combine two controls to launch cargo or a partner. Transfer a hold from a plate to a ceiling switch. In 29, approach a lever from one side, then jump over it to avoid reversing it.
- **31-40:** Work on separate paths. In 37 the heroes alternate opening the ceiling lanes. In 38, change from a light bridge to a ferry without losing the rider.
- **41-50:** Carry a temporary hold through a second stage. In 43, one hero must board before the other calls the ferry; they then trade jobs. In 50, deliberately remove the first bridge to reach the lower switch.
- **51-60:** Change fairy targets without abandoning a teammate. The twin roof spans in 52, opposite-wing spring rescue in 57 and two-sided crown in 60 each require a different order.

## Measured change

Each pair is **before / now**. Time is the median of ten scripted all-crystal solutions (seconds rounded to tenths per room). A plate is a character-specific pressure button, not a lever or anonymous crate switch. An elevated exit means at least one door above floor row 18. White shards gate completion, unlike optional colored gems.

| Rooms | Median (s) | Role plates | White shards | Rooms with elevated exit |
|---|---:|---:|---:|---:|
| 1-10 | 9.55 / 9.70 | 1 / 2 | 2 / 2 | 0 / 1 |
| 11-20 | 12.60 / 12.60 | 2 / 6 | 11 / 14 | 1 / 1 |
| 21-30 | 14.80 / 15.25 | 1 / 6 | 16 / 19 | 2 / 3 |
| 31-40 | 15.45 / 15.65 | 3 / 9 | 19 / 20 | 6 / 7 |
| 41-50 | 15.65 / 18.05 | 5 / 11 | 20 / 26 | 4 / 7 |
| 51-60 | 21.95 / 23.85 | 8 / 24 | 22 / 30 | 6 / 9 |
| **Total** | | **20 / 58** | **90 / 111** | **19 / 28** |

By 15-room realm, the same medians changed from 11.2 / 14.0 / 15.5 / 20.5s to 11.2 / 14.0 / 16.3 / 23.1s. The largest late dips were 43 (8.5 to 23.8s) and 52 (8.4 to 23.1s). A solution can become faster when it removes a walk or synchronizes an assist. These are known routes, not optimal times, a strict level-by-level ramp, or observations of children playing.

## Regression checks

- `node qa-season3.cjs`: replay each room in the game physics at 120 Hz. Every route checks all crystals, both matching exits, no deaths and original par. The 133 interlock assertions also probe wrong pilots, absent power inputs, reset behavior and an unattended cargo stop.
- `node qa-season3.cjs --delayed`: wait six simulated seconds first. Before the idle fixes, this exposed involuntary updrafts in 22 and 45 and a crate rolling off its belt in 51. All 60 now pass both starts. The verifier also checks for movement without controls at spawn.
- `node qa-season3.cjs --solo --delayed`: one set of arrows, sequential door moves, quarter-second handoff pauses using the real Shift handler, and one fairy drag at a time. The first replay caught a gate lifting Fire off the support plate in 46. The gate now stays down while the helper holds the plate in both 46 and 54. All 60 pass.
- Browser smoke: local `index.html`, Season 3 title, Solo map and first launch, then programmatic level starts in Chrome at 1366x768 and 390x844. All 60 passed with two-control playback and separately with one set of scripted arrows, synthetic Shift events and canvas-pointer fairy drags. This tests the loaded game and logical routing, not physical touch accuracy, online latency or human timing.

## Room-by-room audit

| # | Room | Design note | White | Before (s) | Now (s) |
|---:|---|---|---:|---:|---:|
| 1 | Tidal Drift | Teach the lagoon lever and current; no white objective. | 0 | 7.6 | 7.6 |
| 2 | Coral Forcefield | Teach matching forcefields; colored-gem detours remain optional. | 0 | 11.2 | 11.2 |
| 3 | Sun & Moon Reef | Teach two phase states on a permanent central pier. | 0 | 13.1 | 13.1 |
| 4 | Reef Cannon | Teach a single water-enabled cannon crossing. | 0 | 7.4 | 7.4 |
| 5 | Upside-Down Tide | Teach gravity reversal and visible ceiling return. | 0 | 9.2 | 9.2 |
| 6 | Cargo Current | Fire starts the current before the crate moves. Water no longer spawns on a live spring. | 0 | 7.8 | 9.5 |
| 7 | Amber Vault | Let players apply a crate and a spring before adding seals. | 0 | 14.9 | 14.9 |
| 8 | Twin Cannons | Mark the cannon landing with the first required shard. | 1 | 9.9 | 9.9 |
| 9 | Phase Ladder | Split the exits. Fire unlocks the final step for Water instead of climbing back down and crossing the floor. | 0 | 21.5 | 13.4 |
| 10 | Ceiling Delivery | Water powers the gravity pad; the crate takes over once it lands on the ceiling switch. | 1 | 8.6 | 8.7 |
| 11 | Riptide Relay | Make the jet-stream balcony part of the actual finish. | 1 | 13.4 | 13.4 |
| 12 | Cannonball Crate | Require a shard along the crate-powered bridge. | 1 | 11.8 | 11.8 |
| 13 | Tidal Flip | Require the inverted passage rather than a floor-only clear. | 1 | 9.8 | 9.8 |
| 14 | Sunken Sluice | Fire sets the valve and holds the central plate until Water turns on the far lift. | 1 | 16.2 | 16.7 |
| 15 | Abyssal Arch | Take the reef and mid-level seals before the crown. Both heroes start clear of the updraft. | 3 | 22.3 | 22.8 |
| 16 | Thermal Draft | Fire powers the jet from the lava. Water opens the return field after crossing. | 1 | 7.7 | 7.7 |
| 17 | Obsidian Cannon | Water powers both launchers, so Fire cannot take a blind first shot. | 1 | 8.0 | 8.0 |
| 18 | Basalt Phase | The second span needs both rune and plate, or the permanent lever under the lake. | 1 | 10.3 | 10.4 |
| 19 | Magma Shield | Place a second mandatory seal on the far balcony of the crate bridge. | 2 | 16.6 | 16.6 |
| 20 | Volcanic Inversion | Water holds the low door plate after inverting. Fire takes the first portal ceiling exit. | 2 | 14.0 | 14.0 |
| 21 | Ash Conveyor | The belt parks the crate at a stop until Fire holds the plate and Water pulls the lever. | 1 | 13.6 | 12.7 |
| 22 | Caldera Crossfire | Fire starts both currents from the lava. Water keeps them on for Fire. No unattended lift at spawn. | 1 | 16.1 | 16.1 |
| 23 | Pyro Launch | Fire powers the other launcher from the opposite tower. Water completes a high return bridge. | 3 | 13.9 | 11.9 |
| 24 | Upside-Down Crate | Use the crate to build a bridge, then change phase only once Water is on the upper pier. | 2 | 19.8 | 19.8 |
| 25 | Smelter Phase | Mark the smelter phase path with a compulsory shard. | 1 | 14.5 | 14.5 |
| 26 | Thermal Vault | Fire stays by the exit to power the last spring. Water aims left to a high door. | 2 | 12.7 | 14.0 |
| 27 | Obsidian Lock | Fire holds the first ceiling field. Water opens both fields for the return crossing. | 2 | 10.1 | 10.1 |
| 28 | Ember Slingshot | Pair complementary fields, directed levers and upper exits. | 2 | 17.4 | 17.4 |
| 29 | Lava Labyrinth | Ground the levers on their landings. Walk left through the low switch, then jump over it on the way out. | 2 | 15.1 | 16.0 |
| 30 | Caldera Crown | Water must hold the middle plate after the ceiling lever to arm the final launcher. | 3 | 19.9 | 22.6 |
| 31 | Zero-G Atrium | Combine zero gravity with a partner-operated high exit. | 2 | 15.5 | 15.5 |
| 32 | Inverted Portal | Water holds the balcony. Fire jumps left over the portal to cross the high bridge. | 3 | 13.5 | 14.9 |
| 33 | Gravity Bridge | Coordinate the native gravity bridge, then a partner-operated two-state exit. | 2 | 15.8 | 15.8 |
| 34 | Ceiling Mirror | Follow the ceiling mirror with a two-hero upper field lock. | 2 | 19.2 | 19.2 |
| 35 | Phase Gravity | Water activates the spring and restores the Moon span for Fire after the phase changes back. | 2 | 16.1 | 17.0 |
| 36 | Spire Slingshot | Water starts the launcher. Fire reaches the first lever to keep it powered for Water. | 2 | 14.1 | 14.5 |
| 37 | Twin Ceilings | Stagger the ceiling lanes. Water holds each plate while Fire opens the next route with a lever. | 2 | 10.5 | 10.6 |
| 38 | Cryo Current | After the frozen lake, Water boards the ferry and Fire steers it using the phase lever. | 2 | 14.1 | 15.0 |
| 39 | Orbital Relay | Water starts the orbital track. Fire latches it on from the opposite end. | 1 | 15.4 | 15.8 |
| 40 | Anti-G Cargo | Follow the cargo puzzle with two complementary field crossings upstairs. | 2 | 21.4 | 21.4 |
| 41 | Prism Forcefield | Redirect the beam and hold the middle post. Water crosses the second span and unlocks it for Fire. | 2 | 16.2 | 16.3 |
| 42 | Pendulum Spire | Time the pulley climb. Switch support plates only after the inverted traveler reaches the ceiling shard. | 3 | 15.8 | 17.2 |
| 43 | Chromatic Phase | Follow the timer and cannon relay with two ferry crossings. The second pilot calls the ferry back. | 3 | 8.5 | 23.8 |
| 44 | Weightless Vault | Exchange holds between the ceiling and the ice, then power the draft to the roof. | 3 | 13.4 | 18.9 |
| 45 | Spire Zenith | The mirror crate must power the updraft and freeze the moat. Fire can wait safely at spawn. | 3 | 24.1 | 24.1 |
| 46 | Starlight Current | The door plate keeps the gate down as the fairy moves. Fire can safely stay parked while Water crosses. | 2 | 15.5 | 15.5 |
| 47 | Nebula Phase | Water unlocks the second phase span. Move the fairy from the center to the exit after crossing. | 2 | 15.4 | 15.4 |
| 48 | Void Cannon | Move the fairy between two rings after inversion. The partner keeps the floor plate pressed. | 3 | 17.5 | 19.5 |
| 49 | Astral Inversion | Open complementary fields upstairs, with a fairy-controlled bridge between them. | 2 | 25.1 | 25.1 |
| 50 | Star-Gate Barrier | Drop Fire onto the lower tier by moving the fairy off the high bridge. Pull left, then jump over the lever. | 3 | 11.7 | 16.1 |
| 51 | Cosmic Conveyor | Hold the cargo gate with Fire and a fairy. A waiting crate no longer rolls off the belt. | 2 | 21.5 | 21.0 |
| 52 | Twin Starlights | Retarget both fairies after the launches, then take turns holding the two roof spans. | 3 | 8.4 | 23.1 |
| 53 | Event Horizon | Hold at the ceiling shard while changing both the supporting plate and fairy ring. | 3 | 20.5 | 23.8 |
| 54 | Aurora Beams | Freeze the pool, then light the roof span. Keep the gate down beneath Fire through the fairy transfer. | 2 | 22.4 | 22.4 |
| 55 | Gravity Cannonball | Combine the cargo route with two element-specific fields and a fairy span. | 2 | 27.0 | 27.0 |
| 56 | Eclipse Drift | Reverse the jet, then swap the hero roles from 53 and transfer both supports in the dark. | 3 | 22.5 | 26.5 |
| 57 | Polarized Nexus | Opposite wings power each other. Trade launches, spring assists and the final roof crossing. | 3 | 15.3 | 23.9 |
| 58 | Chrono Spire | Water pauses on the timed ceiling route. Fire reaches the door plate to let Water take the other wing. | 4 | 19.6 | 17.4 |
| 59 | The Astral Gate | Fire must hold the middle belay while Water takes the final cannon. | 3 | 26.4 | 26.4 |
| 60 | Odyssey Finale | Use the left crown, regroup, then swap both the middle plate and the fairy to reach the opposite high door. | 5 | 34.3 | 37.8 |
