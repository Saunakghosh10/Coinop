import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { JoystickValue } from "@/registry/coinop/ui/joystick-pad";
import { JoystickPad } from "@/registry/coinop/ui/joystick-pad";

const reduceMotion = () => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        addEventListener: vi.fn<() => void>(),
        addListener: vi.fn<() => void>(),
        dispatchEvent: vi.fn<() => boolean>(),
        matches: query.includes("prefers-reduced-motion: reduce"),
        media: query,
        onchange: null,
        removeEventListener: vi.fn<() => void>(),
        removeListener: vi.fn<() => void>(),
      }) as unknown as MediaQueryList
  );
};

const fieldOf = (container: HTMLElement) => {
  const field = container.querySelector<HTMLElement>(
    "[data-slot=joystick-pad] > div > div[aria-hidden]"
  );
  if (!field) {
    throw new Error("field not found");
  }
  return field;
};

const xSlider = (name = "X") =>
  screen.getByRole("slider", { name }) as HTMLInputElement;
const ySlider = (name = "Y") =>
  screen.getByRole("slider", { name }) as HTMLInputElement;

const Controlled = () => {
  const [v, setV] = React.useState({ x: 10, y: 10 });
  return <JoystickPad value={v} onValueChange={setV} />;
};

describe(JoystickPad, () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("should render a named group with two named sliders when rendered", () => {
    render(<JoystickPad />);
    expect(screen.getByRole("group", { name: "Position" })).toBeInTheDocument();
    expect(xSlider()).toHaveAttribute("aria-valuetext", "X 50");
    expect(ySlider()).toHaveAttribute("aria-valuetext", "Y 50");
    expect(ySlider()).toHaveAttribute("aria-orientation", "vertical");
  });

  it("should use aria-label, aria-labelledby and axis labels when given", () => {
    render(
      <>
        <span id="focus-label">Focal point</span>
        <JoystickPad aria-labelledby="focus-label" xLabel="Left" yLabel="Top" />
      </>
    );
    expect(
      screen.getByRole("group", { name: "Focal point" })
    ).toBeInTheDocument();
    expect(xSlider("Left")).toHaveAttribute("aria-valuetext", "Left 50");
    expect(ySlider("Top")).toBeInTheDocument();
  });

  it("should let a label element name the X slider when given an id", () => {
    render(
      <>
        <label htmlFor="jp">Horizontal</label>
        <JoystickPad id="jp" />
      </>
    );
    expect(screen.getByLabelText("Horizontal")).toBe(xSlider());
  });

  it("should move one step per arrow key in that direction when a slider is focused", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: JoystickValue) => void>();
    render(<JoystickPad onValueChange={onValueChange} />);
    xSlider().focus();
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 51, y: 50 });
    await user.keyboard("{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 51, y: 49 });
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 51, y: 51 });
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 49, y: 51 });
    // A native range has an implicit aria-valuenow equal to its value.
    expect(xSlider().value).toBe("49");
    expect(xSlider()).toHaveAttribute("aria-valuetext", "X 49");
    expect(ySlider().value).toBe("51");
  });

  it("should steer both axes from the Y slider when it is focused", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: JoystickValue) => void>();
    render(<JoystickPad onValueChange={onValueChange} />);
    ySlider().focus();
    await user.keyboard("{ArrowRight}{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 51, y: 49 });
  });

  it("should move ten steps when Shift is held with an arrow", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: JoystickValue) => void>();
    render(<JoystickPad onValueChange={onValueChange} />);
    xSlider().focus();
    await user.keyboard("{Shift>}{ArrowRight}{ArrowDown}{/Shift}");
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 60, y: 60 });
  });

  it("should announce both values when a key moves the other axis", async () => {
    const user = userEvent.setup();
    const { container } = render(<JoystickPad />);
    const region = container.querySelector("[aria-live]");
    xSlider().focus();
    await user.keyboard("{ArrowDown}");
    expect(region).toHaveTextContent("X 50, Y 51");
  });

  it("should commit the value when an arrow key is released", async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn<(value: JoystickValue) => void>();
    render(<JoystickPad onValueCommit={onValueCommit} />);
    xSlider().focus();
    await user.keyboard("{ArrowRight}");
    expect(onValueCommit).toHaveBeenCalledOnce();
    expect(onValueCommit).toHaveBeenLastCalledWith({ x: 51, y: 50 });
  });

  it("should clamp at max and min and not call back when pushed past the edge", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: JoystickValue) => void>();
    render(
      <JoystickPad
        defaultValue={{ x: 100, y: 0 }}
        onValueChange={onValueChange}
      />
    );
    xSlider().focus();
    await user.keyboard("{ArrowRight}{ArrowUp}");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.keyboard("{Shift>}{ArrowRight}{ArrowDown}{/Shift}");
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 100, y: 10 });
  });

  it("should clamp a shift move to the edge when ten steps would overshoot", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: JoystickValue) => void>();
    render(
      <JoystickPad
        defaultValue={{ x: 95, y: 3 }}
        onValueChange={onValueChange}
      />
    );
    xSlider().focus();
    await user.keyboard("{Shift>}{ArrowRight}{ArrowUp}{/Shift}");
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 100, y: 0 });
  });

  it("should snap to step without float drift when step is a decimal", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: JoystickValue) => void>();
    render(
      <JoystickPad min={0} max={1} step={0.1} onValueChange={onValueChange} />
    );
    xSlider().focus();
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 0.6, y: 0.5 });
    await user.keyboard(
      "{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}"
    );
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 1, y: 0.5 });
  });

  it("should snap and clamp defaultValue to the grid when it is off-grid", () => {
    render(<JoystickPad step={5} defaultValue={{ x: 42, y: 140 }} />);
    expect(xSlider().value).toBe("40");
    expect(ySlider().value).toBe("100");
  });

  it("should centre on a custom range when no defaultValue is given", () => {
    render(<JoystickPad min={-10} max={10} step={2} />);
    expect(xSlider().value).toBe("0");
  });

  it("should take Home, End and PageUp moves from the native slider", () => {
    // jsdom has no native range key handling, so the browser's resulting
    // change event stands in for Home / End / PageUp / PageDown.
    const onValueChange = vi.fn<(value: JoystickValue) => void>();
    render(<JoystickPad onValueChange={onValueChange} />);
    fireEvent.change(xSlider(), { target: { value: "0" } });
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 0, y: 50 });
    fireEvent.change(ySlider(), { target: { value: "100" } });
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 0, y: 100 });
    fireEvent.change(ySlider(), { target: { value: "90" } });
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 0, y: 90 });
  });

  it("should report but not move when the value is controlled", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: JoystickValue) => void>();
    render(
      <JoystickPad value={{ x: 20, y: 30 }} onValueChange={onValueChange} />
    );
    xSlider().focus();
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 21, y: 30 });
    expect(xSlider().value).toBe("20");
  });

  it("should follow the parent when a controlled value changes", async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    xSlider().focus();
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowDown}");
    expect(xSlider().value).toBe("12");
    expect(ySlider().value).toBe("11");
  });

  it("should clamp a controlled value that is out of range", () => {
    render(<JoystickPad value={{ x: 150, y: -5 }} />);
    expect(xSlider().value).toBe("100");
    expect(ySlider().value).toBe("0");
  });

  it("should not move or call back when disabled", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: JoystickValue) => void>();
    const onValueCommit = vi.fn<(value: JoystickValue) => void>();
    render(
      <JoystickPad
        disabled
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
      />
    );
    expect(xSlider()).toBeDisabled();
    expect(ySlider()).toBeDisabled();
    await user.tab();
    expect(xSlider()).not.toHaveFocus();
    xSlider().focus();
    await user.keyboard("{ArrowRight}{ArrowDown}");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onValueCommit).not.toHaveBeenCalled();
    expect(xSlider().value).toBe("50");
  });

  it("should post both axes with a form when given a name", async () => {
    const user = userEvent.setup();
    render(
      <form aria-label="crop">
        <JoystickPad name="focus" />
      </form>
    );
    xSlider().focus();
    await user.keyboard("{ArrowRight}");
    const data = new FormData(
      screen.getByRole("form", { name: "crop" }) as HTMLFormElement
    );
    expect(data.get("focus-x")).toBe("51");
    expect(data.get("focus-y")).toBe("50");
  });

  it("should mark both sliders invalid when invalid is set", () => {
    render(<JoystickPad invalid />);
    expect(xSlider()).toHaveAttribute("aria-invalid", "true");
    expect(ySlider()).toHaveAttribute("aria-invalid", "true");
  });

  it("should put the point where the field is pressed and commit on release", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: JoystickValue) => void>();
    const onValueCommit = vi.fn<(value: JoystickValue) => void>();
    const { container } = render(
      <JoystickPad
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
      />
    );
    const field = fieldOf(container);
    // jsdom has no layout: give the field a 200 x 200 box at the origin.
    // The point travels inside a 10px inset, so 25% sits at 10 + 180 * 0.25.
    vi.spyOn(field, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ height: 200, width: 200, x: 0, y: 0 })
    );
    await user.pointer({
      coords: { clientX: 55, clientY: 145 },
      keys: "[MouseLeft]",
      target: field,
    });
    expect(onValueChange).toHaveBeenLastCalledWith({ x: 25, y: 75 });
    expect(onValueCommit).toHaveBeenLastCalledWith({ x: 25, y: 75 });
  });

  it("should reach the very edge of the range when the field is pressed inside its inset", async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn<(value: JoystickValue) => void>();
    const { container } = render(<JoystickPad onValueCommit={onValueCommit} />);
    const field = fieldOf(container);
    vi.spyOn(field, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ height: 200, width: 200, x: 0, y: 0 })
    );
    await user.pointer({
      coords: { clientX: 4, clientY: 196 },
      keys: "[MouseLeft]",
      target: field,
    });
    expect(onValueCommit).toHaveBeenLastCalledWith({ x: 0, y: 100 });
  });

  it("should ignore field presses when disabled", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: JoystickValue) => void>();
    const { container } = render(
      <JoystickPad disabled onValueChange={onValueChange} />
    );
    const field = fieldOf(container);
    vi.spyOn(field, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ height: 200, width: 200, x: 0, y: 0 })
    );
    await user.pointer({
      coords: { clientX: 10, clientY: 10 },
      keys: "[MouseLeft]",
      target: field,
    });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should still reach the final value when reduced motion is on", async () => {
    reduceMotion();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onValueCommit = vi.fn<(value: JoystickValue) => void>();
    render(<JoystickPad onValueCommit={onValueCommit} />);
    xSlider().focus();
    await user.keyboard("{ArrowRight}{ArrowDown}");
    await act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(onValueCommit).toHaveBeenLastCalledWith({ x: 51, y: 51 });
    expect(xSlider().value).toBe("51");
    expect(ySlider().value).toBe("51");
  });
});
