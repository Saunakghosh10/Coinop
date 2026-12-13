"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { ThemePastePanel } from "@/components/theme-paste-panel";
import { SafeDial } from "@/registry/coinop/ui/safe-dial";
import { ScratchPassword } from "@/registry/coinop/ui/scratch-password";

/** The paste panel beside two inputs, so the re-skin shows right away. */
export const ThemePasteDemo = () => {
  const [pin, setPin] = React.useState("");
  const [password, setPassword] = React.useState("hunter2");

  return (
    <div className="flex flex-col gap-4">
      <ThemePastePanel />
      <DemoFrame className="gap-8">
        <div className="flex flex-col items-center gap-2">
          <span id="theme-pin" className="text-sm font-medium">
            PIN
          </span>
          <SafeDial
            aria-labelledby="theme-pin"
            value={pin}
            onValueChange={setPin}
          />
        </div>
        <div className="flex w-full max-w-[400px] flex-col gap-2">
          <label htmlFor="theme-password" className="text-sm font-medium">
            Password
          </label>
          <ScratchPassword
            id="theme-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
      </DemoFrame>
    </div>
  );
};
