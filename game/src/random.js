// A small deterministic random source (mulberry32). Gameplay randomness —
// the AI's choices and the particle spreads — flows from one seeded stream,
// so a match replayed with the same seed plays out the same way.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A float in [lo, hi).
export function rngRange(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

// An integer in [lo, hi], both ends included.
export function rngInt(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

// True with probability p.
export function rngChance(rng, p) {
  return rng() < p;
}

// One element of a non-empty array.
export function rngPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
