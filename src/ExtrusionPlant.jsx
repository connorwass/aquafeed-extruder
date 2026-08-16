import React, { useRef, useState, useEffect } from "react";

import { c01, f } from "./sim/util.js";
import { RECIPES, CAPS, NAMEPLATE } from "./sim/recipes.js";
import { queueKg, recForeign } from "./sim/bins.js";
import { fineness, frontEnd } from "./sim/process.js";
import { initState } from "./sim/state.js";
import { step } from "./sim/step.js";
import { diagnose } from "./sim/diagnose.js";

import { P, LBL, NOTE, MONO, btn, paletteVars } from "./ui/theme.js";
import { Panel, Read, SpecBar } from "./ui/primitives.jsx";
import { Node } from "./ui/Mimic.jsx";
import { Trend } from "./ui/Trend.jsx";
import { HintOverlay } from "./ui/HintOverlay.jsx";
import { PANELS } from "./ui/panels/index.js";

export default function ExtrusionPlant() {
  /* Simulation state lives in a ref, not useState. The model is mutated in
     place and a repaint is forced on a timer: copying an object holding
     several hundred parcel records eight times a second is wasteful and buys
     nothing, because nothing else reads it. */
  const S = useRef(null);
  if (S.current === null) S.current = initState();

  const [, force] = useState(0);
  const [sel, setSel] = useState("extruder");
  const [pen, setPen] = useState("dens");
  const [help, setHelp] = useState(true);
  const [hints, setHints] = useState(false);

  useEffect(() => {
    let last = performance.now();
    let dragging = false;
    const down = () => { dragging = true; };
    const up = () => { dragging = false; };
    ["pointerdown", "touchstart"].forEach((e) => window.addEventListener(e, down, { passive: true }));
    ["pointerup", "pointercancel", "touchend", "touchcancel"].forEach((e) => window.addEventListener(e, up, { passive: true }));

    const id = setInterval(() => {
      const now = performance.now();
      const real = Math.min(0.4, (now - last) / 1000);
      last = now;
      const s = S.current;
      if (s.running) {
        let rem = real * s.speed;
        while (rem > 0.001) { const d = Math.min(1, rem); step(s, d); rem -= d; }
      }
      /* Hold the repaint while a finger is down, or dragging a slider on a
         touch screen fights the re-render. */
      if (!dragging) force((n) => n + 1);
    }, 130);

    return () => {
      clearInterval(id);
      ["pointerdown", "touchstart"].forEach((e) => window.removeEventListener(e, down));
      ["pointerup", "pointercancel", "touchend", "touchcancel"].forEach((e) => window.removeEventListener(e, up));
    };
  }, []);

  const s = S.current;
  const r = RECIPES[s.recipe];
  const set = s.set;
  const ping = () => force((n) => n + 1);
  const upd = (k, v) => { S.current.set[k] = v; ping(); };

  const fin = fineness(set.screen, s.mash.hard);
  const fe = frontEnd(r, set, s.mash);
  const dryerKg = queueKg(s.dryerQ);
  const preconKg = queueKg(s.precon);
  const coolKg = queueKg(s.coolerQ);

  const hh = Math.floor(s.t / 3600), mm = Math.floor((s.t % 3600) / 60), ss = Math.floor(s.t % 60);
  const clock = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;

  const liveMaxOil = (8 + 40 * c01((fe.ei - 1.05) / 0.75)) * (0.62 + 0.38 * set.vac);
  const liveSurf = Math.max(0, set.oil - liveMaxOil);
  const transition = recForeign(s.finished.recKg) > 0.02;

  const derived = { dryerKg, preconKg, coolKg, liveMaxOil, liveSurf };
  const ctx = { S, s, r, set, fe, fin, sel, derived, ping, upd };

  const nodes = [
    { id: "intake", tag: "110-BI", label: "Bulk intake", g: "silo", status: { c: Object.values(s.silos).some((x) => x.kg <= 0) ? P.alarm : Object.values(s.silos).some((x) => x.kg < x.cap * 0.12) ? P.wait : P.mid, on: false }, value: f(Object.values(s.silos).reduce((a, x) => a + x.kg, 0) / 1000, 1), unit: "t", pct: Object.values(s.silos).reduce((a, x) => a + x.kg, 0) / 180000, flow: s.flow.batch },
    { id: "micro", tag: "120-MI", label: "Micro intake", g: "sack", status: { c: Object.values(s.micro).some((x) => x.kg <= 0) ? P.alarm : Object.values(s.micro).some((x) => x.kg < x.cap * 0.12) ? P.wait : P.mid, on: false }, value: f(Object.values(s.micro).reduce((a, x) => a + x.kg, 0), 0), unit: "kg", pct: Object.values(s.micro).reduce((a, x) => a + x.kg, 0) / 4700, flow: s.flow.batch },
    { id: "batch", tag: "210-WH", label: "Batching", g: "scale", status: { c: s.scale.held ? P.alarm : s.scale.state === "ready" ? P.wait : P.run, on: s.scale.state === "weigh" && !s.scale.held }, value: f(s.scale.kg, 0), unit: "kg", pct: s.scale.kg / CAPS.scale, flow: !!s.flow.batch },
    { id: "mixer", tag: "220-MX", label: "Mixer", g: "mixer", status: { c: s.mixer.state === "idle" ? P.wait : P.run, on: s.mixer.state === "mixing" }, value: s.mixer.state === "mixing" ? f(s.mixer.timer, 0) : f(s.mixer.kg, 0), unit: s.mixer.state === "mixing" ? "s left" : "kg", pct: s.mixer.kg / CAPS.scale, flow: !!s.flow.mixer },
    { id: "grinder", tag: "230-HM", label: "Grinding", g: "mill", status: { c: s.grindRate > 0.1 ? P.run : s.mash.kg < 600 ? P.alarm : P.wait, on: s.grindRate > 0.1 }, value: f(s.grindRate, 1), unit: "t/h", pct: s.mash.kg / CAPS.mash, flow: !!s.flow.grind },
    { id: "precon", tag: "310-PC", label: "Preconditioner", g: "precon", status: { c: !s.lineOn ? P.wait : fe.preconM < 19 ? P.alarm : P.run, on: s.lineOn }, value: f(s.lineOn ? fe.preconM : 0, 1), unit: "% H₂O", pct: preconKg / 1200, flow: !!s.flow.extrude },
    { id: "extruder", tag: "320-EX", label: "Extruder", g: "screw", status: { c: s.lineOn && (fe.press > 55 || fe.load > 92) ? P.alarm : s.lineOn ? P.run : P.wait, on: s.lineOn }, value: f(s.lineOn ? set.lineRate : 0, 1), unit: "t/h", pct: s.lineOn ? fe.load / 100 : 0, flow: !!s.flow.extrude },
    { id: "dryer", tag: "410-DR", label: "Dryer", g: "dryer", status: { c: dryerKg > CAPS.dryHold ? P.alarm : dryerKg > 1 ? P.run : P.wait, on: dryerKg > 1 }, value: f(s.dryOut.m, 1), unit: "% H₂O", pct: dryerKg / CAPS.dryHold, flow: !!s.flow.dry },
    { id: "coater", tag: "420-VC", label: "Vacuum coater", g: "coater", status: { c: s.coater.surfLast > 1 || s.oilTank.kg <= 0 ? P.alarm : s.coater.state === "idle" ? P.wait : P.run, on: s.coater.state !== "idle" }, value: s.coater.state === "idle" ? "0" : f(s.coater.kg, 0), unit: "kg", pct: s.coater.kg / 500, flow: !!s.flow.coatOut },
    { id: "cooler", tag: "430-CL", label: "Cooler", g: "cooler", status: { c: s.finished.temp > 40 ? P.alarm : coolKg > 1 ? P.run : P.wait, on: coolKg > 1 }, value: f(s.finished.temp, 0), unit: "°C", pct: coolKg / 900, flow: !!s.flow.cool },
    { id: "bagger", tag: "510-BB", label: "Bulk bagging", g: "bag", status: { c: s.block > 5 ? P.alarm : s.bag.state === "change" ? P.wait : s.flow.bag ? P.run : P.wait, on: s.bag.state === "filling" }, value: f(s.bag.kg, 0), unit: "kg", pct: s.bag.kg / s.bag.size, flow: !!s.flow.bag },
  ];

  const pens = {
    dens: { key: "dens", c: P.pen1, label: "Bulk density g/L", range: [r.spec.dens[0] - 70, r.spec.dens[1] + 70], spec: r.spec.dens },
    moist: { key: "moist", c: P.pen2, label: "Moisture %", range: [r.spec.moist[0] - 2, r.spec.moist[1] + 2], spec: r.spec.moist },
    mash: { key: "mash", c: P.pen3, label: "Mash moisture in %", range: [8, 11] },
    protein: { key: "protein", c: P.pen1, label: "Crude protein %", range: [r.spec.protein[0] - 3, r.spec.protein[1] + 3], spec: r.spec.protein },
    pdi: { key: "pdi", c: P.pen3, label: "Durability PDI %", range: [70, 100], spec: [r.spec.pdi, 100] },
    sme: { key: "sme", c: P.pen1, label: "Specific energy kWh/t", range: [0, 45] },
    press: { key: "press", c: P.pen2, label: "Die pressure bar", range: [0, 80] },
    rate: { key: "rate", c: P.pen3, label: "Line rate t/h", range: [0, 10] },
  };

  const totalBags = s.counts.good + s.counts.off;
  const qualityPct = totalBags ? (s.counts.good / totalBags) * 100 : 100;
  const shift = s.totals.run + s.totals.down;
  const availPct = shift > 0 ? (s.totals.exRun / shift) * 100 : 0;
  const exRate = s.totals.exRun > 0 ? s.totals.exKg / 1000 / (s.totals.exRun / 3600) : 0;
  const perfPct = s.totals.exRun > 60 ? c01(exRate / NAMEPLATE) * 100 : 0;
  const oee = (availPct / 100) * (perfPct / 100) * (qualityPct / 100) * 100;
  const oeeReady = s.totals.exRun > 120 && totalBags > 0;
  const kwhT = s.totals.prod > 0 ? s.totals.energy / (s.totals.prod / 1000) : 0;

  const activeAlarms = s.alarms.filter((a) => !a.ack).slice(0, 3);
  const ActivePanel = PANELS[sel];
  const selNode = nodes.find((n) => n.id === sel);

  return (
    <div style={{ ...paletteVars, background: P.canvas, minHeight: "100vh", color: P.ink, padding: 10 }}>
      {/* header */}
      <div className="flex flex-wrap items-center gap-2 mb-2 px-3 py-2" style={{ background: P.panel, border: "1px solid " + P.line }}>
        <div>
          <div style={{ ...LBL, fontSize: 9 }}>Aquafeed plant · extrusion</div>
          <div style={{ fontFamily: '"Archivo Narrow","Helvetica Neue",Arial,sans-serif', fontSize: 19, fontWeight: 700, letterSpacing: "0.02em", lineHeight: 1 }}>PLANT CONTROL</div>
        </div>
        <div className="px-3" style={{ borderLeft: "1px solid " + P.line }}>
          <div style={LBL}>Shift clock</div>
          <div style={{ ...MONO, fontSize: 17 }}>{clock}</div>
        </div>
        <div className="px-3" style={{ borderLeft: "1px solid " + P.line }}>
          <div style={LBL}>Product</div>
          <select
            value={s.recipe}
            aria-label="Product"
            onChange={(e) => {
              const k = e.target.value;
              /* Switching mid-run is allowed. The bins still hold the old
                 meal, so the two mix on the way through and the bagger
                 downgrades the transition. */
              S.current.recipe = k;
              S.current.set = { ...RECIPES[k].tune, mixTime: S.current.set.mixTime };
              ping();
            }}
            style={{ ...MONO, fontSize: 12, background: P.panel2, border: "1px solid " + P.line, padding: "2px 4px" }}
          >
            {Object.values(RECIPES).map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}
          </select>
        </div>
        <div className="flex-1" />
        <button
          onClick={() => {
            const st = S.current;
            if (st.lineOn) { st.lineOn = false; st.trip = "stopped by operator"; }
            else { st.lineOn = true; st.trip = null; st.starve = 0; st.block = 0; }
            ping();
          }}
          style={{ ...btn(s.lineOn), padding: "8px 16px", fontSize: 12, background: s.lineOn ? P.dark : P.panel }}
        >
          {s.lineOn ? "Stop line" : s.trip ? "Restart line" : "Start line"}
        </button>
        <button onClick={() => { S.current.set = { ...RECIPES[s.recipe].tune }; ping(); }} style={{ ...btn(false), padding: "8px 12px", fontSize: 11 }}>Load recipe setpoints</button>
        <div className="flex gap-1 items-center px-2" style={{ borderLeft: "1px solid " + P.line }}>
          <span style={LBL}>Speed</span>
          {[1, 5, 20, 60].map((sp) => (
            <button key={sp} onClick={() => { S.current.speed = sp; S.current.running = true; ping(); }} style={{ ...btn(s.speed === sp && s.running), fontSize: 10, padding: "4px 7px" }}>{sp}×</button>
          ))}
          <button onClick={() => { S.current.running = !S.current.running; ping(); }} style={{ ...btn(!s.running), fontSize: 10, padding: "4px 7px" }}>{s.running ? "Pause" : "Resume"}</button>
        </div>
        <button onClick={() => setHints(true)} style={{ ...btn(hints), fontSize: 11 }}>Hints</button>
        <button onClick={() => { S.current = initState(s.recipe); ping(); }} style={{ ...btn(false), fontSize: 10 }}>Reset shift</button>
      </div>

      {/* alarm banner */}
      <div className="flex items-stretch mb-2" style={{ border: "1px solid " + P.line, background: P.panel }}>
        <div className="px-3 py-1.5 flex items-center" style={{ background: activeAlarms.length ? (activeAlarms[0].sev === "alarm" ? P.alarm : P.warn) : P.panel2, color: activeAlarms.length ? "#fff" : P.mid, ...LBL, fontSize: 10 }}>
          {activeAlarms.length ? activeAlarms.length + " active" : "No alarms"}
        </div>
        <div className="flex-1 px-3 py-1.5 flex flex-col justify-center" style={{ minHeight: 34 }}>
          {activeAlarms.length === 0 && <span style={{ ...MONO, fontSize: 11, color: P.mid }}>All process values inside operating envelope.</span>}
          {activeAlarms.map((a, i) => (
            <span key={a.id + i} style={{ ...MONO, fontSize: 11, color: a.sev === "alarm" ? P.alarm : a.sev === "warn" ? "#8A6206" : P.mid, fontWeight: a.sev === "alarm" ? 700 : 400 }}>
              {String(Math.floor(a.t / 60)).padStart(2, "0")}:{String(Math.floor(a.t % 60)).padStart(2, "0")} — {a.msg}
            </span>
          ))}
        </div>
        {s.trip && !s.lineOn && (
          <div className="px-3 py-1.5 flex items-center" style={{ ...MONO, fontSize: 11, color: P.alarm, borderLeft: "1px solid " + P.line }}>
            LINE DOWN: {s.trip}
          </div>
        )}
        <button onClick={() => { S.current.alarms.forEach((a) => (a.ack = true)); ping(); }} style={{ ...btn(false), borderTop: 0, borderBottom: 0, borderRight: 0, fontSize: 10 }}>Acknowledge</button>
      </div>

      {/* mimic */}
      <div className="scrollx mb-2 px-2 py-2" style={{ background: P.panel2, border: "1px solid " + P.line }}>
        <div className="flex items-stretch" style={{ minWidth: 1650 }}>
          {nodes.map((n) => (
            <Node key={n.id} u={n} sel={sel === n.id} onSel={setSel} status={n.status} value={n.value} unit={n.unit} pct={n.pct} flowing={!!n.flow} />
          ))}
          <div className="flex items-center px-2" style={{ ...LBL, fontSize: 10 }}>
            <div>
              <div>Dispatch</div>
              <div style={{ ...MONO, fontSize: 15, color: P.ink }}>{totalBags} bags</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 mb-2 px-3 py-1" style={{ background: P.panel, border: "1px solid " + P.line }}>
        {[["Running", P.run], ["Waiting or stopped", P.wait], ["Fault", P.alarm], ["Not in use", P.mid]].map(([t, c]) => (
          <span key={t} className="flex items-center gap-1.5" style={{ ...LBL, fontSize: 9 }}>
            <span style={{ width: 8, height: 8, borderRadius: 8, background: c, border: "1px solid " + P.dark, display: "inline-block" }} />{t}
          </span>
        ))}
      </div>

      {help && (
        <div className="mb-2 px-3 py-2 flex items-start gap-3" style={{ background: P.panel, border: "1px solid " + P.line }}>
          <div style={{ ...MONO, fontSize: 11.5, lineHeight: 1.6, flex: 1 }}>
            Press <b>Start line</b>, then click any unit in the mimic to open its controls. The die is the bottleneck:
            screw speed and line rate set how much mechanical energy goes into the mash, which sets expansion, which
            sets bulk density, how much oil the pellet can hold and whether it floats. Every bag is graded against the
            product spec on the right.
          </div>
          <button onClick={() => setHelp(false)} style={{ ...btn(false), fontSize: 10 }}>Hide</button>
        </div>
      )}

      {/* main grid */}
      <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
        <Panel title={selNode?.label || sel} tag={selNode?.tag}>
          {ActivePanel && <ActivePanel {...ctx} />}
        </Panel>

        <div className="flex flex-col gap-2">
          <Panel title="Product quality vs spec" tag={r.short}>
            <div className="flex justify-end" style={{ marginTop: -4, marginBottom: 4 }}>
              <button onClick={() => setHints(true)} style={{ ...btn(false), fontSize: 10 }}>How do I fix this?</button>
            </div>

            {transition && (
              <div className="px-3 py-2 mb-2" style={{ background: "#EFDCDA", border: "1px solid " + P.alarm, ...MONO, fontSize: 11.5, lineHeight: 1.5 }}>
                <span style={{ color: P.alarm, fontWeight: 700 }}>Changeover in progress.</span>{" "}
                The finished bin holds a mix of products. Bags filled from it are downgraded until the old material
                has flushed through.
              </div>
            )}

            <SpecBar label="Bulk density" value={s.finished.dens} range={r.spec.dens} unit="g/L" min={200} max={800} />
            <SpecBar label="Moisture" value={s.finished.m} range={r.spec.moist} unit="%" min={3} max={14} />
            <SpecBar label="Added oil" value={s.finished.oilPct} range={r.spec.oil} unit="%" min={0} max={35} />
            <SpecBar label="Crude protein" value={s.finished.protein} range={r.spec.protein} unit="%" min={r.spec.protein[0] - 4} max={r.spec.protein[1] + 4} />
            <SpecBar label="Crude fat" value={s.finished.fat} range={r.spec.fat} unit="%" min={r.spec.fat[0] - 4} max={r.spec.fat[1] + 4} />
            <SpecBar label="Durability PDI" value={s.finished.pdi} range={[r.spec.pdi, 100]} unit="%" min={80} max={100} higherOk />
            <SpecBar label="Gelatinisation" value={s.ex.gelat} range={[r.spec.gelat, 100]} unit="%" min={40} max={100} higherOk />
            <SpecBar label="Pellet length" value={s.finished.len} range={r.spec.len} unit="mm" min={1} max={16} />

            <div className="flex justify-between items-center mt-2 pt-2" style={{ borderTop: "1px solid " + P.line }}>
              <span style={LBL}>Buoyancy</span>
              <span style={{ ...MONO, fontSize: 13, color: (s.finished.dens < 430) === r.spec.float ? P.ink : P.alarm, fontWeight: (s.finished.dens < 430) === r.spec.float ? 400 : 700 }}>
                {s.finished.dens < 430 ? "Floating" : s.finished.dens < 560 ? "Slow sinking" : "Sinking"}
                <span style={{ color: P.mid, fontSize: 10 }}> · want {r.spec.float ? "floating" : "sinking"}</span>
              </span>
            </div>
          </Panel>

          <Panel title="Trend" tag="chart recorder">
            <div className="flex flex-wrap gap-1 mb-2">
              {Object.entries(pens).map(([k, v]) => (
                <button key={k} onClick={() => setPen(k)} style={{ ...btn(pen === k), fontSize: 9.5, padding: "3px 7px" }}>{v.label}</button>
              ))}
            </div>
            <Trend hist={s.hist} pen={pens[pen]} />
          </Panel>

          <Panel title="Shift performance" tag="KPI">
            <div className="grid grid-cols-4 gap-3 pb-3 mb-3" style={{ borderBottom: "1px solid " + P.line }}>
              <Read label="OEE" value={oeeReady ? f(oee, 0) : "--"} unit="%" big bad={oeeReady && oee < 55} />
              <Read label="Availability" value={oeeReady ? f(availPct, 0) : "--"} unit="%" big bad={oeeReady && availPct < 85} />
              <Read label="Performance" value={oeeReady ? f(perfPct, 0) : "--"} unit="%" big />
              <Read label="Quality" value={oeeReady ? f(qualityPct, 0) : "--"} unit="%" big bad={oeeReady && qualityPct < 95} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Read label="Production" value={f(s.totals.prod / 1000, 1)} unit="t" big />
              <Read label="Extruder rate" value={f(exRate, 1)} unit="t/h" big />
              <Read label="Nameplate" value={f(NAMEPLATE, 0)} unit="t/h" />
              <Read label="Energy" value={f(kwhT, 0)} unit="kWh/t" />
              <Read label="Water evaporated" value={f(s.totals.evap / 1000, 2)} unit="t" />
              <Read label="Oil used" value={f(s.totals.oilUsed / 1000, 2)} unit="t" />
              <Read label="Extruder run time" value={f(s.totals.exRun / 60, 0)} unit="min" />
              <Read label="Extruder down time" value={f((shift - s.totals.exRun) / 60, 0)} unit="min" bad={shift - s.totals.exRun > shift * 0.15} />
              <Read label="Bags" value={s.counts.good + "/" + totalBags} unit="on spec" />
            </div>
            <div style={{ ...NOTE, marginTop: 8 }}>
              OEE is measured at the extruder, because that is the constraint. Availability is time the extruder was
              actually extruding against shift time, so trips and feed starvation both count. Performance is the
              extruder's own throughput against its {NAMEPLATE} t/h nameplate. Quality is bags inside spec.
            </div>
          </Panel>
        </div>
      </div>

      {hints && <HintOverlay r={r} advice={diagnose(s, r, fe, set, liveSurf)} onClose={() => setHints(false)} />}

      <div className="mt-2 px-3 py-1.5" style={{ ...NOTE, background: P.panel2, border: "1px solid " + P.line }}>
        Simulated process. Relationships between energy input, expansion, density, oil uptake and durability follow
        published extrusion behaviour but the numbers are illustrative, not a design tool.
      </div>
    </div>
  );
}
