/* Initial plant state, alarms and trips. */

import { RECIPES, CAPS, nominal, nom } from "./recipes.js";
import { rollLot } from "./bins.js";

export function initState(key = "tilapia") {
  const r = RECIPES[key];
  const startQ = nom(r);
  return {
    t: 0, running: true, speed: 5, lineOn: false, trip: null, recipe: key,
    set: { ...r.tune },
    autoOrder: true, variability: true,
    silos: {
      fishmeal: { kg: 42000, cap: 60000, name: "Fishmeal", eta: 0, q: rollLot() },
      spc: { kg: 51000, cap: 60000, name: "Soy protein conc.", eta: 0, q: rollLot() },
      wheat: { kg: 47000, cap: 60000, name: "Wheat", eta: 0, q: rollLot() },
    },
    micro: {
      vitmin: { kg: 1500, cap: 2000, name: "Vit/min premix", eta: 0, q: rollLot() },
      pigment: { kg: 900, cap: 1200, name: "Astaxanthin", eta: 0, q: rollLot() },
      binder: { kg: 1100, cap: 1500, name: "Binder", eta: 0, q: rollLot() },
    },
    oilTank: { kg: 24000, cap: 30000, eta: 0 },
    scale: {
      kg: 0, state: "weigh", timer: 0, count: 0, err: 0, held: null, rec: key,
      q: { ...startQ },
    },
    mixer: { kg: 0, state: "idle", timer: 0, count: 0, cv: 0, rec: key, q: { ...startQ } },

    /* FIFO lot bins — each lot carries the recipe it was batched under */
    surge: { kg: 1800, rec: key, ...startQ, lots: [{ kg: 1800, rec: key, ...startQ }] },
    mash: { kg: 2600, rec: key, ...startQ, lots: [{ kg: 2600, rec: key, ...startQ }] },

    grindRate: 0,

    /* residence-time parcel queues */
    precon: [], dryerQ: [], coolerQ: [],

    /* perfectly-mixed pools — recKg is the mass tally per recipe */
    dryOut: {
      kg: 0, m: 12, ei: 1.4, gelat: 80, dens0: 420, temp: 90, fine: 0.7, iOil: 0,
      cpDM: nominal(r).cp, fatDM: nominal(r).fat, recKg: {},
    },
    coater: { kg: 0, state: "idle", timer: 0, batches: 0, q: null, recKg: {} },
    finished: {
      kg: 0, m: 8, oilPct: 7, dens: 400, pdi: 95, gelat: 80, len: 5, temp: 30,
      protein: 30, fat: 8, recKg: {},
    },

    bag: { kg: 0, size: 1000, state: "filling", timer: 0, acc: null },
    bags: [], counts: { good: 0, off: 0 },
    ex: {
      sme: 0, press: 0, load: 0, dieT: 0, ei: 0, gelat: 0,
      preconM: 0, preconT: 0, ret: 0, maxOil: 0, surfOil: 0,
    },
    alarms: [], hist: [], seen: {},
    totals: {
      prod: 0, energy: 0, water: 0, steam: 0, oilUsed: 0, evap: 0,
      run: 0, down: 0, exKg: 0, exRun: 0,
      /* everything entering the line downstream of the mash bin, for the
         mass-balance test: mash drawn + conditioning water + steam + oil */
      massIn: 0,
    },
    starve: 0, block: 0, lastHist: -99, flow: {}, started: false,
  };
}

export function addAlarm(s, id, sev, msg) {
  /* one entry per condition per 90 s, so a persistent fault does not
     scroll the operator's real alarms off the banner */
  if (s.seen[id] && s.t - s.seen[id] < 90) return;
  s.seen[id] = s.t;
  s.alarms.unshift({ id, sev, msg, t: s.t, ack: false });
  if (s.alarms.length > 40) s.alarms.pop();
}

export function tripLine(s, reason) {
  if (!s.lineOn) return;
  s.lineOn = false;
  s.trip = reason;
  addAlarm(s, "trip" + reason, "alarm", "LINE TRIP — " + reason);
}
