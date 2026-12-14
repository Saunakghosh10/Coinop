"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * ClawSelect: a single-choice select drawn as a claw machine.
 *
 * It is a listbox. The claw follows the option you point at or arrow to, and
 * picking one sends the claw down to grab it and drop it in the prize bin.
 * The value changes the moment you choose; the grab is the confirmation.
 */

export interface ClawSelectOption {
  value: string;
  label: string;
  /** Any CSS colour for the capsule. Defaults to a built-in palette. */
  color?: string;
}

export interface ClawSelectProps {
  options: ClawSelectOption[];
  /** Controlled value. Use `null` for nothing picked. */
  value?: string | null;
  /** Initial value when uncontrolled. */
  defaultValue?: string | null;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Adds a hidden input so the value posts with a form. */
  name?: string;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

const W = 360;
const H = 252;
const RAIL_Y = 24;
const REST_Y = 62;
const CARRY_Y = 72;
const FLOOR = 204;
const BIN_X = 52;
const WALL_X = 96;
const PLAY_LEFT = 108;
// The open claw reaches about 44 either side of its slot, so the last slot sits
// far enough in for it to stay inside the glass (x = 350).
const PLAY_RIGHT = 336;
const GRAVITY = 1900;
const PALETTE = [
  "#ff7a1a",
  "#2f6bff",
  "#19c28e",
  "#ff5ca8",
  "#ffc533",
  "#8b5cf6",
];

type Phase =
  | "idle"
  | "travel"
  | "descend"
  | "grip"
  | "lift"
  | "carry"
  | "release";

type CapsuleMode = "home" | "held" | "falling" | "bin";

interface Capsule {
  x: number;
  y: number;
  vy: number;
  opacity: number;
  squash: number;
  mode: CapsuleMode;
  bounced: number;
}

interface Sim {
  x: number;
  vx: number;
  hy: number;
  theta: number;
  omega: number;
  grip: number;
  phase: Phase;
  t: number;
  job: number;
  aim: number;
  bin: number;
  motorAt: number;
  capsules: Capsule[];
}

const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

const clamp = (n: number, low: number, high: number) =>
  Math.min(high, Math.max(low, n));

export const ClawSelect = ({
  options,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  disabled = false,
  muted = false,
  name,
  id,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
}: ClawSelectProps) => {
  const reduced = usePrefersReducedMotion();
  const autoId = React.useId();
  const baseId = id ?? autoId;
  const [internal, setInternal] = React.useState<string | null>(defaultValue);
  const value = valueProp === undefined ? internal : valueProp;
  const selectedIndex = options.findIndex((option) => option.value === value);

  const [activeState, setActive] = React.useState(Math.max(0, selectedIndex));
  const [keyboard, setKeyboard] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  // The index whose capsule is drawn in the bin; trails `value` during a grab.
  const [binned, setBinned] = React.useState(selectedIndex);

  const count = options.length;
  // Kept in range if the options shrink, so aria-activedescendant stays valid.
  const active = Math.min(activeState, Math.max(0, count - 1));
  const spacing = (PLAY_RIGHT - PLAY_LEFT) / Math.max(1, count);
  const radius = clamp(spacing / 2 - 5, 12, 20);
  const homeY = FLOOR - radius;
  const grabY = homeY - radius - 8;
  const homeX = React.useCallback(
    (index: number) => PLAY_LEFT + spacing * (index + 0.5),
    [spacing]
  );

  const carriageRef = React.useRef<SVGGElement>(null);
  const cableRef = React.useRef<SVGLineElement>(null);
  const clawRef = React.useRef<SVGGElement>(null);
  const prongLeftRef = React.useRef<SVGPathElement>(null);
  const prongRightRef = React.useRef<SVGPathElement>(null);
  const capsuleRefs = React.useRef<(SVGGElement | null)[]>([]);
  const frame = React.useRef(0);
  const sim = React.useRef<Sim | null>(null);
  const live = React.useRef({ disabled, muted, reduced });
  live.current = { disabled, muted, reduced };

  const sound = React.useCallback(
    (
      name_: Parameters<typeof play>[0],
      options_?: Parameters<typeof play>[1]
    ) => {
      if (!live.current.muted) {
        play(name_, options_);
      }
    },
    []
  );

  const paint = React.useCallback(() => {
    const s = sim.current;
    if (!s) {
      return;
    }
    const length = s.hy - RAIL_Y;
    const headX = s.x + Math.sin(s.theta) * length;
    const headY = RAIL_Y + Math.cos(s.theta) * length;
    const tilt = (-s.theta * 180) / Math.PI;
    carriageRef.current?.setAttribute("transform", `translate(${s.x} 0)`);
    const cable = cableRef.current;
    if (cable) {
      cable.setAttribute("x1", `${s.x}`);
      cable.setAttribute("x2", `${headX}`);
      cable.setAttribute("y2", `${headY}`);
    }
    clawRef.current?.setAttribute(
      "transform",
      `translate(${headX} ${headY}) rotate(${tilt})`
    );
    const open = (1 - s.grip) * 24;
    prongRightRef.current?.setAttribute("transform", `rotate(${-open})`);
    prongLeftRef.current?.setAttribute(
      "transform",
      `scale(-1 1) rotate(${-open})`
    );
    for (const [i, capsule] of s.capsules.entries()) {
      const el = capsuleRefs.current[i];
      if (!el) {
        continue;
      }
      let { x, y } = capsule;
      let rotate = 0;
      if (capsule.mode === "held") {
        const reach = radius + 8;
        x = headX + Math.sin(s.theta) * reach;
        y = headY + Math.cos(s.theta) * reach;
        rotate = tilt;
      }
      el.setAttribute(
        "transform",
        `translate(${x} ${y}) rotate(${rotate}) scale(${1 + capsule.squash * 0.12} ${1 - capsule.squash * 0.14})`
      );
      el.style.opacity = `${capsule.opacity}`;
    }
  }, [radius]);

  const step = React.useCallback(
    // One pass over the carriage, cable, claw and capsules. It stays in one
    // function so the order the forces apply in is readable top to bottom.
    // eslint-disable-next-line complexity
    (dt: number, now: number) => {
      const s = sim.current;
      if (!s) {
        return false;
      }
      s.t += dt;
      const job = s.job === -1 ? null : s.capsules[s.job];
      let targetX = s.aim;
      let targetY = REST_Y;
      let stiffness = 150;

      switch (s.phase) {
        case "travel": {
          targetX = homeX(s.job);
          stiffness = 300;
          if (Math.abs(s.x - targetX) < 1.2 && Math.abs(s.vx) < 40) {
            s.phase = "descend";
            s.t = 0;
            sound("clawDrop");
          }
          break;
        }
        case "descend": {
          targetX = homeX(s.job);
          const t = clamp(s.t / 0.36, 0, 1);
          s.hy = REST_Y + (grabY - REST_Y) * easeInOut(t);
          s.grip = Math.max(0, s.grip - dt * 6);
          if (t >= 1) {
            s.phase = "grip";
            s.t = 0;
            sound("clawGrab");
          }
          break;
        }
        case "grip": {
          targetX = homeX(s.job);
          s.hy = grabY;
          s.grip = Math.min(1, s.t / 0.12);
          if (job) {
            job.squash = Math.sin(clamp(s.t / 0.16, 0, 1) * Math.PI) * 0.5;
          }
          if (s.t >= 0.16) {
            if (job) {
              job.mode = "held";
              job.squash = 0;
            }
            s.phase = "lift";
            s.t = 0;
            sound("clawLift");
          }
          break;
        }
        case "lift": {
          targetX = homeX(s.job);
          const t = clamp(s.t / 0.36, 0, 1);
          s.hy = grabY + (CARRY_Y - grabY) * easeInOut(t);
          if (t >= 1) {
            s.phase = "carry";
            s.t = 0;
          }
          break;
        }
        case "carry": {
          targetX = BIN_X;
          stiffness = 110;
          s.hy = CARRY_Y;
          if (Math.abs(s.x - BIN_X) < 1.5 && Math.abs(s.vx) < 50) {
            s.phase = "release";
            s.t = 0;
            sound("clawRelease");
            if (job) {
              const length = s.hy - RAIL_Y + radius + 8;
              job.mode = "falling";
              job.x = BIN_X;
              job.y = RAIL_Y + Math.cos(s.theta) * length;
              job.vy = 0;
              job.bounced = 0;
            }
          }
          break;
        }
        case "release": {
          targetX = BIN_X;
          s.hy = CARRY_Y;
          s.grip = Math.max(0, 1 - s.t / 0.1);
          if (s.t >= 0.22) {
            s.phase = "idle";
            s.job = -1;
            s.t = 0;
          }
          break;
        }
        default: {
          s.hy += (REST_Y - s.hy) * (1 - Math.exp(-dt * 12));
          s.grip += (0.4 - s.grip) * (1 - Math.exp(-dt * 10));
          targetY = REST_Y;
        }
      }

      // Carriage: a critically damped spring towards its target.
      const damping = 2 * Math.sqrt(stiffness);
      const ax = stiffness * (targetX - s.x) - damping * s.vx;
      s.vx += ax * dt;
      s.x = clamp(s.x + s.vx * dt, 28, W - 28);

      // The claw hangs on a cable: the carriage's acceleration swings it.
      const length = Math.max(30, s.hy - RAIL_Y);
      const alpha =
        -64 * s.theta - 2.6 * s.omega - (ax / length) * 0.035 * (length / 60);
      s.omega += alpha * dt;
      s.theta = clamp(s.theta + s.omega * dt, -0.32, 0.32);

      // Motor tick while the carriage is moving under power.
      if (Math.abs(s.vx) > 70 && now - s.motorAt > 85) {
        s.motorAt = now;
        sound("clawMove", {
          pitch: 0.9 + Math.min(0.5, Math.abs(s.vx) / 900),
          volume: s.phase === "idle" ? 0.5 : 1,
        });
      }

      let busy = s.phase !== "idle";
      for (const [i, capsule] of s.capsules.entries()) {
        if (capsule.mode === "falling") {
          busy = true;
          capsule.vy += GRAVITY * dt;
          capsule.y += capsule.vy * dt;
          capsule.squash += (0 - capsule.squash) * (1 - Math.exp(-dt * 18));
          if (capsule.y >= homeY) {
            capsule.y = homeY;
            if (capsule.bounced === 0) {
              sound("capsuleLand");
              sound("prize");
              setBinned(i);
            }
            capsule.bounced += 1;
            if (capsule.vy > 160 && capsule.bounced < 3) {
              capsule.squash = Math.min(0.9, capsule.vy / 900);
              capsule.vy *= -0.36;
            } else {
              capsule.vy = 0;
              capsule.squash = 0;
              capsule.mode = "bin";
            }
          }
        } else if (capsule.squash !== 0 && s.phase !== "grip") {
          capsule.squash += (0 - capsule.squash) * (1 - Math.exp(-dt * 18));
          if (Math.abs(capsule.squash) < 0.01) {
            capsule.squash = 0;
          } else {
            busy = true;
          }
        }
        if (capsule.opacity < 1) {
          capsule.opacity = Math.min(1, capsule.opacity + dt * 5);
          busy = true;
        }
      }

      const resting =
        Math.abs(s.x - targetX) < 0.3 &&
        Math.abs(s.vx) < 2 &&
        Math.abs(s.theta) < 0.003 &&
        Math.abs(s.omega) < 0.02 &&
        Math.abs(s.hy - targetY) < 0.3;
      return busy || !resting;
    },
    [grabY, homeX, homeY, radius, sound]
  );

  const run = React.useCallback(() => {
    if (frame.current) {
      return;
    }
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      let moving = true;
      for (let i = 0; i < 4; i += 1) {
        moving = step(dt / 4, now);
      }
      paint();
      frame.current = moving ? requestAnimationFrame(tick) : 0;
    };
    frame.current = requestAnimationFrame(tick);
  }, [paint, step]);

