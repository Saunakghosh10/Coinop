"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * WhackAMoleMultiselect: a checkbox group played as a whack-a-mole board.
 *
 * Every option is a mole in a hole. Bonk one to pick it and it stays up;
 * bonk it again and it ducks back down. Each hole is a real checkbox, so
 * Tab and Space, labels, form posts and screen readers work natively.
 */

export type WhackAMoleStatus = "idle" | "success" | "error";

export interface WhackAMoleOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface WhackAMoleMultiselectProps {
  options: readonly WhackAMoleOption[];
  /** Controlled value: the picked option values. */
  value?: string[];
  /** Initial value when uncontrolled. */
  defaultValue?: string[];
  /** Called with the new value on every change. */
  onValueChange?: (value: string[]) => void;
  /** Most moles that can be up at once. */
  max?: number;
  /** Set to "success" or "error" after you have checked the picks. */
  status?: WhackAMoleStatus;
  disabled?: boolean;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Posts every picked value under this name with a form. */
  name?: string;
  /** Goes on the group, so `aria-labelledby` from elsewhere can point at it. */
  id?: string;
  className?: string;
  /** Accessible name of the group. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

interface MoleProps {
  option: WhackAMoleOption;
  checked: boolean;
  disabled: boolean;
  reduced: boolean;
  invalid: boolean;
  name?: string;
  /** Returns false when the board refuses the change (it is full). */
  onToggle: (option: WhackAMoleOption, next: boolean) => boolean;
}

