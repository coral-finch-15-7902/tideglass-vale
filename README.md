# Tideglass Vale — 10 Landmarks · 8 Quest Chains · 3 Vehicles + Glider

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/coral-finch-15-7902/tideglass-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/coral-finch-15-7902/tideglass-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An original open-world browser game. The first lantern has gone dark and the
glass lake no longer rings. Cross a living vale — Lantern Canal Town,
Pinewood Watch, Tideglass Lake, the Bell Causeway, Reedwhisper Marsh,
Sunspill Dunes, the Ruined Observatory, the Crystal Cavern Mouth, Snowgate
Pass and the Summit Tide Shrine — on foot, by wind-skiff, on a mossback
mount, and finally by glider. Follow the gold quest route through eight
quests — or leave it: six hidden places (a resonance-lantern grotto puzzle,
a giant pine hollow, a marsh lantern circle, an hourglass ruin, a crystal
resonance shrine and a hermit snow cache) reward free exploration with
upgrades such as Sail Boost, Wide Lantern, Tonic Mastery and Crystal Edge.
Regions play differently too: lake wind speeds or slows the skiff, marsh
poison pools demand the safe stones, dune gusts cut visibility, snow drains
stamina and crystal fields sharpen your blade. Gather tideglass and
glow-herbs, craft tonics, turn the sky-mirrors, mine violet crystals, and
face the Tide Warden — tide-orb volleys and exploding tide rings — to
relight the shrine.

Everything is procedural: the terrain, props, characters, vehicles, weather,
day cycle and WebAudio ambience are generated in code. No external assets,
fonts or libraries, and the game makes no network requests.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or serve the `game/` folder with any static file server and open
`game/index.html` in a desktop browser.

Hand-in check (copies `game/` and `screenshots/` out and writes the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

| Input | Action |
| --- | --- |
| W A S D / Arrow keys | Move |
| Mouse + Click | Aim and strike |
| Shift | Sprint (stamina) |
| Space | Dash |
| E | Talk, gather, ride / leave a vehicle |
| M or Tab | Full route map |
| V | Show / hide the quest route (explore freely) |
| Q / T | Craft a tonic / drink a tonic |
| G | Glider (unlocked at the observatory) |
| H / P / R | Help / pause / restart |
| N | Sound on or off |

## Systems

- **World & Regions** — a 3,600×2,400 procedural vale of ten landmarks and
  distinct biomes, each with its own rule (lake wind, marsh poison, dune
  gusts, snow stamina, crystal resonance): `terrain.js`, `world-data.js`,
  `discovery-upgrade-region-systems.js`.
- **Quest & NPC** — an eight-quest lantern chain with a gold route across
  world, minimap and full map, plus six NPCs with dialogue:
  `quest-chain-and-route.js`, `world-data.js`.
- **Traversal** — on foot with sprint and dash, then three vehicles
  (Wind-Skiff, Mossback Mount, Marsh Skiff) and an unlockable glider:
  `player-vehicles-enemies.js`, `input.js`.
- **Discovery & Rewards** — six hidden places off the route, a
  resonance-lantern puzzle, collectibles, tonic crafting and six upgrades
  (Sail Boost, Wide Lantern, Tonic Mastery, Dune Compass, Crystal Edge,
  Snow Boots): `discovery-upgrade-region-systems.js`.
- **Combat** — mouse-aimed swordplay against sprites, wolves and golems,
  ending in the two-phase Tide Warden boss with tide-orb volleys and
  exploding tide rings: `player-vehicles-enemies.js`, `render-world.js`.

## Layout

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/config.js` — tuning, palette, controls
- `game/src/random.js` — seeded randomness and value noise
- `game/src/world-data.js` — landmarks, roads, NPCs, buildings, props
- `game/src/terrain.js` — biomes, water, height, painted ground layer
- `game/src/player-vehicles-enemies.js` — player, vehicles, enemies, collectibles, particles
- `game/src/quest-chain-and-route.js` — the eight-quest lantern chain and route
- `game/src/discovery-upgrade-region-systems.js` — hidden discoveries, upgrades, side quest, region rules
- `game/src/input.js` — keyboard and mouse intents
- `game/src/audio.js` — generated WebAudio ambience and effects
- `game/src/render-world.js` — terrain, buildings, people, vehicles, foes
- `game/src/render-ui.js` — HUD, quest tracker, minimap, route map, screens
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover|map|discovery|boss`)
- `screenshots/` — four real browser renders of the game
- `main.ts` — hand-in program; writes `dossier.json` via `vendor/makefun-game.ts`

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
