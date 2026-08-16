import React, { useRef, useEffect } from "react";
import { c01, clamp, f } from "../sim/util.js";
import { P, LBL, MONO, NOTE } from "./theme.js";

export const Panel = ({ title, tag, children, style }) => (
  <div style={{ background: P.panel, border: "1px solid " + P.line, ...style }}>
    {title && (
      <div className="flex items-baseline justify-between px-3 py-1.5" style={{ borderBottom: "1px solid " + P.line, background: P.panel2 }}>
        <span style={{ ...LBL, color: P.dark, fontSize: 11 }}>{title}</span>
        {tag && <span style={{ ...MONO, fontSize: 10, color: P.mid }}>{tag}</span>}
      </div>
    )}
    <div className="p-3">{children}</div>
  </div>
);

export const Read = ({ label, value, unit, bad, big }) => (
  <div>
    <div style={LBL}>{label}</div>
    <div style={{ ...MONO, fontSize: big ? 22 : 16, color: bad ? P.alarm : P.ink, lineHeight: 1.15, fontWeight: bad ? 700 : 500 }}>
      {value}
      <span style={{ fontSize: 10, color: P.mid, marginLeft: 3 }}>{unit}</span>
    </div>
  </div>
);

/**
 * Setpoint control. Writes straight into the simulation state ref and then
 * asks for a repaint, rather than holding a copy in React state — the model
 * is the single source of truth for a setpoint.
 *
 * The +/- buttons are sized for a fingertip and auto-repeat on hold, because
 * dragging a range input is awkward on a phone.
 */
export const Slider = ({ label, unit, sk, S, onEdit, min, max, stepv, note }) => {
  const rep = useRef(null);
  useEffect(() => () => clearInterval(rep.current), []);
  const dec = stepv >= 1 ? 0 : stepv >= 0.1 ? 1 : 2;
  const val = S.current.set[sk];
  const apply = (v) => {
    S.current.set[sk] = parseFloat(clamp(v, min, max).toFixed(3));
    onEdit();
  };
  const bump = (d) => apply((S.current.set[sk] || 0) + d * stepv);
  const hold = (d) => (e) => {
    e.preventDefault();
    bump(d);
    clearInterval(rep.current);
    rep.current = setInterval(() => bump(d), 120);
  };
  const stop = () => { clearInterval(rep.current); rep.current = null; };
  const stepBtn = {
    width: 40, minHeight: 34, background: P.panel2, border: "1px solid " + P.dark,
    color: P.ink, fontSize: 18, lineHeight: 1, cursor: "pointer", touchAction: "manipulation",
    userSelect: "none", flexShrink: 0,
  };
  return (
    <div className="mb-3">
      <div className="flex items-baseline justify-between">
        <span style={LBL}>{label}</span>
        <span style={{ ...MONO, fontSize: 14, color: P.ink }}>
          {val.toFixed(dec)}
          <span style={{ fontSize: 9, color: P.mid, marginLeft: 2 }}>{unit}</span>
        </span>
      </div>
      <div className="flex items-center gap-2 mt-1">
        <button aria-label={"Decrease " + label} style={stepBtn}
          onPointerDown={hold(-1)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}>–</button>
        <input
          type="range" min={min} max={max} step={stepv} value={val}
          aria-label={label}
          onInput={(e) => apply(parseFloat(e.target.value))}
          onChange={(e) => apply(parseFloat(e.target.value))}
          style={{ flex: 1, height: 34, touchAction: "none" }}
        />
        <button aria-label={"Increase " + label} style={stepBtn}
          onPointerDown={hold(1)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}>+</button>
      </div>
      {note && <div style={{ ...NOTE, fontSize: 9.5, letterSpacing: "0.02em", marginTop: 3, lineHeight: 1.4 }}>{note}</div>}
    </div>
  );
};

/** A value against its spec band, with the in-spec window shaded. */
export const SpecBar = ({ label, value, range, unit, min, max, higherOk }) => {
  const lo = min !== undefined ? min : range[0] - (range[1] - range[0]) * 1.1;
  const hi = max !== undefined ? max : range[1] + (range[1] - range[0]) * 1.1;
  const pos = c01((value - lo) / (hi - lo)) * 100;
  const b0 = c01((range[0] - lo) / (hi - lo)) * 100;
  const b1 = c01((range[1] - lo) / (hi - lo)) * 100;
  const bad = higherOk ? value < range[0] : value < range[0] || value > range[1];
  return (
    <div className="mb-2">
      <div className="flex items-baseline justify-between">
        <span style={LBL}>{label}</span>
        <span style={{ ...MONO, fontSize: 13, color: bad ? P.alarm : P.ink, fontWeight: bad ? 700 : 500 }}>
          {f(value, 1)}<span style={{ fontSize: 9, color: P.mid, marginLeft: 2 }}>{unit}</span>
        </span>
      </div>
      <div style={{ position: "relative", height: 12, background: P.panel2, border: "1px solid " + P.line, marginTop: 2 }}>
        <div style={{ position: "absolute", left: b0 + "%", width: Math.max(1, b1 - b0) + "%", top: 0, bottom: 0, background: P.band }} />
        <div style={{ position: "absolute", left: `calc(${pos}% - 1px)`, top: -2, bottom: -2, width: 2, background: bad ? P.alarm : P.dark }} />
      </div>
    </div>
  );
};

export const Level = ({ pct, warnLow }) => (
  <div style={{ height: 7, background: P.panel2, border: "1px solid " + P.line, position: "relative" }}>
    <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: c01(pct) * 100 + "%", background: warnLow && pct < 0.15 ? P.alarm : P.dark }} />
  </div>
);
