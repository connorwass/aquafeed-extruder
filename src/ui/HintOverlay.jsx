import React from "react";
import { P, LBL, MONO, btn } from "./theme.js";

/* Which control moves which spec. Reference copy, shown alongside the live
   advice from diagnose(). */
export const HINTS = [
  {
    spec: "Bulk density & buoyancy",
    tag: "320-EX",
    lever: "Specific mechanical energy at the die",
    up: "Lower screw speed, or push line rate up. Less energy per tonne means less expansion and a denser, faster sinking pellet.",
    down: "Raise screw speed, or pull line rate back. More energy per tonne expands the pellet, drops density and floats it.",
    watch: "Expansion also needs 24 to 27% moisture and a hot die. Too wet or too dry and the pellet collapses no matter what the screw does. Coating oil then adds roughly 4.5 g/L per 1% oil.",
  },
  {
    spec: "Moisture",
    tag: "410-DR",
    lever: "Dryer air temperature and retention time",
    up: "Drop dryer temperature or shorten retention. Wetter product means more tonnes but mould risk above about 10%.",
    down: "Lift temperature or lengthen retention. Below 6% the pellet turns brittle and you are giving product away.",
    watch: "Line rate changes the bed load. At 8 t/h with 20 min retention there is 2.7 t sitting in a 3 t dryer, and once the bed is overloaded drying goes uneven.",
  },
  {
    spec: "Coating oil",
    tag: "420-VC",
    lever: "Oil setpoint, but capped by pellet porosity",
    up: "Raise the oil setpoint at the coater.",
    down: "Lower the oil setpoint.",
    watch: "Uptake limit comes from expansion and vacuum depth. If you ask for 27% oil from a pellet that only holds 22%, the balance sits on the surface, leaches in the bag and drags durability down. Fix it by expanding more at the die or pulling deeper vacuum, not by spraying harder.",
  },
  {
    spec: "In-barrel injection",
    tag: "320-EX",
    lever: "Water, steam and oil straight into the barrel",
    up: "Barrel steam lifts die temperature about 4°C per 1% and helps expansion. Barrel oil puts fat inside the pellet instead of on the surface, which is how you get past what the coater can absorb.",
    down: "Barrel water thins the melt, drops die pressure and pulls specific energy down. It is the quickest way to back off a pressure alarm without touching line rate.",
    watch: "Barrel oil above 1% makes the screw slip. Specific energy falls away, the cook goes with it, and the pellet comes out dense and soft. Anything past 1% belongs at the coater.",
  },
  {
    spec: "Durability (PDI)",
    tag: "230-HM / 310-PC",
    lever: "Grind fineness plus starch cook",
    up: "Finer mill screen, longer preconditioner retention, more steam. A well cooked, finely ground pellet holds together.",
    down: "Coarse screen, short conditioning, over-expansion or over-drying all cost durability.",
    watch: "A 0.5 mm screen caps the mill at 4.5 t/h. If the mill cannot feed the extruder the mash bin drains and the line trips on feed starvation.",
  },
  {
    spec: "Gelatinisation",
    tag: "310-PC",
    lever: "Conditioning quality before the die",
    up: "Slow the preconditioner shaft for longer retention, add steam for temperature, keep moisture above 22%.",
    down: "Fast shaft, cold water instead of steam, dry mash.",
    watch: "Water alone conditions cold. Steam carries the heat that actually cooks the starch. Aim above 85°C into the extruder. Conditioning travels with the material, so a change takes a full retention time to reach the die.",
  },
  {
    spec: "Protein & fat",
    tag: "210-WH / 420-VC",
    lever: "The recipe sets it, the water and oil dilute it",
    up: "Protein comes off the batching scale and nothing downstream can add any. All the line can do is change how much everything else dilutes it.",
    down: "Every point of oil and every point of moisture pushes protein down proportionally. Push oil to the top of its band and protein drops about a third of a point.",
    watch: "A low protein bag with the oil and moisture on target means the incoming lot was light. Check the batch analysis on the batching panel, and remember the label is a guarantee, so under is a recall and over is money out the door.",
  },
  {
    spec: "Pellet length",
    tag: "320-EX",
    lever: "Knife speed against line rate",
    up: "Slow the knife for longer pellets.",
    down: "Speed the knife for shorter pellets.",
    watch: "Length should sit near the die diameter. Change line rate and the cut length moves with it, so retrim the knife afterwards.",
  },
  {
    spec: "Product changeover",
    tag: "Line",
    lever: "Flushing the old product through",
    up: "Switching product changes the batching recipe immediately, but the bins and queues still hold the old meal.",
    down: "Old and new product mix on the way through, and mixed bags are downgraded rather than graded to either spec.",
    watch: "Expect a run of changeover bags. The less holdup you leave in the bins when you switch, the fewer you make.",
  },
  {
    spec: "Throughput & trips",
    tag: "Line",
    lever: "Whichever unit hits its limit first",
    up: "Line rate is set at the extruder feeder, but the die, the mill, the dryer bed and the bagger all cap it.",
    down: "Die pressure over 70 bar or motor load over 108% trips the extruder. Empty mash bin for 25 s trips on starvation. Full finished bin for 90 s trips on blockage.",
    watch: "Every change takes time to show up. There is 20 minutes or more of product sitting between the die and the bag, so make one move at a time and wait for it.",
  },
];

