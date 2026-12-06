// Captain Vane, the rival surveyor. She flies the Pale Ledger on the same
// twelve-sol window, charting worlds for her own chart — and every sweep
// the Meridian fires carries. Start a scan and Vane hears it: she surges,
// and if your world is worth more than hers she races you to it. Break off
// a scan and she finishes it under her own flag. But her speed betrays
// her: a filing she rushed in a surge is often WRONG — a trait she never
// measured, a value she inflated. Trust her flag and verify at half data,
// or catch the lie: expose a false chart and the world re-files under
// YOUR flag at full data plus an exposure bonus, and the race flips.
// The faster she files, the more she errs. That is the route decision.

import { distance, STATION } from './world.js';

export const RIVAL = {
  name: 'Vane',
  ship: 'Pale Ledger',
  cruiseSpeed: 222,
  surgeSpeed: 292,
  accel: 165,
  scanRange: 250,
  scanSeconds: 15,
  surgeSeconds: 20,
  restSeconds: 72, // she files, refuels and re-plots before the next burn
  calmErrorChance: 0.25, // a filing at cruise speed is usually honest
  surgeErrorChance: 0.6, // a filing rushed in a surge is often a lie
  exposureBonus: 25, // data Anchorage pays for catching her false chart
};

const LIE_TRAITS = ['rich veins', 'calm seas', 'buried ruins', 'volatile ice'];

/**
 * Roll the error in a filing Vane just made. A surge filing lies more
 * often — her speed is her weakness. Returns null for an honest chart,
 * or { kind: 'trait', filed, truth } / { kind: 'value', filed, truth }.
 * `rand` is injectable so tests can force each outcome.
 */
export function rollChartError(planet, surging, rand = Math.random) {
  const chance = surging ? RIVAL.surgeErrorChance : RIVAL.calmErrorChance;
  if (rand() >= chance) return null;
  if (rand() < 0.55) {
    const lies = LIE_TRAITS.filter((t) => !planet.traits.includes(t));
    const filed = lies[Math.floor(rand() * lies.length)] || 'rich veins';
    const truth = planet.traits[planet.traits.length - 1];
    return { kind: 'trait', filed, truth };
  }
  return { kind: 'value', filed: planet.value + 30, truth: planet.value };
}

/** The traits a player reads: Vane's filing until it is verified. */
export function shownTraits(planet) {
  if (planet.chartedBy === 'vane' && !planet.verified && planet.chartError?.kind === 'trait') {
    return [...planet.traits.slice(0, -1), planet.chartError.filed];
  }
  return planet.traits;
}

/** The survey value a player reads: her inflated figure until verified. */
export function shownValue(planet) {
  if (planet.chartedBy === 'vane' && !planet.verified && planet.chartError?.kind === 'value') {
    return planet.chartError.filed;
  }
  return planet.value;
}

/** Vane filings nobody has checked yet — each one might be a lie. */
export function unverifiedCount(world) {
  return world.planets.filter((p) => p.chartedBy === 'vane' && !p.verified).length;
}

/** A fresh rival, undocked at Anchorage and already choosing a world. */
export function makeRival() {
  return {
    x: STATION.x - 120,
    y: STATION.y + 90,
    vx: 0,
    vy: 0,
    angle: 0,
    target: null,
    mode: 'fly',
    scanProgress: 0,
    surgeUntil: -1,
    restUntil: 0,
    heardAt: -10,
    trail: [],
  };
}

function uncharted(world) {
  return world.planets.filter((p) => !p.charted);
}

/**
 * Vane's pick: the best uncharted world she can reach — survey value
 * discounted by the burn to get there. Far prizes pull her outward.
 */
export function pickRivalTarget(rival, world) {
  let best = null;
  let bestScore = -Infinity;
  for (const planet of uncharted(world)) {
    const score = planet.value - distance(rival, planet) * 0.02;
    if (score > bestScore) { bestScore = score; best = planet; }
  }
  return best;
}

/**
 * The Meridian's sweep carries. Called the moment a player scan starts:
 * Vane surges, and if the scanned world is worth at least as much as her
 * current target she races the player to it. Returns the event to announce.
 */
