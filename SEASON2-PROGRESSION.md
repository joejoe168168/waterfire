# Season 2: progression and replay checks

The original Season 1 rhythm was the reference: teach one move, combine it with a partner's switch, then ask both players to reuse it in a new order. In Season 2 the extra steps are mostly about routes, not shorter countdowns. The first ten lessons are intact; 44 rooms changed against `155c7b5`. Names, order and all 60 par times are unchanged. Existing save slots still describe the same rooms, though an old best time on a shorter layout is not directly comparable to a new run.

## Where the curve changed

The old reference route got quicker through levels 11-40. In particular, both partners repeated long crossings in 14 and 16 while 31 and 40 could end almost immediately. The new route gives the first partner a way to shorten the other's trip, then adds branches and return crossings in later rooms. Individual rooms still offer recovery after a harder puzzle.

| Levels | Median co-op seconds, before | Now | Mean distinct control IDs, before | Now |
|---|---:|---:|---:|---:|
| 1-10 | 13.2 | 13.2 | 1.9 | 1.9 |
| 11-20 | 23.4 | 20.7 | 2.6 | 2.9 |
| 21-30 | 20.2 | 21.8 | 1.8 | 3.3 |
| 31-40 | 18.1 | 22.0 | 3.2 | 4.6 |
| 41-50 | 25.4 | 28.0 | 3.2 | 4.8 |
| 51-60 | 29.9 | 30.5 | 4.4 | 7.1 |

Control IDs count distinct buttons, levers, sensors, timer runes and wisp-ring **signals** in a room. They are not a count of mandatory interactions. White seals really are compulsory: their median per 15-room realm went from 0/1/2/3 to 0/2/3/4. Colored gems stay optional.

## Reproduce the checks

Run `node qa-season2.cjs` for the full set or `node qa-season2.cjs 46-60` to focus on the last realm. The verifier drives the game's physics, checks all crystals, simultaneous matching exits, zero deaths and original par in both modes. In solo it forbids two simultaneous hero inputs and adds 200 ms of neutral input on each swap. In the full run, a further 41 replays each remove one named control and verify that the known solution no longer clears. These are not proofs against every possible alternative route. Wisp destinations are scripted, not a test of finger precision or online latency.

## Room-by-room decisions

Times below are seconds for a scripted all-crystals solution, **not** first-try human completion times or speedrun minima. Before is the old co-op replay. Seals are the current mandatory count. For human playtesting, try the partner launch in 19, the ice return in 40 and the ring handoffs in 57 and 60; look for unclear switch dependencies, especially on a phone.

