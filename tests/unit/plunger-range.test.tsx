import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PlungerRange } from "@/registry/coinop/ui/plunger-range";

import { installFakeAudio } from "./fake-audio";

/** Fail loudly when an element the test needs is missing. */
const must = <T,>(value: T | null | undefined): T => {
  if (value === null || value === undefined) {
    throw new Error("Expected element is missing");
  }
  return value;
};

const REDUCE = "(prefers-reduced-motion: reduce)";
const originalMatchMedia = window.matchMedia;

const stubReducedMotion = () => {
  window.matchMedia = vi.fn<(query: string) => unknown>((query: string) => ({
    addEventListener: vi.fn<() => void>(),
    addListener: vi.fn<() => void>(),
    dispatchEvent: vi.fn<() => boolean>(),
    matches: query === REDUCE,
    media: query,
    onchange: null,
    removeEventListener: vi.fn<() => void>(),
    removeListener: vi.fn<() => void>(),
  })) as unknown as typeof window.matchMedia;
};

const slider = () =>
  screen.getByRole("slider", { name: "Team size" }) as HTMLInputElement;
const field = () =>
  screen.getByRole("spinbutton", { name: "Exact value" }) as HTMLInputElement;

/**
 * jsdom does not step a range input on arrow keys, so do what the browser
 * does: fire the key, then the change event with the stepped value.
 */
const pressRangeKey = (input: HTMLInputElement, key: string, next: number) => {
  fireEvent.keyDown(input, { key });
  fireEvent.change(input, { target: { value: String(next) } });
};

/** The ball's resting x, read from its SVG transform (lane y is 66). */
const ballX = (container: HTMLElement) => {
  const groups = [...container.querySelectorAll("svg g")];
  const ball = groups.find((g) =>
    /^translate\([\d.]+ 66\)$/.test(g.getAttribute("transform") ?? "")
  );
  const match = /^translate\(([\d.]+) 66\)$/.exec(
    ball?.getAttribute("transform") ?? ""
  );
  return match ? Number(match[1]) : Number.NaN;
};

/** X0 + frac * (X1 - X0) from the component's SVG geometry. */
const xFor = (frac: number) => 148 + frac * (336 - 148);

