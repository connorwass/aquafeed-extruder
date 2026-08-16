/* Live operator advice: what is wrong right now and what to move.
   Pure logic, so the hint overlay stays presentational. */

import { f } from "./util.js";

export function diagnose(s, r, fe, set, liveSurf) {
  const q = s.finished, sp = r.spec, out = [];
  if (!s.lineOn) out.push(["Line is stopped", "Press Start line, then let the first product work through to the bagger before judging anything."]);
  if (q.kg > 0 || s.counts.good + s.counts.off > 0) {
    if (q.dens < sp.dens[0]) out.push(["Density low, pellet over-expanded", "Drop screw speed about 40 rpm or lift line rate 0.5 t/h."]);
    if (q.dens > sp.dens[1]) out.push(["Density high, pellet under-expanded", "Raise screw speed, or pull line rate back, and check preconditioner moisture is 24 to 27%."]);
    if (q.m > sp.moist[1]) out.push(["Product too wet", "Add 5°C dryer temperature or 2 min retention. Check the dryer bed is not overloaded."]);
    if (q.m < sp.moist[0]) out.push(["Product over-dried", "Back the dryer off. You are burning gas and making fines."]);
    if (q.oilPct < sp.oil[0]) out.push(["Oil under spec", "Raise the coater oil setpoint."]);
    if (q.oilPct > sp.oil[1]) out.push(["Oil over spec", "Lower the coater oil setpoint."]);
    if (q.pdi < sp.pdi) out.push(["Durability under spec", "Finer mill screen, longer preconditioner retention, and avoid drying below 6%."]);
    if (q.len < sp.len[0]) out.push(["Pellets too short", "Slow the knife."]);
    if (q.len > sp.len[1]) out.push(["Pellets too long", "Speed the knife up."]);
    if ((q.dens < 430) !== sp.float) out.push([sp.float ? "Product is not floating" : "Product is floating and should sink", sp.float ? "More expansion: raise screw speed or lower line rate until density is under 430 g/L." : "Less expansion: lower screw speed or raise line rate."]);
  }
  if (fe.gelat < sp.gelat) out.push(["Gelatinisation under spec", "More steam, slower preconditioner shaft, or more screw speed."]);
  if (liveSurf > 0.5) out.push(["Oil will not absorb", "Expand the pellet more at the die, or deepen the vacuum, or cut the oil setpoint back to " + f(set.oil - liveSurf, 1) + "%."]);
  if (s.lineOn && fe.press > 55) out.push(["Die pressure climbing", "Reduce line rate, or add moisture at the preconditioner to thin the melt. It trips at 70 bar."]);
  if (s.lineOn && fe.load > 92) out.push(["Extruder motor loaded up", "Reduce screw speed or line rate. It trips at 108%."]);
  if (q.protein < sp.protein[0]) out.push(["Protein under label", "Nothing downstream can add protein. Check the batch analysis for a light lot, and pull oil or moisture back so the recipe is diluted less."]);
  if (q.protein > sp.protein[1]) out.push(["Protein over label", "You are giving away expensive protein. Usually means the product is drier or leaner than target."]);
  if (q.fat < sp.fat[0] || q.fat > sp.fat[1]) out.push(["Fat off label", "Fat is set by coater oil plus barrel oil plus what the meal brings in. Adjust the coater setpoint."]);
  if (set.bOil > 1) out.push(["Barrel oil too high", "The screw is slipping and you have lost " + f((0.02 * Math.min(set.bOil, 1) + 0.18 * Math.max(0, set.bOil - 1)) * 100, 0) + "% of your specific energy. Pull barrel oil back to 1% or less and put the rest on at the coater."]);
  if (s.scale.held) out.push(["Batch held, " + s.scale.held + " empty", "The weighment stops where it is and will not pass a part batch to the mixer. Order a truck on the intake panel. Until it lands the bins keep draining and the extruder will trip on feed starvation."]);
  if (s.mash.kg < 600) out.push(["Mash bin running down", "The mill cannot keep up. Open the screen up a size or reduce line rate."]);
  return out;
}
