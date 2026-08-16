import { initState } from "../state.js";
import { step } from "../step.js";
import { setRandom, mulberry32 } from "../util.js";

export const HOUR = 3600;
export const SHIFT = 8 * HOUR;

/** Deterministic plant. Seed it so a failing run is reproducible. */
export function plant(recipe, seed = 1, opts = {}) {
  setRandom(mulberry32(seed));
  const s = initState(recipe);
  s.lineOn = opts.lineOn !== false;
  if (opts.variability === false) s.variability = false;
  Object.assign(s.set, opts.set || {});
  return s;
}

/** Advance `seconds` of plant time at 1 s resolution, as the UI does. */
export function run(s, seconds) {
  for (let i = 0; i < seconds; i++) step(s, 1);
  return s;
}

/** Count why bags failed, across the retained bag log. */
export function failTally(s) {
  const t = {};
  s.bags.forEach((b) => b.fails.forEach((f) => (t[f] = (t[f] || 0) + 1)));
  return t;
}
