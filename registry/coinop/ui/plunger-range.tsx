"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * PlungerRange: a number range input played as a pinball plunger.
 *
 * Pull the plunger back and let go: the further you pull, the further the
 * ball rolls, and where it stops is the value. Underneath is a real
 * `<input type="range">` (arrow keys, Home, End, Page Up and Page Down, form
 * posts) and a number field you can type into.
 */

export interface PlungerRangeProps {
  min?: number;
  max?: number;
  step?: number;
  /** Controlled value. */
  value?: number;
  /** Initial value when uncontrolled. Defaults to `min`. */
  defaultValue?: number;
  /** Called when the value changes: on release, on each key, or when a typed number is confirmed. */
  onValueChange?: (value: number) => void;
  disabled?: boolean;
  /** Marks the value as wrong, for example after form validation. */
  invalid?: boolean;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Posts the value with a form. */
  name?: string;
  /** Goes on the range input, so a `<label htmlFor>` works. */
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  /** Accessible name of the number field. */
  numberLabel?: string;
  /** Short line shown above the plunger. */
  hint?: string;
}

const W = 360;
const H = 118;
/** The SVG starts just above the stop marker, so no band sits under the hint. */
const VIEW_TOP = 34;
const LANE_Y = 66;
const PLATE_X = 64;
const TIP_X = 112;
const MAX_PULL = 30;
const BALL_R = 9;
const LAUNCH_X = TIP_X + BALL_R;
const X0 = 148;
const X1 = W - 24;
/** CSS pixels of drag for a full pull. */
const DRAG_RANGE = 180;
const RELEASE_MS = 70;
const RETURN_MS = 200;
const AUTOPULL_MS = 320;
const NUDGE_MS = 180;

type Phase = "idle" | "return" | "pull" | "autopull" | "fire" | "roll";

interface Sim {
  phase: Phase;
  start: number;
  /** Ball centre, in SVG units. */
  ballX: number;
  rot: number;
  pull: number;
  /** Where a tween starts and ends. */
  fromX: number;
  toX: number;
  fromPull: number;
  toPull: number;
  dur: number;
  /** The value the ball is heading for. */
  target: number;
}

const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));
const fracFromDrag = (startX: number, clientX: number) =>
  clamp((startX - clientX) / DRAG_RANGE, 0, 1);
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

const decimals = (n: number) => {
  const text = String(n);
  const dot = text.indexOf(".");
  return dot === -1 ? 0 : text.length - dot - 1;
};

const springPath = (to: number) => {
  const from = PLATE_X + 6;
  const coils = 7;
  const points = [`M${from} ${LANE_Y}`];
  for (let i = 0; i < coils * 2; i += 1) {
    const x = from + ((to - from) * (i + 0.5)) / (coils * 2);
    points.push(`L${x.toFixed(2)} ${LANE_Y + (i % 2 === 0 ? -8 : 8)}`);
  }
  points.push(`L${to} ${LANE_Y}`);
  return points.join(" ");
};

