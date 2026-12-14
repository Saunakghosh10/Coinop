"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * MarqueeField: a form field whose label hangs on an arcade marquee sign.
 *
 * Wrap any one field (an input, a select, a textarea, another Coinop input).
 * The label is a real `<label>` tied to the field, and the message under it
 * is linked with `aria-describedby`. The bulbs warm up while the field has
 * focus, chase round and stay lit on success, and blink red on an error.
 */

export type MarqueeFieldStatus = "idle" | "success" | "error";

export interface MarqueeFieldProps {
  /** Text on the sign. */
  label: React.ReactNode;
  /** The field. A single element gets `id`, `aria-describedby` and `aria-invalid` added. */
  children: React.ReactNode;
  /** The field's id. Taken from the child when it has one, generated otherwise. */
  htmlFor?: string;
  /** Help text under the field. */
  description?: React.ReactNode;
  /** The result under the field: what is wrong, or that it passed. Announced politely. */
  message?: React.ReactNode;
  /** Set to "success" or "error" after you have checked the value. */
  status?: MarqueeFieldStatus;
  /** Adds a quiet "Required" note on the sign. */
  required?: boolean;
  /** Bulbs along the top and the bottom edge of the sign. */
  bulbs?: number;
  /** Silence this field only. The global mute still applies. */
  muted?: boolean;
  className?: string;
}

const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

interface FieldProps {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
}

/** What the bulbs show: the outcome first, then focus. */
const toBulbState = (status: MarqueeFieldStatus, focused: boolean) => {
  if (status !== "idle") {
    return status;
  }
  return focused ? "warm" : "off";
};

interface WireOptions {
  children: React.ReactNode;
  htmlFor?: string;
  uid: string;
  descriptionId?: string;
  messageId?: string;
  invalid: boolean;
}

/** Ties the label, help text and message to a single child field. */
const wireField = ({
  children,
  htmlFor,
  uid,
  descriptionId,
  messageId,
  invalid,
}: WireOptions) => {
  const only =
    React.Children.count(children) === 1 ? React.Children.only(children) : null;
  const child = React.isValidElement<FieldProps>(only) ? only : null;
  const fieldId = htmlFor ?? child?.props.id ?? `${uid}-field`;
  if (!child) {
    return { field: children, fieldId };
  }
  const describedBy =
    [child.props["aria-describedby"], descriptionId, messageId]
      .filter(Boolean)
      .join(" ") || undefined;
  const field = React.cloneElement(child, {
    "aria-describedby": describedBy,
    "aria-invalid": child.props["aria-invalid"] ?? (invalid || undefined),
    id: fieldId,
  });
  return { field, fieldId };
};

/** Bulb positions round the sign, in chase order: top, right, bottom, left. */
const layoutBulbs = (perRow: number) => {
  const out: {
    id: string;
    side: "top" | "right" | "bottom" | "left";
    at: number;
  }[] = [];
  for (let i = 0; i < perRow; i += 1) {
    out.push({ at: i / (perRow - 1), id: `t${i}`, side: "top" });
  }
  out.push({ at: 0.5, id: "r", side: "right" });
  for (let i = perRow - 1; i >= 0; i -= 1) {
    out.push({ at: i / (perRow - 1), id: `b${i}`, side: "bottom" });
  }
  out.push({ at: 0.5, id: "l", side: "left" });
  return out;
};

/** Bulb centres sit half a rem in from the sign's edge. */
const INSET = "0.5rem";
const bulbPosition = (
  side: "top" | "right" | "bottom" | "left",
  at: number
): React.CSSProperties => {
  if (side === "top" || side === "bottom") {
    return {
      left: `calc(1rem + (100% - 2rem) * ${at})`,
      top: side === "top" ? INSET : `calc(100% - ${INSET})`,
    };
  }
  return {
    left: side === "left" ? INSET : `calc(100% - ${INSET})`,
    top: "50%",
  };
};

