"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";
import type { SoundName } from "@/registry/coinop/lib/coinop";
import {
  animate,
  DURATION,
  EASE_OUT,
  EASE_SETTLE,
} from "@/registry/game-feel/lib/game-feel";

export interface SuccessCheckProps extends Omit<
  React.SVGAttributes<SVGSVGElement>,
  "children"
> {
  /** Draws the check when it turns true. The first render never plays. */
  show: boolean;
  /** Size in pixels. Default 24. */
  size?: number;
  /** Accessible name. Default "Done". */
  label?: string;
  /** A Coin-Op sound for the moment it lands. Default "chime". Pass null for none. */
  sound?: SoundName | null;
}

const RING = 2 * Math.PI * 10;
const TICK = 14;

/**
 * SuccessCheck: a check mark that draws itself and lands with a small settle.
 *
 * The ring draws first, then the tick, then the whole mark settles from 96%.
 * It uses `currentColor`, so color it with a text class. Under reduced motion
 * it fades in, already drawn.
 */
export const SuccessCheck = ({
  show,
  size = 24,
  label = "Done",
  sound = "chime",
  className,
  ...props
}: SuccessCheckProps) => {
  const reduced = usePrefersReducedMotion();
  const svg = React.useRef<SVGSVGElement>(null);
  const ring = React.useRef<SVGCircleElement>(null);
  const tick = React.useRef<SVGPathElement>(null);
  const first = React.useRef(true);
  const options = React.useRef({ reduced, sound });
  options.current = { reduced, sound };

  React.useEffect(() => {
    const wasFirst = first.current;
    first.current = false;
    if (!show || wasFirst || !svg.current || !ring.current || !tick.current) {
      return;
    }
    const latest = options.current;
    if (latest.sound) {
      play(latest.sound);
    }
    if (latest.reduced) {
      animate(svg.current, [{ opacity: 0 }, { opacity: 1 }], {
        duration: DURATION.fade,
      });
      return;
    }
    animate(
      ring.current,
      [{ strokeDashoffset: RING }, { strokeDashoffset: 0 }],
      {
        duration: 220,
        easing: EASE_OUT,
      }
    );
    animate(
      tick.current,
      [
        { strokeDashoffset: TICK },
        { strokeDashoffset: TICK },
        { strokeDashoffset: 0 },
      ],
      {
        duration: 320,
        easing: EASE_OUT,
      }
    );
    animate(
      svg.current,
      [{ transform: "scale(0.96)" }, { transform: "scale(1)" }],
      {
        delay: 200,
        duration: DURATION.settle,
        easing: EASE_SETTLE,
        fill: "backwards",
      }
    );
  }, [show]);

  return (
    <svg
      ref={svg}
      role="img"
      aria-label={label}
      aria-hidden={show ? undefined : true}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", !show && "invisible", className)}
      {...props}
    >
      <circle
        ref={ring}
        cx="12"
        cy="12"
        r="10"
        strokeDasharray={RING}
        transform="rotate(-90 12 12)"
      />
      <path ref={tick} d="m7.5 12.5 3 3 6-6.5" strokeDasharray={TICK} />
    </svg>
  );
};
