"use client";

import * as React from "react";

import {
  countTokens,
  setPastedTheme,
  THEME_TOKENS,
  usePastedTheme,
} from "@/lib/pasted-theme";
import { cn } from "@/lib/utils";

/** A warm green theme in shadcn's format, for trying the panel quickly. */
const SAMPLE = `:root {
  --radius: 1rem;
  --background: oklch(0.985 0.012 150);
  --foreground: oklch(0.24 0.04 160);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.24 0.04 160);
  --primary: oklch(0.52 0.13 155);
  --primary-foreground: oklch(0.98 0.01 150);
  --muted: oklch(0.94 0.02 150);
  --muted-foreground: oklch(0.48 0.04 160);
  --border: oklch(0.88 0.03 150);
  --input: oklch(0.88 0.03 150);
  --ring: oklch(0.52 0.13 155);
}

.dark {
  --background: oklch(0.2 0.03 160);
  --foreground: oklch(0.95 0.02 150);
  --card: oklch(0.24 0.035 160);
  --card-foreground: oklch(0.95 0.02 150);
  --primary: oklch(0.74 0.15 152);
  --primary-foreground: oklch(0.2 0.03 160);
  --muted: oklch(0.28 0.03 160);
  --muted-foreground: oklch(0.72 0.03 155);
  --border: oklch(0.34 0.03 160);
  --input: oklch(0.34 0.03 160);
  --ring: oklch(0.74 0.15 152);
}`;

/**
 * Paste a shadcn `globals.css` and every input preview on the site takes
 * its colours and radius. Saved in this browser only.
 */
export const ThemePastePanel = ({ className }: { className?: string }) => {
  const { raw, theme } = usePastedTheme();
  const [draft, setDraft] = React.useState<string | null>(null);
  const id = React.useId();
  const value = draft ?? raw;
  const found = countTokens(theme);
  const modes = theme
    ? [
        Object.keys(theme.light).length > 1 && "light",
        Object.keys(theme.dark).length > 1 && "dark",
      ].filter(Boolean)
    : [];

  const apply = (next: string) => {
    setDraft(next);
    setPastedTheme(next);
  };

  let status = "Paste the :root and .dark blocks from your globals.css.";
  if (raw.trim() && found === 0) {
    status = "No shadcn tokens found. Look for lines like --primary: …;";
  } else if (found > 0) {
    status = `Using ${found} of ${THEME_TOKENS.length} tokens, ${modes.join(" and ") || "light"}.`;
  }

  return (
    <div className={cn("not-prose flex flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-sm font-medium">
          Your theme
        </label>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => apply(SAMPLE)}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring h-8 rounded-md px-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2"
          >
            Try a sample
          </button>
          <button
            type="button"
            onClick={() => apply("")}
            disabled={!raw}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring h-8 rounded-md px-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50"
          >
            Reset
          </button>
        </div>
      </div>
      <textarea
        id={id}
        value={value}
        onChange={(event) => apply(event.target.value)}
        aria-describedby={`${id}-status`}
        placeholder={
          ":root {\n  --radius: 0.625rem;\n  --primary: oklch(0.21 0.006 285.885);\n  …\n}"
        }
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        rows={8}
        className="bg-background border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 field-sizing-fixed min-h-40 w-full resize-y rounded-lg border px-3 py-2 font-mono text-xs leading-5 outline-none focus-visible:ring-[3px]"
      />
      <p
        id={`${id}-status`}
        aria-live="polite"
        className="text-muted-foreground text-xs tabular-nums"
      >
        {status}
      </p>
    </div>
  );
};
