import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GumballColorPicker } from "@/registry/coinop/ui/gumball-color-picker";

import { installFakeAudio } from "./fake-audio";

const reduceMotion = () => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        addEventListener: vi.fn<() => void>(),
        addListener: vi.fn<() => void>(),
        dispatchEvent: vi.fn<() => void>(),
        matches: query.includes("prefers-reduced-motion: reduce"),
        media: query,
        onchange: null,
        removeEventListener: vi.fn<() => void>(),
        removeListener: vi.fn<() => void>(),
      }) as unknown as MediaQueryList
  );
};

const THREE = [
  { color: "oklch(0.72 0.17 145)", label: "Lime", value: "lime" },
  { color: "oklch(0.3 0.03 260)", label: "Ink", value: "ink" },
  { color: "oklch(0.7 0.16 30)", label: "Coral", value: "coral" },
];

const group = (name = "Colour") => screen.getByRole("radiogroup", { name });
const ball = (name: string) => screen.getByRole("radio", { name });
const crank = () =>
  screen.getByRole("button", { name: "Turn the crank for the next colour" });
const liveRegion = (container: HTMLElement) =>
  container.querySelector('[aria-live="polite"]');

/** Let the rAF-scheduled dispense and its sound timer run. */
const settle = () =>
  act(async () => {
    vi.advanceTimersByTime(1000);
    await Promise.resolve();
  });

