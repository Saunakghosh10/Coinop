"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * SlotOtp: a one-time-code input drawn as a slot machine.
 *
 * It is one real <input> (so typing, paste, autofill and form submission all
 * behave natively) with a reel drawn behind every character. Reels spin to the
 * digit you type, tick as symbols pass and clunk when they stop.
 */

export type SlotOtpStatus = "idle" | "success" | "error";

export interface SlotOtpProps extends Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "maxLength" | "type" | "size"
> {
  /** Number of reels. */
  length?: number;
  /** Controlled value: a string of up to `length` digits. */
  value?: string;
  /** Initial value when uncontrolled. */
  defaultValue?: string;
  /** Called with the new value on every change. */
  onValueChange?: (value: string) => void;
  /**
   * Called when every reel holds a digit, and again each time the lever is
   * pulled on a complete code. Check the code here and set `status`.
   */
  onComplete?: (value: string) => void;
  /** Set to "success" or "error" after you have checked the code. */
  status?: SlotOtpStatus;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Hide the lever that spins the reels and checks the code. */
  hideLever?: boolean;
  /** Accessible name of the lever. */
  leverLabel?: string;
}

// Symbol 0 is the blank, symbols 1 to 10 are the digits 0 to 9.
const SYMBOLS = 11;
const COPIES = 3;
const BLANK = 0;
const STAGGER_MS = 70;
const PULL_DELAY_MS = 120;
const PULL_SPIN_MS = 820;
const PULL_STAGGER_MS = 120;
const HINT_MS = 2400;
const SPIN_MS = 520;
const NUDGE_MS = 150;
const CLEAR_MS = 240;
const SETTLE_AT = 0.82;
const DRAG_STEP_PX = 26;

interface Reel {
  pos: number;
  from: number;
  dist: number;
  target: number;
  startAt: number;
  duration: number;
  settle: boolean;
  active: boolean;
  clunked: boolean;
  lastTick: number;
}

const makeReel = (target: number): Reel => ({
  active: false,
  clunked: true,
  dist: 0,
  duration: 0,
  from: target,
  lastTick: target,
  pos: target,
  settle: false,
  startAt: 0,
  target,
});

const symbolFor = (char: string | undefined) =>
  char === undefined ? BLANK : Number(char) + 1;

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

const mod = (n: number, m: number) => ((n % m) + m) % m;

const placeStrip = (el: HTMLElement | null, pos: number) => {
  if (!el) {
    return;
  }
  // The strip is COPIES sets tall. Park on the middle set so it can wrap.
  const index = mod(pos, SYMBOLS) + SYMBOLS;
  const cell = 100 / (SYMBOLS * COPIES);
  el.style.transform = `translate3d(0, ${-(index - 0.25) * cell}%, 0)`;
};

const STRIP_SYMBOLS = Array.from({ length: SYMBOLS * COPIES }, (_, i) => {
  const symbol = i % SYMBOLS;
  return { id: `symbol-${i}`, text: symbol === BLANK ? "" : `${symbol - 1}` };
});

