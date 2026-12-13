"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { ClawSelect } from "@/registry/coinop/ui/claw-select";

export const PLANS = [
  { label: "Free", value: "free" },
  { label: "Solo", value: "solo" },
  { label: "Team", value: "team" },
  { label: "Studio", value: "studio" },
];

export const ClawSelectDemo = () => {
  const [plan, setPlan] = React.useState<string | null>(null);
  const picked = PLANS.find((option) => option.value === plan);

  return (
    <DemoFrame>
      <ClawSelect
        aria-label="Plan"
        options={PLANS}
        value={plan}
        onValueChange={setPlan}
      />
      <p className="text-muted-foreground text-sm">
        {picked ? (
          <>
            Picked:{" "}
            <span className="text-foreground font-medium">{picked.label}</span>
          </>
        ) : (
          "Nothing picked yet"
        )}
      </p>
    </DemoFrame>
  );
};
