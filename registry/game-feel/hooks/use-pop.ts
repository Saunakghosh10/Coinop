"use client";

import * as React from "react";

import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";
import type { SoundName } from "@/registry/coinop/lib/coinop";
import {
  animate,
  DURATION,
  EASE_SETTLE,
  reducedMotion,
} from "@/registry/game-feel/lib/game-feel";

export interface UsePopOptions {
  /** A Coin-Op sound to play with each pop. Leave it out for none. */
  sound?: SoundName;
  /** Peak scale of the pop. Default 1.12; keep it under 1.2 and on small elements. */
  scale?: number;
}

/**
 * usePop: a small pop whenever a value changes, for counters, badges and totals.
 *
 * Returns a ref. The first render never pops, so a page that loads with a
 * value stays still. Under reduced motion the element fades up from half
 * opacity instead of growing.
 *
 * ```tsx
 * const ref = usePop<HTMLSpanElement>(count);
 * return <span ref={ref}>{count}</span>;
 * ```
 */
export const usePop = <T extends HTMLElement>(
  value: unknown,
  { sound, scale = 1.12 }: UsePopOptions = {}
) => {
  usePrefersReducedMotion();
  const ref = React.useRef<T>(null);
  // Compares with the last value instead of a "first run" flag, so StrictMode's
  // second mount effect does not count as a change.
  const previous = React.useRef(value);
  const options = React.useRef({ scale, sound });
  options.current = { scale, sound };

  React.useEffect(() => {
    if (Object.is(previous.current, value)) {
      return;
    }
    previous.current = value;
    const element = ref.current;
    if (options.current.sound) {
      play(options.current.sound);
    }
    if (!element) {
      return;
    }
    if (reducedMotion()) {
      animate(element, [{ opacity: 0.5 }, { opacity: 1 }], {
        duration: DURATION.fade,
      });
      return;
    }
    const peak = Math.min(1.2, options.current.scale);
    animate(
      element,
      [
        { transform: "scale(1)" },
        { offset: 0.35, transform: `scale(${peak})` },
        { transform: "scale(1)" },
      ],
      { duration: DURATION.pop, easing: EASE_SETTLE }
    );
  }, [value]);

  return ref;
};
