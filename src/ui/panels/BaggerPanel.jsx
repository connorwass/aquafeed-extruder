import React from "react";
import { f } from "../../sim/util.js";
import { P, LBL, MONO, btn } from "../theme.js";
import { Read } from "../primitives.jsx";

/** 510-BB bulk bagging, and the bag log that grades the shift. */
export function BaggerPanel({ s, ping }) {
  return (
    <div>
      <div className="grid grid-cols-4 gap-3 mb-3">
        <Read label="Bag weight" value={f(s.bag.kg, 0)} unit="kg" big />
        <Read label="State" value={s.bag.state === "change" ? "bag change" : "filling"} unit="" />
        <Read label="On spec" value={s.counts.good} unit="bags" />
        <Read label="Off spec" value={s.counts.off} unit="bags" bad={s.counts.off > 0} />
      </div>

      <div className="flex gap-1 mb-3">
        {[500, 1000, 1250].map((sz) => (
          <button key={sz} onClick={() => { s.bag.size = sz; ping(); }} style={{ ...btn(s.bag.size === sz), flex: 1, fontSize: 11 }}>
            {sz} kg
          </button>
        ))}
      </div>

      <div style={{ ...LBL, marginBottom: 4 }}>Bag log</div>
      <div style={{ maxHeight: 210, overflowY: "auto", border: "1px solid " + P.line }}>
        <table className="w-full" style={{ ...MONO, fontSize: 11 }}>
          <tbody>
            {s.bags.length === 0 && (
              <tr><td className="p-2" style={{ color: P.mid }}>No bags filled yet. Start the line.</td></tr>
            )}
            {s.bags.map((bg) => (
              <tr key={bg.n} style={{ borderTop: "1px solid " + P.line, background: bg.ok ? "transparent" : "#EFDCDA" }}>
                <td className="px-2 py-1" style={{ color: P.mid }}>#{bg.n}</td>
                <td style={{ color: P.mid }}>{bg.rec}</td>
                <td style={{ color: P.ink }}>{f(bg.q.dens, 0)} g/L</td>
                <td style={{ color: P.ink }}>{f(bg.q.m, 1)}%</td>
                <td style={{ color: P.ink }}>{f(bg.q.protein, 1)}% cp</td>
                <td style={{ color: P.ink }}>{f(bg.q.fat, 1)}% fat</td>
                <td className="px-2" style={{ color: bg.ok ? P.mid : P.alarm, fontWeight: bg.ok ? 400 : 700 }}>
                  {bg.ok ? "on spec" : bg.fails.join(", ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
