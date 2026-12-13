"use client";

import { ChevronsUpDownIcon, Volume2Icon, VolumeXIcon } from "lucide-react";
import * as React from "react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import {
  play,
  SOUND_PACKS,
  useSoundMuted,
  useSoundPack,
} from "@/registry/coinop/lib/coinop";
import type { SoundPackName } from "@/registry/coinop/lib/coinop";

const PACK_NAMES = Object.keys(SOUND_PACKS) as SoundPackName[];

/** A native select for the sound pack every Coin-Op input plays through. */
export const SoundPackPicker = ({ className }: { className?: string }) => {
  const [pack, setPack] = useSoundPack();
  const [muted] = useSoundMuted();
  const id = React.useId();

  return (
    <div
      className={cn(
        "text-muted-foreground hover:text-foreground focus-within:text-foreground relative inline-flex h-10 items-center rounded-md text-xs font-medium transition-colors",
        muted && "opacity-60",
        className
      )}
    >
      <label htmlFor={id} className="sr-only">
        Sound pack
      </label>
      <select
        id={id}
        value={pack}
        onChange={(event) => {
          setPack(event.target.value as SoundPackName);
          play("chime");
        }}
        className="focus-visible:ring-ring h-10 cursor-pointer appearance-none rounded-md bg-transparent py-0 pr-7 pl-2 outline-none focus-visible:ring-2"
      >
        {PACK_NAMES.map((name) => (
          <option key={name} value={name}>
            {SOUND_PACKS[name].label}
          </option>
        ))}
      </select>
      <ChevronsUpDownIcon
        className="pointer-events-none absolute right-2 size-3.5"
        aria-hidden="true"
      />
    </div>
  );
};

export const SoundToggle = ({ className }: { className?: string }) => {
  const [muted, setMuted] = useSoundMuted();

  return (
    <button
      type="button"
      aria-pressed={!muted}
      onClick={() => setMuted(!muted)}
      className={cn(
        "text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex h-10 items-center gap-2 rounded-md px-2 text-xs font-medium outline-none focus-visible:ring-2 active:scale-[0.98]",
        className
      )}
    >
      {muted ? (
        <VolumeXIcon className="size-4" aria-hidden="true" />
      ) : (
        <Volume2Icon className="size-4" aria-hidden="true" />
      )}
      Sound
    </button>
  );
};

export const DemoFrame = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div
    data-theme-preview
    data-theme-frame
    className="not-prose bg-surface/40 relative rounded-xl border"
  >
    <div className="absolute top-2 right-2 z-10 flex items-center">
      <SoundPackPicker />
      <SoundToggle />
    </div>
    <div
      className={cn(
        "flex min-h-80 flex-col items-center justify-center gap-4 px-4 pt-14 pb-10",
        className
      )}
    >
      {children}
    </div>
  </div>
);
