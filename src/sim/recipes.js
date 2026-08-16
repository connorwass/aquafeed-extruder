/* Products, ingredient composition, and plant nameplate constants. */

export const RECIPES = {
  tilapia: {
    key: "tilapia",
    name: "Tilapia floater 4.0 mm",
    short: "TIL-4F",
    die: 4.0,
    holes: 220,
    starch: 38,
    mash: 9.5,
    mix: { fishmeal: 6, spc: 38, wheat: 54, vitmin: 1.2, pigment: 0.2, binder: 0.6 },
    spec: { dens: [320, 410], moist: [7.0, 9.5], oil: [6, 9], pdi: 94, gelat: 75, len: [3.4, 6.2], protein: [27.0, 30.5], fat: [7.5, 10.0], float: true },
    tune: { lineRate: 6, screw: 460, water: 8, steam: 8, preconRpm: 280, barrelT: 90, bWater: 0, bSteam: 0, bOil: 0, dryT: 105, dryR: 15, oil: 7, vac: 0.5, knife: 2600, air: 70, screen: 0.8, mixTime: 180 },
  },
  barra: {
    key: "barra",
    name: "Barramundi slow-sink 5.0 mm",
    short: "BAR-5S",
    die: 5.0,
    holes: 150,
    starch: 15,
    mash: 9.5,
    mix: { fishmeal: 24, spc: 52, wheat: 22, vitmin: 1.2, pigment: 0.2, binder: 0.6 },
    spec: { dens: [500, 620], moist: [6.5, 8.8], oil: [13, 17], pdi: 93, gelat: 68, len: [4.4, 7.6], protein: [37.0, 41.0], fat: [16.0, 19.0], float: false },
    tune: { lineRate: 6.5, screw: 420, water: 8, steam: 8, preconRpm: 250, barrelT: 99, bWater: 0, bSteam: 0, bOil: 0, dryT: 108, dryR: 16, oil: 15, vac: 0.7, knife: 1700, air: 70, screen: 0.8, mixTime: 180 },
  },
  salmon: {
    key: "salmon",
    name: "Salmon grower 9.0 mm",
    short: "SAL-9G",
    die: 9.0,
    holes: 60,
    starch: 13,
    mash: 9.5,
    mix: { fishmeal: 25, spc: 55, wheat: 18, vitmin: 1.2, pigment: 0.3, binder: 0.5 },
    spec: { dens: [460, 570], moist: [5.5, 7.6], oil: [25, 30], pdi: 95, gelat: 78, len: [7.4, 12.6], protein: [33.0, 37.0], fat: [28.0, 31.5], float: false },
    tune: { lineRate: 6.5, screw: 500, water: 7, steam: 9, preconRpm: 230, barrelT: 126, bWater: 0, bSteam: 0, bOil: 0.5, dryT: 115, dryR: 15, oil: 27, vac: 0.9, knife: 950, air: 75, screen: 0.8, mixTime: 210 },
  },
};

/* Dry-matter crude protein and fat per ingredient. */
export const COMP = {
  fishmeal: { cp: 65, fat: 9.0 },
  spc: { cp: 62, fat: 1.5 },
  wheat: { cp: 12, fat: 1.8 },
  vitmin: { cp: 0, fat: 0 },
  pigment: { cp: 0, fat: 0 },
  binder: { cp: 0, fat: 0 },
};

export const SCREENS = [0.5, 0.8, 1.2, 2.0];
export const GRIND_CAP = { 0.5: 4.5, 0.8: 7.0, 1.2: 10.0, 2.0: 14.0 };
export const NAMEPLATE = 7.5; // t/h design rate
export const CAPS = { scale: 2000, surge: 6000, mash: 5000, dryHold: 3000, finished: 3000 };

/** Recipe composition on a dry-matter basis, from actual mix percentages. */
export function nominal(r) {
  let cp = 0, fat = 0;
  Object.entries(r.mix).forEach(([k, pct]) => {
    cp += (pct / 100) * COMP[k].cp;
    fat += (pct / 100) * COMP[k].fat;
  });
  return { cp, fat };
}

/** Nominal (zero-variability) bin quality for a recipe. */
export const nom = (r) => ({
  moist: r.mash,
  hard: 0,
  starchRel: 0,
  cpDM: nominal(r).cp,
  fatDM: nominal(r).fat,
});
