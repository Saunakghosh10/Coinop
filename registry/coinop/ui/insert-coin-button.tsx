"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * InsertCoinButton: a button you press by dropping a coin into its slot.
 *
 * Underneath is one real `<button>`, so Enter, Space, form submits and
 * `<label>`s behave natively. Pressing it drops the brass coin into the slot.
 * If `onPress` returns a promise the coin rattles in the mech while it is
 * pending; when it resolves the credit light comes on, and when it rejects
 * the coin drops back out of the return chute.
 */

export type InsertCoinButtonPhase =
  | "idle"
  | "dropping"
  | "pending"
  | "success"
  | "error";

export interface InsertCoinButtonProps extends Omit<
  React.ComponentPropsWithoutRef<"button">,
  "children" | "onClick"
> {
  /** Visible label and accessible name. */
  label?: string;
  /**
   * Runs when the button is pressed. Return a promise to show the pending
   * state, reject it to show the error. Call `event.preventDefault()` to stop
   * a submit button from posting its form.
   */
  onPress?: (event: React.MouseEvent<HTMLButtonElement>) => unknown;
  /** Called on every phase change. */
  onPhaseChange?: (phase: InsertCoinButtonPhase) => void;
  /** Milliseconds the credit light (or the error) stays before it resets. `0` keeps it. */
  resetAfter?: number;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Text shown while the promise is pending. */
  pendingLabel?: string;
  /** Text shown after a success. */
  successLabel?: string;
  /** Text shown after a failure. */
  errorLabel?: string;
}

/** How long the coin takes to fall into the slot. */
const DROP_MS = 260;
/** Gap between rattles while the press is pending. */
const RATTLE_MS = 720;

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { then?: unknown }).then === "function";

const ANNOUNCED = new Set<InsertCoinButtonPhase>([
  "pending",
  "success",
  "error",
]);

