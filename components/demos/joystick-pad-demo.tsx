"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { JoystickPad } from "@/registry/coinop/ui/joystick-pad";
import type { JoystickValue } from "@/registry/coinop/ui/joystick-pad";

export const JoystickPadDemo = () => {
  const [point, setPoint] = React.useState<JoystickValue>({ x: 50, y: 50 });

  return (
    <DemoFrame>
      <JoystickPad
        aria-label="Focal point"
        value={point}
        onValueChange={setPoint}
      />
      <p className="text-muted-foreground text-sm">
        Crop focus at{" "}
        <span className="text-foreground font-mono tabular-nums">
          {point.x}% {point.y}%
        </span>
        .
      </p>
    </DemoFrame>
  );
};

/** Full-screen version for /play/joystick-pad: steer a crop frame. */
export const JoystickPadStage = () => {
  const [point, setPoint] = React.useState<JoystickValue>({ x: 50, y: 50 });

  return (
    <div className="flex flex-col items-center gap-4 sm:[zoom:1.5]">
      <div
        aria-hidden="true"
        className="bg-muted relative h-24 w-60 overflow-hidden rounded-xl border"
      >
        <div
          className="border-primary absolute h-16 w-24 -translate-1/2 rounded-md border-2"
          style={{ left: `${point.x}%`, top: `${point.y}%` }}
        />
      </div>
      <JoystickPad
        aria-label="Focal point"
        value={point}
        onValueChange={setPoint}
      />
      <p className="text-muted-foreground">
        Focus at{" "}
        <span className="text-foreground font-mono tabular-nums">
          {point.x}% {point.y}%
        </span>
      </p>
    </div>
  );
};
