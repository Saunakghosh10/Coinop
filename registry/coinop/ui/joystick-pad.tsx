"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * JoystickPad: a 2D value (a focal point, a position) steered with an arcade
 * joystick.
 *
 * Push the stick and the point drifts that way, faster the further you push;
 * let go and the stick springs back to centre. Press or drag on the field to
 * put the point straight there. Underneath are two real
 * `<input type="range">` sliders, one per axis, so the arrow keys, screen
 * readers and form posts behave natively.
 */

export interface JoystickValue {
  x: number;
  y: number;
}

export interface JoystickPadProps {
  min?: number;
  max?: number;
  /** Both axes snap to this step. */
  step?: number;
  /** Controlled value. `y` grows downwards, as in CSS. */
  value?: JoystickValue;
  /** Initial value when uncontrolled. Defaults to the centre. */
  defaultValue?: JoystickValue;
  /** Called with the new point on every change. */
  onValueChange?: (value: JoystickValue) => void;
  /** Called when a drag, a stick push or a key press ends. */
  onValueCommit?: (value: JoystickValue) => void;
  disabled?: boolean;
  /** Marks the value as wrong, for example after form validation. */
  invalid?: boolean;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Posts both axes with a form, as `<name>-x` and `<name>-y`. */
  name?: string;
  /** Goes on the X slider, so a `<label htmlFor>` works. */
  id?: string;
  className?: string;
  /** Names the whole control. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Accessible names of the two sliders. */
  xLabel?: string;
  yLabel?: string;
}

/** Field and stick sizes in CSS pixels. */
const FIELD = 176;
const BASE = 128;
const KNOB = 52;
/** The point travels this far inside the field edge, so the 16px marker is
 * never clipped by the rounded, overflow-hidden field at the extremes. */
const INSET = 10;
/** How far the knob can travel from the centre. */
const THROW = (BASE - KNOB) / 2;
/** Seconds to cross the whole field at full push. */
const CROSS_SECONDS = 1.4;
/** Push below this fraction of the throw does nothing. */
const DEAD_ZONE = 0.12;
/** A tick plays each time the point crosses this fraction of the range. */
const TICK_EVERY = 0.05;

const decimalsOf = (n: number) => {
  const text = String(n);
  const dot = text.indexOf(".");
  return dot === -1 ? 0 : text.length - dot - 1;
};

type Drag =
  | { kind: "field"; pointerId: number }
  | { kind: "stick"; pointerId: number; originX: number; originY: number };

