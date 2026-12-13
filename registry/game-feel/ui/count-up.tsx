"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";
import type { SoundName } from "@/registry/coinop/lib/coinop";
import { DURATION } from "@/registry/game-feel/lib/game-feel";

export interface CountUpProps extends Omit<
  React.HTMLAttributes<HTMLSpanElement>,
  "children"
> {
  /** The number to show. Changing it rolls the display to the new value. */
  value: number;
  /** How long the roll takes, in ms. Default 600. */
  duration?: number;
  /** Turns the number into text. Default: the browser's number format. */
  format?: (value: number) => string;
  /** A Coin-Op sound ticked while the number rolls, at most every 60ms. */
  tickSound?: SoundName;
  /** Rolls up from zero on first render. Default false: the first value shows at once. */
  fromZero?: boolean;
}

const defaultFormat = (value: number) => Math.round(value).toLocaleString();
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/**
 * CountUp: a number that rolls to its new value, like a score counter.
 *
 * Digits use tabular figures so the width does not jitter while they roll.
 * Screen readers get only the final value, once, from a hidden copy; the
 * rolling digits are hidden from them. Under reduced motion the number jumps.
 */
export const CountUp = ({
  value,
  duration = DURATION.roll,
  format = defaultFormat,
  tickSound,
  fromZero = false,
  className,
  ...props
}: CountUpProps) => {
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = React.useState(fromZero ? 0 : value);
  const shownRef = React.useRef(shown);
  shownRef.current = shown;

  React.useEffect(() => {
    const start = shownRef.current;
    if (reduced || start === value) {
      setShown(value);
      return;
    }
    let frame = 0;
    let lastTick = 0;
    const began = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / duration);
      setShown(start + (value - start) * easeOutCubic(t));
      if (tickSound && now - lastTick > 60 && t < 1) {
        lastTick = now;
        play(tickSound, { volume: 0.5 });
      }
      if (t < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, reduced, tickSound]);

  return (
    <span className={cn("tabular-nums", className)} {...props}>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
};
