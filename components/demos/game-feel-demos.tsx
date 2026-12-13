"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { wait } from "@/components/demos/wait";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckoutForm } from "@/registry/game-feel/blocks/checkout-form";
import { EmptyState } from "@/registry/game-feel/blocks/empty-state";
import { SettingsToggles } from "@/registry/game-feel/blocks/settings-toggles";
import { usePop } from "@/registry/game-feel/hooks/use-pop";
import { usePress } from "@/registry/game-feel/hooks/use-press";
import { useShake } from "@/registry/game-feel/hooks/use-shake";
import { CountUp } from "@/registry/game-feel/ui/count-up";
import { JuicyButton } from "@/registry/game-feel/ui/juicy-button";
import { RewardBurst } from "@/registry/game-feel/ui/reward-burst";
import { SuccessCheck } from "@/registry/game-feel/ui/success-check";

export const UsePressDemo = () => {
  const press = usePress<HTMLButtonElement>({ sound: "padPress" });
  return (
    <DemoFrame>
      <Button ref={press} size="lg">
        Press me
      </Button>
      <p className="text-sm text-muted-foreground">
        Try a click, or Tab then Space.
      </p>
    </DemoFrame>
  );
};

export const UseShakeDemo = () => {
  const [ref, shake] = useShake<HTMLDivElement>();
  const [error, setError] = React.useState(false);
  const id = React.useId();
  return (
    <DemoFrame>
      <div ref={ref} className="grid w-full max-w-xs gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          Invite code
        </label>
        <div className="flex gap-2">
          <Input
            id={id}
            placeholder="ARCADE"
            aria-invalid={error || undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            onChange={() => setError(false)}
          />
          <Button
            variant="outline"
            onClick={() => {
              setError(true);
              shake();
            }}
          >
            Check
          </Button>
        </div>
        {error ? (
          <p id={`${id}-error`} className="text-sm text-destructive">
            That code has expired.
          </p>
        ) : null}
      </div>
    </DemoFrame>
  );
};

export const UsePopDemo = () => {
  const [count, setCount] = React.useState(3);
  const ref = usePop<HTMLSpanElement>(count, { sound: "segTick" });
  return (
    <DemoFrame>
      <Button variant="outline" onClick={() => setCount((n) => n + 1)}>
        Notifications
        <span
          ref={ref}
          className="inline-flex min-w-5 justify-center rounded-full bg-primary px-1.5 text-xs text-primary-foreground tabular-nums"
        >
          {count}
        </span>
      </Button>
    </DemoFrame>
  );
};

export const CountUpDemo = () => {
  const [score, setScore] = React.useState(1200);
  return (
    <DemoFrame>
      <CountUp
        value={score}
        tickSound="reelTick"
        className="text-4xl font-medium"
      />
      <Button
        variant="outline"
        onClick={() =>
          setScore((n) => n + 250 + Math.round(Math.random() * 500))
        }
      >
        Add points
      </Button>
    </DemoFrame>
  );
};

export const SuccessCheckDemo = () => {
  const [done, setDone] = React.useState(false);
  return (
    <DemoFrame>
      <div className="flex items-center gap-3">
        <SuccessCheck
          show={done}
          size={32}
          className="text-green-600 dark:text-green-500"
        />
        <span className="text-sm">
          {done ? "Backup finished" : "Backup not run"}
        </span>
      </div>
      <Button variant="outline" onClick={() => setDone((v) => !v)}>
        {done ? "Reset" : "Finish backup"}
      </Button>
    </DemoFrame>
  );
};

export const RewardBurstDemo = () => {
  const [wins, setWins] = React.useState(0);
  const [variant, setVariant] = React.useState<"coins" | "confetti">("coins");
  return (
    <DemoFrame>
      <div className="relative">
        <Button size="lg" onClick={() => setWins((n) => n + 1)}>
          Claim reward
        </Button>
        <RewardBurst trigger={wins} variant={variant} />
      </div>
      <div className="flex gap-2 text-sm" role="group" aria-label="Burst style">
        {(["coins", "confetti"] as const).map((v) => (
          <Button
            key={v}
            size="sm"
            variant={variant === v ? "secondary" : "ghost"}
            aria-pressed={variant === v}
            onClick={() => setVariant(v)}
          >
            {v === "coins" ? "Coins" : "Confetti"}
          </Button>
        ))}
      </div>
    </DemoFrame>
  );
};

export const JuicyButtonDemo = () => {
  const fail = React.useRef(false);
  return (
    <DemoFrame>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <JuicyButton onPress={() => wait(900)}>Save changes</JuicyButton>
        <JuicyButton
          variant="outline"
          onPress={async () => {
            await wait(700);
            fail.current = !fail.current;
            if (fail.current) {
              throw new Error("offline");
            }
          }}
          errorLabel="Offline, try again"
        >
          Sync now
        </JuicyButton>
      </div>
      <p className="text-sm text-muted-foreground">
        The second button fails every other time.
      </p>
    </DemoFrame>
  );
};

export const CheckoutFormDemo = () => (
  <DemoFrame>
    <CheckoutForm />
  </DemoFrame>
);

export const SettingsTogglesDemo = () => (
  <DemoFrame>
    <SettingsToggles />
  </DemoFrame>
);

export const EmptyStateDemo = () => (
  <DemoFrame>
    <EmptyState />
  </DemoFrame>
);

/** The plain form the skill starts from, for the before/after clip. */
const PlainCheckout = () => {
  const [seats, setSeats] = React.useState(3);
  const [error, setError] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const id = React.useId();
  return (
    <form
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        const email = String(
          new FormData(event.currentTarget).get("email") ?? ""
        );
        if (!email.includes("@")) {
          setError(true);
          return;
        }
        setSaving(true);
        await wait(900);
        setSaving(false);
      }}
      className="grid w-full max-w-sm gap-5 rounded-xl border bg-card p-6 text-card-foreground"
    >
      <div className="grid gap-1">
        <h3 className="text-base font-medium">Team plan</h3>
        <p className="text-sm text-muted-foreground">
          $12.00 per seat, billed monthly.
        </p>
      </div>
      <div className="grid gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          Billing email
        </label>
        <Input
          id={id}
          name="email"
          placeholder="name@company.com"
          onChange={() => setError(false)}
        />
        {error ? (
          <p className="text-sm text-destructive">
            Enter an email address like name@company.com.
          </p>
        ) : null}
      </div>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Seats</span>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Fewer seats"
            onClick={() => setSeats((n) => Math.max(1, n - 1))}
          >
            -
          </Button>
          <span className="w-6 text-center tabular-nums">{seats}</span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="More seats"
            onClick={() => setSeats((n) => n + 1)}
          >
            +
          </Button>
        </div>
      </div>
      <div className="flex items-baseline justify-between border-t pt-4">
        <span className="text-sm text-muted-foreground">Total per month</span>
        <span className="text-xl font-medium tabular-nums">
          ${(seats * 12).toFixed(2)}
        </span>
      </div>
      <Button type="submit" size="lg" disabled={saving}>
        {saving ? "Paying..." : `Pay $${(seats * 12).toFixed(2)}`}
      </Button>
    </form>
  );
};

/** Before and after, side by side: the launch clip and the top of the docs. */
export const BeforeAfterDemo = () => (
  <div
    data-theme-preview
    data-theme-frame
    className="not-prose grid gap-4 rounded-xl border bg-surface/40 p-4 md:grid-cols-2"
  >
    <figure className="grid content-start justify-items-center gap-3">
      <figcaption className="text-xs font-medium text-muted-foreground">
        Before: a plain shadcn form
      </figcaption>
      <PlainCheckout />
    </figure>
    <figure className="grid content-start justify-items-center gap-3">
      <figcaption className="text-xs font-medium text-muted-foreground">
        After: &ldquo;add game feel&rdquo;
      </figcaption>
      <CheckoutForm />
    </figure>
  </div>
);
