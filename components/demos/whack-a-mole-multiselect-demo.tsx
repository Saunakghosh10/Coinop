"use client";

import * as React from "react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { WhackAMoleMultiselect } from "@/registry/coinop/ui/whack-a-mole-multiselect";

const TOPICS = [
  { label: "Product news", value: "product" },
  { label: "Changelog", value: "changelog" },
  { label: "Events", value: "events" },
  { label: "Tips", value: "tips" },
  { label: "Offers", value: "offers" },
];

export const WhackAMoleMultiselectDemo = () => {
  const [topics, setTopics] = React.useState<string[]>(["changelog"]);
  return (
    <DemoFrame>
      <WhackAMoleMultiselect
        aria-label="Email topics"
        name="topics"
        options={TOPICS}
        max={3}
        value={topics}
        onValueChange={setTopics}
      />
      <p className="text-muted-foreground text-sm">
        Pick up to three topics. Bonk a mole again to drop it.
      </p>
    </DemoFrame>
  );
};

const TOPPINGS = [
  { label: "Cheese", value: "cheese" },
  { label: "Mushroom", value: "mushroom" },
  { label: "Olives", value: "olives" },
  { label: "Peppers", value: "peppers" },
  { label: "Onion", value: "onion" },
  { label: "Basil", value: "basil" },
];

export const WhackAMoleMultiselectStage = () => {
  const [toppings, setToppings] = React.useState<string[]>([]);
  const picked = TOPPINGS.filter((t) => toppings.includes(t.value));
  return (
    <div className="flex flex-col items-center gap-4 sm:[zoom:1.5]">
      <WhackAMoleMultiselect
        aria-label="Toppings"
        name="toppings"
        options={TOPPINGS}
        max={4}
        value={toppings}
        onValueChange={setToppings}
        className="max-w-[560px]"
      />
      <p className="text-muted-foreground">
        {picked.length > 0 ? (
          <>
            On the pizza:{" "}
            <span className="text-foreground font-medium">
              {picked.map((t) => t.label).join(", ")}
            </span>
          </>
        ) : (
          "Pick up to four toppings"
        )}
      </p>
    </div>
  );
};
