"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * GumballColorPicker: a colour radio group inside a gumball machine.
 *
 * Every gumball in the globe is a real radio button, so arrow keys, form
 * posts and `required` behave natively. Picking a colour turns the crank and a
 * gumball of that colour drops into the tray. The crank itself is a button
 * that moves the pick to the next colour.
 */

export interface GumballColor {
  /** Posted with the form and passed to `onValueChange`. */
  value: string;
  /** Read out and shown under the machine. */
  label: string;
  /** Any CSS colour. */
  color: string;
}

export interface GumballColorPickerProps {
  /** The colours in the globe. Up to 9 fit. */
  colors?: GumballColor[];
  /** Controlled value: the `value` of the picked colour. */
  value?: string;
  /** Initial value when uncontrolled. */
  defaultValue?: string;
  /** Called with the picked colour's `value`. */
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  /** Makes a pick required when the form is submitted. */
  required?: boolean;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Posts the value with a form. Defaults to a generated name. */
  name?: string;
  /** Goes on the radio group, for `aria-labelledby` elsewhere. */
  id?: string;
  className?: string;
  /** Accessible name of the radio group. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Accessible name of the crank button. */
  crankLabel?: string;
}

export const DEFAULT_GUMBALL_COLORS: GumballColor[] = [
  { color: "oklch(0.63 0.21 25)", label: "Cherry", value: "cherry" },
  { color: "oklch(0.75 0.17 55)", label: "Orange", value: "orange" },
  { color: "oklch(0.86 0.16 95)", label: "Lemon", value: "lemon" },
  { color: "oklch(0.72 0.17 145)", label: "Lime", value: "lime" },
  { color: "oklch(0.65 0.15 240)", label: "Blueberry", value: "blueberry" },
  { color: "oklch(0.74 0.13 350)", label: "Bubblegum", value: "bubblegum" },
];

/** A ball's paint: its colour, a soft shade at the foot and one highlight. */
const ballStyle = (color: string): React.CSSProperties => ({
  backgroundColor: color,
  backgroundImage:
    "radial-gradient(circle at 34% 30%, rgb(255 255 255 / 0.75) 0 10%, transparent 11%), radial-gradient(circle at 50% 120%, rgb(0 0 0 / 0.22), transparent 60%)",
});

const CRANK_MS = 420;

