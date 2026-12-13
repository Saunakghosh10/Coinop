"use client";

import { useTheme } from "next-themes";
import { useCallback, useEffect } from "react";
import { flushSync } from "react-dom";
import { useHotkeys } from "react-hotkeys-hook";

import { useFeedback } from "@/hooks/use-feedback";
import { useMetaColor } from "@/hooks/use-meta-color";

/** Where the coin lands: the centre of the toggle, or the viewport centre. */
const flipOrigin = (from?: Element | null) => {
  if (from) {
    const rect = from.getBoundingClientRect();
    if (rect.width > 0) {
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
};

/**
 * Switches light and dark as a coin flip: the toggle turns over and the new
 * theme opens as a circle from it. Adapted from the circle reveal in
 * transition-kit (MIT, https://github.com/shadcn-labs/transition-kit).
 */
export const useThemeToggle = () => {
  const { setTheme, resolvedTheme } = useTheme();
  const { setMetaColor, metaColor } = useMetaColor();
  const feedbackOn = useFeedback({ sound: "toggleOn" });
  const feedbackOff = useFeedback({ sound: "toggleOff" });

  useEffect(() => {
    setMetaColor(metaColor);
  }, [metaColor, setMetaColor]);

  const toggleTheme = useCallback(
    (from?: Element | null) => {
      const next = resolvedTheme === "dark" ? "light" : "dark";
      if (next === "dark") {
        feedbackOff();
      } else {
        feedbackOn();
      }

      const root = document.documentElement;
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (reduced || typeof document.startViewTransition !== "function") {
        setTheme(next);
        return;
      }

      const { x, y } = flipOrigin(
        from ?? document.querySelector("[data-slot='mode-switcher']")
      );
      const radius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );
      root.style.setProperty("--flip-x", `${x}px`);
      root.style.setProperty("--flip-y", `${y}px`);
      root.style.setProperty("--flip-r", `${Math.ceil(radius)}px`);
      root.dataset.themeFlip = "";

      const transition = document.startViewTransition(() => {
        flushSync(() => setTheme(next));
      });
      const clear = () => {
        delete root.dataset.themeFlip;
      };
      void (async () => {
        try {
          await transition.finished;
        } finally {
          clear();
        }
      })();
    },
    [resolvedTheme, setTheme, feedbackOn, feedbackOff]
  );

  useHotkeys("d", () => toggleTheme(), { preventDefault: true });

  return { toggleTheme };
};
