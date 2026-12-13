"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * DpadStepper: a number input played with an arcade D-pad.
 *
 * Up and down change the value by `step`, left and right by `bigStep`, and
 * the value shows on a seven-segment readout. Hold a direction to repeat.
 * Underneath is a real `<input type="number">` laid over the readout, so
 * typing, paste, autofill, labels and form posts behave natively.
 */

export interface DpadStepperProps {
  min?: number;
  max?: number;
  /** Up and down move by this much. Values snap to it. */
  step?: number;
  /** Left and right move by this much. Defaults to 10 steps. */
  bigStep?: number;
  /** Controlled value. */
  value?: number;
  /** Initial value when uncontrolled. Defaults to `min`, or 0 when 0 is in range. */
  defaultValue?: number;
  /** Called with the new value on every change. */
  onValueChange?: (value: number) => void;
  disabled?: boolean;
  /** Marks the value as wrong, for example after form validation. */
  invalid?: boolean;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Posts the value with a form. */
  name?: string;
  /** Goes on the number input, so a `<label htmlFor>` works. */
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
}

type Direction = "up" | "down" | "left" | "right";

/** Wait before a held direction starts repeating, then the repeat interval. */
const REPEAT_DELAY = 380;
const REPEAT_EVERY = 70;

/* Seven-segment layout: a b c d e f g, clockwise from the top, g in the middle. */
const SEGMENTS: Record<string, string> = {
  " ": "",
  "-": "g",
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
};

/** Segment polygons in a 20 × 36 cell. */
const SEGMENT_PATHS: Record<string, string> = {
  a: "M4 2h12l-2 3H6z",
  b: "M17 3l1 1v12l-1.5 1.5L15 16V6z",
  c: "M17 19.5l1-1V32l-1 1-2-3V21z",
  d: "M4 34h12l-2-3H6z",
  e: "M3 19.5l-1-1V32l1 1 2-3V21z",
  f: "M3 3L2 4v12l1.5 1.5L5 16V6z",
  g: "M4 18l2-1.5h8l2 1.5-2 1.5H6z",
};
const SEGMENT_KEYS = Object.keys(SEGMENT_PATHS);

const decimalsOf = (n: number) => {
  const text = String(n);
  const dot = text.indexOf(".");
  return dot === -1 ? 0 : text.length - dot - 1;
};

/** One readout cell: a character, plus whether its decimal point is lit. */
interface Cell {
  char: string;
  dot: boolean;
}

const toCells = (text: string, size: number): Cell[] => {
  const cells: Cell[] = [];
  for (const char of text) {
    const last = cells.at(-1);
    if (char === "." && last) {
      last.dot = true;
    } else if (char in SEGMENTS) {
      cells.push({ char, dot: false });
    }
  }
  while (cells.length < size) {
    cells.unshift({ char: " ", dot: false });
  }
  return cells.slice(-size);
};

const Digit = ({ cell }: { cell: Cell }) => {
  const lit = SEGMENTS[cell.char] ?? "";
  return (
    <svg aria-hidden="true" viewBox="0 0 22 36" className="h-9 w-[1.375rem]">
      {SEGMENT_KEYS.map((key) => (
        <path
          key={key}
          d={SEGMENT_PATHS[key]}
          className={cn(
            "transition-[fill] duration-100 motion-reduce:transition-none",
            lit.includes(key) ? "fill-amber-300" : "fill-amber-300/10"
          )}
        />
      ))}
      <circle
        cx="20.5"
        cy="33.5"
        r="1.5"
        className={cell.dot ? "fill-amber-300" : "fill-amber-300/10"}
      />
    </svg>
  );
};

const ARROW_PATH: Record<Direction, string> = {
  down: "M7 10l5 5 5-5",
  left: "M14 7l-5 5 5 5",
  right: "M10 7l5 5-5 5",
  up: "M7 14l5-5 5 5",
};

