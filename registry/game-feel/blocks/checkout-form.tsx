"use client";

import { Minus, Plus } from "lucide-react";
import * as React from "react";

import { Input } from "@/components/ui/input";
import { usePop } from "@/registry/game-feel/hooks/use-pop";
import { usePress } from "@/registry/game-feel/hooks/use-press";
import { useShake } from "@/registry/game-feel/hooks/use-shake";
import { CountUp } from "@/registry/game-feel/ui/count-up";
import { JuicyButton } from "@/registry/game-feel/ui/juicy-button";

const PRICE = 12;
const money = (value: number) =>
  new Intl.NumberFormat("en-US", { currency: "USD", style: "currency" }).format(
    value
  );

const StepButton = ({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) => {
  const press = usePress<HTMLButtonElement>({ disabled, sound: "segTick" });
  return (
    <button
      ref={press}
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-11 items-center justify-center rounded-md border bg-background text-foreground hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50"
    >
      {children}
    </button>
  );
};

const pretendPay = async () => {
  // oxlint-disable-next-line promise/avoid-new -- a timer has no promise API
  await new Promise<void>((resolve) => {
    window.setTimeout(resolve, 900);
  });
};

/**
 * CheckoutForm: a plain shadcn checkout with game feel added.
 *
 * - The seat stepper ticks, and the seat count pops when it changes.
 * - The total rolls to its new value instead of jumping.
 * - Submitting with a bad email shakes the form and buzzes once, next to a
 *   written error. The shake is never the only signal.
 * - Paying shows a pending spinner, then a drawn check and a chime.
 */
export const CheckoutForm = ({
  onPay = pretendPay,
}: {
  onPay?: (order: { email: string; seats: number }) => Promise<unknown>;
}) => {
  const [seats, setSeats] = React.useState(3);
  const [error, setError] = React.useState<string | null>(null);
  const [formRef, shake] = useShake<HTMLFormElement>();
  const seatsRef = usePop<HTMLSpanElement>(seats);
  const errorId = React.useId();
  const emailId = React.useId();

  const pay = () => {
    const email = String(
      new FormData(formRef.current ?? undefined).get("email") ?? ""
    ).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Enter an email address like name@company.com.");
      shake();
      return;
    }
    setError(null);
    return onPay({ email, seats });
  };

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(event) => event.preventDefault()}
      className="grid w-full max-w-sm gap-5 rounded-xl border bg-card p-6 text-card-foreground"
    >
      <div className="grid gap-1">
        <h3 className="text-base font-medium">Team plan</h3>
        <p className="text-sm text-muted-foreground">
          {money(PRICE)} per seat, billed monthly.
        </p>
      </div>

      <div className="grid gap-2">
        <label htmlFor={emailId} className="text-sm font-medium">
          Billing email
        </label>
        <Input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@company.com"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={() => error && setError(null)}
        />
        {error ? (
          <p id={errorId} className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm font-medium" id={`${emailId}-seats`}>
          Seats
        </span>
        <div
          className="flex items-center gap-3"
          role="group"
          aria-labelledby={`${emailId}-seats`}
        >
          <StepButton
            label="Remove a seat"
            disabled={seats <= 1}
            onClick={() => setSeats((n) => Math.max(1, n - 1))}
          >
            <Minus className="size-4" />
          </StepButton>
          <span
            ref={seatsRef}
            className="inline-block w-6 text-center tabular-nums"
            aria-live="polite"
          >
            {seats}
          </span>
          <StepButton
            label="Add a seat"
            disabled={seats >= 50}
            onClick={() => setSeats((n) => Math.min(50, n + 1))}
          >
            <Plus className="size-4" />
          </StepButton>
        </div>
      </div>

      <div className="flex items-baseline justify-between border-t pt-4">
        <span className="text-sm text-muted-foreground">Total per month</span>
        <CountUp
          value={seats * PRICE}
          format={money}
          duration={400}
          className="text-xl font-medium"
        />
      </div>

      <JuicyButton
        type="submit"
        size="lg"
        onPress={pay}
        pendingLabel="Paying"
        successLabel="Paid"
      >
        Pay {money(seats * PRICE)}
      </JuicyButton>
    </form>
  );
};
