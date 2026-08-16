/* The calibration guarantee: every shipped recipe runs a full shift at its
   own setpoints, with raw material variability on, without making a single
   off-spec bag. This is the test that stops a model tweak quietly ruining a
   product. */

import { describe, it, expect } from "vitest";
import { RECIPES } from "../recipes.js";
import { plant, run, failTally, SHIFT } from "./helpers.js";

const SEEDS = [1, 2, 3, 4, 5];

describe.each(Object.keys(RECIPES))("%s at shipped setpoints", (key) => {
  const r = RECIPES[key];

  it.each(SEEDS)("makes only on-spec bags over an 8 h shift (seed %i)", (seed) => {
    const s = run(plant(key, seed), SHIFT);

    expect(s.counts.good + s.counts.off).toBeGreaterThan(20);
    expect({ off: s.counts.off, why: failTally(s) }).toEqual({ off: 0, why: {} });
  });

  it("holds every quality attribute inside spec", () => {
    const s = run(plant(key, 1), SHIFT);
    const q = s.finished;

    expect(q.dens).toBeGreaterThanOrEqual(r.spec.dens[0]);
    expect(q.dens).toBeLessThanOrEqual(r.spec.dens[1]);
    expect(q.m).toBeGreaterThanOrEqual(r.spec.moist[0]);
    expect(q.m).toBeLessThanOrEqual(r.spec.moist[1]);
    expect(q.protein).toBeGreaterThanOrEqual(r.spec.protein[0]);
    expect(q.protein).toBeLessThanOrEqual(r.spec.protein[1]);
    expect(q.fat).toBeGreaterThanOrEqual(r.spec.fat[0]);
    expect(q.fat).toBeLessThanOrEqual(r.spec.fat[1]);
    expect(q.pdi).toBeGreaterThanOrEqual(r.spec.pdi);
  });

  it("produces the buoyancy the product is sold as", () => {
    const s = run(plant(key, 2), SHIFT);
    expect(s.finished.dens < 430).toBe(r.spec.float);
  });

  it("never produces a non-finite quality value", () => {
    const s = run(plant(key, 3), SHIFT);
    /* Guards the failure mode the three attribute lists invite: miss a key in
       QF, QK or a blend() call and the value silently becomes NaN at the bag. */
    Object.entries(s.finished).forEach(([k, v]) => {
      if (typeof v === "number") expect(Number.isFinite(v), k).toBe(true);
    });
  });
});
