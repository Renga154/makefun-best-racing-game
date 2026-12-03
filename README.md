[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Renga154/makefun-best-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Renga154/makefun-best-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# SCORCHLINE: drift to boost, but your rubber burns

SCORCHLINE is an original top-down racing game for the make.fun bounty `best-racing-game-20261202-2000`. It is set in the Cinder Isles league.

**The rule:** drifting charges a boost that fires when the slide ends. Every drift also lays scorched rubber on the road.
- A fresh mark glows red-hot.
- It then cools to a dark streak that stays slick for about two laps, for every car including the one that laid it.
- Drift where you will want grip next lap, and you are driving on ice.

## Racing

- **Grid start:** eight cars line up on a staggered grid behind a chequered line, under a five-light gantry. Hold the throttle through the last light for a *PERFECT START*; holding it too early bogs the launch.
- **Corners:** braking boards (3-2-1), red-and-white kerbs, tyre walls on the outside of tight turns, and numbered turns. The rivals brake for the corner speeds the track plans, so braking early is how you keep up.
- **The field stays close:** slipstream gives a tow when you are tucked in behind another car. A gentle pack pull keeps the field together, and contact trades momentum by mass, with sparks.
- **Run-off:** a gravel trap runs out to a barrier you scrape along. A WRONG WAY warning shows if you turn round. The HUD tells you whose rubber you are sliding on ("YOUR OWN RUBBER!").
- **Results:** a podium, full classification with gaps and best laps, cup standings, and three awards: FASTEST LAP, SCORCH KING and DRIFT KING.
- **HUD in the corners:** position and the running order, the lap counter with lap time and best lap, a live circuit map, the speedometer, and a DRIFT → BOOST gauge. A SLICK RUBBER warning shows when you are on scorch.

## Content

- **1,007 circuits:**
  - 8 hand-shaped Grand Prix layouts: KIDNEY BEAN, CROSSFIRE EIGHT (a figure eight with an at-grade crossing), THE FISHHOOK, SERPENT RUN, ANVIL, LIGHTNING, CROWN HEIGHTS and KEYHOLE.
  - 999 Wildcard circuits, each grown from its number. The generator rejects any layout whose legs come too close.
- **6 biomes:** salt flats, basalt fields, pine coast, red dunes, harbour docks and glacier rim.
- **5 weathers:** clear, dusk, rain (less grip), night (headlights) and ashfall.
- **6 car classes, each with its own silhouette and handling:**
  - HORNET: a light bubble wedge.
  - BRUTE: a heavy box with bull bars.
  - LANCE: an open-wheel needle.
  - KILN: a wide-arched drift coupe with the hottest scorch.
  - MOTH: a three-wheel dart.
  - HAULER: a pickup bruiser with an open bed.
- **7,200 generated rival drivers:** each cup fields seven of them with their own teams, liveries, skill, nerve and drift habits.
- **3 cups of 4 races:** EMBER, INFERNO and WILDCARD. Races award championship points and prize credits.
- **Garage:** 6 parts (engine, turbo, tyres, brakes, nitro tank, coolant), each with 3 upgrade tiers bought with prize credits. Coolant makes your own scorch less slick.
- **Sound:** all synthesised with WebAudio. The engine climbs through the gears, and there are tyre squeal, start beeps, a boost whoosh and contact thuds.

## Controls

| Input | Action |
|---|---|
| ↑ / W | Throttle (hold through the last start light for a perfect start) |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| Space / Shift | Handbrake: kick the car into a drift |
| Mouse | Click any menu button: cups, car classes, part upgrades, race |
| Enter | Confirm |
| P / Esc | Pause |
| R | Restart race |
| M | Mute |

## Run it

The game is plain static files in `game/` (ES modules, no dependencies, no network):

```sh
node serve.ts            # Node 22; serves game/ on http://localhost:8080
```

Build the submission dossier. This runs a preflight, copies `game/` and `screenshots/`, and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Screenshots

Every screenshot is a real render of the game's own code. `?shot=<scene>&seed=1` builds a real race and lets the rivals' autopilot drive every car. It runs the race once to find the moment the scene wants, then runs it again and stops there (`game/src/shots.js`). `tools/shoot.py` takes them in headless Chromium at 1280×720.

1. `1-cover.jpg`: the title over a live attract race at CROWN HEIGHTS.
2. `2-final-lap.jpg`: over the chequered line into the final lap at SERPENT RUN, past the grandstand.
3. `3-scorch.jpg`: night at ANVIL, sliding over your own red-hot rubber from the lap before.
4. `4-results.jpg`: podium, classification and cup standings after LIGHTNING.

## Code map

| File | Job |
|---|---|
| `game/src/main.js` | Boot, screens, fixed-step loop |
| `game/src/config.js` | Car classes, parts, points, drift tuning |
| `game/src/track.js` | Spline centreline, curvature, corner speeds, locate |
| `game/src/circuits.js` | Grand Prix layouts, Wildcard generator, biomes, weathers, decor |
| `game/src/cars.js` | Handling model, drift, boost, contact |
| `game/src/scorch.js` | Scorch marks and the slick grid |
| `game/src/ai.js` | Racing line and rival drivers |
| `game/src/race.js` | Grid, lights, laps, positions, slipstream, finish |
| `game/src/career.js` | Cups, rivals, points, credits, save |
| `game/src/render-*.js` | World, cars, HUD and menu screens |
| `game/src/sound.js` | WebAudio synth |
| `game/src/shots.js` | Screenshot scenes |
| `tools/sim.mjs` | Headless race check for tuning |

## License

MIT (see `LICENSE`).
