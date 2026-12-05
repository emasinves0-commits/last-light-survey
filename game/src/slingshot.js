// Gravity assists: skim Thistledown or Kestrel itself on a tangential line
// and the body's gravity bends the course and throws the Meridian out
// faster than she came in — a free turn and a free push, once per pass.
// The chart's route math prices the same skim as a fuel discount.

import { ROUTE } from './config.js';
import { STAR, distance } from './world.js';
import { speedOf } from './ship.js';

export function makeSlingshot() {
  return {
    passes: {
      giant: { inside: false, closest: Infinity, spent: false },
      star: { inside: false, closest: Infinity, spent: false },
    },
    lastBoostAt: -99,
  };
}

function bodies(world) {
  const giant = world.planets.find((p) => p.kind === 'giant');
  return [
    { key: 'giant', body: giant, range: ROUTE.slingshotRange, name: giant ? giant.name : 'the giant' },
    { key: 'star', body: STAR, range: ROUTE.starSlingshotRange, name: 'Kestrel' },
  ];
}

/**
 * Track one pass per body: entering the influence ring starts the watch,
 * leaving it after a close skim pays the boost. A pass that dives straight
 * at the body (radial, not tangential) earns nothing — the geometry has to
 * be a sling, not a fall. Returns boost events for banner and log.
 */
export function updateSlingshot(ship, world, sling, time) {
  const events = [];
  for (const { key, body, range, name } of bodies(world)) {
    if (!body) continue;
    const pass = sling.passes[key];
    const d = distance(ship, body) - (body.radius || 0);
    if (d < range) {
      pass.inside = true;
      if (d < pass.closest) {
        pass.closest = d;
        // Tangentiality is judged at closest approach: a sling crosses its
        // periapsis moving across the radius line, a dive crosses it moving
        // along the radius line.
        const speed = speedOf(ship);
        pass.radialAtClosest = speed > 0
          ? Math.abs(((body.x - ship.x) * ship.vx + (body.y - ship.y) * ship.vy) / ((distance(ship, body) || 1) * speed))
          : 1;
      }
    } else if (pass.inside) {
      pass.inside = false;
      const skimmed = pass.closest < range * 0.62;
      const speed = speedOf(ship);
      const tangential = (pass.radialAtClosest ?? 1) < 0.72;
      if (skimmed && tangential && !pass.spent && speed > 90) {
        const before = speed;
        ship.vx *= ROUTE.boostGain;
        ship.vy *= ROUTE.boostGain;
        pass.spent = true;
        sling.lastBoostAt = time;
        events.push({
          body: name,
          gainPct: Math.round((ROUTE.boostGain - 1) * 100),
          speedBefore: Math.round(before),
          speedAfter: Math.round(speedOf(ship)),
        });
      }
      pass.closest = Infinity;
    }
    if (d > range * 1.6) pass.spent = false;
  }
  return events;
}

/**
 * Gravity-only forecast of the ship's path, for the dotted preview drawn
 * while a slingshot pass is live. Same pull model as ship.js, no thrust.
 */
export function forecastPath(ship, world, steps = 42, stepSeconds = 0.3) {
  const giant = world.planets.find((p) => p.kind === 'giant');
  let { x, y, vx, vy } = ship;
  const points = [{ x, y }];
  const pull = (body, strength) => {
    const dx = body.x - x;
    const dy = body.y - y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2) || 1;
    const a = Math.min(150, strength / Math.max(d2, 9000));
    return { ax: (dx / d) * a, ay: (dy / d) * a };
  };
  for (let i = 0; i < steps; i += 1) {
    const star = pull(STAR, 900000);
    vx += star.ax * stepSeconds;
    vy += star.ay * stepSeconds;
    if (giant) {
      const g = pull(giant, 260000);
      vx += g.ax * stepSeconds;
      vy += g.ay * stepSeconds;
    }
    x += vx * stepSeconds;
    y += vy * stepSeconds;
    points.push({ x, y });
  }
  return points;
}

/** True while any pass is being watched — the preview draws only then. */
export function slingshotLive(sling) {
  return sling.passes.giant.inside || sling.passes.star.inside;
}
