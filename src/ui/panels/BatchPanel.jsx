import React from "react";
import { f } from "../../sim/util.js";
import { COMP, CAPS } from "../../sim/recipes.js";
import { P, LBL, NOTE, MONO } from "../theme.js";
import { Read } from "../primitives.jsx";

/** 210-WH batching. */
export function BatchPanel({ s, r, ping }) {
  return (
    <div>
      <div className="grid grid-cols-4 gap-3 mb-3">
        <Read label="Scale weight" value={f(s.scale.kg, 0)} unit="kg" big />
        <Read label="Batch complete" value={f((s.scale.kg / CAPS.scale) * 100, 0)} unit="%" bad={!!s.scale.held} big />
        <Read label="Batches made" value={s.scale.count} unit="" />
        <Read label="Weigh error" value={f(s.scale.err, 1)} unit="kg" bad={Math.abs(s.scale.err) > 6} />
      </div>

      {s.scale.held && (
        <div className="px-3 py-2 mb-3" style={{ background: "#EFDCDA", border: "1px solid " + P.alarm, ...MONO, fontSize: 12, lineHeight: 1.5 }}>
          <span style={{ color: P.alarm, fontWeight: 700 }}>Batch held — {s.scale.held} empty.</span>{" "}
          The weighment is {f((s.scale.kg / CAPS.scale) * 100, 0)}% complete and stays on the scale. A part batch is
          off formula so it will not go to the mixer. Order a truck on the intake panel. Everything downstream keeps
          drawing on the bins until then.
        </div>
      )}

      <div style={{ ...LBL, marginBottom: 4 }}>Recipe {r.short} — 2000 kg batch</div>
      <table className="w-full" style={{ ...MONO, fontSize: 12 }}>
        <tbody>
          {Object.entries(r.mix).map(([k, v]) => {
            const bin = s.silos[k] || s.micro[k];
            return (
              <tr key={k} style={{ borderTop: "1px solid " + P.line }}>
                <td className="py-1" style={{ color: P.ink }}>{bin.name}</td>
                <td className="text-right" style={{ color: P.mid }}>{v.toFixed(1)}%</td>
                <td className="text-right" style={{ color: P.ink }}>{f((v / 100) * 2000, 0)} kg</td>
                <td className="text-right" style={{ color: P.mid }}>{COMP[k].cp}/{COMP[k].fat} cp/fat</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div style={{ ...NOTE, marginTop: 8 }}>
        Weigh cycle 70 s. Batch waits if the mixer is busy or a bin is empty.
      </div>

      <div className="mt-3 pt-2" style={{ borderTop: "1px solid " + P.line }}>
        <div style={{ ...LBL, marginBottom: 4 }}>Last batch analysis</div>
        <div className="grid grid-cols-3 gap-3">
          <Read label="Protein (DM)" value={f(s.scale.q.cpDM, 1)} unit="%" />
          <Read label="Fat (DM)" value={f(s.scale.q.fatDM, 1)} unit="%" />
          <Read label="Moisture" value={f(s.scale.q.moist, 2)} unit="%" />
          <Read label="Starch vs nominal" value={(s.scale.q.starchRel >= 0 ? "+" : "") + f(s.scale.q.starchRel * 100, 1)} unit="%" />
          <Read label="Grind hardness" value={(s.scale.q.hard >= 0 ? "+" : "") + f(s.scale.q.hard * 100, 1)} unit="%" />
        </div>
        <label className="flex items-center gap-2 mt-3" style={{ ...NOTE, fontSize: 11, color: P.ink }}>
          <input
            type="checkbox"
            checked={s.variability}
            onChange={(e) => { s.variability = e.target.checked; ping(); }}
            style={{ accentColor: P.dark, width: 18, height: 18 }}
          />
          Raw material variability (lot to lot and batch to batch)
        </label>
        <div style={{ ...NOTE, marginTop: 4 }}>
          Each truck delivers a new lot with its own moisture, starch and hardness. The surge and mash bins blend it,
          so what reaches the die is smoothed but never flat.
        </div>
      </div>
    </div>
  );
}