export function rivalHearsSweep(rival, world, planet, time) {
  rival.surgeUntil = time + RIVAL.surgeSeconds;
  rival.heardAt = time;
  if (planet && !planet.charted) {
    const hers = rival.target;
    if (!hers || hers.charted || planet.value >= hers.value - 10) {
      rival.target = planet;
      rival.mode = 'fly';
      rival.scanProgress = 0;
      return { kind: 'races-you', planet };
    }
  }
  return { kind: 'surges', planet: rival.target };
}

function flyToward(rival, target, dt, time) {
  const dx = target.x - rival.x;
  const dy = target.y - rival.y;
  const dist = Math.hypot(dx, dy) || 1;
  const maxSpeed = time < rival.surgeUntil ? RIVAL.surgeSpeed : RIVAL.cruiseSpeed;
  // Ease off inside braking distance so she settles into scan range.
  const desired = Math.min(maxSpeed, Math.max(60, dist * 0.55));
  rival.vx += (dx / dist) * RIVAL.accel * dt;
  rival.vy += (dy / dist) * RIVAL.accel * dt;
  const speed = Math.hypot(rival.vx, rival.vy);
  if (speed > desired) {
    rival.vx = (rival.vx / speed) * desired;
    rival.vy = (rival.vy / speed) * desired;
  }
  rival.x += rival.vx * dt;
  rival.y += rival.vy * dt;
  if (speed > 8) rival.angle = Math.atan2(rival.vy, rival.vx);
  return dist;
}

/**
 * Advance Vane one tick. Returns events for the caller to announce:
 * 'filed' when she charts a world, 'retarget' when she picks a new one
 * after the player beat her to her last.
 */
export function updateRival(rival, world, dt, time) {
  const events = [];
  rival.trail.push({ x: rival.x, y: rival.y });
  if (rival.trail.length > 90) rival.trail.shift();

  // Refuel rest comes first: she files, docks her numbers, then re-plots.
  if (rival.mode === 'rest') {
    if (time < rival.restUntil) return events;
    rival.mode = 'fly';
  }

  if (!rival.target || rival.target.charted) {
    const next = pickRivalTarget(rival, world);
    if (next && next !== rival.target) {
      rival.target = next;
      rival.mode = 'fly';
      rival.scanProgress = 0;
      events.push({ kind: 'retarget', planet: next });
    } else {
      rival.target = next;
    }
  }
  const target = rival.target;
  if (!target) return events;

  const dist = flyToward(rival, target, dt, time);
  if (dist - target.radius <= RIVAL.scanRange) {
    rival.mode = 'scan';
    rival.scanProgress += dt / RIVAL.scanSeconds;
    if (rival.scanProgress >= 1) {
      target.charted = true;
      target.chartedBy = 'vane';
      // Her speed betrays her: a filing rushed inside a surge window is
      // far more likely to carry an error nobody has caught yet.
      target.chartError = rollChartError(target, time < rival.surgeUntil);
      rival.scanProgress = 0;
      rival.mode = 'rest';
      rival.restUntil = time + RIVAL.restSeconds;
      rival.target = null;
      events.push({ kind: 'filed', planet: target, surging: time < rival.surgeUntil });
    }
  } else if (rival.mode === 'scan') {
    rival.mode = 'fly';
    rival.scanProgress = Math.max(0, rival.scanProgress - dt / RIVAL.scanSeconds);
  }
  return events;
}

/** Worlds on each side of the chart race. */
export function raceCount(world) {
  let yours = 0;
  let vanes = 0;
  let dark = 0;
  for (const planet of world.planets) {
    if (!planet.charted) dark += 1;
    else if (planet.chartedBy === 'vane') vanes += 1;
    else yours += 1;
  }
  return { yours, vanes, dark };
}

/** Score the race pays at the end: win it and the chart is worth more. */
export function raceScore(world) {
  const { yours, vanes } = raceCount(world);
  if (yours > vanes) return 60;
  if (yours === vanes && yours > 0) return 20;
  return 0;
}

/** One line on what Vane is doing — HUD, chart and log all read it. */
export function rivalStatus(rival, world) {
  if (!rival.target) return 'VANE — CHART COMPLETE';
  const dist = Math.round(distance(rival, rival.target));
  if (rival.mode === 'scan') {
    return `VANE FILING ${rival.target.name.toUpperCase()} ${Math.round(rival.scanProgress * 100)}%`;
  }
  return `VANE → ${rival.target.name.toUpperCase()} · ${dist.toLocaleString('en-US')} OUT`;
}
