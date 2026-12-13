"use client";

import { PlayIcon } from "lucide-react";

import { DemoFrame } from "@/components/demos/demo-frame";
import { cn } from "@/lib/utils";
import { play, SOUND_PACKS, useSoundPack } from "@/registry/coinop/lib/coinop";
import type { SoundName, SoundPackName } from "@/registry/coinop/lib/coinop";

const PACK_NAMES = Object.keys(SOUND_PACKS) as SoundPackName[];

const SAMPLES: { label: string; sound: SoundName }[] = [
  { label: "Reel stop", sound: "reelStop" },
  { label: "Claw grab", sound: "clawGrab" },
  { label: "Plunger", sound: "plungerFire" },
  { label: "Jackpot", sound: "jackpot" },
];

export const SoundPacksDemo = () => {
  const [pack, setPack] = useSoundPack();

  return (
    <DemoFrame>
      <fieldset className="flex w-full max-w-[520px] flex-col gap-3">
        <legend className="pb-3 text-sm font-medium">Sound pack</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PACK_NAMES.map((name) => (
            <label
              key={name}
              className={cn(
                "has-[:focus-visible]:ring-ring hover:bg-muted/60 flex h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm transition-colors has-[:focus-visible]:ring-2",
                pack === name && "border-foreground/40 bg-muted"
              )}
            >
              <input
                type="radio"
                name="sound-pack"
                value={name}
                checked={pack === name}
                onChange={() => {
                  setPack(name);
                  play("chime");
                }}
                className="accent-coin size-3.5"
              />
              {SOUND_PACKS[name].label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex w-full max-w-[520px] flex-wrap gap-2">
        {SAMPLES.map(({ label, sound }) => (
          <button
            key={sound}
            type="button"
            onClick={() => play(sound)}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex h-9 items-center gap-1.5 rounded-md px-2 text-sm outline-none focus-visible:ring-2 active:scale-[0.96] transition-[color,scale]"
          >
            <PlayIcon className="size-3.5" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </DemoFrame>
  );
};
