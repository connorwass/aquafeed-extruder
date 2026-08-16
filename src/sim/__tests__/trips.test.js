/* Protections and constraints.

   Every one of these is a lesson the simulator is meant to teach: the die,
   the mill, the dryer bed and the bagger all cap the line, and pushing past
   any of them stops it. */

import { describe, it, expect } from "vitest";
import { frontEnd } from "../process.js";
import { RECIPES } from "../recipes.js";
import { plant, run, HOUR } from "./helpers.js";

describe("line trips", () => {
  it("trips on die pressure when a dry melt is pushed past die capacity", () => {
    /* Pressure comes from a thick melt forced through a fixed open area, so
       it takes rate AND dryness. Rate alone is only a warning (below). */
    const s = plant("tilapia", 1, { variability: false, set: { lineRate: 10, water: 0 } });

    run(s, 10 * 60);
    expect(s.lineOn).toBe(false);
    expect(s.trip).toMatch(/die pressure/);
  });

  it("warns but does not trip at maximum rate with normal conditioning", () => {
    const r = RECIPES.tilapia;
    const fe = frontEnd(r, { ...r.tune, lineRate: 10 }, null);
    /* 10 t/h through a 7.2 t/h die is uncomfortable, not a trip: the melt is
       wet enough to move. This is the envelope the operator has to learn. */
    expect(fe.dieCap).toBeLessThan(10);
    expect(fe.press).toBeGreaterThan(55);
    expect(fe.press).toBeLessThan(70);
  });

  it("trips on feed starvation when the mill cannot keep up", () => {
    /* 0.5 mm screen caps the mill at 4.5 t/h; asking 6.5 t/h drains the
       mash bin and starves the extruder. */
    const s = plant("barra", 1, { set: { screen: 0.5, lineRate: 6.5 } });
    run(s, 3 * HOUR);
    expect(s.lineOn).toBe(false);
    expect(s.trip).toMatch(/starved/);
  });

  it("does not trip at a rate the mill can sustain", () => {
    const s = plant("barra", 1, { set: { screen: 1.2, lineRate: 6.5 } });
    run(s, 3 * HOUR);
    expect(s.lineOn).toBe(true);
    expect(s.trip).toBeNull();
  });

  it("holds the batch rather than passing a part batch when a bin empties", () => {
    const s = plant("tilapia", 1);
    s.autoOrder = false;
    s.silos.wheat.kg = 40; // not enough to finish a 2 t batch on formula

    run(s, 20 * 60);
    expect(s.scale.held).toBe("Wheat");
    expect(s.scale.kg).toBeLessThan(2000);
    expect(s.alarms.some((a) => a.msg.includes("batch held") || a.msg.includes("Wheat"))).toBe(true);
  });

  it("restarts cleanly after a trip", () => {
    const s = plant("barra", 1, { set: { screen: 0.5, lineRate: 6.5 } });
    run(s, 3 * HOUR);
    expect(s.lineOn).toBe(false);

    /* Open the screen up and restart, as the hint text tells the operator. */
    s.set.screen = 2.0;
    s.set.lineRate = 6.0;
    s.lineOn = true;
    s.trip = null;
    s.starve = 0;
    run(s, 2 * HOUR);

    expect(s.lineOn).toBe(true);
    expect(s.totals.exRun).toBeGreaterThan(0);
  });

  it("counts trip downtime against availability", () => {
    const s = plant("barra", 1, { set: { screen: 0.5, lineRate: 6.5 } });
    run(s, 4 * HOUR);
    const shift = s.totals.run + s.totals.down;
    expect(s.totals.down).toBeGreaterThan(0);
    expect(s.totals.exRun / shift).toBeLessThan(1);
  });
});

describe("in-barrel oil", () => {
  it("collapses specific energy past 1%", () => {
    const r = RECIPES.salmon;
    const base = { ...r.tune, bOil: 0 };
    const skim = frontEnd(r, { ...base, bOil: 1 }, null);
    const heavy = frontEnd(r, { ...base, bOil: 3 }, null);

    expect(skim.slip).toBeLessThan(0.03);
    expect(heavy.slip).toBeGreaterThan(0.35);
    expect(heavy.sme).toBeLessThan(skim.sme * 0.7);
  });
});