describe(GumballColorPicker, () => {
  // jsdom has no Element.getAnimations; browsers always do.
  const hadGetAnimations = "getAnimations" in Element.prototype;

  beforeEach(() => {
    installFakeAudio();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    if (!hadGetAnimations) {
      Object.defineProperty(Element.prototype, "getAnimations", {
        configurable: true,
        value: () => [],
      });
    }
  });

  afterEach(() => {
    vi.useRealTimers();
    if (!hadGetAnimations) {
      delete (Element.prototype as Partial<Element>).getAnimations;
    }
  });

  const setupUser = () =>
    userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

  it("should render a named radio group, named gumballs and a named crank", () => {
    render(<GumballColorPicker />);
    expect(group()).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(6);
    for (const name of [
      "Cherry",
      "Orange",
      "Lemon",
      "Lime",
      "Blueberry",
      "Bubblegum",
    ]) {
      expect(ball(name)).not.toBeChecked();
    }
    expect(crank()).toBeInTheDocument();
    expect(screen.getByText("Pick a colour")).toBeInTheDocument();
  });

  it("should name the group from aria-labelledby and the crank from crankLabel when given", () => {
    render(
      <>
        <span id="lbl">Card colour</span>
        <GumballColorPicker aria-labelledby="lbl" crankLabel="Next colour" />
      </>
    );
    expect(group("Card colour")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Next colour" })
    ).toBeInTheDocument();
  });

  it("should pick a colour and announce it when a gumball is clicked", async () => {
    const user = setupUser();
    const onValueChange = vi.fn<(value: string) => void>();
    const { container } = render(
      <GumballColorPicker onValueChange={onValueChange} />
    );
    await user.click(ball("Lime"));
    await settle();
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("lime");
    expect(ball("Lime")).toBeChecked();
    expect(liveRegion(container)).toHaveTextContent("Lime gumball");
  });

  it("should not call back when the picked gumball is clicked again", async () => {
    const user = setupUser();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <GumballColorPicker defaultValue="lime" onValueChange={onValueChange} />
    );
    await user.click(ball("Lime"));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(ball("Lime")).toBeChecked();
  });

  it("should move focus to the picked gumball, then the crank, when Tab is pressed", async () => {
    const user = setupUser();
    render(<GumballColorPicker defaultValue="lemon" />);
    await user.tab();
    expect(ball("Lemon")).toHaveFocus();
    await user.tab();
    expect(crank()).toHaveFocus();
  });

  it("should pick the next and previous colour when arrow keys are pressed", async () => {
    const user = setupUser();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <GumballColorPicker defaultValue="lime" onValueChange={onValueChange} />
    );
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith("blueberry");
    expect(ball("Blueberry")).toBeChecked();
    await user.keyboard("{ArrowDown}");
    expect(onValueChange).toHaveBeenLastCalledWith("bubblegum");
    await user.keyboard("{ArrowLeft}{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith("lime");
    expect(ball("Lime")).toBeChecked();
    await settle();
  });

  it("should wrap around when an arrow key goes past the last colour", async () => {
    const user = setupUser();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <GumballColorPicker
        defaultValue="bubblegum"
        onValueChange={onValueChange}
      />
    );
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith("cherry");
    await user.keyboard("{ArrowLeft}");
    expect(onValueChange).toHaveBeenLastCalledWith("bubblegum");
    await settle();
  });

  it("should pick the focused gumball when Space is pressed", async () => {
    const user = setupUser();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<GumballColorPicker onValueChange={onValueChange} />);
    await user.tab();
    expect(ball("Cherry")).toHaveFocus();
    expect(ball("Cherry")).not.toBeChecked();
    await user.keyboard(" ");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("cherry");
    expect(ball("Cherry")).toBeChecked();
    await settle();
  });

  it("should turn to the next colour when Enter or Space is pressed on the crank", async () => {
    const user = setupUser();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <GumballColorPicker
        colors={THREE}
        defaultValue="lime"
        onValueChange={onValueChange}
      />
    );
    crank().focus();
    await user.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("ink");
    expect(ball("Ink")).toBeChecked();
    await user.keyboard(" ");
    expect(onValueChange).toHaveBeenLastCalledWith("coral");
    expect(ball("Coral")).toBeChecked();
    await settle();
  });

  it("should wrap the crank round to the first colour when at the end", async () => {
    const user = setupUser();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <GumballColorPicker
        colors={THREE}
        defaultValue="coral"
        onValueChange={onValueChange}
      />
    );
    await user.click(crank());
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("lime");
    expect(ball("Lime")).toBeChecked();
    await settle();
  });

  it("should give the first colour when the crank turns with nothing picked", async () => {
    const user = setupUser();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<GumballColorPicker colors={THREE} onValueChange={onValueChange} />);
    await user.click(crank());
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("lime");
    await settle();
  });

  it("should not call back when the crank turns with a single picked colour", async () => {
    const user = setupUser();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <GumballColorPicker
        colors={[THREE[0]]}
        defaultValue="lime"
        onValueChange={onValueChange}
      />
    );
    await user.click(crank());
    await settle();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(ball("Lime")).toBeChecked();
  });

  it("should do nothing when the crank turns with no colours", async () => {
    const user = setupUser();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<GumballColorPicker colors={[]} onValueChange={onValueChange} />);
    await user.click(crank());
    await settle();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
  });

  it("should show nothing picked when the value matches no colour", () => {
    render(<GumballColorPicker colors={THREE} value="grape" />);
    for (const r of screen.getAllByRole("radio")) {
      expect(r).not.toBeChecked();
    }
    expect(screen.getByText("Pick a colour")).toBeInTheDocument();
  });

  it("should report picks but keep the controlled value when value is passed", async () => {
    const user = setupUser();
    const onValueChange = vi.fn<(value: string) => void>();
    const { rerender } = render(
      <GumballColorPicker
        colors={THREE}
        value="lime"
        onValueChange={onValueChange}
      />
    );
    await user.click(ball("Coral"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("coral");
    expect(ball("Lime")).toBeChecked();
    expect(ball("Coral")).not.toBeChecked();
    rerender(
      <GumballColorPicker
        colors={THREE}
        value="coral"
        onValueChange={onValueChange}
      />
    );
    expect(ball("Coral")).toBeChecked();
    await settle();
  });

  it("should follow a parent's state when used controlled", async () => {
    const user = setupUser();
    const Controlled = () => {
      const [value, setValue] = React.useState("ink");
      return (
        <GumballColorPicker
          colors={THREE}
          value={value}
          onValueChange={setValue}
        />
      );
    };
    render(<Controlled />);
    await user.click(crank());
    expect(ball("Coral")).toBeChecked();
    await user.click(crank());
    expect(ball("Lime")).toBeChecked();
    await settle();
  });

  it("should not change or call back when disabled", async () => {
    const user = setupUser();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <GumballColorPicker
        colors={THREE}
        disabled
        defaultValue="ink"
        onValueChange={onValueChange}
      />
    );
    expect(group()).toHaveAttribute("aria-disabled", "true");
    expect(crank()).toBeDisabled();
    for (const r of screen.getAllByRole("radio")) {
      expect(r).toBeDisabled();
    }
    await user.click(ball("Coral"));
    await user.click(crank());
    await settle();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(ball("Ink")).toBeChecked();
  });

  it("should post the value with a form and mark it required when asked", async () => {
    const user = setupUser();
    render(
      <form data-testid="form">
        <GumballColorPicker colors={THREE} name="colour" required />
      </form>
    );
    expect(group()).toHaveAttribute("aria-required", "true");
    expect(ball("Lime")).toBeRequired();
    await user.click(ball("Ink"));
    const data = new FormData(screen.getByTestId("form") as HTMLFormElement);
    expect(data.get("colour")).toBe("ink");
    await settle();
  });

  it("should still pick and announce when reduced motion is on", async () => {
    reduceMotion();
    const user = setupUser();
    const onValueChange = vi.fn<(value: string) => void>();
    const { container } = render(
      <GumballColorPicker colors={THREE} onValueChange={onValueChange} />
    );
    await user.click(crank());
    await settle();
    await user.click(ball("Coral"));
    await settle();
    expect(onValueChange).toHaveBeenLastCalledWith("coral");
    expect(ball("Coral")).toBeChecked();
    expect(liveRegion(container)).toHaveTextContent("Coral gumball");
    expect(screen.getByText("Coral", { selector: "span" })).toBeInTheDocument();
  });
});
