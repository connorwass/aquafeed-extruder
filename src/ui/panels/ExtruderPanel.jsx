import React from "react";
import { f } from "../../sim/util.js";
import { pelletLength } from "../../sim/process.js";
import { Read, Slider } from "../primitives.jsx";

/** 320-EX extruder: the constraint, and where most of the product is made. */
export function ExtruderPanel({ s, r, set, fe, S, ping }) {
  return (
    <div>
      <div className="grid grid-cols-4 gap-3 mb-3">
        <Read label="Specific energy" value={f(fe.sme, 1)} unit="kWh/t" big />
        <Read label="Motor load" value={f(fe.load, 0)} unit="%" bad={fe.load > 92} big />
        <Read label="Die pressure" value={f(fe.press, 0)} unit="bar" bad={fe.press > 55} big />
        <Read label="Die temperature" value={f(fe.dieT, 0)} unit="°C" big />
      </div>

      <div className="grid grid-cols-3 gap-3 mb-3">
        <Read label="Gelatinisation" value={f(fe.gelat, 0)} unit="%" bad={fe.gelat < r.spec.gelat} />
        <Read label="Expansion index" value={f(fe.ei, 2)} unit="" />
        <Read label="Die open area" value={f(fe.dieArea, 0)} unit="mm²" />
        <Read label="Mash moisture in" value={f(fe.mashM, 2)} unit="%" />
        <Read label="Melt moisture at die" value={f(fe.mDie, 1)} unit="%" />
        <Read label="Screw slip loss" value={f(fe.slip * 100, 0)} unit="% SME" bad={fe.slip > 0.03} />
      </div>

      <Slider label="Line rate" unit="t/h" sk="lineRate" S={S} onEdit={ping} min={2} max={10} stepv={0.1}
        note={"Die capacity " + f(fe.dieCap, 1) + " t/h with " + r.holes + " × " + r.die + " mm holes."} />
      <Slider label="Screw speed" unit="rpm" sk="screw" S={S} onEdit={ping} min={200} max={600} stepv={10}
        note="More rpm at the same rate means more mechanical energy, more cook, more expansion, lighter pellet." />
      <Slider label="Barrel temperature" unit="°C" sk="barrelT" S={S} onEdit={ping} min={60} max={165} stepv={5}
        note="Single zone. Jacket heat substitutes for mechanical energy: hotter barrel, softer melt, less work done by the screw." />
      <Slider label="Barrel water injection" unit="%" sk="bWater" S={S} onEdit={ping} min={0} max={4} stepv={0.1}
        note="Goes in after conditioning, so it thins the melt and drops die pressure without adding any cook." />
      <Slider label="Barrel steam injection" unit="%" sk="bSteam" S={S} onEdit={ping} min={0} max={4} stepv={0.1}
        note="Moisture plus heat straight into the barrel. Lifts die temperature about 4°C per 1%." />
      <Slider label="Barrel oil injection" unit="%" sk="bOil" S={S} onEdit={ping} min={0} max={3} stepv={0.1}
        note="Fat inside the pellet rather than on it. Keep at or below 1%: past that the screw slips and specific energy collapses." />
      <Slider label="Knife speed" unit="rpm" sk="knife" S={S} onEdit={ping} min={400} max={4000} stepv={50}
        note={"Cut length now " + f(pelletLength(r, set, s.finished.dens || 400), 1) + " mm, spec " + r.spec.len[0] + " to " + r.spec.len[1] + " mm."} />
    </div>
  );
}
