import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SafeDial } from "@/registry/coinop/ui/safe-dial";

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

const dial = () => screen.getByRole("slider", { name: "Dial" });
const pin = () =>
  screen.getByRole("textbox", { name: "PIN" }) as HTMLInputElement;
const setButton = () => screen.getByRole("button", { name: "Set digit" });

/** Let any dial tween finish. */
const settle = async () => {
  await act(() => vi.advanceTimersByTimeAsync(1000));
};

describe(SafeDial, () => {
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

  /** Focus the dial, then press keys one by one, letting each turn finish. */
  const press = async (user: ReturnType<typeof setup>, ...keys: string[]) => {
    act(() => dial().focus());
    for (const key of keys) {
      await user.keyboard(key);
      await settle();
    }
  };

  it("should render a named dial, Set button and PIN input when rendered with defaults", () => {
    render(<SafeDial />);
    expect(dial()).toHaveAttribute("aria-valuemin", "0");
    expect(dial()).toHaveAttribute("aria-valuemax", "9");
    expect(dial()).toHaveAttribute("aria-valuenow", "0");
    expect(dial()).toHaveAccessibleDescription(
      "Turn the dial, then press Set."
    );
    expect(setButton()).toBeInTheDocument();
    expect(pin()).toHaveAttribute("maxLength", "4");
  });

  it("should use custom names when dialLabel, setLabel and aria-label are given", () => {
    render(
      <SafeDial
        aria-label="Door code"
        dialLabel="Combination"
        setLabel="Lock in"
      />
    );
    expect(
      screen.getByRole("slider", { name: "Combination" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lock in" })).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "Door code" })
    ).toBeInTheDocument();
  });

  it("should be named by aria-labelledby when it is given", () => {
    render(
      <>
        <span id="lbl">Vault</span>
        <SafeDial aria-labelledby="lbl" />
      </>
    );
    expect(screen.getByRole("textbox", { name: "Vault" })).toBeInTheDocument();
  });

  it("should turn up one digit when ArrowRight or ArrowUp is pressed", async () => {
    const user = setup();
    render(<SafeDial />);
    await press(user, "{ArrowRight}");
    expect(dial()).toHaveAttribute("aria-valuenow", "1");
    await press(user, "{ArrowUp}");
    expect(dial()).toHaveAttribute("aria-valuenow", "2");
  });

  it("should turn down one digit when ArrowLeft or ArrowDown is pressed", async () => {
    const user = setup();
    render(<SafeDial />);
    await press(user, "{ArrowRight}", "{ArrowRight}", "{ArrowRight}");
    await press(user, "{ArrowLeft}");
    expect(dial()).toHaveAttribute("aria-valuenow", "2");
    await press(user, "{ArrowDown}");
    expect(dial()).toHaveAttribute("aria-valuenow", "1");
  });

  it("should wrap around when turning past 0 or 9", async () => {
    const user = setup();
    render(<SafeDial />);
    await press(user, "{ArrowLeft}");
    expect(dial()).toHaveAttribute("aria-valuenow", "9");
    await press(user, "{ArrowRight}");
    expect(dial()).toHaveAttribute("aria-valuenow", "0");
  });

  it("should go to 0 and 9 when Home and End are pressed", async () => {
    const user = setup();
    render(<SafeDial />);
    await press(user, "{End}");
    expect(dial()).toHaveAttribute("aria-valuenow", "9");
    await press(user, "{Home}");
    expect(dial()).toHaveAttribute("aria-valuenow", "0");
  });

  it("should set the digit under the marker when Enter or Space is pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<SafeDial onValueChange={onValueChange} />);
    await press(user, "{ArrowRight}", "{ArrowRight}", "{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("2");
    await press(user, "{ArrowRight}", " ");
    expect(onValueChange).toHaveBeenLastCalledWith("23");
    expect(pin().value).toBe("23");
  });

  it("should stop on the digit under the marker and set it when Enter is pressed mid-turn", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<SafeDial onValueChange={onValueChange} />);
    act(() => dial().focus());
    await user.keyboard("{End}");
    // The turn is still running; Enter settles on the digit under the marker.
    await user.keyboard("{Enter}");
    await settle();
    const shown = dial().getAttribute("aria-valuenow");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(shown);
    expect(pin().value).toBe(shown);
  });

  it("should remove the last digit when Backspace or Delete is pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<SafeDial defaultValue="123" onValueChange={onValueChange} />);
    await press(user, "{Backspace}");
    expect(onValueChange).toHaveBeenLastCalledWith("12");
    await press(user, "{Delete}");
    expect(onValueChange).toHaveBeenLastCalledWith("1");
    expect(pin().value).toBe("1");
  });

  it("should not call onValueChange when Backspace is pressed on an empty PIN", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<SafeDial onValueChange={onValueChange} />);
    await press(user, "{Backspace}");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should turn to a digit and set it when a digit key is pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<SafeDial onValueChange={onValueChange} />);
    await press(user, "7");
    expect(dial()).toHaveAttribute("aria-valuenow", "7");
    expect(onValueChange).toHaveBeenLastCalledWith("7");
    await press(user, "0");
    expect(dial()).toHaveAttribute("aria-valuenow", "0");
    expect(onValueChange).toHaveBeenLastCalledWith("70");
  });

  it("should set the digit under the marker when the Set button is clicked", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<SafeDial onValueChange={onValueChange} />);
    await press(user, "{ArrowRight}", "{ArrowRight}", "{ArrowRight}");
    await user.click(setButton());
    expect(onValueChange).toHaveBeenLastCalledWith("3");
  });

  it("should call onComplete once when every slot is filled", async () => {
    const user = setup();
    const onComplete = vi.fn<(value: string) => void>();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<SafeDial onComplete={onComplete} onValueChange={onValueChange} />);
    await press(user, "1", "2", "3", "4");
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("1234");
    // Full: more digits are refused.
    await press(user, "5", "{Enter}");
    expect(onValueChange).toHaveBeenCalledTimes(4);
    expect(pin().value).toBe("1234");
  });

  it("should respect a custom length when length is set", async () => {
    const user = setup();
    const onComplete = vi.fn<(value: string) => void>();
    render(<SafeDial length={6} onComplete={onComplete} />);
    expect(pin()).toHaveAttribute("maxLength", "6");
    await press(user, "1", "2", "3", "4");
    expect(onComplete).not.toHaveBeenCalled();
    await press(user, "5", "6");
    expect(onComplete).toHaveBeenCalledWith("123456");
  });

  it("should keep only digits when text is typed into the PIN input", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<SafeDial onValueChange={onValueChange} />);
    await user.type(pin(), "1a2-");
    await settle();
    expect(pin().value).toBe("12");
    expect(onValueChange.mock.calls.map(([v]) => v)).toStrictEqual(["1", "12"]);
    expect(dial()).toHaveAttribute("aria-valuenow", "2");
  });

  it("should cut a paste down to the length and complete when a long PIN is pasted", async () => {
    const user = setup();
    const onComplete = vi.fn<(value: string) => void>();
    render(<SafeDial onComplete={onComplete} />);
    await user.click(pin());
    await user.paste("987654");
    await settle();
    expect(pin().value).toBe("9876");
    expect(onComplete).toHaveBeenCalledWith("9876");
  });

  it("should sanitize the defaultValue when it holds non-digits or is too long", () => {
    render(<SafeDial defaultValue="1a2b345" />);
    expect(pin().value).toBe("1234");
  });

  it("should not change the shown value when a controlled value is not updated", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<SafeDial value="12" onValueChange={onValueChange} />);
    await press(user, "5");
    expect(onValueChange).toHaveBeenLastCalledWith("125");
    expect(pin().value).toBe("12");
  });

  it("should follow the parent when a controlled value is updated", async () => {
    const Controlled = () => {
      const [v, setV] = React.useState("");
      return (
        <>
          <SafeDial value={v} onValueChange={setV} />
          <button type="button" onClick={() => setV("")}>
            Clear
          </button>
        </>
      );
    };
    const user = setup();
    render(<Controlled />);
    await press(user, "4", "2");
    expect(pin().value).toBe("42");
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(pin().value).toBe("");
  });

  it("should not change or call back when disabled", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    const onComplete = vi.fn<(value: string) => void>();
    render(
      <SafeDial
        disabled
        defaultValue="12"
        onValueChange={onValueChange}
        onComplete={onComplete}
      />
    );
    expect(dial()).toHaveAttribute("aria-disabled", "true");
    expect(dial()).toHaveAttribute("tabindex", "-1");
    expect(setButton()).toBeDisabled();
    expect(pin()).toBeDisabled();
    await press(user, "{ArrowRight}", "{Enter}", "5", "{Backspace}");
    await user.click(setButton());
    expect(dial()).toHaveAttribute("aria-valuenow", "0");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
    expect(pin().value).toBe("12");
  });

  it("should not turn the dial when it is dragged while disabled", () => {
    render(<SafeDial disabled />);
    fireEvent.pointerDown(dial(), { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(dial(), { clientX: 50, clientY: 50 });
    fireEvent.pointerUp(dial(), { clientX: 50, clientY: 50 });
    expect(dial()).toHaveAttribute("aria-valuenow", "0");
  });

  it("should use a password field when mask is set", () => {
    const { container } = render(<SafeDial mask defaultValue="12" />);
    const input = must(container.querySelector("input"));
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveAccessibleName("PIN");
    const filled = [...container.querySelectorAll("[data-filled]")];
    expect(filled).toHaveLength(2);
    for (const slot of filled) {
      expect(slot.textContent).toBe("");
    }
  });

  it("should mark the input invalid when status is error", () => {
    const { rerender } = render(<SafeDial defaultValue="1234" />);
    expect(pin()).not.toHaveAttribute("aria-invalid");
    rerender(<SafeDial defaultValue="1234" status="error" />);
    expect(pin()).toHaveAttribute("aria-invalid", "true");
    rerender(<SafeDial defaultValue="1234" status="success" />);
    expect(pin()).not.toHaveAttribute("aria-invalid");
  });

  it("should post the value with a form when name is set", () => {
    render(
      <form data-testid="form">
        <SafeDial name="pin" defaultValue="4321" />
      </form>
    );
    const data = new FormData(screen.getByTestId("form") as HTMLFormElement);
    expect(data.get("pin")).toBe("4321");
  });

  it("should jump straight to each digit when reduced motion is on", async () => {
    stubReducedMotion();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onComplete = vi.fn<(value: string) => void>();
    render(<SafeDial onComplete={onComplete} />);
    act(() => dial().focus());
    await user.keyboard("{End}");
    expect(dial()).toHaveAttribute("aria-valuenow", "9");
    await user.keyboard("{Enter}3{ArrowLeft}{Enter}");
    expect(dial()).toHaveAttribute("aria-valuenow", "2");
    await user.keyboard("8");
    expect(onComplete).toHaveBeenCalledWith("9328");
  });
});
