"use client";

import * as React from "react";

import { PLANS } from "@/components/demos/claw-select-demo";
import { SoundPackPicker, SoundToggle } from "@/components/demos/demo-frame";
import { wait } from "@/components/demos/wait";
import { ClawSelect } from "@/registry/coinop/ui/claw-select";
import { SlingshotSubmit } from "@/registry/coinop/ui/slingshot-submit";
import { SlotOtp } from "@/registry/coinop/ui/slot-otp";
import type { SlotOtpStatus } from "@/registry/coinop/ui/slot-otp";

const CODE = "314159";

/** One small form built from all three inputs. */
export const ArcadeForm = () => {
  const [plan, setPlan] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [status, setStatus] = React.useState<SlotOtpStatus>("idle");
  const [problem, setProblem] = React.useState("");
  const [sent, setSent] = React.useState("");

  const submit = async () => {
    setSent("");
    if (!plan) {
      setProblem("Pick a plan with the claw first.");
      throw new Error("No plan");
    }
    if (code !== CODE) {
      setProblem(`Enter the code ${CODE} on the reels.`);
      throw new Error("Wrong code");
    }
    setProblem("");
    await wait(800);
    const label = PLANS.find((option) => option.value === plan)?.label;
    setSent(`${label} plan confirmed.`);
  };

  return (
    <form
      onSubmit={(event) => event.preventDefault()}
      data-theme-preview
      className="w-full max-w-[468px]"
    >
      <div className="flex items-center justify-between pb-4">
        <h2 className="text-base font-medium">Confirm your plan</h2>
        <div className="flex items-center">
          <SoundPackPicker />
          <SoundToggle />
        </div>
      </div>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <span id="arcade-plan" className="text-sm font-medium">
            Plan
          </span>
          <ClawSelect
            aria-labelledby="arcade-plan"
            className="max-w-none"
            name="plan"
            options={PLANS}
            value={plan}
            onValueChange={(next) => {
              setPlan(next);
              setProblem("");
            }}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="arcade-code" className="text-sm font-medium">
            Code{" "}
            <span className="text-muted-foreground font-normal">
              (use {CODE})
            </span>
          </label>
          <SlotOtp
            id="arcade-code"
            aria-label="Code"
            className="md:[--cell:3.5rem]"
            name="code"
            length={6}
            value={code}
            status={status}
            onValueChange={(next) => {
              setCode(next);
              setStatus("idle");
              setProblem("");
            }}
            onComplete={(next) =>
              setStatus(next === CODE ? "success" : "error")
            }
          />
        </div>
        <SlingshotSubmit label="Confirm" onSubmit={submit} />
        <p
          role="status"
          className={
            problem
              ? "text-destructive min-h-5 text-sm"
              : "text-muted-foreground min-h-5 text-sm"
          }
        >
          {problem || sent}
        </p>
      </div>
    </form>
  );
};
