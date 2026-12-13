"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { SafeDial } from "@/registry/coinop/ui/safe-dial";
import type { SafeDialStatus } from "@/registry/coinop/ui/safe-dial";

const PIN = "2580";

export const SafeDialDemo = () => {
  const [pin, setPin] = React.useState("");
  const [status, setStatus] = React.useState<SafeDialStatus>("idle");

  return (
    <DemoFrame>
      <SafeDial
        aria-label="PIN"
        value={pin}
        status={status}
        onValueChange={(next) => {
          setPin(next);
          setStatus("idle");
        }}
        onComplete={(code) => setStatus(code === PIN ? "success" : "error")}
      />
      <p className="text-muted-foreground text-sm">
        The PIN is{" "}
        <span className="text-foreground font-mono tabular-nums">{PIN}</span>.
        Turn the dial, or type it.
      </p>
    </DemoFrame>
  );
};
