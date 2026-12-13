"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { ScratchPassword } from "@/registry/coinop/ui/scratch-password";

export const ScratchPasswordDemo = () => {
  const [password, setPassword] = React.useState("hunter2!");

  return (
    <DemoFrame>
      <div className="flex w-full max-w-[400px] flex-col gap-2">
        <label htmlFor="demo-scratch" className="text-sm font-medium">
          Password
        </label>
        <ScratchPassword
          id="demo-scratch"
          name="password"
          autoComplete="new-password"
          value={password}
          onValueChange={setPassword}
        />
      </div>
      <p className="text-muted-foreground text-sm">
        Rub a tile to peek at one character, or press the eye.
      </p>
    </DemoFrame>
  );
};
