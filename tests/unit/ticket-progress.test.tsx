import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TicketProgress } from "@/registry/coinop/ui/ticket-progress";

const stubReducedMotion = (reduce: boolean) => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        addEventListener: vi.fn<() => void>(),
        addListener: vi.fn<() => void>(),
        dispatchEvent: vi.fn<() => void>(),
        matches: reduce && query.includes("prefers-reduced-motion: reduce"),
        media: query,
        onchange: null,
        removeEventListener: vi.fn<() => void>(),
        removeListener: vi.fn<() => void>(),
      }) as unknown as MediaQueryList
  );
};

const bar = () => screen.getByRole("progressbar") as HTMLProgressElement;
const filled = (container: HTMLElement) =>
  container.querySelectorAll("[data-filled]").length;
const live = (container: HTMLElement) =>
  container.querySelector('[aria-live="polite"]');

describe(TicketProgress, () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("should render a progressbar named 'Progress' when no label is given", () => {
    render(<TicketProgress value={2} max={4} />);
    expect(
      screen.getByRole("progressbar", { name: "Progress" })
    ).toBeInTheDocument();
  });

  it("should use aria-label and drop it when aria-labelledby is set", () => {
    const { rerender } = render(
      <TicketProgress value={1} aria-label="Checkout steps" />
    );
    expect(
      screen.getByRole("progressbar", { name: "Checkout steps" })
    ).toBeInTheDocument();
    rerender(
      <>
        <h2 id="steps">Setup</h2>
        <TicketProgress
          value={1}
          aria-label="Ignored"
          aria-labelledby="steps"
        />
      </>
    );
    expect(
      screen.getByRole("progressbar", { name: "Setup" })
    ).toBeInTheDocument();
    expect(bar()).not.toHaveAttribute("aria-label");
  });

  it("should expose value, max and value text when rendered", () => {
    render(<TicketProgress value={2} max={4} id="p" />);
    expect(bar().value).toBe(2);
    expect(bar().max).toBe(4);
    expect(bar()).toHaveAttribute("id", "p");
    expect(bar()).toHaveAttribute("aria-valuetext", "2 of 4 steps done");
  });

  it("should default max to 5 when max is not set", () => {
    const { container } = render(<TicketProgress value={2} />);
    expect(bar().max).toBe(5);
    expect(bar()).toHaveAttribute("aria-valuetext", "2 of 5 steps done");
    expect(filled(container)).toBe(2);
  });

  it("should say all steps are done when value reaches max", () => {
    render(<TicketProgress value={4} max={4} />);
    expect(bar()).toHaveAttribute("aria-valuetext", "All 4 steps done");
  });

  it("should use getValueText when it is given", () => {
    render(
      <TicketProgress
        value={3}
        max={6}
        getValueText={(v, m) => `Step ${v} / ${m}`}
      />
    );
    expect(bar()).toHaveAttribute("aria-valuetext", "Step 3 / 6");
  });

  it("should clamp to max when value is above max", () => {
    const { container } = render(<TicketProgress value={9} max={4} />);
    expect(bar().value).toBe(4);
    expect(bar()).toHaveAttribute("aria-valuetext", "All 4 steps done");
    expect(filled(container)).toBe(4);
  });

  it("should clamp to 0 when value is negative", () => {
    const { container } = render(<TicketProgress value={-3} max={4} />);
    expect(bar().value).toBe(0);
    expect(bar()).toHaveAttribute("aria-valuetext", "0 of 4 steps done");
    expect(filled(container)).toBe(0);
  });

  it("should floor a fractional value when value is not whole", () => {
    const { container } = render(<TicketProgress value={2.9} max={4} />);
    expect(bar().value).toBe(2);
    expect(filled(container)).toBe(2);
  });

  it("should treat value as 0 when value is NaN", () => {
    render(<TicketProgress value={Number.NaN} max={4} />);
    expect(bar().value).toBe(0);
    expect(bar()).toHaveAttribute("aria-valuetext", "0 of 4 steps done");
  });

  it("should use at least one step when max is below 1", () => {
    render(<TicketProgress value={3} max={0} />);
    expect(bar().max).toBe(1);
    expect(bar()).toHaveAttribute("aria-valuetext", "All 1 steps done");
  });

  it("should fall back to the default max when max is not a finite number", () => {
    const { rerender } = render(<TicketProgress value={2} max={Number.NaN} />);
    expect(bar().max).toBe(5);
    expect(bar()).toHaveAttribute("aria-valuetext", "2 of 5 steps done");
    rerender(<TicketProgress value={2} max={Number.POSITIVE_INFINITY} />);
    expect(bar().max).toBe(5);
  });

  it("should announce nothing when it first renders", () => {
    const { container } = render(<TicketProgress value={2} max={4} />);
    expect(live(container)).toHaveTextContent("");
  });

  it("should announce each change when the value goes up or down", () => {
    const { container, rerender } = render(
      <TicketProgress value={1} max={4} />
    );
    rerender(<TicketProgress value={3} max={4} />);
    expect(live(container)).toHaveTextContent("3 of 4 steps done");
    expect(filled(container)).toBe(3);
    rerender(<TicketProgress value={2} max={4} />);
    expect(live(container)).toHaveTextContent("2 of 4 steps done");
    expect(filled(container)).toBe(2);
    rerender(<TicketProgress value={4} max={4} />);
    expect(live(container)).toHaveTextContent("All 4 steps done");
  });

  it("should never take focus when the user tabs", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
      <>
        <TicketProgress value={2} max={4} />
        <button type="button">Next</button>
      </>
    );
    await user.tab();
    expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();
  });

  it("should reach the final state when reduced motion is on", () => {
    stubReducedMotion(true);
    const { container, rerender } = render(
      <TicketProgress value={0} max={3} />
    );
    rerender(<TicketProgress value={3} max={3} />);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(filled(container)).toBe(3);
    expect(bar().value).toBe(3);
    expect(live(container)).toHaveTextContent("All 3 steps done");
  });

  it("should not throw when it unmounts with tickets still feeding", () => {
    const { rerender, unmount } = render(<TicketProgress value={0} max={5} />);
    rerender(<TicketProgress value={5} max={5} />);
    expect(() => {
      unmount();
      vi.advanceTimersByTime(2000);
    }).not.toThrow();
  });
});
