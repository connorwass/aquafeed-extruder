import React from "react";
import { P, LBL, MONO } from "./theme.js";
import { Level } from "./primitives.jsx";

/* Line-art equipment symbols, drawn rather than iconographic so the mimic
   reads like a P&ID instead of a dashboard. */
export function Glyph({ type, active }) {
  const st = { stroke: P.dark, strokeWidth: 1.4, fill: "none", strokeLinejoin: "round", strokeLinecap: "round" };
  const fillA = { fill: active ? P.dark : "none", stroke: P.dark, strokeWidth: 1.2 };
  const g = {
    silo: <g {...st}><path d="M6 6h14v18l-7 8-7-8z" /><path d="M24 6h14v18l-7 8-7-8z" /><path d="M6 10h14M24 10h14" /></g>,
    sack: <g {...st}><path d="M10 12h10v18H10z" /><path d="M10 12c0-3 10-3 10 0" /><path d="M24 14h10v16H24z" /><path d="M24 14c0-2.5 10-2.5 10 0" /></g>,
    scale: <g {...st}><path d="M9 6h26" /><path d="M22 6v6" /><path d="M12 12h20l-4 14H16z" /><path d="M18 30h8v3h-8z" /></g>,
    mixer: <g {...st}><rect x="8" y="10" width="28" height="18" rx="2" /><path d="M22 6v6" /><path d="M14 16c3 4 6-4 8 0s5-4 8 0" /><path d="M18 28l4 6 4-6" /></g>,
    mill: <g {...st}><circle cx="22" cy="19" r="10" /><path d="M22 9v20M12 19h20M15 12l14 14M29 12L15 26" /><path d="M18 32h8" /></g>,
    precon: <g {...st}><rect x="6" y="12" width="32" height="13" rx="6" /><path d="M11 18.5h22" strokeDasharray="3 3" /><path d="M14 8v4M20 6v6M26 8v4" /></g>,
    screw: <g {...st}><rect x="6" y="12" width="26" height="13" rx="2" /><path d="M9 18.5c2-4 4 4 6 0s4 4 6 0 4 4 6 0" /><path d="M32 13v11l5-2v-7z" /><path d="M37 15v7" /></g>,
    dryer: <g {...st}><rect x="5" y="9" width="34" height="20" rx="1" /><path d="M8 16h28M8 22h28" strokeDasharray="4 3" /><path d="M12 32v3M22 32v3M32 32v3" /></g>,
    coater: <g {...st}><ellipse cx="22" cy="19" rx="14" ry="9" /><path d="M22 4v6" /><path d="M14 19h16" strokeDasharray="2 3" /><circle cx="22" cy="19" r="2.5" {...fillA} /></g>,
    cooler: <g {...st}><rect x="8" y="8" width="26" height="18" rx="1" /><path d="M13 30v4M21 30v4M29 30v4" /><path d="M13 12v10M21 12v10M29 12v10" strokeDasharray="2 3" /></g>,
    bag: <g {...st}><path d="M11 12h22v20H11z" /><path d="M13 12V8h6v4M25 12V8h6v4" /><path d="M11 18h22" /></g>,
  }[type];
  return <svg viewBox="0 0 44 38" width="44" height="38">{g}</svg>;
}

/** One unit in the process mimic, with its status lamp, reading and level. */
export const Node = ({ u, sel, onSel, status, value, unit, pct, flowing }) => (
  <div className="flex items-stretch shrink-0">
    <button
      onClick={() => onSel(u.id)}
      className="text-left px-2.5 py-2"
      style={{
        width: 132, background: sel ? P.panel : P.panel2,
        border: "1px solid " + (sel ? P.dark : P.line),
        borderWidth: sel ? 2 : 1, cursor: "pointer",
        outlineOffset: 2,
      }}
    >
      <div className="flex items-center justify-between">
        <span style={{ ...MONO, fontSize: 9, color: P.mid }}>{u.tag}</span>
        <span style={{ width: 8, height: 8, borderRadius: 8, background: status.c, border: "1px solid " + P.dark, display: "inline-block" }} />
      </div>
      <div className="flex justify-center py-0.5"><Glyph type={u.g} active={status.on} /></div>
      <div style={{ ...LBL, fontSize: 9.5, color: P.dark }}>{u.label}</div>
      <div style={{ ...MONO, fontSize: 13, color: status.c === P.alarm ? P.alarm : P.ink }}>
        {value}<span style={{ fontSize: 9, color: P.mid, marginLeft: 2 }}>{unit}</span>
      </div>
      {pct !== undefined && <div className="mt-1"><Level pct={pct} /></div>}
    </button>
    <div className="flex items-center px-1" style={{ width: 26 }}>
      <svg width="24" height="12" viewBox="0 0 24 12">
        <line x1="0" y1="6" x2="17" y2="6" stroke={flowing ? P.dark : P.line} strokeWidth="1.6"
          strokeDasharray="4 3" className={flowing ? "flowline" : ""} />
        <path d="M16 2.5L22 6l-6 3.5z" fill={flowing ? P.dark : P.line} />
      </svg>
    </div>
  </div>
);
