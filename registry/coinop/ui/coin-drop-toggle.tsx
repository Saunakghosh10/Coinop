"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * CoinDropToggle: an on/off switch flipped by a falling coin.
 *
 * A rocker lever sits under two coin chutes. Press the switch and a coin
 * drops through the chute above the raised end, lands on it and tips the
 * lever over. Underneath is one real `role="switch"` button, so Space, Enter
 * and `<label htmlFor>` work, and with a `name` a hidden input posts the
 * value with its form, the way a checkbox does.
 */

export interface CoinDropToggleProps {
  /** Controlled state. */
  checked?: boolean;
  /** Initial state when uncontrolled. */
  defaultChecked?: boolean;
  /** Called with the new state on every change. */
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Posts `value` with a form while the switch is on. */
  name?: string;
  /** The value posted while on. */
  value?: string;
  /** Goes on the switch, so a `<label htmlFor>` works. */
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  /** Announced when the switch turns on. */
  onLabel?: string;
  /** Announced when the switch turns off. */
  offLabel?: string;
}

/** How long the coin takes to fall onto the lever. */
const FALL_MS = 240;
/** How long the lever takes to tip. */
const TIP_MS = 180;
/** Lever angle at rest, in degrees. Positive tips the right end down. */
const TILT = 14;

/** A coin chute slot drawn on the toggle's top edge. */
const chute = (side: "left" | "right") => (
  <span
    className={cn(
      "absolute top-1 h-2 w-3.5 rounded-b-sm bg-foreground/60",
      side === "left" ? "left-3" : "right-3"
    )}
  />
);

