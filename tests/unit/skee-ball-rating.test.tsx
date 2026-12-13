import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SkeeBallRating } from "@/registry/coinop/ui/skee-ball-rating";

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

/** Like a browser: every animation finishes after its duration. */
const finishingAnimations = () => {
  vi.spyOn(Element.prototype, "animate").mockImplementation(
    function animate(_keyframes, options) {
      const duration =
        typeof options === "number" ? options : Number(options?.duration ?? 0);
      const listeners: Record<string, (() => void)[]> = {};
      const pending: { timer?: ReturnType<typeof setTimeout> } = {};
      const anim = {
        addEventListener(type: string, fn: () => void) {
          (listeners[type] ??= []).push(fn);
        },
        cancel() {
          clearTimeout(pending.timer);
          for (const fn of listeners.cancel ?? []) {
            fn();
          }
        },
        commitStyles() {},
        finish() {},
        finished: Promise.resolve(),
        onfinish: null as null | (() => void),
        persist() {},
        removeEventListener() {},
      };
      pending.timer = setTimeout(() => anim.onfinish?.(), duration);
      return anim as unknown as Animation;
    }
  );
};

const group = (name = "Rating") => screen.getByRole("radiogroup", { name });
const ring = (n: number, max = 5) =>
  screen.getByRole("radio", { name: `${n} out of ${max}` });
const liveRegion = (container: HTMLElement) =>
  container.querySelector('[aria-live="polite"]');

