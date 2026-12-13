"use client";

import { themeCss, usePastedTheme } from "@/lib/pasted-theme";

/** Puts the pasted theme on every `[data-theme-preview]` frame. */
export const PastedThemeStyle = () => {
  const { theme } = usePastedTheme();
  const css = themeCss(theme);
  if (!css) {
    return null;
  }
  // Values are filtered in parseTheme: no braces, angle brackets or url().
  return <style data-pasted-theme>{css}</style>;
};
