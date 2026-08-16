/* Material holding structures.

   Three of them, because the physics needs three:
     - FIFO lot queues (binPush/binDraw) for the mixed meal and mash bins, so a
       batch keeps its identity instead of being averaged away by the holdup
     - parcel queues with residence times (drainQueue) for the preconditioner,
       dryer and cooler, which is what gives the line its lag
     - perfectly-mixed pools (blend) where the holdup is small enough not to
       matter

   Everything also carries a recipe tally so a product changeover produces
   genuine transition material rather than silently regrading old product. */

import { gz, clamp } from "./util.js";

/** Quality keys that travel through the FIFO bins. */
export const QF = ["moist", "hard", "starchRel", "cpDM", "fatDM"];

/** Quality keys that travel through the finished pool and into a bag. */
export const QK = ["m", "oilPct", "dens", "pdi", "gelat", "len", "temp", "protein", "fat"];

export const rollLot = () => ({
  moist: clamp(gz() * 0.45, -1.1, 1.1),
  hard: clamp(gz() * 0.03, -0.075, 0.075),
  starch: clamp(gz() * 0.035, -0.09, 0.09),
  cp: clamp(gz() * 0.012, -0.03, 0.03),
});

/* ---------- recipe tallies ----------
   A tally is { recipeKey: kg }. Exact, composable, and at most three keys
   deep, so the arithmetic below stays cheap in the hot loop. */

export const recAdd = (tally, rec, kg) => {
  if (kg > 0 && rec) tally[rec] = (tally[rec] || 0) + kg;
  return tally;
};

export const recMerge = (target, src) => {
  for (const k in src) recAdd(target, k, src[k]);
  return target;
};

export function recScale(tally, factor) {
  for (const k in tally) {
    tally[k] *= factor;
    if (tally[k] < 1e-9) delete tally[k];
  }
  return tally;
}

export const recTotal = (tally) => {
  let t = 0;
  for (const k in tally) t += tally[k];
  return t;
};

/** The recipe holding the most mass, or null for an empty tally. */
export function recDominant(tally) {
  let rec = null, best = 0;
  for (const k in tally) if (tally[k] > best) { best = tally[k]; rec = k; }
  return rec;
}

/** Fraction of mass that is NOT the dominant recipe: 0 for clean product. */
export function recForeign(tally) {
  const tot = recTotal(tally);
  if (tot <= 0) return 0;
  let best = 0;
  for (const k in tally) if (tally[k] > best) best = tally[k];
  return 1 - best / tot;
}

/* ---------- FIFO lot bins ---------- */

const syncHead = (p) => {
  const head = p.lots[0];
  if (!head) return;
  QF.forEach((k) => (p[k] = head[k]));
  p.rec = head.rec;
};

export function binPush(p, kg, q, rec) {
  if (kg <= 0) return;
  const last = p.lots[p.lots.length - 1];
  const sameLot =
    last &&
    last.rec === rec &&
    Math.abs(last.moist - q.moist) < 1e-4 &&
    Math.abs(last.hard - q.hard) < 1e-7 &&
    Math.abs(last.cpDM - q.cpDM) < 1e-4;
  if (sameLot) last.kg += kg;
  else {
    const l = { kg, rec };
    QF.forEach((k) => (l[k] = q[k]));
    p.lots.push(l);
  }
  p.kg += kg;
  syncHead(p);
}

/**
 * Draw mass off the front of the bin.
 * Returns the mass-weighted quality of what came out, plus a `recKg` tally
 * so a draw spanning a changeover reports both recipes.
 */
export function binDraw(p, kg) {
  let need = kg;
  const acc = { kg: 0, recKg: {} };
  QF.forEach((k) => (acc[k] = p[k]));
  while (need > 1e-9 && p.lots.length) {
    const l = p.lots[0];
    const take = Math.min(need, l.kg);
    const tot = acc.kg + take;
    QF.forEach((k) => (acc[k] = (acc[k] * acc.kg + l[k] * take) / tot));
    recAdd(acc.recKg, l.rec, take);
    acc.kg = tot;
    l.kg -= take;
    need -= take;
    if (l.kg <= 1e-9) p.lots.shift();
  }
  p.kg = Math.max(0, p.kg - acc.kg);
  syncHead(p);
  return acc;
}

/* ---------- perfectly-mixed pools ---------- */

/**
 * Blend `kg` of quality `q` into `pool`, mass-weighted over `keys`.
 * Pass a `recKg` tally to keep the pool's recipe accounting exact.
 */
export function blend(pool, kg, q, keys, recKg) {
  const tot = pool.kg + kg;
  if (tot <= 0) return;
  keys.forEach((k) => {
    pool[k] = (pool[k] * pool.kg + q[k] * kg) / tot;
  });
  if (recKg) {
    if (!pool.recKg) pool.recKg = {};
    recMerge(pool.recKg, recKg);
  }
  pool.kg = tot;
}

/** Take mass off a pool, scaling its recipe tally to match. */
export function poolDraw(pool, kg) {
  if (pool.kg <= 0 || kg <= 0) return {};
  const frac = Math.min(1, kg / pool.kg);
  const out = {};
  if (pool.recKg) {
    for (const k in pool.recKg) out[k] = pool.recKg[k] * frac;
    recScale(pool.recKg, 1 - frac);
  }
  pool.kg = Math.max(0, pool.kg - kg);
  return out;
}

/* ---------- residence-time parcel queues ---------- */

const EMPTY = Object.freeze([]);

/**
 * Age every parcel by `dt` and pop those that have finished their residence.
 *
 * Drains from the front only, so parcels cannot overtake each other even if
 * the operator shortens the retention setpoint mid-run. That matches plug flow
 * through a dryer belt, and it keeps this O(discharged) rather than the two
 * full-array filter passes it replaces — the dryer queue reaches ~2000 parcels
 * at long retention and this runs up to 460 times a second at 60x.
 */
export function drainQueue(q, dt, hold = false) {
  for (let i = 0; i < q.length; i++) q[i].age += dt;
  if (hold) return EMPTY;
  let n = 0;
  while (n < q.length && q[n].age >= q[n].res) n++;
  return n ? q.splice(0, n) : EMPTY;
}

/** Total mass held in a parcel queue. */
export const queueKg = (q) => {
  let t = 0;
  for (let i = 0; i < q.length; i++) t += q[i].kg;
  return t;
};
