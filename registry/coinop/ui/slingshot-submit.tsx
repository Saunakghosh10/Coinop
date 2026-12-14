"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * SlingshotSubmit: a submit button you fire at a target.
 *
 * Drag the pellet back and let go to shoot it. Hit the target and the form
 * submits. It is still a real submit button: a click, Enter or Space takes an
 * assisted shot that always lands, so nobody has to aim to send a form.
 */

export interface SlingshotSubmitProps {
  /** Accessible name and visible label. */
  label?: string;
  /**
   * Runs when the pellet lands. Return a promise to show the pending state;
   * reject it to show the error state. Without it, the surrounding form is
   * submitted with `requestSubmit()`.
   */
  onSubmit?: () => unknown;
  /** Milliseconds before the pellet reloads after a success. 0 keeps it. */
  resetAfter?: number;
  disabled?: boolean;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  hint?: string;
  pendingLabel?: string;
  successLabel?: string;
  errorLabel?: string;
  className?: string;
}

type Phase =
  | "idle"
  | "aiming"
  | "flying"
  | "pending"
  | "success"
  | "error"
  | "missed";

type Mode = "rest" | "aim" | "auto" | "fly" | "stuck";

const W = 420;
const H = 196;
const GROUND = 172;
const ANCHOR = { x: 84, y: 98 };
const TIP_LEFT = { x: 68, y: 94 };
const TIP_RIGHT = { x: 100, y: 94 };
const TARGET = { x: 356, y: 90 };
const TARGET_HALF = 38;
const HIT_X = TARGET.x - 9;
const PELLET_R = 12;
const GRAVITY = 1500;
const POWER = 11;
const MAX_PULL = 84;
const MIN_PULL = 12;
const GRAB_RADIUS = 46;
const DOTS = 9;
const AUTO_MS = 260;
const AUTO_FLIGHT = 0.46;
/** How long a stuck pellet takes to settle into the bullseye. */
const SEAT_MS = 150;
/** Where a seated pellet rests: the middle of the target's face. */
const SEAT = { x: TARGET.x - 3, y: TARGET.y };

interface Sim {
  mode: Mode;
  x: number;
  y: number;
  vx: number;
  vy: number;
  pullX: number;
  pullY: number;
  bandX: number;
  bandY: number;
  bandVX: number;
  bandVY: number;
  tilt: number;
  tiltV: number;
  alpha: number;
  alphaTo: number;
  autoT: number;
  autoX: number;
  autoY: number;
  bounces: number;
  dud: boolean;
  stretchStep: number;
  seatT: number;
  seatFromX: number;
  seatFromY: number;
}

const DOT_IDS = Array.from({ length: DOTS }, (_, i) => `dot-${i}`);
const SPARKS = Array.from({ length: 7 }, (_, i) => ({
  angle: (i / 7) * Math.PI * 2 + 0.4,
  id: `spark-${i}`,
}));

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { then?: unknown }).then === "function";

/** Where a shot crosses the target's plane, or null if it never does. */
const predict = (x: number, y: number, vx: number, vy: number) => {
  if (vx <= 40) {
    return null;
  }
  const t = (HIT_X - x) / vx;
  const landY = y + vy * t + 0.5 * GRAVITY * t * t;
  // The path only curves downwards, so if it is above the ground when it
  // reaches the target it was above the ground the whole way.
  if (t <= 0 || landY > GROUND - PELLET_R) {
    return null;
  }
  return landY;
};

/** The assisted shot pulling itself back. */
const stepAuto = (s: Sim, dt: number) => {
  s.autoT += dt * 1000;
  const t = Math.min(1, s.autoT / AUTO_MS);
  const eased = 1 - (1 - t) ** 3;
  s.pullX = s.autoX * eased;
  s.pullY = s.autoY * eased;
  s.x = ANCHOR.x + s.pullX;
  s.y = ANCHOR.y + s.pullY;
};

