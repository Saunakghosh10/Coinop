"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { Input } from "@/components/ui/input";
import { MarqueeField } from "@/registry/coinop/ui/marquee-field";
import type { MarqueeFieldStatus } from "@/registry/coinop/ui/marquee-field";

const TAKEN = new Set(["ace", "player1", "admin"]);

/** A handle check: 3 to 12 letters or digits, and not already taken. */
const check = (handle: string): [MarqueeFieldStatus, string] => {
  if (!/^[a-z0-9]{3,12}$/i.test(handle)) {
    return ["error", "Use 3 to 12 letters or digits."];
  }
  if (TAKEN.has(handle.toLowerCase())) {
    return ["error", "That handle is taken."];
  }
  return ["success", "It's yours."];
};

const useHandle = () => {
  const [handle, setHandle] = React.useState("");
  const [status, setStatus] = React.useState<MarqueeFieldStatus>("idle");
  const [message, setMessage] = React.useState("");
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const [nextStatus, nextMessage] = check(handle);
    setStatus(nextStatus);
    setMessage(nextMessage);
  };
  const change = (event: React.ChangeEvent<HTMLInputElement>) => {
    setHandle(event.target.value);
    setStatus("idle");
    setMessage("");
  };
  return { change, handle, message, status, submit };
};

const CheckButton = ({ large = false }: { large?: boolean }) => (
  <button
    type="submit"
    className={
      large
        ? "bg-primary text-primary-foreground focus-visible:ring-ring/50 h-11 rounded-md px-5 text-base font-medium outline-none focus-visible:ring-[3px] active:scale-[0.98] transition-transform"
        : "bg-primary text-primary-foreground focus-visible:ring-ring/50 h-11 rounded-md px-4 text-sm font-medium outline-none focus-visible:ring-[3px] active:scale-[0.98] transition-transform"
    }
  >
    Check
  </button>
);

export const MarqueeFieldDemo = () => {
  const { change, handle, message, status, submit } = useHandle();
  return (
    <DemoFrame>
      <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-3">
        <MarqueeField
          label="Player handle"
          description="Try ace to see an error."
          message={message}
          status={status}
          required
        >
          <Input
            name="handle"
            autoComplete="username"
            placeholder="e.g. pinball"
            value={handle}
            onChange={change}
            className="h-11"
          />
        </MarqueeField>
        <div>
          <CheckButton />
        </div>
      </form>
    </DemoFrame>
  );
};

export const MarqueeFieldStage = () => {
  const { change, handle, message, status, submit } = useHandle();
  return (
    <form
      onSubmit={submit}
      className="flex w-full max-w-[420px] flex-col gap-4 sm:[zoom:1.5]"
    >
      <MarqueeField
        label="Player handle"
        description="Taken: ace, player1, admin."
        message={message}
        status={status}
        bulbs={14}
        required
        className="max-w-none"
      >
        <Input
          name="handle"
          autoComplete="username"
          placeholder="e.g. pinball"
          value={handle}
          onChange={change}
          className="h-11"
        />
      </MarqueeField>
      <div>
        <CheckButton large />
      </div>
    </form>
  );
};
