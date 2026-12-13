"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * TokenCounter: a character budget paid for in tokens.
 *
 * It is one real <textarea>, so typing, paste, autofill, labels and form
 * posts all work natively. Beside it stands a coin tube holding the budget.
 * Every `perToken` characters you type spend one token, and a coin drops out
 * of the bottom of the tube. Deleting text puts the coins back.
 */

export type TokenCounterStatus = "idle" | "success" | "error";

export interface TokenCounterProps extends Omit<
  React.ComponentProps<"textarea">,
  "value" | "defaultValue" | "maxLength"
> {
  /** Character budget. */
  limit?: number;
  /** Characters each token pays for. */
  perToken?: number;
  /** Stop typing at the limit instead of letting the text run over. */
  enforce?: boolean;
  /** Start announcing the tokens left once this many remain. */
  warnAt?: number;
  /** Controlled value. */
  value?: string;
  /** Initial value when uncontrolled. */
  defaultValue?: string;
  /** Called with the new text on every change. */
  onValueChange?: (value: string) => void;
  /** "error" marks the field invalid. Running over the limit always does. */
  status?: TokenCounterStatus;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
}

/** The tube draws at most this many coins. Past it, one coin is several tokens. */
const MAX_COINS = 40;
const SHAKE_MS = 260;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Tokens and coins for a text of `length` characters. */
const measure = (length: number, limit: number, perToken: number) => {
  const size = Math.max(1, Math.floor(perToken));
  const budget = Math.max(1, Math.floor(limit));
  const total = Math.ceil(budget / size);
  const spent = Math.min(total, Math.ceil(length / size));
  const coins = Math.min(total, MAX_COINS);
  return {
    budget,
    coins,
    coinsSpent: Math.round((spent / total) * coins),
    left: total - spent,
    over: Math.max(0, length - budget),
    size,
    spent,
    total,
  };
};

/** What the counter under the field says. */
const counterText = (left: number, over: number) => {
  if (over > 0) {
    return `${plural(over, "character")} over`;
  }
  return left === 0 ? "Out of tokens" : `${plural(left, "token")} left`;
};

/** The sound for a change that spends `delta` tokens. */
const coinCue = (
  delta: number,
  wentOver: boolean
): {
  name: Parameters<typeof play>[0];
  options?: Parameters<typeof play>[1];
} | null => {
  if (wentOver) {
    return { name: "deny", options: { pitch: 1 } };
  }
  if (delta === 1) {
    return { name: "coinOut" };
  }
  if (delta === -1) {
    return { name: "coinInsert", options: { volume: 0.7 } };
  }
  return delta === 0 ? null : { name: "coinRattle", options: { pitch: 1 } };
};

/** The stack inside the tube. Coin k is the k-th token spent, from the bottom. */
const Coins = ({
  ids,
  spent,
  reduced,
}: {
  ids: string[];
  spent: number;
  reduced: boolean;
}) => (
  <div className="relative h-full">
    {ids.map((coinId, k) => {
      const gone = k < spent;
      // Spent coins wait just below the tube, so a refund rises back in.
      const slot = gone ? -1.5 : k - spent;
      return (
        <div
          key={coinId}
          className={cn(
            "absolute inset-x-0 bottom-0 flex items-center justify-center",
            reduced
              ? "transition-opacity duration-150"
              : "transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]",
            gone ? "opacity-0" : "opacity-100"
          )}
          style={{
            height: `${100 / ids.length}%`,
            transform: `translateY(${-slot * 100}%)`,
          }}
        >
          <span className="bg-coin border-coin-ink block h-1.5 max-h-full min-h-0.5 w-full rounded-full border" />
        </div>
      );
    })}
  </div>
);

/** The line under the field: the exchange rate and what is left. */
const Readout = ({
  id,
  size,
  invalid,
  children,
}: {
  id: string;
  size: number;
  invalid: boolean;
  children: React.ReactNode;
}) => (
  <div className="flex items-baseline justify-between gap-3 text-xs">
    <span className="text-muted-foreground">
      1 token = {plural(size, "character")}
    </span>
    <span
      id={id}
      className={cn(
        "font-mono tabular-nums",
        invalid ? "text-destructive" : "text-muted-foreground"
      )}
    >
      {children}
    </span>
  </div>
);

