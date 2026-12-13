import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { UsePopOptions } from "@/registry/game-feel/hooks/use-pop";
import { usePop } from "@/registry/game-feel/hooks/use-pop";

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

const Cart = ({
  start = 0,
  ...options
}: UsePopOptions & { start?: number }) => {
  const [count, setCount] = React.useState(start);
  const [, force] = React.useReducer((n: number) => n + 1, 0);
  const ref = usePop<HTMLSpanElement>(count, options);
  return (
    <div>
      <span ref={ref} role="status" aria-label="Items in cart">
        {count}
      </span>
      <button type="button" onClick={() => setCount((n) => n + 1)}>
        Add item
      </button>
      <button type="button" onClick={force}>
        Refresh
      </button>
    </div>
  );
};

const popFrames = (scale: number) => [
  { transform: "scale(1)" },
  { offset: 0.35, transform: `scale(${scale})` },
  { transform: "scale(1)" },
];

describe(usePop, () => {
  let animate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    animate = vi.spyOn(Element.prototype, "animate");
  });

  afterEach(() => {
    vi.mocked(window.matchMedia).mockReset();
    vi.useRealTimers();
  });

  it("should render the element with its accessible name when the hook is attached", () => {
    render(<Cart />);
    expect(
      screen.getByRole("status", { name: "Items in cart" })
    ).toHaveTextContent("0");
  });

  it("should not pop when the first value renders", () => {
    render(<Cart start={3} />);
    expect(animate).not.toHaveBeenCalled();
  });

  it("should not pop on first render when wrapped in StrictMode", () => {
    render(
      <React.StrictMode>
        <Cart start={3} />
      </React.StrictMode>
    );
    expect(animate).not.toHaveBeenCalled();
  });

  it("should pop to 1.12 when the value changes from a keyboard press", async () => {
    const user = userEvent.setup();
    render(<Cart />);
    screen.getByRole("button", { name: "Add item" }).focus();
    await user.keyboard("{Enter}");

    const status = screen.getByRole("status", { name: "Items in cart" });
    expect(status).toHaveTextContent("1");
    expect(animate).toHaveBeenCalledOnce();
    expect(animate.mock.contexts[0]).toBe(status);
    expect(animate.mock.calls[0]?.[0]).toStrictEqual(popFrames(1.12));
  });

  it("should pop once per change when the value changes repeatedly", async () => {
    const user = userEvent.setup();
    render(
      <React.StrictMode>
        <Cart />
      </React.StrictMode>
    );
    screen.getByRole("button", { name: "Add item" }).focus();
    await user.keyboard("{Enter}[Space]{Enter}");
    expect(
      screen.getByRole("status", { name: "Items in cart" })
    ).toHaveTextContent("3");
    expect(animate).toHaveBeenCalledTimes(3);
  });

  it("should not pop when the component re-renders with the same value", async () => {
    const user = userEvent.setup();
    render(<Cart />);
    await user.click(screen.getByRole("button", { name: "Refresh" }));
    expect(animate).not.toHaveBeenCalled();
  });

  it("should cap the peak at 1.2 when a larger scale is given", async () => {
    const user = userEvent.setup();
    render(<Cart scale={1.5} />);
    await user.click(screen.getByRole("button", { name: "Add item" }));
    expect(animate.mock.calls[0]?.[0]).toStrictEqual(popFrames(1.2));
  });

  it("should use a custom scale when it is under the cap", async () => {
    const user = userEvent.setup();
    render(<Cart scale={1.05} />);
    await user.click(screen.getByRole("button", { name: "Add item" }));
    expect(animate.mock.calls[0]?.[0]).toStrictEqual(popFrames(1.05));
  });

  it("should fade up from half opacity instead of growing when reduced motion is preferred", async () => {
    stubReducedMotion();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Cart />);
    await user.click(screen.getByRole("button", { name: "Add item" }));

    expect(
      screen.getByRole("status", { name: "Items in cart" })
    ).toHaveTextContent("1");
    expect(animate).toHaveBeenCalledOnce();
    expect(animate.mock.calls[0]?.[0]).toStrictEqual([
      { opacity: 0.5 },
      { opacity: 1 },
    ]);
  });
});
