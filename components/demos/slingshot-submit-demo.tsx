"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { wait } from "@/components/demos/wait";
import { SlingshotSubmit } from "@/registry/coinop/ui/slingshot-submit";

export const SlingshotSubmitDemo = () => {
  const [fail, setFail] = React.useState(false);

  return (
    <DemoFrame>
      <SlingshotSubmit
        label="Send message"
        onSubmit={async () => {
          await wait(900);
          if (fail) {
            throw new Error("Server said no");
          }
        }}
      />
      <label className="text-muted-foreground flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={fail}
          onChange={(event) => setFail(event.target.checked)}
          className="accent-primary size-4"
        />
        Make the next send fail
      </label>
    </DemoFrame>
  );
};
