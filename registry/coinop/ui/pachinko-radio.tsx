"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * PachinkoRadio: a radio group where a ball drops through a field of pegs and
 * lands in the slot you picked.
 *
 * Every slot is a real native radio, so the arrow keys, form posts,
 * `required` and labels behave natively. The ball is the feedback: pick a
 * slot by tap, click or keyboard and the ball falls from the top, clicking
 * off the pegs on its way down.
 */

export type PachinkoRadioStatus = "idle" | "success" | "error";

export interface PachinkoRadioOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface PachinkoRadioProps {
  /** Two to six slots. Keep labels short: one or two words. */
  options: PachinkoRadioOption[];
  /** Controlled value. `null` means nothing picked. */
  value?: string | null;
  /** Initial value when uncontrolled. */
  defaultValue?: string | null;
  /** Called with the picked option's value. */
  onValueChange?: (value: string) => void;
  /** Set to "success" or "error" after you have checked the answer. */
  status?: PachinkoRadioStatus;
  disabled?: boolean;
  /** An option must be picked before the form submits. */
  required?: boolean;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Posts the value with a form. */
  name?: string;
  /** Goes on the first radio, so a `<label htmlFor>` works. */
  id?: string;
  className?: string;
  /** Accessible name of the radio group. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

const ROWS = 6;
/** Pegs fill the board from 8% to 80% of its height. */
const PEG_TOP = 8;
const PEG_SPAN = 72;
const ROW_MS = 120;

const rowY = (row: number) => PEG_TOP + (row * PEG_SPAN) / (ROWS - 1);

/**
 * Peg positions in percent. Even rows sit between slots, odd rows over slot
 * centres, the classic staggered field. Pure, so server and client agree.
 */
const pegsFor = (slots: number) => {
  const pegs: { x: number; y: number; key: string }[] = [];
  for (let row = 0; row < ROWS; row += 1) {
    const offset = row % 2 === 0 ? 0 : 0.5;
    const count = row % 2 === 0 ? slots + 1 : slots;
    for (let i = 0; i < count; i += 1) {
      const x = ((i + offset) / slots) * 100;
      if (x > 2 && x < 98) {
        pegs.push({ key: `${row}-${i}`, x, y: rowY(row) });
      }
    }
  }
  return pegs;
};

/**
 * The ball's path as fractions of the board: it starts over the middle and
 * drifts to the target slot, nudged left or right at every row as if a peg
 * knocked it. Deterministic per target so it never looks random-per-render.
 */
const pathTo = (target: number, slots: number) => {
  const start = 0.5;
  const end = (target + 0.5) / slots;
  const nudge = 0.32 / slots;
  const points = [{ x: start, y: 0 }];
  for (let row = 0; row < ROWS; row += 1) {
    const t = (row + 1) / (ROWS + 1);
    const side = (row + target) % 2 === 0 ? 1 : -1;
    const drift = start + (end - start) * t * t * (3 - 2 * t);
    points.push({
      x: Math.min(0.97, Math.max(0.03, drift + side * nudge)),
      // Just above the peg it bounces off.
      y: (rowY(row) - 3) / 100,
    });
  }
  points.push({ x: end, y: 0.92 });
  return points;
};

export const PachinkoRadio = ({
  options,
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
  "aria-label": ariaLabel = "Options",
  "aria-labelledby": ariaLabelledby,
}: PachinkoRadioProps) => {
  const slots = Math.max(1, options.length);
  const reduced = usePrefersReducedMotion();
  const uid = React.useId();
  const groupName = name ?? `${uid}-pachinko`;

  const [internal, setInternal] = React.useState<string | null>(defaultValue);
  const value = valueProp === undefined ? internal : valueProp;

  /** While a ball is moving, the resting ball stays where it was. */
  const [moving, setMoving] = React.useState<{ from: string | null } | null>(
    null
  );
  const shown = moving ? moving.from : value;
  const [announce, setAnnounce] = React.useState("");

  const live = React.useRef({ disabled, muted, options, reduced, value });
  React.useLayoutEffect(() => {
    live.current = { disabled, muted, options, reduced, value };
  });

  const cabinetRef = React.useRef<HTMLDivElement>(null);
  const boardRef = React.useRef<HTMLDivElement>(null);
  const ballRef = React.useRef<HTMLSpanElement>(null);
  const slotRefs = React.useRef<(HTMLLabelElement | null)[]>([]);
  const animation = React.useRef<Animation | null>(null);
  const timers = React.useRef<number[]>([]);

  const pegs = React.useMemo(() => pegsFor(slots), [slots]);

  const sound = React.useCallback(
    (
      soundName: Parameters<typeof play>[0],
      playOptions?: Parameters<typeof play>[1]
    ) => {
      if (!live.current.muted) {
        play(soundName, playOptions);
      }
    },
    []
  );

  const clearTimers = React.useCallback(() => {
    for (const timer of timers.current) {
      window.clearTimeout(timer);
    }
    timers.current = [];
  }, []);

  React.useEffect(
    () => () => {
      animation.current?.cancel();
      clearTimers();
    },
    [clearTimers]
  );

  const land = React.useCallback(
    (index: number) => {
      const option = live.current.options[index];
      animation.current = null;
      setMoving(null);
      if (!option) {
        return;
      }
      setAnnounce(`Landed on ${option.label}`);
      sound("ballStop");
      const slot = slotRefs.current[index];
      if (slot && !live.current.reduced) {
        slot.animate(
          [
            { transform: "translateY(0)" },
            { transform: "translateY(2px)" },
            { transform: "translateY(0)" },
          ],
          { duration: 180, easing: "ease-out" }
        );
      }
    },
    [sound]
  );

  /** Drop a ball from the top into slot `index`. */
  const drop = React.useCallback(
    (index: number) => {
      const ball = ballRef.current;
      const board = boardRef.current;
      animation.current?.cancel();
      clearTimers();
      if (!ball || !board || live.current.reduced) {
        land(index);
        return;
      }
      // Layout size, not the bounding rect: under a CSS zoom or scale the
      // rect is scaled too, and the translate below would overshoot.
      const { offsetWidth: width, offsetHeight: height } = board;
      const points = pathTo(index, slots);
      const last = points.length - 1;
      const frames: Keyframe[] = points.map((point, i) => ({
        // Gravity between pegs: each hop starts slow and speeds up.
        easing: i === 0 ? "ease-in" : "cubic-bezier(0.3, 0, 0.7, 1)",
        offset: i / last,
        opacity: 1,
        transform: `translate(${point.x * width}px, ${point.y * height}px)`,
      }));
      frames[0] = { ...frames[0], opacity: 0 };
      frames.splice(1, 0, {
        offset: 0.04,
        opacity: 1,
        transform: `translate(${points[0].x * width}px, ${
          points[0].y * height + 4
        }px)`,
      });

      setMoving((prev) => prev ?? { from: live.current.value });
      sound("whoosh", { volume: 0.4 });
      const duration = ROW_MS * (ROWS + 1);
      for (let row = 1; row <= ROWS; row += 1) {
        timers.current.push(
          window.setTimeout(
            () => sound("pegHit", { pitch: 0.85 + ((row * 7) % 5) * 0.08 }),
            (row / last) * duration
          )
        );
      }
      const run = ball.animate(frames, { duration, fill: "forwards" });
      animation.current = run;
      run.onfinish = () => {
        if (animation.current === run) {
          run.cancel();
          land(index);
        }
      };
      run.addEventListener("cancel", () => {
        if (animation.current === run) {
          animation.current = null;
          setMoving(null);
        }
      });
    },
    [clearTimers, land, slots, sound]
  );

  const pick = React.useCallback(
    (index: number) => {
      const option = live.current.options[index];
      if (live.current.disabled || !option || option.disabled) {
        return;
      }
      if (option.value !== live.current.value) {
        setInternal(option.value);
        onValueChange?.(option.value);
      }
      drop(index);
    },
    [drop, onValueChange]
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

  return (
    <div
      ref={cabinetRef}
      data-slot="pachinko-radio"
      data-status={status}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "relative inline-flex w-80 max-w-full flex-col gap-0 overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-sm transition-[border-color,box-shadow] duration-200 select-none data-[disabled]:opacity-50",
        status === "success" &&
          "border-emerald-500 shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-emerald-500)_25%,transparent)]",
        status === "error" &&
          "border-destructive shadow-[0_0_0_3px_color-mix(in_oklab,var(--destructive)_25%,transparent)]",
        className
      )}
    >
      {/* The peg field. Decoration only; the radios below are the control. */}
      <div
        ref={boardRef}
        aria-hidden="true"
        className="relative h-44 border-b bg-muted/40"
      >
        <span className="absolute top-0 left-1/2 h-2 w-8 -translate-x-1/2 rounded-b-md border border-t-0 bg-background" />
        {pegs.map((peg) => (
          <span
            key={peg.key}
            style={{ left: `${peg.x}%`, top: `${peg.y}%` }}
            className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-foreground/60"
          />
        ))}
        <span
          ref={ballRef}
          className="pointer-events-none absolute top-0 left-0 -mt-1.5 -ml-1.5 size-3 rounded-full bg-[radial-gradient(circle_at_35%_30%,var(--background),var(--muted-foreground)_55%,var(--foreground))] opacity-0"
        />
      </div>

      <div
        role="radiogroup"
        aria-label={ariaLabelledby ? undefined : ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-required={required || undefined}
        aria-invalid={status === "error" || undefined}
        aria-disabled={disabled || undefined}
        className="grid divide-x"
        style={{ gridTemplateColumns: `repeat(${slots}, minmax(0, 1fr))` }}
      >
        {options.map((option, index) => {
          const checked = value === option.value;
          const resting = shown === option.value;
          const off = disabled || option.disabled;
          return (
            <label
              key={option.value}
              ref={(el) => {
                slotRefs.current[index] = el;
              }}
              data-checked={checked ? "" : undefined}
              data-disabled={off ? "" : undefined}
              className={cn(
                "group relative flex min-h-16 min-w-11 flex-col items-center justify-end gap-1.5 px-1 pt-2 pb-2.5 text-center outline-none transition-colors duration-150 has-[:focus-visible]:z-10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-inset data-[checked]:bg-primary/10 data-[disabled]:opacity-50",
                off ? "cursor-not-allowed" : "cursor-pointer hover:bg-muted/60"
              )}
            >
              <input
                type="radio"
                id={index === 0 ? id : undefined}
                name={groupName}
                value={option.value}
                checked={checked}
                required={required}
                disabled={off}
                onChange={() => pick(index)}
                className="sr-only"
              />
              {/* The cup the ball lands in. */}
              <span
                aria-hidden="true"
                className="relative grid h-4 w-7 place-items-end justify-center rounded-b-full border-2 border-t-0 border-border transition-[border-color] duration-150 group-data-[checked]:border-primary"
              >
                <span
                  data-show={resting ? "" : undefined}
                  className="mb-0.5 size-3 rounded-full bg-[radial-gradient(circle_at_35%_30%,var(--background),var(--muted-foreground)_55%,var(--foreground))] opacity-0 transition-opacity duration-150 data-[show]:opacity-100"
                />
              </span>
              <span className="text-xs leading-tight font-medium text-muted-foreground group-data-[checked]:text-foreground">
                {option.label}
              </span>
            </label>
          );
        })}
      </div>

      <span aria-live="polite" className="sr-only">
        {announce}
      </span>
    </div>
  );
};
