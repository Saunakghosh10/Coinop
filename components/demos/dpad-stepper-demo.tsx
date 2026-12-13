"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { DpadStepper } from "@/registry/coinop/ui/dpad-stepper";

export const DpadStepperDemo = () => {
  const [tickets, setTickets] = React.useState(2);

  return (
    <DemoFrame>
      <DpadStepper
        aria-label="Tickets"
        max={99}
        value={tickets}
        onValueChange={setTickets}
      />
      <p className="text-muted-foreground text-sm">
        Up and down add one ticket, left and right add ten. Hold to repeat.
      </p>
    </DemoFrame>
  );
};

/** Full-screen version for /play/dpad-stepper. */
export const DpadStepperStage = () => {
  const [credits, setCredits] = React.useState(5);

  return (
    <div className="flex flex-col items-center gap-4 sm:[zoom:1.5]">
      <DpadStepper
        aria-label="Credits"
        max={999}
        value={credits}
        onValueChange={setCredits}
      />
      <p className="text-muted-foreground">
        <span className="text-foreground font-mono tabular-nums">
          {credits}
        </span>{" "}
        {credits === 1 ? "credit" : "credits"}
      </p>
    </div>
  );
};