  // Build the scene, and rebuild it if the options change shape.
  React.useEffect(() => {
    const start = selectedIndex === -1 ? (PLAY_LEFT + PLAY_RIGHT) / 2 : BIN_X;
    sim.current = {
      aim: start,
      bin: selectedIndex,
      capsules: Array.from({ length: count }, (_, i) => ({
        bounced: 0,
        mode: i === selectedIndex ? "bin" : "home",
        opacity: 1,
        squash: 0,
        vy: 0,
        x: i === selectedIndex ? BIN_X : homeX(i),
        y: homeY,
      })),
      grip: 0.4,
      hy: REST_Y,
      job: -1,
      motorAt: 0,
      omega: 0,
      phase: "idle",
      t: 0,
      theta: 0,
      vx: 0,
      x: start,
    };
    setBinned(selectedIndex);
    paint();
    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
    // The selection is applied by the effect below; this one only rebuilds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, homeX, homeY, paint]);

  // Follow the value: send the claw for the newly chosen capsule.
  React.useEffect(() => {
    const s = sim.current;
    if (!s || s.bin === selectedIndex) {
      return;
    }
    const previous = s.bin;
    s.bin = selectedIndex;

    // Finish whatever was mid-flight so the scene is consistent.
    for (const [i, capsule] of s.capsules.entries()) {
      if (i !== selectedIndex && capsule.mode !== "home") {
        capsule.mode = "home";
        capsule.x = homeX(i);
        capsule.y = homeY;
        capsule.vy = 0;
        capsule.squash = 0;
        // Restocked: it fades back in on its shelf.
        capsule.opacity = live.current.reduced ? 1 : 0;
      }
    }
    if (previous !== -1 && previous !== selectedIndex) {
      setBinned((current) => (current === previous ? -1 : current));
    }

    const target = s.capsules[selectedIndex];
    if (!target) {
      s.phase = "idle";
      s.job = -1;
      run();
      return;
    }
    if (live.current.reduced) {
      target.mode = "bin";
      target.x = BIN_X;
      target.y = homeY;
      target.opacity = 1;
      s.phase = "idle";
      s.job = -1;
      setBinned(selectedIndex);
      paint();
      capsuleRefs.current[selectedIndex]?.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: 180, easing: "ease-out" }
      );
      sound("clawGrab");
      sound("prize");
      return;
    }
    s.job = selectedIndex;
    s.phase = "travel";
    s.t = 0;
    run();
  }, [homeX, homeY, paint, run, selectedIndex, sound]);