export const DpadStepper = ({
  min = 0,
  max = 100,
  step = 1,
  bigStep,
  value: valueProp,
  defaultValue,
  onValueChange,
  disabled = false,
  invalid = false,
  muted = false,
  name,
  id,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  "aria-describedby": ariaDescribedby,
}: DpadStepperProps) => {
  const reduced = usePrefersReducedMotion();
  const big = bigStep ?? step * 10;
  const decimals = Math.max(decimalsOf(step), decimalsOf(min));

  const clamp = React.useCallback(
    (n: number) => {
      const snapped = min + Math.round((n - min) / step) * step;
      const bounded = Math.min(max, Math.max(min, snapped));
      return Number(bounded.toFixed(decimals));
    },
    [min, max, step, decimals]
  );

  const [internal, setInternal] = React.useState(() =>
    clamp(defaultValue ?? (min <= 0 && max >= 0 ? 0 : min))
  );
  const value = valueProp === undefined ? internal : clamp(valueProp);
  /** What the person is typing, before it is confirmed. */
  const [draft, setDraft] = React.useState<string | null>(null);
  /** The value from before the person started typing, for Escape. */
  const draftStart = React.useRef(value);
  const [pressed, setPressed] = React.useState<Direction | null>(null);
  const [edge, setEdge] = React.useState<Direction | null>(null);
  const [announce, setAnnounce] = React.useState("");

  const valueRef = React.useRef(value);
  React.useEffect(() => {
    valueRef.current = value;
  }, [value]);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const edgeTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const format = React.useCallback(
    (n: number) => n.toFixed(decimals),
    [decimals]
  );
  const size = Math.max(
    format(min).replace(".", "").length,
    format(max).replace(".", "").length,
    1
  );

  const sound = React.useCallback(
    (soundName: Parameters<typeof play>[0], pitch?: number) => {
      if (!muted) {
        play(soundName, { pitch });
      }
    },
    [muted]
  );

  const commit = React.useCallback(
    (next: number) => {
      if (next === valueRef.current) {
        return;
      }
      valueRef.current = next;
      if (valueProp === undefined) {
        setInternal(next);
      }
      onValueChange?.(next);
    },
    [onValueChange, valueProp]
  );

  const flashEdge = React.useCallback((direction: Direction) => {
    setEdge(direction);
    if (edgeTimer.current) {
      clearTimeout(edgeTimer.current);
    }
    edgeTimer.current = setTimeout(() => setEdge(null), 220);
  }, []);

  /** Move one press in a direction. Returns false at a bound. */
  const nudge = React.useCallback(
    (direction: Direction) => {
      const delta = { down: -step, left: -big, right: big, up: step }[
        direction
      ];
      const { current } = valueRef;
      const next = clamp(current + delta);
      if (next === current) {
        sound("deny");
        flashEdge(direction);
        setAnnounce(
          delta > 0 ? `Maximum, ${format(max)}` : `Minimum, ${format(min)}`
        );
        return false;
      }
      setDraft(null);
      commit(next);
      sound("segTick", 0.9 + ((next - min) / (max - min || 1)) * 0.3);
      return true;
    },
    [big, clamp, commit, flashEdge, format, max, min, sound, step]
  );

  const stopRepeat = React.useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  React.useEffect(
    () => () => {
      stopRepeat();
      if (edgeTimer.current) {
        clearTimeout(edgeTimer.current);
      }
    },
    [stopRepeat]
  );

  const release = () => {
    if (pressed === null) {
      return;
    }
    stopRepeat();
    setPressed(null);
    setAnnounce(format(valueRef.current));
  };

  const handlePadDown = (
    direction: Direction,
    event: React.PointerEvent<HTMLButtonElement>
  ) => {
    if (disabled || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    // Keep focus where it is, so a phone keyboard does not pop open.
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setPressed(direction);
    sound("padPress");
    if (!nudge(direction)) {
      return;
    }
    const repeat = () => {
      timer.current = nudge(direction)
        ? setTimeout(repeat, REPEAT_EVERY)
        : null;
    };
    stopRepeat();
    timer.current = setTimeout(repeat, REPEAT_DELAY);
  };

  /** Clicks with no pointer behind them: screen reader activation. */
  const handlePadClick = (
    direction: Direction,
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (disabled || event.detail !== 0) {
      return;
    }
    sound("padPress");
    if (nudge(direction)) {
      setAnnounce(format(valueRef.current));
    }
  };

  const confirmDraft = () => {
    if (draft === null) {
      return;
    }
    const parsed = Number.parseFloat(draft);
    setDraft(null);
    if (Number.isFinite(parsed)) {
      const next = clamp(parsed);
      if (next !== valueRef.current) {
        sound("segTick");
      }
      commit(next);
      if (next !== parsed) {
        setAnnounce(format(next));
      }
    }
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    if (draft === null) {
      draftStart.current = valueRef.current;
    }
    setDraft(raw);
    const parsed = Number.parseFloat(raw);
    // Commit while typing only when the number is already a valid value.
    if (Number.isFinite(parsed) && clamp(parsed) === parsed) {
      commit(parsed);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const keys: Record<string, Direction> = {
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowUp: "up",
      PageDown: "left",
      PageUp: "right",
    };
    const direction = keys[event.key];
    if (direction) {
      event.preventDefault();
      // Shift turns a small step into a big one, as on many steppers.
      const shifted: Partial<Record<Direction, Direction>> = {
        down: "left",
        up: "right",
      };
      const effective: Direction =
        (event.shiftKey && shifted[direction]) || direction;
      confirmDraft();
      setPressed(direction);
      sound("padPress");
      nudge(effective);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setDraft(null);
      const next = event.key === "Home" ? min : max;
      if (next !== valueRef.current) {
        sound("segTick");
        commit(clamp(next));
      }
    } else if (event.key === "Enter") {
      confirmDraft();
    } else if (event.key === "Escape" && draft !== null) {
      event.preventDefault();
      setDraft(null);
      // Typing commits valid numbers as it goes; put the old value back.
      commit(draftStart.current);
    }
  };

  const shown = draft ?? format(value);
  const cells = toCells(shown.replaceAll(/[^0-9.-]/g, ""), size);

  const padButton = (direction: Direction, label: string, place: string) => (
    <button
      aria-label={label}
      className={cn(
        "absolute flex size-11 touch-none items-center justify-center rounded-md bg-neutral-800 text-neutral-400 shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_2px_0_rgb(0_0_0/0.5)] outline-none select-none disabled:cursor-not-allowed",
        "transition-[background-color,color,translate,box-shadow] duration-75",
        "data-[pressed]:bg-neutral-900 data-[pressed]:text-amber-300 data-[pressed]:shadow-[inset_0_1px_3px_rgb(0_0_0/0.6)]",
        !reduced && "data-[pressed]:translate-y-px",
        "data-[edge]:text-destructive",
        place
      )}
      data-pressed={pressed === direction ? "" : undefined}
      data-edge={edge === direction ? "" : undefined}
      disabled={disabled}
      tabIndex={-1}
      type="button"
      onClick={(event) => handlePadClick(direction, event)}
      onContextMenu={(event) => event.preventDefault()}
      onLostPointerCapture={release}
      onPointerCancel={release}
      onPointerDown={(event) => handlePadDown(direction, event)}
      onPointerUp={release}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5">
        <path
          d={ARROW_PATH[direction]}
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.5"
        />
      </svg>
    </button>
  );

  return (
    <div
      data-slot="dpad-stepper"
      data-disabled={disabled ? "" : undefined}
      data-invalid={invalid ? "" : undefined}
      className={cn(
        "bg-card text-card-foreground flex w-fit items-center gap-4 rounded-2xl border p-3 shadow-sm transition-[border-color,box-shadow] duration-200 select-none",
        "data-[invalid]:border-destructive data-[invalid]:shadow-[0_0_0_3px_color-mix(in_oklab,var(--destructive)_25%,transparent)] data-[disabled]:opacity-50",
        className
      )}
    >
      <div
        className="relative grid size-[8.5rem] shrink-0 place-items-center rounded-full bg-muted shadow-[inset_0_1px_3px_rgb(0_0_0/0.15)]"
        role="group"
        aria-label="D-pad"
      >
        {padButton(
          "up",
          `Up, plus ${format(step)}`,
          "top-1.5 left-1/2 -ml-[1.375rem]"
        )}
        {padButton(
          "down",
          `Down, minus ${format(step)}`,
          "bottom-1.5 left-1/2 -ml-[1.375rem]"
        )}
        {padButton(
          "left",
          `Left, minus ${format(big)}`,
          "top-1/2 left-1.5 -mt-[1.375rem]"
        )}
        {padButton(
          "right",
          `Right, plus ${format(big)}`,
          "top-1/2 right-1.5 -mt-[1.375rem]"
        )}
        <span
          aria-hidden="true"
          className="size-9 rounded-full bg-neutral-800 shadow-[inset_0_1px_2px_rgb(0_0_0/0.6)]"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <div
          className={cn(
            "relative flex rounded-lg bg-neutral-950 px-2.5 py-2 shadow-[inset_0_1px_3px_rgb(0_0_0/0.6)]",
            "has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring has-[input:focus-visible]:ring-offset-2 has-[input:focus-visible]:ring-offset-card"
          )}
        >
          <span aria-hidden="true" className="flex gap-0.5">
            {cells.map((cell, index) => (
              <Digit key={index} cell={cell} />
            ))}
          </span>
          <input
            id={id}
            name={name}
            // With an `id` and no name given, let a `<label htmlFor>` name it.
            aria-label={
              ariaLabelledby
                ? undefined
                : (ariaLabel ?? (id === undefined ? "Number" : undefined))
            }
            aria-labelledby={ariaLabelledby}
            aria-describedby={ariaDescribedby}
            aria-invalid={invalid || undefined}
            autoComplete="off"
            className="absolute inset-0 size-full cursor-text [appearance:textfield] rounded-lg opacity-0 disabled:cursor-not-allowed [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            disabled={disabled}
            inputMode={decimals > 0 || min < 0 ? "decimal" : "numeric"}
            max={max}
            min={min}
            step={step}
            type="number"
            value={draft ?? format(value)}
            onBlur={confirmDraft}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onKeyUp={() => setPressed(null)}
          />
        </div>
        <p className="text-muted-foreground text-xs">
          Up/down {format(step)}, left/right {format(big)}
        </p>
      </div>

      <span aria-live="polite" className="sr-only">
        {announce}
      </span>
    </div>
  );
};
