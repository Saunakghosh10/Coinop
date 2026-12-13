"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { TicketProgress } from "@/registry/coinop/ui/ticket-progress";

const STEPS = ["Pick a name", "Add an email", "Choose a plan", "Confirm"];

const Checklist = ({
  done,
  onToggle,
}: {
  done: boolean[];
  onToggle: (index: number) => void;
}) => (
  <fieldset className="flex flex-col gap-1">
    <legend className="sr-only">Sign-up steps</legend>
    {STEPS.map((step, i) => (
      <label
        key={step}
        className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm hover:bg-muted/60"
      >
        <input
          type="checkbox"
          checked={done[i]}
          onChange={() => onToggle(i)}
          className="accent-coin size-4"
        />
        <span className={done[i] ? "text-muted-foreground" : undefined}>
          {step}
        </span>
      </label>
    ))}
  </fieldset>
);

const useSteps = () => {
  const [done, setDone] = React.useState(() => STEPS.map(() => false));
  const toggle = (index: number) =>
    setDone((prev) => prev.map((on, i) => (i === index ? !on : on)));
  return { count: done.filter(Boolean).length, done, toggle };
};

export const TicketProgressDemo = () => {
  const { count, done, toggle } = useSteps();
  const titleId = React.useId();

  return (
    <DemoFrame>
      <div className="flex w-full max-w-sm flex-col gap-4">
        <p id={titleId} className="text-sm font-medium">
          Sign-up
        </p>
        <TicketProgress
          aria-labelledby={titleId}
          value={count}
          max={STEPS.length}
        />
        <Checklist done={done} onToggle={toggle} />
      </div>
    </DemoFrame>
  );
};

export const TicketProgressStage = () => {
  const { count, done, toggle } = useSteps();
  const titleId = React.useId();

  return (
    <div className="flex w-full max-w-sm flex-col gap-4 sm:[zoom:1.5]">
      <p id={titleId} className="font-medium">
        Sign-up
      </p>
      <TicketProgress
        aria-labelledby={titleId}
        value={count}
        max={STEPS.length}
      />
      <Checklist done={done} onToggle={toggle} />
    </div>
  );
};
