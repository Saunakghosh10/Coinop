"use client";

import * as React from "react";

import { CodeOpenContext } from "@/components/code-collapsible-wrapper";

/**
 * Shows the first lines of highlighted code and swaps in the full file
 * when the code box is expanded (or hovered, so it is usually ready by then).
 */
export const DeferredCode = ({ head, src }: { head: string; src: string }) => {
  const open = React.useContext(CodeOpenContext);
  const [wanted, setWanted] = React.useState(false);
  const [full, setFull] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!(open || wanted) || full) {
      return;
    }
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(src, { signal: controller.signal });
        if (response.ok) {
          setFull(await response.text());
        }
      } catch {
        // Aborted or offline: keep showing the first lines.
      }
    };
    load();
    return () => controller.abort();
  }, [open, wanted, full, src]);

  return (
    <div
      onFocus={() => setWanted(true)}
      onPointerEnter={() => setWanted(true)}
      dangerouslySetInnerHTML={{ __html: full ?? head }}
    />
  );
};
