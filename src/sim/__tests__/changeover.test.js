/* Product changeover.

   Switching product mid-run does not teleport the line. Material already in
   the bins and queues was made to the old recipe, and the two mix on the way
   through. Mixed material is downgraded rather than graded to either spec —
   which is what a real mill does with transition product. */

import { describe, it, expect } from "vitest";
import { RECIPES } from "../recipes.js";
import { recDominant, recForeign } from "../bins.js";
import { plant, run, HOUR } from "./helpers.js";

function changeTo(s, key) {
  s.recipe = key;
  s.set = { ...RECIPES[key].tune, mixTime: s.set.mixTime };
  return s;
}

describe("product changeover", () => {
  it("downgrades transition bags, then recovers to the new product", () => {
    const s = run(plant("tilapia", 7), 4 * HOUR);
    expect(s.counts.off).toBe(0);

    const cleanBefore = s.counts.good;
    changeTo(s, "salmon");
    run(s, 8 * HOUR);

    /* Some bags were downgraded for changeover... */
    expect(s.counts.off).toBeGreaterThan(0);

    /* ...and the line came good again on the new product. */
    const latest = s.bags[0];
    expect(latest.recipe).toBe("salmon");
    expect(latest.ok).toBe(true);
    expect(latest.foreign).toBe(0);
    expect(s.counts.good).toBeGreaterThan(cleanBefore);
  });

  it("grades a bag against the recipe it was made to, not the one selected", () => {
    const s = run(plant("tilapia", 7), 4 * HOUR);
    changeTo(s, "salmon");
    /* Immediately after the switch, product reaching the bagger is still
       tilapia. It must not be failed against the salmon spec. */
    run(s, 10 * 60);
    const tilapiaBags = s.bags.filter((b) => b.recipe === "tilapia" && b.foreign === 0);
    expect(tilapiaBags.length).toBeGreaterThan(0);
    tilapiaBags.forEach((b) => expect(b.fails).not.toContain("changeover"));
  });

  it("flags mixed bags as changeover", () => {
    const s = run(plant("barra", 5), 4 * HOUR);
    changeTo(s, "tilapia");
    run(s, 6 * HOUR);
    const mixed = s.bags.concat().filter((b) => b.foreign > 0.02);
    mixed.forEach((b) => expect(b.fails).toContain("changeover"));
  });

  it("keeps the recipe tally consistent with mass throughout", () => {
    const s = run(plant("tilapia", 9), 3 * HOUR);
    changeTo(s, "barra");

    /* Sample continuously rather than once: the bagger empties the finished
       bin regularly, so a single end-of-run check often lands on an empty
       pool and proves nothing. */
    let checked = 0;
    for (let i = 0; i < 2 * HOUR; i++) {
      run(s, 1);
      if (i % 30) continue;
      const tally = s.finished.recKg;
      const tallied = Object.values(tally).reduce((a, b) => a + b, 0);
      expect(tallied).toBeCloseTo(s.finished.kg, 3);
      if (s.finished.kg > 1) {
        expect(["tilapia", "barra"]).toContain(recDominant(tally));
        expect(recForeign(tally)).toBeGreaterThanOrEqual(0);
        expect(recForeign(tally)).toBeLessThanOrEqual(1);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(10);
  });
});
