/* Mass balance.

   Everything entering the line downstream of the mash bin must end up in a
   bag, up the dryer stack, or still inside the plant. Catches the whole class
   of bugs where a unit quietly creates or destroys product. */

import { describe, it, expect } from "vitest";
import { holdup } from "../step.js";
import { queueKg } from "../bins.js";
import { plant, run, HOUR } from "./helpers.js";

describe("mass balance", () => {
  it.each(["tilapia", "barra", "salmon"])("closes over a 4 h run (%s)", (key) => {
    const s = run(plant(key, 1), 4 * HOUR);
    const out = s.totals.prod + s.totals.evap + holdup(s);
    expect(out).toBeCloseTo(s.totals.massIn, 3);
  });

  it("removes water rather than dry matter in the dryer", () => {
    const s = run(plant("salmon", 2), 4 * HOUR);
    expect(s.totals.evap).toBeGreaterThan(0);
    /* Product leaves the die around 22% moisture and bags around 6%, so
       evaporation is a large but bounded fraction of what went in. */
    expect(s.totals.evap / s.totals.massIn).toBeGreaterThan(0.05);
    expect(s.totals.evap / s.totals.massIn).toBeLessThan(0.35);
  });

  it("does not let holdup grow without bound at a sustainable rate", () => {
    const s = run(plant("tilapia", 3), 2 * HOUR);
    const mid = holdup(s);
    run(s, 2 * HOUR);
    /* Steady state: what is in the line should be stable, not accumulating. */
    expect(holdup(s)).toBeLessThan(mid * 1.5 + 500);
  });

  it("empties the queues when the line stops and drains", () => {
    const s = run(plant("barra", 4), 2 * HOUR);
    expect(queueKg(s.precon)).toBeGreaterThan(0);
    s.lineOn = false;
    run(s, 90 * 60);
    expect(queueKg(s.precon)).toBe(0);
    expect(queueKg(s.dryerQ)).toBe(0);
    expect(queueKg(s.coolerQ)).toBe(0);
  });

  it("accounts for oil put in the barrel as well as at the coater", () => {
    const s = run(plant("salmon", 5), 3 * HOUR); // salmon ships with 0.5% barrel oil
    expect(s.set.bOil).toBeGreaterThan(0);
    expect(s.totals.oilUsed).toBeGreaterThan(0);
    const out = s.totals.prod + s.totals.evap + holdup(s);
    expect(out).toBeCloseTo(s.totals.massIn, 3);
  });
});
