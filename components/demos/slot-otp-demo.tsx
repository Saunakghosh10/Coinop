"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { SlotOtp } from "@/registry/coinop/ui/slot-otp";
import type { SlotOtpStatus } from "@/registry/coinop/ui/slot-otp";

const CODE = "314159";

export const SlotOtpDemo = () => {
  const [value, setValue] = React.useState("");
  const [status, setStatus] = React.useState<SlotOtpStatus>("idle");

  return (
    <DemoFrame>
      <SlotOtp
        aria-label="Verification code"
        length={6}
        value={value}
        status={status}
        onValueChange={(next) => {
          setValue(next);
          setStatus("idle");
        }}
        onComplete={(code) => setStatus(code === CODE ? "success" : "error")}
      />
      <p className="text-muted-foreground text-sm">
        The code is{" "}
        <span className="text-foreground font-mono tabular-nums">{CODE}</span>.
        Type it, then pull the lever.
      </p>
    </DemoFrame>
  );
};
