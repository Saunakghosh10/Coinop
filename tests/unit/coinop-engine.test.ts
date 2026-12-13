import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as CoinopModule from "@/registry/coinop/lib/coinop";

import { installFakeAudio } from "./fake-audio";

type Coinop = typeof CoinopModule;

const fresh = async (): Promise<Coinop> => {
  vi.resetModules();
  return import("@/registry/coinop/lib/coinop");
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("Coin-Op sound engine", () => {
  let audio: ReturnType<typeof installFakeAudio>;

  const added: [string, EventListenerOrEventListenerObject, unknown][] = [];

  beforeEach(() => {
    audio = installFakeAudio();
    // Each fresh module adds its own gesture listeners; drop the old ones.
    for (const [type, fn, opts] of added.splice(0)) {
      document.removeEventListener(type, fn, opts as EventListenerOptions);
    }
    const original = document.addEventListener.bind(document);
    vi.spyOn(document, "addEventListener").mockImplementation(
      (type, fn, opts) => {
        added.push([type, fn as EventListenerOrEventListenerObject, opts]);
        original(type, fn, opts);
      }
    );
  });

  it("should create no AudioContext before the first user gesture", async () => {
    const coinop = await fresh();
    coinop.play("chime");
    coinop.play("chime");
    expect(audio.contexts).toHaveLength(0);
  });

  it("should create one context on the first gesture and play after it", async () => {
    const coinop = await fresh();
    // The first play starts listening for a gesture.
    coinop.play("chime");
    document.dispatchEvent(new Event("pointerdown"));
    await flush();
    expect(audio.contexts).toHaveLength(1);
    expect(audio.contexts[0].resume).toHaveBeenCalledWith();
    coinop.play("chime");
    await flush();
    expect(audio.contexts[0].started).toBeGreaterThan(0);
  });

  it("should unlock on touchend, which is the gesture iOS accepts", async () => {
    const coinop = await fresh();
    coinop.play("chime");
    document.dispatchEvent(new Event("touchend"));
    await flush();
    expect(audio.contexts).toHaveLength(1);
  });

  it("should retry resume on a later gesture when the first resume is refused", async () => {
    const coinop = await fresh();
    coinop.play("chime");
    document.dispatchEvent(new Event("pointerdown"));
    const ctx = audio.contexts[0];
    ctx.state = "suspended";
    ctx.resume.mockClear();
    document.dispatchEvent(new Event("touchend"));
    await flush();
    expect(ctx.resume).toHaveBeenCalledOnce();
    expect(audio.contexts).toHaveLength(1);
  });

  it("should not play anything while muted", async () => {
    const coinop = await fresh();
    coinop.setMuted(true);
    coinop.play("chime");
    document.dispatchEvent(new Event("click"));
    await flush();
    coinop.play("chime");
    await flush();
    expect(audio.contexts[0].started).toBe(0);
  });

  it("should remember mute across page loads", async () => {
    let coinop = await fresh();
    coinop.setMuted(true);
    expect(window.localStorage.getItem("coinop:muted")).toBe("1");
    coinop = await fresh();
    expect(coinop.isMuted()).toBeTruthy();
    coinop.setMuted(false);
    coinop = await fresh();
    expect(coinop.isMuted()).toBeFalsy();
  });

  it("should stay safe when Web Audio is missing", async () => {
    // oxlint-disable-next-line unicorn/no-useless-undefined -- stubGlobal needs a value; undefined is the point.
    vi.stubGlobal("AudioContext", undefined);
    const coinop = await fresh();
    coinop.play("chime");
    document.dispatchEvent(new Event("pointerdown"));
    expect(() => coinop.play("chime")).not.toThrow();
  });

  it("should remember the sound pack and ignore unknown names", async () => {
    let coinop = await fresh();
    expect(coinop.getSoundPack()).toBe("arcade");
    coinop.setSoundPack("retro");
    coinop.setSoundPack("nope" as never);
    coinop = await fresh();
    expect(coinop.getSoundPack()).toBe("retro");
  });

  it("should ignore a stored pack that does not exist", async () => {
    window.localStorage.setItem("coinop:pack", "toString");
    const coinop = await fresh();
    expect(coinop.getSoundPack()).toBe("arcade");
  });

  it("should play every named sound without throwing", async () => {
    const source = readFileSync("registry/coinop/lib/coinop.ts", "utf-8");
    const block = source.slice(
      source.indexOf("const SOUNDS = {"),
      source.indexOf("} satisfies Record<string, Synth>")
    );
    const names = [...block.matchAll(/^ {2}([a-zA-Z]+): /gm)].map((m) => m[1]);
    expect(names.length).toBeGreaterThan(20);
    const coinop = await fresh();
    coinop.play("chime");
    document.dispatchEvent(new Event("pointerdown"));
    await flush();
    const ctx = audio.contexts[0];
    for (const name of names) {
      const before = ctx.started;
      expect(() => coinop.play(name as never)).not.toThrow();
      // oxlint-disable-next-line vitest/valid-expect -- Vitest takes a failure message as the second argument.
      expect(ctx.started, name).toBeGreaterThan(before);
      audio.endAll();
    }
  });

  it("should cap overlapping voices so rapid input cannot pile up", async () => {
    const coinop = await fresh();
    coinop.play("chime");
    document.dispatchEvent(new Event("pointerdown"));
    await flush();
    const ctx = audio.contexts[0];
    for (let i = 0; i < 200; i += 1) {
      coinop.play("chime");
    }
    const capped = ctx.started;
    coinop.play("chime");
    expect(ctx.started).toBe(capped);
    audio.endAll();
    coinop.play("chime");
    expect(ctx.started).toBeGreaterThan(capped);
  });
});