describe(SkeeBallRating, () => {
  beforeEach(() => {
    installFakeAudio();
  });

  it("should render a named radio group with a named radio per ring", () => {
    render(<SkeeBallRating />);
    expect(group()).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    for (let n = 1; n <= 5; n += 1) {
      expect(ring(n)).not.toBeChecked();
    }
  });

  it("should take the group name from aria-labelledby when given", () => {
    render(
      <>
        <span id="q">How was it?</span>
        <SkeeBallRating aria-labelledby="q" />
      </>
    );
    expect(group("How was it?")).toBeInTheDocument();
  });

  it("should name rings with getRingLabel when one is passed", () => {
    render(<SkeeBallRating getRingLabel={(v) => `${v} stars`} />);
    expect(screen.getByRole("radio", { name: "3 stars" })).toBeInTheDocument();
  });

  it("should link the first radio to an external label when given an id", () => {
    render(
      <>
        <label htmlFor="r">Score</label>
        <SkeeBallRating id="r" />
      </>
    );
    expect(document.querySelector("#r")).toBe(ring(1));
  });

  it("should focus the first ring on Tab when nothing is picked", async () => {
    const user = userEvent.setup();
    render(<SkeeBallRating />);
    await user.tab();
    expect(ring(1)).toHaveFocus();
  });

  it("should focus the picked ring on Tab when a value is set", async () => {
    const user = userEvent.setup();
    render(<SkeeBallRating defaultValue={3} />);
    await user.tab();
    expect(ring(3)).toHaveFocus();
  });

  it("should pick the next and previous ring when ArrowRight and ArrowLeft are pressed", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(<SkeeBallRating defaultValue={3} onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith(4);
    expect(ring(4)).toBeChecked();
    expect(ring(4)).toHaveFocus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(onValueChange).toHaveBeenLastCalledWith(2);
    expect(ring(2)).toBeChecked();
  });

  it("should treat ArrowDown and ArrowUp like right and left when pressed", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(<SkeeBallRating defaultValue={3} onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard("{ArrowDown}");
    expect(onValueChange).toHaveBeenLastCalledWith(4);
    await user.keyboard("{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith(3);
    expect(ring(3)).toBeChecked();
  });

  it("should wrap around when an arrow key goes past either end", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(<SkeeBallRating defaultValue={5} onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith(1);
    await user.keyboard("{ArrowLeft}");
    expect(onValueChange).toHaveBeenLastCalledWith(5);
  });

  it("should pick a ring straight away when its number key is pressed", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(<SkeeBallRating onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard("4");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(4);
    expect(ring(4)).toBeChecked();
    expect(ring(4)).toHaveFocus();
  });

  it("should ignore number keys outside 1 to max when pressed", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(<SkeeBallRating max={4} onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard("0");
    await user.keyboard("5");
    await user.keyboard("9");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.keyboard("4");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(4);
  });

  it("should ignore number keys when a modifier is held", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(<SkeeBallRating onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard("{Control>}3{/Control}{Meta>}3{/Meta}{Alt>}3{/Alt}");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should not call back again when the picked ring is picked again", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(<SkeeBallRating defaultValue={2} onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard("2");
    await user.click(ring(2));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(ring(2)).toBeChecked();
  });

  it("should pick a ring when it is clicked", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(<SkeeBallRating onValueChange={onValueChange} />);
    await user.click(ring(5));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(5);
    expect(ring(5)).toBeChecked();
  });

  it.each([
    [10, 7],
    [1, 3],
    [4.6, 5],
    [6, 6],
  ])("should clamp max to 3..7 rings when max is %s", (max, count) => {
    render(<SkeeBallRating max={max} />);
    expect(screen.getAllByRole("radio")).toHaveLength(count);
    expect(ring(count, count)).toBeInTheDocument();
  });

  it("should accept the highest number key when max is 7", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(<SkeeBallRating max={7} onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard("7");
    expect(onValueChange).toHaveBeenCalledWith(7);
    expect(ring(7, 7)).toBeChecked();
  });

  it("should announce the result after the ball lands when motion is on", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      finishingAnimations();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const { container } = render(<SkeeBallRating />);
      await user.click(ring(4));
      expect(ring(4)).toBeChecked();
      expect(liveRegion(container)).toBeEmptyDOMElement();
      await act(async () => {
        vi.advanceTimersByTime(800);
        await Promise.resolve();
      });
      expect(liveRegion(container)).toHaveTextContent("Rated 4 out of 5");
    } finally {
      vi.useRealTimers();
    }
  });

  it("should land at once and announce when reduced motion is on", async () => {
    reduceMotion();
    const user = userEvent.setup();
    const { container } = render(<SkeeBallRating />);
    await user.tab();
    await user.keyboard("3");
    expect(ring(3)).toBeChecked();
    expect(liveRegion(container)).toHaveTextContent("Rated 3 out of 5");
  });

  it("should report picks but keep the controlled value when value is passed", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number) => void>();
    const { rerender } = render(
      <SkeeBallRating value={2} onValueChange={onValueChange} />
    );
    await user.click(ring(4));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(4);
    expect(ring(2)).toBeChecked();
    expect(ring(4)).not.toBeChecked();
    rerender(<SkeeBallRating value={4} onValueChange={onValueChange} />);
    expect(ring(4)).toBeChecked();
  });

  it("should clear the pick when the controlled value is null", () => {
    const { rerender } = render(<SkeeBallRating value={3} />);
    expect(ring(3)).toBeChecked();
    rerender(<SkeeBallRating value={null} />);
    expect(
      screen.getAllByRole("radio").some((r) => (r as HTMLInputElement).checked)
    ).toBeFalsy();
  });

  it("should follow a parent's state when used controlled", async () => {
    const user = userEvent.setup();
    const Controlled = () => {
      const [value, setValue] = React.useState<number | null>(null);
      return <SkeeBallRating value={value} onValueChange={setValue} />;
    };
    render(<Controlled />);
    await user.tab();
    await user.keyboard("5");
    expect(ring(5)).toBeChecked();
    await user.keyboard("{ArrowLeft}");
    expect(ring(4)).toBeChecked();
  });

  it("should not change or call back when disabled", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number) => void>();
    render(
      <SkeeBallRating disabled defaultValue={2} onValueChange={onValueChange} />
    );
    expect(group()).toHaveAttribute("aria-disabled", "true");
    for (const r of screen.getAllByRole("radio")) {
      expect(r).toBeDisabled();
    }
    await user.click(ring(4));
    fireEvent.keyDown(group(), { key: "5" });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(ring(2)).toBeChecked();
  });

  it("should mark the group required and invalid when asked", () => {
    render(<SkeeBallRating required status="error" />);
    expect(group()).toHaveAttribute("aria-required", "true");
    expect(group()).toHaveAttribute("aria-invalid", "true");
    expect(ring(1)).toBeRequired();
  });

  it("should post the rating with a form when given a name", async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <SkeeBallRating name="score" />
      </form>
    );
    await user.click(ring(3));
    const data = new FormData(screen.getByTestId("form") as HTMLFormElement);
    expect(data.get("score")).toBe("3");
  });

  describe("flick", () => {
    const setup = (onValueChange = vi.fn<(value: number) => void>()) => {
      reduceMotion();
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
        bottom: 144,
        height: 144,
        left: 0,
        right: 100,
        toJSON: () => ({}),
        top: 0,
        width: 100,
        x: 0,
        y: 0,
      });
      const { container } = render(
        <SkeeBallRating onValueChange={onValueChange} />
      );
      const ball = container.querySelector<HTMLElement>(".touch-none");
      if (!ball) {
        throw new Error("no ball");
      }
      return { ball, onValueChange };
    };

    it("should pick the ring under the release point when the ball is flicked up the lane", () => {
      const { ball, onValueChange } = setup();
      fireEvent.pointerDown(ball, {
        button: 0,
        clientX: 50,
        clientY: 130,
        pointerId: 1,
      });
      fireEvent.pointerMove(ball, { clientX: 95, clientY: 80, pointerId: 1 });
      fireEvent.pointerUp(ball, { clientX: 95, clientY: 80, pointerId: 1 });
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith(5);
      expect(ring(5)).toBeChecked();
    });

    it("should pick ring 1 when released at the far left", () => {
      const { ball, onValueChange } = setup();
      fireEvent.pointerDown(ball, {
        button: 0,
        clientX: 50,
        clientY: 130,
        pointerId: 1,
      });
      fireEvent.pointerUp(ball, { clientX: -30, clientY: 60, pointerId: 1 });
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith(1);
    });

    it("should not pick when the drag is too short to count as a flick", () => {
      const { ball, onValueChange } = setup();
      fireEvent.pointerDown(ball, {
        button: 0,
        clientX: 50,
        clientY: 130,
        pointerId: 1,
      });
      fireEvent.pointerUp(ball, { clientX: 50, clientY: 110, pointerId: 1 });
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it("should not pick when the pointer is cancelled", () => {
      const { ball, onValueChange } = setup();
      fireEvent.pointerDown(ball, {
        button: 0,
        clientX: 50,
        clientY: 130,
        pointerId: 1,
      });
      fireEvent.pointerCancel(ball, { clientX: 50, clientY: 20, pointerId: 1 });
      expect(onValueChange).not.toHaveBeenCalled();
    });
  });
});
