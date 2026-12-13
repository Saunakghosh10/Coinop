"use client";

import { LoaderCircle } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";
import type { SoundName } from "@/registry/coinop/lib/coinop";
import { usePress } from "@/registry/game-feel/hooks/use-press";
import { useShake } from "@/registry/game-feel/hooks/use-shake";
import { SuccessCheck } from "@/registry/game-feel/ui/success-check";

type Phase = "idle" | "pending" | "success" | "error";

export interface JuicyButtonProps extends Omit<
  React.ComponentProps<typeof Button>,
  "onClick" | "asChild"
> {
  /**
   * Runs on press. Return a promise to get the pending state; it resolves to
   * success and rejects to error. Return nothing for a plain press.
   */
  onPress?: (event: React.MouseEvent<HTMLButtonElement>) => unknown;
  /** Label while the promise runs. Default "Working". */
  pendingLabel?: React.ReactNode;
  /** Label after success. Default "Done". */
  successLabel?: React.ReactNode;
  /** Label after an error. Default "Try again". */
  errorLabel?: React.ReactNode;
  /** How long success and error stay before the button resets, in ms. Default 1400. */
  resetAfter?: number;
  /** Sounds for press, success and error. Pass null for any of them to keep it quiet. */
  sounds?: {
    press?: SoundName | null;
    success?: SoundName | null;
    error?: SoundName | null;
  };
}

/**
 * JuicyButton: a shadcn Button that presses, waits, and lands.
 *
 * Press squashes it, a pending promise swaps the label for a spinner, success
 * draws a check with a chime, and an error shakes it with a buzz. Every label
 * sits in the same grid cell, so the button never changes width. A polite
 * live region reads out pending, success and error. Under reduced motion it
 * does not squash or shake; labels cross-fade and sounds still play.
 */
export const JuicyButton = ({
  onPress,
  children,
  pendingLabel = "Working",
  successLabel = "Done",
  errorLabel = "Try again",
  resetAfter = 1400,
  sounds,
  disabled,
  className,
  ...props
}: JuicyButtonProps) => {
  const reduced = usePrefersReducedMotion();
  const [phase, setPhase] = React.useState<Phase>("idle");
  const busy = phase === "pending";
  const press = usePress<HTMLButtonElement>({
    disabled: disabled || busy,
    sound: sounds?.press === null ? undefined : (sounds?.press ?? "padPress"),
  });
  const [shakeRef, shake] = useShake<HTMLButtonElement>({ sound: null });
  const mounted = React.useRef(true);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, []);

  const ref = React.useCallback(
    (node: HTMLButtonElement | null) => {
      press(node);
      shakeRef.current = node;
    },
    [press, shakeRef]
  );

  const settle = (next: "success" | "error") => {
    if (!mounted.current) {
      return;
    }
    setPhase(next);
    if (next === "error") {
      const sound = sounds?.error === undefined ? "deny" : sounds.error;
      if (sound) {
        play(sound);
      }
      shake();
    }
    timer.current = setTimeout(
      () => mounted.current && setPhase("idle"),
      resetAfter
    );
  };

  const onClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    if (busy) {
      return;
    }
    if (timer.current) {
      clearTimeout(timer.current);
    }
    const result = onPress?.(event);
    if (result && typeof (result as Promise<unknown>).then === "function") {
      setPhase("pending");
      try {
        await result;
        settle("success");
      } catch {
        settle("error");
      }
    }
  };

  const layer = (active: boolean) =>
    cn(
      "col-start-1 row-start-1 inline-flex items-center justify-center gap-2",
      "transition-[opacity,filter] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
      active ? "opacity-100 blur-0" : "pointer-events-none opacity-0",
      !active && !reduced && "blur-[2px]"
    );

  const status = {
    error: "Something went wrong",
    idle: "",
    pending: "Working",
    success: "Done",
  }[phase];

  return (
    <Button
      ref={ref}
      disabled={disabled}
      aria-busy={busy || undefined}
      data-phase={phase}
      className={cn("relative", busy && "cursor-progress", className)}
      onClick={onClick}
      {...props}
    >
      <span className="grid">
        <span
          className={layer(phase === "idle")}
          aria-hidden={phase !== "idle" || undefined}
        >
          {children}
        </span>
        <span className={layer(phase === "pending")} aria-hidden="true">
          <LoaderCircle className="size-4 motion-safe:animate-spin" />
          {pendingLabel}
        </span>
        <span className={layer(phase === "success")} aria-hidden="true">
          <SuccessCheck
            show={phase === "success"}
            size={16}
            sound={sounds?.success === undefined ? "chime" : sounds.success}
          />
          {successLabel}
        </span>
        <span className={layer(phase === "error")} aria-hidden="true">
          {errorLabel}
        </span>
      </span>
      <span role="status" aria-live="polite" className="sr-only">
        {status}
      </span>
    </Button>
  );
};
