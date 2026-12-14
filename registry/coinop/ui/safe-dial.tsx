"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * SafeDial: a PIN input entered by turning a safe's combination dial.
 *
 * Turn the dial until a digit sits under the brass marker, then press Set to
 * drop it into the next slot. Underneath is one real text input (typing,
 * paste, autofill and form posts behave natively), and the dial is a real
 * slider: the arrow keys turn it, Enter or Space sets the digit, and a digit
 * key turns straight to that digit and sets it.
 */

export type SafeDialStatus = "idle" | "success" | "error";

export interface SafeDialProps {
  /** Number of digits. */
  length?: number;
  /** Controlled value: a string of up to `length` digits. */
  value?: string;
  /** Initial value when uncontrolled. */
  defaultValue?: string;
  /** Called with the new value on every change. */
  onValueChange?: (value: string) => void;
  /** Called when every slot holds a digit. Check the code here and set `status`. */
  onComplete?: (value: string) => void;
  /** Set to "success" or "error" after you have checked the code. */
  status?: SafeDialStatus;
  /** Show set digits as dots. */
  mask?: boolean;
  disabled?: boolean;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Posts the value with a form. */
  name?: string;
  /** Goes on the text input, so a `<label htmlFor>` works. */
  id?: string;
  className?: string;
  /** Accessible name of the text input. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Accessible name of the dial. */
  dialLabel?: string;
  /** Accessible name of the Set button. */
  setLabel?: string;
}

const DIGITS = 10;
const STEP = 360 / DIGITS;
const SIZE = 200;
const C = SIZE / 2;
const RING_R = 92;
const NUMBER_R = 71;
const KNOB_R = 44;
/** Pointer travel below this counts as a click on a digit, not a turn. */
const CLICK_PX = 5;

const mod = (n: number, m: number) => ((n % m) + m) % m;
const digitAt = (angle: number) => mod(Math.round(-angle / STEP), DIGITS);
const detentOf = (angle: number) => Math.round(angle / STEP);
/** The angle nearest `from` that puts `digit` under the marker. */
const angleFor = (digit: number, from: number) => {
  const delta = mod(-digit * STEP - from + 180, 360) - 180;
  return from + delta;
};
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const sanitize = (text: string, length: number) =>
  text.replaceAll(/\D/g, "").slice(0, length);

/** Clockwise degrees from twelve o'clock, for a point relative to the centre. */
const pointerAngle = (x: number, y: number) =>
  mod((Math.atan2(x, -y) * 180) / Math.PI, 360);

/** Rounded so the server and the browser print the same SVG numbers. */
const r3 = (n: number) => Math.round(n * 1000) / 1000;

const NUMBERS = Array.from({ length: DIGITS }, (_, digit) => {
  const rad = (digit * STEP * Math.PI) / 180;
  return {
    digit,
    x: r3(C + NUMBER_R * Math.sin(rad)),
    y: r3(C - NUMBER_R * Math.cos(rad)),
  };
});

const TICKS = Array.from({ length: DIGITS * 5 }, (_, i) => {
  const major = i % 5 === 0;
  const rad = ((i * STEP) / 5) * (Math.PI / 180);
  const r0 = major ? RING_R - 10 : RING_R - 6;
  return {
    id: `t${i}`,
    major,
    x1: r3(C + r0 * Math.sin(rad)),
    x2: r3(C + (RING_R - 2) * Math.sin(rad)),
    y1: r3(C - r0 * Math.cos(rad)),
    y2: r3(C - (RING_R - 2) * Math.cos(rad)),
  };
});

const GRIPS = Array.from({ length: 24 }, (_, i) => {
  const rad = (i * 15 * Math.PI) / 180;
  return {
    id: `g${i}`,
    x1: r3(C + (KNOB_R - 5) * Math.sin(rad)),
    x2: r3(C + KNOB_R * Math.sin(rad)),
    y1: r3(C - (KNOB_R - 5) * Math.cos(rad)),
    y2: r3(C - KNOB_R * Math.cos(rad)),
  };
});

/** A pointer position relative to the centre of the element it is on. */
const localPoint = (event: React.PointerEvent<HTMLElement>) => {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: event.clientX - rect.left - rect.width / 2,
    y: event.clientY - rect.top - rect.height / 2,
  };
};

