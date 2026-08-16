/* One simulation tick. Pure JS — no React, no DOM.
   `dt` is seconds of plant time, always <= 1 so the discrete units behave. */

import { c01, clamp, f, gz, rand } from "./util.js";
import { RECIPES, COMP, CAPS, GRIND_CAP } from "./recipes.js";
import {
  QK, rollLot, binPush, binDraw, blend, poolDraw, drainQueue, queueKg,
  recAdd, recScale, recTotal, recDominant, recForeign,
} from "./bins.js";
import { fineness, precondition, extrude, frontEnd, pelletLength } from "./process.js";
import { addAlarm, tripLine } from "./state.js";

/** Bags with more than this fraction of off-recipe material are transition. */
const CHANGEOVER_LIMIT = 0.02;

export function step(s, dt) {
  const r = RECIPES[s.recipe];
  const set = s.set;
  s.t += dt;
  if (s.lineOn) { s.totals.run += dt; s.started = true; } else if (s.started) s.totals.down += dt;
  s.flow = {};

  /* ---------- intake / auto reorder ---------- */
  const stocks = [...Object.values(s.silos), ...Object.values(s.micro)];
  const stockKeys = [...Object.keys(s.silos), ...Object.keys(s.micro)];
  stocks.forEach((v, i) => {
    const k = stockKeys[i];
    if (v.eta > 0) {
      v.eta -= dt;
      if (v.eta <= 0) {
        v.kg = v.cap; v.eta = 0; v.q = rollLot();
        addAlarm(s, "del" + k, "info", v.name + " delivery received — new lot");
      }
    } else if (s.autoOrder && v.kg < v.cap * 0.25) {
      v.eta = 240;
    } else if (v.kg <= 0) {
      addAlarm(s, "out" + k, "alarm", v.name + " empty — batching stopped");
    } else if (v.kg < v.cap * 0.12) {
      addAlarm(s, "low" + k, "warn", v.name + " low");
    }
  });
  if (s.oilTank.eta > 0) {
    s.oilTank.eta -= dt;
    if (s.oilTank.eta <= 0) { s.oilTank.kg = s.oilTank.cap; s.oilTank.eta = 0; }
  } else if (s.autoOrder && s.oilTank.kg < s.oilTank.cap * 0.2) s.oilTank.eta = 300;

  /* ---------- batching ---------- */
  if (s.scale.state === "weigh") {
    const rate = CAPS.scale / 70;
    const want = Math.min(rate * dt, CAPS.scale - s.scale.kg);
    /* Every ingredient has to cover its share or nothing moves. A part batch
       is off formula, so it is held on the scale rather than passed on. */
    let short = null;
    Object.entries(r.mix).forEach(([ing, pct]) => {
      const bin = s.silos[ing] || s.micro[ing];
      if (bin.kg < (want * pct) / 100 - 1e-9) short = short || bin.name;
    });
    if (short) {
      s.scale.held = short;
      addAlarm(s, "batchhold", "alarm", short + " empty — batch held at " + f(s.scale.kg, 0) + " kg, mixer will not take a part batch");
    } else {
      s.scale.held = null;
      let got = 0;
      Object.entries(r.mix).forEach(([ing, pct]) => {
        const bin = s.silos[ing] || s.micro[ing];
        const need = (want * pct) / 100;
        bin.kg -= need;
        got += need;
      });
      s.scale.kg += got;
    }
    if (s.scale.kg >= CAPS.scale - 1) {
      s.scale.state = "ready";
      s.scale.err = (rand() - 0.5) * 8;
      s.scale.rec = s.recipe;
      const V = s.variability ? 1 : 0;
      let mo = 0, hd = 0, st = 0, tot = 0, cp = 0, fat = 0;
      Object.entries(r.mix).forEach(([ing, pct]) => {
        const bin = s.silos[ing] || s.micro[ing];
        mo += pct * bin.q.moist; hd += pct * bin.q.hard; st += pct * bin.q.starch; tot += pct;
        cp += (pct / 100) * COMP[ing].cp * (1 + V * bin.q.cp);
        fat += (pct / 100) * COMP[ing].fat * (1 + V * bin.q.cp * 1.5);
      });
      s.scale.q = {
        moist: r.mash + V * (mo / tot + gz() * 0.3),
        hard: V * (hd / tot + gz() * 0.018),
        starchRel: V * (st / tot + gz() * 0.02),
        cpDM: cp * (1 + V * gz() * 0.006),
        fatDM: fat * (1 + V * gz() * 0.01),
      };
    }
    s.flow.batch = !short && s.scale.kg < CAPS.scale;
  }
  if (s.scale.state === "ready" && s.mixer.state === "idle" && s.mixer.kg < 1) {
    s.mixer.kg = s.scale.kg;
    s.mixer.q = { ...s.scale.q };
    s.mixer.rec = s.scale.rec;
    s.scale.kg = 0; s.scale.state = "weigh"; s.scale.count++;
    s.mixer.state = "mixing"; s.mixer.timer = set.mixTime;
  }

  /* ---------- mixer ---------- */
  if (s.mixer.state === "mixing") {
    s.mixer.timer -= dt;
    if (s.mixer.timer <= 0) {
      s.mixer.state = "discharge";
      s.mixer.cv = clamp(2.5 + 620 / set.mixTime, 3, 22);
      s.mixer.count++;
    }
  } else if (s.mixer.state === "discharge") {
    const move = Math.min((CAPS.scale / 45) * dt, s.mixer.kg, CAPS.surge - s.surge.kg);
    s.mixer.kg -= move;
    binPush(s.surge, move, s.mixer.q, s.mixer.rec);
    s.flow.mixer = move > 0;
    if (s.mixer.kg <= 0.5) { s.mixer.kg = 0; s.mixer.state = "idle"; }
    if (s.surge.kg >= CAPS.surge - 1) addAlarm(s, "surgefull", "info", "Mixed meal bin full — mixer waiting");
  }

  /* ---------- grinding ---------- */
  const gcap = (GRIND_CAP[set.screen] * 1000) / 3600;
  const g = Math.min(gcap * dt, s.surge.kg, CAPS.mash - s.mash.kg);
  if (g > 0) {
    const drawn = binDraw(s.surge, g);
    /* Split the transfer per recipe so mash lots stay homogeneous and the
       changeover tally survives the mill. */
    for (const rec in drawn.recKg) binPush(s.mash, drawn.recKg[rec], drawn, rec);
  }
  s.grindRate = (g / dt) * 3.6;
  s.flow.grind = g > 0;
  const fin = fineness(set.screen, s.mash.hard);
  s.totals.energy += (g / 1000) * (12 * Math.pow(0.8 / set.screen, 0.7));

  /* ---------- live front-end readout ----------
     Steady-state prediction under current setpoints: what the operator sees,
     and what the pressure and load alarms trip on. */
  const fe = frontEnd(r, set, s.mash);
  s.ex = {
    ...s.ex,
    sme: fe.sme, press: fe.press, load: fe.load, dieT: fe.dieT, ei: fe.ei,
    gelat: fe.gelat, preconM: fe.preconM, preconT: fe.preconT, ret: fe.ret,
    mashM: fe.mashM,
  };

  /* ---------- extruder feed + preconditioner ---------- */
  if (s.lineOn) {
    const want = ((set.lineRate * 1000) / 3600) * dt;
    const got = Math.min(want, s.mash.kg);
    s.flow.feed = got > 0;
    if (got < want * 0.9) { s.starve += dt; addAlarm(s, "starve", "warn", "Extruder feed starving — mash bin low"); }
    else s.starve = 0;
    if (s.starve > 25) tripLine(s, "extruder feed starved");
    if (got > 0) {
      const drawn = binDraw(s.mash, got);
      /* Composition comes from the material, die geometry from the machine.
         During a changeover those are different recipes. */
      const matRec = recDominant(drawn.recKg) || s.recipe;
      const cond = precondition(RECIPES[matRec], set, drawn);
      cond.fine = fineness(set.screen, drawn.hard).score;

      s.totals.exKg += got;
      s.totals.exRun += dt;
      const wKg = (got * set.water) / 100;
      const sKg = (got * set.steam) / 100;
      s.totals.water += wKg;
      s.totals.steam += sKg;
      s.totals.massIn += got + wKg + sKg;
      s.precon.push({
        kg: got + wKg + sKg,
        age: 0,
        res: cond.ret,
        cond,
        cpDM: drawn.cpDM,
        fatDM: drawn.fatDM,
        recKg: { ...drawn.recKg },
      });
    }
    s.totals.energy += (fe.kW * dt) / 3600;
    if (fe.press > 70) tripLine(s, "die pressure high " + f(fe.press, 0) + " bar");
    else if (fe.press > 55) addAlarm(s, "press", "warn", "Die pressure high — " + f(fe.press, 0) + " bar");
    if (fe.load > 108) tripLine(s, "extruder motor overload " + f(fe.load, 0) + "%");
    else if (fe.load > 92) addAlarm(s, "load", "warn", "Extruder motor load " + f(fe.load, 0) + "%");
    if (fe.preconM < 19) addAlarm(s, "wetlow", "warn", "Preconditioner moisture low — poor gelatinisation");
    if (set.bOil > 1) addAlarm(s, "slip", "warn", "Barrel oil " + f(set.bOil, 1) + "% — screw slipping, " + f(fe.slip * 100, 0) + "% of mechanical energy lost");
  }

  /* ---------- preconditioner discharge -> extruder -> dryer ----------
     Each parcel is extruded under the barrel setpoints live at the moment it
     reaches the screw, but with the conditioning it actually received on the
     way in. That is what makes retention time matter. */
  const dryerKg = queueKg(s.dryerQ);
  const blockDown = s.finished.kg > CAPS.finished * 0.98;

  drainQueue(s.precon, dt).forEach((p) => {
    const ex = extrude(r, set, p.cond);
    const dm = p.kg * (1 - p.cond.preconM / 100);
    const mExt = Math.max(4, ex.mExt);
    const kg = dm / (1 - mExt / 100);
    s.totals.evap += p.kg - kg;

    const iWant = (kg * (set.bOil || 0)) / 100;
    const iOilKg = Math.min(iWant, s.oilTank.kg);
    s.oilTank.kg -= iOilKg;
    s.totals.oilUsed += iOilKg;
    s.totals.massIn += iOilKg;
    const kgT = kg + iOilKg;

    const recKg = p.recKg;
    if (kgT > 0) recScale(recKg, kgT / Math.max(1e-9, recTotal(recKg)));

    s.dryerQ.push({
      kg: kgT, age: 0, res: set.dryR * 60,
      m: mExt, ei: ex.ei, gelat: ex.gelat, dens0: ex.dens0, temp: ex.dieT,
      fine: p.cond.fine, iOil: (iOilKg / kgT) * 100,
      cpDM: p.cpDM, fatDM: p.fatDM, recKg,
    });
    s.flow.extrude = true;
  });

  /* ---------- dryer ---------- */
  const load = dryerKg / CAPS.dryHold;
  if (load > 1.02) addAlarm(s, "dryload", "warn", "Dryer bed overloaded — " + f(load * 100, 0) + "%");
  const effR = load > 1 ? 1 / load : 1;

  drainQueue(s.dryerQ, dt, blockDown).forEach((p) => {
    const R = (p.res / 60) * effR;
    const mDry = 5 + (p.m - 5) * Math.exp(-0.1 * R * ((set.dryT - 45) / 70));
    const dm = p.kg * (1 - p.m / 100);
    const kg = dm / (1 - mDry / 100);
    s.totals.evap += p.kg - kg;
    s.totals.energy += (p.kg - kg) * 0.85;
    const recKg = p.recKg;
    recScale(recKg, kg / Math.max(1e-9, recTotal(recKg)));
    blend(
      s.dryOut, kg,
      { m: mDry, ei: p.ei, gelat: p.gelat, dens0: p.dens0, temp: set.dryT - 22, fine: p.fine, iOil: p.iOil, cpDM: p.cpDM, fatDM: p.fatDM },
      ["m", "ei", "gelat", "dens0", "temp", "fine", "iOil", "cpDM", "fatDM"],
      recKg
    );
    s.flow.dry = true;
  });

  /* ---------- vacuum coater (batch) ---------- */
  const CB = 500;
  const co = s.coater;
  if (co.state === "idle" && s.dryOut.kg > 20) co.state = "fill";
  if (co.state === "fill") {
    const move = Math.min(8 * dt, s.dryOut.kg, CB - co.kg);
    if (move > 0) {
      const rk = poolDraw(s.dryOut, move);
      co.kg += move;
      if (!co.recKg) co.recKg = {};
      for (const k in rk) recAdd(co.recKg, k, rk[k]);
    }
    s.flow.coatIn = move > 0;
    if (co.kg >= CB - 1 || (s.dryOut.kg < 1 && co.kg > CB * 0.6)) {
      co.state = "vacuum"; co.timer = 25;
      co.q = {
        m: s.dryOut.m, ei: s.dryOut.ei, gelat: s.dryOut.gelat, dens0: s.dryOut.dens0,
        temp: s.dryOut.temp, fine: s.dryOut.fine, iOil: s.dryOut.iOil,
        cpDM: s.dryOut.cpDM, fatDM: s.dryOut.fatDM,
      };
    }
  } else if (co.state === "vacuum") {
    co.timer -= dt;
    if (co.timer <= 0) { co.state = "spray"; co.timer = 30; }
  } else if (co.state === "spray") {
    co.timer -= dt;
    const oilNeed = ((co.kg * set.oil) / 100 / 30) * dt;
    const take = Math.min(oilNeed, s.oilTank.kg);
    s.oilTank.kg -= take;
    co.oilAdded = (co.oilAdded || 0) + take;
    s.totals.massIn += take;
    if (s.oilTank.kg <= 0) addAlarm(s, "oilout", "alarm", "Fish oil tank empty");
    if (co.timer <= 0) { co.state = "soak"; co.timer = 35; }
  } else if (co.state === "soak") {
    co.timer -= dt;
    if (co.timer <= 0) {
      const q = co.q;
      const maxOil = (8 + 40 * c01((q.ei - 1.05) / 0.75)) * (0.62 + 0.38 * set.vac);
      const coatPct = ((co.oilAdded || 0) / Math.max(1, co.kg)) * 100;
      const oilPct = coatPct + (q.iOil || 0);
      /* Oil the pellet cannot absorb sits on the surface, leaches in the bag
         and costs durability. */
      const surf = Math.max(0, coatPct - maxOil);
      const dens = q.dens0 + Math.min(coatPct, maxOil) * 4.5 + surf * 1.6;
      const mFinal = (q.m * 100) / (100 + coatPct) - 0.35;
      const pdi = clamp(
        80 + 0.13 * q.gelat + 9 * (q.fine !== undefined ? q.fine : fin.score) -
        16 * Math.max(0, q.ei - 1.85) - 1.6 * Math.max(0, 6 - mFinal) - surf * 0.9,
        45, 99.4
      );
      const fracD = c01(1 - mFinal / 100 - oilPct / 100);
      const protein = q.cpDM * fracD;
      const fat = q.fatDM * fracD + oilPct;
      const kg = co.kg + (co.oilAdded || 0);
      const len = pelletLength(r, set, dens);

      const recKg = co.recKg || {};
      recScale(recKg, kg / Math.max(1e-9, recTotal(recKg)));

      s.ex.maxOil = maxOil; s.ex.surfOil = surf; co.surfLast = surf;
      s.totals.oilUsed += co.oilAdded || 0;
      if (surf > 1) addAlarm(s, "surfoil", "warn", "Oil not absorbed — " + f(surf, 1) + "% free surface oil");
      s.coolerQ.push({
        kg, age: 0, res: 300, m: mFinal, oilPct, dens, pdi,
        gelat: q.gelat, len, temp: q.temp, protein, fat, recKg,
      });
      co.kg = 0; co.oilAdded = 0; co.recKg = {}; co.batches++; co.state = "idle";
      s.flow.coatOut = true;
    }
  }

  /* ---------- cooler ---------- */
  drainQueue(s.coolerQ, dt, blockDown).forEach((p) => {
    const tOut = 26 + (p.temp - 26) * Math.exp(-0.03 * set.air * (p.res / 300));
    if (tOut > 40) addAlarm(s, "hotprod", "warn", "Product leaving cooler at " + f(tOut, 0) + "°C");
    blend(s.finished, p.kg, { ...p, temp: tOut }, QK, p.recKg);
    s.flow.cool = true;
  });
  if (blockDown) {
    s.block += dt;
    addAlarm(s, "block", "warn", "Finished bin full — bagging cannot keep up");
    if (s.block > 90) tripLine(s, "downstream blocked");
  } else s.block = 0;

  /* ---------- bulk bagging ---------- */
  const b = s.bag;
  if (b.state === "filling") {
    const move = Math.min((12000 / 3600) * dt, s.finished.kg, b.size - b.kg);
    if (move > 0) {
      if (!b.acc) {
        b.acc = { kg: 0, m: 0, oilPct: 0, dens: 0, pdi: 0, gelat: 0, len: 0, temp: 0, protein: 0, fat: 0, recKg: {} };
      }
      const rk = poolDraw(s.finished, move);
      blend(b.acc, move, s.finished, QK, rk);
      b.kg += move;
      s.flow.bag = true;
    }
    if (b.kg >= b.size - 0.5) {
      const q = b.acc;
      /* Grade against the recipe the material was actually made to, not
         whatever is selected now. */
      const bagRec = recDominant(q.recKg) || s.recipe;
      const br = RECIPES[bagRec];
      const sp = br.spec;
      const foreign = recForeign(q.recKg);
      const fails = [];
      if (q.dens < sp.dens[0] || q.dens > sp.dens[1]) fails.push("density");
      if (q.m < sp.moist[0] || q.m > sp.moist[1]) fails.push("moisture");
      if (q.oilPct < sp.oil[0] || q.oilPct > sp.oil[1]) fails.push("oil");
      if (q.pdi < sp.pdi) fails.push("durability");
      if (q.gelat < sp.gelat) fails.push("gelatinisation");
      if (q.len < sp.len[0] || q.len > sp.len[1]) fails.push("length");
      if (q.protein < sp.protein[0] || q.protein > sp.protein[1]) fails.push("protein");
      if (q.fat < sp.fat[0] || q.fat > sp.fat[1]) fails.push("fat");
      /* Transition material off a product changeover is downgraded, the way a
         real mill treats it, rather than silently graded to either spec. */
      if (foreign > CHANGEOVER_LIMIT) fails.push("changeover");
      const ok = fails.length === 0;
      s.bags.unshift({
        n: s.counts.good + s.counts.off + 1, t: s.t, ok, fails,
        q: { ...q }, rec: br.short, recipe: bagRec, foreign,
      });
      if (s.bags.length > 14) s.bags.pop();
      if (ok) s.counts.good++; else s.counts.off++;
      if (!ok) addAlarm(s, "offspec" + (s.counts.off % 3), "warn", "Bag " + (s.counts.good + s.counts.off) + " off spec: " + fails.join(", "));
      s.totals.prod += b.kg;
      b.kg = 0; b.acc = null; b.state = "change"; b.timer = 40;
    }
  } else if (b.state === "change") {
    b.timer -= dt;
    if (b.timer <= 0) b.state = "filling";
  }

  /* ---------- history ---------- */
  if (s.t - s.lastHist > 15) {
    s.lastHist = s.t;
    s.hist.push({
      t: s.t,
      rate: s.lineOn ? set.lineRate : 0,
      dens: s.finished.dens,
      moist: s.finished.m,
      pdi: s.finished.pdi,
      sme: s.lineOn ? fe.sme : 0,
      press: s.lineOn ? fe.press : 0,
      mash: s.mash.moist,
      protein: s.finished.protein,
    });
    if (s.hist.length > 240) s.hist.shift();
  }
}

/** Mass currently held between the mash bin and the bag. For mass balance. */
export function holdup(s) {
  return (
    queueKg(s.precon) + queueKg(s.dryerQ) + queueKg(s.coolerQ) +
    s.dryOut.kg + s.coater.kg + (s.coater.oilAdded || 0) + s.finished.kg + s.bag.kg
  );
}
