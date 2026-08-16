/* Shared numeric helpers and the simulation's random source.
   No React here, and nothing in sim/ may import from ui/. */

export const c01 = (v) => Math.max(0, Math.min(1, v));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : "--");

/* Every random draw in the model goes through `rand` so tests can seed it.
   Without this the calibration claims in the README are unverifiable: the
   same setpoints give a different shift every run. */
let _rand = Math.random;

export const rand = () => _rand();

/** Swap the random source. Call with no argument to restore Math.random. */
export function setRandom(fn) {
  _rand = fn || Math.random;
}

/** Small, fast, seedable PRNG. Deterministic for a given seed. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Approximately gaussian, mean 0. Three uniforms is close enough at the
   amplitudes used here and is cheap in the hot loop. */
export const gz = () => (rand() + rand() + rand() - 1.5) * 2;