/** Sticks the pellet in the target if this step carried it through. */
const checkHit = (s: Sim, prevX: number, prevY: number) => {
  if (s.dud || prevX >= HIT_X || s.x < HIT_X) {
    return;
  }
  const k = (HIT_X - prevX) / (s.x - prevX);
  const crossY = prevY + (s.y - prevY) * k;
  if (Math.abs(crossY - TARGET.y) <= TARGET_HALF) {
    s.mode = "stuck";
    s.x = HIT_X;
    s.y = crossY;
    s.seatT = 0;
    s.seatFromX = HIT_X;
    s.seatFromY = crossY;
    s.tiltV += 190 + Math.min(120, Math.abs(s.vx) / 6);
  }
};

/**
 * A stuck pellet slides from where it struck into the bullseye, so a shot
 * that clipped the edge of the target never hangs off its rim.
 */
const stepSeat = (s: Sim, dt: number) => {
  if (s.mode !== "stuck" || s.seatT >= SEAT_MS) {
    return false;
  }
  s.seatT = Math.min(SEAT_MS, s.seatT + dt * 1000);
  const t = s.seatT / SEAT_MS;
  const eased = 1 - (1 - t) ** 3;
  s.x = s.seatFromX + (SEAT.x - s.seatFromX) * eased;
  s.y = s.seatFromY + (SEAT.y - s.seatFromY) * eased;
  return true;
};

const bounce = (s: Sim, dt: number, onThud: (volume: number) => void) => {
  if (s.y < GROUND - PELLET_R) {
    return;
  }
  s.y = GROUND - PELLET_R;
  s.bounces += 1;
  if (Math.abs(s.vy) > 150 && s.bounces < 4) {
    onThud(Math.min(1, Math.abs(s.vy) / 700));
    s.vy *= -0.42;
    s.vx *= 0.72;
  } else {
    s.vy = 0;
    s.vx *= 1 - Math.min(1, dt * 6);
  }
};

/** One step of the pellet in the air. Ends in "stuck" (hit) or "rest". */
const stepFlight = (s: Sim, dt: number, onThud: (volume: number) => void) => {
  const prevX = s.x;
  const prevY = s.y;
  s.vy += GRAVITY * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  checkHit(s, prevX, prevY);
  if (s.mode !== "fly") {
    return;
  }
  bounce(s, dt, onThud);
  const out = s.x > W + 30 || s.x < -30;
  const settled =
    s.y >= GROUND - PELLET_R - 0.5 && Math.abs(s.vx) < 14 && s.vy === 0;
  if (out || settled) {
    s.mode = "rest";
    s.alphaTo = 0;
    s.vx = 0;
    s.vy = 0;
  }
};

/** True while the pellet sits in the pouch, so the band follows it. */
const isHeld = (s: Sim) =>
  s.mode === "aim" ||
  s.mode === "auto" ||
  (s.mode === "rest" &&
    Math.hypot(s.x - ANCHOR.x - s.pullX, s.y - ANCHOR.y - s.pullY) < 1);

/** The empty band snaps back and rings. True while it is still moving. */
const stepBand = (s: Sim, dt: number) => {
  if (isHeld(s)) {
    return false;
  }
  const ax = 900 * (ANCHOR.x - s.bandX) - 16 * s.bandVX;
  const ay = 900 * (ANCHOR.y - 2 - s.bandY) - 16 * s.bandVY;
  s.bandVX += ax * dt;
  s.bandVY += ay * dt;
  s.bandX += s.bandVX * dt;
  s.bandY += s.bandVY * dt;
  return (
    Math.hypot(s.bandX - ANCHOR.x, s.bandY - ANCHOR.y + 2) > 0.3 ||
    Math.hypot(s.bandVX, s.bandVY) > 4
  );
};

