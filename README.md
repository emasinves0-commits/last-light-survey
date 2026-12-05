# Last Light Survey

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/emasinves0-commits/last-light-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/emasinves0-commits/last-light-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An entry for the make.fun [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200) bounty.

You are the survey ship **SV Meridian**, in the Kestrel system with twelve sols of window
and eight uncharted worlds — and you are not alone. **Captain Vane** flies the rival survey
ship *Pale Ledger* on the same window, charting worlds for her own chart. Every sweep you
fire carries: start a scan and Vane hears it, surges, and races you to that world. Break off
a scan and she files it under her own flag. Worlds she beats you to stay landable, but
verifying her chart pays half data. Chart them all, land the rover, strip the derelicts, win
the chart race, and bring the chart home to Kestrel Anchorage before Sol 12 — on one tank of
fuel at a time.

## How to play

Start in orbit aboard the SV Meridian and work the loop one world at a time: fly to an
uncharted planet, hold range, and press E to complete a survey sweep that banks its traits
and data. Open the star chart with M to plot your next course — the fuel-range ring shows how
far your tank reaches, and anything beyond it is marked in red, so plan the refuel first —
scoop Thistledown's skies, mine Pale Anvil's ice, or strip a derelict's fuel bladders —
before you commit to a long leg. Press F to land and drive the rover across the surface,
gathering named samples against the O2 clock, then lift off with the haul; when you find a
dead ship, dock and gamble on one sealed compartment for fuel, ore, or a data core. Spend
ore on refits with TAB, watch the hull against storms and Kestrel's heat, and bring the
finished chart home to Kestrel Anchorage before Sol 12.

## How it plays

- **The chart race.** The HUD keeps score — you, Vane, worlds still dark — and the chart
  draws her course in red. She flies while you land, plan and salvage, so a long surface
  expedition can cost you a world. Go far and race her for the prizes, or play safe and
  watch her take them: your scans are what tell her where to burn. Winning the race is
  worth score; losing it still lets you finish the chart on her flags at half data.
- **Flight with drift and gravity.** Thrust is visible, momentum is real, and Kestrel and the
  ringed giant Thistledown bend your course. A slingshot is free speed; a careless burn is a
  long drift home.
- **Scanning that answers.** Hold range and the sweep completes: traits land in the target panel
  ("volatile ice — mine the surface to refuel"), survey data banks, and the discovery changes
  where you fly next.
- **Surface expeditions.** Land on seven worlds and drive the rover over seeded terrain —
  lava pools on Cindervault, crevasses on Pale Anvil, spore pools on Verdigris — gathering
  named samples against an O2 clock, then lift off with the haul.
- **Fuel is a route, not a meter.** Scoop Thistledown's skies slowly, mine Pale Anvil's ice,
  strip a derelict's fuel bladders, or spend ore on a longer tank. The star chart draws your
  fuel-range ring and marks every world BEYOND FUEL in red.
- **Derelict salvage.** Dock with three dead ships and pick one sealed compartment blind:
  fuel, ore, a data core, a patch kit — or a pressure door that blows. Every derelict also
  keeps a sealed vault holding a named artifact: the Cartographer's brass astrolabe, the
  Bright Psalm choir bell, the Surveyor Nine star compass.
- **Anchorage orders.** Three standing contracts bend your route: chart a named far world
  (paid by relay the moment the scan lands), land three named samples, and bring a vault
  artifact home. Sample and artifact orders pay only when you dock at Anchorage, so the
  return leg is part of the plan.
- **Route planner with fuel math.** On the chart (M), click worlds to chain up to four stops.
  Every leg is priced in fuel before you burn any of it: a leg that skims Thistledown earns
  a 35% slingshot discount, a leg through the storm front is flagged with the hull it costs,
  and the verdict line says plainly whether the tank covers the route.
- **Slingshots that pay.** Skim Thistledown or Kestrel itself on a tangential line and gravity
  bends your course and throws you out 22% faster — the dotted forecast draws the bend while
  the pass is live, and the log records the free speed.
- **Hazards with opinions.** A drifting storm front, an asteroid belt, and Kestrel's heat all
  chew the hull. The expedition log records every find, Sol by Sol.

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | thrust |
| A D / ← → | turn (drive, on the surface) |
| SHIFT | boost |
| S / ↓ | brake |
| E | scan a world |
| F | land, dock, scoop context, lift off |
| M | star chart (click worlds to chain a route, C clears) |
| TAB | shipyard refits |
| mouse click | set course waypoint / pick panels |

## Run it

Static files, no build step, no network:

```sh
node serve.ts   # http://localhost:8080
```

Hand-in (program/v1): `main.ts` copies `game/` and `screenshots/` to `/output` and writes
`dossier.json` with the vendored `vendor/makefun-game.ts`.

## Structure

`game/src/` is split by job: `world.js` builds the Kestrel system, `ship.js` flies it,
`scan.js` answers scans, `rival.js` flies Captain Vane's race, `surface.js` drives the
rover, `salvage.js` opens derelicts,
`upgrades.js` fits refits, `contracts.js` runs the Anchorage orders, `route.js` prices
multi-stop routes, `slingshot.js` judges gravity assists, `audio.js` synthesizes every
sound, and the three renderers
(`render-space.js`, `render-surface.js`, `render-ui.js`) draw worlds, surfaces, and instruments.
`shots.js` stages the four screenshot scenes (`?shot=orbit|surface|chart|salvage`) from the
game's own rules.

MIT licensed. All names, art, and sounds are original and generated in code.