export const CoinDropToggle = ({
  checked: checkedProp,
  defaultChecked = false,
  onCheckedChange,
  disabled = false,
  muted = false,
  name,
  value = "on",
  id,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  "aria-describedby": ariaDescribedby,
  onLabel = "On",
  offLabel = "Off",
}: CoinDropToggleProps) => {
  const reduced = usePrefersReducedMotion();
  const [internal, setInternal] = React.useState(defaultChecked);
  const checked = checkedProp ?? internal;
  // The drawing is moved by hand after the first render, so this only seeds
  // the server markup and never changes (no hydration mismatch, no jump).
  const [initial] = React.useState(checked);
  const [announce, setAnnounce] = React.useState("");

  const live = React.useRef({ muted, reduced });
  live.current = { muted, reduced };

  const leverRef = React.useRef<HTMLSpanElement>(null);
  const lampRef = React.useRef<HTMLSpanElement>(null);
  const leftCoinRef = React.useRef<HTMLSpanElement>(null);
  const rightCoinRef = React.useRef<HTMLSpanElement>(null);
  const timer = React.useRef(0);
  /** Set by a press, so the next state change plays the coin. */
  const pressed = React.useRef(false);
  const shown = React.useRef(initial);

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

  /** Tip the lever and light the lamp for `on`. */
  const show = React.useCallback((on: boolean, animate: boolean) => {
    const lever = leverRef.current;
    const lamp = lampRef.current;
    if (!lever || !lamp) {
      return;
    }
    const from = shown.current ? TILT : -TILT;
    const to = on ? TILT : -TILT;
    shown.current = on;
    lever.style.transform = `rotate(${to}deg)`;
    lamp.toggleAttribute("data-lit", on);
    if (!animate) {
      return;
    }
    if (live.current.reduced) {
      lever.animate([{ opacity: 0.4 }, { opacity: 1 }], {
        duration: 150,
        easing: "ease-out",
      });
      return;
    }
    // Overshoot a little past rest, like a lever hitting its stop.
    const past = to + (to > from ? 4 : -4);
    lever.animate(
      [
        { transform: `rotate(${from}deg)` },
        { offset: 0.7, transform: `rotate(${past}deg)` },
        { transform: `rotate(${to}deg)` },
      ],
      { duration: TIP_MS, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
    );
  }, []);

  const dropCoin = React.useCallback((on: boolean) => {
    const coin = on ? rightCoinRef.current : leftCoinRef.current;
    if (!coin) {
      return;
    }
    for (const animation of coin.getAnimations()) {
      animation.cancel();
    }
    // Falls from the chute onto the raised end, then rolls off the low end.
    coin.animate(
      [
        { opacity: 0, transform: "translateY(-8px)" },
        { offset: 0.2, opacity: 1, transform: "translateY(-2px)" },
        { offset: 0.55, opacity: 1, transform: "translateY(9px)" },
        {
          opacity: 0,
          transform: `translate(${on ? 8 : -8}px, 24px)`,
        },
      ],
      { duration: FALL_MS / 0.55, easing: "cubic-bezier(0.55, 0, 0.75, 0.5)" }
    );
  }, []);

  React.useEffect(() => () => window.clearTimeout(timer.current), []);

  // Follow every state change: a press plays the coin, anything else (a
  // controlled value, a form reset) just moves the lever.
  React.useEffect(() => {
    window.clearTimeout(timer.current);
    const fromPress = pressed.current;
    pressed.current = false;
    if (checked === shown.current && !fromPress) {
      return;
    }
    if (!fromPress || live.current.reduced) {
      show(checked, fromPress);
      if (fromPress) {
        sound("lever", { pitch: checked ? 1 : 0.85 });
      }
      return;
    }
    dropCoin(checked);
    timer.current = window.setTimeout(() => {
      show(checked, true);
      sound("lever", { pitch: checked ? 1 : 0.85 });
    }, FALL_MS);
  }, [checked, dropCoin, show, sound]);

  const toggle = () => {
    if (disabled) {
      return;
    }
    const next = !checked;
    pressed.current = true;
    sound("coinInsert", { pitch: next ? 1.04 : 0.96 });
    setAnnounce(next ? onLabel : offLabel);
    if (checkedProp === undefined) {
      setInternal(next);
    }
    onCheckedChange?.(next);
  };

  return (
    <span
      data-slot="coin-drop-toggle"
      data-state={checked ? "checked" : "unchecked"}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "relative inline-flex items-center data-[disabled]:opacity-50",
        className
      )}
    >
      <button
        type="button"
        role="switch"
        id={id}
        aria-checked={checked}
        aria-label={ariaLabelledby ? undefined : ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-describedby={ariaDescribedby}
        disabled={disabled}
        value={value}
        data-state={checked ? "checked" : "unchecked"}
        onClick={toggle}
        className="group/toggle relative block h-12 w-24 shrink-0 cursor-pointer touch-manipulation overflow-hidden rounded-xl border bg-card shadow-sm outline-none transition-[border-color,box-shadow,scale] duration-150 select-none hover:border-foreground/25 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.97] disabled:cursor-not-allowed motion-reduce:transition-[border-color,box-shadow] [-webkit-tap-highlight-color:transparent]"
      >
        <span aria-hidden="true" className="absolute inset-0">
          {/* Coins, one under each chute, hidden until they fall. */}
          <span
            ref={leftCoinRef}
            className="absolute top-0 left-3.5 size-3 rounded-full bg-coin opacity-0 shadow-[inset_0_0_0_1px_var(--coin-ink)]"
          />
          <span
            ref={rightCoinRef}
            className="absolute top-0 right-3.5 size-3 rounded-full bg-coin opacity-0 shadow-[inset_0_0_0_1px_var(--coin-ink)]"
          />
          {/* Chutes in front, so each coin falls out from inside one. */}
          {chute("left")}
          {chute("right")}

          {/* Rocker lever on its pivot. */}
          <span
            ref={leverRef}
            style={{ transform: `rotate(${initial ? TILT : -TILT}deg)` }}
            className="absolute top-[26px] left-2 h-1.5 w-[calc(100%-1rem)] origin-center rounded-full bg-foreground/70"
          />
          <span className="absolute top-[25px] left-1/2 -ml-1 size-2 rounded-full bg-muted-foreground shadow-[0_0_0_2px_var(--card)]" />
          <span className="absolute bottom-1.5 left-1/2 -ml-2 h-1.5 w-4 rounded-t-sm bg-muted" />

          {/* State lamp. */}
          <span
            ref={lampRef}
            data-lit={initial ? "" : undefined}
            className="absolute bottom-2 left-2.5 size-2 rounded-full bg-muted-foreground/30 transition-colors duration-200 data-[lit]:bg-coin motion-reduce:duration-150"
          />
        </span>
      </button>
      {name ? (
        <input
          type="hidden"
          name={name}
          value={checked ? value : ""}
          disabled={disabled || !checked}
        />
      ) : null}
      <span aria-live="polite" className="sr-only">
        {announce}
      </span>
    </span>
  );
};