export function HintOverlay({ r, advice, onClose }) {
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(30,36,34,0.55)", zIndex: 60, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: 12, overflowY: "auto" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: P.panel, border: "1px solid " + P.dark, maxWidth: 760, width: "100%", marginTop: 8, marginBottom: 24 }}>
        <div className="flex items-center justify-between px-3 py-2" style={{ background: P.panel2, borderBottom: "1px solid " + P.line, position: "sticky", top: 0 }}>
          <span style={{ ...LBL, fontSize: 12, color: P.dark }}>Operator hints · {r.short}</span>
          <button onClick={onClose} style={{ ...LBL, background: P.dark, color: P.panel, border: "1px solid " + P.dark, padding: "7px 12px", fontSize: 10, cursor: "pointer", touchAction: "manipulation" }}>Close</button>
        </div>
        <div className="p-3">
          <div style={{ ...LBL, marginBottom: 5 }}>What to do right now</div>
          <div style={{ border: "1px solid " + P.line, marginBottom: 14 }}>
            {advice.length === 0 && (
              <div className="px-3 py-2" style={{ ...MONO, fontSize: 12, color: P.mid }}>
                Everything is inside the operating envelope. Leave it alone.
              </div>
            )}
            {advice.map(([title, fix], i) => (
              <div key={i} className="px-3 py-2" style={{ borderTop: i ? "1px solid " + P.line : 0, background: i % 2 ? P.panel : P.panel2 }}>
                <div style={{ ...MONO, fontSize: 12, color: P.alarm, fontWeight: 700 }}>{title}</div>
                <div style={{ ...MONO, fontSize: 12, color: P.ink, lineHeight: 1.5 }}>{fix}</div>
              </div>
            ))}
          </div>

          <div style={{ ...LBL, marginBottom: 5 }}>Which control moves which spec</div>
          {HINTS.map((h) => (
            <div key={h.spec} className="mb-2" style={{ border: "1px solid " + P.line }}>
              <div className="flex justify-between px-3 py-1.5" style={{ background: P.panel2, borderBottom: "1px solid " + P.line }}>
                <span style={{ ...LBL, color: P.dark, fontSize: 11 }}>{h.spec}</span>
                <span style={{ ...MONO, fontSize: 10, color: P.mid }}>{h.tag}</span>
              </div>
              <div className="px-3 py-2" style={{ ...MONO, fontSize: 12, lineHeight: 1.5 }}>
                <div style={{ color: P.mid, marginBottom: 4 }}>Main lever: <span style={{ color: P.ink }}>{h.lever}</span></div>
                <div style={{ marginBottom: 3 }}><span style={{ color: P.mid }}>To raise it: </span>{h.up}</div>
                <div style={{ marginBottom: 3 }}><span style={{ color: P.mid }}>To lower it: </span>{h.down}</div>
                <div style={{ color: P.dark }}><span style={{ color: P.mid }}>Watch for: </span>{h.watch}</div>
              </div>
            </div>
          ))}

          <div style={{ ...LBL, marginTop: 12, marginBottom: 5 }}>Order of operations</div>
          <ol style={{ ...MONO, fontSize: 12, lineHeight: 1.6, paddingLeft: 18, listStyle: "decimal" }}>
            <li>Set the preconditioner first: moisture 24 to 27%, above 85°C.</li>
            <li>Set line rate against the die capacity, then trim screw speed for density.</li>
            <li>Dry back to the moisture spec once density has settled.</li>
            <li>Coat oil last, and only as much as the pellet will absorb. Anything the pores will not take can go in the barrel, up to 1%.</li>
            <li>Trim the knife for length, then leave it for 20 minutes and read the bag log.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
