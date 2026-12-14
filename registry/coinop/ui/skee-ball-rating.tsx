"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * SkeeBallRating: a 1 to N rating you give by rolling a ball up a skee-ball
 * lane into a numbered ring.
 *
 * Underneath is a real radio group: one native radio per ring, so the arrow
 * keys, form posts, `required` and labels behave natively. Tap a ring to roll
 * the ball into it, or flick the ball up the lane and aim with where you let
 * go. Number keys pick a ring straight away.
 */

export type SkeeBallRatingStatus = "idle" | "success" | "error";

export interface SkeeBallRatingProps {
  /** Number of rings. Between 3 and 7. */
  max?: number;
  /** Controlled value. `null` means no rating yet. */
  value?: number | null;
  /** Initial value when uncontrolled. */
  defaultValue?: number | null;
  /** Called with the new rating on every change. */
  onValueChange?: (value: number) => void;
  /** Set to "success" or "error" after you have checked the answer. */
  status?: SkeeBallRatingStatus;
  disabled?: boolean;
  /** A rating must be picked before the form submits. */
  required?: boolean;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Posts the rating with a form. */
  name?: string;
  /** Goes on the first radio, so a `<label htmlFor>` works. */
  id?: string;
  className?: string;
  /** Accessible name of the radio group. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Accessible name of each ring. */
  getRingLabel?: (value: number, max: number) => string;
}

/** Pointer travel up the lane that counts as a flick. */
const FLICK_PX = 28;
const ROLL_MS = 720;

const clampMax = (max: number) => Math.min(7, Math.max(3, Math.round(max)));

const defaultRingLabel = (value: number, max: number) =>
  `${value} out of ${max}`;

/**
 * Screen pixels per CSS pixel, from any CSS zoom or scale on an ancestor.
 * Bounding rects are in screen pixels, translates in CSS pixels.
 */
const zoomOf = (el: HTMLElement | null) => {
  if (!el?.offsetWidth) {
    return 1;
  }
  return el.getBoundingClientRect().width / el.offsetWidth || 1;
};

/** Lift each ring a little more the closer it sits to the middle. */
const ringLift = (index: number, count: number) => {
  const middle = (count - 1) / 2;
  const distance = Math.abs(index - middle) / Math.max(middle, 1);
  return Math.round((1 - distance * distance) * 12);
};

