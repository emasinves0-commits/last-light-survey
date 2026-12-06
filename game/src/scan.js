// Scanning: hold range, let the sweep answer, and a world stops being a dot
// and becomes a decision — its traits tell you where to fly next.

import { EXPEDITION } from './config.js';
import { shownTraits } from './rival.js';

export function makeScanner() {
  return { target: null, progress: 0, active: false, rangeBonus: 0, speedBonus: 1 };
}

export function scanRange(scanner) {
  return EXPEDITION.scanRange + scanner.rangeBonus;
}

/**
 * Advance a scan. Returns 'charted' with the planet when the sweep completes,
 * 'lost' when the target slips out of range, or null while it runs.
 */
export function advanceScan(scanner, ship, near, dt) {
  if (!scanner.active) return null;
  if (!near || near.type !== 'planet' || near.body !== scanner.target || near.dist > scanRange(scanner)) {
    scanner.active = false;
    scanner.progress = 0;
    scanner.target = null;
    return { kind: 'lost' };
  }
  scanner.progress += (dt / EXPEDITION.scanSeconds) * scanner.speedBonus;
  if (scanner.progress >= 1) {
    const planet = scanner.target;
    scanner.active = false;
    scanner.progress = 0;
    scanner.target = null;
    return { kind: 'charted', planet };
  }
  return null;
}

/** A world can be scanned while dark, or once more to verify Vane's chart. */
export function scannable(planet) {
  if (!planet.charted) return true;
  return planet.chartedBy === 'vane' && !planet.verified;
}

export function beginScan(scanner, near) {
  if (!near || near.type !== 'planet' || !scannable(near.body)) return false;
  if (near.dist > scanRange(scanner)) return false;
  scanner.target = near.body;
  scanner.progress = 0;
  scanner.active = true;
  return true;
}

/**
 * What a charted trait means for the next move — shown in the target
 * panel. Reads the SHOWN traits: an unverified Vane filing advises from
 * her lie until somebody checks it.
 */
export function traitAdvice(planet) {
  const notes = [];
  for (const trait of shownTraits(planet)) {
    if (trait === 'volatile ice') notes.push('Mine the surface: ice refuels the ship.');
    else if (trait === 'scoopable skies') notes.push('Fly the upper skies to scoop fuel. Slow, or the storms bite.');
    else if (trait === 'rich veins') notes.push('Surface samples pay double ore here.');
    else if (trait === 'lava rivers') notes.push('Lava pools on the surface. Jump them, do not wade.');
    else if (trait === 'crevasse fields') notes.push('Crevasses split the ice. Cross at speed or jump.');
    else if (trait === 'buried ruins') notes.push('Ruins under the dunes: samples carry bonus data.');
    else if (trait === 'old beacon') notes.push('A beacon still pings. Charting it marked a derelict course.');
    else if (trait === 'singing caves') notes.push('Cave crystals sing on the scope. Samples pay bonus data.');
    else if (trait === 'ash storms') notes.push('Ash eats O2 faster on the surface.');
    else if (trait === 'spore drift') notes.push('Spores clog filters: O2 drains faster.');
    else if (trait === 'great storm') notes.push('The great storm is a landmark, not a landing site.');
  }
  return notes;
}

/** Data a scan banks, with the far worlds paying for the fuel it took to reach them. */
export function surveyPayout(planet) {
  return planet.value;
}

/** Verifying a chart Vane filed first pays half — her flag, your fuel. */
export function verifyPayout(planet) {
  return Math.floor(planet.value / 2);
}

/**
 * Exposing a false chart pays in full plus the exposure bonus: her filing
 * was wrong, so your sweep is the real chart — and the world re-files
 * under your flag, flipping the race.
 */
export function correctionPayout(planet) {
  return planet.value + 25;
}

/** One line naming what she got wrong, for the log and the banner. */
export function errorText(planet) {
  const err = planet.chartError;
  if (!err) return '';
  if (err.kind === 'trait') return `she filed “${err.filed}” — the truth is ${err.truth}`;
  return `she filed ${err.filed} data — the world is worth ${err.truth}`;
}
