"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { CoinDropToggle } from "@/registry/coinop/ui/coin-drop-toggle";

const Row = ({ className }: { className?: string }) => {
  const [on, setOn] = React.useState(false);
  const id = React.useId();

  return (
    <div className={className ?? "flex items-center gap-4"}>
      <CoinDropToggle
        id={id}
        name="sound"
        checked={on}
        onCheckedChange={setOn}
      />
      <div className="flex flex-col">
        <label htmlFor={id} className="font-medium">
          Game sound
        </label>
        <span aria-hidden="true" className="text-muted-foreground">
          {on ? "Sound is on." : "Sound is off."}
        </span>
      </div>
    </div>
  );
};

export const CoinDropToggleDemo = () => (
  <DemoFrame>
    <Row className="flex items-center gap-4 text-sm" />
  </DemoFrame>
);

export const CoinDropToggleStage = () => (
  <Row className="flex items-center gap-4 sm:[zoom:1.5]" />
);
