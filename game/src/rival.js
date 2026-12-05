// Captain Vane, the rival surveyor. She flies the Pale Ledger on the same
// twelve-sol window, charting worlds for her own chart — and every sweep
// the Meridian fires carries. Start a scan and Vane hears it: she surges,
// and if your world is worth more than hers she races you to it. Break off
// a scan and she finishes it under her own flag. Worlds she files first
// stay landable, but verifying her chart pays half data. The race is the
// route decision: go far and race her, or play safe and watch her take
// the prizes.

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
};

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
      rival.scanProgress = 0;
      rival.mode = 'rest';
      rival.restUntil = time + RIVAL.restSeconds;
      rival.target = null;
      events.push({ kind: 'filed', planet: target });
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
    return `VANE SCANNING ${rival.target.name.toUpperCase()} · ${Math.round(rival.scanProgress * 100)}%`;
  }
  return `VANE → ${rival.target.name.toUpperCase()} · ${dist.toLocaleString('en-US')} OUT`;
}
