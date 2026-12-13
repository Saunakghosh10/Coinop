import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RouletteDatePicker } from "@/registry/coinop/ui/roulette-date-picker";

const REDUCE = "(prefers-reduced-motion: reduce)";
const noop = () => {};

const stubReducedMotion = (reduced: boolean) => {
  vi.mocked(window.matchMedia).mockImplementation(
    (query: string) =>
      ({
        addEventListener: noop,
        addListener: noop,
        dispatchEvent: () => false,
        matches: reduced && query === REDUCE,
        media: query,
        onchange: null,
        removeEventListener: noop,
        removeListener: noop,
      }) as MediaQueryList
  );
};

/** Lets every spin, roll and step animation run to the end. */
const settle = () => act(() => vi.advanceTimersByTimeAsync(2500));

const setup = (props: React.ComponentProps<typeof RouletteDatePicker> = {}) => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const onValueChange = vi.fn<(value: string) => void>();
  const onLand = vi.fn<(value: string) => void>();
  const utils = render(
    <RouletteDatePicker
      onValueChange={onValueChange}
      onLand={onLand}
      {...props}
    />
  );
  const input = screen.getByRole("textbox", { name: "Date" });
  const wheel = screen.getByRole("slider", { name: "Day wheel" });
  return { ...utils, input, onLand, onValueChange, user, wheel };
};

/** Focuses the wheel and presses one key (user-event key syntax). */
const press = async (
  user: ReturnType<typeof userEvent.setup>,
  wheel: HTMLElement,
  key: string
) => {
  act(() => wheel.focus());
  await user.keyboard(key);
};

