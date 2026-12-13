/**
 * Game feel: shared timing for every recipe.
 *
 * One place for durations and curves, so a press, a pop and a reward all
 * feel like they come from the same machine. Values follow the timing table
 * in the game-feel skill (`references/timing.md`).
 */

/** Strong ease-out: starts fast, so the reaction feels instant. */
export const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
/** For things that move across the screen and stop. */
export const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
/** A small overshoot for settles and pops. Keep it on small elements. */
export const EASE_SETTLE = "cubic-bezier(0.34, 1.56, 0.64, 1)";

/** Durations in milliseconds. Nothing a person starts runs past 300ms, except rewards. */
export const DURATION = {
  /** The reduced-motion stand-in for any of the others. */
  fade: 150,
  /** A value changed: pop, tick, swap. */
  pop: 220,
  /** Press down: the interface heard you. */
  press: 100,
  /** Release and spring back. */
  release: 240,
  /** A reward: burst, confetti, coins. The only long one. */
  reward: 800,
  /** A number rolling to its new value. */
  roll: 600,
  /** A result lands: check mark, badge, stamp. */
  settle: 300,
  /** Something went wrong: the shake. */
  shake: 320,
} as const;

/** How far a press squashes. Keep it between 0.95 and 0.98. */
export const PRESS_SCALE = 0.97;

const REDUCE = "(prefers-reduced-motion: reduce)";

/** Reads the reduced-motion setting at the moment of the event. Safe on the server. */
export const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia(REDUCE).matches;

/**
 * Runs a Web Animations API animation and cancels the previous one on the
 * same element first, so rapid presses retarget instead of stacking.
 */
const running = new WeakMap<Element, Animation>();

export const animate = (
  element: Element,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions
) => {
  if (typeof element.animate !== "function") {
    return null;
  }
  running.get(element)?.cancel();
  const animation = element.animate(keyframes, options);
  running.set(element, animation);
  animation.addEventListener("finish", () => {
    if (running.get(element) === animation) {
      running.delete(element);
    }
  });
  return animation;
};
