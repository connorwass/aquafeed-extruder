import React from "react";
import { f } from "../../sim/util.js";
import { CAPS } from "../../sim/recipes.js";
import { P, LBL, MONO } from "../theme.js";
import { Read, Slider, Level } from "../primitives.jsx";

/** 430-CL cooler. */
export function CoolerPanel({ s, derived, S, ping }) {
  return (
    <div>
      <div className="grid grid-cols-3 gap-3 mb-3">
        <Read label="Product out" value={f(s.finished.temp, 0)} unit="°C" bad={s.finished.temp > 40} big />
        <Read label="In cooler" value={f(derived.coolKg, 0)} unit="kg" />
        <Read label="Ambient" value="26" unit="°C" />
      </div>
      <Slider label="Cooling air flow" unit="%" sk="air" S={S} onEdit={ping} min={20} max={100} stepv={5}
        note="Target within 8°C of ambient. Bagging warm feed sweats condensation inside the liner." />
      <div style={{ ...LBL, marginBottom: 4, marginTop: 10 }}>Finished product bin</div>
      <Level pct={s.finished.kg / CAPS.finished} />
      <div style={{ ...MONO, fontSize: 12, color: P.mid, marginTop: 3 }}>
        {f(s.finished.kg, 0)} / {CAPS.finished} kg
      </div>
    </div>
  );
}