export const SlotOtp = ({
  length = 4,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onComplete,
  status = "idle",
  muted = false,
  hideLever = false,
  leverLabel = "Spin the reels and check the code",
  disabled = false,
  className,
  "aria-label": ariaLabel = "One-time code",
  onFocus,
  onBlur,
  onKeyDown,
  ...inputProps
}: SlotOtpProps) => {
  const reduced = usePrefersReducedMotion();
  const [internal, setInternal] = React.useState(defaultValue);
  const value = (valueProp ?? internal).replaceAll(/\D/g, "").slice(0, length);

  const [focused, setFocused] = React.useState(false);
  const [leverDown, setLeverDown] = React.useState(false);
  // Bumped on every lever check, so the same result can play again.
  const [checks, setChecks] = React.useState(0);
  const [hint, setHint] = React.useState("");

  const inputRef = React.useRef<HTMLInputElement>(null);
  const cabinetRef = React.useRef<HTMLDivElement>(null);
  const stripRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const windowRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const bulbRefs = React.useRef<(HTMLSpanElement | null)[]>([]);
  const reels = React.useRef<Reel[]>([]);
  const frame = React.useRef(0);
  const mounted = React.useRef(false);
  const lastCompleted = React.useRef("");
  const spinning = React.useRef(false);
  const timers = React.useRef(new Set<number>());
  const drag = React.useRef<{
    index: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const live = React.useRef({ length, muted, onComplete, reduced, value });
  live.current = { length, muted, onComplete, reduced, value };

  const bulbCount = length * 2 + 1;
  const bulbIds = React.useMemo(
    () => Array.from({ length: bulbCount }, (_, i) => `bulb-${i}`),
    [bulbCount]
  );
  const reelIds = React.useMemo(
    () => Array.from({ length }, (_, i) => `reel-${i}`),
    [length]
  );

  const sound = React.useCallback(
    (
      name: Parameters<typeof play>[0],
      options?: Parameters<typeof play>[1]
    ) => {
      if (!live.current.muted) {
        play(name, options);
      }
    },
    []
  );

  const lightBulbs = React.useCallback((lit: (index: number) => boolean) => {
    for (const [i, bulb] of bulbRefs.current.entries()) {
      if (bulb) {
        bulb.dataset.lit = lit(i) ? "true" : "false";
      }
    }
  }, []);

  const tick = React.useCallback(
    (now: number) => {
      let running = false;
      for (const [i, reel] of reels.current.entries()) {
        if (!reel.active) {
          continue;
        }
        running = true;
        const t = (now - reel.startAt) / reel.duration;
        if (t < 0) {
          continue;
        }
        if (t >= 1) {
          reel.pos = reel.target;
          reel.active = false;
        } else if (reel.settle) {
          const travel = easeOutCubic(Math.min(t / SETTLE_AT, 1));
          const u = Math.max(0, (t - SETTLE_AT) / (1 - SETTLE_AT));
          // A small overshoot past the payline that falls back: the clunk.
          const bump = 0.16 * Math.sin(u * Math.PI) * (1 - u);
          reel.pos = reel.from + reel.dist * travel + bump;
          if (t >= SETTLE_AT && !reel.clunked) {
            reel.clunked = true;
            sound("reelStop", { pitch: 1 + i * 0.06 });
          }
        } else {
          reel.pos = reel.from + reel.dist * easeOutCubic(t);
        }
        const passed = Math.floor(reel.pos);
        if (passed !== reel.lastTick) {
          reel.lastTick = passed;
          if (reel.settle && t < SETTLE_AT) {
            sound("reelTick", { pitch: 0.9 + Math.random() * 0.2 });
          }
        }
        placeStrip(stripRefs.current[i] ?? null, reel.pos);
      }
      if (running) {
        const step = Math.floor(now / 70);
        lightBulbs((i) => (i + step) % 3 === 0);
        frame.current = requestAnimationFrame(tick);
      } else {
        frame.current = 0;
        lightBulbs(() => false);
      }
    },
    [lightBulbs, sound]
  );

  // Send every reel towards the symbol the value now asks for.
  React.useEffect(() => {
    const now = performance.now();
    let changed = 0;
    for (let i = 0; i < length; i += 1) {
      const target = symbolFor(value[i]);
      const reel = reels.current[i];
      if (!reel) {
        reels.current[i] = makeReel(target);
        placeStrip(stripRefs.current[i] ?? null, target);
        continue;
      }
      if (reel.target === target) {
        continue;
      }
      const wasBlank = reel.target === BLANK;
      reel.target = target;
      if (!mounted.current || live.current.reduced) {
        reel.active = false;
        reel.pos = target;
        placeStrip(stripRefs.current[i] ?? null, target);
        if (mounted.current) {
          stripRefs.current[i]?.animate([{ opacity: 0.2 }, { opacity: 1 }], {
            duration: 160,
            easing: "ease-out",
          });
          sound("reelStop", { pitch: 1 + i * 0.06 });
        }
        continue;
      }
      const from = mod(reel.pos, SYMBOLS);
      reel.from = from;
      reel.lastTick = Math.floor(from);
      reel.startAt = now + changed * STAGGER_MS;
      reel.active = true;
      if (target === BLANK) {
        // Wind back to the blank.
        reel.dist = -from;
        reel.duration = CLEAR_MS;
        reel.settle = false;
        reel.clunked = true;
      } else if (wasBlank) {
        // A fresh digit earns a full turn before it lands.
        reel.dist = mod(target - from, SYMBOLS) + SYMBOLS;
        reel.duration = SPIN_MS;
        reel.settle = true;
        reel.clunked = false;
      } else {
        // Digit to digit: take the short way round the drum.
        const forward = mod(target - from, SYMBOLS);
        const dist = forward <= SYMBOLS / 2 ? forward : forward - SYMBOLS;
        reel.dist = dist;
        reel.duration = NUDGE_MS;
        reel.settle = false;
        reel.clunked = true;
        sound("reelTick", { pitch: dist > 0 ? 1.15 : 0.85 });
      }
      changed += 1;
    }
    reels.current.length = length;
    mounted.current = true;
    if (changed > 0 && frame.current === 0) {
      frame.current = requestAnimationFrame(tick);
    }
  }, [value, length, sound, tick]);

  React.useEffect(() => {
    const pending = timers.current;
    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      for (const id of pending) {
        window.clearTimeout(id);
      }
      pending.clear();
    };
  }, []);

  const later = React.useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  }, []);

  const commit = React.useCallback(
    (next: string) => {
      const clean = next.replaceAll(/\D/g, "").slice(0, length);
      if (clean === value) {
        return;
      }
      if (valueProp === undefined) {
        setInternal(clean);
      }
      onValueChange?.(clean);
    },
    [length, onValueChange, value, valueProp]
  );

  React.useEffect(() => {
    if (value.length === length && lastCompleted.current !== value) {
      lastCompleted.current = value;
      onComplete?.(value);
    }
    if (value.length < length) {
      lastCompleted.current = "";
    }
  }, [length, onComplete, value]);

  // Outcome feedback, once per status change.
  React.useEffect(() => {
    const cabinet = cabinetRef.current;
    if (!cabinet || status === "idle") {
      return;
    }
    const { reduced: still } = live.current;
    if (status === "success") {
      sound("jackpot");
      if (!still) {
        for (const [i, bulb] of bulbRefs.current.entries()) {
          bulb?.animate(
            [
              { opacity: 0.25, transform: "scale(0.9)" },
              { opacity: 1, transform: "scale(1.15)" },
              { opacity: 0.25, transform: "scale(0.9)" },
            ],
            { delay: i * 35, duration: 420, iterations: 3 }
          );
        }
        for (const [i, win] of windowRefs.current.entries()) {
          win?.animate(
            [
              { transform: "translateY(0)" },
              { transform: "translateY(-4px)" },
              { transform: "translateY(0)" },
            ],
            {
              delay: i * 60,
              duration: 260,
              easing: "cubic-bezier(0.23, 1, 0.32, 1)",
            }
          );
        }
      }
    } else {
      sound("deny");
      if (!still) {
        cabinet.animate(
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
  }, [sound, status, checks]);

  const stepDigit = React.useCallback(
    (index: number, direction: 1 | -1) => {
      if (index > value.length || index >= length) {
        return;
      }
      const current = value[index];
      let digit = direction === 1 ? 0 : 9;
      if (current !== undefined) {
        digit = mod(Number(current) + direction, 10);
      }
      commit(value.slice(0, index) + digit + value.slice(index + 1));
    },
    [commit, length, value]
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) {
      return;
    }
    const last = Math.max(0, value.length - 1);
    if (event.key === "Escape" && value.length > 0) {
      event.preventDefault();
      commit("");
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      stepDigit(last, 1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      stepDigit(last, -1);
    } else if (event.key === "ArrowRight" && value.length < length) {
      event.preventDefault();
      stepDigit(value.length, 1);
    } else if (event.key === "ArrowLeft" && value.length > 0) {
      event.preventDefault();
      commit(value.slice(0, -1));
    }
  };

  const reelAt = (clientX: number) => {
    for (const [i, win] of windowRefs.current.entries()) {
      const rect = win?.getBoundingClientRect();
      if (rect && clientX >= rect.left - 4 && clientX <= rect.right + 4) {
        return i;
      }
    }
    return -1;
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLInputElement>) => {
    if (disabled || event.button !== 0) {
      return;
    }
    const index = reelAt(event.clientX);
    if (index === -1 || index > value.length) {
      return;
    }
    drag.current = { index, moved: false, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLInputElement>) => {
    const { current } = drag;
    if (!current) {
      return;
    }
    const delta = current.y - event.clientY;
    if (Math.abs(delta) >= DRAG_STEP_PX) {
      current.y = event.clientY;
      current.moved = true;
      stepDigit(current.index, delta > 0 ? 1 : -1);
    }
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLInputElement>) => {
    if (drag.current) {
      drag.current = null;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    }
  };

  /** After the pull: check a complete code, or say how many digits are missing. */
  const finishPull = React.useCallback(() => {
    spinning.current = false;
    const { length: size, onComplete: check, value: current } = live.current;
    if (current.length === size) {
      setChecks((n) => n + 1);
      check?.(current);
      return;
    }
    const missing = size - current.length;
    let message = `Type ${missing} more digits`;
    if (missing === size) {
      message = `Type your ${size}-digit code first`;
    } else if (missing === 1) {
      message = "Type 1 more digit";
    }
    setHint(message);
    later(() => setHint(""), HINT_MS);
  }, [later]);

  /** The lever spins every reel, lands each on its digit, then checks. */
  const pullLever = () => {
    if (disabled || spinning.current) {
      return;
    }
    sound("lever");
    setLeverDown(true);
    later(() => setLeverDown(false), 220);
    setHint("");
    inputRef.current?.focus();
    if (live.current.reduced) {
      for (const strip of stripRefs.current) {
        strip?.animate([{ opacity: 0.2 }, { opacity: 1 }], {
          duration: 160,
          easing: "ease-out",
        });
      }
      finishPull();
      return;
    }
    spinning.current = true;
    const now = performance.now();
    let end = 0;
    for (const [i, reel] of reels.current.entries()) {
      if (!reel) {
        continue;
      }
      const from = mod(reel.pos, SYMBOLS);
      Object.assign(reel, {
        active: true,
        clunked: false,
        dist: mod(reel.target - from, SYMBOLS) + SYMBOLS * 2,
        duration: PULL_SPIN_MS + i * PULL_STAGGER_MS,
        from,
        lastTick: Math.floor(from),
        settle: true,
        startAt: now + PULL_DELAY_MS + i * STAGGER_MS,
      });
      end = Math.max(end, reel.startAt + reel.duration - now);
    }
    if (frame.current === 0) {
      frame.current = requestAnimationFrame(tick);
    }
    later(finishPull, end + 80);
  };

  // A new digit replaces the hint.
  React.useEffect(() => {
    setHint("");
  }, [value]);

  const activeIndex = Math.min(value.length, length - 1);

  return (
    <div
      data-slot="slot-otp"
      data-status={status}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "relative inline-flex select-none items-stretch gap-3 [--cell:2.25rem] data-[disabled]:opacity-50 min-[27rem]:[--cell:2.75rem] sm:[--cell:3.5rem] md:[--cell:4rem]",
        className
      )}
    >
      <div
        ref={cabinetRef}
        className={cn(
          "relative rounded-2xl border bg-card p-3 text-card-foreground shadow-sm transition-[border-color,box-shadow] duration-200",
          status === "success" &&
            "border-emerald-500 shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-emerald-500)_25%,transparent)]",
          status === "error" &&
            "border-destructive shadow-[0_0_0_3px_color-mix(in_oklab,var(--destructive)_25%,transparent)]"
        )}
      >
        <div
          aria-hidden="true"
          className="mb-2.5 flex items-center justify-between px-1.5"
        >
          {bulbIds.map((id, i) => (
            <span
              key={id}
              ref={(el) => {
                bulbRefs.current[i] = el;
              }}
              data-lit={status === "success" ? "true" : "false"}
              className="size-1.5 rounded-full bg-muted-foreground/30 data-[lit=true]:bg-amber-400 data-[lit=true]:shadow-[0_0_6px_1px_var(--color-amber-400)]"
            />
          ))}
        </div>

        <div className="relative flex gap-2">
          {/* Payline pointers, outside the reels on either side. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -left-2.5 h-2.5 w-1.5 -translate-y-1/2 bg-foreground/35 [clip-path:polygon(0_0,100%_50%,0_100%)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -right-2.5 h-2.5 w-1.5 -translate-y-1/2 bg-foreground/35 [clip-path:polygon(100%_0,0_50%,100%_100%)]"
          />
          {reelIds.map((id, i) => (
            <div
              key={id}
              ref={(el) => {
                windowRefs.current[i] = el;
              }}
              data-active={focused && i === activeIndex ? "" : undefined}
              data-filled={value[i] === undefined ? undefined : ""}
              aria-hidden="true"
              className="relative h-[calc(var(--cell)*1.5)] w-[calc(var(--cell)*0.875)] overflow-hidden rounded-xl border bg-background outline-2 outline-offset-2 outline-transparent transition-[outline-color] duration-150 data-[active]:outline-ring"
            >
              <div
                ref={(el) => {
                  stripRefs.current[i] = el;
                  if (el && reels.current[i]) {
                    placeStrip(el, reels.current[i].pos);
                  }
                }}
                className="absolute inset-x-0 top-0 flex flex-col will-change-transform"
              >
                {STRIP_SYMBOLS.map((symbol) => (
                  <span
                    key={symbol.id}
                    className="flex h-(--cell) items-center justify-center font-mono text-[calc(var(--cell)*0.6)] font-semibold tabular-nums"
                  >
                    {symbol.text || (
                      <span className="size-1.5 rounded-full bg-muted-foreground/40" />
                    )}
                  </span>
                ))}
              </div>
              {/* Curved glass: darker towards the top and bottom of the drum. */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-linear-to-b from-foreground/20 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-foreground/20 to-transparent" />
            </div>
          ))}

          <input
            {...inputProps}
            ref={inputRef}
            aria-label={ariaLabel}
            aria-invalid={status === "error" ? true : undefined}
            autoComplete={inputProps.autoComplete ?? "one-time-code"}
            className="absolute inset-0 size-full cursor-ns-resize touch-none rounded-xl opacity-0 disabled:cursor-not-allowed"
            disabled={disabled}
            inputMode="numeric"
            maxLength={length}
            pattern="[0-9]*"
            type="text"
            value={value}
            onBlur={(event) => {
              setFocused(false);
              onBlur?.(event);
            }}
            onChange={(event) => commit(event.target.value)}
            onFocus={(event) => {
              setFocused(true);
              onFocus?.(event);
            }}
            onKeyDown={handleKeyDown}
            onPointerCancel={handlePointerUp}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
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
      </div>

      {!hideLever && (
        <button
          type="button"
          aria-label={leverLabel}
          disabled={disabled}
          data-down={leverDown ? "" : undefined}
          onClick={pullLever}
          className="group/lever relative w-7 shrink-0 cursor-pointer rounded-full outline-none after:absolute after:inset-y-0 after:-inset-x-2 after:content-[''] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed"
        >
          {/* Arm from the cabinet to the pivot. */}
          <span
            aria-hidden="true"
            className="absolute right-1/2 bottom-[17px] -left-3 h-1.5 rounded-l-sm bg-muted-foreground/45"
          />
          {/* Stick and knob, swinging down from the pivot. */}
          <span
            aria-hidden="true"
            className="absolute bottom-5 left-1/2 flex h-[calc(100%-2.5rem)] -translate-x-1/2 origin-bottom flex-col items-center transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-active/lever:scale-y-[0.55] group-data-[down]/lever:scale-y-[0.45] motion-reduce:transition-none"
          >
            <span className="size-6 shrink-0 rounded-full bg-primary shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-active/lever:scale-y-[1.82] group-data-[down]/lever:scale-y-[2.22] motion-reduce:transition-none" />
            <span className="-mt-1 w-1.5 flex-1 rounded-b-full bg-muted-foreground/70" />
          </span>
          {/* Pivot. */}
          <span
            aria-hidden="true"
            className="absolute bottom-3 left-1/2 size-4 -translate-x-1/2 rounded-full border-2 border-muted-foreground/70 bg-card"
          />
        </button>
      )}

      <span
        aria-hidden="true"
        data-show={hint ? "" : undefined}
        className="pointer-events-none absolute -top-2 right-0 -translate-y-full rounded-md bg-foreground px-2 py-1 text-xs font-medium whitespace-nowrap text-background opacity-0 transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-[show]:-translate-y-[calc(100%+2px)] data-[show]:opacity-100 motion-reduce:transition-opacity"
      >
        {hint}
      </span>
      <span aria-live="polite" className="sr-only">
        {hint}
      </span>
    </div>
  );
};