export const TokenCounter = ({
  limit = 200,
  perToken = 10,
  enforce = false,
  warnAt = 3,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onChange,
  onBeforeInput,
  status = "idle",
  muted = false,
  disabled = false,
  rows = 4,
  className,
  ref,
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: TokenCounterProps) => {
  const reduced = usePrefersReducedMotion();
  const uid = React.useId();
  const counterId = `${uid}-counter`;
  const liveId = `${uid}-live`;

  const [internal, setInternal] = React.useState(defaultValue);
  const value = valueProp ?? internal;

  const { size, budget, total, spent, left, over, coins, coinsSpent } = measure(
    value.length,
    limit,
    perToken
  );
  const invalid = over > 0 || status === "error";

  const coinIds = React.useMemo(
    () => Array.from({ length: coins }, (_, k) => `${uid}-coin-${k}`),
    [coins, uid]
  );

  const tubeRef = React.useRef<HTMLDivElement>(null);
  const live = React.useRef({ left, muted, over, reduced });
  live.current = { left, muted, over, reduced };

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

  const shake = React.useCallback(() => {
    if (live.current.reduced) {
      return;
    }
    tubeRef.current?.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-3px)" },
        { transform: "translateX(3px)" },
        { transform: "translateX(-2px)" },
        { transform: "translateX(0)" },
      ],
      { duration: SHAKE_MS, easing: "ease-out" }
    );
  }, []);

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = event.target.value;
    const before = live.current;
    const nextSpent = Math.min(total, Math.ceil(next.length / size));
    const nextOver = Math.max(0, next.length - budget);
    const delta = nextSpent - spent;

    if (before.over === 0 && nextOver > 0) {
      shake();
    }
    const cue = coinCue(delta, before.over === 0 && nextOver > 0);
    if (cue) {
      // Pitch climbs as the tube empties.
      sound(cue.name, {
        pitch: 1 + (nextSpent / total) * 0.35,
        ...cue.options,
      });
    }

    if (valueProp === undefined) {
      setInternal(next);
    }
    onValueChange?.(next);
    onChange?.(event);
  };

  // With `enforce`, the browser stops input at the limit. Say so out loud.
  const handleBeforeInput = (event: React.InputEvent<HTMLTextAreaElement>) => {
    onBeforeInput?.(event);
    const field = event.currentTarget;
    const replacing = field.selectionEnd - field.selectionStart;
    if (enforce && event.data && field.value.length - replacing >= budget) {
      sound("deny", { volume: 0.6 });
      shake();
    }
  };

  // Announce only what matters: the last few tokens, empty, and over.
  const [announce, setAnnounce] = React.useState("");
  const announced = React.useRef({ left, over: over > 0 });
  React.useEffect(() => {
    const prev = announced.current;
    announced.current = { left, over: over > 0 };
    if (over > 0 && !prev.over) {
      setAnnounce("Over the limit.");
    } else if (over === 0 && prev.over) {
      setAnnounce("Back within the limit.");
    } else if (left !== prev.left && left <= warnAt && over === 0) {
      setAnnounce(
        left === 0 ? "Out of tokens." : `${plural(left, "token")} left.`
      );
    }
  }, [left, over, warnAt]);

  const counter = counterText(left, over);

  return (
    <div
      data-slot="token-counter"
      data-state={invalid ? "error" : status}
      data-disabled={disabled ? "" : undefined}
      className={cn("flex w-full max-w-md flex-col gap-2", className)}
    >
      <div className="flex items-stretch gap-3">
        <textarea
          {...props}
          ref={ref}
          rows={rows}
          value={value}
          disabled={disabled}
          maxLength={enforce ? budget : undefined}
          aria-invalid={invalid || ariaInvalid || undefined}
          aria-describedby={cn(counterId, describedBy) || undefined}
          onChange={handleChange}
          onBeforeInput={handleBeforeInput}
          className={cn(
            "border-input placeholder:text-muted-foreground min-h-36 w-full min-w-0 flex-1 resize-y rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none sm:text-sm",
            "focus-visible:border-ring focus-visible:ring-ring/50 transition-[color,box-shadow] focus-visible:ring-[3px]",
            "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
            "disabled:cursor-not-allowed disabled:opacity-50"
          )}
        />

        {/* The coin tube. Decoration only: the counter below says the same. */}
        <div
          ref={tubeRef}
          aria-hidden="true"
          className={cn(
            "bg-muted/40 relative w-10 shrink-0 overflow-hidden rounded-full border px-1 py-2 transition-colors duration-200",
            invalid && "border-destructive",
            disabled && "opacity-50"
          )}
        >
          <Coins ids={coinIds} spent={coinsSpent} reduced={reduced} />
        </div>
      </div>

      <Readout id={counterId} size={size} invalid={invalid}>
        {counter}
      </Readout>

      <span id={liveId} role="status" aria-live="polite" className="sr-only">
        {announce}
      </span>
    </div>
  );
};
