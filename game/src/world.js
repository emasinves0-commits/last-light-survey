// The Kestrel system: one star, twelve worlds worth reaching, three derelicts,
// an asteroid belt, a drifting storm front and a solar flare front that
// crosses the outer routes. Built once from the seed.

import { WORLD } from './config.js';
import { makeRng, rngRange, rngShuffle } from './random.js';

export const STAR = { x: WORLD.width / 2, y: WORLD.height / 2, radius: 54, name: 'Kestrel' };
export const STATION = { x: STAR.x + 420, y: STAR.y - 260, radius: 30, name: 'Kestrel Anchorage' };

// Each world: a place with a surface or a scoop, traits a scan can reveal,
// and a survey value that rewards flying further out.
const PLANET_DEFS = [
  { name: 'Brinefall',   kind: 'ocean',   orbit: 620,  radius: 46, speed: 0.021, hue: ['#9fe8ff', '#2b7fd4', '#0d3a6e'],
    traits: ['calm seas', 'rich reefs', 'thin clouds'], value: 40, landable: true,  sample: 'reef core' },
  { name: 'Cindervault', kind: 'volcanic', orbit: 880, radius: 40, speed: 0.017, hue: ['#ffd9a0', '#e25822', '#4a1408'],
    traits: ['lava rivers', 'rich veins', 'ash storms'], value: 65, landable: true, sample: 'obsidian heart' },
  { name: 'Hollowmere',  kind: 'desert',  orbit: 1130, radius: 44, speed: 0.014, hue: ['#ffe6b3', '#d99a4e', '#6e3f14'],
    traits: ['glass dunes', 'buried ruins', 'dry wind'], value: 55, landable: true, sample: 'ruin shard' },
  { name: 'Verdigris',   kind: 'jungle',  orbit: 1390, radius: 52, speed: 0.011, hue: ['#c8ffd9', '#3fae6a', '#0d4023'],
    traits: ['canopy seas', 'spore drift', 'rich veins'], value: 70, landable: true, sample: 'spore amber' },
  { name: 'Thistledown', kind: 'giant',   orbit: 1680, radius: 96, speed: 0.008, hue: ['#ffe9c9', '#c98f5e', '#5e3a63'],
    traits: ['scoopable skies', 'great storm', 'ring shepherds'], value: 80, landable: false, sample: 'storm pearl' },
  { name: 'Pale Anvil',  kind: 'ice',     orbit: 1970, radius: 42, speed: 0.0065, hue: ['#ffffff', '#a8d8f0', '#3d6a96'],
    traits: ['volatile ice', 'crevasse fields', 'aurora'], value: 75, landable: true, sample: 'ice heart' },
  { name: 'Iron Psalm',  kind: 'rust',    orbit: 2240, radius: 38, speed: 0.005, hue: ['#ffc4a3', '#b05a3c', '#471c10'],
    traits: ['iron sands', 'old beacon', 'magnetic dust'], value: 90, landable: true, sample: 'psalm iron' },
  { name: 'Mothlight',   kind: 'crystal', orbit: 2480, radius: 36, speed: 0.004, hue: ['#f3e8ff', '#9a6fe0', '#2c1454'],
    traits: ['crystal forests', 'singing caves', 'rich veins'], value: 110, landable: true, sample: 'moth crystal' },
  { name: 'Tidevault',   kind: 'ocean',   orbit: 760,  radius: 34, speed: 0.019, hue: ['#d8f6ff', '#3d9fd8', '#123a6e'],
    traits: ['tidal vaults', 'rich reefs', 'bright shallows'], value: 45, landable: true,  sample: 'vault pearl' },
  { name: 'Low Chorus',  kind: 'jungle',  orbit: 1260, radius: 40, speed: 0.0125, hue: ['#e4ffd0', '#57b84a', '#14401c'],
    traits: ['singing canopy', 'spore drift', 'buried ruins'], value: 60, landable: true,  sample: 'chorus seed' },
  { name: 'Embercrown',  kind: 'volcanic', orbit: 2120, radius: 44, speed: 0.0058, hue: ['#ffe2b0', '#e07a2e', '#571f08'],
    traits: ['crown caldera', 'rich veins', 'ash storms'], value: 85, landable: true,  sample: 'crown ember' },
  { name: 'Glassreach',  kind: 'crystal', orbit: 2680, radius: 33, speed: 0.0034, hue: ['#eafcff', '#7fd4e8', '#1c3a5e'],
    traits: ['glass plains', 'singing caves', 'old beacon'], value: 125, landable: true, sample: 'reach glass' },
];

const DERELICT_DEFS = [
  { name: 'SSV Cartographer', orbit: 1010, angle: 2.4, artifact: "Cartographer's brass astrolabe" },
  { name: 'Hauler Bright Psalm', orbit: 1830, angle: 5.1, artifact: 'Bright Psalm choir bell' },
  { name: 'Surveyor Nine', orbit: 2320, angle: 0.7, artifact: 'Surveyor Nine star compass' },
];

