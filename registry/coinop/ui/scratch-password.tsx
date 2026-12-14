"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * ScratchPassword: a password field where every character is a scratch-off
 * foil tile.
 *
 * It is one real `<input type="password">`, so password managers, autofill,
 * paste and screen readers behave as usual. Rub a tile with the pointer to
 * peek at that character; scratch them all and the field is shown. The
 * show/hide button does the same in one press, for keyboards and screen
 * readers, and it is always there.
 */

export interface ScratchPasswordProps extends Omit<
  React.ComponentProps<"input">,
  "type" | "value" | "defaultValue" | "size"
> {
  /** Controlled value. */
  value?: string;
  /** Initial value when uncontrolled. */
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Controlled shown state. */
  revealed?: boolean;
  defaultRevealed?: boolean;
  onRevealedChange?: (revealed: boolean) => void;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Accessible name of the show/hide button. Its pressed state says which. */
  toggleLabel?: string;
}

/** Space between tiles, in CSS pixels. Also the input's letter spacing. */
const GAP = 6;
const PAD = 14;
const TILE_H = 26;
/** Pointer travel over one tile that scratches it clean. */
const CLEAN_AT = 34;
const BRUSH = 9;
const SWEEP_MS = 28;

interface Tile {
  id: number;
  /** Pointer travel so far. */
  rubbed: number;
  /** Foil fully off. */
  exposed: boolean;
}

let nextTileId = 0;
const makeTile = (exposed: boolean): Tile => {
  nextTileId += 1;
  return { exposed, id: nextTileId, rubbed: 0 };
};

const paintFoil = (canvas: HTMLCanvasElement | null) => {
  if (!canvas) {
    return;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const { width, height } = canvas;
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, width, height);
  const metal = ctx.createLinearGradient(0, 0, width, height);
  metal.addColorStop(0, "#c9ccd3");
  metal.addColorStop(0.45, "#eef0f3");
  metal.addColorStop(0.55, "#b8bcc5");
  metal.addColorStop(1, "#9ea3ad");
  ctx.fillStyle = metal;
  ctx.fillRect(0, 0, width, height);
  // Fine diagonal grain, like printed scratch-off ink.
  ctx.strokeStyle = "rgb(255 255 255 / 0.35)";
  ctx.lineWidth = width / 40;
  for (let x = -height; x < width; x += width / 6) {
    ctx.beginPath();
    ctx.moveTo(x, height);
    ctx.lineTo(x + height, 0);
    ctx.stroke();
  }
};

/**
 * Size the canvas to its layout box. Uses offset sizes, not the bounding
 * rect, so a foil still scaling in is not measured small. Resizing clears
 * a canvas, so this says when it did.
 */
const fitCanvas = (canvas: HTMLCanvasElement): boolean => {
  // Sharp under CSS zoom too: the rendered width over the layout width,
  // read from the tile, which has no transform of its own.
  const tile = canvas.parentElement;
  const scale =
    tile && tile.offsetWidth > 0
      ? tile.getBoundingClientRect().width / tile.offsetWidth
      : 1;
  const dpr = Math.min(4, (window.devicePixelRatio || 1) * (scale || 1));
  const w = Math.round(canvas.offsetWidth * dpr);
  const h = Math.round(canvas.offsetHeight * dpr);
  if (canvas.width === w && canvas.height === h) {
    return false;
  }
  canvas.width = w;
  canvas.height = h;
  return true;
};

/** Keep tiles for the characters that did not change; new ones get new foil. */
const diffTiles = (
  prev: string,
  next: string,
  tiles: Tile[],
  exposed: boolean
) => {
  let start = 0;
  while (
    start < prev.length &&
    start < next.length &&
    prev[start] === next[start]
  ) {
    start += 1;
  }
  let end = 0;
  while (
    end < prev.length - start &&
    end < next.length - start &&
    prev[prev.length - 1 - end] === next[next.length - 1 - end]
  ) {
    end += 1;
  }
  const inserted = Array.from({ length: next.length - start - end }, () =>
    makeTile(exposed)
  );
  return [
    ...tiles.slice(0, start),
    ...inserted,
    ...tiles.slice(prev.length - end),
  ];
};

const EyeIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const EyeOffIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M10.73 5.08a10.43 10.43 0 0 1 11.21 6.57 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-1.44 2.49" />
    <path d="M14.08 14.16a3 3 0 0 1-4.24-4.24" />
    <path d="M17.48 17.5a10.75 10.75 0 0 1-15.42-5.15 1 1 0 0 1 0-.7 10.75 10.75 0 0 1 4.45-5.14" />
    <path d="m2 2 20 20" />
  </svg>
);

