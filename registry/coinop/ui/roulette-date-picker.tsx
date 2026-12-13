"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";
import type { PlayOptions, SoundName } from "@/registry/coinop/lib/coinop";

/**
 * RouletteDatePicker: a date input played on a roulette wheel. The wheel
 * holds one pocket per day of the month. Tap a number (or drag the wheel and
 * let go) and the ball rolls round the track and drops into that day. Month
 * and year steppers change the wheel. Underneath is one real text input that
 * holds the date as YYYY-MM-DD, so typing, paste, autofill and form posts work.
 */

export type RouletteDatePickerStatus = "idle" | "success" | "error";

export interface RouletteDatePickerProps {
  /** Controlled value, an ISO date (YYYY-MM-DD) or "". */
  value?: string;
  /** Initial value when uncontrolled. */
  defaultValue?: string;
  /** Called on every change, with an ISO date or "". */
  onValueChange?: (value: string) => void;
  /** Called when the ball comes to rest on the picked day. */
  onLand?: (value: string) => void;
  /** Earliest date allowed (YYYY-MM-DD). */
  min?: string;
  /** Latest date allowed (YYYY-MM-DD). */
  max?: string;
  /** Month shown when there is no value (YYYY-MM). Defaults to this month. */
  defaultMonth?: string;
  /** Locale for month and weekday names. */
  locale?: string;
  /** Set to "success" or "error" after you check the date. */
  status?: RouletteDatePickerStatus;
  disabled?: boolean;
  required?: boolean;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Posts the value with a form. */
  name?: string;
  /** Goes on the text input, so `<label htmlFor>` works. */
  id?: string;
  /** Accessible name of the text input. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Accessible name of the wheel. */
  wheelLabel?: string;
  className?: string;
}

interface YM {
  m: number;
  y: number;
}
interface Ymd extends YM {
  d: number;
}
interface Pose {
  ballA: number;
  ballR: number;
  rot: number;
}
type Motion = "spin" | "roll" | "step" | "view" | "external";

const SIZE = 240;
const C = SIZE / 2;
const TRACK_OUT = 118;
const TRACK_IN = 100;
const TRACK_R = 109;
const BAND_IN = 74;
const NUMBER_R = 87;
const POCKET_IN = 54;
const POCKET_R = 64;
const BALL = 6;
/** Pointer travel below this counts as a tap, not a drag. */
const CLICK_PX = 6;
const FALLBACK: YM = { m: 1, y: 2026 };

// ---------------------------------------------------------------------------
// Dates, all in UTC so the server and the browser agree.
// ---------------------------------------------------------------------------

const pad = (n: number, width = 2) => String(n).padStart(width, "0");
const toIso = ({ y, m, d }: Ymd) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
const mod = (n: number, m: number) => ((n % m) + m) % m;
const daysIn = ({ y, m }: YM) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const sameMonth = (a: YM | null, b: YM) =>
  Boolean(a && a.y === b.y && a.m === b.m);
const utc = ({ y, m, d }: Ymd) => new Date(Date.UTC(y, m - 1, d));

const parseIso = (text: string | undefined): Ymd | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text ?? "");
  if (!match) {
    return null;
  }
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (m < 1 || m > 12 || d < 1 || d > daysIn({ m, y })) {
    return null;
  }
  return { d, m, y };
};

const parseYm = (text: string | undefined): YM | null => {
  const match = /^(\d{4})-(\d{2})/.exec(text ?? "");
  const m = Number(match?.[2]);
  return match && m >= 1 && m <= 12 ? { m, y: Number(match[1]) } : null;
};

const addMonths = ({ y, m }: YM, n: number): YM => {
  const total = y * 12 + (m - 1) + n;
  return { m: mod(total, 12) + 1, y: Math.floor(total / 12) };
};

const addDays = (ymd: Ymd, n: number): Ymd => {
  const date = utc({ ...ymd, d: ymd.d + n });
  return {
    d: date.getUTCDate(),
    m: date.getUTCMonth() + 1,
    y: date.getUTCFullYear(),
  };
};

const inRange = (iso: string, min?: string, max?: string) =>
  (!min || iso >= min) && (!max || iso <= max);

const clampIso = (iso: string, min?: string, max?: string) => {
  if (min && iso < min) {
    return min;
  }
  if (max && iso > max) {
    return max;
  }
  return iso;
};