/** The target rocks back on its post when it is hit. */
const stepTilt = (s: Sim, dt: number) => {
  if (s.tilt === 0 && s.tiltV === 0) {
    return false;
  }
  s.tiltV += (-240 * s.tilt - 13 * s.tiltV) * dt;
  s.tilt += s.tiltV * dt;
  if (Math.abs(s.tilt) < 0.02 && Math.abs(s.tiltV) < 0.4) {
    s.tilt = 0;
    s.tiltV = 0;
    return false;
  }
  return true;
};

const stepAlpha = (s: Sim, dt: number) => {
  if (s.alpha === s.alphaTo) {
    return false;
  }
  const delta = dt * 7;
  s.alpha =
    s.alpha < s.alphaTo
      ? Math.min(s.alphaTo, s.alpha + delta)
      : Math.max(s.alphaTo, s.alpha - delta);
  return true;
};

const AIM_STATUS = {
  off: "Aim for the target",
  on: "On target. Let go",
  weak: "Pull further back",
};

const isBusy = (phase: Phase) =>
  phase === "flying" || phase === "pending" || phase === "success";

const ANNOUNCED = new Set<Phase>(["pending", "success", "error", "missed"]);

/** The target and its post, drawn side on. */
const TargetArt = ({ good }: { good: boolean }) => (
  <>
    <line
      x1={TARGET.x + 6}
      x2={TARGET.x + 6}
      y1={TARGET.y + 30}
      y2={GROUND}
      strokeWidth="5"
      strokeLinecap="round"
      className="stroke-foreground/25"
    />
    <ellipse
      cx={TARGET.x + 5}
      cy={TARGET.y}
      rx="15"
      ry="41"
      className="fill-foreground/25"
    />
    <ellipse
      cx={TARGET.x}
      cy={TARGET.y}
      rx="15"
      ry="41"
      strokeWidth="2"
      className={cn(
        "fill-background transition-[stroke] duration-150",
        good ? "stroke-emerald-500" : "stroke-foreground/30"
      )}
    />
    <ellipse
      cx={TARGET.x}
      cy={TARGET.y}
      rx="10.5"
      ry="29"
      className={cn(
        "transition-[fill] duration-150",
        good ? "fill-emerald-500" : "fill-primary"
      )}
    />
    <ellipse
      cx={TARGET.x}
      cy={TARGET.y}
      rx="6.5"
      ry="18"
      className="fill-background"
    />
    <ellipse
      cx={TARGET.x}
      cy={TARGET.y}
      rx="2.8"
      ry="7.5"
      className={cn(
        "transition-[fill] duration-150",
        good ? "fill-emerald-500" : "fill-primary"
      )}
    />
  </>
);

const StatusLine = ({
  good,
  phase,
  text,
}: {
  good: boolean;
  phase: Phase;
  text: string;
}) => (
  <span
    aria-hidden="true"
    className={cn(
      "flex items-center gap-2 text-muted-foreground",
      good && "text-emerald-600 dark:text-emerald-400",
      phase === "error" && "text-destructive"
    )}
  >
    {phase === "pending" && (
      <span className="size-3 animate-spin rounded-full motion-reduce:animate-none border-2 border-current border-t-transparent" />
    )}
    {text}
  </span>
);

const aimStatus = (onTarget: boolean, armed: boolean) => {
  if (onTarget) {
    return AIM_STATUS.on;
  }
  return armed ? AIM_STATUS.off : AIM_STATUS.weak;
};

