import React from "react";
import { f } from "../../sim/util.js";
import { CAPS } from "../../sim/recipes.js";
import { P, LBL, MONO } from "../theme.js";
import { Read, Slider, Level } from "../primitives.jsx";

/** 220-MX batch mixer. */
export function MixerPanel({ s, S, ping }) {
  return (
    <div>
      <div className="grid grid-cols-3 gap-3 mb-3">
        <Read label="State" value={s.mixer.state} unit="" />
        <Read label="Batches mixed" value={s.mixer.count} unit="" />
        <Read label="Mix CV" value={f(s.mixer.cv, 1)} unit="%" bad={s.mixer.cv > 7} big />
      </div>
      <Slider label="Mix time" unit="s" sk="mixTime" S={S} onEdit={ping} min={45} max={330} stepv={15}
        note="Under 120 s and micro ingredients streak. Over 240 s just costs throughput." />
      <div style={{ ...LBL, marginBottom: 4 }}>Mixed meal bin</div>
      <Level pct={s.surge.kg / CAPS.surge} />
      <div style={{ ...MONO, fontSize: 12, color: P.mid, marginTop: 3 }}>
        {f(s.surge.kg, 0)} / {CAPS.surge} kg
      </div>
    </div>
  );
}