describe(PlungerRange, () => {
  beforeEach(() => {
    installFakeAudio();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    window.matchMedia = originalMatchMedia;
  });

  const setup = () =>
    userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

  it("should render a named slider and a named number field when given aria-label", () => {
    render(<PlungerRange aria-label="Team size" />);
    expect(slider()).toBeInTheDocument();
    expect(field()).toBeInTheDocument();
    expect(slider()).toHaveAttribute("min", "0");
    expect(slider()).toHaveAttribute("max", "100");
  });

  it("should be named by a label when the id is used with htmlFor", () => {
    render(
      <>
        <label htmlFor="size">Team size</label>
        <PlungerRange id="size" />
      </>
    );
    expect(slider()).toHaveAttribute("id", "size");
  });

  it("should start at min when no defaultValue is given", () => {
    render(<PlungerRange aria-label="Team size" min={10} max={50} />);
    expect(slider().value).toBe("10");
    expect(field().value).toBe("10");
  });

  it("should clamp and snap the defaultValue when it is out of range or off step", () => {
    const { unmount } = render(
      <PlungerRange aria-label="Team size" defaultValue={150} />
    );
    expect(slider().value).toBe("100");
    unmount();
    render(<PlungerRange aria-label="Team size" step={5} defaultValue={12} />);
    expect(slider().value).toBe("10");
  });

  it("should call onValueChange for each key step when the arrow keys move the range", () => {
    const onValueChange = vi.fn<(value: number) => void>();
    render(
      <PlungerRange
        aria-label="Team size"
        defaultValue={50}
        onValueChange={onValueChange}
      />
    );
    pressRangeKey(slider(), "ArrowRight", 51);
    pressRangeKey(slider(), "ArrowUp", 52);
    pressRangeKey(slider(), "ArrowLeft", 51);
    pressRangeKey(slider(), "ArrowDown", 50);
    pressRangeKey(slider(), "PageUp", 60);
    pressRangeKey(slider(), "PageDown", 50);
    pressRangeKey(slider(), "End", 100);
    pressRangeKey(slider(), "Home", 0);
    expect(onValueChange.mock.calls.map(([v]) => v)).toStrictEqual([
      51, 52, 51, 50, 60, 50, 100, 0,
    ]);
    expect(slider().value).toBe("0");
    expect(field().value).toBe("0");
  });

  it("should snap to the step when the range reports a value between steps", () => {
    const onValueChange = vi.fn<(value: number) => void>();
    render(
      <PlungerRange
        aria-label="Team size"
        step={0.1}
        min={0}
        max={1}
        onValueChange={onValueChange}
      />
    );
    fireEvent.change(slider(), { target: { value: "0.30000000000000004" } });
    expect(onValueChange).toHaveBeenLastCalledWith(0.3);
  });

  it("should fire to the typed value when Enter is pressed in the number field", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    const { container } = render(
      <PlungerRange aria-label="Team size" onValueChange={onValueChange} />
    );
    await user.clear(field());
    await user.type(field(), "50{Enter}");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(50);
    expect(slider().value).toBe("50");
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(ballX(container)).toBeCloseTo(xFor(0.5), 1);
  });

  it("should commit the typed value when the number field loses focus", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(
      <PlungerRange aria-label="Team size" onValueChange={onValueChange} />
    );
    await user.clear(field());
    await user.type(field(), "25");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.tab();
    expect(onValueChange).toHaveBeenCalledWith(25);
    expect(slider().value).toBe("25");
  });

  it("should clamp to max when a typed value is above the range", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(
      <PlungerRange aria-label="Team size" onValueChange={onValueChange} />
    );
    await user.clear(field());
    await user.type(field(), "250{Enter}");
    expect(onValueChange).toHaveBeenCalledWith(100);
    expect(field().value).toBe("100");
  });

  it("should clamp to min when a typed value is below the range", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(
      <PlungerRange
        aria-label="Team size"
        min={10}
        defaultValue={40}
        onValueChange={onValueChange}
      />
    );
    await user.clear(field());
    await user.type(field(), "-5{Enter}");
    expect(onValueChange).toHaveBeenCalledWith(10);
  });

  it("should round to the step and its decimals when a typed value is off step", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(
      <PlungerRange
        aria-label="Team size"
        min={0}
        max={10}
        step={0.5}
        onValueChange={onValueChange}
      />
    );
    await user.clear(field());
    await user.type(field(), "2.26{Enter}");
    expect(onValueChange).toHaveBeenCalledWith(2.5);
    expect(field().value).toBe("2.5");
  });

  it("should keep the value when the typed text is empty", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(
      <PlungerRange
        aria-label="Team size"
        defaultValue={30}
        onValueChange={onValueChange}
      />
    );
    await user.clear(field());
    await user.keyboard("{Enter}");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(field().value).toBe("30");
  });

  it("should drop the typed text when Escape is pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(
      <PlungerRange
        aria-label="Team size"
        defaultValue={30}
        onValueChange={onValueChange}
      />
    );
    await user.clear(field());
    await user.type(field(), "80{Escape}");
    expect(field().value).toBe("30");
    await user.tab();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should not call onValueChange when the typed value equals the current value", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(
      <PlungerRange
        aria-label="Team size"
        defaultValue={30}
        onValueChange={onValueChange}
      />
    );
    await user.clear(field());
    await user.type(field(), "30{Enter}");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should set the value from the pull depth when the plunger is dragged back and released", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    const { container } = render(
      <PlungerRange aria-label="Team size" onValueChange={onValueChange} />
    );
    const lane = must(must(container.querySelector("svg")).parentElement);
    // DRAG_RANGE is 180 CSS pixels: pulling back 90 is half way.
    await user.pointer([
      { coords: { clientX: 300 }, keys: "[MouseLeft>]", target: lane },
      { coords: { clientX: 250 }, target: lane },
      { coords: { clientX: 210 }, target: lane },
    ]);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(field().value).toBe("50");
    await user.pointer({
      coords: { clientX: 210 },
      keys: "[/MouseLeft]",
      target: lane,
    });
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(50);
    expect(slider().value).toBe("50");
    expect(slider()).toHaveFocus();
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(ballX(container)).toBeCloseTo(xFor(0.5), 1);
  });

  it("should clamp to max when the plunger is pulled past full", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    const { container } = render(
      <PlungerRange aria-label="Team size" onValueChange={onValueChange} />
    );
    const lane = must(must(container.querySelector("svg")).parentElement);
    await user.pointer([
      { coords: { clientX: 500 }, keys: "[MouseLeft>]", target: lane },
      { coords: { clientX: 0 }, target: lane },
      { coords: { clientX: 0 }, keys: "[/MouseLeft]", target: lane },
    ]);
    expect(onValueChange).toHaveBeenCalledWith(100);
  });

  it("should keep the value when the pull is cancelled", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    const { container } = render(
      <PlungerRange
        aria-label="Team size"
        defaultValue={20}
        onValueChange={onValueChange}
      />
    );
    const lane = must(must(container.querySelector("svg")).parentElement);
    await user.pointer([
      { coords: { clientX: 300 }, keys: "[MouseLeft>]", target: lane },
      { coords: { clientX: 200 }, target: lane },
    ]);
    fireEvent.pointerCancel(lane);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(slider().value).toBe("20");
    expect(field().value).toBe("20");
  });

  it("should roll to the clicked spot when the lane is clicked", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    const { container } = render(
      <PlungerRange aria-label="Team size" onValueChange={onValueChange} />
    );
    const svg = must(container.querySelector("svg"));
    // jsdom has no layout: give the SVG its natural 360px width.
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({
      bottom: 84,
      height: 84,
      left: 0,
      right: 360,
      toJSON: () => ({}),
      top: 0,
      width: 360,
      x: 0,
      y: 0,
    });
    await user.pointer({
      coords: { clientX: xFor(0.75) },
      keys: "[MouseLeft]",
      target: must(svg.parentElement),
    });
    expect(onValueChange).toHaveBeenCalledWith(75);
  });

  it("should not change the value when a controlled value is not updated", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(
      <PlungerRange
        aria-label="Team size"
        value={30}
        onValueChange={onValueChange}
      />
    );
    fireEvent.change(slider(), { target: { value: "31" } });
    expect(onValueChange).toHaveBeenCalledWith(31);
    expect(slider().value).toBe("30");
    await user.clear(field());
    await user.type(field(), "60{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith(60);
    expect(field().value).toBe("30");
  });

  it("should follow the parent when a controlled value changes", async () => {
    const Controlled = () => {
      const [v, setV] = React.useState(10);
      return (
        <>
          <PlungerRange aria-label="Team size" value={v} onValueChange={setV} />
          <button type="button" onClick={() => setV(90)}>
            Reset
          </button>
        </>
      );
    };
    const user = setup();
    const { container } = render(<Controlled />);
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(slider().value).toBe("90");
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(ballX(container)).toBeCloseTo(xFor(0.9), 1);
  });

  it("should not change or call back when disabled", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    const { container } = render(
      <PlungerRange
        aria-label="Team size"
        disabled
        defaultValue={20}
        onValueChange={onValueChange}
      />
    );
    expect(slider()).toBeDisabled();
    expect(field()).toBeDisabled();
    const lane = must(must(container.querySelector("svg")).parentElement);
    await user.pointer([
      { coords: { clientX: 300 }, keys: "[MouseLeft>]", target: lane },
      { coords: { clientX: 120 }, target: lane },
      { coords: { clientX: 120 }, keys: "[/MouseLeft]", target: lane },
    ]);
    await user.type(field(), "9{Enter}");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(slider().value).toBe("20");
  });

  it("should mark both inputs invalid when invalid is set", () => {
    render(<PlungerRange aria-label="Team size" invalid />);
    expect(slider()).toHaveAttribute("aria-invalid", "true");
    expect(field()).toHaveAttribute("aria-invalid", "true");
  });

  it("should post the value with a form when name is set", () => {
    render(
      <form data-testid="form">
        <PlungerRange aria-label="Team size" name="size" defaultValue={42} />
      </form>
    );
    const data = new FormData(screen.getByTestId("form") as HTMLFormElement);
    expect(data.get("size")).toBe("42");
  });

  it("should move the ball straight to the value when reduced motion is on", async () => {
    stubReducedMotion();
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    const { container } = render(
      <PlungerRange aria-label="Team size" onValueChange={onValueChange} />
    );
    await user.clear(field());
    await user.type(field(), "50{Enter}");
    expect(onValueChange).toHaveBeenCalledWith(50);
    expect(ballX(container)).toBeCloseTo(xFor(0.5), 1);
    fireEvent.change(slider(), { target: { value: "100" } });
    expect(ballX(container)).toBeCloseTo(xFor(1), 1);
  });

  it("should set the value from the pull when reduced motion is on", async () => {
    stubReducedMotion();
    const user = setup();
    const onValueChange = vi.fn<(value: number) => void>();
    const { container } = render(
      <PlungerRange aria-label="Team size" onValueChange={onValueChange} />
    );
    const lane = must(must(container.querySelector("svg")).parentElement);
    await user.pointer([
      { coords: { clientX: 300 }, keys: "[MouseLeft>]", target: lane },
      { coords: { clientX: 255 }, target: lane },
      { coords: { clientX: 255 }, keys: "[/MouseLeft]", target: lane },
    ]);
    expect(onValueChange).toHaveBeenCalledWith(25);
    expect(ballX(container)).toBeCloseTo(xFor(0.25), 1);
  });
});
