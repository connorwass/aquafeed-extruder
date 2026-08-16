import React from "react";
import { f } from "../../sim/util.js";
import { P, LBL, NOTE, MONO } from "../theme.js";
import { Read, Slider, Level } from "../primitives.jsx";

/** 420-VC vacuum coater. */
export function CoaterPanel({ s, r, derived, S, ping }) {
  const { liveMaxOil, liveSurf } = derived;
  return (
    <div>
      <div className="grid grid-cols-4 gap-3 mb-3">
        <Read label="Cycle" value={s.coater.state} unit="" />
        <Read label="Batches" value={s.coater.batches} unit="" />
        <Read label="Coater uptake limit" value={f(liveMaxOil, 1)} unit="%" big />
        <Read label="Free surface oil" value={f(liveSurf, 1)} unit="%" bad={liveSurf > 0.5} big />
      </div>
      <Slider label="Oil inclusion" unit="%" sk="oil" S={S} onEdit={ping} min={0} max={35} stepv={0.5}
        note={"Spec " + r.spec.oil[0] + " to " + r.spec.oil[1] + "% for " + r.short + "."} />
      <Slider label="Vacuum level" unit="bar" sk="vac" S={S} onEdit={ping} min={0} max={0.95} stepv={0.05}
        note="Deeper vacuum pulls air out of the pores so oil goes into the pellet rather than sitting on it." />
      <div style={NOTE}>
        Uptake depends on how porous the pellet is. If you want 27% oil in a salmon feed you have to expand the
        pellet enough at the die to hold it.
      </div>
      <div className="mt-3" style={{ ...LBL, marginBottom: 4 }}>Fish oil tank</div>
      <Level pct={s.oilTank.kg / s.oilTank.cap} warnLow />
      <div style={{ ...MONO, fontSize: 12, color: P.mid, marginTop: 3 }}>
        {f(s.oilTank.kg / 1000, 1)} t · used {f(s.totals.oilUsed / 1000, 2)} t
      </div>
    </div>
  );
}
