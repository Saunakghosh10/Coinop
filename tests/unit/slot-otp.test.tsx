import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SlotOtp } from "@/registry/coinop/ui/slot-otp";

const reduceMotion = (reduce = true) => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        addEventListener: vi.fn<() => void>(),
        addListener: vi.fn<() => void>(),
        dispatchEvent: vi.fn<() => boolean>(),
        matches: reduce && query.includes("prefers-reduced-motion: reduce"),
        media: query,
        onchange: null,
        removeEventListener: vi.fn<() => void>(),
        removeListener: vi.fn<() => void>(),
      }) as unknown as MediaQueryList
  );
};

const setup = (props: Partial<React.ComponentProps<typeof SlotOtp>> = {}) => {
  const onValueChange = vi.fn<(value: string) => void>();
  const onComplete = vi.fn<(value: string) => void>();
  const user = userEvent.setup({
    advanceTimers: (ms) => vi.advanceTimersByTime(ms),
  });
  const utils = render(
    <SlotOtp onComplete={onComplete} onValueChange={onValueChange} {...props} />
  );
  const input = screen.getByRole("textbox", { name: "One-time code" });
  return { ...utils, input, onComplete, onValueChange, user };
};

// The longest pull (4 reels) lands after about 1.6 s; the hint stays 2.4 s.
const SPIN_END_MS = 1700;

const lever = () =>
  screen.getByRole("button", { name: "Spin the reels and check the code" });

