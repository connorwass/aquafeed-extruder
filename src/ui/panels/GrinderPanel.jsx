import React from "react";
import { f } from "../../sim/util.js";
import { SCREENS, GRIND_CAP, CAPS } from "../../sim/recipes.js";
import { P, LBL, NOTE, MONO, btn } from "../theme.js";
import { Read, Level } from "../primitives.jsx";

/** 230-HM hammer mill. */
export function GrinderPanel({ s, r, set, fin, upd }) {
  return (
    <div>
      <div className="grid grid-cols-3 gap-3 mb-3">
        <Read label="Throughput" value={f(s.grindRate, 1)} unit="t/h" big />
        <Read label="Particle size d50" value={f(fin.d50, 0)} unit="µm" bad={fin.d50 > 450} />
        <Read label="Screen capacity" value={f(GRIND_CAP[set.screen], 1)} unit="t/h" />
      </div>

      <div style={{ ...LBL, marginBottom: 4 }}>Hammer mill screen</div>
      <div className="flex gap-1 mb-3">
        {SCREENS.map((sc) => (
          <button key={sc} onClick={() => upd("screen", sc)} style={{ ...btn(set.screen === sc), flex: 1, fontSize: 11 }}>
            {sc.toFixed(1)} mm
          </button>
        ))}
      </div>
      <div style={{ ...NOTE, marginBottom: 8 }}>
        Fine grinding builds durability and helps the pellet hold oil, but a 0.5 mm screen caps the mill at 4.5 t/h.
        If the mill can't keep up with the extruder, the mash bin drains and the line trips.
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <Read label="Mash bin moisture" value={f(s.mash.moist, 2)} unit="%" />
        <Read label="Mash bin starch" value={f(r.starch * (1 + s.mash.starchRel), 1)} unit="%" />
      </div>

      <div style={{ ...LBL, marginBottom: 4 }}>Mash bin to extruder</div>
      <Level pct={s.mash.kg / CAPS.mash} warnLow />
      <div style={{ ...MONO, fontSize: 12, color: P.mid, marginTop: 3 }}>
        {f(s.mash.kg, 0)} / {CAPS.mash} kg
      </div>
    </div>
  );
}