const Mole = ({
  option,
  checked,
  invalid,
  disabled,
  reduced,
  name,
  onToggle,
}: MoleProps) => {
  const moleRef = React.useRef<HTMLSpanElement>(null);
  const malletRef = React.useRef<HTMLSpanElement>(null);

  const bonk = (next: boolean) => {
    const mole = moleRef.current;
    const mallet = malletRef.current;
    if (reduced || !mole) {
      mole?.animate([{ opacity: 0.4 }, { opacity: 1 }], {
        duration: 160,
        easing: "ease-out",
      });
      return;
    }
    mallet?.animate(
      [
        { opacity: 0, transform: "rotate(-50deg)" },
        { offset: 0.45, opacity: 1, transform: "rotate(8deg)" },
        { offset: 0.7, opacity: 1, transform: "rotate(0deg)" },
        { opacity: 0, transform: "rotate(-30deg)" },
      ],
      { duration: 320, easing: "ease-out" }
    );
    // Squash under the mallet. The rise or duck is the CSS translate
    // transition, so the two compose instead of fighting.
    mole.animate(
      [
        { transform: "scale(1, 1)" },
        { offset: 0.3, transform: "scale(1.14, 0.76)" },
        { offset: 0.7, transform: next ? "scale(0.96, 1.06)" : "scale(1, 1)" },
        { transform: "scale(1, 1)" },
      ],
      { duration: 380, easing: EASE }
    );
  };

  return (
    <label
      data-checked={checked ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      className="group/mole relative flex min-h-11 min-w-11 cursor-pointer touch-manipulation flex-col items-center gap-2 rounded-xl p-2 outline-none select-none has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50"
    >
      <input
        type="checkbox"
        name={name}
        value={option.value}
        checked={checked}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        onChange={(event) => {
          const next = event.currentTarget.checked;
          if (onToggle(option, next)) {
            bonk(next);
          }
        }}
        className="peer sr-only"
      />
      <span aria-hidden="true" className="relative block h-20 w-20">
        {/* The hole: a dark ellipse the mole climbs out of. */}
        <span className="absolute inset-x-0 bottom-0 h-7 rounded-[50%] bg-foreground/25 shadow-[inset_0_3px_6px_color-mix(in_oklab,var(--foreground)_35%,transparent)] dark:bg-black/60" />
        {/* Clips the mole at the hole's centre line. */}
        <span className="absolute inset-x-2.5 top-0 bottom-3.5 overflow-hidden">
          <span
            ref={moleRef}
            className={cn(
              "absolute inset-x-1 top-1 bottom-0 origin-bottom rounded-t-[999px] bg-muted-foreground",
              !reduced &&
                "transition-[translate] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]",
              checked && "translate-y-0",
              !checked && "translate-y-[62%]",
              // Peeks out when hovered or focused, so it reads as pressable.
              !checked &&
                !disabled &&
                "group-hover/mole:translate-y-[46%] group-has-[:focus-visible]/mole:translate-y-[46%]"
            )}
          >
            {/* Eyes and a brass nose. */}
            <span className="absolute top-[26%] left-[28%] size-1.5 rounded-full bg-background" />
            <span className="absolute top-[26%] right-[28%] size-1.5 rounded-full bg-background" />
            <span className="absolute top-[38%] left-1/2 h-1.5 w-2.5 -translate-x-1/2 rounded-full bg-amber-400" />
            {/* The picked badge on its chest. */}
            <span
              className={cn(
                "absolute top-[56%] left-1/2 flex size-5 -translate-x-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground opacity-0 transition-opacity duration-150",
                checked && "opacity-100"
              )}
            >
              <svg viewBox="0 0 12 12" className="size-3" fill="none">
                <path
                  d="M2.5 6.2 5 8.5l4.5-5"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </span>
        </span>
        {/* Front lip of the hole, over the mole's feet. */}
        <span
          className={cn(
            "absolute inset-x-0 bottom-0 h-3.5 rounded-b-[50%] border-b-2 border-border bg-card transition-colors duration-150",
            checked && "border-primary"
          )}
        />
        {/* The mallet, only seen mid-bonk. */}
        {!reduced && (
          <span
            ref={malletRef}
            className="pointer-events-none absolute -top-3 -right-3 h-10 w-10 origin-bottom-right opacity-0"
          >
            <span className="absolute right-1 bottom-0 h-8 w-1.5 rounded-full bg-foreground/60" />
            <span className="absolute top-0 right-0 h-3.5 w-7 rounded-md bg-amber-400 shadow-[inset_0_-2px_0_rgb(0_0_0/0.2)]" />
          </span>
        )}
      </span>
      <span
        className={cn(
          "max-w-24 text-center text-sm leading-tight text-muted-foreground transition-colors duration-150",
          checked && "font-medium text-foreground"
        )}
      >
        {option.label}
      </span>
    </label>
  );
};

export const WhackAMoleMultiselect = ({
  options,
  value: valueProp,
  defaultValue = [],
  onValueChange,
  max,
  status = "idle",
  disabled = false,
  muted = false,
  name,
  id,
  className,
  "aria-label": ariaLabel = "Options",
  "aria-labelledby": ariaLabelledby,
}: WhackAMoleMultiselectProps) => {
  const reduced = usePrefersReducedMotion();
  const [internal, setInternal] = React.useState<string[]>(defaultValue);
  const value = valueProp ?? internal;
  const [message, setMessage] = React.useState("");
  const boardRef = React.useRef<HTMLDivElement>(null);
  const timers = React.useRef<number[]>([]);

  const live = React.useRef({ muted, reduced });
  React.useEffect(() => {
    live.current = { muted, reduced };
  }, [muted, reduced]);

  React.useEffect(
    () => () => {
      for (const t of timers.current) {
        window.clearTimeout(t);
      }
    },
    []
  );

  const sound = React.useCallback(
    (
      soundName: Parameters<typeof play>[0],
      playOptions?: Parameters<typeof play>[1],
      delay = 0
    ) => {
      if (live.current.muted) {
        return;
      }
      if (delay === 0) {
        play(soundName, playOptions);
        return;
      }
      timers.current.push(
        window.setTimeout(() => {
          if (!live.current.muted) {
            play(soundName, playOptions);
          }
        }, delay)
      );
    },
    []
  );

  const toggle = (option: WhackAMoleOption, next: boolean) => {
    const picked = value.includes(option.value);
    if (next === picked) {
      return false;
    }
    if (next && max !== undefined && value.length >= max) {
      sound("deny");
      setMessage(`Pick up to ${max}. Bonk one down first.`);
      return false;
    }
    // Keep the options' own order, so form posts and callbacks are stable.
    const nextValue = options
      .map((o) => o.value)
      .filter((v) => (v === option.value ? next : value.includes(v)));
    if (valueProp === undefined) {
      setInternal(nextValue);
    }
    onValueChange?.(nextValue);
    if (next) {
      sound("moleBonk");
      sound("molePop", undefined, 90);
    } else {
      sound("moleBonk", { pitch: 0.8, volume: 0.7 });
    }
    const count =
      max === undefined
        ? `${nextValue.length} picked`
        : `${nextValue.length} of ${max} picked`;
    setMessage(`${option.label} ${next ? "picked" : "cleared"}. ${count}.`);
    return true;
  };

  // Outcome feedback, once per status change.
  const lastStatus = React.useRef(status);
  React.useEffect(() => {
    if (status === lastStatus.current) {
      return;
    }
    lastStatus.current = status;
    const board = boardRef.current;
    if (status === "success") {
      sound("chime");
    } else if (status === "error") {
      sound("deny");
      if (board && !live.current.reduced) {
        board.animate(
          [
            { transform: "translateX(0)" },
            { transform: "translateX(-5px)" },
            { transform: "translateX(4px)" },
            { transform: "translateX(-2px)" },
            { transform: "translateX(0)" },
          ],
          { duration: 280, easing: "ease-out" }
        );
      }
    }
  }, [sound, status]);

  return (
    <div
      ref={boardRef}
      id={id}
      role="group"
      aria-label={ariaLabelledby ? undefined : ariaLabel}
      aria-labelledby={ariaLabelledby}
      data-slot="whack-a-mole-multiselect"
      data-status={status}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "relative inline-flex max-w-full flex-col gap-3 rounded-2xl border bg-card p-3 text-card-foreground shadow-sm transition-[border-color,box-shadow] duration-200 sm:p-4",
        status === "success" &&
          "border-emerald-500 shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-emerald-500)_25%,transparent)]",
        status === "error" &&
          "border-destructive shadow-[0_0_0_3px_color-mix(in_oklab,var(--destructive)_25%,transparent)]",
        className
      )}
    >
      <div className="flex flex-wrap justify-center gap-1 sm:gap-2">
        {options.map((option) => (
          <Mole
            key={option.value}
            option={option}
            checked={value.includes(option.value)}
            disabled={disabled || Boolean(option.disabled)}
            reduced={reduced}
            invalid={status === "error"}
            name={name}
            onToggle={toggle}
          />
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 border-t px-1 pt-2.5 text-xs text-muted-foreground">
        <span>Bonk a mole to pick it.</span>
        <span className="font-mono tabular-nums">
          {value.length}
          {max === undefined ? "" : `/${max}`}
        </span>
      </div>
      <span aria-live="polite" className="sr-only">
        {message}
      </span>
    </div>
  );
};