// eslint-disable-next-line complexity -- one component, many input paths
export const JoystickPad = ({
  min = 0,
  max = 100,
  step = 1,
  value: valueProp,
  defaultValue,
  onValueChange,
  onValueCommit,
  disabled = false,
  invalid = false,
  muted = false,
  name,
  id,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  xLabel = "X",
  yLabel = "Y",
}: JoystickPadProps) => {
  const reduced = usePrefersReducedMotion();
  const decimals = Math.max(decimalsOf(step), decimalsOf(min));
  const span = max - min || 1;

  const snap = React.useCallback(
    (n: number) => {
      const snapped = min + Math.round((n - min) / step) * step;
      return Number(Math.min(max, Math.max(min, snapped)).toFixed(decimals));
    },
    [min, max, step, decimals]
  );

  const centre = snap(min + span / 2);
  const [internal, setInternal] = React.useState<JoystickValue>(() => ({
    x: snap(defaultValue?.x ?? centre),
    y: snap(defaultValue?.y ?? centre),
  }));
  const value: JoystickValue = valueProp
    ? { x: snap(valueProp.x), y: snap(valueProp.y) }
    : internal;

  /** Knob offset from the centre in CSS pixels. */
  const [knob, setKnob] = React.useState({ x: 0, y: 0 });
  const [dragging, setDragging] = React.useState<Drag["kind"] | null>(null);
  const [focusAxis, setFocusAxis] = React.useState<"x" | "y" | null>(null);
  const [announce, setAnnounce] = React.useState("");

  const valueRef = React.useRef(value);
  /** The unsnapped point while the stick drifts, so slow pushes still move. */
  const exact = React.useRef(value);
  const drag = React.useRef<Drag | null>(null);
  const push = React.useRef({ x: 0, y: 0 });
  const frame = React.useRef(0);
  const fieldRef = React.useRef<HTMLDivElement>(null);
  const baseRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    valueRef.current = value;
    if (!drag.current) {
      exact.current = value;
    }
  });

  const sound = React.useCallback(
    (soundName: Parameters<typeof play>[0], pitch?: number) => {
      if (!muted) {
        play(soundName, { pitch });
      }
    },
    [muted]
  );

  const tickOf = React.useCallback(
    (n: number) => Math.floor((n - min) / (span * TICK_EVERY)),
    [min, span]
  );

  const commit = React.useCallback(
    (next: JoystickValue) => {
      const { current } = valueRef;
      if (next.x === current.x && next.y === current.y) {
        return;
      }
      if (
        tickOf(next.x) !== tickOf(current.x) ||
        tickOf(next.y) !== tickOf(current.y)
      ) {
        sound("stickTick");
      }
      valueRef.current = next;
      if (!valueProp) {
        setInternal(next);
      }
      onValueChange?.(next);
    },
    [onValueChange, sound, tickOf, valueProp]
  );

  /** The drift loop reads the latest commit, not the one from drag start. */
  const commitRef = React.useRef(commit);
  React.useEffect(() => {
    commitRef.current = commit;
  }, [commit]);

  const describe = React.useCallback(
    (point: JoystickValue) => `${xLabel} ${point.x}, ${yLabel} ${point.y}`,
    [xLabel, yLabel]
  );

  const finish = React.useCallback(() => {
    setAnnounce(describe(valueRef.current));
    onValueCommit?.(valueRef.current);
  }, [describe, onValueCommit]);

  // ---- Field: press or drag to place the point ----------------------------

  const pointFromEvent = (event: React.PointerEvent) => {
    const rect = fieldRef.current?.getBoundingClientRect();
    if (!rect) {
      return valueRef.current;
    }
    const fx = (event.clientX - rect.left - INSET) / (rect.width - INSET * 2);
    const fy = (event.clientY - rect.top - INSET) / (rect.height - INSET * 2);
    return { x: snap(min + fx * span), y: snap(min + fy * span) };
  };

  const handleFieldDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (
      disabled ||
      drag.current ||
      (event.pointerType === "mouse" && event.button !== 0)
    ) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { kind: "field", pointerId: event.pointerId };
    setDragging("field");
    sound("padPress");
    commit(pointFromEvent(event));
  };

  const handleFieldMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const { current } = drag;
    if (current?.kind === "field" && current.pointerId === event.pointerId) {
      commit(pointFromEvent(event));
    }
  };

  // ---- Stick: push to drift the point --------------------------------------

  const stopLoop = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  };

  React.useEffect(() => stopLoop, []);

  const runLoop = () => {
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { x: px, y: py } = push.current;
      const speed = span / CROSS_SECONDS;
      const from = exact.current;
      const nx = Math.min(max, Math.max(min, from.x + px * speed * dt));
      const ny = Math.min(max, Math.max(min, from.y + py * speed * dt));
      const atEdge = (n: number) => n <= min || n >= max;
      // One thud when the point reaches a wall, not one per frame against it.
      const hitEdge =
        (px !== 0 && atEdge(nx) && !atEdge(from.x)) ||
        (py !== 0 && atEdge(ny) && !atEdge(from.y));
      exact.current = { x: nx, y: ny };
      commitRef.current({ x: snap(nx), y: snap(ny) });
      if (hitEdge) {
        sound("thud");
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };

  const setPush = (dx: number, dy: number) => {
    const length = Math.hypot(dx, dy);
    const scale = length > THROW ? THROW / length : 1;
    const kx = dx * scale;
    const ky = dy * scale;
    setKnob({ x: kx, y: ky });
    const amount = Math.min(1, length / THROW);
    if (amount < DEAD_ZONE || length === 0) {
      push.current = { x: 0, y: 0 };
      return;
    }
    // Ease in, so small pushes give fine control.
    const strength = ((amount - DEAD_ZONE) / (1 - DEAD_ZONE)) ** 2;
    push.current = { x: (dx / length) * strength, y: (dy / length) * strength };
  };

  const handleStickDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (
      disabled ||
      drag.current ||
      (event.pointerType === "mouse" && event.button !== 0)
    ) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = baseRef.current?.getBoundingClientRect();
    const originX = rect ? rect.left + rect.width / 2 : event.clientX;
    const originY = rect ? rect.top + rect.height / 2 : event.clientY;
    drag.current = {
      kind: "stick",
      originX,
      originY,
      pointerId: event.pointerId,
    };
    exact.current = valueRef.current;
    setDragging("stick");
    sound("padPress");
    setPush(event.clientX - originX, event.clientY - originY);
    stopLoop();
    runLoop();
  };

  const handleStickMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const { current } = drag;
    if (current?.kind === "stick" && current.pointerId === event.pointerId) {
      setPush(event.clientX - current.originX, event.clientY - current.originY);
    }
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const { current } = drag;
    if (!current || current.pointerId !== event.pointerId) {
      return;
    }
    drag.current = null;
    stopLoop();
    push.current = { x: 0, y: 0 };
    setKnob({ x: 0, y: 0 });
    setDragging(null);
    exact.current = valueRef.current;
    finish();
  };

  // ---- Keyboard: both sliders steer in 2D ----------------------------------

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const by = event.shiftKey ? step * 10 : step;
    const moves: Record<string, [number, number]> = {
      ArrowDown: [0, by],
      ArrowLeft: [-by, 0],
      ArrowRight: [by, 0],
      ArrowUp: [0, -by],
    };
    const move = moves[event.key];
    if (!move) {
      return;
    }
    event.preventDefault();
    const { current } = valueRef;
    const next = { x: snap(current.x + move[0]), y: snap(current.y + move[1]) };
    setKnob({
      x: Math.sign(move[0]) * THROW * 0.6,
      y: Math.sign(move[1]) * THROW * 0.6,
    });
    if (next.x === current.x && next.y === current.y) {
      sound("thud");
      return;
    }
    commit(next);
    sound("stickTick");
    // The focused slider announces its own axis; the other one needs a voice.
    const { axis } = event.currentTarget.dataset;
    if ((axis === "x" && move[1] !== 0) || (axis === "y" && move[0] !== 0)) {
      setAnnounce(describe(next));
    }
  };

  const handleKeyUp = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!event.key.startsWith("Arrow")) {
      return;
    }
    setKnob({ x: 0, y: 0 });
    onValueCommit?.(valueRef.current);
  };

  /** Home, End, Page Up and Page Down stay native, one axis at a time. */
  const handleRange = (
    axis: "x" | "y",
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const n = snap(Number(event.target.value));
    commit({ ...valueRef.current, [axis]: n });
  };

  const px = `calc(${INSET}px + (100% - ${INSET * 2}px) * ${(value.x - min) / span})`;
  const py = `calc(${INSET}px + (100% - ${INSET * 2}px) * ${(value.y - min) / span})`;
  const springBack = dragging !== "stick" && !reduced;

  const slider = (axis: "x" | "y") => (
    <input
      aria-label={axis === "x" ? xLabel : yLabel}
      aria-valuetext={`${axis === "x" ? xLabel : yLabel} ${value[axis]}`}
      aria-invalid={invalid || undefined}
      aria-orientation={axis === "y" ? "vertical" : "horizontal"}
      className="sr-only"
      data-axis={axis}
      disabled={disabled}
      id={axis === "x" ? id : undefined}
      max={max}
      min={min}
      name={name ? `${name}-${axis}` : undefined}
      step={step}
      type="range"
      value={value[axis]}
      onBlur={() => setFocusAxis(null)}
      onChange={(event) => handleRange(axis, event)}
      onFocus={() => setFocusAxis(axis)}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
    />
  );

  return (
    <div
      role="group"
      aria-label={ariaLabelledby ? undefined : (ariaLabel ?? "Position")}
      aria-labelledby={ariaLabelledby}
      data-slot="joystick-pad"
      data-disabled={disabled ? "" : undefined}
      data-invalid={invalid ? "" : undefined}
      className={cn(
        "bg-card text-card-foreground flex w-fit flex-col gap-3 rounded-2xl border p-3 shadow-sm transition-[border-color,box-shadow] duration-200 select-none",
        "has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring has-[input:focus-visible]:ring-offset-2 has-[input:focus-visible]:ring-offset-background",
        "data-[invalid]:border-destructive data-[invalid]:shadow-[0_0_0_3px_color-mix(in_oklab,var(--destructive)_25%,transparent)] data-[disabled]:opacity-50",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-4">
        {/* The field: where the point sits. */}
        <div
          ref={fieldRef}
          aria-hidden="true"
          className={cn(
            "relative shrink-0 cursor-crosshair touch-none overflow-hidden rounded-xl border bg-muted",
            disabled && "cursor-not-allowed"
          )}
          style={{
            backgroundImage:
              "linear-gradient(to right, color-mix(in oklab, var(--border) 70%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--border) 70%, transparent) 1px, transparent 1px)",
            backgroundPosition: "center",
            backgroundSize: `${FIELD / 4}px ${FIELD / 4}px`,
            height: FIELD,
            width: FIELD,
          }}
          onLostPointerCapture={endDrag}
          onPointerCancel={endDrag}
          onPointerDown={handleFieldDown}
          onPointerMove={handleFieldMove}
          onPointerUp={endDrag}
        >
          <span
            className={cn(
              "absolute inset-y-0 w-px bg-foreground/25 transition-colors",
              focusAxis === "x" && "bg-primary"
            )}
            style={{ left: px }}
          />
          <span
            className={cn(
              "absolute inset-x-0 h-px bg-foreground/25 transition-colors",
              focusAxis === "y" && "bg-primary"
            )}
            style={{ top: py }}
          />
          <span
            className="absolute size-4 -translate-1/2 rounded-full border-2 border-primary bg-background shadow-sm"
            style={{ left: px, top: py }}
          />
        </div>

        {/* The stick. */}
        <div
          ref={baseRef}
          aria-hidden="true"
          className="relative grid shrink-0 place-items-center rounded-full bg-neutral-900 shadow-[inset_0_2px_6px_rgb(0_0_0/0.6)]"
          style={{ height: BASE, width: BASE }}
        >
          <span className="absolute size-14 rounded-full bg-neutral-800 shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]" />
          <svg
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
            viewBox={`0 0 ${BASE} ${BASE}`}
          >
            <line
              x1={BASE / 2}
              y1={BASE / 2}
              x2={BASE / 2 + knob.x}
              y2={BASE / 2 + knob.y}
              className="stroke-neutral-500"
              strokeLinecap="round"
              strokeWidth="10"
            />
          </svg>
          <div
            className={cn(
              "relative flex touch-none items-center justify-center rounded-full bg-primary shadow-[inset_0_-4px_0_rgb(0_0_0/0.2),inset_0_2px_0_rgb(255_255_255/0.25),0_4px_8px_rgb(0_0_0/0.4)]",
              dragging === "stick" ? "cursor-grabbing" : "cursor-grab",
              disabled && "cursor-not-allowed"
            )}
            style={{
              height: KNOB,
              transform: `translate(${knob.x}px, ${knob.y}px)`,
              transition: springBack
                ? "transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1)"
                : undefined,
              width: KNOB,
            }}
            onLostPointerCapture={endDrag}
            onPointerCancel={endDrag}
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={endDrag}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-mono text-sm tabular-nums">
          <span
            className={cn(
              "text-muted-foreground",
              focusAxis === "x" && "text-foreground"
            )}
          >
            {xLabel}
          </span>{" "}
          {value.x}
          <span className="text-muted-foreground"> · </span>
          <span
            className={cn(
              "text-muted-foreground",
              focusAxis === "y" && "text-foreground"
            )}
          >
            {yLabel}
          </span>{" "}
          {value.y}
        </span>
        <span className="text-muted-foreground">
          Push the stick, or tap the field
        </span>
      </div>

      {slider("x")}
      {slider("y")}

      <span aria-live="polite" className="sr-only">
        {announce}
      </span>
    </div>
  );
};
