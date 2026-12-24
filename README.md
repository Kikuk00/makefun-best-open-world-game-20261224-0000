# BELLWARD ATLAS — every bell toll rotates a district and redraws your route

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![make.fun rank](https://make.fun/badge/best-open-world-game-20261224-0000/Kikuk00/makefun-best-open-world-game-20261224-0000/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![make.fun reward](https://make.fun/badge/best-open-world-game-20261224-0000/Kikuk00/makefun-best-open-world-game-20261224-0000/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open world game for the make.fun bounty "Make the best open world game".
A walled clockwork city of **9 districts** around the Great Bell tower. Every 90 seconds the
bell tolls and **one district physically rotates 90°** — its streets, canal, market, shrine and
clock gate reconnect differently, and your golden route ribbon **re-routes live** (A* pathfinding)
to your current task. Spend a bell-key to toll early when a route looks cruel.

## The world

- **9 named districts**, each with its own palette, architecture, shops and motto: Lanternfall
  Market, Canalworks, Kitehill Gardens, Gearwright Row, Bellward Heart, Inkwell Quarter,
  Saltmarsh Docks, Kilnspire Yards, Moonmoth Terraces.
- **27 named landmarks**, **36 tasks** (a nine-bell story chain, deliveries, checkpoint races,
  gear collecting, escorting, repairs), **6 vehicle kinds** (pedal trike, bell motorbike, market
  cart, grand-lane tram, canal boat, bell glider), ~120 pedestrians and 36 traffic cars.
- Day/night cycle, rain and fog, minimap + full atlas map, coins and upgrades (swift shoes,
  boost coil, bell-keys), stamina and health, synthesized WebAudio sound (Great Bell toll,
  mini-bells, engines, footsteps, music-box loop), save/load in localStorage.
- Ring the mini-bell in all nine districts to still the turning city — then keep wandering.

## Controls

WASD/arrows walk or steer · Shift sprint/boost · E talk/pick up/ring/repair · F enter/leave
vehicle · M atlas map (click to pin a route) · Q spend a bell-key and toll now · mouse wheel
zoom · P pause · H help · N music · 1/2/3 buy upgrades.

## Run it

Static files, no build step, no network: `node serve.ts` then open http://localhost:8080,
or serve `game/` with any static HTTP server. `?shot=1..4` stages the screenshot scenes.

Hand-in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and
`screenshots/` to the output and writes `dossier.json` via `vendor/makefun-game.ts`.

## Source layout

- `game/src/data-districts.js` — districts, landmarks, vehicles, citizens
- `game/src/data-tasks.js` — the 36 tasks and story text
- `game/src/world-city.js` — city generation, rotation geometry, collision queries
- `game/src/pathfinding-route.js` — A* golden route ribbon
- `game/src/entities-actors.js` — keeper, pedestrians, traffic, vehicles
- `game/src/tasks-quests.js` — quest state machine and dialogue
- `game/src/render-world.js` — pre-rendered districts, dynamic world, weather/light
- `game/src/render-hud.js` — quest tracker, minimap, atlas map, screens
- `game/src/audio-synth.js` — synthesized bell, engine, footsteps, music
- `game/src/input-controls.js`, `game/src/save-progress.js`, `game/src/shots-scenes.js`, `game/src/main.js`

MIT licensed. All names, art and sounds are original and generated in code.
