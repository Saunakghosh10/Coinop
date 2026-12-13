"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { PachinkoRadio } from "@/registry/coinop/ui/pachinko-radio";
import type { PachinkoRadioOption } from "@/registry/coinop/ui/pachinko-radio";

const SHIPPING: PachinkoRadioOption[] = [
  { label: "Pickup", value: "pickup" },
  { label: "Standard", value: "standard" },
  { label: "Express", value: "express" },
  { label: "Next day", value: "next-day" },
];

const labelOf = (value: string | null) =>
  SHIPPING.find((option) => option.value === value)?.label;

export const PachinkoRadioDemo = () => {
  const [shipping, setShipping] = React.useState<string | null>("standard");

  return (
    <DemoFrame>
      <PachinkoRadio
        aria-label="Shipping"
        name="shipping"
        options={SHIPPING}
        value={shipping}
        onValueChange={setShipping}
      />
      <p className="text-muted-foreground text-sm">
        Shipping:{" "}
        <span className="text-foreground font-medium">
          {labelOf(shipping) ?? "none"}
        </span>
      </p>
    </DemoFrame>
  );
};

/** Full screen version for /play. */
export const PachinkoRadioStage = () => {
  const [shipping, setShipping] = React.useState<string | null>(null);

  return (
    <div className="flex flex-col items-center gap-4 sm:[zoom:1.5]">
      <PachinkoRadio
        aria-label="Shipping"
        name="shipping"
        options={SHIPPING}
        value={shipping}
        onValueChange={setShipping}
      />
      <p className="text-muted-foreground">
        {labelOf(shipping) ?? "Pick a shipping option"}
      </p>
    </div>
  );
};