describe(SlotOtp, () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    // The setup's matchMedia is itself a vi.fn, so spyOn changes it for
    // every later test. Put the default (no preference) back.
    reduceMotion(false);
  });

  it("should render a named one-time-code input and a named lever when rendered", () => {
    const { input } = setup();
    expect(input).toHaveAttribute("autocomplete", "one-time-code");
    expect(input).toHaveAttribute("inputmode", "numeric");
    expect(input).toHaveAttribute("maxlength", "4");
    expect(lever()).toBeInTheDocument();
  });

  it("should use custom names when aria-label and leverLabel are given", () => {
    render(<SlotOtp aria-label="Login code" leverLabel="Check it" />);
    expect(
      screen.getByRole("textbox", { name: "Login code" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Check it" })
    ).toBeInTheDocument();
  });

  it("should hide the lever when hideLever is set", () => {
    setup({ hideLever: true });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("should accept digits and call onValueChange on every change when typing", async () => {
    const { input, onValueChange, user } = setup();
    await user.type(input, "12");
    expect(input).toHaveValue("12");
    expect(onValueChange.mock.calls).toStrictEqual([["1"], ["12"]]);
  });

  it("should drop non-digit characters when typing", async () => {
    const { input, onValueChange, user } = setup();
    await user.type(input, "a1-b2 ");
    expect(input).toHaveValue("12");
    expect(onValueChange.mock.calls).toStrictEqual([["1"], ["12"]]);
  });

  it("should stop at length digits and call onComplete once when the code is full", async () => {
    const { input, onComplete, user } = setup();
    await user.type(input, "123456");
    expect(input).toHaveValue("1234");
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("1234");
  });

  it("should keep only the first length digits when a longer code is pasted", async () => {
    const { input, onComplete, user } = setup({ length: 6 });
    await user.click(input);
    await user.paste("12345678");
    expect(input).toHaveValue("123456");
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("123456");
  });

  it("should strip separators when autofill sets a formatted code", () => {
    const { input, onComplete } = setup({ length: 6 });
    fireEvent.change(input, { target: { value: "12 34-56" } });
    expect(input).toHaveValue("123456");
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("123456");
  });

  it("should clean the default value to digits and length when uncontrolled", () => {
    const { input } = setup({ defaultValue: "9a87654" });
    expect(input).toHaveValue("9876");
  });

  it("should delete the last digit when Backspace is pressed", async () => {
    const { input, onValueChange, user } = setup({ defaultValue: "123" });
    await user.click(input);
    await user.keyboard("{Backspace}");
    expect(input).toHaveValue("12");
    expect(onValueChange).toHaveBeenLastCalledWith("12");
  });

  it("should clear the code when Escape is pressed", async () => {
    const { input, onValueChange, user } = setup({ defaultValue: "123" });
    await user.click(input);
    await user.keyboard("{Escape}");
    expect(input).toHaveValue("");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("");
  });

  it("should do nothing when Escape is pressed on an empty code", async () => {
    const { input, onValueChange, user } = setup();
    await user.click(input);
    await user.keyboard("{Escape}");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should step the last digit up and wrap 9 to 0 when ArrowUp is pressed", async () => {
    const { input, user } = setup({ defaultValue: "18" });
    await user.click(input);
    await user.keyboard("{ArrowUp}");
    expect(input).toHaveValue("19");
    await user.keyboard("{ArrowUp}");
    expect(input).toHaveValue("10");
  });

  it("should step the last digit down and wrap 0 to 9 when ArrowDown is pressed", async () => {
    const { input, user } = setup({ defaultValue: "41" });
    await user.click(input);
    await user.keyboard("{ArrowDown}");
    expect(input).toHaveValue("40");
    await user.keyboard("{ArrowDown}");
    expect(input).toHaveValue("49");
  });

  it("should start the first reel at 0 or 9 when an arrow is pressed on an empty code", async () => {
    const { input, user } = setup();
    await user.click(input);
    await user.keyboard("{ArrowUp}");
    expect(input).toHaveValue("0");
    await user.keyboard("{Escape}{ArrowDown}");
    expect(input).toHaveValue("9");
  });

  it("should add a 0 on the next reel when ArrowRight is pressed, up to length", async () => {
    const { input, onComplete, user } = setup({ defaultValue: "12" });
    await user.click(input);
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(input).toHaveValue("1200");
    await user.keyboard("{ArrowRight}");
    expect(input).toHaveValue("1200");
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("1200");
  });

  it("should remove the last digit when ArrowLeft is pressed", async () => {
    const { input, onValueChange, user } = setup({ defaultValue: "12" });
    await user.click(input);
    await user.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}");
    expect(input).toHaveValue("");
    expect(onValueChange.mock.calls).toStrictEqual([["1"], [""]]);
  });

  it("should call onComplete again when a full code is completed a second time", async () => {
    const { input, onComplete, user } = setup();
    await user.type(input, "1234");
    await user.keyboard("{Backspace}5");
    expect(onComplete.mock.calls).toStrictEqual([["1234"], ["1235"]]);
  });

  it("should respect a custom length when set", async () => {
    const { input, onComplete, user } = setup({ length: 6 });
    expect(input).toHaveAttribute("maxlength", "6");
    await user.type(input, "1234");
    expect(onComplete).not.toHaveBeenCalled();
    await user.type(input, "5678");
    expect(input).toHaveValue("123456");
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("123456");
  });

  it("should leave the value to the parent when controlled", async () => {
    const { input, onValueChange, user, rerender } = setup({ value: "12" });
    await user.type(input, "3");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("123");
    expect(input).toHaveValue("12");
    rerender(<SlotOtp value="123" onValueChange={onValueChange} />);
    expect(input).toHaveValue("123");
  });

  it("should mark the input invalid when status is error", () => {
    const { input, rerender } = setup();
    expect(input).not.toHaveAttribute("aria-invalid");
    rerender(<SlotOtp status="error" />);
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("should say how many digits are missing when the lever is pulled on a short code", async () => {
    const { input, onComplete, user } = setup();
    await user.click(lever());
    act(() => {
      vi.advanceTimersByTime(SPIN_END_MS);
    });
    expect(
      screen.getByText("Type your 4-digit code first", {
        selector: "[aria-live]",
      })
    ).toBeInTheDocument();

    await user.type(input, "12");
    await user.click(lever());
    act(() => {
      vi.advanceTimersByTime(SPIN_END_MS);
    });
    expect(
      screen.getByText("Type 2 more digits", { selector: "[aria-live]" })
    ).toBeInTheDocument();

    await user.type(input, "3");
    await user.click(lever());
    act(() => {
      vi.advanceTimersByTime(SPIN_END_MS);
    });
    expect(
      screen.getByText("Type 1 more digit", { selector: "[aria-live]" })
    ).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();

    // The note clears itself.
    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(
      screen.queryByText("Type 1 more digit", { selector: "[aria-live]" })
    ).not.toBeInTheDocument();
  });

  it("should call onComplete again after the spin when the lever is pulled on a full code", async () => {
    const { onComplete, user } = setup({ defaultValue: "1234" });
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("1234");
    await user.click(lever());
    expect(onComplete).toHaveBeenCalledOnce();
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(onComplete).toHaveBeenCalledTimes(2);
    expect(onComplete).toHaveBeenLastCalledWith("1234");
  });

  it("should ignore a second lever pull while the reels are spinning", async () => {
    const { onComplete, user } = setup({ defaultValue: "1234" });
    await user.click(lever());
    await user.click(lever());
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(onComplete).toHaveBeenCalledTimes(2);
  });

  it("should check the code at once when reduced motion is on and the lever is pulled", async () => {
    reduceMotion();
    const { input, onComplete, user } = setup();
    await user.type(input, "4321");
    expect(input).toHaveValue("4321");
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("4321");
    await user.click(lever());
    expect(onComplete).toHaveBeenCalledTimes(2);
    expect(input).toHaveFocus();
  });

  it("should not change or call back when disabled", async () => {
    const { input, onComplete, onValueChange, user } = setup({
      defaultValue: "12",
      disabled: true,
    });
    expect(input).toBeDisabled();
    expect(lever()).toBeDisabled();
    await user.type(input, "34");
    await user.keyboard("{Escape}{ArrowUp}");
    await user.click(lever());
    expect(input).toHaveValue("12");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
  });
});
