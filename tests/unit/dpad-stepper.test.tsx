import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DpadStepper } from "@/registry/coinop/ui/dpad-stepper";

const stubReducedMotion = (reduce: boolean) => {
  vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
    addEventListener: vi.fn(),
    addListener: vi.fn(),
    dispatchEvent: vi.fn(),
    matches: reduce && query.includes("prefers-reduced-motion: reduce"),
    media: query,
    onchange: null,
    removeEventListener: vi.fn(),
    removeListener: vi.fn(),
  }));
};

const setup = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
const field = (name = "Tickets") => screen.getByRole("spinbutton", { name });

describe(DpadStepper, () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should render a named spinbutton and named pad buttons when given an aria-label", () => {
    render(<DpadStepper aria-label="Tickets" min={1} max={20} />);
    const input = field();
    expect(input).toHaveValue(1);
    expect(input).toHaveAttribute("min", "1");
    expect(input).toHaveAttribute("max", "20");
    expect(screen.getByRole("group", { name: "D-pad" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Up, plus 1" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Down, minus 1" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Left, minus 10" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Right, plus 10" })
    ).toBeInTheDocument();
  });

  it("should fall back to the name Number when no label is given", () => {
    render(<DpadStepper />);
    expect(
      screen.getByRole("spinbutton", { name: "Number" })
    ).toBeInTheDocument();
  });

  it("should take its name from a label when an id is given", () => {
    render(
      <>
        <label htmlFor="tickets">Tickets</label>
        <DpadStepper id="tickets" />
      </>
    );
    expect(field()).toBeInTheDocument();
  });

  it("should step by step and bigStep when the arrow and page keys are pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <DpadStepper
        aria-label="Tickets"
        defaultValue={50}
        onValueChange={onValueChange}
      />
    );
    field().focus();
    await user.keyboard("{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith(51);
    await user.keyboard("{ArrowDown}");
    expect(onValueChange).toHaveBeenLastCalledWith(50);
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith(60);
    await user.keyboard("{ArrowLeft}");
    expect(onValueChange).toHaveBeenLastCalledWith(50);
    await user.keyboard("{PageUp}");
    expect(onValueChange).toHaveBeenLastCalledWith(60);
    await user.keyboard("{PageDown}");
    expect(onValueChange).toHaveBeenLastCalledWith(50);
    await user.keyboard("{Shift>}{ArrowUp}{/Shift}");
    expect(onValueChange).toHaveBeenLastCalledWith(60);
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
    expect(onValueChange).toHaveBeenLastCalledWith(50);
    expect(field()).toHaveValue(50);
  });

  it("should jump to min and max when Home and End are pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <DpadStepper
        aria-label="Tickets"
        min={1}
        max={20}
        defaultValue={7}
        onValueChange={onValueChange}
      />
    );
    field().focus();
    await user.keyboard("{End}");
    expect(onValueChange).toHaveBeenLastCalledWith(20);
    expect(field()).toHaveValue(20);
    await user.keyboard("{Home}");
    expect(onValueChange).toHaveBeenLastCalledWith(1);
    expect(field()).toHaveValue(1);
  });

  it("should clamp at the bounds and announce them when stepping past min or max", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <DpadStepper
        aria-label="Tickets"
        min={0}
        max={20}
        defaultValue={15}
        onValueChange={onValueChange}
      />
    );
    field().focus();
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith(20);
    onValueChange.mockClear();
    await user.keyboard("{ArrowUp}{ArrowRight}");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByText("Maximum, 20")).toBeInTheDocument();
    await user.keyboard("{Home}{ArrowDown}");
    expect(onValueChange).toHaveBeenCalledOnce();
    expect(screen.getByText("Minimum, 0")).toBeInTheDocument();
    expect(field()).toHaveValue(0);
  });

  it("should keep decimals exact when stepping by a fraction", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <DpadStepper
        aria-label="Tickets"
        min={0}
        max={1}
        step={0.1}
        onValueChange={onValueChange}
      />
    );
    field().focus();
    await user.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith(0.3);
    expect(field()).toHaveValue(0.3);
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith(1);
  });

  it("should default to 0 when 0 is in range and to min when it is not", () => {
    render(
      <>
        <DpadStepper aria-label="A" min={-5} max={5} />
        <DpadStepper aria-label="B" min={3} max={9} />
      </>
    );
    expect(field("A")).toHaveValue(0);
    expect(field("B")).toHaveValue(3);
  });

  it("should clamp and snap a typed value when Enter is pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <DpadStepper
        aria-label="Tickets"
        min={0}
        max={100}
        step={5}
        onValueChange={onValueChange}
      />
    );
    await user.clear(field());
    await user.type(field(), "500{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith(100);
    expect(field()).toHaveValue(100);
    await user.clear(field());
    await user.type(field(), "37{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith(35);
    expect(field()).toHaveValue(35);
  });

  it("should confirm a typed value when the field loses focus", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <DpadStepper
        aria-label="Tickets"
        min={0}
        max={10}
        onValueChange={onValueChange}
      />
    );
    await user.clear(field());
    await user.type(field(), "99");
    await user.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(10);
    expect(field()).toHaveValue(10);
  });

  it("should ignore an empty draft and keep the last value when confirmed", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <DpadStepper
        aria-label="Tickets"
        defaultValue={4}
        onValueChange={onValueChange}
      />
    );
    await user.clear(field());
    await user.keyboard("{Enter}");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(field()).toHaveValue(4);
  });

  it("should put back the value from before typing when Escape is pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <DpadStepper
        aria-label="Tickets"
        defaultValue={12}
        onValueChange={onValueChange}
      />
    );
    await user.clear(field());
    await user.type(field(), "42");
    await user.keyboard("{Escape}");
    expect(field()).toHaveValue(12);
    expect(onValueChange).toHaveBeenLastCalledWith(12);
    await user.tab();
    expect(field()).toHaveValue(12);
  });

  it("should step once on a screen reader click and repeat while a pad button is held", async () => {
    const onValueChange = vi.fn();
    render(<DpadStepper aria-label="Tickets" onValueChange={onValueChange} />);
    const up = screen.getByRole("button", { name: "Up, plus 1" });
    // A click with detail 0 is assistive technology activation.
    fireEvent.click(up, { detail: 0 });
    expect(onValueChange).toHaveBeenLastCalledWith(1);
    expect(
      screen.getByText("1", { selector: "[aria-live] , [aria-live] *" })
    ).toBeInTheDocument();

    fireEvent.pointerDown(up, {
      button: 0,
      pointerId: 1,
      pointerType: "mouse",
    });
    expect(onValueChange).toHaveBeenLastCalledWith(2);
    await act(async () => {
      vi.advanceTimersByTime(380 + 70 * 3);
    });
    expect(onValueChange.mock.calls.length).toBeGreaterThanOrEqual(5);
    fireEvent.pointerUp(up, { pointerId: 1, pointerType: "mouse" });
    const settled = onValueChange.mock.calls.length;
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(onValueChange).toHaveBeenCalledTimes(settled);
  });

  it("should only show what the parent passes when controlled", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <DpadStepper
        aria-label="Tickets"
        value={5}
        onValueChange={onValueChange}
      />
    );
    field().focus();
    await user.keyboard("{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith(6);
    expect(field()).toHaveValue(5);
    rerender(
      <DpadStepper
        aria-label="Tickets"
        value={6}
        onValueChange={onValueChange}
      />
    );
    expect(field()).toHaveValue(6);
    // A controlled value out of range is shown clamped.
    rerender(
      <DpadStepper
        aria-label="Tickets"
        value={500}
        onValueChange={onValueChange}
      />
    );
    expect(field()).toHaveValue(100);
  });

  it("should not change or call back when disabled", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <DpadStepper
        aria-label="Tickets"
        disabled
        defaultValue={3}
        onValueChange={onValueChange}
      />
    );
    expect(field()).toBeDisabled();
    const up = screen.getByRole("button", { name: "Up, plus 1" });
    expect(up).toBeDisabled();
    await user.click(up);
    fireEvent.pointerDown(up, {
      button: 0,
      pointerId: 1,
      pointerType: "mouse",
    });
    fireEvent.click(up, { detail: 0 });
    await user.type(field(), "9{ArrowUp}");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(field()).toHaveValue(3);
  });

  it("should mark the field invalid when invalid is set", () => {
    render(<DpadStepper aria-label="Tickets" invalid />);
    expect(field()).toHaveAttribute("aria-invalid", "true");
  });

  it("should still reach the final value when reduced motion is on", async () => {
    stubReducedMotion(true);
    const user = setup();
    const onValueChange = vi.fn();
    render(<DpadStepper aria-label="Tickets" onValueChange={onValueChange} />);
    field().focus();
    await user.keyboard("{ArrowRight}{ArrowUp}");
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(field()).toHaveValue(11);
    expect(onValueChange).toHaveBeenLastCalledWith(11);
  });
});
