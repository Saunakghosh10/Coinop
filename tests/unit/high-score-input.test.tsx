import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HighScoreInput } from "@/registry/coinop/ui/high-score-input";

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
const field = (name = "Initials") => screen.getByRole("textbox", { name });
const live = () => document.querySelector("[aria-live]");

describe(HighScoreInput, () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should render a named textbox and named buttons when rendered with defaults", () => {
    render(<HighScoreInput />);
    expect(field()).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Next letter, letter 1" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Previous letter, letter 1" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Set letter" })).toBeEnabled();
  });

  it("should take its name from aria-labelledby when it is set", () => {
    render(
      <>
        <span id="who">Player</span>
        <HighScoreInput aria-labelledby="who" />
      </>
    );
    expect(field("Player")).toBeInTheDocument();
  });

  it("should take its name from a label when an id is given", () => {
    render(
      <>
        <label htmlFor="initials">Your initials</label>
        <HighScoreInput id="initials" />
      </>
    );
    expect(field("Your initials")).toBeInTheDocument();
  });

  it("should place typed letters upper case and skip characters not on the reel when typing", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(<HighScoreInput onValueChange={onValueChange} />);
    await user.click(field());
    await user.keyboard("a!b");
    expect(onValueChange).toHaveBeenLastCalledWith("AB");
    expect(field()).toHaveValue("AB");
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it("should call onComplete and refuse extra letters when every slot is filled", async () => {
    const user = setup();
    const onComplete = vi.fn();
    const onValueChange = vi.fn();
    render(
      <HighScoreInput onComplete={onComplete} onValueChange={onValueChange} />
    );
    await user.click(field());
    await user.keyboard("abc");
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("ABC");
    expect(live()).toHaveTextContent("Name entered: A B C");
    expect(screen.getByRole("button", { name: "Set letter" })).toBeDisabled();
    // The cursor sits on the last slot; another letter replaces it.
    await user.keyboard("d");
    expect(field()).toHaveValue("ABD");
    expect(onComplete).toHaveBeenLastCalledWith("ABD");
  });

  it("should roll the active reel and wrap when ArrowUp and ArrowDown are pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(<HighScoreInput onValueChange={onValueChange} />);
    await user.click(field());
    // Empty slot: rolling only moves the draft letter; ArrowDown from A wraps to 9.
    await user.keyboard("{ArrowDown}");
    expect(live()).toHaveTextContent("9, letter 1");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(live()).toHaveTextContent("B, letter 1");
    await user.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("B");
  });

  it("should roll a filled letter in place when its slot is active", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(<HighScoreInput defaultValue="Z9" onValueChange={onValueChange} />);
    await user.click(field());
    await user.keyboard("{Home}{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith("09");
    await user.keyboard("{ArrowRight}{ArrowUp}");
    // 9 is the last character, so the reel wraps to A.
    expect(onValueChange).toHaveBeenLastCalledWith("0A");
  });

  it("should move between slots only up to the first empty one when Left, Right, Home and End are pressed", async () => {
    const user = setup();
    render(<HighScoreInput length={4} defaultValue="AB" />);
    await user.click(field());
    await user.keyboard("{Home}{ArrowUp}");
    expect(live()).toHaveTextContent("B, letter 1");
    await user.keyboard("{End}{ArrowUp}");
    // End reaches slot 3, the first empty one, not slot 4.
    expect(live()).toHaveTextContent("B, letter 3");
    await user.keyboard("{ArrowRight}{ArrowUp}");
    expect(live()).toHaveTextContent("C, letter 3");
    await user.keyboard("{ArrowLeft}{ArrowUp}");
    expect(live()).toHaveTextContent("C, letter 2");
  });

  it("should take the last letter off when Backspace or Delete is pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(<HighScoreInput defaultValue="ABC" onValueChange={onValueChange} />);
    await user.click(field());
    await user.keyboard("{Backspace}");
    expect(onValueChange).toHaveBeenLastCalledWith("AB");
    await user.keyboard("{Delete}");
    expect(onValueChange).toHaveBeenLastCalledWith("A");
    await user.keyboard("{Backspace}{Backspace}");
    expect(onValueChange).toHaveBeenLastCalledWith("");
    expect(onValueChange).toHaveBeenCalledTimes(3);
  });

  it("should let Enter submit the form only when the name is full", async () => {
    const user = setup();
    const submitted: (string | null)[] = [];
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      submitted.push(
        new FormData(event.currentTarget).get("initials") as string | null
      );
    });
    render(
      <form onSubmit={onSubmit}>
        <HighScoreInput name="initials" />
        <button type="submit">Save</button>
      </form>
    );
    await user.click(field());
    await user.keyboard("{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(field()).toHaveValue("A");
    await user.keyboard("bc{Enter}");
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(submitted).toStrictEqual(["ABC"]);
  });

  it("should roll and set letters when the reel buttons are clicked", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(<HighScoreInput onValueChange={onValueChange} />);
    expect(
      screen.getByRole("button", { name: "Next letter, letter 2" })
    ).toBeDisabled();
    await user.click(
      screen.getByRole("button", { name: "Next letter, letter 1" })
    );
    await user.click(screen.getByRole("button", { name: "Set letter" }));
    expect(onValueChange).toHaveBeenLastCalledWith("B");
    await user.click(
      screen.getByRole("button", { name: "Previous letter, letter 2" })
    );
    await user.click(screen.getByRole("button", { name: "Set letter" }));
    expect(onValueChange).toHaveBeenLastCalledWith("B9");
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(onValueChange).toHaveBeenLastCalledWith("B");
  });

  it("should sanitize a paste and cut it to length when text is pasted", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(<HighScoreInput onValueChange={onValueChange} />);
    await user.click(field());
    await user.paste("x-y z!w");
    expect(onValueChange).toHaveBeenLastCalledWith("XYZ");
    expect(field()).toHaveValue("XYZ");
  });

  it("should only use the given characters when characters is set", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <HighScoreInput
        characters="AB"
        length={2}
        onValueChange={onValueChange}
      />
    );
    await user.click(field());
    await user.keyboard("c1b");
    expect(onValueChange).toHaveBeenLastCalledWith("B");
    await user.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
    expect(live()).toHaveTextContent("B, letter 2");
  });

  it("should sanitize the initial value when defaultValue is too long or has bad characters", () => {
    render(<HighScoreInput defaultValue="a-bcd" />);
    expect(field()).toHaveValue("ABC");
  });

  it("should only show what the parent passes when controlled", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <HighScoreInput value="A" onValueChange={onValueChange} />
    );
    await user.click(field());
    await user.keyboard("b");
    expect(onValueChange).toHaveBeenLastCalledWith("AB");
    expect(field()).toHaveValue("A");
    rerender(<HighScoreInput value="AB" onValueChange={onValueChange} />);
    expect(field()).toHaveValue("AB");
  });

  it("should not change or call back when disabled", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    const onComplete = vi.fn();
    render(
      <HighScoreInput
        disabled
        defaultValue="AB"
        onValueChange={onValueChange}
        onComplete={onComplete}
      />
    );
    expect(field()).toBeDisabled();
    for (const button of screen.getAllByRole("button")) {
      expect(button).toBeDisabled();
    }
    await user.click(field());
    await user.keyboard("c{Backspace}{ArrowUp}");
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
    expect(field()).toHaveValue("AB");
  });

  it("should mark the input invalid and announce it when status is error", () => {
    const { rerender } = render(<HighScoreInput defaultValue="ABC" />);
    expect(field()).not.toHaveAttribute("aria-invalid");
    rerender(<HighScoreInput defaultValue="ABC" status="error" />);
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(live()).toHaveTextContent("Name not accepted. Try another.");
    rerender(<HighScoreInput defaultValue="ABC" status="success" />);
    expect(live()).toHaveTextContent("Name accepted");
  });

  it("should still reach the full name and the error state when reduced motion is on", async () => {
    stubReducedMotion(true);
    const user = setup();
    const onComplete = vi.fn();
    const { rerender } = render(<HighScoreInput onComplete={onComplete} />);
    await user.click(field());
    await user.keyboard("{ArrowUp}{Enter}xy");
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(onComplete).toHaveBeenCalledWith("BXY");
    expect(field()).toHaveValue("BXY");
    rerender(<HighScoreInput onComplete={onComplete} status="error" />);
    expect(field()).toHaveAttribute("aria-invalid", "true");
  });
});
