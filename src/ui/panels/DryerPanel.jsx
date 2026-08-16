import React from "react";
import { f } from "../../sim/util.js";
import { CAPS } from "../../sim/recipes.js";
import { NOTE } from "../theme.js";
import { Read, Slider } from "../primitives.jsx";

/** 410-DR dryer. */
export function DryerPanel({ s, set, derived, S, ping }) {
  const { dryerKg } = derived;
  return (
    <div>
      <div className="grid grid-cols-4 gap-3 mb-3">
        <Read label="Moisture out" value={f(s.dryOut.m, 1)} unit="%" bad={s.dryOut.m > 11} big />
        <Read label="Bed load" value={f((dryerKg / CAPS.dryHold) * 100, 0)} unit="%" bad={dryerKg > CAPS.dryHold} big />
        <Read label="In dryer" value={f(dryerKg, 0)} unit="kg" />
        <Read label="Water removed" value={f(s.totals.evap / 1000, 2)} unit="t" />
      </div>
      <Slider label="Drying air temperature" unit="°C" sk="dryT" S={S} onEdit={ping} min={70} max={145} stepv={1}
        note="Above 130°C the surface case-hardens and the core stays wet." />
      <Slider label="Retention time" unit="min" sk="dryR" S={S} onEdit={ping} min={6} max={34} stepv={1}
        note={"Holds " + f((set.lineRate * 1000 * set.dryR) / 60, 0) + " kg at the current line rate. Bed capacity " + CAPS.dryHold + " kg."} />
      <div style={NOTE}>
        Wet feed grows mould in the bag. Over-dried feed is brittle and you give away yield.
      </div>
    </div>
  );
}
