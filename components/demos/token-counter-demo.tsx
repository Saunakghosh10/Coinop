"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { TokenCounter } from "@/registry/coinop/ui/token-counter";

export const TokenCounterDemo = () => {
  const id = React.useId();
  return (
    <DemoFrame>
      <div className="flex w-full max-w-md flex-col gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          Message
        </label>
        <TokenCounter
          id={id}
          name="message"
          limit={120}
          perToken={10}
          placeholder="Say something short"
        />
      </div>
    </DemoFrame>
  );
};

export const TokenCounterStage = () => {
  const id = React.useId();
  const [text, setText] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const limit = 160;
  const over = text.length > limit;

  return (
    <form
      className="flex w-full max-w-md flex-col gap-3 sm:[zoom:1.5]"
      onSubmit={(event) => {
        event.preventDefault();
        if (!over && text.trim()) {
          setSent(true);
        }
      }}
    >
      <label htmlFor={id} className="text-sm font-medium">
        Leave a note on the cabinet
      </label>
      <TokenCounter
        id={id}
        name="note"
        limit={limit}
        perToken={10}
        value={text}
        onValueChange={(next) => {
          setText(next);
          setSent(false);
        }}
        placeholder="Type to spend tokens"
      />
      <div className="flex items-center justify-between gap-3">
        <p
          className="text-muted-foreground text-sm"
          role="status"
          aria-live="polite"
        >
          {sent ? "Note posted." : ""}
        </p>
        <button
          type="submit"
          disabled={over || !text.trim()}
          className="bg-primary text-primary-foreground focus-visible:ring-ring/50 inline-flex h-11 items-center rounded-md px-4 text-sm font-medium outline-none focus-visible:ring-[3px] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
        >
          Post note
        </button>
      </div>
    </form>
  );
};