export const PlungerRange = ({
  min = 0,
  max = 100,
  step = 1,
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
  numberLabel = "Exact value",
  hint = "Pull the plunger and let go",
}: PlungerRangeProps) => {
  const reduced = usePrefersReducedMotion();
  const uid = React.useId().replaceAll(":", "");

  const snap = React.useCallback(
    (n: number) => {
      const stepped = min + Math.round((n - min) / step) * step;
      return Number(clamp(stepped, min, max).toFixed(decimals(step)));
    },
    [min, max, step]
  );

  const [internal, setInternal] = React.useState(() =>
    snap(defaultValue ?? min)
  );
  const value = snap(valueProp ?? internal);
  const [preview, setPreview] = React.useState<number | null>(null);
  const [draft, setDraft] = React.useState<string | null>(null);

  const xFor = React.useCallback(
    (n: number) => X0 + ((n - min) / (max - min || 1)) * (X1 - X0),
    [min, max]
  );

  const live = React.useRef({ disabled, muted, reduced });
  live.current = { disabled, muted, reduced };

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

  const svgRef = React.useRef<SVGSVGElement>(null);
  // Ruler numbers never render below 11 CSS pixels, even when the SVG is
  // scaled down on a phone.
  const [labelSize, setLabelSize] = React.useState(11);
  React.useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) {
      return;
    }
    const fit = () => {
      const { width } = svg.getBoundingClientRect();
      if (width > 0) {
        setLabelSize(Math.max(11, (11 * W) / width));
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);
  const rangeRef = React.useRef<HTMLInputElement>(null);
  const knobRef = React.useRef<SVGGElement>(null);
  const springRef = React.useRef<SVGPathElement>(null);
  const ballRef = React.useRef<SVGGElement>(null);
  const spinRef = React.useRef<SVGGElement>(null);
  const frame = React.useRef(0);
  const sim = React.useRef<Sim>({
    ballX: xFor(value),
    dur: 0,
    fromPull: 0,
    fromX: 0,
    phase: "idle",
    pull: 0,
    rot: 0,
    start: 0,
    target: value,
    toPull: 0,
    toX: 0,
  });
  const drag = React.useRef<{
    x: number;
    pulling: boolean;
    lastBucket: number;
  } | null>(null);

  const paint = React.useCallback(() => {
    const s = sim.current;
    knobRef.current?.setAttribute("transform", `translate(${-s.pull} 0)`);
    springRef.current?.setAttribute("d", springPath(TIP_X - 4 - s.pull));
    ballRef.current?.setAttribute(
      "transform",
      `translate(${s.ballX.toFixed(2)} ${LANE_Y})`
    );
    spinRef.current?.setAttribute("transform", `rotate(${s.rot.toFixed(1)})`);
  }, []);

  const moveBall = (s: Sim, x: number) => {
    // Rolling without slipping: the turn matches the distance travelled.
    s.rot += ((x - s.ballX) / BALL_R) * (180 / Math.PI);
    s.ballX = x;
  };

  const tick = React.useCallback(
    (now: number) => {
      const s = sim.current;
      const t = s.dur > 0 ? clamp((now - s.start) / s.dur, 0, 1) : 1;
      let next: Phase | null = null;

      switch (s.phase) {
        case "return": {
          const to = LAUNCH_X - s.pull;
          moveBall(s, s.fromX + (to - s.fromX) * easeInOut(t));
          if (t >= 1) {
            next = drag.current?.pulling ? "pull" : "idle";
          }
          break;
        }
        case "pull": {
          moveBall(s, LAUNCH_X - s.pull);
          break;
        }
        case "autopull": {
          s.pull = s.fromPull + (s.toPull - s.fromPull) * easeInOut(t);
          moveBall(s, LAUNCH_X - s.pull);
          if (t >= 1) {
            next = "fire";
          }
          break;
        }
        case "fire": {
          // The rod snaps forward, then the ball rolls out on its own.
          const rod = clamp((now - s.start) / RELEASE_MS, 0, 1);
          s.pull = s.fromPull * (1 - rod) ** 2;
          if (rod < 1) {
            moveBall(s, LAUNCH_X - s.pull);
          } else {
            const roll = clamp((now - s.start - RELEASE_MS) / s.dur, 0, 1);
            moveBall(s, LAUNCH_X + (s.toX - LAUNCH_X) * easeOutCubic(roll));
            if (roll >= 1) {
              sound("ballStop");
              next = "idle";
            }
          }
          break;
        }
        case "roll": {
          moveBall(s, s.fromX + (s.toX - s.fromX) * easeOutCubic(t));
          if (t >= 1) {
            next = "idle";
          }
          break;
        }
        default: {
          break;
        }
      }

      if (next === "fire") {
        s.phase = "fire";
        s.start = now;
        s.fromPull = s.pull;
        s.dur = 260 + (520 * Math.abs(s.toX - LAUNCH_X)) / (X1 - X0);
        sound("plungerFire");
        sound("ballRoll", { volume: 0.6 + (0.6 * s.fromPull) / MAX_PULL });
      } else if (next) {
        s.phase = next;
      }

      paint();
      frame.current =
        s.phase === "idle" || s.phase === "pull"
          ? 0
          : requestAnimationFrame(tick);
    },
    [paint, sound]
  );

  const run = React.useCallback(() => {
    if (frame.current === 0) {
      frame.current = requestAnimationFrame(tick);
    }
  }, [tick]);

  React.useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    []
  );

  // Paint the resting ball once the SVG exists.
  React.useLayoutEffect(() => {
    paint();
  }, [paint]);

  /** Roll the ball to a value without the plunger, as keys and outside changes do. */
  const rollTo = React.useCallback(
    (next: number) => {
      const s = sim.current;
      s.target = next;
      s.pull = 0;
      if (live.current.reduced) {
        s.phase = "idle";
        s.ballX = xFor(next);
        paint();
        return;
      }
      s.phase = "roll";
      s.start = performance.now();
      s.fromX = s.ballX;
      s.toX = xFor(next);
      s.dur = NUDGE_MS + Math.min(240, Math.abs(s.toX - s.fromX) * 2);
      run();
    },
    [paint, run, xFor]
  );

  /** Pull the plunger to the right depth for a value, then fire. */
  const shootTo = React.useCallback(
    (next: number) => {
      const s = sim.current;
      s.target = next;
      if (live.current.reduced) {
        s.phase = "idle";
        s.pull = 0;
        s.ballX = xFor(next);
        paint();
        sound("ballStop");
        return;
      }
      s.phase = "autopull";
      s.start = performance.now();
      s.fromPull = s.pull;
      s.toPull = MAX_PULL * ((next - min) / (max - min || 1));
      s.toX = xFor(next);
      s.dur = AUTOPULL_MS;
      sound("springCreak");
      run();
    },
    [max, min, paint, run, sound, xFor]
  );

  const commit = React.useCallback(
    (next: number) => {
      if (valueProp === undefined) {
        setInternal(next);
      }
      if (next !== value) {
        onValueChange?.(next);
      }
    },
    [onValueChange, value, valueProp]
  );

  // A value from outside (a key, a reset, a parent) rolls the ball there.
  React.useEffect(() => {
    if (sim.current.target !== value) {
      rollTo(value);
    }
  }, [rollTo, value]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0) {
      return;
    }
    event.preventDefault();
    // A script focus counts as keyboard focus, so say it is not: the ring is
    // only for keyboard users.
    rangeRef.current?.focus({ focusVisible: false, preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { lastBucket: 0, pulling: false, x: event.clientX };
  };

  const startPull = () => {
    const s = sim.current;
    if (drag.current) {
      drag.current.pulling = true;
    }
    if (live.current.reduced) {
      s.phase = "pull";
      return;
    }
    s.phase = "return";
    s.start = performance.now();
    s.fromX = s.ballX;
    s.toX = LAUNCH_X;
    s.dur = Math.abs(s.ballX - LAUNCH_X) < 2 ? 0 : RETURN_MS;
    if (s.dur > 0) {
      sound("ballNudge");
    }
    run();
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const { current } = drag;
    if (!current) {
      return;
    }
    if (!current.pulling) {
      if (current.x - event.clientX < 4) {
        return;
      }
      startPull();
    }
    const frac = fracFromDrag(current.x, event.clientX);
    const next = snap(min + frac * (max - min));
    setPreview(next);
    setDraft(null);
    const bucket = Math.round(frac * 12);
    if (bucket !== current.lastBucket) {
      current.lastBucket = bucket;
      sound("springCreak", { pitch: 0.9 + frac * 0.4 });
    }
    const s = sim.current;
    if (live.current.reduced) {
      return;
    }
    s.pull = frac * MAX_PULL;
    if (s.phase === "pull" || s.phase === "idle") {
      s.phase = "pull";
      moveBall(s, LAUNCH_X - s.pull);
      paint();
    }
  };

  const endDrag = (
    event: React.PointerEvent<HTMLDivElement>,
    cancelled: boolean
  ) => {
    const { current } = drag;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (!current) {
      return;
    }
    setPreview(null);
    const s = sim.current;

    if (!current.pulling) {
      // A plain click on the lane rolls the ball to that spot.
      const svg = svgRef.current;
      if (cancelled || !svg) {
        return;
      }
      const rect = svg.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * W;
      if (x >= X0 - 12) {
        const next = snap(
          min + ((clamp(x, X0, X1) - X0) / (X1 - X0)) * (max - min)
        );
        sound("ballNudge");
        commit(next);
        rollTo(next);
      }
      return;
    }

    if (cancelled) {
      rollTo(value);
      return;
    }
    const frac = fracFromDrag(current.x, event.clientX);
    const next = snap(min + frac * (max - min));
    s.target = next;
    commit(next);
    if (live.current.reduced) {
      s.phase = "idle";
      s.pull = 0;
      s.ballX = xFor(next);
      paint();
      sound("ballStop");
      return;
    }
    s.toX = xFor(next);
    s.fromPull = s.pull;
    s.toPull = s.pull;
    s.phase = "autopull";
    s.start = performance.now() - AUTOPULL_MS;
    s.dur = AUTOPULL_MS;
    run();
  };

  const confirmDraft = () => {
    if (draft === null) {
      return;
    }
    setDraft(null);
    const parsed = Number.parseFloat(draft);
    if (Number.isNaN(parsed)) {
      return;
    }
    const next = snap(parsed);
    commit(next);
    shootTo(next);
  };

  const shown = draft ?? String(preview ?? value);
  const showMarker = preview !== null;

  return (
    <div
      data-slot="plunger-range"
      data-disabled={disabled ? "" : undefined}
      data-invalid={invalid ? "" : undefined}
      className={cn(
        "bg-card text-card-foreground relative flex w-full max-w-[400px] flex-col gap-1 rounded-2xl border p-3 shadow-sm transition-[border-color,box-shadow] duration-200 select-none",
        "has-[input[type=range]:focus-visible]:ring-ring has-[input[type=range]:focus-visible]:ring-offset-background has-[input[type=range]:focus-visible]:ring-2 has-[input[type=range]:focus-visible]:ring-offset-2",
        "data-[invalid]:border-destructive data-[invalid]:shadow-[0_0_0_3px_color-mix(in_oklab,var(--destructive)_25%,transparent)] data-[disabled]:opacity-50",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3 pl-1">
        <span className="text-muted-foreground text-xs">{hint}</span>
        <input
          type="number"
          inputMode="decimal"
          aria-label={numberLabel}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          min={min}
          max={max}
          step={step}
          value={shown}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={confirmDraft}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              confirmDraft();
            } else if (event.key === "Escape" && draft !== null) {
              event.preventDefault();
              setDraft(null);
            }
          }}
          className="h-11 w-[4.75rem] [appearance:textfield] rounded-lg bg-neutral-950 px-2.5 text-right font-mono text-lg font-semibold text-amber-300 tabular-nums shadow-[inset_0_1px_3px_rgb(0_0_0/0.6)] outline-none select-text focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed dark:bg-black [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
      </div>

      <div
        className={cn(
          "relative touch-none",
          disabled ? "cursor-not-allowed" : "cursor-ew-resize"
        )}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => endDrag(event, false)}
        onPointerCancel={(event) => endDrag(event, true)}
      >
        <svg
          ref={svgRef}
          viewBox={`0 ${VIEW_TOP} ${W} ${H - VIEW_TOP}`}
          aria-hidden="true"
          className="block h-auto w-full overflow-visible"
        >
          <defs>
            <radialGradient id={`${uid}-ball`} cx="0.35" cy="0.3" r="0.75">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.35" stopColor="#d4d4d8" />
              <stop offset="0.8" stopColor="#71717a" />
              <stop offset="1" stopColor="#3f3f46" />
            </radialGradient>
          </defs>

          {/* Lane */}
          <rect
            x={PLATE_X - 4}
            y={LANE_Y - 15}
            width={W - PLATE_X - 8}
            height={30}
            rx={15}
            className="fill-muted stroke-border"
          />
          <line
            x1={TIP_X}
            x2={W - 20}
            y1={LANE_Y + BALL_R + 0.5}
            y2={LANE_Y + BALL_R + 0.5}
            className="stroke-foreground/10"
          />

          {/* Ruler */}
          {Array.from({ length: 11 }, (_, i) => {
            const x = X0 + ((X1 - X0) * i) / 10;
            return (
              <line
                key={x}
                x1={x}
                x2={x}
                y1={LANE_Y + 21}
                y2={LANE_Y + (i % 5 === 0 ? 29 : 25)}
                className="stroke-muted-foreground/60"
              />
            );
          })}
          {[min, (min + max) / 2, max].map((n, i) => (
            <text
              key={n}
              x={X0 + ((X1 - X0) * i) / 2}
              y={LANE_Y + 44}
              textAnchor="middle"
              fontSize={labelSize}
              className="fill-muted-foreground font-mono tabular-nums"
            >
              {snap(n)}
            </text>
          ))}

          {/* Where the ball will stop, while pulling */}
          <g
            transform={`translate(${xFor(preview ?? value)} ${LANE_Y - 22})`}
            className={cn(
              "transition-opacity duration-150",
              showMarker ? "opacity-100" : "opacity-0"
            )}
          >
            <path d="M-5 -6 L5 -6 L0 1 Z" className="fill-amber-500" />
          </g>

          {/* Plunger: plate, spring, rod and knob */}
          <path
            ref={springRef}
            d={springPath(TIP_X - 4)}
            fill="none"
            strokeWidth={1.75}
            strokeLinejoin="round"
            className="stroke-muted-foreground"
          />
          <g ref={knobRef}>
            <line
              x1={26}
              x2={TIP_X - 4}
              y1={LANE_Y}
              y2={LANE_Y}
              strokeWidth={3}
              strokeLinecap="round"
              className="stroke-muted-foreground"
            />
            <rect
              x={TIP_X - 6}
              y={LANE_Y - 8}
              width={6}
              height={16}
              rx={2}
              className="fill-muted-foreground"
            />
            <rect
              x={14}
              y={LANE_Y - 15}
              width={18}
              height={30}
              rx={7}
              className="fill-foreground"
            />
            <rect
              x={17}
              y={LANE_Y - 11}
              width={3}
              height={22}
              rx={1.5}
              className="fill-background/25"
            />
          </g>
          <rect
            x={PLATE_X}
            y={LANE_Y - 18}
            width={6}
            height={36}
            rx={2}
            className="fill-foreground/80"
          />

          {/* Ball */}
          <g ref={ballRef} transform={`translate(${xFor(value)} ${LANE_Y})`}>
            <ellipse
              cx={0}
              cy={BALL_R}
              rx={BALL_R * 0.9}
              ry={2}
              className="fill-foreground/20"
            />
            <circle r={BALL_R} fill={`url(#${uid}-ball)`} />
            <g ref={spinRef}>
              <circle cx={0} cy={-BALL_R * 0.55} r={1.4} fill="#52525b" />
            </g>
          </g>
        </svg>

        <input
          ref={rangeRef}
          id={id}
          type="range"
          name={name}
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledby}
          aria-describedby={ariaDescribedby}
          aria-invalid={invalid || undefined}
          onChange={(event) => {
            const next = snap(Number(event.target.value));
            sound("ballNudge");
            commit(next);
          }}
          className="pointer-events-none absolute inset-0 size-full opacity-0"
        />
      </div>
    </div>
  );
};
