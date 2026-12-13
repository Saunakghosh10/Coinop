"use client";

/**
 * Reads a pasted shadcn `globals.css` and re-skins every input preview on
 * the site with it. Only the preview frames change, never the site chrome,
 * and nothing leaves the browser.
 *
 * The token list and the way bare HSL or OKLCH fragments are wrapped come
 * from inspectcn (MIT, Copyright (c) 2026 Shadcn Labs,
 * https://github.com/shadcn-labs/inspectcn).
 */
import * as React from "react";

export const THEME_TOKENS = [
  "radius",
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "border",
  "input",
  "ring",
] as const;

type TokenMap = Record<string, string>;

export interface PastedTheme {
  light: TokenMap;
  dark: TokenMap;
}

const STORAGE_KEY = "coinop:theme";
const HSL_FRAGMENT_RE =
  /^\d+(\.\d+)?\s+\d+(\.\d+)?%\s+\d+(\.\d+)?%(\s*\/\s*[\d.]+%?)?$/;
const OKLCH_FRAGMENT_RE =
  /^0?\.\d+\s+0?\.\d+\s+\d+(\.\d+)?(\s*\/\s*[\d.]+%?)?$/;
const BLOCK_RE = /([^{}]+)\{([^{}]*)\}/g;
const DECLARATION_RE = /--([\w-]+)\s*:\s*([^;]+);?/g;
const UNSAFE_RE = /[<>{}]|url\(|expression\(|@import/i;

const TOKEN_SET = new Set<string>(THEME_TOKENS);

/** `222 47% 11%` → `hsl(222 47% 11%)`, other values pass through. */
const toColor = (value: string) => {
  if (HSL_FRAGMENT_RE.test(value)) {
    return `hsl(${value})`;
  }
  if (OKLCH_FRAGMENT_RE.test(value)) {
    return `oklch(${value})`;
  }
  return value;
};

const readDeclarations = (body: string, into: TokenMap) => {
  for (const [, name, raw] of body.matchAll(DECLARATION_RE)) {
    const value = raw.trim();
    if (TOKEN_SET.has(name) && value && !UNSAFE_RE.test(value)) {
      into[name] = name === "radius" ? value : toColor(value);
    }
  }
};

/** Pulls the light (`:root`) and dark (`.dark`) tokens out of a stylesheet. */
export const parseTheme = (css: string): PastedTheme => {
  const light: TokenMap = {};
  const dark: TokenMap = {};
  const source = css.replaceAll(/\/\*[\s\S]*?\*\//g, "");

  for (const [, selector, body] of source.matchAll(BLOCK_RE)) {
    const names = selector.trim();
    if (/(^|[\s,])\.dark\b|\[data-theme=["']?dark/.test(names)) {
      readDeclarations(body, dark);
    } else if (/:root|(^|[\s,])html\b|@theme/.test(names)) {
      readDeclarations(body, light);
    }
  }

  // Shape and size aren't per theme.
  if (light.radius && !dark.radius) {
    dark.radius = light.radius;
  }
  return { dark, light };
};

export const countTokens = (theme: PastedTheme | null) =>
  theme
    ? new Set([...Object.keys(theme.light), ...Object.keys(theme.dark)]).size
    : 0;

const block = (selector: string, tokens: TokenMap) => {
  const lines = Object.entries(tokens).map(
    ([name, value]) => `  --${name}: ${value};`
  );
  return lines.length > 0 ? `${selector} {\n${lines.join("\n")}\n}` : "";
};

/** CSS that scopes the pasted tokens to the preview frames. */
export const themeCss = (theme: PastedTheme | null) => {
  if (!theme || countTokens(theme) === 0) {
    return "";
  }
  return [
    // A frame takes the pasted page colour, so the inputs sit on it.
    "[data-theme-frame] { background-color: var(--background); color: var(--foreground); }",
    block("[data-theme-preview]", theme.light),
    block(".dark [data-theme-preview]", theme.dark),
  ]
    .filter(Boolean)
    .join("\n");
};

// Store: one pasted stylesheet per browser, shared by every frame.

const subscribers = new Set<() => void>();
let cache: { raw: string; theme: PastedTheme | null } | null = null;

const read = () => {
  if (cache) {
    return cache;
  }
  let raw = "";
  try {
    raw = window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    // Private mode: keep it for this page only.
  }
  cache = { raw, theme: raw ? parseTheme(raw) : null };
  return cache;
};

export const setPastedTheme = (raw: string) => {
  cache = { raw, theme: raw.trim() ? parseTheme(raw) : null };
  try {
    if (raw.trim()) {
      window.localStorage.setItem(STORAGE_KEY, raw);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Private mode: keep it for this page only.
  }
  for (const notify of subscribers) {
    notify();
  }
};

const subscribe = (notify: () => void) => {
  subscribers.add(notify);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      cache = null;
      notify();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    subscribers.delete(notify);
    window.removeEventListener("storage", onStorage);
  };
};

const EMPTY = { raw: "", theme: null };

export const usePastedTheme = () =>
  React.useSyncExternalStore(subscribe, read, () => EMPTY);