export const SlingshotSubmit = ({
  label = "Send",
  onSubmit,
  resetAfter = 1800,
  disabled = false,
  muted = false,
  hint = "Pull back and let go",
  pendingLabel = "Sending",
  successLabel = "Sent",
  errorLabel = "That did not go through. Pull again.",
  className,
}: SlingshotSubmitProps) => {
  const reduced = usePrefersReducedMotion();
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [onTarget, setOnTarget] = React.useState(false);
  const [armed, setArmed] = React.useState(false);

  const svgRef = React.useRef<SVGSVGElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const pelletRef = React.useRef<SVGGElement>(null);
  const bandRef = React.useRef<SVGPathElement>(null);
  const shadowRef = React.useRef<SVGEllipseElement>(null);
  const targetRef = React.useRef<SVGGElement>(null);
  const dotRefs = React.useRef<(SVGCircleElement | null)[]>([]);
  const sparkRefs = React.useRef<(SVGCircleElement | null)[]>([]);
  const frame = React.useRef(0);
  const timers = React.useRef(new Set<number>());
  const alive = React.useRef(true);
  const grab = React.useRef<{
    cancelled: boolean;
    id: number;
    moved: boolean;
    x: number;
    y: number;
  } | null>(null);
  const skipClick = React.useRef(false);
  const live = React.useRef({ disabled, muted, onSubmit, phase, reduced });
  live.current = { disabled, muted, onSubmit, phase, reduced };

  const sim = React.useRef<Sim>({
    alpha: 1,
    alphaTo: 1,
    autoT: 0,
    autoX: 0,
    autoY: 0,
    bandVX: 0,
    bandVY: 0,
    bandX: ANCHOR.x,
    bandY: ANCHOR.y,
    bounces: 0,
    dud: false,
    mode: "rest",
    pullX: 0,
    pullY: 0,
    seatFromX: 0,
    seatFromY: 0,
    seatT: SEAT_MS,
    stretchStep: 0,
    tilt: 0,
    tiltV: 0,
    vx: 0,
    vy: 0,
    x: ANCHOR.x,
    y: ANCHOR.y,
  });

  const sound = React.useCallback(
    (
      name: Parameters<typeof play>[0],
      options?: Parameters<typeof play>[1]
    ) => {
      if (!live.current.muted) {
        play(name, options);
      }
    },
    []
  );

  const later = React.useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      if (alive.current) {
        fn();
      }
    }, ms);
    timers.current.add(id);
  }, []);

  // The loop and the launch call each other, so they meet through refs.
  const runRef = React.useRef<(() => void) | null>(null);
  const launchRef = React.useRef<(() => void) | null>(null);

  const paint = React.useCallback(() => {
    const s = sim.current;
    const holding = isHeld(s);
    const pouchX = holding ? s.x : s.bandX;
    const pouchY = holding ? s.y : s.bandY;
    bandRef.current?.setAttribute(
      "d",
      `M ${TIP_LEFT.x} ${TIP_LEFT.y} L ${pouchX} ${pouchY} L ${TIP_RIGHT.x} ${TIP_RIGHT.y}`
    );
    const pellet = pelletRef.current;
    if (pellet) {
      // A stuck pellet rides the target as it rocks back on its post.
      let transform =
        s.mode === "stuck"
          ? `rotate(${s.tilt} ${TARGET.x + 6} ${GROUND}) translate(${s.x} ${s.y})`
          : `translate(${s.x} ${s.y})`;
      if (s.mode === "fly") {
        const speed = Math.hypot(s.vx, s.vy);
        const angle = (Math.atan2(s.vy, s.vx) * 180) / Math.PI;
        const stretch = Math.min(0.22, speed / 4200);
        transform += ` rotate(${angle}) scale(${1 + stretch} ${1 - stretch * 0.7})`;
      } else if (s.mode === "aim" || s.mode === "auto") {
        const pull = Math.hypot(s.pullX, s.pullY) / MAX_PULL;
        const angle = (Math.atan2(s.pullY, s.pullX) * 180) / Math.PI;
        transform += ` rotate(${angle}) scale(${1 - pull * 0.1} ${1 + pull * 0.08})`;
      }
      pellet.setAttribute("transform", transform);
      pellet.style.opacity = `${s.alpha}`;
    }
    const shadow = shadowRef.current;
    if (shadow) {
      const near = Math.max(0, 1 - (GROUND - s.y) / 150);
      shadow.setAttribute("cx", `${s.x}`);
      shadow.setAttribute("rx", `${PELLET_R * (0.5 + near * 0.6)}`);
      shadow.style.opacity = `${(0.08 + near * 0.2) * s.alpha}`;
    }
    targetRef.current?.setAttribute(
      "transform",
      `rotate(${s.tilt} ${TARGET.x + 6} ${GROUND})`
    );
  }, []);

  const paintAim = React.useCallback(() => {
    const s = sim.current;
    const pull = Math.hypot(s.pullX, s.pullY);
    const show = (s.mode === "aim" || s.mode === "auto") && pull >= MIN_PULL;
    const vx = -s.pullX * POWER;
    const vy = -s.pullY * POWER;
    for (const [i, dot] of dotRefs.current.entries()) {
      if (!dot) {
        continue;
      }
      const t = (i + 1) * 0.042;
      const x = s.x + vx * t;
      const y = s.y + vy * t + 0.5 * GRAVITY * t * t;
      const visible = show && y < GROUND - 4 && x < HIT_X;
      dot.setAttribute("cx", `${x}`);
      dot.setAttribute("cy", `${y}`);
      dot.setAttribute("r", `${3.4 - i * 0.22}`);
      dot.style.opacity = visible ? `${0.95 - i * 0.085}` : "0";
    }
    const landY = show ? predict(s.x, s.y, vx, vy) : null;
    const hit = landY !== null && Math.abs(landY - TARGET.y) <= TARGET_HALF;
    setOnTarget(hit);
    setArmed(pull >= MIN_PULL);
  }, []);

  const burst = React.useCallback((x: number, y: number) => {
    for (const [i, spark] of sparkRefs.current.entries()) {
      const meta = SPARKS[i];
      if (!spark || !meta) {
        continue;
      }
      spark.setAttribute("cx", `${x}`);
      spark.setAttribute("cy", `${y}`);
      const dx = Math.cos(meta.angle) * 26 - 8;
      const dy = Math.sin(meta.angle) * 26;
      spark.animate(
        [
          { opacity: 1, transform: "translate(0px, 0px)" },
          { opacity: 0, transform: `translate(${dx}px, ${dy}px)` },
        ],
        { duration: 420, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
      );
    }
  }, []);

  const reload = React.useCallback(() => {
    const s = sim.current;
    Object.assign(s, {
      alpha: 0,
      alphaTo: 1,
      bounces: 0,
      dud: false,
      mode: "rest",
      pullX: 0,
      pullY: 0,
      vx: 0,
      vy: 0,
      x: ANCHOR.x,
      y: ANCHOR.y,
    });
    if (live.current.reduced) {
      s.alpha = 1;
      pelletRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 160,
        easing: "ease-out",
      });
    }
  }, []);

  const step = React.useCallback(
    (dt: number) => {
      const s = sim.current;
      if (s.mode === "auto") {
        stepAuto(s, dt);
      } else if (s.mode === "fly") {
        stepFlight(s, dt, (volume) => sound("thud", { volume }));
      }
      if (live.current.reduced && s.mode === "stuck") {
        // No slide under reduced motion: it lands in the bullseye at once.
        Object.assign(s, { seatT: SEAT_MS, x: SEAT.x, y: SEAT.y });
      }
      const seat = stepSeat(s, dt);
      const band = stepBand(s, dt);
      const tilt = stepTilt(s, dt);
      const alpha = stepAlpha(s, dt);
      return (
        seat || band || tilt || alpha || s.mode === "auto" || s.mode === "fly"
      );
    },
    [sound]
  );

  const settle = React.useCallback(async () => {
    const { onSubmit: submit } = live.current;
    try {
      const result = submit
        ? submit()
        : buttonRef.current?.form?.requestSubmit();
      if (isThenable(result)) {
        setPhase("pending");
        await result;
      }
      if (!alive.current) {
        return;
      }
      setPhase("success");
      sound("chime");
      if (resetAfter > 0) {
        later(() => {
          sim.current.alphaTo = 0;
          sim.current.dud = true;
          runRef.current?.();
        }, resetAfter);
      }
    } catch {
      if (!alive.current) {
        return;
      }
      setPhase("error");
      sound("buzz");
      const s = sim.current;
      if (live.current.reduced) {
        reload();
        paint();
      } else {
        // Knocked back out of the target.
        Object.assign(s, { dud: true, mode: "fly", vx: -150, vy: -120 });
        s.tiltV -= 160;
        runRef.current?.();
      }
    }
  }, [later, paint, reload, resetAfter, sound]);

  const land = React.useCallback(() => {
    const s = sim.current;
    sound("targetHit");
    if (!live.current.reduced) {
      burst(s.x, s.y);
    }
    void settle();
  }, [burst, settle, sound]);

  const run = React.useCallback(() => {
    if (frame.current) {
      return;
    }
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const s = sim.current;
      let moving = false;
      for (let i = 0; i < 6; i += 1) {
        const before = s.mode;
        moving = step(dt / 6);
        if (before === "auto" && s.autoT >= AUTO_MS) {
          launchRef.current?.();
        }
        if (before === "fly" && s.mode === "stuck") {
          land();
        }
        if (before === "fly" && s.mode === "rest") {
          // Missed, or dropped after an error: fade out, then reload.
          if (!s.dud) {
            setPhase("missed");
          }
          later(() => {
            reload();
            runRef.current?.();
            later(() => {
              if (
                live.current.phase === "missed" ||
                live.current.phase === "error"
              ) {
                setPhase("idle");
              }
            }, 1400);
          }, 260);
        }
        if (s.dud && s.mode === "stuck" && s.alpha === 0) {
          // A landed pellet has faded after success: back in the sling.
          reload();
          setPhase("idle");
        }
      }
      paint();
      if (s.mode === "auto") {
        paintAim();
      }
      if (s.mode === "auto" || s.mode === "fly" || s.alpha !== s.alphaTo) {
        moving = true;
      }
      frame.current = moving ? requestAnimationFrame(tick) : 0;
    };
    frame.current = requestAnimationFrame(tick);
  }, [land, later, paint, paintAim, reload, step]);
  runRef.current = run;

  const launch = React.useCallback(() => {
    const s = sim.current;
    Object.assign(s, {
      bandVX: -s.pullX * 14,
      bandVY: -s.pullY * 14,
      bandX: s.x,
      bandY: s.y,
      bounces: 0,
      dud: false,
      mode: "fly",
      vx: -s.pullX * POWER,
      vy: -s.pullY * POWER,
    });
    const power = Math.hypot(s.pullX, s.pullY) / MAX_PULL;
    s.pullX = 0;
    s.pullY = 0;
    sound("bandTwang", { pitch: 0.85 + power * 0.4 });
    sound("whoosh", { volume: 0.5 + power * 0.5 });
    setPhase("flying");
    setOnTarget(false);
    setArmed(false);
    paintAim();
    run();
  }, [paintAim, run, sound]);
  launchRef.current = launch;

  const busy = isBusy(phase);

  /** The assisted shot: pulls back by itself and always lands. */
  const autoFire = React.useCallback(() => {
    const s = sim.current;
    if (live.current.disabled || s.mode !== "rest" || s.alpha < 1) {
      return;
    }
    if (live.current.reduced) {
      Object.assign(s, {
        mode: "stuck",
        seatT: SEAT_MS,
        x: SEAT.x,
        y: SEAT.y,
      });
      paint();
      pelletRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 160,
        easing: "ease-out",
      });
      setPhase("flying");
      land();
      return;
    }
    // The pellet leaves from the pulled-back point at pull times POWER, so
    // solve both at once for a flight that takes AUTO_FLIGHT seconds.
    const k = 1 - POWER * AUTO_FLIGHT;
    Object.assign(s, {
      autoT: 0,
      autoX: (HIT_X - ANCHOR.x) / k,
      autoY: (TARGET.y - ANCHOR.y - 0.5 * GRAVITY * AUTO_FLIGHT ** 2) / k,
      mode: "auto",
    });
    sound("bandStretch", { pitch: 1.2 });
    setPhase("aiming");
    run();
  }, [land, paint, run, sound]);

  const toLocal = (event: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) {
      return { x: 0, y: 0 };
    }
    const box = svg.getBoundingClientRect();
    const k = box.width / W || 1;
    return {
      x: (event.clientX - box.left) / k,
      y: (event.clientY - box.top) / k,
    };
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    const s = sim.current;
    if (disabled || reduced || event.button !== 0 || s.mode !== "rest") {
      return;
    }
    if (s.alpha < 1 || busy) {
      return;
    }
    const point = toLocal(event);
    if (Math.hypot(point.x - ANCHOR.x, point.y - ANCHOR.y) > GRAB_RADIUS) {
      return;
    }
    grab.current = {
      cancelled: false,
      id: event.pointerId,
      moved: false,
      x: point.x,
      y: point.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const { current } = grab;
    if (!current || current.cancelled) {
      return;
    }
    const s = sim.current;
    const point = toLocal(event);
    let pullX = point.x - current.x;
    let pullY = point.y - current.y;
    let length = Math.hypot(pullX, pullY);
    if (!current.moved) {
      if (length < 5) {
        return;
      }
      current.moved = true;
      s.mode = "aim";
      s.stretchStep = 0;
      setPhase("aiming");
    }
    if (length > MAX_PULL) {
      // Past the limit the band resists instead of stopping dead.
      const limited = Math.min(
        MAX_PULL + 14,
        MAX_PULL + (length - MAX_PULL) * 0.14
      );
      pullX *= limited / length;
      pullY *= limited / length;
      length = limited;
    }
    Object.assign(s, {
      pullX,
      pullY,
      x: ANCHOR.x + pullX,
      y: Math.min(GROUND - PELLET_R, ANCHOR.y + pullY),
    });
    const stretch = Math.floor(length / 11);
    if (stretch !== s.stretchStep) {
      s.stretchStep = stretch;
      sound("bandStretch", { pitch: 0.8 + length / 90 });
    }
    paint();
    paintAim();
  };

  /** Puts the pellet back in the pouch. */
  const unload = () => {
    Object.assign(sim.current, {
      mode: "rest",
      pullX: 0,
      pullY: 0,
      x: ANCHOR.x,
      y: ANCHOR.y,
    });
    setPhase("idle");
    paint();
    paintAim();
  };

  const endGrab = (button: HTMLButtonElement, fire: boolean) => {
    const { current } = grab;
    if (!current) {
      return;
    }
    grab.current = null;
    if (button.hasPointerCapture(current.id)) {
      button.releasePointerCapture(current.id);
    }
    if (!current.moved) {
      return;
    }
    // A drag ends in a shot or a cancel, never in the click that follows it.
    skipClick.current = true;
    later(() => {
      skipClick.current = false;
    }, 0);
    if (current.cancelled) {
      return;
    }
    const s = sim.current;
    if (fire && Math.hypot(s.pullX, s.pullY) >= MIN_PULL) {
      launch();
      return;
    }
    unload();
  };

  /**
   * Escape lets go of a pull without firing. The grab stays open until the
   * pointer lifts, so that release cannot count as a click either.
   */
  const cancelGrab = () => {
    const { current } = grab;
    if (!current || current.cancelled) {
      return false;
    }
    current.cancelled = true;
    current.moved = true;
    unload();
    return true;
  };

  React.useEffect(() => {
    alive.current = true;
    paint();
    const pending = timers.current;
    return () => {
      alive.current = false;
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      for (const id of pending) {
        window.clearTimeout(id);
      }
      pending.clear();
    };
  }, [paint]);

  const texts: Record<Phase, string> = {
    aiming: aimStatus(onTarget, armed),
    error: errorLabel,
    flying: "Away it goes",
    idle: hint,
    missed: "Missed. Pull again",
    pending: pendingLabel,
    success: successLabel,
  };
  const status = texts[phase];
  const announce = ANNOUNCED.has(phase) ? status : "";
  const good = phase === "success" || (phase === "aiming" && onTarget);

  return (
    <div
      data-slot="slingshot-submit"
      data-phase={phase}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "relative w-full max-w-[420px] select-none rounded-2xl border bg-card text-card-foreground shadow-sm transition-[border-color,box-shadow] duration-200 data-[disabled]:opacity-50",
        phase === "success" &&
          "border-emerald-500 shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-emerald-500)_22%,transparent)]",
        phase === "error" &&
          "border-destructive shadow-[0_0_0_3px_color-mix(in_oklab,var(--destructive)_22%,transparent)]",
        className
      )}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        aria-hidden="true"
        className="block w-full overflow-hidden rounded-2xl text-foreground"
      >
        <line
          x1="16"
          x2={W - 16}
          y1={GROUND}
          y2={GROUND}
          strokeWidth="2"
          strokeLinecap="round"
          className="stroke-foreground/15"
        />

        <g ref={targetRef}>
          <TargetArt good={good} />
        </g>

        {/* Aim dots */}
        {DOT_IDS.map((id, i) => (
          <circle
            key={id}
            ref={(el) => {
              dotRefs.current[i] = el;
            }}
            r="3"
            style={{ opacity: 0 }}
            className={cn(
              "transition-[fill] duration-150",
              onTarget ? "fill-emerald-500" : "fill-muted-foreground"
            )}
          />
        ))}

        <ellipse
          ref={shadowRef}
          cy={GROUND + 3}
          ry="2.6"
          className="fill-foreground"
        />

        {/* Slingshot */}
        <path
          ref={bandRef}
          fill="none"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-muted-foreground"
        />
        <path
          d={`M 84 ${GROUND} L 84 134 M 84 136 Q 84 112 ${TIP_LEFT.x} ${TIP_LEFT.y} M 84 136 Q 84 112 ${TIP_RIGHT.x} ${TIP_RIGHT.y}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Pellet */}
        <g ref={pelletRef}>
          <circle r={PELLET_R} className="fill-primary" />
          <path
            d="M -7 -4.5 A 8.5 8.5 0 0 1 -1.5 -8.5"
            fill="none"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="stroke-primary-foreground/70"
          />
        </g>

        {SPARKS.map((spark, i) => (
          <circle
            key={spark.id}
            ref={(el) => {
              sparkRefs.current[i] = el;
            }}
            r="2.6"
            style={{ opacity: 0 }}
            className="fill-emerald-500"
          />
        ))}
      </svg>

      <button
        ref={buttonRef}
        type="submit"
        aria-label={label}
        aria-disabled={busy || undefined}
        disabled={disabled}
        className={cn(
          "absolute inset-0 touch-none rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed",
          phase === "aiming" ? "cursor-grabbing" : "cursor-grab"
        )}
        onClick={(event) => {
          // The pellet submits the form when it lands, not the click.
          event.preventDefault();
          if (skipClick.current || busy) {
            return;
          }
          autoFire();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && cancelGrab()) {
            event.preventDefault();
          }
        }}
        onPointerCancel={(event) => endGrab(event.currentTarget, false)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => endGrab(event.currentTarget, true)}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 px-4 pt-3 text-sm">
        <span className="font-semibold">{label}</span>
        <StatusLine good={good} phase={phase} text={status} />
      </div>
      <span aria-live="polite" className="sr-only">
        {announce}
      </span>
    </div>
  );
};
