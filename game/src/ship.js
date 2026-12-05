// Flight: thrust you can see, drift you must plan for, gravity that bends a
// course into a slingshot or a trap. Fuel is spent by burning, never by drifting.

import { SHIP, EXPEDITION, WORLD } from './config.js';
import { STAR, STATION, distance } from './world.js';

export function makeShip() {
  return {
    x: STATION.x + 90, y: STATION.y + 40,
    vx: 0, vy: 0,
    angle: -0.6,
    fuel: EXPEDITION.startFuel,
    fuelMax: EXPEDITION.startFuel,
    hull: EXPEDITION.startHull,
    hullMax: EXPEDITION.startHull,
    ore: 0,
    data: 0,
    artifacts: [],
    thrusting: false,
    boosting: false,
    braking: false,
    scoop: false,
    trail: [],
    plume: 0,
    shake: 0,
    strandedFor: 0,
  };
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

function gravityPull(ship, body, strength) {
  const dx = body.x - ship.x;
  const dy = body.y - ship.y;
  const d2 = dx * dx + dy * dy;
  const d = Math.sqrt(d2) || 1;
  const pull = Math.min(SHIP.gravityCap, strength / Math.max(d2, 9000));
  return { ax: (dx / d) * pull, ay: (dy / d) * pull };
}

/**
 * One flight step. input: {thrust, boost, brake, turn} with turn -1/0/1.
 * Returns events the caller turns into log lines and sounds.
 */
export function flyShip(ship, world, input, dt) {
  const events = [];
  ship.angle += input.turn * SHIP.turnRate * dt;

  const giant = world.planets.find((p) => p.kind === 'giant');
  let ax = 0;
  let ay = 0;
  const starPull = gravityPull(ship, STAR, SHIP.gravityStar);
  ax += starPull.ax; ay += starPull.ay;
  if (giant) {
    const giantPull = gravityPull(ship, giant, SHIP.gravityGiant);
    ax += giantPull.ax; ay += giantPull.ay;
  }

  ship.thrusting = false;
  ship.boosting = false;
  ship.braking = false;
  ship.scoop = false;

  if (input.thrust && ship.fuel > 0) {
    const power = input.boost ? SHIP.boostThrust : SHIP.thrust;
    ax += Math.cos(ship.angle) * power;
    ay += Math.sin(ship.angle) * power;
    ship.fuel = Math.max(0, ship.fuel - (input.boost ? SHIP.boostFuelPerSecond : SHIP.fuelPerSecond) * dt);
    ship.thrusting = true;
    ship.boosting = !!input.boost;
    ship.plume = Math.min(1, ship.plume + dt * 6);
  } else {
    ship.plume = Math.max(0, ship.plume - dt * 4);
  }
  if (input.brake) {
    const shed = Math.exp(-SHIP.brakeDamping * dt);
    ship.vx *= shed;
    ship.vy *= shed;
    ship.braking = true;
  }

  ship.vx += ax * dt;
  ship.vy += ay * dt;
  const speed = speedOf(ship);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(30, Math.min(WORLD.width - 30, ship.x));
  ship.y = Math.max(30, Math.min(WORLD.height - 30, ship.y));

  // Scooping Thistledown: ride the upper skies, gain fuel, take storm ticks.
  if (giant) {
    const d = distance(ship, giant) - giant.radius;
    if (d < EXPEDITION.scoopRange && d > 10) {
      ship.scoop = true;
      ship.fuel = Math.min(ship.fuelMax, ship.fuel + SHIP.scoopPerSecond * dt);
      if (speedOf(ship) > 240) {
        ship.hull -= 1.6 * dt;
        ship.shake = Math.max(ship.shake, 0.35);
      }
    }
  }

  // Star heat and hull hazards are applied by the caller via hazardRate.
  ship.trail.push({ x: ship.x, y: ship.y, a: 0.55 });
  if (ship.trail.length > 30) ship.trail.shift();
  for (const point of ship.trail) point.a -= dt * 0.5;
  ship.trail = ship.trail.filter((p) => p.a > 0);

  if (ship.fuel <= 0 && speedOf(ship) < 18) ship.strandedFor += dt;
  else ship.strandedFor = 0;
  if (ship.strandedFor > 6) events.push('stranded');

  ship.shake = Math.max(0, ship.shake - dt * 1.8);
  return events;
}

/** Hull damage per second where the ship currently flies, with a reason for the log. */
export function hazardRate(ship, world, plated) {
  const dStar = distance(ship, STAR);
  if (dStar < EXPEDITION.starHeatRange) return { rate: EXPEDITION.starHeatPerSecond, why: 'Kestrel heat' };
  const dStorm = distance(ship, world.storm);
  if (dStorm < world.storm.radius) return { rate: EXPEDITION.stormHullPerSecond * (plated ? 0.5 : 1), why: 'storm front' };
  if (dStar > world.belt.inner && dStar < world.belt.outer) return { rate: EXPEDITION.beltHullPerSecond, why: 'asteroid belt' };
  return { rate: 0, why: '' };
}

export function fuelRangePixels(ship) {
  return ship.fuel / EXPEDITION.fuelPerRangePixel;
}