| # | Room | Seals | Before | Co-op | Solo | Change or lesson retained |
|---:|---|---:|---:|---:|---:|---|
| 1 | Skyward Steps | 0 | 8.0 | 8.0 | 8.8 | Teach parking on a safe pad, then lifting the other hero. |
| 2 | Twin Altars | 0 | 10.8 | 10.8 | 11.4 | Run a two-part lock followed by an inside release. |
| 3 | Steam Launch | 0 | 13.9 | 13.9 | 14.5 | Teach launching before asking players to steer between ledges. |
| 4 | Lightspan | 0 | 9.0 | 9.0 | 9.4 | Demonstrate a held bridge and permanent far latch. |
| 5 | Beltway | 0 | 13.2 | 13.2 | 13.4 | Reverse a belt and let the crate do the travelling. |
| 6 | Bouncing Cargo | 0 | 17.7 | 17.7 | 17.9 | Launch cargo to a waiting partner. |
| 7 | Elemental Veil | 0 | 10.2 | 10.2 | 10.6 | Introduce matching elemental bridges. |
| 8 | Sanctum Gate | 1 | 22.0 | 22.0 | 22.6 | Teach the first compulsory side seal below the route. |
| 9 | Spring Relay | 0 | 13.1 | 13.1 | 13.7 | Stand on the correct switch to arm a partner's spring. |
| 10 | Reverse Cargo | 0 | 25.5 | 25.5 | 26.1 | Combine opposing belts to deliver the weight. |
| 11 | Shatter Span | 1 | 9.0 | 10.2 | 10.8 | Fire latches the last span so Water can launch back to a high seal. |
| 12 | Weight of Gold | 1 | 15.1 | 15.1 | 15.7 | Keep a distinct counterweight and cargo lesson. |
| 13 | Curtain Leap | 2 | 11.5 | 11.5 | 12.1 | Require both balcony excursions, not just the inside switches. |
| 14 | Skyline Ferry | 1 | 42.2 | 27.8 | 28.3 | Fire unlocks a shortcut for Water; speed up the ferry and widen the dock. |
| 15 | Cloudspire Arch | 1 | 25.8 | 25.8 | 26.4 | Keep the crate and two-element summit as the first realm exam. |
| 16 | Assembly Line | 1 | 41.2 | 29.0 | 30.0 | Split the belt work between heroes instead of repeating both journeys. |
| 17 | Thermal Pistons | 1 | 25.0 | 25.0 | 26.0 | Keep the initial timer lesson on a separate course. |
| 18 | Pressure Valve | 1 | 26.0 | 19.6 | 20.2 | Let Water take the lower pad directly while Fire starts the crate launcher. |
| 19 | Crossfire Belts | 2 | 14.1 | 15.1 | 15.7 | Each hero powers the other's climb from below the belts. |
| 20 | Piston Vault | 1 | 21.8 | 21.8 | 22.4 | Require both hatch and deck latches to sustain the final launches. |
| 21 | The Brass Seal | 1 | 21.1 | 21.1 | 22.1 | Combine the west vault, held crossing and far-side release. |
| 22 | Foundry Floor | 2 | 21.1 | 25.9 | 26.5 | Add the east fan landing and a powered return path above the floor. |
| 23 | Portal Express | 2 | 18.0 | 17.3 | 17.9 | Pair the portal crate with two hero locks and an upper return launch. |
| 24 | Spring Portal | 2 | 19.3 | 22.4 | 22.8 | Require Water's far latch before Fire can reach the summit seal. |
| 25 | Double Piston | 3 | 15.0 | 19.5 | 19.9 | Water unlocks Fire's climb; Fire creates Water's upper return. |
| 26 | Clockwork Cascade | 1 | 35.1 | 35.1 | 36.1 | Keep the timed cascade as a longer execution challenge. |
| 27 | Smelter Split | 2 | 11.4 | 17.2 | 18.2 | Pair portal cargo with west and east tower handoffs. |
| 28 | Trapdoor Works | 2 | 18.9 | 20.6 | 21.0 | Water drops the cargo and prepares Fire's last leap. |
| 29 | Overclocked | 3 | 30.1 | 30.9 | 31.7 | Force a visit to the east and both halves of the summit. |
| 30 | The Grand Forge | 2 | 27.6 | 27.7 | 28.7 | Turn the portal and cargo puzzle into a three-step handback. |
| 31 | Hard Light | 3 | 8.1 | 12.1 | 12.9 | Combine the mirror, west loft switch and upper bridge latch. |
| 32 | Prism Conveyor | 2 | 27.6 | 27.6 | 27.8 | Hold a stable launch pad while the partner aligns the beam. |
| 33 | Refraction Spring | 3 | 12.7 | 18.1 | 19.5 | Sequence the split beam, opposite balcony levers and blue pad. |
| 34 | Twin Beams | 3 | 18.4 | 24.1 | 24.9 | Set the red switch, then jump back over it to preserve its state. |
| 35 | Solar Switchboard | 2 | 30.8 | 30.7 | 31.5 | Set opposite ends of the light bridge to launch from the west. |
| 36 | Mirror Drop | 5 | 17.7 | 20.3 | 20.7 | Use a drop mirror, rescue latch and a west roof switch. |
| 37 | Prism Portal | 3 | 22.5 | 22.5 | 22.9 | Keep the precision mirror-crate return path. |
| 38 | Kaleidoscope | 2 | 29.9 | 29.9 | 31.3 | Keep the three-mirror chamber as the optical set piece. |
| 39 | Glacier Launch | 3 | 17.7 | 21.5 | 22.0 | Add a high return crossing and west loft above the ice. |
| 40 | Frost Bridge | 5 | 9.5 | 21.3 | 22.3 | Replace a short exit with a dive, return bridge and high launch. |
| 41 | Cold Conveyor | 3 | 27.2 | 35.1 | 35.9 | Combine a frozen cargo route with a held partner pad. |
| 42 | Cryo Prism | 4 | 12.8 | 19.9 | 20.5 | Re-freeze after diving, then relay from the west to an upper ice bridge. |
| 43 | Shatterfrost | 2 | 30.5 | 30.9 | 31.5 | Set both balcony latches before the timed run; add stable waiting ground. |
| 44 | Permafrost Vault | 2 | 29.7 | 29.5 | 31.1 | Split the upper bridge, then bring both levers into the summit lock. |
| 45 | Observatory Crown | 4 | 40.0 | 40.5 | 41.3 | Require the crown key after both optical deck switches; keep the crate clear. |
| 46 | Starlight Guide | 4 | 13.0 | 21.6 | 24.2 | Reuse the first wisp ring for a high skywalk after freeing the right deck. |
| 47 | Geyser Wisp | 3 | 22.5 | 26.4 | 27.2 | Alternate lower rings, set both handles and switch the summit launch. |
| 48 | Belt Sprite | 4 | 23.6 | 24.9 | 25.3 | Trade a wisp-powered drop for a high loading-bay launch. |
| 49 | Twin Wisps | 3 | 31.3 | 33.5 | 34.3 | Move one of two wisps to the crown and return it to its lower lock. |
| 50 | Shadow Span | 4 | 13.1 | 20.6 | 21.0 | Add a second staggered route above the initial ring crossings. |
| 51 | Eclipse Beams | 4 | 27.2 | 30.8 | 31.0 | Send Fire down to latch the gate and Water up to the return bridge. |
| 52 | Nocturne Relay | 4 | 25.5 | 29.4 | 29.8 | Combine portal access, distant handles and a low wisp launch. |
| 53 | Polarized | 3 | 29.3 | 29.3 | 30.1 | Power both sides of the upper lane before opening the floor gate. |
| 54 | Chrono Forge | 5 | 30.4 | 32.6 | 33.0 | Add a retriggerable seven-second summit crossing after cargo delivery. |
| 55 | Shattered Prism | 5 | 12.3 | 22.6 | 23.0 | Split ice power between wisps before climbing and restoring the return span. |
| 56 | Gravity Well | 4 | 30.7 | 30.0 | 30.8 | Use the upper portal switch and summit key to free the lower return route. |
| 57 | The Twin Citadel | 4 | 16.7 | 30.1 | 30.9 | Add a second floor to each tower with a four-ring wisp relay. |
| 58 | Umbra Engine | 4 | 44.3 | 50.2 | 50.6 | Hand the wisp from the optical circuit to the summit and exit release. |
| 59 | Ascension | 4 | 30.6 | 35.9 | 36.7 | Chain the two high latches to a crown ring and low east release. |
| 60 | Celestial Confluence | 4 | 40.4 | 48.1 | 49.9 | Combine cargo, mirror and altars; Fire holds the middle pad, Water anchors the west exit, then the wisp releases Fire. |
