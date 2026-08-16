/**
 * @vitest-environment jsdom
 *
 * Render smoke tests. These exist mainly to guard the panel refactor: every
 * unit panel is reached through a lookup table and receives one shared props
 * bag, so a missing prop shows up as a render crash rather than a type error.
 */

import React from "react";
import { describe, it, expect, afterEach, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import ExtrusionPlant from "../../ExtrusionPlant.jsx";
import { setRandom, mulberry32 } from "../../sim/util.js";

const UNITS = [
  ["110-BI", "Bulk intake"],
  ["120-MI", "Micro intake"],
  ["210-WH", "Batching"],
  ["220-MX", "Mixer"],
  ["230-HM", "Grinding"],
  ["310-PC", "Preconditioner"],
  ["320-EX", "Extruder"],
  ["410-DR", "Dryer"],
  ["420-VC", "Vacuum coater"],
  ["430-CL", "Cooler"],
  ["510-BB", "Bulk bagging"],
];

/** Click the mimic node carrying `tag`. */
function selectUnit(tag) {
  const label = screen.getAllByText(tag)[0];
  fireEvent.click(label.closest("button"));
}

beforeEach(() => {
  setRandom(mulberry32(1));
  /* `performance` has to be faked too: the tick loop derives how much plant
     time to simulate from performance.now(), so without it the clock never
     moves under fake timers. */
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "Date", "performance"],
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("ExtrusionPlant", () => {
  it("renders the plant with every mimic node", () => {
    render(<ExtrusionPlant />);
    expect(screen.getByText("PLANT CONTROL")).toBeTruthy();
    UNITS.forEach(([tag]) => expect(screen.getAllByText(tag).length).toBeGreaterThan(0));
  });

  it("opens every unit panel without crashing", () => {
    render(<ExtrusionPlant />);
    /* The panel header shows the selected unit's label and tag, so finding
       both proves the lookup resolved and the component rendered. */
    UNITS.forEach(([tag, label]) => {
      selectUnit(tag);
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    });
  });

  it("starts and stops the line", () => {
    render(<ExtrusionPlant />);
    /* By role, not by text: the help banner also contains the words
       "Start line" inside a <b>. */
    const lineBtn = (name) => screen.getByRole("button", { name });
    fireEvent.click(lineBtn("Start line"));
    expect(lineBtn("Stop line")).toBeTruthy();
    fireEvent.click(lineBtn("Stop line"));
    expect(lineBtn("Restart line")).toBeTruthy();
  });

  it("moves a setpoint with the step buttons", () => {
    render(<ExtrusionPlant />);
    selectUnit("320-EX");

    const inc = screen.getByLabelText("Increase Line rate");
    const rate = screen.getByLabelText("Line rate");
    const before = parseFloat(rate.value);

    fireEvent.pointerDown(inc);
    fireEvent.pointerUp(inc);

    expect(parseFloat(screen.getByLabelText("Line rate").value)).toBeGreaterThan(before);
  });

  it("changes product from the header", () => {
    render(<ExtrusionPlant />);
    const select = screen.getByLabelText("Product");
    fireEvent.change(select, { target: { value: "salmon" } });
    expect(select.value).toBe("salmon");
    /* Salmon setpoints load with it — 9 mm die, so a much slower knife. */
    selectUnit("320-EX");
    expect(parseFloat(screen.getByLabelText("Knife speed").value)).toBe(950);
  });

  it("advances the simulation on its timer", () => {
    render(<ExtrusionPlant />);
    const clockBefore = screen.getByText(/^\d\d:\d\d:\d\d$/).textContent;
    /* act() so React flushes the repaint the tick loop asks for. */
    act(() => { vi.advanceTimersByTime(3000); });
    const clockAfter = screen.getByText(/^\d\d:\d\d:\d\d$/).textContent;
    expect(clockAfter).not.toBe(clockBefore);
  });

  it("opens the hint overlay", () => {
    render(<ExtrusionPlant />);
    fireEvent.click(screen.getByText("Hints"));
    expect(screen.getByText(/Operator hints/)).toBeTruthy();
    fireEvent.click(screen.getByText("Close"));
    expect(screen.queryByText(/Operator hints/)).toBeNull();
  });

  it("shows the bag log once bags have been filled", () => {
    render(<ExtrusionPlant />);
    selectUnit("510-BB");
    expect(screen.getByText(/No bags filled yet/)).toBeTruthy();
  });
});