const SlotFace = ({ char, mask }: { char?: string; mask: boolean }) => {
  if (char === undefined) {
    return <span className="size-1.5 rounded-full bg-muted-foreground/30" />;
  }
  if (mask) {
    return <span className="size-2.5 rounded-full bg-foreground" />;
  }
  return char;
};

export const SafeDial = ({
  length = 4,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onComplete,
  status = "idle",
  mask = false,
  disabled = false,
  muted = false,
  name,
  id,
  className,
  "aria-label": ariaLabel = "PIN",
  "aria-labelledby": ariaLabelledby,
  dialLabel = "Dial",
  setLabel = "Set digit",
}: SafeDialProps) => {
  const reduced = usePrefersReducedMotion();
  const uid = React.useId();
  const [internal, setInternal] = React.useState(() =>
    sanitize(defaultValue, length)
  );
  const value = sanitize(valueProp ?? internal, length);
  const [digit, setDigit] = React.useState(0);
  const [focused, setFocused] = React.useState(false);

  const live = React.useRef({ disabled, length, muted, reduced, value });
  live.current = { disabled, length, muted, reduced, value };

  const angle = React.useRef(0);
  const dialRef = React.useRef<SVGGElement>(null);
  const cabinetRef = React.useRef<HTMLDivElement>(null);
  const slotRefs = React.useRef<(HTMLSpanElement | null)[]>([]);
  const frame = React.useRef(0);
  const drag = React.useRef<{
    id: number;
    last: number;
    moved: number;
    x: number;
    y: number;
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

  /** Draw the dial at `next` and tick once per detent it passes. */
  const turnTo = React.useCallback(
    (next: number) => {
      const before = detentOf(angle.current);
      const after = detentOf(next);
      angle.current = next;
      dialRef.current?.setAttribute(
        "transform",
        `rotate(${next.toFixed(2)} ${C} ${C})`
      );
      if (before !== after) {
        sound("dialTick", { pitch: 0.95 + Math.random() * 0.1 });
        setDigit(digitAt(next));
      }
    },
    [sound]
  );

  const stopTween = React.useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  }, []);

  /** Turn to `target` degrees, easing out, then call `done`. */
  const tweenTo = React.useCallback(
    (target: number, done?: () => void) => {
      stopTween();
      const from = angle.current;
      const steps = Math.abs(target - from) / STEP;
      if (live.current.reduced || steps < 0.01) {
        turnTo(target);
        setDigit(digitAt(target));
        done?.();
        return;
      }
      const duration = Math.min(560, 140 + steps * 55);
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        turnTo(from + (target - from) * easeOutCubic(t));
        if (t < 1) {
          frame.current = requestAnimationFrame(tick);
        } else {
          frame.current = 0;
          setDigit(digitAt(target));
          done?.();
        }
      };
      frame.current = requestAnimationFrame(tick);
    },
    [turnTo, stopTween]
  );

  React.useEffect(() => stopTween, [stopTween]);

  const commit = React.useCallback(
    (next: string) => {
      if (valueProp === undefined) {
        setInternal(next);
      }
      onValueChange?.(next);
      if (next.length === live.current.length && next !== live.current.value) {
        onComplete?.(next);
      }
    },
    [valueProp, onValueChange, onComplete]
  );

  const popSlot = React.useCallback((index: number) => {
    if (live.current.reduced) {
      return;
    }
    slotRefs.current[index]?.animate(
      [
        { opacity: 0.4, transform: "translateY(-6px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
    );
  }, []);

  /** Drop the digit under the marker into the next slot. */
  const setCurrent = React.useCallback(() => {
    const { disabled: off, length: max, value: current } = live.current;
    if (off) {
      return;
    }
    if (current.length >= max) {
      sound("ballNudge");
      return;
    }
    const next = current + String(digitAt(angle.current));
    sound("dialSet");
    popSlot(current.length);
    commit(next);
  }, [commit, popSlot, sound]);

  /** Turn to a digit, then set it. */
  const enterDigit = React.useCallback(
    (d: number) => {
      tweenTo(angleFor(d, angle.current), setCurrent);
    },
    [tweenTo, setCurrent]
  );

  const removeLast = () => {
    if (value.length > 0) {
      sound("foilCoat");
      commit(value.slice(0, -1));
    }
  };

  // Outcome feedback, once per status change.
  const lastStatus = React.useRef(status);
  React.useEffect(() => {
    if (status === lastStatus.current) {
      return;
    }
    lastStatus.current = status;
    if (status === "success") {
      sound("dialUnlock");
      if (!live.current.reduced) {
        for (const [i, slot] of slotRefs.current.entries()) {
          slot?.animate(
            [
              { transform: "scale(1)" },
              { transform: "scale(1.08)" },
              { transform: "scale(1)" },
            ],
            { delay: 260 + i * 50, duration: 260, easing: "ease-out" }
          );
        }
      }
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

  const handleInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = sanitize(event.target.value, length);
    if (next === value) {
      return;
    }
    if (next.length > value.length) {
      const last = Number(next.at(-1));
      tweenTo(angleFor(last, angle.current));
      sound("dialSet");
      popSlot(next.length - 1);
    } else {
      sound("foilCoat");
    }
    commit(next);
  };

  const handleDialKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) {
      return;
    }
    const { key } = event;
    const base = frame.current ? angleFor(digit, angle.current) : angle.current;
    if (key === "ArrowRight" || key === "ArrowUp") {
      event.preventDefault();
      tweenTo(Math.round(base / STEP) * STEP - STEP);
    } else if (key === "ArrowLeft" || key === "ArrowDown") {
      event.preventDefault();
      tweenTo(Math.round(base / STEP) * STEP + STEP);
    } else if (key === "Home") {
      event.preventDefault();
      tweenTo(angleFor(0, base));
    } else if (key === "End") {
      event.preventDefault();
      tweenTo(angleFor(9, base));
    } else if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (frame.current) {
        tweenTo(angleFor(digit, angle.current), setCurrent);
      } else {
        setCurrent();
      }
    } else if (key === "Backspace" || key === "Delete") {
      event.preventDefault();
      removeLast();
    } else if (/^\d$/.test(key)) {
      event.preventDefault();
      enterDigit(Number(key));
    }
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.currentTarget.focus();
    stopTween();
    event.currentTarget.setPointerCapture(event.pointerId);
    const { x, y } = localPoint(event);
    drag.current = {
      id: event.pointerId,
      last: pointerAngle(x, y),
      moved: 0,
      x: event.clientX,
      y: event.clientY,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const { current } = drag;
    if (!current || current.id !== event.pointerId) {
      return;
    }
    current.moved = Math.max(
      current.moved,
      Math.hypot(event.clientX - current.x, event.clientY - current.y)
    );
    if (current.moved < CLICK_PX) {
      return;
    }
    const { x, y } = localPoint(event);
    // Near the centre the angle swings wildly; ignore that zone.
    if (Math.hypot(x, y) < 12) {
      return;
    }
    const now = pointerAngle(x, y);
    const delta = mod(now - current.last + 180, 360) - 180;
    current.last = now;
    turnTo(angle.current + delta);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const { current } = drag;
    if (!current || current.id !== event.pointerId) {
      return;
    }
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (current.moved < CLICK_PX && event.type === "pointerup") {
      // A click on a number turns that number to the marker.
      const { x, y } = localPoint(event);
      const clicked = mod(
        Math.round((pointerAngle(x, y) - angle.current) / STEP),
        DIGITS
      );
      tweenTo(angleFor(clicked, angle.current));
      return;
    }
    tweenTo(detentOf(angle.current) * STEP);
  };

  const activeIndex = Math.min(value.length, length - 1);
  const complete = value.length === length;
  const slotIds = React.useMemo(
    () => Array.from({ length }, (_, i) => `${uid}-s${i}`),
    [length, uid]
  );
  const hintId = `${uid}-hint`;

  return (
    <div
      ref={cabinetRef}
      data-slot="safe-dial"
      data-status={status}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "relative inline-flex flex-col items-center gap-5 rounded-2xl border bg-card p-4 text-card-foreground shadow-sm transition-[border-color,box-shadow] duration-200 select-none data-[disabled]:opacity-50 sm:flex-row sm:gap-6 sm:p-5 [--dial:11rem] sm:[--dial:12.5rem]",
        status === "success" &&
          "border-emerald-500 shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-emerald-500)_25%,transparent)]",
        status === "error" &&
          "border-destructive shadow-[0_0_0_3px_color-mix(in_oklab,var(--destructive)_25%,transparent)]",
        className
      )}
    >
      <div className="relative size-(--dial) shrink-0">
        {/* Brass marker, fixed at twelve o'clock. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 left-1/2 z-10 h-2.5 w-3.5 -translate-x-1/2 bg-coin [clip-path:polygon(0_0,100%_0,50%_100%)]"
        />
        <div
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={dialLabel}
          aria-valuemin={0}
          aria-valuemax={9}
          aria-valuenow={digit}
          aria-describedby={hintId}
          aria-disabled={disabled || undefined}
          onKeyDown={handleDialKey}
          onPointerCancel={handlePointerUp}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="size-full cursor-grab touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card active:cursor-grabbing aria-disabled:cursor-not-allowed"
        >
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            aria-hidden="true"
            className="block size-full overflow-visible"
          >
            <circle
              cx={C}
              cy={C}
              r={RING_R + 5}
              className="fill-muted stroke-border"
            />
            <g ref={dialRef} transform={`rotate(0 ${C} ${C})`}>
              <circle
                cx={C}
                cy={C}
                r={RING_R}
                className="fill-background stroke-border"
              />
              {TICKS.map((t) => (
                <line
                  key={t.id}
                  x1={t.x1}
                  x2={t.x2}
                  y1={t.y1}
                  y2={t.y2}
                  strokeLinecap="round"
                  strokeWidth={t.major ? 2 : 1}
                  className={
                    t.major ? "stroke-foreground/60" : "stroke-foreground/25"
                  }
                />
              ))}
              {NUMBERS.map((n) => (
                <text
                  key={n.digit}
                  x={n.x}
                  y={n.y}
                  transform={`rotate(${n.digit * STEP} ${n.x} ${n.y})`}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className={cn(
                    "fill-muted-foreground font-mono text-[17px] font-semibold tabular-nums transition-[fill] duration-150",
                    n.digit === digit && "fill-foreground"
                  )}
                >
                  {n.digit}
                </text>
              ))}
              <circle
                cx={C}
                cy={C}
                r={KNOB_R}
                className="fill-muted stroke-border"
              />
              {GRIPS.map((g) => (
                <line
                  key={g.id}
                  x1={g.x1}
                  x2={g.x2}
                  y1={g.y1}
                  y2={g.y2}
                  strokeLinecap="round"
                  strokeWidth={2}
                  className="stroke-foreground/15"
                />
              ))}
            </g>
          </svg>
        </div>
        <button
          type="button"
          aria-label={setLabel}
          disabled={disabled}
          onClick={setCurrent}
          className="absolute top-1/2 left-1/2 flex size-[34%] -translate-1/2 items-center justify-center rounded-full bg-card text-xs font-medium text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)] outline-none transition-[color,scale] duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.96] disabled:cursor-not-allowed motion-reduce:transition-colors"
        >
          Set
        </button>
      </div>

      <div className="flex flex-col items-center gap-3 sm:items-start">
        <div className="relative flex gap-2">
          {slotIds.map((slotId, i) => {
            const char = value[i];
            return (
              <span
                key={slotId}
                ref={(el) => {
                  slotRefs.current[i] = el;
                }}
                aria-hidden="true"
                data-active={
                  focused && !complete && i === activeIndex ? "" : undefined
                }
                data-filled={char === undefined ? undefined : ""}
                className="flex h-12 w-10 items-center justify-center rounded-lg border bg-background font-mono text-xl font-semibold tabular-nums outline-2 outline-offset-2 outline-transparent transition-[outline-color,border-color] duration-150 data-[active]:outline-ring data-[filled]:border-foreground/25"
              >
                <SlotFace char={char} mask={mask} />
              </span>
            );
          })}
          <input
            id={id}
            name={name}
            aria-label={ariaLabelledby ? undefined : ariaLabel}
            aria-labelledby={ariaLabelledby}
            aria-invalid={status === "error" ? true : undefined}
            autoComplete="off"
            className="absolute inset-0 size-full cursor-text rounded-lg opacity-0 disabled:cursor-not-allowed"
            disabled={disabled}
            inputMode="numeric"
            maxLength={length}
            pattern="[0-9]*"
            type={mask ? "password" : "text"}
            value={value}
            onBlur={() => setFocused(false)}
            onChange={handleInput}
            onFocus={() => setFocused(true)}
            onSelect={(event) => {
              // The caret stays at the end, but a select-all is kept so
              // select-all and delete still clears every slot.
              const field = event.currentTarget;
              const end = field.value.length;
              if (field.selectionStart === 0 && field.selectionEnd === end) {
                return;
              }
              field.setSelectionRange(end, end);
            }}
          />
        </div>
        <p id={hintId} className="text-xs text-muted-foreground">
          Turn the dial, then press Set.
        </p>
      </div>
    </div>
  );
};
