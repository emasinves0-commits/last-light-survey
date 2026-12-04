// Surface expeditions: land, drive the rover over real terrain, gather what
// the scan promised, and get back to the lander before the O2 runs thin.

import { EXPEDITION } from './config.js';
import { makeTerrainNoise, makeRng, rngRange } from './random.js';

export const SURFACE_WIDTH = 3600;
const GRAVITY = 620;
const DRIVE = 240;
const JUMP = 330;

export function makeSurface(planet, o2Bonus) {
  const noise = makeTerrainNoise(planet.featureSeed);
  const rng = makeRng(planet.featureSeed + 7);
  const hazards = [];
  const hazardCount = planet.kind === 'volcanic' ? 5 : planet.kind === 'ice' ? 4 : 3;
  for (let i = 0; i < hazardCount; i += 1) {
    hazards.push({ x: rngRange(rng, 500, SURFACE_WIDTH - 300), w: rngRange(rng, 90, 170) });
  }
  const samples = [];
  const sampleCount = 5;
  for (let i = 0; i < sampleCount; i += 1) {
    samples.push({ x: 420 + i * 620 + rngRange(rng, -90, 90), taken: false, bob: rngRange(rng, 0, 6) });
  }
  const o2Drain = planet.traits.includes('ash storms') || planet.traits.includes('spore drift') ? 1.35 : 1;
  return {
    planet,
    noise,
    hazards,
    samples,
    landerX: 240,
    rover: { x: 300, y: 0, vx: 0, vy: 0, grounded: true, wheel: 0, facing: 1 },
    o2: EXPEDITION.surfaceO2 + o2Bonus,
    o2Max: EXPEDITION.surfaceO2 + o2Bonus,
    o2Drain,
    carried: 0,
    time: 0,
    dust: [],
    done: false,
    outcome: null,
  };
}

export function groundHeight(surface, x) {
  const base = 520;
  const flatNearLander = Math.min(1, Math.max(0, (Math.abs(x - surface.landerX) - 120) / 220));
  return base + surface.noise(x) * flatNearLander;
}

function inHazard(surface, x) {
  return surface.hazards.some((h) => x > h.x && x < h.x + h.w);
}

/**
 * Drive the rover. input: {left, right, jump}. Returns events:
 * 'sample' (with count), 'hazard', 'liftoff-ready' near the lander, 'o2-out'.
 */
export function driveRover(surface, input, dt, jumpBonus) {
  const events = [];
  const rover = surface.rover;
  surface.time += dt;
  surface.o2 -= dt * surface.o2Drain;

  if (input.left) { rover.vx -= DRIVE * dt * 3.2; rover.facing = -1; }
  if (input.right) { rover.vx += DRIVE * dt * 3.2; rover.facing = 1; }
  rover.vx *= Math.exp(-2.4 * dt);
  rover.vx = Math.max(-260, Math.min(260, rover.vx));

  if (input.jump && rover.grounded) {
    rover.vy = -(JUMP + jumpBonus);
    rover.grounded = false;
    events.push('jump');
  }
  rover.vy += GRAVITY * dt;
  rover.x += rover.vx * dt;
  rover.y += rover.vy * dt;
  rover.x = Math.max(40, Math.min(SURFACE_WIDTH - 40, rover.x));

  const ground = groundHeight(surface, rover.x);
  if (rover.y >= ground) {
    rover.y = ground;
    rover.vy = 0;
    rover.grounded = true;
  } else {
    rover.grounded = false;
  }
  rover.wheel += rover.vx * dt * 0.06;

  if (Math.abs(rover.vx) > 40 && rover.grounded && Math.random() < 0.35) {
    surface.dust.push({ x: rover.x - rover.facing * 14, y: rover.y - 2, vx: -rover.vx * 0.3, vy: -rngRange(Math.random, 8, 30), a: 0.5 });
  }
  for (const puff of surface.dust) { puff.x += puff.vx * dt; puff.y += puff.vy * dt; puff.a -= dt * 0.7; }
  surface.dust = surface.dust.filter((p) => p.a > 0);

  for (const sample of surface.samples) {
    if (!sample.taken && Math.abs(rover.x - sample.x) < 30 && Math.abs(rover.y - groundHeight(surface, sample.x)) < 46) {
      sample.taken = true;
      surface.carried += 1;
      events.push('sample');
    }
  }

  if (rover.grounded && inHazard(surface, rover.x)) events.push('hazard');
  if (Math.abs(rover.x - surface.landerX) < 60 && surface.carried > 0) events.push('liftoff-ready');
  if (surface.o2 <= 0 && !surface.done) {
    surface.done = true;
    surface.outcome = 'o2-out';
    events.push('o2-out');
  }
  return events;
}

/** What a carried sample pays when it reaches the ship. */
export function samplePayout(planet) {
  const rich = planet.traits.includes('rich veins');
  const bonusData = planet.traits.includes('buried ruins') || planet.traits.includes('singing caves');
  return {
    ore: rich ? 18 : 9,
    data: bonusData ? 16 : 8,
    fuel: planet.traits.includes('volatile ice') ? 16 : 0,
  };
}
