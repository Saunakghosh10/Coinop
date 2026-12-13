"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { RouletteDatePicker } from "@/registry/coinop/ui/roulette-date-picker";
import type { RouletteDatePickerStatus } from "@/registry/coinop/ui/roulette-date-picker";

const MIN = "2026-01-01";
const MAX = "2027-12-31";

/** Saturday or Sunday, read in UTC so the result is the same everywhere. */
const isWeekend = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 || day === 6;
};

const useWeekendPick = () => {
  const [date, setDate] = React.useState("");
  const [status, setStatus] = React.useState<RouletteDatePickerStatus>("idle");
  return {
    date,
    onLand: (iso: string) => setStatus(isWeekend(iso) ? "success" : "error"),
    onValueChange: (next: string) => {
      setDate(next);
      setStatus("idle");
    },
    status,
  };
};

export const RouletteDatePickerDemo = () => {
  const { date, onLand, onValueChange, status } = useWeekendPick();
  return (
    <DemoFrame>
      <RouletteDatePicker
        aria-label="Visit date"
        min={MIN}
        max={MAX}
        defaultMonth="2026-06"
        value={date}
        status={status}
        onValueChange={onValueChange}
        onLand={onLand}
      />
      <p className="text-muted-foreground text-sm">
        The arcade opens on weekends. Spin for a Saturday or Sunday.
      </p>
    </DemoFrame>
  );
};

/** Full-screen version for /play. */
export const RouletteDatePickerStage = () => {
  const { date, onLand, onValueChange, status } = useWeekendPick();
  return (
    <div className="flex flex-col items-center gap-4 sm:[zoom:1.5]">
      <RouletteDatePicker
        aria-label="Visit date"
        min={MIN}
        max={MAX}
        defaultMonth="2026-06"
        value={date}
        status={status}
        onValueChange={onValueChange}
        onLand={onLand}
      />
      <p className="text-muted-foreground">
        Open on weekends. Spin for a Saturday or Sunday.
      </p>
    </div>
  );
};
