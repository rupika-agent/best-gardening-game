// Moonpetal Garden — deterministic seeded random numbers.
// mulberry32: small, fast, and fully reproducible from one 32-bit seed, so the same
// seed always deals the same weather, pests and shot-mode scenes.

export function makeRng(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [min, max] inclusive from a rng function.
export function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one element of an array.
export function randomChoice(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

// True with the given probability (0..1).
export function randomChance(rng, probability) {
  return rng() < probability;
}

// A Fisher-Yates shuffle that consumes the rng in order, so it is reproducible too.
export function shuffleInPlace(rng, items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}
