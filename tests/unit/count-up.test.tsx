import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CountUpProps } from "@/registry/game-feel/ui/count-up";
import { CountUp } from "@/registry/game-feel/ui/count-up";

const REDUCE = "(prefers-reduced-motion: reduce)";
// setup.ts installs matchMedia as a vi.fn; mockReset in afterEach puts its
// default (no reduced motion) back.
const stubReducedMotion = () => {
  vi.mocked(window.matchMedia).mockImplementation(
    (query: string) =>
      ({
        addEventListener() {},
        addListener() {},
        dispatchEvent: () => false,
        matches: query === REDUCE,
        media: query,
        onchange: null,
        removeEventListener() {},
        removeListener() {},
      }) as unknown as MediaQueryList
  );
};

/** A score with a button that adds points, the way a user drives it. */
const Score = ({
  start = 10,
  add = 90,
  ...props
}: Partial<CountUpProps> & { start?: number; add?: number }) => {
  const [score, setScore] = React.useState(start);
  return (
    <div>
      <p>
        Score: <CountUp data-testid="score" {...props} value={score} />
      </p>
      <button type="button" onClick={() => setScore((n) => n + add)}>
        Add points
      </button>
    </div>
  );
};

const rolling = () =>
  screen
    .getByTestId("score")
    .querySelector('[aria-hidden="true"]') as HTMLElement;
const spoken = () =>
  screen.getByTestId("score").querySelector(".sr-only") as HTMLElement;

const advance = async (ms: number) => {
  await act(() => {
    vi.advanceTimersByTime(ms);
  });
};

describe(CountUp, () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.mocked(window.matchMedia).mockReset();
    vi.useRealTimers();
  });

  it("should expose the value to assistive tech and hide the rolling copy when rendered", () => {
    render(<Score start={42} />);
    expect(spoken()).toHaveTextContent("42");
    expect(rolling()).toHaveAttribute("aria-hidden", "true");
    expect(rolling()).toHaveTextContent("42");
    expect(screen.getByTestId("score")).toHaveClass("tabular-nums");
  });

  it("should show the first value at once when fromZero is off", () => {
    render(<Score start={250} />);
    expect(rolling()).toHaveTextContent("250");
  });

  it("should roll to the new value and announce only the final value when it changes from the keyboard", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Score start={10} add={90} />);
    screen.getByRole("button", { name: "Add points" }).focus();
    await user.keyboard("{Enter}");

    // Screen readers get the final value straight away.
    expect(spoken()).toHaveTextContent("100");
    await advance(200);
    const mid = Number(rolling().textContent);
    expect(mid).toBeGreaterThanOrEqual(10);
    expect(mid).toBeLessThanOrEqual(100);

    await advance(700);
    expect(rolling()).toHaveTextContent("100");
    expect(spoken()).toHaveTextContent("100");
  });

  it("should never step outside the start and end values while rolling", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Score start={0} add={1000} format={(n) => n.toFixed(3)} />);
    await user.click(screen.getByRole("button", { name: "Add points" }));

    let last = 0;
    for (let i = 0; i < 40; i += 1) {
      await advance(20);
      const n = Number(rolling().textContent);
      expect(n).toBeGreaterThanOrEqual(last);
      expect(n).toBeLessThanOrEqual(1000);
      last = n;
    }
    expect(last).toBe(1000);
  });

  it("should retarget to the latest value when it changes mid-roll", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Score start={0} add={100} />);
    const add = screen.getByRole("button", { name: "Add points" });
    await user.click(add);
    await advance(150);
    await user.click(add);
    expect(spoken()).toHaveTextContent("200");
    await advance(1000);
    expect(rolling()).toHaveTextContent("200");
  });

  it("should roll down when the value decreases", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Score start={50} add={-50} />);
    await user.click(screen.getByRole("button", { name: "Add points" }));
    await advance(700);
    expect(rolling()).toHaveTextContent("0");
  });

  it("should roll up from zero on first render when fromZero is set", async () => {
    render(<CountUp data-testid="score" value={80} fromZero />);
    expect(spoken()).toHaveTextContent("80");
    expect(Number(rolling().textContent)).toBeLessThan(80);
    await advance(700);
    expect(rolling()).toHaveTextContent("80");
  });

  it("should round and locale-format when no format is given", () => {
    render(<CountUp data-testid="score" value={1234.6} />);
    expect(rolling()).toHaveTextContent((1235).toLocaleString());
    expect(spoken()).toHaveTextContent((1235).toLocaleString());
  });

  it("should use the custom format for both copies when one is given", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Score start={1} add={1.5} format={(n) => `$${n.toFixed(2)}`} />);
    expect(rolling()).toHaveTextContent("$1.00");
    await user.click(screen.getByRole("button", { name: "Add points" }));
    expect(spoken()).toHaveTextContent("$2.50");
    await advance(700);
    expect(rolling()).toHaveTextContent("$2.50");
  });

  it("should honour a custom duration when one is given", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Score start={0} add={100} duration={2000} />);
    await user.click(screen.getByRole("button", { name: "Add points" }));
    await advance(700);
    expect(Number(rolling().textContent)).toBeLessThan(100);
    await advance(1500);
    expect(rolling()).toHaveTextContent("100");
  });

  it("should land on the value instead of NaN when duration is 0", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Score start={0} add={100} duration={0} />);
    await user.click(screen.getByRole("button", { name: "Add points" }));
    await advance(50);
    expect(rolling()).toHaveTextContent("100");
  });

  it("should still roll when a tick sound is set", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Score start={0} add={100} tickSound="segTick" />);
    await user.click(screen.getByRole("button", { name: "Add points" }));
    await advance(700);
    expect(rolling()).toHaveTextContent("100");
  });

  it("should jump straight to the value when reduced motion is preferred", async () => {
    stubReducedMotion();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Score start={10} add={90} />);
    await user.click(screen.getByRole("button", { name: "Add points" }));
    expect(rolling()).toHaveTextContent("100");
    expect(spoken()).toHaveTextContent("100");
  });

  it("should show the value at once with fromZero when reduced motion is preferred", () => {
    stubReducedMotion();
    render(<CountUp data-testid="score" value={80} fromZero />);
    expect(rolling()).toHaveTextContent("80");
  });

  it("should pass extra props and class names to the wrapper", () => {
    render(
      <CountUp
        data-testid="score"
        value={1}
        className="text-lg"
        title="Total"
      />
    );
    const wrapper = screen.getByTestId("score");
    expect(wrapper).toHaveClass("tabular-nums", "text-lg");
    expect(wrapper).toHaveAttribute("title", "Total");
  });
});
