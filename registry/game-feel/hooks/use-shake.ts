"use client";

import * as React from "react";

import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";
import type { SoundName } from "@/registry/coinop/lib/coinop";
import {
  animate,
  DURATION,
  EASE_OUT,
  reducedMotion,
} from "@/registry/game-feel/lib/game-feel";

export interface UseShakeOptions {
  /** A Coin-Op sound for the error. Default "deny". Pass null for none. */
  sound?: SoundName | null;
  /** How far the shake travels, in pixels. Default 6. */
  distance?: number;
}

/**
 * useShake: the "no" head-shake for a field or a whole form.
 *
 * Returns `[ref, shake]`. Call `shake()` when validation fails. The element
 * moves side to side, a little less each time, and stops where it started.
 * Under reduced motion it does not move: it dims for a moment instead, so the
 * error still has a beat. Pair it with a visible message and `aria-invalid`;
 * the shake is never the only signal.
 *
 * ```tsx
 * const [ref, shake] = useShake<HTMLFormElement>();
 * <form ref={ref} onSubmit={(e) => { if (!valid) { e.preventDefault(); shake(); } }} />
 * ```
 */
export const useShake = <T extends HTMLElement>({
  sound = "deny",
  distance = 6,
}: UseShakeOptions = {}) => {
  usePrefersReducedMotion();
  const ref = React.useRef<T>(null);
  const options = React.useRef({ distance, sound });
  options.current = { distance, sound };

  const shake = React.useCallback(() => {
    const element = ref.current;
    if (options.current.sound) {
      play(options.current.sound);
    }
    if (!element) {
      return;
    }
    if (reducedMotion()) {
      animate(element, [{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }], {
        duration: DURATION.fade * 2,
        easing: EASE_OUT,
      });
      return;
    }
    const d = options.current.distance;
    animate(
      element,
      [0, -d, d * 0.8, -d * 0.5, d * 0.25, 0].map((x) => ({
        transform: `translateX(${x}px)`,
      })),
      { duration: DURATION.shake, easing: EASE_OUT }
    );
  }, []);

  return [ref, shake] as const;
};
