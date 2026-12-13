import { render } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RewardBurst } from "@/registry/game-feel/ui/reward-burst";

import { installFakeAudio } from "./fake-audio";

const REDUCE = "(prefers-reduced-motion: reduce)";
const originalMatchMedia = window.matchMedia;

// Replaced outright (not spied): setup's matchMedia is itself a vi.fn.
const noop = () => {};

const stubReducedMotion = () => {
  window.matchMedia = (query: string) =>
    ({
      addEventListener: noop,
      addListener: noop,
      dispatchEvent: () => false,
      matches: query === REDUCE,
      media: query,
      onchange: null,
      removeEventListener: noop,
      removeListener: noop,
    }) as unknown as MediaQueryList;
};

type Listeners = Map<string, (() => void)[]>;

// A Web Animations stand-in that lets a test end an animation by hand.
const controllableAnimate = () => {
  const animations: Listeners[] = [];
  vi.spyOn(Element.prototype, "animate").mockImplementation(() => {
    const listeners: Listeners = new Map();
    animations.push(listeners);
    return {
      addEventListener: (type: string, fn: () => void) => {
        listeners.set(type, [...(listeners.get(type) ?? []), fn]);
      },
      cancel: () => {},
      finished: Promise.resolve(),
      removeEventListener: () => {},
    } as unknown as Animation;
  });
  const fire = (type: "finish" | "cancel", index?: number) => {
    const list = index === undefined ? animations : [animations[index]];
    for (const listeners of list) {
      for (const fn of listeners.get(type) ?? []) {
        fn();
      }
    }
  };
  return { animations, fire };
};

const Host = (props: ComponentProps<typeof RewardBurst>) => (
  <div className="relative" data-testid="host">
    <RewardBurst data-testid="burst" {...props} />
  </div>
);

const layerOf = (container: HTMLElement) => {
  const layer = container.querySelector('[data-testid="burst"]');
  if (!layer) {
    throw new Error("RewardBurst layer not rendered");
  }
  return layer;
};

const pieces = (container: HTMLElement) => layerOf(container).children;

describe(RewardBurst, () => {
  beforeEach(() => {
    installFakeAudio();
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it("should be hidden from screen readers and the pointer when rendered", () => {
    const { container } = render(<Host trigger={0} />);
    const layer = layerOf(container);
    expect(layer).toHaveAttribute("aria-hidden", "true");
    expect(layer).toHaveClass("pointer-events-none");
  });

  it("should not fire when it mounts with its first trigger value", () => {
    const { container } = render(<Host trigger={1} />);
    expect(pieces(container)).toHaveLength(0);
  });

  it("should fire 12 coins when trigger changes with default props", () => {
    controllableAnimate();
    const { container, rerender } = render(<Host trigger={0} />);
    rerender(<Host trigger={1} />);
    const list = [...pieces(container)] as HTMLElement[];
    expect(list).toHaveLength(12);
    for (const piece of list) {
      expect(piece.style.borderRadius).toBe("9999px");
    }
  });

  it("should not fire again when it re-renders with the same trigger", () => {
    const { animations } = controllableAnimate();
    const { rerender } = render(<Host trigger={0} />);
    rerender(<Host trigger={1} />);
    rerender(<Host trigger={1} count={5} />);
    expect(animations).toHaveLength(12);
  });

  it("should cap the pieces at 24 when count is larger", () => {
    controllableAnimate();
    const { container, rerender } = render(<Host trigger={0} count={100} />);
    rerender(<Host trigger={1} count={100} />);
    expect(pieces(container)).toHaveLength(24);
  });

  it("should fire at least one piece when count is zero or negative", () => {
    controllableAnimate();
    const { container, rerender } = render(<Host trigger={0} count={0} />);
    rerender(<Host trigger={1} count={0} />);
    expect(pieces(container)).toHaveLength(1);
    rerender(<Host trigger={2} count={-4} />);
    expect(pieces(container)).toHaveLength(2);
  });

  it("should use the exact count when count is within bounds", () => {
    controllableAnimate();
    const { container, rerender } = render(<Host trigger={0} count={7} />);
    rerender(<Host trigger={1} count={7} />);
    expect(pieces(container)).toHaveLength(7);
  });

  it("should remove every piece when its animation finishes", () => {
    const { fire } = controllableAnimate();
    const { container, rerender } = render(<Host trigger={0} />);
    rerender(<Host trigger={1} />);
    expect(pieces(container)).toHaveLength(12);
    fire("finish", 0);
    expect(pieces(container)).toHaveLength(11);
    fire("finish");
    expect(pieces(container)).toHaveLength(0);
  });

  it("should remove every piece when its animation is cancelled", () => {
    const { fire } = controllableAnimate();
    const { container, rerender } = render(<Host trigger={0} />);
    rerender(<Host trigger={1} />);
    fire("cancel");
    expect(pieces(container)).toHaveLength(0);
  });

  it("should color confetti from the theme when variant is confetti", () => {
    controllableAnimate();
    const { container, rerender } = render(
      <Host trigger={0} variant="confetti" count={4} />
    );
    rerender(<Host trigger={1} variant="confetti" count={4} />);
    const list = [...pieces(container)] as HTMLElement[];
    expect(list).toHaveLength(4);
    const css = list.map((piece) => piece.style.cssText).join(" ");
    for (const color of ["--primary", "--chart-1", "--chart-2", "--chart-4"]) {
      expect(css).toContain(color);
    }
    expect(css).not.toContain("#f5c542");
  });

  it("should travel within the spread when spread is set", () => {
    vi.spyOn(Math, "random").mockReturnValue(1);
    const { animations } = controllableAnimate();
    const spy = vi.mocked(Element.prototype.animate);
    const { rerender } = render(<Host trigger={0} count={1} spread={100} />);
    rerender(<Host trigger={1} count={1} spread={100} />);
    expect(animations).toHaveLength(1);
    const keyframes = spy.mock.calls[0][0] as Keyframe[];
    const match = /translate\(([-\d.e]+)px, ([-\d.e]+)px\)/.exec(
      String(keyframes[1].transform)
    );
    expect(match).not.toBeNull();
    const distance = Math.hypot(Number(match?.[1]), Number(match?.[2]));
    // Math.random() = 1 gives the farthest throw: spread * 1.2.
    expect(distance).toBeCloseTo(120, 5);
  });

  it("should fly no pieces when reduced motion is on", () => {
    stubReducedMotion();
    const spy = vi.spyOn(Element.prototype, "animate");
    const { container, rerender } = render(<Host trigger={0} />);
    rerender(<Host trigger={1} />);
    expect(pieces(container)).toHaveLength(0);
    expect(spy).not.toHaveBeenCalled();
  });

  it("should still fire when sound is null", () => {
    controllableAnimate();
    const { container, rerender } = render(
      <Host trigger={0} sound={null} count={3} />
    );
    rerender(<Host trigger={1} sound={null} count={3} />);
    expect(pieces(container)).toHaveLength(3);
  });
});