export const InsertCoinButton = ({
  label = "Insert coin",
  onPress,
  onPhaseChange,
  resetAfter = 1600,
  muted = false,
  pendingLabel = "Counting coin",
  successLabel = "Credit 1",
  errorLabel = "Coin returned",
  type = "submit",
  disabled = false,
  className,
  ...props
}: InsertCoinButtonProps) => {
  const reduced = usePrefersReducedMotion();
  const [phase, setPhaseState] = React.useState<InsertCoinButtonPhase>("idle");

  const live = React.useRef({ muted, onPhaseChange, phase, reduced });
  live.current = { muted, onPhaseChange, phase, reduced };

  const coinRef = React.useRef<HTMLSpanElement>(null);
  const slotRef = React.useRef<HTMLSpanElement>(null);
  const timers = React.useRef(new Set<number>());
  const rattle = React.useRef(0);
  /** Bumped on every press, so a stale promise cannot set the phase. */
  const run = React.useRef(0);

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

  const later = React.useCallback((fn: () => void, ms: number) => {
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      fn();
    }, ms);
    timers.current.add(timer);
  }, []);

  const setPhase = React.useCallback((next: InsertCoinButtonPhase) => {
    setPhaseState(next);
    live.current.onPhaseChange?.(next);
  }, []);

  const stopRattle = React.useCallback(() => {
    window.clearInterval(rattle.current);
    rattle.current = 0;
  }, []);

  React.useEffect(() => {
    const pending = timers.current;
    const runs = run;
    return () => {
      // A promise that settles after unmount must not play or schedule.
      runs.current += 1;
      for (const timer of pending) {
        window.clearTimeout(timer);
      }
      pending.clear();
      window.clearInterval(rattle.current);
    };
  }, []);

  /** The coin falls edge-on into the slot, or back out of it. */
  const animateCoin = React.useCallback((direction: "in" | "out") => {
    const coin = coinRef.current;
    if (!coin) {
      return;
    }
    const up = { opacity: 1, transform: "translateY(0) scaleX(1)" };
    const down = { opacity: 0, transform: "translateY(14px) scaleX(0.2)" };
    if (live.current.reduced) {
      coin.animate(
        direction === "in"
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [{ opacity: 0 }, { opacity: 1 }],
        { duration: 140, easing: "ease-out", fill: "both" }
      );
      return;
    }
    coin.animate(direction === "in" ? [up, down] : [down, up], {
      duration: direction === "in" ? DROP_MS : 320,
      easing:
        direction === "in"
          ? "cubic-bezier(0.55, 0, 1, 0.45)"
          : "cubic-bezier(0.23, 1, 0.32, 1)",
      fill: "both",
    });
  }, []);

  /** Puts the coin back on top of the slot for the next press. */
  const reload = React.useCallback(() => {
    const coin = coinRef.current;
    if (!coin) {
      return;
    }
    for (const animation of coin.getAnimations()) {
      animation.cancel();
    }
    coin.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 180,
      easing: "ease-out",
    });
  }, []);

  const shakeSlot = React.useCallback(() => {
    if (live.current.reduced) {
      return;
    }
    slotRef.current?.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-1px)" },
        { transform: "translateX(1px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 180, easing: "linear" }
    );
  }, []);

  const finish = React.useCallback(
    (ok: boolean) => {
      stopRattle();
      if (ok) {
        setPhase("success");
        sound("credit");
      } else {
        setPhase("error");
        sound("coinOut");
        later(() => sound("deny"), 120);
        animateCoin("out");
      }
      if (resetAfter > 0) {
        const id = run.current;
        later(() => {
          if (run.current !== id) {
            return;
          }
          setPhase("idle");
          if (ok) {
            reload();
          }
        }, resetAfter);
      }
    },
    [animateCoin, later, reload, resetAfter, setPhase, sound, stopRattle]
  );

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    const current = live.current.phase;
    if (current === "dropping" || current === "pending") {
      // Busy: a second coin would only jam the mech.
      event.preventDefault();
      return;
    }
    run.current += 1;
    const id = run.current;
    for (const timer of timers.current) {
      window.clearTimeout(timer);
    }
    timers.current.clear();
    if (current === "success") {
      reload();
    }

    sound("coinInsert", { pitch: 0.97 + (id % 3) * 0.03 });
    setPhase("dropping");
    // Next frame, so a reload's fade-in never fights the drop.
    requestAnimationFrame(() => animateCoin("in"));

    let result: unknown;
    try {
      result = onPress?.(event);
    } catch (error) {
      later(() => finish(false), DROP_MS);
      throw error;
    }

    if (isThenable(result)) {
      // The result shows only once the coin has landed.
      let landed = false;
      let outcome: boolean | undefined;
      later(() => {
        if (run.current !== id) {
          return;
        }
        landed = true;
        if (outcome !== undefined) {
          finish(outcome);
          return;
        }
        setPhase("pending");
        sound("coinRattle");
        shakeSlot();
        rattle.current = window.setInterval(() => {
          sound("coinRattle", { volume: 0.8 });
          shakeSlot();
        }, RATTLE_MS);
      }, DROP_MS);
      const settle = (ok: boolean) => {
        if (run.current !== id) {
          return;
        }
        outcome = ok;
        if (landed) {
          finish(ok);
        }
      };
      const watch = async () => {
        try {
          await result;
          settle(true);
        } catch {
          settle(false);
        }
      };
      watch();
    } else {
      later(() => {
        if (run.current === id) {
          finish(true);
        }
      }, DROP_MS);
    }
  };

  const busy = phase === "dropping" || phase === "pending";
  const lit = phase === "success";
  const texts: Record<InsertCoinButtonPhase, string> = {
    dropping: label,
    error: errorLabel,
    idle: label,
    pending: pendingLabel,
    success: successLabel,
  };
  const text = texts[phase];

  return (
    <>
      <button
        type={type}
        disabled={disabled}
        aria-busy={busy || undefined}
        aria-disabled={busy || undefined}
        data-slot="insert-coin-button"
        data-phase={phase}
        onClick={handleClick}
        className={cn(
          "group/coin relative inline-flex h-12 min-w-44 cursor-pointer touch-manipulation items-center gap-3 rounded-xl border bg-card py-1.5 pr-4 pl-1.5 text-sm font-medium text-card-foreground shadow-sm outline-none transition-[border-color,box-shadow,scale] duration-150 select-none hover:border-foreground/25 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-progress motion-reduce:transition-[border-color,box-shadow] [-webkit-tap-highlight-color:transparent]",
          phase === "success" &&
            "border-emerald-500 shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-emerald-500)_25%,transparent)]",
          phase === "error" &&
            "border-destructive shadow-[0_0_0_3px_color-mix(in_oklab,var(--destructive)_25%,transparent)]",
          className
        )}
        {...props}
      >
        {/* Coin door: a slot plate with the brass coin resting on top. */}
        <span
          aria-hidden="true"
          className="relative flex h-full w-9 shrink-0 items-end justify-center overflow-hidden rounded-lg bg-muted shadow-[inset_0_0_0_1px_var(--border)]"
        >
          <span
            ref={slotRef}
            className="mb-1.5 h-4 w-1 rounded-full bg-foreground/70"
          />
          <span
            ref={coinRef}
            className="absolute top-1 left-1/2 -ml-2 flex size-4 items-center justify-center rounded-full bg-coin shadow-[inset_0_0_0_1px_var(--coin-ink)]"
          >
            <span className="size-2 rounded-full shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--coin-ink)_70%,transparent)]" />
          </span>
        </span>

        <span
          key={phase === "dropping" ? "idle" : phase}
          className={cn(
            "min-w-0 flex-1 truncate text-left animate-in fade-in-0 duration-150",
            phase === "error" && "text-destructive"
          )}
        >
          {text}
        </span>

        {/* Credit light. */}
        <span
          aria-hidden="true"
          data-lit={lit ? "" : undefined}
          className="size-2.5 shrink-0 rounded-full bg-muted-foreground/30 shadow-[inset_0_0_0_1px_var(--border)] transition-colors duration-200 data-[lit]:bg-coin data-[lit]:shadow-[inset_0_0_0_1px_var(--coin-ink)]"
        />
      </button>
      {/* Outside the button, so the status never joins its name. */}
      <span aria-live="polite" className="sr-only">
        {ANNOUNCED.has(phase) ? text : ""}
      </span>
    </>
  );
};
