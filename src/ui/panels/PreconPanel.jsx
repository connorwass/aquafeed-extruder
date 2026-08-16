import React from "react";
import { f } from "../../sim/util.js";
import { NOTE } from "../theme.js";
import { Read, Slider } from "../primitives.jsx";

/** 310-PC preconditioner. */
export function PreconPanel({ fe, derived, S, ping }) {
  return (
    <div>
      <div className="grid grid-cols-4 gap-3 mb-3">
        <Read label="Moisture" value={f(fe.preconM, 1)} unit="%" bad={fe.preconM < 19 || fe.preconM > 32} big />
        <Read label="Temperature" value={f(fe.preconT, 0)} unit="°C" bad={fe.preconT < 60} />
        <Read label="Retention" value={f(fe.ret, 0)} unit="s" />
        <Read label="Holdup" value={f(derived.preconKg, 0)} unit="kg" />
      </div>
      <Slider label="Water addition" unit="%" sk="water" S={S} onEdit={ping} min={0} max={14} stepv={0.5} />
      <Slider label="Steam addition" unit="%" sk="steam" S={S} onEdit={ping} min={0} max={12} stepv={0.5}
        note="Steam carries the heat. Water alone conditions cold and cuts gelatinisation." />
      <Slider label="Shaft speed" unit="rpm" sk="preconRpm" S={S} onEdit={ping} min={150} max={500} stepv={10}
        note="Slower shaft = longer retention = better starch hydration." />
      <div style={NOTE}>
        Aim 24 to 27% moisture and above 85°C into the extruder. Conditioning travels with the material, so a change
        here takes a full retention time to show up at the die.
      </div>
    </div>
  );
}