export const GumballColorPicker = ({
  colors = DEFAULT_GUMBALL_COLORS,
  value: valueProp,
  defaultValue,
  onValueChange,
  disabled = false,
  required = false,
  muted = false,
  name,
  id,
  className,
  "aria-label": ariaLabel = "Colour",
  "aria-labelledby": ariaLabelledby,
  crankLabel = "Turn the crank for the next colour",
}: GumballColorPickerProps) => {
  const reduced = usePrefersReducedMotion();
  const uid = React.useId();
  const groupName = name ?? `${uid}-gumball`;
  const [internal, setInternal] = React.useState(defaultValue);
  const value = valueProp === undefined ? internal : valueProp;
  const picked = colors.find((option) => option.value === value);
  const [announce, setAnnounce] = React.useState("");

  const crankRef = React.useRef<HTMLSpanElement>(null);
  const trayBallRef = React.useRef<HTMLSpanElement>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = React.useRef({ muted, reduced });
  live.current = { muted, reduced };

  const frame = React.useRef(0);

  React.useEffect(
    () => () => {
      clearTimeout(timer.current ?? undefined);
      cancelAnimationFrame(frame.current);
    },
    []
  );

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

  /** Turn the crank and drop the ball now showing in the tray. */
  const dispense = React.useCallback(() => {
    clearTimeout(timer.current ?? undefined);
    sound("crank");
    const ball = trayBallRef.current;
    if (live.current.reduced) {
      ball?.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 160,
        easing: "ease-out",
      });
      timer.current = setTimeout(() => sound("gumballDrop"), 120);
      return;
    }
    for (const running of crankRef.current?.getAnimations() ?? []) {
      running.cancel();
    }
    crankRef.current?.animate(
      [{ transform: "rotate(0turn)" }, { transform: "rotate(1turn)" }],
      { duration: CRANK_MS, easing: "cubic-bezier(0.45, 0, 0.2, 1)" }
    );
    ball?.animate(
      [
        { opacity: 0, transform: "translateY(-2.75rem)" },
        { offset: 0.5, opacity: 0, transform: "translateY(-2.75rem)" },
        { offset: 0.56, opacity: 1, transform: "translateY(-2.5rem)" },
        {
          easing: "ease-out",
          offset: 0.84,
          opacity: 1,
          transform: "translateY(0)",
        },
        { offset: 0.92, transform: "translateY(-0.2rem)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: CRANK_MS + 360, easing: "ease-in" }
    );
    timer.current = setTimeout(
      () => sound("gumballDrop", { pitch: 0.95 + Math.random() * 0.1 }),
      CRANK_MS + 120
    );
  }, [sound]);

  const pick = (next: GumballColor) => {
    if (disabled || next.value === value) {
      return;
    }
    if (valueProp === undefined) {
      setInternal(next.value);
    }
    onValueChange?.(next.value);
    setAnnounce(`${next.label} gumball`);
    // The tray ball renders with the new colour on the next frame.
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(dispense);
  };

  const turnCrank = () => {
    if (disabled || colors.length === 0) {
      return;
    }
    const index = colors.findIndex((option) => option.value === value);
    const next = colors[(index + 1) % colors.length];
    if (next.value === value) {
      dispense();
      return;
    }
    pick(next);
  };

  const columns = Math.min(3, Math.max(1, colors.length));

  return (
    <div
      data-slot="gumball-color-picker"
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "inline-flex flex-col items-center gap-3 select-none data-[disabled]:opacity-50",
        className
      )}
    >
      {/* Globe: the radio group. */}
      <div
        id={id}
        role="radiogroup"
        aria-label={ariaLabelledby ? undefined : ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-required={required || undefined}
        aria-disabled={disabled || undefined}
        className="relative rounded-t-[5rem] rounded-b-3xl border bg-card/60 px-5 pt-8 pb-4 shadow-[inset_0_2px_10px_rgb(0_0_0/0.06)] dark:shadow-[inset_0_2px_10px_rgb(0_0_0/0.4)]"
      >
        {/* A glass reflection along the dome's left edge. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-6 left-3 h-10 w-1.5 -rotate-12 rounded-full bg-foreground/[0.07]"
        />
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${columns}, 2.75rem)` }}
        >
          {colors.map((option) => {
            const checked = option.value === value;
            return (
              <label
                key={option.value}
                title={option.label}
                data-checked={checked ? "" : undefined}
                className="group relative flex size-11 cursor-pointer items-center justify-center rounded-full outline-2 outline-offset-2 outline-transparent transition-[outline-color] duration-150 has-[:focus-visible]:outline-ring has-[:disabled]:cursor-not-allowed"
              >
                <input
                  type="radio"
                  name={groupName}
                  value={option.value}
                  checked={checked}
                  disabled={disabled}
                  required={required}
                  aria-label={option.label}
                  onChange={() => pick(option)}
                  className="peer absolute inset-0 size-full cursor-[inherit] appearance-none rounded-full outline-none"
                />
                <span
                  aria-hidden="true"
                  style={ballStyle(option.color)}
                  className="pointer-events-none size-10 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] transition-[scale,opacity] duration-150 group-active:scale-[0.94] peer-checked:opacity-35 motion-reduce:transition-opacity"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full border-2 border-foreground opacity-0 transition-opacity duration-150 peer-checked:opacity-100"
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* Body: the crank and the tray. */}
      <div className="flex w-full items-center justify-between gap-4 rounded-2xl border bg-card px-3 py-2.5 text-card-foreground shadow-sm">
        <button
          type="button"
          aria-label={crankLabel}
          disabled={disabled}
          onClick={turnCrank}
          className="relative flex size-11 shrink-0 items-center justify-center rounded-full border bg-background outline-none transition-[scale] duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card active:scale-[0.96] disabled:cursor-not-allowed motion-reduce:transition-none"
        >
          <span
            ref={crankRef}
            aria-hidden="true"
            className="relative block size-7 rounded-full bg-muted shadow-[inset_0_0_0_1px_var(--border)]"
          >
            <span className="absolute top-1/2 left-1/2 h-1.5 w-[calc(50%+0.25rem)] -translate-y-1/2 rounded-full bg-muted-foreground/70" />
            <span className="absolute top-1/2 right-[-0.25rem] size-3 -translate-y-1/2 rounded-full bg-foreground" />
          </span>
        </button>

        <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
          {picked ? (
            <span className="text-foreground">{picked.label}</span>
          ) : (
            "Pick a colour"
          )}
        </span>

        {/* Tray: a recessed window the gumball drops into. */}
        <span
          aria-hidden="true"
          className="relative flex size-11 shrink-0 items-end justify-center overflow-hidden rounded-xl bg-muted pb-1 shadow-[inset_0_1px_3px_rgb(0_0_0/0.15)]"
        >
          <span
            ref={trayBallRef}
            style={picked ? ballStyle(picked.color) : undefined}
            className={cn(
              "size-8 rounded-full",
              picked ? "shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)]" : "opacity-0"
            )}
          />
        </span>
      </div>

      <span aria-live="polite" className="sr-only">
        {announce}
      </span>
    </div>
  );
};