/** Keeps digits only and puts the dashes back: 20260314 -> 2026-03-14. */
const formatDigits = (text: string) => {
  const digits = text.replaceAll(/\D/g, "").slice(0, 8);
  const parts = [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6, 8)];
  return parts.filter(Boolean).join("-");
};

const namesFor = (locale: string) => {
  const month = new Intl.DateTimeFormat(locale, {
    month: "long",
    timeZone: "UTC",
  });
  const full = new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
    timeZone: "UTC",
  });
  const day = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: "short",
  });
  return {
    full: (ymd: Ymd) => full.format(utc(ymd)),
    month: (ym: YM) => month.format(utc({ ...ym, d: 1 })),
    weekday: (ymd: Ymd) => day.format(utc(ymd)),
  };
};

/** The date a wheel key moves to, or null for keys the wheel ignores. */
const keyTarget = (
  key: string,
  shiftKey: boolean,
  base: Ymd,
  hasPick: boolean,
  shown: YM
): Ymd | null => {
  const days = daysIn(shown);
  switch (key) {
    case "ArrowRight":
    case "ArrowUp": {
      return hasPick ? addDays(base, 1) : base;
    }
    case "ArrowLeft":
    case "ArrowDown": {
      return hasPick ? addDays(base, -1) : base;
    }
    case "PageUp":
    case "PageDown": {
      const sign = key === "PageUp" ? -1 : 1;
      const target = addMonths(base, sign * (shiftKey ? 12 : 1));
      return { ...target, d: Math.min(base.d, daysIn(target)) };
    }
    case "Home": {
      return { ...shown, d: 1 };
    }
    case "End": {
      return { ...shown, d: days };
    }
    case "Enter":
    case " ": {
      return base;
    }
    default: {
      return null;
    }
  }
};

// ---------------------------------------------------------------------------
// Wheel geometry
// ---------------------------------------------------------------------------

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) =>
  t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
const shortest = (delta: number) => mod(delta + 180, 360) - 180;

const polar = (r: number, deg: number) => {
  const rad = (deg * Math.PI) / 180;
  // Rounded so the server and every browser print the same path.
  return `${(C + r * Math.sin(rad)).toFixed(2)} ${(C - r * Math.cos(rad)).toFixed(2)}`;
};

const sector = (inner: number, outer: number, a0: number, a1: number) =>
  `M${polar(outer, a0)}A${outer} ${outer} 0 0 1 ${polar(outer, a1)}L${polar(inner, a1)}A${inner} ${inner} 0 0 0 ${polar(inner, a0)}Z`;

/** Where the wheel and ball rest: the picked day under the marker, ball in it. */
const restPose = (view: YM, picked: Ymd | null): Pose =>
  picked && sameMonth(picked, view)
    ? { ballA: 0, ballR: POCKET_R, rot: (-(picked.d - 1) * 360) / daysIn(view) }
    : { ballA: 0, ballR: TRACK_R, rot: 0 };

/** The pocket index under the marker for a wheel rotation. */
const topIndex = (rot: number, days: number) =>
  mod(Math.round((-rot * days) / 360), days);

const subscribeToday = (onChange: () => void) => {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
};
const getToday = () => {
  const now = new Date();
  return toIso({
    d: now.getDate(),
    m: now.getMonth() + 1,
    y: now.getFullYear(),
  });
};
const getServerToday = () => "";

// ---------------------------------------------------------------------------
// Motion: the wheel and ball move by writing to the SVG directly, so a spin
// never re-renders React. The first render prints the resting pose.
// ---------------------------------------------------------------------------

interface RunOptions {
  duration: number;
  /** Extra clockwise wheel turns. */
  laps?: number;
  /** Extra counter-clockwise ball laps. */
  ballLaps?: number;
  /** Share of the run before the ball drops off the track. */
  dropAt?: number;
  ticks: boolean;
  done: () => void;
}

