"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";
import type { SoundName } from "@/registry/coinop/lib/coinop";
import { DURATION, EASE_OUT } from "@/registry/game-feel/lib/game-feel";

export interface RewardBurstProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Change this (a counter, a timestamp) to fire one burst. The first value never fires. */
  trigger: unknown;
  /** How many pieces fly out. Default 12, capped at 24. */
  count?: number;
  /** Coins (round, gold) or confetti (small bars in the theme colors). */
  variant?: "coins" | "confetti";
  /** How far the pieces travel, in pixels. Default 64. */
  spread?: number;
  /** A Coin-Op sound for the burst. Default "prize". Pass null for none. */
  sound?: SoundName | null;
}

const CONFETTI = [
  "var(--primary)",
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-4)",
];

/**
 * RewardBurst: a small burst of coins or confetti from the middle of its parent.
 *
 * Put it inside a `relative` element (a button, a card) and change `trigger`
 * on success. Pieces are hidden from screen readers and from the pointer, and
 * are removed when they land, so nothing stays on the page. Under reduced
 * motion no pieces fly; the sound still plays if there is one.
 *
 * Save it for real wins: a first project, a finished checkout. A burst on every
 * click stops meaning anything.
 */
export const RewardBurst = ({
  trigger,
  count = 12,
  variant = "coins",
  spread = 64,
  sound = "prize",
  className,
  ...props
}: RewardBurstProps) => {
  const reduced = usePrefersReducedMotion();
  const layer = React.useRef<HTMLSpanElement>(null);
  const first = React.useRef(true);
  const options = React.useRef({ count, reduced, sound, spread, variant });
  options.current = { count, reduced, sound, spread, variant };

  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const latest = options.current;
    if (latest.sound) {
      play(latest.sound);
    }
    const host = layer.current;
    if (latest.reduced || !host || typeof host.animate !== "function") {
      return;
    }
    const total = Math.min(24, Math.max(1, latest.count));
    for (let i = 0; i < total; i += 1) {
      const piece = document.createElement("span");
      const coin = latest.variant === "coins";
      piece.style.cssText = [
        "position:absolute;left:50%;top:50%;",
        coin
          ? "width:10px;height:10px;margin:-5px;border-radius:9999px;background:#f5c542;box-shadow:inset 0 -2px 0 #c9971c;"
          : `width:4px;height:9px;margin:-4.5px -2px;border-radius:1px;background:${CONFETTI[i % CONFETTI.length]};`,
      ].join("");
      host.append(piece);

      // Even angles with a little jitter, so the burst reads as round but not stamped.
      const angle = (i / total) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const distance = latest.spread * (0.7 + Math.random() * 0.5);
      const x = Math.cos(angle) * distance;
      const y = Math.sin(angle) * distance;
      const spin = coin ? 0 : (Math.random() - 0.5) * 540;
      const animation = piece.animate(
        [
          { opacity: 1, transform: "translate(0, 0) scale(0.6)" },
          {
            offset: 0.55,
            opacity: 1,
            transform: `translate(${x}px, ${y}px) rotate(${spin / 2}deg) scale(1)`,
          },
          {
            opacity: 0,
            transform: `translate(${x * 1.1}px, ${y * 1.1 + 18}px) rotate(${spin}deg) scale(0.9)`,
          },
        ],
        {
          duration: DURATION.reward * (0.85 + Math.random() * 0.3),
          easing: EASE_OUT,
          fill: "forwards",
        }
      );
      // Removed whether the animation finishes or is cancelled.
      animation.addEventListener("finish", () => piece.remove());
      animation.addEventListener("cancel", () => piece.remove());
    }
  }, [trigger]);

  return (
    <span
      ref={layer}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-visible",
        className
      )}
      {...props}
    />
  );
};
