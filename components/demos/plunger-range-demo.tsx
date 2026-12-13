"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { PlungerRange } from "@/registry/coinop/ui/plunger-range";

export const PlungerRangeDemo = () => {
  const [volume, setVolume] = React.useState(40);

  return (
    <DemoFrame>
      <div className="flex w-full max-w-[400px] flex-col gap-2">
        <label htmlFor="demo-plunger" className="text-sm font-medium">
          Team size
        </label>
        <PlungerRange
          id="demo-plunger"
          min={0}
          max={50}
          value={volume}
          onValueChange={setVolume}
        />
      </div>
      <p className="text-muted-foreground text-sm">
        Drag the plunger back, or use the arrow keys or the number.
      </p>
    </DemoFrame>
  );
};