export const SkeeBallRating = ({
  max: maxProp = 5,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  status = "idle",
  disabled = false,
  required = false,
  muted = false,
  name,
  id,
  className,
  "aria-label": ariaLabel = "Rating",
  "aria-labelledby": ariaLabelledby,
  getRingLabel = defaultRingLabel,
}: SkeeBallRatingProps) => {
  const max = clampMax(maxProp);
  const reduced = usePrefersReducedMotion();
  const uid = React.useId();
  const groupName = name ?? `${uid}-rating`;

  const [internal, setInternal] = React.useState<number | null>(defaultValue);
  const value = valueProp === undefined ? internal : valueProp;

  /** While a ball is moving, the resting ball stays where it was. */
  const [moving, setMoving] = React.useState<{ from: number | null } | null>(
    null
  );
  const shown = moving ? moving.from : value;
  const [announce, setAnnounce] = React.useState("");

  const live = React.useRef({ disabled, muted, reduced, value });
  React.useLayoutEffect(() => {
    live.current = { disabled, muted, reduced, value };
  });

  const cabinetRef = React.useRef<HTMLDivElement>(null);
  const laneRef = React.useRef<HTMLDivElement>(null);
  const ballRef = React.useRef<HTMLSpanElement>(null);
  const holeRefs = React.useRef<(HTMLSpanElement | null)[]>([]);
  const animation = React.useRef<Animation | null>(null);
  const drag = React.useRef<{
    id: number;
    x: number;
    y: number;
    dx: number;
    dy: number;
  } | null>(null);

  const sound = React.useCallback(
    (
      soundName: Parameters<typeof play>[0],
      options?: Parameters<typeof play>[1]
    ) => {
      if (!live.current.muted) {
        play(soundName, options);
      }
    },
    []
  );

  React.useEffect(() => () => animation.current?.cancel(), []);

  const setBallOffset = (dx: number, dy: number) => {
    if (ballRef.current) {
      ballRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  };

  /** A new ball comes back up the return, with a short fade. */
  const returnBall = React.useCallback(() => {
    const ball = ballRef.current;
    if (!ball) {
      return;
    }
    ball.style.transform = "";
    ball.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 160,
      easing: "ease-out",
    });
  }, []);

  const land = React.useCallback(
    (next: number) => {
      animation.current = null;
      setMoving(null);
      setAnnounce(`Rated ${getRingLabel(next, max)}`);
      sound("ringDrop", { pitch: 0.9 + next * 0.04 });
      const hole = holeRefs.current[next - 1];
      if (hole && !live.current.reduced) {
        hole.animate(
          [
            { transform: "scale(1)" },
            { transform: "scale(0.92)" },
            { transform: "scale(1)" },
          ],
          { duration: 200, easing: "ease-out" }
        );
      }
    },
    [getRingLabel, max, sound]
  );

  /** Roll the ball from where it is now into ring `next`. */
  const roll = React.useCallback(
    (next: number, from?: { dx: number; dy: number }) => {
      const start = from ?? { dx: 0, dy: 0 };
      const ball = ballRef.current;
      const hole = holeRefs.current[next - 1];
      animation.current?.cancel();
      if (!ball || !hole || live.current.reduced) {
        if (ball) {
          ball.style.transform = "";
        }
        land(next);
        return;
      }
      ball.style.transform = "";
      const home = ball.getBoundingClientRect();
      const target = hole.getBoundingClientRect();
      const k = zoomOf(laneRef.current);
      const tx =
        (target.left + target.width / 2 - (home.left + home.width / 2)) / k;
      const ty =
        (target.top + target.height / 2 - (home.top + home.height / 2)) / k;
      const at = (t: number, lift = 0) =>
        `translate(${start.dx + (tx - start.dx) * t}px, ${
          start.dy + (ty - start.dy) * t - lift
        }px)`;

      setMoving((prev) => prev ?? { from: live.current.value });
      sound("ballRoll");
      const run = ball.animate(
        [
          { opacity: 1, transform: `${at(0)} scale(1)` },
          // Up the lane, shrinking as it travels away.
          {
            easing: "ease-in",
            offset: 0.55,
            opacity: 1,
            transform: `${at(0.62)} scale(0.82)`,
          },
          // The ramp throws it up a little.
          {
            easing: "ease-in",
            offset: 0.78,
            opacity: 1,
            transform: `${at(0.86, 18)} scale(0.74)`,
          },
          { offset: 0.94, opacity: 1, transform: `${at(1)} scale(0.7)` },
          { opacity: 0, transform: `${at(1)} scale(0.6)` },
        ],
        { duration: ROLL_MS, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
      );
      animation.current = run;
      run.onfinish = () => {
        if (animation.current === run) {
          land(next);
          returnBall();
        }
      };
      run.addEventListener("cancel", () => {
        if (animation.current === run) {
          animation.current = null;
          setMoving(null);
        }
      });
    },
    [land, returnBall, sound]
  );

  const pick = React.useCallback(
    (next: number, from?: { dx: number; dy: number }) => {
      if (live.current.disabled) {
        return;
      }
      if (next !== live.current.value) {
        setInternal(next);
        onValueChange?.(next);
      }
      roll(next, from);
    },
    [onValueChange, roll]
  );

  // Outcome feedback, once per status change.
  const lastStatus = React.useRef(status);
  React.useEffect(() => {
    if (status === lastStatus.current) {
      return;
    }
    lastStatus.current = status;
    if (status === "success") {
      sound("chime");
    } else if (status === "error") {
      sound("deny");
      if (!live.current.reduced) {
        cabinetRef.current?.animate(
          [
            { transform: "translateX(0)" },
            { transform: "translateX(-6px)" },
            { transform: "translateX(5px)" },
            { transform: "translateX(-3px)" },
            { transform: "translateX(0)" },
          ],
          { duration: 280, easing: "ease-out" }
        );
      }
    }
  }, [status, sound]);

  // ---- Flick the ball up the lane --------------------------------------

  const handlePointerDown = (event: React.PointerEvent<HTMLSpanElement>) => {
    if (disabled || event.button !== 0) {
      return;
    }
    animation.current?.cancel();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      dx: 0,
      dy: 0,
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLSpanElement>) => {
    const { current } = drag;
    if (!current || current.id !== event.pointerId) {
      return;
    }
    // The ball follows the finger a short way, mostly up the lane.
    const k = zoomOf(laneRef.current);
    current.dx = Math.max(-40, Math.min(40, (event.clientX - current.x) / k));
    current.dy = Math.max(-48, Math.min(8, (event.clientY - current.y) / k));
    setBallOffset(current.dx, current.dy);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLSpanElement>) => {
    const { current } = drag;
    if (!current || current.id !== event.pointerId) {
      return;
    }
    drag.current = null;
    const travel = current.y - event.clientY;
    const lane = laneRef.current?.getBoundingClientRect();
    if (event.type === "pointerup" && travel >= FLICK_PX && lane) {
      // Aim with the release point across the lane.
      const across = (event.clientX - lane.left) / lane.width;
      const ring = Math.min(max, Math.max(1, Math.floor(across * max) + 1));
      pick(ring, { dx: current.dx, dy: current.dy });
      return;
    }
    const ball = ballRef.current;
    if (ball && (current.dx || current.dy) && !live.current.reduced) {
      ball.animate(
        [
          { transform: `translate(${current.dx}px, ${current.dy}px)` },
          { transform: "translate(0, 0)" },
        ],
        { duration: 180, easing: "ease-out" }
      );
    }
    setBallOffset(0, 0);
  };

  // ---- Keyboard ---------------------------------------------------------

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const digit = Number(event.key);
    if (/^\d$/.test(event.key) && digit >= 1 && digit <= max) {
      event.preventDefault();
      pick(digit);
      const input = event.currentTarget.querySelector<HTMLInputElement>(
        `input[value="${digit}"]`
      );
      input?.focus();
    }
  };

  const rings = Array.from({ length: max }, (_, i) => i + 1);
  const hintId = `${uid}-hint`;

  return (
    <div
      ref={cabinetRef}
      data-slot="skee-ball-rating"
      data-status={status}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "relative inline-flex w-72 max-w-full flex-col gap-3 rounded-2xl border bg-card p-4 text-card-foreground shadow-sm transition-[border-color,box-shadow] duration-200 select-none data-[disabled]:opacity-50 sm:p-5",
        status === "success" &&
          "border-emerald-500 shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-emerald-500)_25%,transparent)]",
        status === "error" &&
          "border-destructive shadow-[0_0_0_3px_color-mix(in_oklab,var(--destructive)_25%,transparent)]",
        className
      )}
    >
      <div
        role="radiogroup"
        aria-label={ariaLabelledby ? undefined : ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-describedby={hintId}
        aria-required={required || undefined}
        aria-invalid={status === "error" || undefined}
        aria-disabled={disabled || undefined}
        onKeyDown={handleKeyDown}
        className="flex items-end justify-between gap-1 rounded-xl border bg-muted/60 px-2 pt-3 pb-2"
      >
        {rings.map((ring, index) => {
          const checked = value === ring;
          const resting = shown === ring;
          return (
            <label
              key={ring}
              data-checked={checked ? "" : undefined}
              style={{ marginBottom: ringLift(index, max) }}
              className={cn(
                "group relative flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-lg p-0.5 outline-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-card",
                disabled ? "cursor-not-allowed" : "cursor-pointer"
              )}
            >
              <input
                type="radio"
                id={index === 0 ? id : undefined}
                name={groupName}
                value={ring}
                checked={checked}
                required={required}
                disabled={disabled}
                aria-label={getRingLabel(ring, max)}
                onChange={() => pick(ring)}
                className="peer sr-only"
              />
              <span
                ref={(el) => {
                  holeRefs.current[index] = el;
                }}
                aria-hidden="true"
                className="relative grid size-10 place-items-center rounded-full border-2 border-border bg-background shadow-[inset_0_2px_4px_color-mix(in_oklab,var(--foreground)_18%,transparent)] transition-[border-color] duration-150 group-hover:border-muted-foreground/50 group-data-[checked]:border-primary"
              >
                <span className="size-5 rounded-full bg-muted shadow-[inset_0_1px_3px_color-mix(in_oklab,var(--foreground)_30%,transparent)]" />
                <span
                  data-show={resting ? "" : undefined}
                  className="absolute size-6 rounded-full bg-[radial-gradient(circle_at_35%_30%,var(--muted-foreground),var(--foreground))] opacity-0 transition-opacity duration-150 data-[show]:opacity-100"
                />
              </span>
              <span
                aria-hidden="true"
                className="font-mono text-xs font-medium text-muted-foreground tabular-nums group-data-[checked]:text-foreground"
              >
                {ring}
              </span>
            </label>
          );
        })}
      </div>

      {/* The lane. Decoration and a flick target; the radios above are the control. */}
      <div
        ref={laneRef}
        aria-hidden="true"
        className="relative h-36 rounded-xl border bg-muted/30"
      >
        <span className="absolute inset-y-0 left-1/2 w-[62%] -translate-x-1/2 border-x border-dashed border-border [clip-path:polygon(18%_0,82%_0,100%_100%,0_100%)]" />
        <span className="absolute inset-x-6 top-8 h-px bg-border" />
        <span className="absolute inset-x-8 top-9 h-px bg-border/60" />
        <span
          ref={ballRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={cn(
            "absolute bottom-2 left-1/2 -ml-5.5 size-11 touch-none rounded-full p-1.5",
            disabled
              ? "cursor-not-allowed"
              : "cursor-grab active:cursor-grabbing"
          )}
        >
          <span className="block size-full rounded-full bg-[radial-gradient(circle_at_35%_30%,var(--muted-foreground),var(--foreground))] shadow-[0_2px_3px_color-mix(in_oklab,var(--foreground)_25%,transparent)]" />
        </span>
      </div>

      <p id={hintId} className="text-xs text-muted-foreground">
        Tap a ring, or flick the ball up the lane.
      </p>
      <span aria-live="polite" className="sr-only">
        {announce}
      </span>
    </div>
  );
};
