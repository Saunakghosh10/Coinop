"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import {
  DEFAULT_GUMBALL_COLORS,
  GumballColorPicker,
} from "@/registry/coinop/ui/gumball-color-picker";

const labelOf = (value: string) =>
  DEFAULT_GUMBALL_COLORS.find((option) => option.value === value)?.label;

export const GumballColorPickerDemo = () => {
  const [color, setColor] = React.useState("");

  return (
    <DemoFrame>
      <GumballColorPicker
        aria-label="Card colour"
        name="card-colour"
        value={color}
        onValueChange={setColor}
      />
      <p className="text-muted-foreground text-sm">
        {color ? (
          <>
            Your card will be{" "}
            <span className="text-foreground">{labelOf(color)}</span>.
          </>
        ) : (
          "Pick a gumball, or turn the crank."
        )}
      </p>
    </DemoFrame>
  );
};

export const GumballColorPickerStage = () => {
  const [color, setColor] = React.useState("");

  return (
    <div className="flex flex-col items-center gap-4 sm:[zoom:1.5]">
      <GumballColorPicker
        aria-label="Card colour"
        name="card-colour"
        value={color}
        onValueChange={setColor}
      />
      <p className="text-muted-foreground">
        {color ? (
          <>
            Your card will be{" "}
            <span className="text-foreground">{labelOf(color)}</span>
          </>
        ) : (
          "Pick a gumball, or turn the crank"
        )}
      </p>
    </div>
  );
};