describe("Roulette date picker", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    stubReducedMotion(false);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // -------------------------------------------------------------------------
  // Accessible names
  // -------------------------------------------------------------------------

  it("should expose named controls when rendered", () => {
    setup({ defaultValue: "2026-06-13" });
    expect(screen.getByRole("group", { name: "Date" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Date" })).toHaveValue(
      "2026-06-13"
    );
    expect(screen.getByRole("group", { name: "Month" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Year" })).toBeInTheDocument();
    for (const name of [
      "Previous month",
      "Next month",
      "Previous year",
      "Next year",
    ]) {
      expect(screen.getByRole("button", { name })).toBeEnabled();
    }
  });

  it("should give the wheel slider state and a full-date value text when a day is picked", () => {
    const { wheel } = setup({ defaultValue: "2026-06-13" });
    expect(wheel).toHaveAttribute("aria-valuemin", "1");
    expect(wheel).toHaveAttribute("aria-valuemax", "30");
    expect(wheel).toHaveAttribute("aria-valuenow", "13");
    expect(wheel).toHaveAttribute("aria-valuetext", "Saturday, June 13, 2026");
    expect(wheel).toHaveAttribute("tabindex", "0");
  });

  it("should use custom names when aria-label and wheelLabel are given", () => {
    render(
      <RouletteDatePicker aria-label="Visit date" wheelLabel="Visit day" />
    );
    expect(
      screen.getByRole("textbox", { name: "Visit date" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("slider", { name: "Visit day" })
    ).toBeInTheDocument();
  });

  it("should say no day is picked when there is no value", () => {
    const { wheel } = setup({ defaultMonth: "2020-02" });
    expect(wheel).not.toHaveAttribute("aria-valuenow");
    expect(wheel).toHaveAttribute(
      "aria-valuetext",
      "No day picked, February 2020"
    );
    expect(wheel).toHaveAttribute("aria-valuemax", "29");
  });

  // -------------------------------------------------------------------------
  // Keyboard
  // -------------------------------------------------------------------------

  it.each([
    ["{ArrowRight}", "2026-06-14"],
    ["{ArrowUp}", "2026-06-14"],
    ["{ArrowLeft}", "2026-06-12"],
    ["{ArrowDown}", "2026-06-12"],
    ["{PageUp}", "2026-05-13"],
    ["{PageDown}", "2026-07-13"],
    ["{Shift>}{PageUp}{/Shift}", "2025-06-13"],
    ["{Shift>}{PageDown}{/Shift}", "2027-06-13"],
    ["{Home}", "2026-06-01"],
    ["{End}", "2026-06-30"],
  ])(
    "should move to the documented day when %s is pressed",
    async (key, expected) => {
      const { input, onValueChange, user, wheel } = setup({
        defaultValue: "2026-06-13",
      });
      await press(user, wheel, key);
      expect(onValueChange).toHaveBeenCalledOnce();
      expect(onValueChange).toHaveBeenLastCalledWith(expected);
      expect(input).toHaveValue(expected);
      expect(wheel).toHaveAttribute(
        "aria-valuenow",
        String(Number(expected.slice(8)))
      );
    }
  );

  it.each(["{Enter}", " "])(
    "should spin and land on the picked day when %s is pressed",
    async (key) => {
      const { onLand, onValueChange, user, wheel } = setup({
        defaultValue: "2026-06-13",
      });
      await press(user, wheel, key);
      expect(onLand).not.toHaveBeenCalled();
      await settle();
      expect(onLand).toHaveBeenCalledWith("2026-06-13");
      // Same day: the value does not change.
      expect(onValueChange).not.toHaveBeenCalled();
      expect(screen.getByText("Saturday, June 13, 2026")).toBeInTheDocument();
    }
  );

  it("should pick the first day of the shown month when Enter is pressed with no value", async () => {
    const { onLand, onValueChange, user, wheel } = setup({
      defaultMonth: "2020-02",
    });
    await press(user, wheel, "{Enter}");
    expect(onValueChange).toHaveBeenCalledWith("2020-02-01");
    await settle();
    expect(onLand).toHaveBeenCalledWith("2020-02-01");
  });

  it("should pick the focused day rather than move when an arrow is pressed with no value", async () => {
    const { onValueChange, user, wheel } = setup({ defaultMonth: "2020-02" });
    await press(user, wheel, "{ArrowRight}");
    expect(onValueChange).toHaveBeenCalledWith("2020-02-01");
  });

  it("should ignore keys the docs do not list when the wheel has focus", async () => {
    const { onValueChange, user, wheel } = setup({
      defaultValue: "2026-06-13",
    });
    await press(user, wheel, "a{Tab}");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should change the shown month only when the stepper buttons are used", async () => {
    const { onValueChange, user, wheel } = setup({
      defaultValue: "2026-06-13",
    });
    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(wheel).toHaveAttribute("aria-valuetext", "No day picked, July 2026");
    expect(wheel).toHaveAttribute("aria-valuemax", "31");
    await user.click(screen.getByRole("button", { name: "Previous year" }));
    expect(wheel).toHaveAttribute("aria-valuetext", "No day picked, July 2025");
    expect(onValueChange).not.toHaveBeenCalled();
    await settle();
    expect(screen.getByText("July 2025")).toBeInTheDocument();
  });

  it("should step the shown month when a stepper button is used from the keyboard", async () => {
    const { user, wheel } = setup({ defaultValue: "2026-06-13" });
    act(() => screen.getByRole("button", { name: "Next month" }).focus());
    await user.keyboard("{Enter}");
    expect(wheel).toHaveAttribute("aria-valuetext", "No day picked, July 2026");
    await user.keyboard(" ");
    expect(wheel).toHaveAttribute(
      "aria-valuetext",
      "No day picked, August 2026"
    );
  });

  // -------------------------------------------------------------------------
  // Month ends, leap years, wrap-around
  // -------------------------------------------------------------------------

  it.each([
    ["2026-01-31", "{ArrowRight}", "2026-02-01"],
    ["2026-03-01", "{ArrowLeft}", "2026-02-28"],
    ["2024-03-01", "{ArrowLeft}", "2024-02-29"],
    ["2026-12-31", "{ArrowRight}", "2027-01-01"],
    ["2026-01-01", "{ArrowLeft}", "2025-12-31"],
    ["2026-01-31", "{PageDown}", "2026-02-28"],
    ["2024-01-31", "{PageDown}", "2024-02-29"],
    ["2026-03-31", "{PageUp}", "2026-02-28"],
    ["2026-12-15", "{PageDown}", "2027-01-15"],
    ["2026-01-15", "{PageUp}", "2025-12-15"],
    ["2024-02-29", "{Shift>}{PageDown}{/Shift}", "2025-02-28"],
    ["2024-02-10", "{End}", "2024-02-29"],
    ["2100-02-10", "{End}", "2100-02-28"],
    ["2000-02-10", "{End}", "2000-02-29"],
  ])(
    "should go from %s to the right day when %s is pressed",
    async (from, key, to) => {
      const { onValueChange, user, wheel } = setup({ defaultValue: from });
      await press(user, wheel, key);
      expect(onValueChange).toHaveBeenLastCalledWith(to);
    }
  );

  // -------------------------------------------------------------------------
  // min / max
  // -------------------------------------------------------------------------

  it("should not change when a key would leave the range at min", async () => {
    const { onValueChange, user, wheel } = setup({
      defaultValue: "2026-06-10",
      min: "2026-06-10",
    });
    await press(user, wheel, "{ArrowLeft}{PageUp}{Home}");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(wheel).toHaveAttribute("aria-valuenow", "10");
  });

  it("should clamp to max when a key jumps past it", async () => {
    const { onValueChange, user, wheel } = setup({
      defaultValue: "2026-06-13",
      max: "2026-07-04",
    });
    await press(user, wheel, "{PageDown}");
    expect(onValueChange).toHaveBeenLastCalledWith("2026-07-04");
    await press(user, wheel, "{ArrowRight}");
    expect(onValueChange).toHaveBeenCalledOnce();
  });

  it("should disable month and year steps that leave the range", () => {
    setup({ defaultValue: "2026-06-13", max: "2026-07-31", min: "2026-06-01" });
    expect(
      screen.getByRole("button", { name: "Previous month" })
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next month" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Previous year" })
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next year" })).toBeDisabled();
  });

  it("should show this month when there is no value and no defaultMonth", () => {
    vi.setSystemTime(new Date(2026, 5, 13));
    const { wheel } = setup();
    expect(wheel).toHaveAttribute("aria-valuetext", "No day picked, June 2026");
  });

  // -------------------------------------------------------------------------
  // Typing
  // -------------------------------------------------------------------------

  it("should format digits and pick the date when a full date is typed", async () => {
    const { input, onLand, onValueChange, user, wheel } = setup({
      defaultMonth: "2026-01",
    });
    await user.type(input, "20260314");
    expect(input).toHaveValue("2026-03-14");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("2026-03-14");
    expect(wheel).toHaveAttribute("aria-valuenow", "14");
    await settle();
    expect(onLand).toHaveBeenCalledWith("2026-03-14");
  });

  it("should cap the text at ten characters when more digits are typed", async () => {
    const { input, user } = setup();
    await user.type(input, "2026031499");
    expect(input).toHaveValue("2026-03-14");
    expect(input).toHaveAttribute("maxlength", "10");
  });

  it("should strip non-digits when text is pasted", async () => {
    const { input, onValueChange, user } = setup();
    act(() => input.focus());
    await user.paste("2026/03/14");
    expect(input).toHaveValue("2026-03-14");
    expect(onValueChange).toHaveBeenCalledWith("2026-03-14");
  });

  it("should flag a date that is not real when it is typed", async () => {
    const { input, onValueChange, user } = setup();
    await user.type(input, "20230229");
    expect(input).toHaveValue("2023-02-29");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByText("That is not a real date.")).toBeInTheDocument();
  });

  it("should accept Feb 29 when it is typed in a leap year", async () => {
    const { input, onValueChange, user } = setup();
    await user.type(input, "20240229");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(onValueChange).toHaveBeenCalledWith("2024-02-29");
  });

  it("should flag a typed date when it is out of range", async () => {
    const { input, onValueChange, user } = setup({
      max: "2026-12-31",
      min: "2026-01-01",
    });
    await user.type(input, "20270101");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByText("That date is out of range.")).toBeInTheDocument();
  });

  it("should flag month 13 when it is typed", async () => {
    const { input, onValueChange, user } = setup();
    await user.type(input, "20261301");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should clear the value when the text is erased", async () => {
    const { input, onValueChange, user, wheel } = setup({
      defaultValue: "2026-06-13",
    });
    await user.clear(input);
    expect(onValueChange).toHaveBeenLastCalledWith("");
    expect(input).toHaveValue("");
    expect(wheel).not.toHaveAttribute("aria-valuenow");
  });

  it("should not call onValueChange while a date is only partly typed", async () => {
    const { input, onValueChange, user } = setup();
    await user.type(input, "202603");
    expect(input).toHaveValue("2026-03");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // Controlled vs uncontrolled
  // -------------------------------------------------------------------------

  it("should only report the change when it is controlled and the parent holds the value", async () => {
    const { input, onValueChange, user, wheel } = setup({
      value: "2026-06-13",
    });
    await press(user, wheel, "{ArrowRight}");
    expect(onValueChange).toHaveBeenCalledWith("2026-06-14");
    expect(wheel).toHaveAttribute("aria-valuenow", "13");
    expect(input).toHaveValue("2026-06-13");
  });

  it("should follow the value prop when the parent changes it", () => {
    const { input, rerender, wheel } = setup({ value: "2026-06-13" });
    rerender(<RouletteDatePicker value="2024-02-29" />);
    expect(input).toHaveValue("2024-02-29");
    expect(wheel).toHaveAttribute("aria-valuenow", "29");
    expect(wheel).toHaveAttribute(
      "aria-valuetext",
      "Thursday, February 29, 2024"
    );
  });

  it("should update when it is controlled by a parent that stores the change", async () => {
    const onLand = vi.fn<(value: string) => void>();
    const Parent = () => {
      const [value, setValue] = React.useState("2026-06-13");
      return (
        <RouletteDatePicker
          value={value}
          onValueChange={setValue}
          onLand={onLand}
        />
      );
    };
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Parent />);
    const wheel = screen.getByRole("slider", { name: "Day wheel" });
    await press(user, wheel, "{End}");
    expect(wheel).toHaveAttribute("aria-valuenow", "30");
    expect(screen.getByRole("textbox", { name: "Date" })).toHaveValue(
      "2026-06-30"
    );
    await press(user, wheel, "{Enter}");
    await settle();
    expect(onLand).toHaveBeenCalledWith("2026-06-30");
  });

  // -------------------------------------------------------------------------
  // Disabled
  // -------------------------------------------------------------------------

  it("should do nothing when it is disabled", async () => {
    const { input, onLand, onValueChange, user, wheel } = setup({
      defaultValue: "2026-06-13",
      disabled: true,
    });
    expect(input).toBeDisabled();
    expect(wheel).toHaveAttribute("aria-disabled", "true");
    expect(wheel).toHaveAttribute("tabindex", "-1");
    for (const name of [
      "Previous month",
      "Next month",
      "Previous year",
      "Next year",
    ]) {
      expect(screen.getByRole("button", { name })).toBeDisabled();
    }
    await press(user, wheel, "{ArrowRight}{PageDown}{End}{Enter}");
    await user.type(input, "20260101");
    fireEvent.pointerDown(wheel, {
      button: 0,
      clientX: 144,
      clientY: 144,
      pointerId: 1,
    });
    fireEvent.pointerUp(wheel, {
      button: 0,
      clientX: 144,
      clientY: 144,
      pointerId: 1,
    });
    await settle();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onLand).not.toHaveBeenCalled();
    expect(input).toHaveValue("2026-06-13");
  });

  // -------------------------------------------------------------------------
  // Pointer
  // -------------------------------------------------------------------------

  it("should spin to the day under the marker when the hub is tapped", async () => {
    const { onLand, wheel } = setup({ defaultValue: "2026-06-13" });
    // jsdom has no layout; give the wheel a 288px box so taps have geometry.
    vi.spyOn(wheel, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ height: 288, width: 288, x: 0, y: 0 })
    );
    fireEvent.pointerDown(wheel, {
      button: 0,
      clientX: 144,
      clientY: 144,
      pointerId: 1,
    });
    fireEvent.pointerUp(wheel, {
      button: 0,
      clientX: 144,
      clientY: 144,
      pointerId: 1,
    });
    await settle();
    expect(onLand).toHaveBeenCalledWith("2026-06-13");
  });

  // -------------------------------------------------------------------------
  // Reduced motion
  // -------------------------------------------------------------------------

  it("should still land on the day when reduced motion is on", async () => {
    stubReducedMotion(true);
    const { onLand, onValueChange, user, wheel } = setup({
      defaultValue: "2026-06-13",
    });
    await press(user, wheel, "{ArrowRight}{Enter}");
    expect(onValueChange).toHaveBeenCalledWith("2026-06-14");
    await settle();
    expect(onLand).toHaveBeenCalledWith("2026-06-14");
    expect(wheel).toHaveAttribute("aria-valuenow", "14");
    expect(screen.getByText("Sunday, June 14, 2026")).toBeInTheDocument();
  });

  it("should still pick a typed date when reduced motion is on", async () => {
    stubReducedMotion(true);
    const { input, onLand, user, wheel } = setup();
    await user.type(input, "20240229");
    await settle();
    expect(onLand).toHaveBeenCalledWith("2024-02-29");
    expect(wheel).toHaveAttribute("aria-valuenow", "29");
  });

  // -------------------------------------------------------------------------
  // Forms
  // -------------------------------------------------------------------------

  it("should post the value with a form when name is set", () => {
    render(
      <form aria-label="Booking">
        <RouletteDatePicker name="visit" defaultValue="2026-06-13" required />
      </form>
    );
    const form = screen.getByRole("form", {
      name: "Booking",
    }) as HTMLFormElement;
    expect(new FormData(form).get("visit")).toBe("2026-06-13");
    expect(screen.getByRole("textbox", { name: "Date" })).toBeRequired();
  });
});
