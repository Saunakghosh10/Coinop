"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { SkeeBallRating } from "@/registry/coinop/ui/skee-ball-rating";

export const SkeeBallRatingDemo = () => {
  const [rating, setRating] = React.useState<number | null>(null);

  return (
    <DemoFrame>
      <SkeeBallRating
        aria-label="Rate your visit"
        value={rating}
        onValueChange={setRating}
      />
      <p className="text-muted-foreground text-sm">
        {rating === null ? (
          "How was your visit?"
        ) : (
          <>
            You rated it{" "}
            <span className="text-foreground font-mono tabular-nums">
              {rating}
            </span>{" "}
            out of 5.
          </>
        )}
      </p>
    </DemoFrame>
  );
};

/** Full screen version for /play. */
export const SkeeBallRatingStage = () => {
  const [rating, setRating] = React.useState<number | null>(null);

  return (
    <div className="flex flex-col items-center gap-4 sm:[zoom:1.5]">
      <SkeeBallRating
        aria-label="Rate your visit"
        value={rating}
        onValueChange={setRating}
      />
      <p className="text-muted-foreground">
        {rating === null ? "How was your visit?" : `Rated ${rating} of 5`}
      </p>
    </div>
  );
};
