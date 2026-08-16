/* Unit detail panels, keyed by mimic node id.
 *
 * These are module-scope components on purpose. When the panel switch lived
 * inside ExtrusionPlant it had to be *called* as a function rather than
 * mounted as an element: a component declared inside another component gets a
 * new function identity every render, so React treats it as a new type and
 * remounts the whole subtree — which destroys the DOM node under the
 * operator's finger before mouseup lands, and buttons stop responding on
 * touch. At module scope the identity is stable and that problem is gone.
 *
 * Do NOT wrap these in React.memo. Simulation state is mutated in place
 * inside a useRef, so `s` never changes identity and a memoized panel would
 * freeze permanently.
 */

import { IntakePanel } from "./IntakePanel.jsx";
import { BatchPanel } from "./BatchPanel.jsx";
import { MixerPanel } from "./MixerPanel.jsx";
import { GrinderPanel } from "./GrinderPanel.jsx";
import { PreconPanel } from "./PreconPanel.jsx";
import { ExtruderPanel } from "./ExtruderPanel.jsx";
import { DryerPanel } from "./DryerPanel.jsx";
import { CoaterPanel } from "./CoaterPanel.jsx";
import { CoolerPanel } from "./CoolerPanel.jsx";
import { BaggerPanel } from "./BaggerPanel.jsx";

export const PANELS = {
  intake: IntakePanel,
  micro: IntakePanel,
  batch: BatchPanel,
  mixer: MixerPanel,
  grinder: GrinderPanel,
  precon: PreconPanel,
  extruder: ExtruderPanel,
  dryer: DryerPanel,
  coater: CoaterPanel,
  cooler: CoolerPanel,
  bagger: BaggerPanel,
};