export const MarqueeField = ({
  label,
  children,
  htmlFor,
  description,
  message,
  status = "idle",
  required = false,
  bulbs = 12,
  muted = false,
  className,
}: MarqueeFieldProps) => {
  const reduced = usePrefersReducedMotion();
  const uid = React.useId();
  const descriptionId = `${uid}-description`;
  const messageId = `${uid}-message`;
  const [focused, setFocused] = React.useState(false);
  const bulbRefs = React.useRef<(HTMLSpanElement | null)[]>([]);
  const signRef = React.useRef<HTMLDivElement>(null);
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
      name: Parameters<typeof play>[0],
      options?: Parameters<typeof play>[1],
      delay = 0
    ) => {
      const run = () => {
        if (!live.current.muted) {
          play(name, options);
        }
      };
      if (delay === 0) {
        run();
      } else {
        timers.current.push(window.setTimeout(run, delay));
      }
    },
    []
  );

  const perRow = Number.isFinite(bulbs) ? Math.max(4, Math.round(bulbs)) : 12;
  const layout = React.useMemo(() => layoutBulbs(perRow), [perRow]);

  const { field, fieldId } = wireField({
    children,
    descriptionId: description ? descriptionId : undefined,
    htmlFor,
    invalid: status === "error",
    messageId: message ? messageId : undefined,
    uid,
  });

  // Outcome feedback, once per status change.
  const lastStatus = React.useRef(status);
  React.useEffect(() => {
    if (status === lastStatus.current) {
      return;
    }
    lastStatus.current = status;
    const still = live.current.reduced;
    const lit = bulbRefs.current
      .slice(0, layout.length)
      .filter((bulb): bulb is HTMLSpanElement => bulb !== null);
    // A new outcome replaces the last one: stop its queued sounds and lights.
    for (const t of timers.current) {
      window.clearTimeout(t);
    }
    timers.current = [];
    for (const bulb of lit) {
      for (const animation of bulb.getAnimations()) {
        animation.cancel();
      }
    }
    if (status === "success") {
      const step = 28;
      if (still) {
        for (const bulb of lit) {
          bulb.animate([{ opacity: 0.3 }, { opacity: 1 }], {
            duration: 180,
            easing: "ease-out",
          });
        }
      } else {
        // Chase round the sign once, then hold lit.
        for (const [i, bulb] of lit.entries()) {
          bulb.animate(
            [
              { opacity: 0.25, transform: "scale(0.8)" },
              { opacity: 1, transform: "scale(1.25)" },
              { opacity: 1, transform: "scale(1)" },
            ],
            { delay: i * step, duration: 240, easing: EASE, fill: "backwards" }
          );
        }
      }
      // A soft tick every few bulbs, then the chime when the chase closes.
      const ticks = still ? 1 : Math.ceil(lit.length / 6);
      for (let i = 0; i < ticks; i += 1) {
        sound("bulbOn", { pitch: 1 + i * 0.06 }, i * step * 6);
      }
      sound("chime", undefined, still ? 60 : lit.length * step);
    } else if (status === "error") {
      sound("deny");
      for (const bulb of lit) {
        bulb.animate(
          still
            ? [{ opacity: 0.3 }, { opacity: 1 }]
            : [{ opacity: 1 }, { opacity: 0.15 }, { opacity: 1 }],
          still
            ? { duration: 180, easing: "ease-out" }
            : { duration: 300, easing: "steps(2, jump-none)", iterations: 3 }
        );
      }
    }
  }, [layout.length, sound, status]);

  const bulbState = toBulbState(status, focused);

  return (
    <div
      data-slot="marquee-field"
      data-status={status}
      className={cn("flex w-full max-w-sm flex-col gap-2", className)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setFocused(false);
        }
      }}
    >
      <div
        ref={signRef}
        className={cn(
          "relative rounded-xl border bg-card px-6 py-4 text-card-foreground shadow-sm transition-[border-color] duration-200",
          status === "success" && "border-emerald-500/70",
          status === "error" && "border-destructive/70"
        )}
      >
        {layout.map((bulb, i) => (
          <span
            key={bulb.id}
            ref={(el) => {
              bulbRefs.current[i] = el;
            }}
            aria-hidden="true"
            data-state={bulbState}
            style={bulbPosition(bulb.side, bulb.at)}
            className={cn(
              "pointer-events-none absolute size-1.5 -translate-1/2 rounded-full transition-[background-color,box-shadow] duration-200",
              "data-[state=off]:bg-muted-foreground/25",
              "data-[state=warm]:bg-amber-400/70",
              "data-[state=success]:bg-amber-400 data-[state=success]:shadow-[0_0_6px_1px_var(--color-amber-400)]",
              "data-[state=error]:bg-destructive"
            )}
          />
        ))}
        <div className="flex items-baseline justify-between gap-3">
          <label
            htmlFor={fieldId}
            className="font-display text-base font-medium text-foreground"
          >
            {label}
          </label>
          {required && (
            <span className="text-xs text-muted-foreground">Required</span>
          )}
        </div>
      </div>
      {field}
      {description && (
        <p id={descriptionId} className="text-xs text-muted-foreground">
          {description}
        </p>
      )}
      <p
        id={messageId}
        aria-live="polite"
        className={cn(
          "min-h-4 text-xs transition-opacity duration-150",
          message ? "opacity-100" : "opacity-0",
          status === "error" ? "text-destructive" : "text-muted-foreground",
          status === "success" && "text-emerald-600 dark:text-emerald-400"
        )}
      >
        {message}
      </p>
    </div>
  );
};