const useWheelMotion = (
  initial: Pose,
  days: number,
  sound: (name: SoundName, options?: PlayOptions) => void
) => {
  const pose = React.useRef<Pose>(initial);
  const wheelRef = React.useRef<SVGGElement>(null);
  const ballRef = React.useRef<SVGGElement>(null);
  const ballDotRef = React.useRef<SVGCircleElement>(null);
  const frame = React.useRef(0);
  const daysRef = React.useRef(days);

  React.useEffect(() => {
    daysRef.current = days;
  }, [days]);
  React.useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const apply = React.useCallback((next: Pose) => {
    pose.current = next;
    wheelRef.current?.setAttribute(
      "transform",
      `rotate(${next.rot} ${C} ${C})`
    );
    ballRef.current?.setAttribute(
      "transform",
      `rotate(${next.ballA} ${C} ${C})`
    );
    ballDotRef.current?.setAttribute("cy", String(C - next.ballR));
  }, []);

  const stop = React.useCallback(() => cancelAnimationFrame(frame.current), []);

  const run = React.useCallback(
    (to: Pose, options: RunOptions) => {
      cancelAnimationFrame(frame.current);
      const from = { ...pose.current };
      const {
        duration,
        laps = 0,
        ballLaps = 0,
        dropAt = 0,
        ticks,
        done,
      } = options;
      const dRot = laps
        ? mod(to.rot - from.rot, 360) + 360 * laps
        : shortest(to.rot - from.rot);
      const dBall = ballLaps
        ? -(mod(from.ballA - to.ballA, 360) + 360 * ballLaps)
        : shortest(to.ballA - from.ballA);
      const start = performance.now();
      let lastTop = topIndex(from.rot, daysRef.current);
      let lastTick = 0;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = easeOutCubic(t);
        const drop = dropAt ? Math.max(0, (t - dropAt) / (1 - dropAt)) : t;
        const rot = from.rot + dRot * eased;
        apply({
          ballA: from.ballA + dBall * eased,
          ballR: from.ballR + (to.ballR - from.ballR) * easeInOut(drop),
          rot,
        });
        const top = topIndex(rot, daysRef.current);
        if (ticks && top !== lastTop && now - lastTick > 32) {
          sound("wheelTick", { pitch: 0.9 + 0.2 * (1 - t) });
          lastTick = now;
        }
        lastTop = top;
        if (t < 1) {
          frame.current = requestAnimationFrame(tick);
        } else {
          done();
        }
      };
      frame.current = requestAnimationFrame(tick);
    },
    [apply, sound]
  );

  /** Reduced motion: jump, with a short fade so the change still reads. */
  const jump = React.useCallback(
    (to: Pose, done: () => void) => {
      cancelAnimationFrame(frame.current);
      apply(to);
      for (const el of [ballRef.current, wheelRef.current]) {
        el?.animate([{ opacity: 0.4 }, { opacity: 1 }], {
          duration: 160,
          easing: "ease-out",
        });
      }
      frame.current = requestAnimationFrame(done);
    },
    [apply]
  );

  return { apply, ballDotRef, ballRef, jump, pose, run, stop, wheelRef };
};

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

