// Seeded randomness: the same seed always builds the same Kestrel system,
// so a charted route means the same thing on every run.

export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function rngRange(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function rngPick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

export function rngShuffle(rng, list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const t = copy[i]; copy[i] = copy[j]; copy[j] = t;
  }
  return copy;
}

/** Smooth 1-D value noise for surface terrain: layered sine octaves, seeded by phase. */
export function makeTerrainNoise(seed) {
  const rng = makeRng(seed);
  const layers = [];
  for (let i = 0; i < 5; i += 1) {
    layers.push({ freq: 0.004 * Math.pow(2.1, i), amp: 46 / Math.pow(1.9, i), phase: rng() * Math.PI * 2 });
  }
  return function heightAt(x) {
    let y = 0;
    for (const layer of layers) y += Math.sin(x * layer.freq + layer.phase) * layer.amp;
    return y;
  };
}
