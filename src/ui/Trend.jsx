import React from "react";
import { c01 } from "../sim/util.js";
import { P, MONO } from "./theme.js";

/** Single-pen chart recorder, with the spec band shaded behind the trace. */
export function Trend({ hist, pen }) {
  const W = 520, H = 128, pad = 4;
  const data = hist.slice(-120);
  const vals = data.map((d) => d[pen.key]);
  const lo = pen.range ? pen.range[0] : Math.min(...vals, 0);
  const hi = pen.range ? pen.range[1] : Math.max(...vals, 1);
  const pts = data
    .map((d, i) => {
      const x = pad + (i / Math.max(1, data.length - 1)) * (W - pad * 2);
      const y = H - pad - c01((d[pen.key] - lo) / (hi - lo)) * (H - pad * 2);
      return x + "," + y;
    })
    .join(" ");
  const band = pen.spec
    ? [c01((pen.spec[0] - lo) / (hi - lo)), c01((pen.spec[1] - lo) / (hi - lo))]
    : null;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{ background: "#F2F2EE", border: "1px solid " + P.line }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1="0" y1={(H / 4) * i} x2={W} y2={(H / 4) * i} stroke={P.line} strokeWidth="0.4" />
      ))}
      {[...Array(13)].map((_, i) => (
        <line key={i} x1={(W / 12) * i} y1="0" x2={(W / 12) * i} y2={H} stroke={P.line} strokeWidth="0.4" />
      ))}
      {band && (
        <rect x="0" y={H - pad - band[1] * (H - pad * 2)} width={W}
          height={Math.max(2, (band[1] - band[0]) * (H - pad * 2))} fill={P.band} opacity="0.75" />
      )}
      {data.length > 1 && <polyline points={pts} fill="none" stroke={pen.c} strokeWidth="1.6" />}
      <text x="4" y="11" style={{ ...MONO, fontSize: 9, fill: P.mid }}>{hi}</text>
      <text x="4" y={H - 4} style={{ ...MONO, fontSize: 9, fill: P.mid }}>{lo}</text>
    </svg>
  );
}