// eslint-disable-next-line complexity
export const ScratchPassword = ({
  value: valueProp,
  defaultValue = "",
  onValueChange,
  revealed: revealedProp,
  defaultRevealed = false,
  onRevealedChange,
  muted = false,
  toggleLabel = "Show password",
  disabled = false,
  className,
  onChange,
  onKeyDown,
  onKeyUp,
  onSelect,
  onFocus,
  onBlur,
  autoComplete = "current-password",
  ...inputProps
}: ScratchPasswordProps) => {
  const reduced = usePrefersReducedMotion();
  const [internal, setInternal] = React.useState(defaultValue);
  const value = valueProp ?? internal;
  const [revealedState, setRevealedState] = React.useState(defaultRevealed);
  const revealed = revealedProp ?? revealedState;

  const [tiles, setTiles] = React.useState<Tile[]>(() =>
    Array.from(defaultValue, () => makeTile(defaultRevealed))
  );
  const lastValue = React.useRef(value);
  if (lastValue.current !== value) {
    // New characters arrive under foil unless the field is shown.
    const next = diffTiles(lastValue.current, value, tiles, revealed);
    lastValue.current = value;
    setTiles(next);
  }

  const [focused, setFocused] = React.useState(false);
  const [selection, setSelection] = React.useState({ end: 0, start: 0 });
  const [offset, setOffset] = React.useState(0);
  const [advance, setAdvance] = React.useState(10.8 + GAP);
  /** Characters stay drawn under foil that is still landing. */
  const [coating, setCoating] = React.useState(false);

  const live = React.useRef({ disabled, muted, reduced, revealed, tiles });
  live.current = { disabled, muted, reduced, revealed, tiles };

  const inputRef = React.useRef<HTMLInputElement>(null);
  const fieldRef = React.useRef<HTMLDivElement>(null);
  const measureRef = React.useRef<HTMLSpanElement>(null);
  const caretRef = React.useRef<HTMLSpanElement>(null);
  const flakesRef = React.useRef<HTMLDivElement>(null);
  const canvases = React.useRef(new Map<number, HTMLCanvasElement>());
  const timers = React.useRef(new Set<number>());
  const scratch = React.useRef<{
    x: number;
    y: number;
    moved: boolean;
    lastSound: number;
    lastFlake: number;
  } | null>(null);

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
      fn();
    }, ms);
    timers.current.add(id);
  }, []);

  React.useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const id of pending) {
        window.clearTimeout(id);
      }
      pending.clear();
    };
  }, []);

  // One character's width in the mono font, plus the gap. Layout pixels, not
  // screen pixels, so it matches `localX` when an ancestor is zoomed.
  React.useLayoutEffect(() => {
    const measure = () => {
      const el = measureRef.current;
      if (el) {
        setAdvance(el.offsetWidth / 10 + GAP);
      }
    };
    measure();
    const settle = async () => {
      await document.fonts?.ready;
      measure();
    };
    void settle();
  }, []);

  const setRevealed = React.useCallback(
    (next: boolean) => {
      if (revealedProp === undefined) {
        setRevealedState(next);
      }
      onRevealedChange?.(next);
    },
    [onRevealedChange, revealedProp]
  );

  const syncSelection = React.useCallback(() => {
    const input = inputRef.current;
    if (!input) {
      return;
    }
    setSelection({
      end: input.selectionEnd ?? input.value.length,
      start: input.selectionStart ?? input.value.length,
    });
  }, []);

  // Keep the caret in view when the text is wider than the field.
  React.useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) {
      return;
    }
    const width = field.clientWidth;
    const caretX = PAD + selection.end * advance;
    setOffset((current) => {
      const content = PAD * 2 + value.length * advance;
      let next = current;
      if (caretX - next > width - PAD) {
        next = caretX - width + PAD;
      } else if (caretX - next < PAD) {
        next = caretX - PAD;
      }
      return Math.max(0, Math.min(next, Math.max(0, content - width)));
    });
  }, [advance, selection.end, value.length]);

  // The caret blinks from where it last moved to.
  React.useEffect(() => {
    const caret = caretRef.current;
    if (!caret || !focused || reduced) {
      return;
    }
    const blink = caret.animate(
      [
        { offset: 0, opacity: 1 },
        { offset: 0.5, opacity: 1 },
        { offset: 0.5, opacity: 0 },
        { offset: 1, opacity: 0 },
      ],
      { duration: 1060, iterations: Number.POSITIVE_INFINITY }
    );
    return () => blink.cancel();
  }, [focused, reduced, selection]);

  // Fresh foil on every tile canvas that is new or recoated.
  React.useLayoutEffect(() => {
    for (const tile of tiles) {
      const canvas = canvases.current.get(tile.id);
      if (canvas && !tile.exposed && tile.rubbed === 0) {
        const resized = fitCanvas(canvas);
        if (resized || canvas.dataset.coated !== "true") {
          paintFoil(canvas);
          canvas.dataset.coated = "true";
        }
      }
    }
  }, [tiles]);

  const commit = (next: string) => {
    if (valueProp === undefined) {
      setInternal(next);
    }
    onValueChange?.(next);
  };

  const reveal = () => {
    if (!live.current.reduced) {
      sound("foilSweep");
    }
    setCoating(false);
    setTiles((current) => current.map((tile) => ({ ...tile, exposed: true })));
    setRevealed(true);
  };

  const hide = () => {
    sound("foilCoat");
    for (const canvas of canvases.current.values()) {
      delete canvas.dataset.coated;
    }
    setCoating(true);
    setTiles((current) =>
      current.map((tile) => ({ ...tile, exposed: false, rubbed: 0 }))
    );
    setRevealed(false);
    later(
      () => setCoating(false),
      live.current.reduced ? 0 : 260 + value.length * SWEEP_MS
    );
  };

  // A controlled `revealed` from outside lines the foil up with it.
  React.useEffect(() => {
    const all = live.current.tiles;
    if (revealed && all.some((tile) => !tile.exposed)) {
      setTiles(all.map((tile) => ({ ...tile, exposed: true })));
    } else if (
      !revealed &&
      all.length > 0 &&
      all.every((tile) => tile.exposed)
    ) {
      for (const canvas of canvases.current.values()) {
        delete canvas.dataset.coated;
      }
      setTiles(all.map((tile) => ({ ...tile, exposed: false, rubbed: 0 })));
    }
  }, [revealed]);

  /**
   * A pointer x in the text's own pixels. Divides out any CSS zoom or
   * transform scale on an ancestor, so tiles line up when the field is scaled.
   */
  const localX = (clientX: number) => {
    const field = fieldRef.current;
    if (!field) {
      return 0;
    }
    const rect = field.getBoundingClientRect();
    const scale = field.offsetWidth > 0 ? rect.width / field.offsetWidth : 1;
    return (clientX - rect.left) / (scale || 1) + offset - PAD;
  };

  const tileAt = (clientX: number) => Math.floor(localX(clientX) / advance);

  const spawnFlake = (clientX: number, clientY: number) => {
    const host = flakesRef.current;
    if (!host || live.current.reduced) {
      return;
    }
    const rect = host.getBoundingClientRect();
    const flake = document.createElement("span");
    const size = 2 + Math.random() * 2.5;
    flake.style.cssText = `position:absolute;left:${clientX - rect.left}px;top:${clientY - rect.top}px;width:${size}px;height:${size}px;border-radius:1px;background:#b8bcc5;pointer-events:none;`;
    host.append(flake);
    const drift = (Math.random() - 0.5) * 24;
    const fall = 16 + Math.random() * 18;
    const animation = flake.animate(
      [
        { opacity: 1, transform: "translate(0,0) rotate(0deg)" },
        {
          opacity: 0,
          transform: `translate(${drift}px,${fall}px) rotate(${Math.random() * 180}deg)`,
        },
      ],
      {
        duration: 420 + Math.random() * 200,
        easing: "cubic-bezier(0.3,0,0.8,0.6)",
      }
    );
    animation.addEventListener("finish", () => flake.remove(), { once: true });
    animation.addEventListener("cancel", () => flake.remove(), { once: true });
  };

  /** Scratch along a pointer segment, in client coordinates. */
  const scratchSegment = (
    from: { x: number; y: number },
    to: { x: number; y: number }
  ) => {
    const current = live.current.tiles;
    const lo = Math.max(0, tileAt(Math.min(from.x, to.x) - BRUSH));
    const hi = Math.min(
      current.length - 1,
      tileAt(Math.max(from.x, to.x) + BRUSH)
    );
    if (hi < lo) {
      return false;
    }
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    let touched = false;
    const cleaned: number[] = [];
    for (let i = lo; i <= hi; i += 1) {
      const tile = current[i];
      const canvas = tile ? canvases.current.get(tile.id) : undefined;
      if (!tile || tile.exposed || !canvas) {
        continue;
      }
      const rect = canvas.getBoundingClientRect();
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        continue;
      }
      const sx = canvas.width / rect.width;
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineCap = "round";
      ctx.lineWidth = BRUSH * sx;
      ctx.beginPath();
      ctx.moveTo((from.x - rect.left) * sx, (from.y - rect.top) * sx);
      ctx.lineTo((to.x - rect.left) * sx, (to.y - rect.top) * sx);
      ctx.stroke();
      // Count only the travel that passes over this tile.
      const left = Math.max(Math.min(from.x, to.x), rect.left - BRUSH / 2);
      const right = Math.min(Math.max(from.x, to.x), rect.right + BRUSH / 2);
      const span = Math.abs(to.x - from.x);
      const share = span < 1 ? 1 : Math.max(0, right - left) / span;
      const midY = (from.y + to.y) / 2;
      if (midY < rect.top - BRUSH || midY > rect.bottom + BRUSH) {
        continue;
      }
      tile.rubbed += length * share;
      touched = true;
      if (tile.rubbed >= CLEAN_AT) {
        cleaned.push(tile.id);
      }
    }
    if (touched) {
      setTiles((all) =>
        all.map((tile) =>
          cleaned.includes(tile.id) ? { ...tile, exposed: true } : { ...tile }
        )
      );
      for (const [n] of cleaned.entries()) {
        sound("foilOff", { pitch: 0.9 + Math.random() * 0.25 + n * 0.04 });
      }
      const remaining = current.filter(
        (tile) => !tile.exposed && !cleaned.includes(tile.id)
      );
      if (cleaned.length > 0 && remaining.length === 0) {
        setRevealed(true);
      }
    }
    return touched;
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLInputElement>) => {
    if (disabled || event.button !== 0) {
      return;
    }
    // The caret goes where the tile is, not where the hidden bullets are.
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    scratch.current = {
      lastFlake: 0,
      lastSound: 0,
      moved: false,
      x: event.clientX,
      y: event.clientY,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLInputElement>) => {
    const { current } = scratch;
    if (!current) {
      return;
    }
    const to = { x: event.clientX, y: event.clientY };
    if (!current.moved && Math.hypot(to.x - current.x, to.y - current.y) < 4) {
      return;
    }
    current.moved = true;
    const touched = scratchSegment(current, to);
    const now = performance.now();
    if (touched && now - current.lastSound > 55) {
      current.lastSound = now;
      sound("scratch", { pitch: 0.85 + Math.random() * 0.3 });
    }
    if (touched && now - current.lastFlake > 30) {
      current.lastFlake = now;
      spawnFlake(to.x, to.y);
    }
    current.x = to.x;
    current.y = to.y;
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLInputElement>) => {
    const { current } = scratch;
    scratch.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const input = inputRef.current;
    if (!current || !input) {
      return;
    }
    input.focus({ preventScroll: true });
    if (!current.moved) {
      const x = localX(event.clientX);
      const at = Math.max(0, Math.min(value.length, Math.round(x / advance)));
      input.setSelectionRange(at, at);
    }
    syncSelection();
  };

  const exposedCount = tiles.filter((tile) => tile.exposed).length;
  const collapsed = selection.start === selection.end;
  const invalid =
    inputProps["aria-invalid"] === true ||
    inputProps["aria-invalid"] === "true";

  return (
    <div
      data-slot="scratch-password"
      data-disabled={disabled ? "" : undefined}
      data-invalid={invalid ? "" : undefined}
      className={cn(
        "bg-background relative flex h-12 w-full max-w-[400px] items-center rounded-xl border shadow-xs transition-[border-color,box-shadow] duration-200",
        "has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-ring/50 has-[input:focus-visible]:ring-[3px]",
        "data-[invalid]:border-destructive data-[invalid]:ring-destructive/20 dark:data-[invalid]:ring-destructive/40 data-[invalid]:ring-[3px] data-[disabled]:opacity-50",
        className
      )}
    >
      <div
        ref={fieldRef}
        className="relative h-full min-w-0 flex-1 overflow-hidden rounded-l-xl"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 flex items-center font-mono text-lg whitespace-pre"
          style={{
            paddingLeft: PAD,
            transform: `translateX(${-offset}px)`,
          }}
        >
          <span ref={measureRef} className="invisible absolute whitespace-pre">
            0000000000
          </span>
          {tiles.map((tile, i) => {
            const char = value[i] ?? "";
            const selected =
              focused &&
              !collapsed &&
              i >= selection.start &&
              i < selection.end;
            const showChar = tile.exposed || tile.rubbed > 0 || coating;
            return (
              <span
                key={tile.id}
                className="relative flex shrink-0 items-center justify-center"
                style={{ height: TILE_H, width: advance }}
              >
                <span
                  className={cn(
                    "absolute inset-y-0 rounded-[5px] bg-amber-50 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)] dark:bg-neutral-800 dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]",
                    selected && "ring-ring ring-2"
                  )}
                  style={{ left: 2 - GAP / 2, right: 2 + GAP / 2 }}
                />
                <span
                  className="text-foreground relative leading-none"
                  style={{ marginRight: GAP }}
                >
                  {showChar ? char : ""}
                </span>
                <canvas
                  ref={(el) => {
                    if (el) {
                      canvases.current.set(tile.id, el);
                    } else {
                      canvases.current.delete(tile.id);
                    }
                  }}
                  className={cn(
                    "absolute inset-y-0 h-full rounded-[5px] transition-[opacity,scale,filter] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
                    tile.exposed
                      ? "scale-90 opacity-0 blur-[1px] duration-200"
                      : "scale-100 opacity-100 blur-0 duration-300"
                  )}
                  style={{
                    left: 2 - GAP / 2,
                    transitionDelay:
                      tile.rubbed === 0 && !reduced
                        ? `${i * SWEEP_MS}ms`
                        : "0ms",
                    width: advance - 4,
                  }}
                />
              </span>
            );
          })}
          <span
            ref={caretRef}
            className={cn(
              "bg-foreground absolute w-0.5 rounded-full",
              focused && collapsed ? "opacity-100" : "opacity-0"
            )}
            style={{
              height: TILE_H - 4,
              left: PAD + selection.end * advance - GAP / 2 - 1,
            }}
          />
        </div>

        <input
          {...inputProps}
          ref={inputRef}
          type={revealed ? "text" : "password"}
          value={value}
          disabled={disabled}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          onChange={(event) => {
            onChange?.(event);
            commit(event.target.value);
            requestAnimationFrame(syncSelection);
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            requestAnimationFrame(syncSelection);
          }}
          onKeyUp={(event) => {
            onKeyUp?.(event);
            syncSelection();
          }}
          onSelect={(event) => {
            onSelect?.(event);
            syncSelection();
          }}
          onFocus={(event) => {
            onFocus?.(event);
            setFocused(true);
            syncSelection();
          }}
          onBlur={(event) => {
            onBlur?.(event);
            setFocused(false);
          }}
          onMouseDown={(event) => {
            // Focus and the caret are placed on pointer up, by tile.
            if (!disabled) {
              event.preventDefault();
            }
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            scratch.current = null;
          }}
          className="placeholder:text-muted-foreground absolute inset-0 size-full cursor-text touch-pan-y bg-transparent font-mono text-lg text-transparent caret-transparent outline-none selection:bg-transparent [-webkit-text-fill-color:transparent] placeholder:font-sans placeholder:text-base placeholder:tracking-normal placeholder:[-webkit-text-fill-color:var(--muted-foreground)] disabled:cursor-not-allowed"
          style={{ letterSpacing: GAP, paddingLeft: PAD, paddingRight: PAD }}
        />
      </div>

      <button
        type="button"
        aria-label={toggleLabel}
        aria-pressed={revealed}
        aria-controls={inputProps.id}
        disabled={disabled}
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => (revealed ? hide() : reveal())}
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring relative mr-1 grid size-10 shrink-0 place-items-center rounded-lg outline-none focus-visible:ring-2 active:scale-[0.96] transition-[color,scale] duration-150 motion-reduce:transition-none motion-reduce:active:scale-100 after:absolute after:-inset-0.5 after:content-[''] disabled:cursor-not-allowed"
      >
        <EyeIcon
          className={cn(
            "col-start-1 row-start-1 size-[18px] transition-[opacity,scale,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
            revealed
              ? "scale-25 opacity-0 blur-[4px]"
              : "scale-100 opacity-100 blur-0"
          )}
        />
        <EyeOffIcon
          className={cn(
            "col-start-1 row-start-1 size-[18px] transition-[opacity,scale,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
            revealed
              ? "scale-100 opacity-100 blur-0"
              : "scale-25 opacity-0 blur-[4px]"
          )}
        />
      </button>

      <div
        ref={flakesRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-visible"
      />
      <span className="sr-only" aria-live="polite">
        {exposedCount > 0 && !revealed && value.length > 0
          ? `${exposedCount} of ${value.length} characters uncovered`
          : ""}
      </span>
    </div>
  );
};