export function buildWorld() {
  const rng = makeRng(WORLD.seed);
  const planets = PLANET_DEFS.map((def, i) => ({
    ...def,
    id: i,
    angle: rngRange(rng, 0, Math.PI * 2),
    x: 0, y: 0,
    charted: false,
    chartedBy: null, // 'you' once the Meridian files it, 'vane' if she files first
    verified: false, // player re-scan of a Vane-filed world (pays half data)
    chartError: null, // Vane's sloppy filing: { kind, filed, truth } until exposed
    corrected: false, // her error exposed: the world re-files under your flag
    landed: false,
    samplesTaken: 0,
    featureSeed: Math.floor(rng() * 1e9),
    spin: rngRange(rng, 0.4, 1.2),
  }));
  const derelicts = DERELICT_DEFS.map((def, i) => ({
    ...def,
    id: i,
    x: STAR.x + Math.cos(def.angle) * def.orbit,
    y: STAR.y + Math.sin(def.angle) * def.orbit,
    radius: 26,
    drift: rngRange(rng, 0.1, 0.5),
    salvaged: false,
    compartments: rollCompartments(rng, def),
  }));
  const belt = { inner: 1520, outer: 1600 };
  const storm = { x: STAR.x - 1500, y: STAR.y + 900, radius: 520, vx: 14, vy: -9 };
  // A solar flare front: a bright band that sweeps the outer system. Inside
  // it scans run twice as fast and the hull cooks — a route decision, not
  // scenery. Three encounters wait on the routes between worlds.
  const flare = { x: STAR.x + 1900, y: STAR.y - 1500, radius: 640, vx: -11, vy: 7 };
  const encounters = [
    { id: 'buoy', kind: 'buoy', name: 'Kestrel Buoy 7', x: STAR.x - 700, y: STAR.y - 1150, radius: 22, resolved: false },
    { id: 'wren', kind: 'hauler', name: 'Hauler Wren', x: STAR.x + 1350, y: STAR.y + 1050, radius: 26, resolved: false },
    { id: 'choir', kind: 'choir', name: 'Choir Relay', x: STAR.x - 1850, y: STAR.y + 650, radius: 22, resolved: false },
  ];
  const world = { planets, derelicts, belt, storm, flare, encounters, time: 0 };
  placePlanets(world, 0);
  return world;
}

function rollCompartments(rng, def) {
  const pool = [
    { kind: 'fuel',   label: 'Fuel bladders',  amount: 38, text: 'Sealed bladders, still sweet. +38 fuel.' },
    { kind: 'ore',    label: 'Ore crates',     amount: 34, text: 'Refined ore, neatly stacked. +34 ore.' },
    { kind: 'data',   label: 'Data core',      amount: 55, text: 'A chart core from a lost survey. +55 data.' },
    { kind: 'hull',   label: 'Patch kit',      amount: 30, text: 'Hull plate and sealant. +30 hull.' },
    { kind: 'trap',   label: 'Pressure door',  amount: 14, text: 'It blows outward. The alarm screams. -14 hull.' },
    { kind: 'data',   label: 'Crew log',       amount: 30, text: 'Their last chart, unfinished. +30 data.' },
  ];
  // Every derelict keeps one sealed vault holding its named artifact; the
  // other two compartments are rolled blind from the pool.
  const vault = {
    kind: 'artifact',
    label: 'Sealed vault',
    amount: 0,
    text: `The vault opens on the ${def.artifact}, wrapped in survey cloth. Anchorage will pay for this.`,
  };
  return rngShuffle(rng, [...rngShuffle(rng, pool).slice(0, 2), vault]);
}

export function placePlanets(world, dt) {
  world.time += dt;
  for (const planet of world.planets) {
    planet.angle += planet.speed * dt;
    planet.x = STAR.x + Math.cos(planet.angle) * planet.orbit;
    planet.y = STAR.y + Math.sin(planet.angle) * planet.orbit;
  }
  const storm = world.storm;
  storm.x += storm.vx * dt;
  storm.y += storm.vy * dt;
  if (storm.x < 500 || storm.x > WORLD.width - 500) storm.vx *= -1;
  if (storm.y < 500 || storm.y > WORLD.height - 500) storm.vy *= -1;
  const flare = world.flare;
  flare.x += flare.vx * dt;
  flare.y += flare.vy * dt;
  if (flare.x < 700 || flare.x > WORLD.width - 700) flare.vx *= -1;
  if (flare.y < 700 || flare.y > WORLD.height - 700) flare.vy *= -1;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function nearestBody(world, ship, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const planet of world.planets) {
    const d = distance(ship, planet) - planet.radius;
    if (d < bestDist) { best = { type: 'planet', body: planet }; bestDist = d; }
  }
  for (const derelict of world.derelicts) {
    const d = distance(ship, derelict) - derelict.radius;
    if (d < bestDist) { best = { type: 'derelict', body: derelict }; bestDist = d; }
  }
  for (const encounter of world.encounters) {
    if (encounter.resolved) continue;
    const d = distance(ship, encounter) - encounter.radius;
    if (d < bestDist) { best = { type: 'encounter', body: encounter }; bestDist = d; }
  }
  const ds = distance(ship, STATION) - STATION.radius;
  if (ds < bestDist) { best = { type: 'station', body: STATION }; bestDist = ds; }
  return best ? { ...best, dist: bestDist } : null;
}

export function inStorm(world, pos) {
  return distance(pos, world.storm) < world.storm.radius;
}

/** Inside the flare front: scans answer twice as fast, hull cooks slowly. */
export function inFlare(world, pos) {
  return distance(pos, world.flare) < world.flare.radius;
}

export function inBelt(world, pos) {
  const d = distance(pos, STAR);
  return d > world.belt.inner && d < world.belt.outer;
}

export function chartedCount(world) {
  return world.planets.filter((p) => p.charted).length;
}
