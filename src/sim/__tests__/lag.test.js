/* Transport lag.

   Guards the preconditioner fix. Conditioning happens to material once, on
   the way in, and travels with it; barrel setpoints act at the screw, at the
   moment the material arrives. A change to the first must take a full
   retention time to reach the die, and a change to the second must not.

   Before this was fixed, both acted instantly, and the preconditioner's
   retention setpoint had no effect on product at all. */

import { describe, it, expect } from "vitest";
import { plant, run, HOUR } from "./helpers.js";

/** Gelatinisation of the parcel most recently handed to the dryer. */
const atDie = (s) => s.dryerQ[s.dryerQ.length - 1].gelat;

/** Seconds until `probe` moves off its settled value, or null. */
function timeToMove(s, probe, settled, limit) {
  for (let i = 1; i <= limit; i++) {
    run(s, 1);
    if (Math.abs(probe(s) - settled) > 0.01) return i;
  }
  return null;
}

describe("transport lag", () => {
  /* Variability off: the only thing allowed to move the reading is the
     setpoint under test. */
  const settle = (over = {}) => run(plant("tilapia", 3, { variability: false, set: over }), 2 * HOUR);

  it("delays a conditioning change by the preconditioner retention time", () => {
    const s = settle();
    const retention = s.ex.ret;
    const before = atDie(s);

    s.set.steam = 2; // large conditioning change
    const moved = timeToMove(s, atDie, before, 900);

    expect(retention).toBeGreaterThan(200);
    expect(moved).not.toBeNull();
    expect(moved).toBeGreaterThanOrEqual(Math.floor(retention));
    expect(moved).toBeLessThan(retention + 30);
  });

  it("applies a barrel change immediately, because it acts at the screw", () => {
    const s = settle();
    const before = atDie(s);

    s.set.screw = 560;
    const moved = timeToMove(s, atDie, before, 300);

    expect(moved).toBeLessThanOrEqual(2);
  });

  it("makes shaft speed change the retention time", () => {
    const slow = settle({ preconRpm: 180 });
    const fast = settle({ preconRpm: 460 });
    expect(slow.ex.ret).toBeGreaterThan(fast.ex.ret + 100);
  });

  it("puts at least 20 minutes of product between the die and the bag", () => {
    const s = run(plant("tilapia", 4), 2 * HOUR);
    const bagged = s.totals.prod;
    /* Stop feeding: everything that reaches a bag from here was already in
       the line when the extruder stopped. */
    s.lineOn = false;
    run(s, 20 * 60);
    expect(s.totals.prod).toBeGreaterThan(bagged);
  });
});
