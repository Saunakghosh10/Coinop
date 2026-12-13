"use client";

import { FolderPlus } from "lucide-react";
import * as React from "react";

import { InsertCoinButton } from "@/registry/coinop/ui/insert-coin-button";
import { RewardBurst } from "@/registry/game-feel/ui/reward-burst";

/**
 * EmptyState: an empty project list whose call to action is worth pressing.
 *
 * The button is an insert-coin button: the coin drops, rattles while the
 * project is created, and pays out. The first project is a real win, so it
 * gets the one reward burst on this screen, and the new row takes the place
 * of the empty state.
 */
const pretendCreate = async () => {
  // oxlint-disable-next-line promise/avoid-new -- a timer has no promise API
  await new Promise<void>((resolve) => {
    window.setTimeout(resolve, 900);
  });
  return "Untitled project";
};

export const EmptyState = ({
  onCreate = pretendCreate,
}: {
  onCreate?: () => Promise<string>;
}) => {
  const [project, setProject] = React.useState<string | null>(null);
  const [wins, setWins] = React.useState(0);

  const create = async () => {
    const name = await onCreate();
    setWins((n) => n + 1);
    // Let the payout play before the list replaces the empty state.
    setTimeout(() => setProject(name), 700);
  };

  if (project) {
    return (
      <div className="grid w-full max-w-md gap-3 rounded-xl border bg-card p-6 text-card-foreground">
        <h3 className="text-base font-medium">Projects</h3>
        <div className="flex items-center gap-3 rounded-lg border px-4 py-3 motion-safe:animate-in motion-safe:fade-in">
          <FolderPlus
            aria-hidden="true"
            className="size-4 text-muted-foreground"
          />
          <span className="text-sm font-medium">{project}</span>
          <span className="ml-auto text-xs text-muted-foreground">
            Just now
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="grid w-full max-w-md justify-items-center gap-4 rounded-xl border border-dashed p-10 text-center">
      <FolderPlus aria-hidden="true" className="size-6 text-muted-foreground" />
      <div className="grid gap-1">
        <h3 className="text-base font-medium">No projects yet</h3>
        <p className="text-sm text-muted-foreground">
          Start one and it shows up here.
        </p>
      </div>
      <div className="relative">
        <InsertCoinButton
          label="Create project"
          pendingLabel="Creating"
          successLabel="Created"
          onPress={create}
        />
        <RewardBurst trigger={wins} />
      </div>
    </div>
  );
};