  const aimAt = React.useCallback(
    (index: number) => {
      setActive(index);
      const s = sim.current;
      if (!s || live.current.reduced) {
        return;
      }
      s.aim = index === s.bin ? BIN_X : homeX(index);
      run();
    },
    [homeX, run]
  );

  const choose = (index: number) => {
    const option = options[index];
    if (!option || disabled || option.value === value) {
      return;
    }
    if (valueProp === undefined) {
      setInternal(option.value);
    }
    onValueChange?.(option.value);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled || count === 0) {
      return;
    }
    let next = active;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown": {
        next = Math.min(count - 1, active + 1);
        break;
      }
      case "ArrowLeft":
      case "ArrowUp": {
        next = Math.max(0, active - 1);
        break;
      }
      case "Home": {
        next = 0;
        break;
      }
      case "End": {
        next = count - 1;
        break;
      }
      case "Enter":
      case " ": {
        event.preventDefault();
        setKeyboard(true);
        choose(active);
        return;
      }
      default: {
        return;
      }
    }
    event.preventDefault();
    setKeyboard(true);
    if (next !== active) {
      aimAt(next);
    }
  };

  const optionId = (index: number) => `${baseId}-option-${index}`;
  const showRing = focused && keyboard && !disabled;

  return (
    <div
      data-slot="claw-select"
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "relative w-full max-w-[360px] select-none rounded-2xl border bg-card text-card-foreground shadow-sm data-[disabled]:opacity-50",
        className
      )}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        aria-hidden="true"
        className="block w-full overflow-visible text-foreground"
      >
        {/* Glass */}
        <rect
          x="10"
          y="10"
          width={W - 20}
          height={FLOOR - 4}
          rx="12"
          className="fill-muted/60"
        />
        {/* Rail */}
        <line
          x1="20"
          x2={W - 20}
          y1={RAIL_Y}
          y2={RAIL_Y}
          strokeWidth="4"
          strokeLinecap="round"
          className="stroke-foreground/15"
        />
        {/* Floor and the wall of the prize bin */}
        <rect
          x="10"
          y={FLOOR}
          width={W - 20}
          height="6"
          rx="3"
          className="fill-foreground/15"
        />
        <line
          x1={WALL_X}
          x2={WALL_X}
          y1={FLOOR - 46}
          y2={FLOOR}
          strokeWidth="4"
          strokeLinecap="round"
          className="stroke-foreground/15"
        />
        <text
          x={BIN_X}
          y={FLOOR - 52}
          textAnchor="middle"
          className="fill-muted-foreground text-[12px] font-medium"
        >
          Prize
        </text>

        {/* Shelf spots and labels */}
        {options.map((option, i) => (
          <g key={option.value}>
            <circle
              cx={homeX(i)}
              cy={homeY}
              r={radius - 1}
              strokeWidth="1.5"
              strokeDasharray="3 4"
              className="fill-none stroke-foreground/20"
            />
            {showRing && active === i && binned !== i && (
              <circle
                cx={homeX(i)}
                cy={homeY}
                r={radius + 5}
                strokeWidth="2"
                className="fill-none stroke-ring"
              />
            )}
            <text
              x={homeX(i)}
              y={FLOOR + 26}
              textAnchor="middle"
              className={cn(
                "text-[13px]",
                i === selectedIndex
                  ? "fill-muted-foreground/70"
                  : "fill-muted-foreground",
                showRing && active === i && "fill-foreground font-medium"
              )}
            >
              {option.label}
            </text>
          </g>
        ))}
        {showRing && active === binned && (
          <circle
            cx={BIN_X}
            cy={homeY}
            r={radius + 5}
            strokeWidth="2"
            className="fill-none stroke-ring"
          />
        )}
        <text
          x={BIN_X}
          y={FLOOR + 26}
          textAnchor="middle"
          className="fill-foreground text-[13px] font-semibold"
        >
          {binned === -1 ? "" : options[binned]?.label}
        </text>

        {/* Capsules */}
        {options.map((option, i) => (
          <g
            key={option.value}
            ref={(el) => {
              capsuleRefs.current[i] = el;
            }}
          >
            <circle
              r={radius}
              style={{ fill: option.color ?? PALETTE[i % PALETTE.length] }}
            />
            <path
              d={`M ${-radius} 0 A ${radius} ${radius} 0 0 1 ${radius} 0 Z`}
              className="fill-white/75"
            />
            <line
              x1={-radius}
              x2={radius}
              strokeWidth="2"
              className="stroke-foreground/25"
            />
            <path
              d={`M ${-radius * 0.62} ${-radius * 0.42} A ${radius * 0.75} ${radius * 0.75} 0 0 1 ${-radius * 0.18} ${-radius * 0.72}`}
              strokeWidth="2.5"
              strokeLinecap="round"
              className="fill-none stroke-white/90"
            />
            <circle
              r={radius - 0.75}
              strokeWidth="1.5"
              className="fill-none stroke-foreground/25"
            />
          </g>
        ))}

        {/* Claw */}
        <line
          ref={cableRef}
          y1={RAIL_Y}
          strokeWidth="2"
          className="stroke-foreground/50"
        />
        <g ref={carriageRef}>
          <rect
            x="-17"
            y={RAIL_Y - 7}
            width="34"
            height="14"
            rx="5"
            className="fill-foreground"
          />
          <circle cy={RAIL_Y} r="2.5" className="fill-background" />
        </g>
        <g
          ref={clawRef}
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            ref={prongRightRef}
            d={`M 0 0 Q ${radius + 7} 1 ${radius + 4} ${radius} Q ${radius + 3} ${radius + 14} ${radius - 7} ${radius + 21}`}
          />
          <path
            ref={prongLeftRef}
            d={`M 0 0 Q ${radius + 7} 1 ${radius + 4} ${radius} Q ${radius + 3} ${radius + 14} ${radius - 7} ${radius + 21}`}
          />
          <circle r="6" fill="currentColor" stroke="none" />
          <circle r="2" stroke="none" className="fill-primary" />
        </g>
      </svg>

      <div
        role="listbox"
        id={baseId}
        tabIndex={disabled ? -1 : 0}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-disabled={disabled || undefined}
        aria-activedescendant={count > 0 ? optionId(active) : undefined}
        aria-orientation="horizontal"
        className="absolute inset-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        onBlur={() => setFocused(false)}
        onFocus={() => setFocused(true)}
        onKeyDown={handleKeyDown}
        onPointerLeave={() => {
          if (selectedIndex !== -1 && !disabled) {
            aimAt(selectedIndex);
          }
        }}
      >
        {options.map((option, i) => (
          // Keyboard access is on the listbox itself, through
          // aria-activedescendant, so the options only need pointer handlers.
          // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
          <div
            key={option.value}
            role="option"
            id={optionId(i)}
            aria-label={option.label}
            aria-selected={i === selectedIndex}
            className={cn(
              "absolute inset-y-0",
              disabled ? "cursor-not-allowed" : "cursor-pointer"
            )}
            style={{
              left: `${((homeX(i) - spacing / 2) / W) * 100}%`,
              width: `${(spacing / W) * 100}%`,
            }}
            onClick={() => choose(i)}
            onPointerDown={() => setKeyboard(false)}
            onPointerEnter={(event) => {
              if (!disabled && event.pointerType === "mouse") {
                aimAt(i);
              }
            }}
          />
        ))}
      </div>

      {name && (
        <input
          type="hidden"
          name={name}
          value={value ?? ""}
          disabled={disabled}
        />
      )}
    </div>
  );
};
