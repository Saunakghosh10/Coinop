import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Node 25+ ships its own `localStorage` global that shadows jsdom's and is
// undefined without --localstorage-file. Give tests a working in-memory one.
const memoryStorage = (): Storage => {
  let data = new Map<string, string>();
  return {
    clear: () => {
      data = new Map();
    },
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, String(value));
    },
  };
};
if (!window.localStorage) {
  const storage = memoryStorage();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: storage,
  });
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

// jsdom has no matchMedia. Default: no reduced-motion preference.
if (!window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    value: vi.fn((query: string) => ({
      addEventListener: vi.fn(),
      addListener: vi.fn(),
      dispatchEvent: vi.fn(),
      matches: false,
      media: query,
      onchange: null,
      removeEventListener: vi.fn(),
      removeListener: vi.fn(),
    })),
    writable: true,
  });
}

// jsdom lacks these; components measure and observe.
class RO {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= RO as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;
if (!Element.prototype.animate) {
  Element.prototype.animate = function animate() {
    const a = {
      addEventListener() {},
      cancel() {},
      commitStyles() {},
      finish() {},
      finished: Promise.resolve(),
      oncancel: null,
      onfinish: null,
      persist() {},
      removeEventListener() {},
    };
    return a as unknown as Animation;
  };
}
