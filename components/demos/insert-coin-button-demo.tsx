"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { wait } from "@/components/demos/wait";
import { InsertCoinButton } from "@/registry/coinop/ui/insert-coin-button";

const FailToggle = ({
  fail,
  onChange,
  className,
}: {
  fail: boolean;
  onChange: (fail: boolean) => void;
  className?: string;
}) => (
  <label
    className={
      className ??
      "text-muted-foreground flex min-h-11 items-center gap-2 text-sm"
    }
  >
    <input
      type="checkbox"
      checked={fail}
      onChange={(event) => onChange(event.target.checked)}
      className="accent-primary size-4"
    />
    Make the next press fail
  </label>
);

const usePress = () => {
  const [fail, setFail] = React.useState(false);
  const onPress = async () => {
    await wait(900);
    if (fail) {
      throw new Error("Server said no");
    }
  };
  return { fail, onPress, setFail };
};

export const InsertCoinButtonDemo = () => {
  const { fail, onPress, setFail } = usePress();

  return (
    <DemoFrame>
      <InsertCoinButton type="button" label="Start game" onPress={onPress} />
      <FailToggle fail={fail} onChange={setFail} />
    </DemoFrame>
  );
};

export const InsertCoinButtonStage = () => {
  const { fail, onPress, setFail } = usePress();

  return (
    <div className="flex flex-col items-center gap-4 sm:[zoom:1.5]">
      <InsertCoinButton type="button" label="Start game" onPress={onPress} />
      <FailToggle
        fail={fail}
        onChange={setFail}
        className="text-muted-foreground flex min-h-11 items-center gap-2"
      />
    </div>
  );
};
