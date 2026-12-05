// Route planning: chain up to four stops on the chart and read the fuel
// math before burning any of it. A leg that skims Thistledown earns a
// slingshot discount; a leg through the storm front is flagged with the
// hull it will cost. Pure arithmetic — the chart draws what this computes.

import { EXPEDITION, ROUTE } from './config.js';
import { STATION, distance } from './world.js';

export function makeRoute() {
  return { stops: [] };
}

/** Add a world (or Anchorage) as the next stop. Returns false when full. */
export function addStop(route, stop) {
  if (route.stops.length >= ROUTE.maxStops) return false;
  if (route.stops.some((s) => s.label === stop.label)) return false;
  route.stops.push({ x: stop.x, y: stop.y, label: stop.label, body: stop.body || null });
  return true;
}

export function clearRoute(route) {
  route.stops = [];
}

export function currentStop(route) {
  return route.stops.length ? route.stops[0] : null;
}

/**
 * Drop stops the ship has reached. A stop counts as reached inside
 * ROUTE.stopRadius; returns the labels reached this step, in order.
 */
export function advanceRoute(route, ship) {
  const reached = [];
  while (route.stops.length && distance(ship, route.stops[0]) < ROUTE.stopRadius) {
    reached.push(route.stops[0].label);
    route.stops.shift();
  }
  return reached;
}

/** Distance from point p to the segment a-b, for slingshot and storm tests. */
export function segmentDistance(p, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const len2 = abx * abx + aby * aby || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2));
  return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
}

/**
 * Price every leg of the route from the ship's current position.
 * Fuel per leg: distance × burn rate × burn factor (drift carries part of
 * every leg for free), cut by the slingshot discount when the leg skims
 * the giant. Storm legs report the hull ticks they will take at cruise.
 */
export function routeLegs(ship, route, world) {
  const giant = world.planets.find((p) => p.kind === 'giant');
  const legs = [];
  let from = { x: ship.x, y: ship.y, label: 'Meridian' };
  for (const stop of route.stops) {
    const target = stop.body ? { x: stop.body.x, y: stop.body.y } : stop;
    const dist = Math.hypot(target.x - from.x, target.y - from.y);
    let fuel = dist * EXPEDITION.fuelPerRangePixel * ROUTE.burnFactor;
    const slingshot = giant && segmentDistance(giant, from, target) < ROUTE.slingshotRange;
    if (slingshot) fuel *= 1 - ROUTE.slingshotDiscount;
    const stormCrossing = segmentDistance(world.storm, from, target) < world.storm.radius;
    const stormSeconds = stormCrossing ? (world.storm.radius * 2) / 260 : 0;
    legs.push({
      from: from.label,
      to: stop.label,
      dist: Math.round(dist),
      fuel: Math.round(fuel),
      slingshot: !!slingshot,
      stormCrossing,
      stormHull: Math.round(stormSeconds * EXPEDITION.stormHullPerSecond),
    });
    from = { x: target.x, y: target.y, label: stop.label };
  }
  return legs;
}

/**
 * The verdict the chart prints under the legs: total fuel against the tank,
 * and the one-line advice that turns a shortfall into the next decision.
 */
export function routeVerdict(ship, legs) {
  const totalFuel = legs.reduce((sum, leg) => sum + leg.fuel, 0);
  const totalHull = legs.reduce((sum, leg) => sum + leg.stormHull, 0);
  const shortBy = Math.max(0, totalFuel - Math.round(ship.fuel));
  let advice = 'Tank covers the route. Fly it.';
  if (shortBy > 0) {
    advice = legs.some((l) => l.slingshot)
      ? `Short ${shortBy} fuel even with the slingshot — scoop Thistledown or mine Pale Anvil ice first.`
      : `Short ${shortBy} fuel — bend a leg past Thistledown for the slingshot discount, or refuel first.`;
  } else if (totalHull > 0) {
    advice = `Fuel fits, but the storm leg costs ~${totalHull} hull. Plating halves it.`;
  }
  return { totalFuel, totalHull, shortBy, ok: shortBy === 0, advice };
}

/** Anchorage as a route stop, for the chart's home leg. */
export function homeStop() {
  return { x: STATION.x, y: STATION.y, label: 'Anchorage', body: STATION };
}
