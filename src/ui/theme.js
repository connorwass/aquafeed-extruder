/* High-performance HMI styling, ISA-101 flavour: a muted grey canvas with
   colour reserved for abnormal conditions, so anything coloured means
   something. */

export const P = {
  canvas: "#B4B9B3",
  panel: "#E7E8E3",
  panel2: "#DADCD5",
  ink: "#1E2422",
  mid: "#6B736D",
  line: "#8C938C",
  dark: "#39413C",
  alarm: "#B02A1E",
  warn: "#C08A0A",
  info: "#2F5D8C",
  run: "#2E7D4F",
  wait: "#C9A227",
  band: "#C3CDBD",
  pen1: "#2F5D8C",
  pen2: "#8C3B2E",
  pen3: "#4E5F2A",
};

/* The palette is defined once, here, and handed to CSS as custom properties
   on the root element so index.css can reference it without a second copy. */
export const paletteVars = Object.fromEntries(
  Object.entries(P).map(([k, v]) => ["--p-" + k, v])
);

export const LBL = {
  fontFamily: '"Archivo Narrow","Helvetica Neue",Arial,sans-serif',
  textTransform: "uppercase",
  letterSpacing: "0.09em",
  fontSize: 10,
  color: P.mid,
  fontWeight: 700,
};

export const MONO = {
  fontFamily: "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",
  fontVariantNumeric: "tabular-nums",
};

/** Caption style: sentence case, for the explanatory notes under controls. */
export const NOTE = {
  ...LBL,
  fontSize: 9,
  textTransform: "none",
  letterSpacing: 0,
};

export const btn = (active) => ({
  ...LBL,
  background: active ? P.dark : P.panel,
  color: active ? P.panel : P.ink,
  border: "1px solid " + P.dark,
  padding: "7px 11px",
  fontSize: 10,
  cursor: "pointer",
  touchAction: "manipulation",
});