const Chevron = ({ dir }: { dir: "left" | "right" }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
    <path
      d={dir === "left" ? "M10 3 5 8l5 5" : "m6 3 5 5-5 5"}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

interface StepperProps {
  label: string;
  unit: string;
  text: string;
  width: string;
  disabled: boolean;
  prevDisabled: boolean;
  nextDisabled: boolean;
  onStep: (dir: -1 | 1) => void;
}

const BUTTON =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-md border bg-background text-foreground outline-none transition-[background-color,scale] duration-150 hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none";

const Stepper = ({
  label,
  unit,
  text,
  width,
  disabled,
  prevDisabled,
  nextDisabled,
  onStep,
}: StepperProps) => (
  <div role="group" aria-label={label} className="flex items-center gap-1">
    <button
      type="button"
      aria-label={`Previous ${unit}`}
      disabled={disabled || prevDisabled}
      onClick={() => onStep(-1)}
      className={BUTTON}
    >
      <Chevron dir="left" />
    </button>
    <span className={cn("text-center text-sm font-medium tabular-nums", width)}>
      {text}
    </span>
    <button
      type="button"
      aria-label={`Next ${unit}`}
      disabled={disabled || nextDisabled}
      onClick={() => onStep(1)}
      className={BUTTON}
    >
      <Chevron dir="right" />
    </button>
  </div>
);

interface WheelFaceProps {
  shown: YM;
  landedDay: number | null;
  initial: Pose;
  min?: string;
  max?: string;
  wheelRef: React.RefObject<SVGGElement | null>;
  ballRef: React.RefObject<SVGGElement | null>;
  ballDotRef: React.RefObject<SVGCircleElement | null>;
}

const WheelFace = ({
  shown,
  landedDay,
  initial,
  min,
  max,
  wheelRef,
  ballRef,
  ballDotRef,
}: WheelFaceProps) => {
  const days = daysIn(shown);
  const step = 360 / days;
  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      aria-hidden="true"
      className="block size-full overflow-visible"
    >
      <circle
        cx={C}
        cy={C}
        r={TRACK_OUT}
        className="fill-muted stroke-border"
      />
      <circle cx={C} cy={C} r={TRACK_IN} className="fill-none stroke-border" />
      <g ref={wheelRef} transform={`rotate(${initial.rot} ${C} ${C})`}>
        {Array.from({ length: days }, (_, i) => (
          <g
            key={i}
            className={cn(
              !inRange(toIso({ ...shown, d: i + 1 }), min, max) && "opacity-35"
            )}
          >
            <path
              d={sector(BAND_IN, TRACK_IN, (i - 0.5) * step, (i + 0.5) * step)}
              className={
                i % 2 === 0 ? "fill-foreground" : "fill-muted-foreground"
              }
            />
            <text
              x={C}
              y={C - NUMBER_R}
              transform={`rotate(${(i * step).toFixed(3)} ${C} ${C})`}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-background font-sans text-[11px] font-semibold tabular-nums"
            >
              {i + 1}
            </text>
          </g>
        ))}
        <circle cx={C} cy={C} r={BAND_IN} className="fill-card stroke-border" />
        {landedDay ? (
          <path
            d={sector(
              POCKET_IN,
              BAND_IN,
              (landedDay - 1.5) * step,
              (landedDay - 0.5) * step
            )}
            className="fill-coin/35"
          />
        ) : null}
        {Array.from({ length: days }, (_, i) => (
          <line
            key={i}
            x1={C}
            y1={C - POCKET_IN}
            x2={C}
            y2={C - BAND_IN}
            transform={`rotate(${((i - 0.5) * step).toFixed(3)} ${C} ${C})`}
            className="stroke-border"
            strokeWidth={1.5}
          />
        ))}
        <circle
          cx={C}
          cy={C}
          r={POCKET_IN}
          className="fill-background stroke-border"
        />
      </g>
      <g ref={ballRef} transform={`rotate(${initial.ballA} ${C} ${C})`}>
        <circle
          ref={ballDotRef}
          cx={C}
          cy={C - initial.ballR}
          r={BALL}
          className="fill-coin stroke-coin-ink"
          strokeWidth={1}
        />
      </g>
    </svg>
  );
};

/** The hub shows the day the ball landed on. */
const Hub = ({ day, weekday }: { day?: number; weekday: string }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
  >
    {day ? (
      <>
        <span className="text-3xl leading-none font-semibold tabular-nums">
          {day}
        </span>
        <span className="mt-1 text-xs text-muted-foreground">{weekday}</span>
      </>
    ) : (
      <span className="text-xs text-muted-foreground">Pick a day</span>
    )}
  </div>
);

const STATUS_RING: Record<RouletteDatePickerStatus, string> = {
  error:
    "border-destructive shadow-[0_0_0_3px_color-mix(in_oklab,var(--destructive)_25%,transparent)]",
  idle: "",
  success:
    "border-emerald-500 shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-emerald-500)_25%,transparent)]",
};

/** The first month that is known: the view, the value, defaultMonth, today, min. */
const shownMonth = (candidates: (YM | null)[]): YM => {
  const found = candidates.find(Boolean);
  return found ? { m: found.m, y: found.y } : { ...FALLBACK };
};

const inMonth = (ymd: Ymd | null, ym: YM) => (sameMonth(ymd, ym) ? ymd : null);

const wheelText = (
  names: ReturnType<typeof namesFor>,
  shown: YM,
  picked: Ymd | null
) =>
  picked
    ? names.full(picked)
    : `No day picked, ${names.month(shown)} ${shown.y}`;

// ---------------------------------------------------------------------------
// The input
// ---------------------------------------------------------------------------

