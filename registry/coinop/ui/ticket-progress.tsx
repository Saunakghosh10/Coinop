"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * TicketProgress: step progress shown as prize tickets.
 *
 * Every completed step feeds one ticket out of the machine's slot. Underneath
 * is a real `<progress>` element, so screen readers get a native progress
 * bar, and a polite live region reads out each finished step.
 */

export interface TicketProgressProps {
  /** Completed steps, from 0 to `max`. */
  value: number;
  /** Total number of steps. */
  max?: number;
  /** Accessible name of the progress bar. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Goes on the native progress element. */
  id?: string;
  /** Text read out and shown for the current value. */
  getValueText?: (value: number, max: number) => string;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  className?: string;
}

const FEED_MS = 320;
const STAGGER_MS = 140;

const clamp = (n: number, max: number) =>
  Math.min(max, Math.max(0, Math.floor(Number.isFinite(n) ? n : 0)));

const defaultValueText = (value: number, max: number) =>
  value >= max ? `All ${max} steps done` : `${value} of ${max} steps done`;

export const TicketProgress = ({
  value: valueProp,
  max: maxProp = 5,
  "aria-label": ariaLabel = "Progress",
  "aria-labelledby": ariaLabelledby,
  id,
  getValueText = defaultValueText,
  muted = false,
  className,
}: TicketProgressProps) => {
  const reduced = usePrefersReducedMotion();
  const uid = React.useId();
  const max = Math.max(1, Math.floor(Number.isFinite(maxProp) ? maxProp : 5));
  const value = clamp(valueProp, max);
  const valueText = getValueText(value, max);
  const complete = value === max;

  const ticketRefs = React.useRef<(HTMLSpanElement | null)[]>([]);
  const timers = React.useRef<ReturnType<typeof setTimeout>[]>([]);
  const live = React.useRef({ muted, reduced });
  live.current = { muted, reduced };
  const [announce, setAnnounce] = React.useState("");

  React.useEffect(
    () => () => {
      for (const t of timers.current) {
        clearTimeout(t);
      }
    },
    []
  );

  // Feed out the new tickets, once per increase. The first render feeds
  // nothing, so a page that loads half done stays quiet.
  const lastValue = React.useRef(value);
  React.useEffect(() => {
    const before = lastValue.current;
    lastValue.current = value;
    if (value === before) {
      return;
    }
    for (const t of timers.current) {
      clearTimeout(t);
    }
    timers.current = [];
    setAnnounce(getValueText(value, max));
    if (value < before) {
      return;
    }
    const { muted: quiet, reduced: still } = live.current;
    for (let i = before; i < value; i += 1) {
      const delay = (i - before) * STAGGER_MS;
      const ticket = ticketRefs.current[i];
      if (still) {
        ticket?.animate([{ opacity: 0 }, { opacity: 1 }], {
          delay,
          duration: 160,
          easing: "ease-out",
          fill: "backwards",
        });
      } else {
        ticket?.animate(
          [{ transform: "translateX(-100%)" }, { transform: "translateX(0)" }],
          {
            delay,
            duration: FEED_MS,
            easing: "cubic-bezier(0.23, 1, 0.32, 1)",
            fill: "backwards",
          }
        );
      }
      if (!quiet) {
        timers.current.push(
          setTimeout(
            () => play("ticketFeed", { pitch: 0.96 + (i % 3) * 0.04 }),
            delay
          )
        );
      }
    }
    if (value === max && !quiet) {
      timers.current.push(
        setTimeout(
          () => play("prize"),
          (value - before - 1) * STAGGER_MS + FEED_MS
        )
      );
    }
  }, [value, max, getValueText]);

  const cells = React.useMemo(
    () => Array.from({ length: max }, (_, i) => `${uid}-t${i}`),
    [max, uid]
  );

  return (
    <div
      data-slot="ticket-progress"
      data-complete={complete ? "" : undefined}
      className={cn(
        "flex w-full max-w-md flex-col gap-2 select-none",
        className
      )}
    >
      <progress
        id={id}
        value={value}
        max={max}
        aria-label={ariaLabelledby ? undefined : ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-valuetext={valueText}
        className="sr-only"
      />

      <div aria-hidden="true" className="flex items-stretch">
        {/* The machine: a counter and the slot the tickets come out of. */}
        <div className="relative z-10 flex shrink-0 flex-col items-center justify-center gap-1 rounded-xl border bg-card px-3 py-2 text-card-foreground shadow-sm">
          <span className="rounded-md bg-neutral-950 px-1.5 py-0.5 font-mono text-sm font-semibold text-coin tabular-nums dark:bg-black">
            {String(value).padStart(2, "0")}
          </span>
          <span className="text-[11px] text-muted-foreground">Tickets</span>
          {/* Slot on the right edge. */}
          <span className="absolute top-1/2 -right-px h-7 w-1 -translate-y-1/2 rounded-l-sm bg-foreground/70" />
        </div>

        {/* The strip. Overflow is clipped so tickets slide out of the slot. */}
        <div
          className="grid min-w-0 flex-1 items-center overflow-hidden py-1"
          style={{ gridTemplateColumns: `repeat(${max}, minmax(0, 1fr))` }}
        >
          {cells.map((cellId, i) => {
            const filled = i < value;
            return (
              <span key={cellId} className="relative h-9">
                <span
                  className={cn(
                    "absolute inset-0 rounded-[3px] border border-dashed border-border transition-opacity duration-150",
                    filled && "opacity-0"
                  )}
                />
                <span
                  ref={(el) => {
                    ticketRefs.current[i] = el;
                  }}
                  data-filled={filled ? "" : undefined}
                  className={cn(
                    "absolute inset-0 flex items-center justify-center bg-coin font-mono text-xs font-semibold text-[color-mix(in_oklab,var(--coin)_30%,black)] tabular-nums opacity-0 transition-opacity duration-150 data-[filled]:opacity-100",
                    // Perforation between tickets, and notched ends.
                    "[mask:radial-gradient(circle_at_0_50%,transparent_0.2rem,black_0.21rem)_left/51%_100%_no-repeat,radial-gradient(circle_at_100%_50%,transparent_0.2rem,black_0.21rem)_right/51%_100%_no-repeat]",
                    i > 0 &&
                      "border-l border-dashed border-l-[color-mix(in_oklab,var(--coin)_55%,black)]"
                  )}
                >
                  {i + 1}
                </span>
              </span>
            );
          })}
        </div>
      </div>

      <p
        aria-hidden="true"
        className={cn(
          "text-sm text-muted-foreground tabular-nums",
          complete && "text-foreground"
        )}
      >
        {valueText}
      </p>

      <span aria-live="polite" className="sr-only">
        {announce}
      </span>
    </div>
  );
};
