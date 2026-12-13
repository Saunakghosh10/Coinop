"use client";

import * as React from "react";

import {
  SOUND_PACKS,
  useSoundMuted,
  useSoundPack,
} from "@/registry/coinop/lib/coinop";
import type { SoundPackName } from "@/registry/coinop/lib/coinop";
import { CoinDropToggle } from "@/registry/coinop/ui/coin-drop-toggle";
import { usePop } from "@/registry/game-feel/hooks/use-pop";

const ROWS = [
  {
    hint: "A summary of your projects every Monday.",
    key: "digest",
    title: "Weekly digest",
  },
  {
    hint: "Email me when someone mentions me.",
    key: "mentions",
    title: "Mentions",
  },
] as const;

/**
 * SettingsToggles: a settings card where every switch is a coin-drop toggle.
 *
 * - "Game sound" is wired to the shared Coin-Op mute, so turning it off
 *   silences every input on the page, this card included.
 * - The sound pack picker plays the new pack at once, so people hear what
 *   they picked.
 * - A quiet "Saved" note pops each time something changes.
 */
export const SettingsToggles = () => {
  const [muted, setMuted] = useSoundMuted();
  const [pack, setPack] = useSoundPack();
  const [prefs, setPrefs] = React.useState<Record<string, boolean>>({
    digest: true,
    mentions: false,
  });
  const [changes, setChanges] = React.useState(0);
  const savedRef = usePop<HTMLParagraphElement>(changes);
  const id = React.useId();

  const changed = () => setChanges((n) => n + 1);

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="grid w-full max-w-md gap-1 rounded-xl border bg-card p-6 text-card-foreground"
    >
      <div className="mb-3 flex items-baseline justify-between">
        <h3 id={`${id}-title`} className="text-base font-medium">
          Notifications
        </h3>
        <p
          ref={savedRef}
          role="status"
          className="text-xs text-muted-foreground"
        >
          {changes > 0 ? "Saved" : ""}
        </p>
      </div>

      {ROWS.map((row) => (
        <div
          key={row.key}
          className="flex items-center justify-between gap-4 border-t py-3"
        >
          <div className="grid gap-0.5">
            <label htmlFor={`${id}-${row.key}`} className="text-sm font-medium">
              {row.title}
            </label>
            <p className="text-sm text-muted-foreground">{row.hint}</p>
          </div>
          <CoinDropToggle
            id={`${id}-${row.key}`}
            checked={prefs[row.key]}
            onCheckedChange={(next) => {
              setPrefs((current) => ({ ...current, [row.key]: next }));
              changed();
            }}
          />
        </div>
      ))}

      <div className="flex items-center justify-between gap-4 border-t py-3">
        <div className="grid gap-0.5">
          <label htmlFor={`${id}-sound`} className="text-sm font-medium">
            Game sound
          </label>
          <p className="text-sm text-muted-foreground">
            Clicks and chimes on these controls.
          </p>
        </div>
        <CoinDropToggle
          id={`${id}-sound`}
          checked={!muted}
          onCheckedChange={(on) => {
            setMuted(!on);
            changed();
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-4 border-t pt-3">
        <label htmlFor={`${id}-pack`} className="text-sm font-medium">
          Sound pack
        </label>
        <select
          id={`${id}-pack`}
          value={pack}
          disabled={muted}
          onChange={(event) => {
            setPack(event.target.value as SoundPackName);
            changed();
          }}
          className="h-9 rounded-md border bg-background px-3 text-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50"
        >
          {Object.entries(SOUND_PACKS).map(([name, value]) => (
            <option key={name} value={name}>
              {value.label}
            </option>
          ))}
        </select>
      </div>
    </section>
  );
};
