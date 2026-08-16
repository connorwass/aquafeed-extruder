import React from "react";
import { f } from "../../sim/util.js";
import { P, LBL, NOTE, MONO, btn } from "../theme.js";
import { Level } from "../primitives.jsx";

/** 110-BI bulk intake and 120-MI micro intake share this panel. */
export function IntakePanel({ s, r, sel, ping }) {
  const bins = sel === "intake" ? s.silos : s.micro;
  const isBulk = sel === "intake";
  return (
    <div className="grid grid-cols-1 gap-2.5">
      {Object.entries(bins).map(([k, v]) => (
        <div key={k}>
          <div className="flex justify-between items-baseline">
            <span style={LBL}>{v.name}</span>
            <span style={{ ...MONO, fontSize: 13, color: v.kg < v.cap * 0.12 ? P.alarm : P.ink }}>
              {f(v.kg / (isBulk ? 1000 : 1), isBulk ? 1 : 0)}
              <span style={{ fontSize: 9, color: P.mid }}>{isBulk ? " t" : " kg"}</span>
            </span>
          </div>
          <Level pct={v.kg / v.cap} warnLow />
          <div className="flex justify-between items-center mt-1">
            <span style={{ ...NOTE }}>
              {v.eta > 0
                ? "Truck arriving in " + f(v.eta, 0) + " s"
                : "Recipe " + (r.mix[k] || 0) + "% · lot " + (v.q.moist >= 0 ? "+" : "") + f(v.q.moist, 2) +
                  "% H₂O, starch " + (v.q.starch >= 0 ? "+" : "") + f(v.q.starch * 100, 1) + "%"}
            </span>
            <button
              onClick={() => { if (!v.eta) { v.eta = isBulk ? 240 : 180; ping(); } }}
              style={btn(false)}
            >
              Order truck
            </button>
          </div>
        </div>
      ))}

      <div>
        <div className="flex justify-between items-baseline">
          <span style={LBL}>Fish oil tank</span>
          <span style={{ ...MONO, fontSize: 13, color: s.oilTank.kg < 2000 ? P.alarm : P.ink }}>
            {f(s.oilTank.kg / 1000, 1)}<span style={{ fontSize: 9, color: P.mid }}> t</span>
          </span>
        </div>
        <Level pct={s.oilTank.kg / s.oilTank.cap} warnLow />
      </div>

      <label className="flex items-center gap-2 mt-1" style={{ ...NOTE, fontSize: 11, color: P.ink }}>
        <input
          type="checkbox"
          checked={s.autoOrder}
          onChange={(e) => { s.autoOrder = e.target.checked; ping(); }}
          style={{ accentColor: P.dark }}
        />
        Reorder automatically at 25% level
      </label>
    </div>
  );
}
