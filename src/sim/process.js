/* The process model. Pure functions, no state, no React.

   `frontEnd` is deliberately split in two at the barrel inlet:

     precondition()  everything upstream of the screw, which happens to the
                     material once and then travels with it
     extrude()       everything at the screw and die, which happens at the
                     moment the material arrives there

   That split is what makes preconditioner retention time mean anything. A
   parcel is conditioned on entry, sits for its residence, and is then extruded
   under whatever barrel setpoints are live when it reaches the screw — so
   changing the shaft speed takes a full retention time to show up at the
   dryer, which is the whole point of the unit. */

import { c01, clamp } from "./util.js";

export function fineness(screen, hard = 0) {
  const d50 = (100 + screen * 280) * (1 + hard * 1.6);
  return { d50, score: c01(1 - (d50 - 160) / 460) };
}

/** Die open area in mm² for a recipe's die plate. */
export const dieArea = (r) => r.holes * Math.PI * Math.pow(r.die / 2, 2);

/**
 * Conditioning: water, steam and retention applied to the mash.
 * `feed` is the mash bin quality, or null for recipe nominal.
 */
export function precondition(r, set, feed) {
  const mashM = feed ? feed.moist : r.mash;
  const starch = r.starch * (1 + (feed ? feed.starchRel : 0));
  const hard = feed ? feed.hard : 0;
  const preconM = mashM + set.water + set.steam * 0.95;
  const preconT = clamp(24 + set.steam * 7.0 - set.water * 0.9, 20, 98);
  const ret = clamp(320 - (set.preconRpm - 150) * 0.75, 50, 320);
  /* Water alone conditions cold. Steam carries the heat that cooks starch. */
  const condIdx =
    c01((ret - 60) / 170) * c01((preconT - 50) / 38) * c01((preconM - 15) / 10);
  return { mashM, starch, hard, preconM, preconT, ret, condIdx };
}

/**
 * Screw and die. `cond` is a conditioning snapshot from precondition() —
 * for a parcel, the one captured when it entered the preconditioner.
 */
export function extrude(r, set, cond) {
  const { preconM, preconT, condIdx, starch, hard } = cond;
  const heat = clamp((set.barrelT - 63) / 9, 0, 11);
  const bW = set.bWater || 0, bS = set.bSteam || 0, bO = set.bOil || 0;
  const mDie = preconM + bW + bS * 0.95;
  /* Oil in the barrel lubricates the screw. A skim is harmless, past about 1%
     the melt slips and mechanical energy falls away fast. */
  const slip = 0.02 * Math.min(bO, 1) + 0.18 * Math.max(0, bO - 1);
  const sme =
    26 *
    Math.pow(set.screw / 400, 0.9) *
    Math.pow(5 / Math.max(0.5, set.lineRate), 0.5) *
    Math.pow(24 / preconM, 1.0) *
    (1 - 0.012 * heat) *
    (1 + hard) *
    (1 - slip) *
    (1 - 0.03 * (bW + bS));
  const gelat = clamp(25 + 1.9 * sme + 22 * condIdx, 25, 99);
  const dieT = 50 + preconT * 0.5 + sme * 1.5 + heat * 2.5 + bS * 4 - bW * 1.6;
  /* Expansion peaks at 25.5% moisture at the die and falls away either side:
     too wet or too dry and the pellet collapses whatever the screw is doing. */
  const mFac = Math.exp(-Math.pow((mDie - 25.5) / 8, 2));
  const tFac = c01((dieT - 100) / 45);
  const ei = 1 + 1.2 * c01((sme - 6) / 24) * c01(starch / 22) * mFac * tFac;
  const dens0 = 800 / Math.pow(ei, 1.7);
  const flash = clamp((dieT - 100) * 0.085 + 1.2, 1, 9);
  const mExt = mDie - flash;
  const area = dieArea(r);
  const dieCap = area * 0.0026;
  const press =
    12 +
    30 *
      Math.pow(set.lineRate / dieCap, 1.4) *
      Math.pow(25 / mDie, 1.3) *
      Math.pow(135 / dieT, 0.7);
  const kW = sme * set.lineRate;
  return {
    heat, bW, bS, bO, mDie, slip, sme, gelat, dieT, ei, dens0, flash, mExt,
    dieArea: area, dieCap, press, kW, load: (kW / 250) * 100,
  };
}

/**
 * Steady-state front end: condition and extrude under the same live setpoints.
 * Used for the operator readouts, which predict where the line is heading.
 */
export function frontEnd(r, set, feed) {
  const cond = precondition(r, set, feed);
  return { ...cond, ...extrude(r, set, cond) };
}

export function pelletLength(r, set, densFinal) {
  const partDens = Math.max(150, densFinal) / 0.6;
  const V = ((set.lineRate * 1000) / 3600 / partDens) * 1e9;
  return V / (dieArea(r) * ((set.knife / 60) * 4));
}
