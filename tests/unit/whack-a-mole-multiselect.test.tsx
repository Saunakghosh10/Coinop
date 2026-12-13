import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WhackAMoleMultiselect } from "@/registry/coinop/ui/whack-a-mole-multiselect";
import type { WhackAMoleOption } from "@/registry/coinop/ui/whack-a-mole-multiselect";

const OPTIONS: WhackAMoleOption[] = [
  { label: "Product news", value: "product" },
  { label: "Changelog", value: "changelog" },
  { label: "Events", value: "events" },
  { disabled: true, label: "Offers", value: "offers" },
];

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
const box = (name: string) => screen.getByRole("checkbox", { name });

describe(WhackAMoleMultiselect, () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should render a named group of named checkboxes when given an aria-label", () => {
    render(
      <WhackAMoleMultiselect aria-label="Email topics" options={OPTIONS} />
    );
    const group = screen.getByRole("group", { name: "Email topics" });
    expect(group).toBeInTheDocument();
    for (const option of OPTIONS) {
      expect(box(option.label)).toBeInTheDocument();
    }
  });

  it("should fall back to the name Options when no label is given", () => {
    render(<WhackAMoleMultiselect options={OPTIONS} />);
    expect(screen.getByRole("group", { name: "Options" })).toBeInTheDocument();
  });

  it("should take its name from aria-labelledby when it is set", () => {
    render(
      <>
        <span id="topics-label">Topics</span>
        <WhackAMoleMultiselect
          aria-labelledby="topics-label"
          options={OPTIONS}
        />
      </>
    );
    expect(screen.getByRole("group", { name: "Topics" })).toBeInTheDocument();
  });

  it("should move between moles and skip disabled ones when Tab and Shift+Tab are pressed", async () => {
    const user = setup();
    render(<WhackAMoleMultiselect options={OPTIONS} />);
    await user.tab();
    expect(box("Product news")).toHaveFocus();
    await user.tab();
    expect(box("Changelog")).toHaveFocus();
    await user.tab();
    expect(box("Events")).toHaveFocus();
    await user.tab();
    expect(box("Offers")).not.toHaveFocus();
    await user.tab({ shift: true });
    expect(box("Events")).toHaveFocus();
    await user.tab({ shift: true });
    expect(box("Changelog")).toHaveFocus();
  });

  it("should pick and then drop the focused mole when Space is pressed twice", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <WhackAMoleMultiselect options={OPTIONS} onValueChange={onValueChange} />
    );
    await user.tab();
    await user.tab();
    await user.keyboard(" ");
    expect(onValueChange).toHaveBeenLastCalledWith(["changelog"]);
    expect(box("Changelog")).toBeChecked();
    await user.keyboard(" ");
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    expect(box("Changelog")).not.toBeChecked();
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it("should keep the options order in the value when moles are picked out of order", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <WhackAMoleMultiselect options={OPTIONS} onValueChange={onValueChange} />
    );
    await user.click(box("Events"));
    await user.click(box("Product news"));
    expect(onValueChange).toHaveBeenLastCalledWith(["product", "events"]);
  });

  it("should refuse a pick and announce the limit when the board is full", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <WhackAMoleMultiselect
        options={OPTIONS}
        max={2}
        defaultValue={["product", "changelog"]}
        onValueChange={onValueChange}
      />
    );
    await user.click(box("Events"));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(box("Events")).not.toBeChecked();
    expect(
      screen.getByText("Pick up to 2. Bonk one down first.")
    ).toBeInTheDocument();
    expect(screen.getByText("2/2")).toBeInTheDocument();
    // Dropping one frees a slot again.
    await user.click(box("Product news"));
    await user.click(box("Events"));
    expect(onValueChange).toHaveBeenLastCalledWith(["changelog", "events"]);
  });

  it("should announce each pick with the running count when a mole is picked", async () => {
    const user = setup();
    render(<WhackAMoleMultiselect options={OPTIONS} max={3} />);
    await user.click(box("Changelog"));
    expect(
      screen.getByText("Changelog picked. 1 of 3 picked.")
    ).toBeInTheDocument();
    await user.click(box("Changelog"));
    expect(
      screen.getByText("Changelog cleared. 0 of 3 picked.")
    ).toBeInTheDocument();
  });

  it("should not change when a disabled mole is clicked", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <WhackAMoleMultiselect options={OPTIONS} onValueChange={onValueChange} />
    );
    expect(box("Offers")).toBeDisabled();
    await user.click(box("Offers"));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(box("Offers")).not.toBeChecked();
  });

  it("should disable every mole and fire no callback when disabled", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    render(
      <WhackAMoleMultiselect
        disabled
        options={OPTIONS}
        defaultValue={["events"]}
        onValueChange={onValueChange}
      />
    );
    for (const option of OPTIONS) {
      expect(box(option.label)).toBeDisabled();
    }
    await user.click(box("Changelog"));
    await user.click(box("Events"));
    await user.tab();
    await user.keyboard(" ");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(box("Events")).toBeChecked();
    expect(box("Changelog")).not.toBeChecked();
  });

  it("should only show what the parent passes when controlled", async () => {
    const user = setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <WhackAMoleMultiselect
        options={OPTIONS}
        value={["product"]}
        onValueChange={onValueChange}
      />
    );
    await user.click(box("Events"));
    expect(onValueChange).toHaveBeenCalledWith(["product", "events"]);
    // The parent did not accept it, so nothing moves.
    expect(box("Events")).not.toBeChecked();
    expect(box("Product news")).toBeChecked();
    rerender(
      <WhackAMoleMultiselect
        options={OPTIONS}
        value={["product", "events"]}
        onValueChange={onValueChange}
      />
    );
    expect(box("Events")).toBeChecked();
  });

  it("should keep its own state when uncontrolled with a defaultValue", async () => {
    const user = setup();
    render(
      <WhackAMoleMultiselect options={OPTIONS} defaultValue={["events"]} />
    );
    expect(box("Events")).toBeChecked();
    await user.click(box("Product news"));
    expect(box("Product news")).toBeChecked();
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("should post every picked value when it sits in a form with a name", async () => {
    const user = setup();
    render(
      <form data-testid="form">
        <WhackAMoleMultiselect name="topics" options={OPTIONS} />
      </form>
    );
    await user.click(box("Events"));
    await user.click(box("Product news"));
    const data = new FormData(screen.getByTestId("form") as HTMLFormElement);
    expect(data.getAll("topics")).toStrictEqual(["product", "events"]);
  });

  it("should mark every checkbox invalid when status is error", () => {
    const { rerender } = render(<WhackAMoleMultiselect options={OPTIONS} />);
    expect(box("Events")).not.toHaveAttribute("aria-invalid");
    rerender(<WhackAMoleMultiselect options={OPTIONS} status="error" />);
    for (const option of OPTIONS) {
      expect(box(option.label)).toHaveAttribute("aria-invalid", "true");
    }
  });

  it("should still pick and drop moles when reduced motion is on", async () => {
    stubReducedMotion(true);
    const user = setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <WhackAMoleMultiselect options={OPTIONS} onValueChange={onValueChange} />
    );
    await user.click(box("Changelog"));
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(box("Changelog")).toBeChecked();
    expect(onValueChange).toHaveBeenLastCalledWith(["changelog"]);
    rerender(
      <WhackAMoleMultiselect
        options={OPTIONS}
        status="error"
        onValueChange={onValueChange}
      />
    );
    expect(box("Changelog")).toHaveAttribute("aria-invalid", "true");
  });
});
