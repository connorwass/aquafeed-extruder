# Aquafeed Extrusion Plant Simulator

**[Run it in your browser →](https://extruder.connorwass.com)**

An interactive simulation of a fish feed extrusion line, from bulk intake through to bulk bagging. Eleven units, three products, and a process model where the physics actually connects: how hard you drive the screw sets the specific mechanical energy, which sets how far the pellet expands at the die, which sets its bulk density, how much oil it can absorb, and whether the finished feed floats or sinks.

Push the line too hard and it trips. Fit too fine a mill screen and the mash bin drains until the extruder starves. Ask the coater for more oil than the pellet can hold and the surplus sits on the surface, leaches in the bag, and shows up as a durability failure twenty minutes later. There is roughly half an hour of product between the die and the bagger, so every change has to be made once and waited out.

It is a teaching and demonstration tool. The relationships between energy input, expansion, density, oil uptake and durability follow published extrusion behaviour, but the constants are calibrated for playability rather than lifted from a real plant. **Do not size equipment with it.**

### For the technically curious

- The process model in [`src/sim/`](src/sim/) imports no React and touches no DOM, so the whole plant runs headless in Node. Every calibration decision was made that way rather than by clicking sliders.
- Every random draw goes through a seedable source, which turns "these recipes run on spec" from a claim into [a test](src/sim/__tests__/recipes.test.js): three products, five seeds each, a full 8-hour shift with raw material variability on, zero off-spec bags.
- Material moves through three different structures — FIFO lot queues, residence-time parcel queues, and perfectly-mixed pools — because [each part of the line needs a different one](#material-flow).
- Conditioning travels with the material, so preconditioner changes lag by a full retention time while barrel changes act immediately. [There is a test for that too.](src/sim/__tests__/lag.test.js)

No build servers, no API, no account, no data collected. It is a static page that computes everything in your tab.

---

## What it simulates

Eleven units, in order, each clickable in the mimic diagram for its own control panel:

| Tag | Unit | What it does |
|---|---|---|
| 110-BI | Bulk intake | Three silos, 60 t each, lot quality re-rolls on delivery |
| 120-MI | Micro intake | Vitamin/mineral premix, pigment, binder |
| 210-WH | Batching | 2 t weighments on recipe percentages, 70 s cycle |
| 220-MX | Mixer | Batch mixer, operator-set mix time, CV readout |
| 230-HM | Grinding | Hammer mill, screen size sets both fineness and throughput cap |
| 310-PC | Preconditioner | Water and steam addition, shaft speed sets retention |
| 320-EX | Extruder | Line rate, screw speed, barrel temperature, in-barrel water/steam/oil, knife |
| 410-DR | Dryer | Air temperature and retention, bed load limit |
| 420-VC | Vacuum coater | 500 kg batch cycle, oil uptake limited by pellet porosity |
| 430-CL | Cooler | Airflow sets exit temperature |
| 510-BB | Bulk bagging | 500/1000/1250 kg bags, each graded against spec |

Three products ship with it, each with its own die, recipe, setpoints and specification. You can switch product mid-run; see [Product changeover](#product-changeover).

---

## Running it locally

```bash
npm install
npm run dev      # local dev server
npm run build    # static output in dist/
npm run preview  # serve the built output
npm test         # headless model tests
```

Node 22 (see `.nvmrc`). No Tailwind, no PostCSS, no CSS framework: layout uses about thirty hand-written utility classes in `src/index.css`, and everything colour-related is inline style from the `P` palette in `src/ui/theme.js`. The palette is handed to CSS as custom properties on the root element, so it has exactly one definition.

## Deploying

Cloudflare Pages, connected to this repo.

- Build command `npm run build`, output directory `dist`, `NODE_VERSION=22`
- Custom domain added in the Pages project. DNS is already in the Cloudflare zone so the CNAME is created automatically
- No environment variables, no server, no API calls. It is entirely static and runs client-side
- No `_redirects` file: there is no router and no deep links

`vite.config.js` sets `base: './'`, so the build works unchanged at the site root or under a subpath like `/extruder`.

To put a login in front of it, Cloudflare Access on the hostname. Nothing in the app needs to change.

---

## How the code is organised

`src/sim/` is the plant. It imports no React and knows nothing about the DOM, so the whole model runs headless in Node — which is how every calibration decision here was made, and what the test suite exercises.

| Module | Contains |
|---|---|
| `sim/util.js` | Numeric helpers, and the seedable random source every draw goes through |
| `sim/recipes.js` | `RECIPES`, ingredient composition, screens, capacities, nameplate |
| `sim/bins.js` | The three material structures, and the recipe tallies |
| `sim/process.js` | `precondition`, `extrude`, `fineness`, `pelletLength` — pure functions |
| `sim/state.js` | `initState`, alarms, trips |
| `sim/step.js` | One tick of the plant |
| `sim/diagnose.js` | Live operator advice |

`src/ui/` is presentation: `theme.js` for the palette and type, `primitives.jsx` for the shared controls, `Mimic.jsx`, `Trend.jsx` and `HintOverlay.jsx` for the big pieces, and `panels/` for the eleven unit detail panels. `src/ExtrusionPlant.jsx` wires it together.

### The render loop

Simulation state lives in a `useRef`, not `useState`. A `setInterval` steps the model and then forces a repaint. State is mutated directly because copying an object holding several hundred parcel records eight times a second is wasteful and buys nothing.

Two things about this that will bite you if you forget them:

- **Repaint pauses while a pointer is down.** Without this, dragging a slider on a touch screen fights the repaint. The listeners cover both pointer and touch events.
- **Never wrap a panel in `React.memo`.** Because the state object is mutated in place it never changes identity, so a memoized panel would freeze permanently and never update again.

The panels used to be a `switch` inside `ExtrusionPlant`, called as `{Detail()}` rather than mounted as `<Detail />`. That was necessary: a component declared inside another component gets a new function identity every render, so React treats it as a new type and remounts the whole subtree, which destroys the DOM node under your finger before mouseup lands and stops buttons responding on touch. Now that the panels are module-scope components in `ui/panels/`, their identity is stable and they mount normally through the `PANELS` lookup.

### Material flow

Material moves through three different structures depending on what the physics needs:

- **FIFO lot queues** (`binPush` / `binDraw`) for the mixed meal bin and mash bin. Bins are close to first in, first out in reality, and modelling them as perfectly-mixed pools ironed all the batch-to-batch variation flat.
- **Parcel queues with residence times** (`drainQueue`) for the preconditioner, dryer and cooler. Each parcel carries its own quality attributes and pops when its residence has elapsed. This is what gives the line its lag: about 20 minutes of product sits between the die and the bag. Queues drain from the front only, so parcels cannot overtake each other even if you shorten a retention setpoint mid-run — which is what plug flow through a dryer belt actually does.
- **Perfectly-mixed pools** (`blend` / `poolDraw`) for the dried product surge and the finished bin, where the holdup is small enough that it does not matter.

Attribute keys are declared in lists that must be kept in sync when you add a quality parameter:

- `QF` for what travels through the FIFO bins (moisture, hardness, starch, protein, fat)
- `QK` for what travels through the finished pool and into a bag
- the explicit key arrays in the `blend` calls for the dryer output pool

Miss one and the value silently becomes `NaN` at the far end. Adding protein and fat caught this twice, which is why `recipes.test.js` asserts every finished attribute is finite.

---

## The process model

### Preconditioner

```
moisture  = mash moisture + water% + 0.95 × steam%
temp      = 24 + 7.0 × steam% − 0.9 × water%      capped 98°C
retention = 320 − 0.75 × (shaft rpm − 150)        clamped 50 to 320 s
condIdx   = f(retention) × f(temp) × f(moisture)  each 0 to 1
```

Water alone conditions cold. Steam carries the heat that actually cooks starch. Target is 24 to 27% moisture and above 85°C.

Conditioning is captured onto the parcel as it enters and travels with it, so a change here takes a full retention time to reach the die. Barrel setpoints act at the screw and take effect immediately. `lag.test.js` guards both halves of that.

### Extruder

Specific mechanical energy is the centre of the whole model:

```
SME = 26 × (rpm/400)^0.9 × (5/rate)^0.5 × (24/preconM)
        × (1 − 0.012 × heat) × (1 + hardness) × (1 − slip) × (1 − 0.03 × barrel injection)
```

where `heat` is the barrel temperature setpoint mapped to a 0 to 11 index, and

```
slip = 0.02 × min(barrelOil, 1) + 0.18 × max(0, barrelOil − 1)
```

That step change at 1% is the in-barrel oil behaviour: a skim is harmless, past 1% the melt slips and mechanical energy falls away fast. At 3% you lose 38% of your SME and the product comes out dense and undercooked.

From SME everything else follows:

```
gelatinisation = 25 + 1.9 × SME + 22 × condIdx
die temp       = 50 + 0.5 × preconT + 1.5 × SME + 2.5 × heat + 4 × barrelSteam − 1.6 × barrelWater
expansion (EI) = 1 + 1.2 × f(SME) × f(starch) × f(die moisture) × f(die temp)
dry density    = 800 / EI^1.7
die pressure   = 12 + 30 × (rate/dieCap)^1.4 × (25/mDie)^1.3 × (135/dieT)^0.7
motor load     = SME × rate / 250 kW
```

Moisture at the die peaks the expansion term at 25.5%, falling away either side. Too wet or too dry and the pellet collapses no matter what the screw is doing.

Pressure needs rate *and* dryness. Ten tonnes an hour through the 7.2 t/h tilapia die is a warning at about 63 bar, not a trip; take the conditioning water away as well and it goes past 70 bar and stops the line.

### Dryer

```
m_out = 5 + (m_in − 5) × exp(−0.10 × R × (T − 45)/70)
```

`R` is retention in minutes, derated by bed load once holdup exceeds 3000 kg. Mass balance is done on dry matter so evaporated water is tracked properly.

### Vacuum coater

```
uptake limit = (8 + 40 × f(EI)) × (0.62 + 0.38 × vacuum)
```

Oil the pellet cannot absorb sits on the surface, leaches in the bag and costs durability. This is the interesting constraint in the salmon recipe: 27% coating oil is only achievable if you expand the pellet enough at the die to hold it.

### Composition

Protein and fat are computed properly rather than assumed. Each ingredient carries a dry-matter protein and fat figure. Batching computes the mash composition from actual recipe percentages, it rides through the bins with everything else, and at the coater it converts to an as-fed basis:

```
fracD   = 1 − moisture/100 − addedOil/100
protein = proteinDM × fracD
fat     = fatDM × fracD + addedOil
```

So oil and moisture genuinely dilute protein, and nothing downstream of the scale can add any back.

### Product changeover

Switching product mid-run changes the batching recipe immediately, but the bins and queues still hold the old meal. Rather than pretend otherwise, every parcel, bin lot and pool carries a tally of how much mass came from which recipe.

- A bag is graded against the recipe it was actually made to, not the one currently selected
- A bag with more than 2% off-recipe material fails as `changeover` and counts against OEE quality
- Composition follows the material, die geometry follows the machine, which during a changeover are two different recipes

Expect a run of downgraded bags across a changeover. The less holdup you leave in the bins when you switch, the fewer you make.

### Raw material variability

Every delivery re-rolls a lot for that bin: moisture, protein, starch and grind hardness. Each 2 t batch adds noise on top. Because the bins are FIFO, a batch reaches the die as a step change roughly every 20 minutes rather than being averaged away.

Measured over 8 hour runs it moves bulk density by about ±25 g/L, roughly half the spec band, without breaking spec at recipe setpoints. There is a toggle on the batching panel to switch it off.

### OEE

Measured at the extruder, because that is the constraint. Measuring it at the bagger was wrong: production lags the extruder by half an hour, loses water in the dryer and gains oil at the coater, so the tonnes never match what the constraint actually did.

- **Availability** = time the extruder was actually extruding, over shift time. Trips and feed starvation both count against it
- **Performance** = extruder throughput against a 7.5 t/h nameplate
- **Quality** = bags inside spec

The shift clock starts when the line is first started, not on page load.

---

## Products

| | Tilapia floater | Barramundi | Salmon grower |
|---|---|---|---|
| Die | 4.0 mm × 220 | 5.0 mm × 150 | 9.0 mm × 60 |
| Bulk density | 320 to 410 g/L | 500 to 620 | 460 to 570 |
| Moisture | 7.0 to 9.5% | 6.5 to 8.8% | 5.5 to 7.6% |
| Added oil | 6 to 9% | 13 to 17% | 25 to 30% |
| Crude protein | 27.0 to 30.5% | 37.0 to 41.0% | 33.0 to 37.0% |
| Crude fat | 7.5 to 10.0% | 16.0 to 19.0% | 28.0 to 31.5% |
| Durability | ≥ 94% | ≥ 93% | ≥ 95% |
| Buoyancy | floating | sinking | sinking |

Each recipe's shipped setpoints run inside spec, verified on every test run rather than claimed.

---

## Testing

```bash
npm test
```

Because `src/sim/` imports no React, the model runs headless in Node. Every random draw goes through a seedable source (`setRandom`, `mulberry32` in `sim/util.js`), so a failing shift is reproducible rather than a story about something that happened once.

| Suite | Guards |
|---|---|
| `recipes.test.js` | All three products, five seeds each, a full 8 h shift with variability on, zero off-spec bags. Also asserts no finished attribute is ever non-finite |
| `lag.test.js` | Conditioning changes lag by the preconditioner retention time; barrel changes do not; there is 20 minutes of product between die and bag |
| `changeover.test.js` | Transition bags are downgraded, bags grade against the recipe they were made to, and the recipe tally always matches mass |
| `massbalance.test.js` | Everything entering the line is bagged, evaporated, or still inside it. Holdup is stable at a sustainable rate and the queues drain when the line stops |
| `trips.test.js` | Die pressure, motor load, feed starvation, held batches, clean restart, and in-barrel oil slip |
| `ui/ExtrusionPlant.test.jsx` | The app renders, all eleven panels open, setpoints move, product switches, and the tick loop advances the clock |

The UI suite runs in jsdom via a per-file docblock; everything else runs in node.

---

## Known simplifications

Things deliberately left out, in rough order of how much they would improve realism:

- **One barrel zone.** Real machines have five or six with independent setpoints, and the temperature profile along the barrel matters. Zones were considered and dropped as too much complexity for the value
- **No screw configuration.** Screw profile is arguably a bigger lever on SME than speed and is not represented at all
- **No wear.** Dies, screws and knives do not degrade, so there is no maintenance dimension
- **Mixer CV and weigh error are cosmetic.** Both are computed and displayed but neither feeds product quality
- **Grind fineness is captured at the extruder feed**, not at the mill, so changing the screen affects material already in the mash bin
- **No ambient conditions.** Cooler performance ignores humidity, which in a real plant is the difference between summer and winter
- **Recipe cost is not modelled**, so there is no least-cost formulation tension
- **Fines and returns are not recycled.** Durability is scored but broken product does not come back into the process
- **Single die plate per product.** You cannot change hole count or open area independently of the recipe

## Possible next steps

- Recipe cost per tonne, so the operator trades quality against margin rather than just against throughput
- A shift report on stop: OEE waterfall, spec compliance, energy and water per tonne
- Scenario mode: start mid-shift with something already wrong and see how fast it gets diagnosed
- Persisted shift history for comparing runs

---

## Contributing

Issues and pull requests are welcome, particularly from anyone who has run a real extrusion line — the calibration is the part most likely to be wrong, and the [known simplifications](#known-simplifications) are the honest list of where.

If you change anything in `src/sim/`, run `npm test` before opening a PR. The recipe suite is the one that matters: it is what stops a plausible-looking model tweak quietly ruining a product.

## Licence

MIT — see [LICENSE](LICENSE). Use it, fork it, teach with it.

The model is illustrative. It is not a design tool and carries no warranty, expressed or implied, as the licence says at rather more length.
