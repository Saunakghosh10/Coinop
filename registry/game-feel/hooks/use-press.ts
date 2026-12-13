"use client";

import * as React from "react";

import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";
import type { SoundName } from "@/registry/coinop/lib/coinop";
import {
  animate,
  DURATION,
  EASE_OUT,
  EASE_SETTLE,
  PRESS_SCALE,
  reducedMotion,
} from "@/registry/game-feel/lib/game-feel";

export interface UsePressOptions {
  /** A Coin-Op sound to play on press. Leave it out for a silent press. */
  sound?: SoundName;
  /** How far the element squashes. Default 0.97, kept between 0.95 and 0.98. */
  scale?: number;
  /** Turns the effect off, for example while the element is disabled. */
  disabled?: boolean;
}

const PRESS_KEYS = new Set([" ", "Enter"]);

/**
 * usePress: press-down squash and a springy release for any element.
 *
 * Returns a ref callback. Pointer presses and Space/Enter both squash the
 * element to `scale`, and letting go springs it back with a small overshoot.
 * Under reduced motion the element does not move; only the sound plays.
 *
 * ```tsx
 * const press = usePress<HTMLButtonElement>({ sound: "padPress" });
 * return <button ref={press}>Save</button>;
 * ```
 */
export const usePress = <T extends HTMLElement>({
  sound,
  scale = PRESS_SCALE,
  disabled = false,
}: UsePressOptions = {}) => {
  // Starts listening for the first gesture, so the first press can already play sound.
  usePrefersReducedMotion();
  const options = React.useRef({ disabled, scale, sound });
  options.current = { disabled, scale, sound };
  const cleanup = React.useRef<(() => void) | null>(null);

  return React.useCallback((element: T | null) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!element) {
      return;
    }
    let down = false;
    const squash = Math.min(0.98, Math.max(0.95, options.current.scale));

    const press = () => {
      if (down || options.current.disabled) {
        return;
      }
      down = true;
      if (options.current.sound) {
        play(options.current.sound);
      }
      if (reducedMotion()) {
        return;
      }
      animate(element, [{ transform: `scale(${squash})` }], {
        duration: DURATION.press,
        easing: EASE_OUT,
        fill: "forwards",
      });
    };

    const release = () => {
      if (!down) {
        return;
      }
      down = false;
      if (reducedMotion()) {
        return;
      }
      animate(
        element,
        [{ transform: `scale(${squash})` }, { transform: "scale(1)" }],
        { duration: DURATION.release, easing: EASE_SETTLE }
      );
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (PRESS_KEYS.has(event.key) && !event.repeat) {
        press();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (PRESS_KEYS.has(event.key)) {
        release();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button === 0) {
        press();
      }
    };

    element.addEventListener("pointerdown", onPointerDown);
    element.addEventListener("pointerup", release);
    element.addEventListener("pointerleave", release);
    element.addEventListener("pointercancel", release);
    element.addEventListener("keydown", onKeyDown);
    element.addEventListener("keyup", onKeyUp);
    element.addEventListener("blur", release);

    cleanup.current = () => {
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("pointerup", release);
      element.removeEventListener("pointerleave", release);
      element.removeEventListener("pointercancel", release);
      element.removeEventListener("keydown", onKeyDown);
      element.removeEventListener("keyup", onKeyUp);
      element.removeEventListener("blur", release);
    };
  }, []);
};
