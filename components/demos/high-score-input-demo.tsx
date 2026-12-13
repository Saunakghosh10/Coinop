"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { HighScoreInput } from "@/registry/coinop/ui/high-score-input";
import type { HighScoreInputStatus } from "@/registry/coinop/ui/high-score-input";

/** Names already on the board. Entering one of these is refused. */
const TAKEN = new Set(["CPU", "AAA"]);

const BOARD = [
  { name: "CPU", score: 120_400 },
  { name: "AAA", score: 98_150 },
  { name: "JRS", score: 64_900 },
];

const YOUR_SCORE = 87_300;

const useHighScore = () => {
  const [name, setName] = React.useState("");
  const [status, setStatus] = React.useState<HighScoreInputStatus>("idle");
  return {
    name,
    props: {
      onComplete: (next: string) =>
        setStatus(TAKEN.has(next) ? "error" : "success"),
      onValueChange: (next: string) => {
        setName(next);
        setStatus("idle");
      },
      status,
      value: name,
    },
    status,
  };
};

export const HighScoreInputDemo = () => {
  const { props } = useHighScore();
  return (
    <DemoFrame>
      <HighScoreInput aria-label="Initials" {...props} />
      <p className="text-muted-foreground text-sm">
        <span className="text-foreground font-mono">CPU</span> and{" "}
        <span className="text-foreground font-mono">AAA</span> are taken.
      </p>
    </DemoFrame>
  );
};

export const HighScoreInputStage = () => {
  const { name, status, props } = useHighScore();
  const rows = [
    ...BOARD,
    {
      name: status === "success" ? name : "",
      score: YOUR_SCORE,
      you: true,
    },
  ].toSorted((a, b) => b.score - a.score);

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start sm:[zoom:1.5]">
      <HighScoreInput aria-label="Initials" {...props} />
      <table className="min-w-48 font-mono text-sm tabular-nums">
        <caption className="text-muted-foreground pb-2 text-left text-xs">
          High scores
        </caption>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={row.score}
              className={
                "you" in row ? "text-foreground" : "text-muted-foreground"
              }
            >
              <td className="py-1 pr-4">{i + 1}</td>
              <td className="py-1 pr-4">
                {row.name || (
                  <>
                    <span aria-hidden="true" className="text-coin-ink">
                      ___
                    </span>
                    <span className="sr-only">Your score</span>
                  </>
                )}
              </td>
              <td className="py-1 text-right">
                {row.score.toLocaleString("en-US")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