/** Fills in the default props, kept apart so the component body stays small. */
const withDefaults = ({
  defaultValue = "",
  locale = "en-US",
  status = "idle",
  disabled = false,
  muted = false,
  "aria-label": ariaLabel = "Date",
  wheelLabel = "Day wheel",
  ...rest
}: RouletteDatePickerProps) => ({
  ...rest,
  ariaLabel,
  defaultValue,
  disabled,
  locale,
  muted,
  status,
  wheelLabel,
});

/** Pointer position relative to the wheel centre, as an angle and radius. */
const localPoint = (event: React.PointerEvent<HTMLDivElement>) => {
  const rect = event.currentTarget.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * SIZE - C;
  const y = ((event.clientY - rect.top) / rect.height) * SIZE - C;
  return { angle: (Math.atan2(x, -y) * 180) / Math.PI, r: Math.hypot(x, y) };
};

export const RouletteDatePicker = (props: RouletteDatePickerProps) => {
  const {
    value: valueProp,
    defaultValue,
    onValueChange,
    onLand,
    min,
    max,
    defaultMonth,
    locale,
    status,
    disabled,
    required,
    muted,
    name,
    id,
    ariaLabel,
    "aria-labelledby": ariaLabelledby,
    wheelLabel,
    className,
  } = withDefaults(props);
  const reduced = usePrefersReducedMotion();
  const today = React.useSyncExternalStore(
    subscribeToday,
    getToday,
    getServerToday
  );
  const uid = React.useId();
  const inputId = id ?? `${uid}-input`;
  const hintId = `${uid}-hint`;
  const label = ariaLabelledby ? undefined : ariaLabel;

  const [internal, setInternal] = React.useState(defaultValue);
  const value = valueProp ?? internal;
  const picked = parseIso(value);

  const [viewState, setView] = React.useState<YM | null>(null);
  const [draft, setDraft] = React.useState(value);
  const [seenValue, setSeenValue] = React.useState(value);
  const [landed, setLanded] = React.useState(value);
  const [announce, setAnnounce] = React.useState("");
  const [nonce, setNonce] = React.useState(0);

  // A new value from outside (or from a pick) resets the text and the view.
  if (value !== seenValue) {
    setSeenValue(value);
    setDraft(value);
    setView(null);
  }

  const todayYmd = parseIso(today);
  const shown = shownMonth([
    viewState,
    picked,
    parseYm(defaultMonth),
    todayYmd,
    parseYm(min),
  ]);
  const days = daysIn(shown);
  const names = React.useMemo(() => namesFor(locale), [locale]);

  const live = React.useRef({ muted, onLand, reduced });
  React.useEffect(() => {
    live.current = { muted, onLand, reduced };
  });

  const sound = React.useCallback(
    (soundName: SoundName, options?: PlayOptions) => {
      if (!live.current.muted) {
        play(soundName, options);
      }
    },
    []
  );

  const [initialPose] = React.useState(() => restPose(shown, picked));
  const motion = useWheelMotion(initialPose, days, sound);
  const nextMotion = React.useRef<Motion>("external");

  // Move to the resting pose whenever the shown month, the value or a pick changes.
  const restKey = `${shown.y}-${shown.m}|${value}|${nonce}`;
  const shownKey = React.useRef(restKey);
  React.useEffect(() => {
    if (restKey === shownKey.current) {
      return;
    }
    shownKey.current = restKey;
    const kind = nextMotion.current;
    nextMotion.current = "external";
    const ymd = parseIso(value);
    const target = restPose(shown, ymd);
    const rolls = kind === "spin" || kind === "roll";
    const settle = () => {
      if (rolls && target.ballR === POCKET_R) {
        sound("ballStop");
      }
      setLanded(value);
      if (kind === "view") {
        setAnnounce(`${names.month(shown)} ${shown.y}`);
      } else if (kind !== "external") {
        setAnnounce(ymd ? names.full(ymd) : "No date picked");
      }
      if (ymd && rolls) {
        live.current.onLand?.(value);
      }
    };

    if (live.current.reduced) {
      motion.jump(target, settle);
    } else if (rolls) {
      sound("ballRoll");
      motion.run(target, {
        ballLaps: kind === "spin" ? 2 : 1,
        done: settle,
        dropAt: 0.62,
        duration: kind === "spin" ? 1800 : 1000,
        laps: kind === "spin" ? 1 : 0,
        ticks: true,
      });
    } else {
      motion.run(target, {
        done: settle,
        duration: kind === "step" ? 160 : 280,
        ticks: kind !== "external",
      });
    }
    // restKey carries the month, the value and the pick count.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [restKey]);

  // Outcome feedback, once per status change.
  const cardRef = React.useRef<HTMLDivElement>(null);
  const lastStatus = React.useRef(status);
  React.useEffect(() => {
    if (status === lastStatus.current) {
      return;
    }
    lastStatus.current = status;
    if (status === "success") {
      sound("chime");
      return;
    }
    if (status !== "error") {
      return;
    }
    sound("deny");
    if (!live.current.reduced) {
      cardRef.current?.animate(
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
  }, [status, sound]);

  // ---------------------------------------------------------------------------
  // Picking
  // ---------------------------------------------------------------------------
  const pick = (iso: string, kind: Motion) => {
    nextMotion.current = kind;
    if (valueProp === undefined) {
      setInternal(iso);
    }
    if (iso !== value) {
      onValueChange?.(iso);
    }
    setView(null);
    setNonce((n) => n + 1);
  };

  const pickedInView = inMonth(picked, shown);
  const base: Ymd = pickedInView ??
    inMonth(todayYmd, shown) ?? { ...shown, d: 1 };

  const changeView = (months: number) => {
    nextMotion.current = "view";
    setView(addMonths(shown, months));
    sound("reelTick");
  };

  /** True when a whole month (or year) step would leave the allowed range. */
  const blocked = (months: number) => {
    const target = addMonths(shown, months);
    return months < 0
      ? Boolean(min && toIso({ ...target, d: daysIn(target) }) < min)
      : Boolean(max && toIso({ ...target, d: 1 }) > max);
  };

  const handleWheelKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const next = disabled
      ? null
      : keyTarget(
          event.key,
          event.shiftKey,
          base,
          Boolean(pickedInView),
          shown
        );
    if (!next) {
      return;
    }
    event.preventDefault();
    const iso = clampIso(toIso(next), min, max);
    const spin = event.key === "Enter" || event.key === " ";
    if (!spin && iso === value) {
      sound("deny", { volume: 0.5 });
      return;
    }
    pick(iso, spin ? "spin" : "step");
  };

  // ---------------------------------------------------------------------------
  // Pointer: drag turns the wheel, a tap on a number spins to it.
  // ---------------------------------------------------------------------------
  const drag = React.useRef<{
    id: number;
    x: number;
    y: number;
    angle: number;
    moved: boolean;
    lastTop: number;
  } | null>(null);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    motion.stop();
    drag.current = {
      angle: localPoint(event).angle,
      id: event.pointerId,
      lastTop: topIndex(motion.pose.current.rot, days),
      moved: false,
      x: event.clientX,
      y: event.clientY,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const { current } = drag;
    if (current?.id !== event.pointerId) {
      return;
    }
    const travel = Math.hypot(
      event.clientX - current.x,
      event.clientY - current.y
    );
    if (!current.moved && travel < CLICK_PX) {
      return;
    }
    if (!current.moved) {
      current.moved = true;
      // The ball hops out of its pocket onto the track while the wheel turns.
      motion.apply({ ...motion.pose.current, ballA: 0, ballR: TRACK_R });
    }
    const point = localPoint(event);
    if (point.r < 12) {
      return;
    }
    const rot = motion.pose.current.rot + shortest(point.angle - current.angle);
    current.angle = point.angle;
    motion.apply({ ...motion.pose.current, rot });
    const top = topIndex(rot, days);
    if (top !== current.lastTop) {
      current.lastTop = top;
      sound("wheelTick");
    }
  };

  const tapIndex = (event: React.PointerEvent<HTMLDivElement>) => {
    const point = localPoint(event);
    const { rot } = motion.pose.current;
    return point.r < POCKET_IN
      ? topIndex(rot, days)
      : mod(Math.round(((point.angle - rot) * days) / 360), days);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const { current } = drag;
    if (current?.id !== event.pointerId) {
      return;
    }
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const cancelled = event.type === "pointercancel";
    if (current.moved) {
      const day = topIndex(motion.pose.current.rot, days) + 1;
      const iso = clampIso(toIso({ ...shown, d: day }), min, max);
      pick(iso, cancelled ? "step" : "roll");
      return;
    }
    if (cancelled) {
      return;
    }
    const iso = toIso({ ...shown, d: tapIndex(event) + 1 });
    if (inRange(iso, min, max)) {
      pick(iso, "spin");
    } else {
      sound("deny");
    }
  };

  // ---------------------------------------------------------------------------
  // Typing
  // ---------------------------------------------------------------------------
  const draftOk = Boolean(parseIso(draft)) && inRange(draft, min, max);
  const draftInvalid = draft.length === 10 && !draftOk;

  const handleInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const text = formatDigits(event.target.value);
    setDraft(text);
    const ok = Boolean(parseIso(text)) && inRange(text, min, max);
    if (text === value) {
      return;
    }
    if (text === "" || ok) {
      pick(text, text ? "spin" : "step");
    } else if (text.length === 10) {
      setAnnounce(
        parseIso(text)
          ? "That date is out of range."
          : "That is not a real date."
      );
    }
  };

  const landedInView = inMonth(parseIso(landed), shown);

  return (
    <div
      ref={cardRef}
      role="group"
      aria-label={label}
      aria-labelledby={ariaLabelledby}
      data-slot="roulette-date-picker"
      data-status={status}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "relative inline-flex w-full max-w-[20rem] flex-col items-center gap-4 rounded-2xl border bg-card p-4 text-card-foreground shadow-sm transition-[border-color,box-shadow] duration-200 select-none data-[disabled]:opacity-50 sm:max-w-[22rem] sm:p-5",
        STATUS_RING[status],
        className
      )}
    >
      <input
        id={inputId}
        name={name}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="YYYY-MM-DD"
        pattern="\d{4}-\d{2}-\d{2}"
        maxLength={10}
        required={required}
        disabled={disabled}
        value={draft}
        onChange={handleInput}
        aria-label={label}
        aria-labelledby={ariaLabelledby}
        aria-describedby={hintId}
        aria-invalid={draftInvalid || status === "error" || undefined}
        className="h-11 w-full rounded-md border bg-background px-3 text-center font-mono text-base tabular-nums text-foreground outline-none transition-[border-color,box-shadow] select-text placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed aria-invalid:border-destructive"
      />

      <div className="relative size-64 shrink-0 sm:size-72">
        {/* Brass marker over the pocket the ball lands in. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 left-1/2 z-10 h-2.5 w-3.5 -translate-x-1/2 bg-coin [clip-path:polygon(0_0,100%_0,50%_100%)]"
        />
        <div
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={wheelLabel}
          aria-valuemin={1}
          aria-valuemax={days}
          aria-valuenow={pickedInView?.d}
          aria-valuetext={wheelText(names, shown, pickedInView)}
          aria-describedby={hintId}
          aria-disabled={disabled || undefined}
          onKeyDown={handleWheelKey}
          onPointerCancel={handlePointerUp}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="size-full cursor-grab touch-none rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-card active:cursor-grabbing aria-disabled:cursor-not-allowed"
        >
          <WheelFace
            shown={shown}
            landedDay={landedInView?.d ?? null}
            initial={initialPose}
            min={min}
            max={max}
            wheelRef={motion.wheelRef}
            ballRef={motion.ballRef}
            ballDotRef={motion.ballDotRef}
          />
          <Hub
            day={landedInView?.d}
            weekday={landedInView ? names.weekday(landedInView) : ""}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <Stepper
          label="Month"
          unit="month"
          text={names.month(shown)}
          width="w-24"
          disabled={disabled}
          prevDisabled={blocked(-1)}
          nextDisabled={blocked(1)}
          onStep={(dir) => changeView(dir)}
        />
        <Stepper
          label="Year"
          unit="year"
          text={String(shown.y)}
          width="w-12"
          disabled={disabled}
          prevDisabled={blocked(-12)}
          nextDisabled={blocked(12)}
          onStep={(dir) => changeView(dir * 12)}
        />
      </div>

      <p id={hintId} className="text-center text-xs text-muted-foreground">
        Tap a number, drag the wheel, or type the date.
      </p>
      <span aria-live="polite" className="sr-only">
        {announce}
      </span>
    </div>
  );
};
