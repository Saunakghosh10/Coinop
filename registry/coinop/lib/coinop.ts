"use client";

/**
 * Coin-Op sound engine.
 *
 * Every sound is synthesised with the Web Audio API. There are no audio files.
 * The structure follows sensory-ui (MIT, Copyright (c) 2026 Satyam Vyas,
 * https://github.com/shadcn-labs/sensory-ui): a sound is a small synthesiser
 * function built from instrument primitives and routed through shared effects.
 * No code is copied from it. Three things differ on purpose, because these
 * sounds fire many times a second:
 *
 * 1. Sounds overlap (with a voice cap) instead of cutting each other off.
 * 2. Everything runs through one master gain and a compressor, so layers
 *    cannot clip.
 * 3. The reverb is built once and shared, not rebuilt on every play.
 *
 * Nothing plays, and no AudioContext exists, until the first user gesture.
 */

import * as React from "react";

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

const STORAGE_KEY = "coinop:muted";
const PACK_KEY = "coinop:pack";
const MASTER_VOLUME = 0.5;
const MAX_VOICES = 28;

interface Engine {
  ctx: AudioContext;
  master: GainNode;
  /** Every dry voice passes this pack filter on its way to the master. */
  bus: BiquadFilterNode;
  reverb: GainNode;
  noise: AudioBuffer;
}

let engine: Engine | null = null;
let unlocked = false;
let listening = false;
let muted = false;
let mutedLoaded = false;
let voices = 0;
const subscribers = new Set<() => void>();
const packSubscribers = new Set<() => void>();

const isBrowser = () => typeof window !== "undefined";

const loadMuted = () => {
  if (mutedLoaded || !isBrowser()) {
    return;
  }
  mutedLoaded = true;
  try {
    muted = window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    muted = false;
  }
};

// ---------------------------------------------------------------------------
// Effects: each returns an input and an output, as in sensory-ui.
// ---------------------------------------------------------------------------

interface EffectNodes {
  input: AudioNode;
  output: AudioNode;
}

/** A short room built from decaying noise. Built once, used as a send bus. */
const createReverb = (
  ctx: AudioContext,
  { duration = 0.9, decay = 3.2 } = {}
): EffectNodes => {
  const length = Math.floor(ctx.sampleRate * duration);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      const t = i / ctx.sampleRate;
      data[i] = (Math.random() * 2 - 1) * Math.exp(-t * decay);
    }
  }
  const input = ctx.createGain();
  const convolver = ctx.createConvolver();
  convolver.buffer = impulse;
  const output = ctx.createGain();
  output.gain.value = 0.5;
  input.connect(convolver);
  convolver.connect(output);
  return { input, output };
};

const createNoiseBuffer = (ctx: AudioContext, duration = 0.6) => {
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
};

// ---------------------------------------------------------------------------
// Sound packs: one instrument setting reshapes every sound, as in sensory-ui
// (https://github.com/shadcn-labs/sensory-ui, MIT), whose instrument values
// these packs are adapted from.
// ---------------------------------------------------------------------------

export interface SoundPack {
  label: string;
  /** Replaces every tone's waveform. Unset keeps each sound's own. */
  wave?: OscillatorType;
  /** Multiplies every frequency. */
  pitch: number;
  /** Multiplies every sound's length. */
  decay: number;
  /** Multiplies every sound's level. */
  gain: number;
  /** Low-pass cutoff in Hz on the dry signal, and its resonance. */
  cutoff: number;
  q: number;
  /** Multiplies the reverb send. */
  room: number;
}

/* eslint-disable sort-keys */
export const SOUND_PACKS = {
  arcade: {
    label: "Arcade",
    pitch: 1,
    decay: 1,
    gain: 1,
    cutoff: 20_000,
    q: 0.7,
    room: 1,
  },
  retro: {
    label: "Retro",
    wave: "square",
    pitch: 0.85,
    decay: 1.1,
    gain: 0.7,
    cutoff: 1500,
    q: 2,
    room: 0.6,
  },
  soft: {
    label: "Soft",
    wave: "sine",
    pitch: 0.8,
    decay: 1.4,
    gain: 0.8,
    cutoff: 2000,
    q: 1,
    room: 1.3,
  },
  glass: {
    label: "Glass",
    wave: "sine",
    pitch: 1.8,
    decay: 1.2,
    gain: 0.75,
    cutoff: 6000,
    q: 4,
    room: 1.8,
  },
  crisp: {
    label: "Crisp",
    wave: "triangle",
    pitch: 1.1,
    decay: 0.6,
    gain: 1,
    cutoff: 5500,
    q: 4,
    room: 0.5,
  },
  industrial: {
    label: "Industrial",
    wave: "sawtooth",
    pitch: 0.7,
    decay: 0.6,
    gain: 0.6,
    cutoff: 3000,
    q: 6,
    room: 0.8,
  },
  minimal: {
    label: "Minimal",
    wave: "sine",
    pitch: 1,
    decay: 0.8,
    gain: 0.45,
    cutoff: 2000,
    q: 1,
    room: 0.4,
  },
} as const satisfies Record<string, SoundPack>;
/* eslint-enable sort-keys */

export type SoundPackName = keyof typeof SOUND_PACKS;

let pack: SoundPackName = "arcade";
let packLoaded = false;

const isPackName = (value: unknown): value is SoundPackName =>
  typeof value === "string" && Object.hasOwn(SOUND_PACKS, value);

const currentPack = (): SoundPack => {
  if (!packLoaded && isBrowser()) {
    packLoaded = true;
    try {
      const stored = window.localStorage.getItem(PACK_KEY);
      if (isPackName(stored)) {
        pack = stored;
      }
    } catch {
      /* private mode: the default pack */
    }
  }
  return SOUND_PACKS[pack];
};

const tuneBus = (
  { bus, ctx }: { bus: BiquadFilterNode; ctx: AudioContext },
  { cutoff, q }: SoundPack
) => {
  bus.frequency.setTargetAtTime(cutoff, ctx.currentTime, 0.01);
  bus.Q.setTargetAtTime(q, ctx.currentTime, 0.01);
};

const createEngine = (): Engine | null => {
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) {
    return null;
  }
  const ctx = new Ctor();
  const master = ctx.createGain();
  master.gain.value = muted ? 0 : MASTER_VOLUME;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -16;
  limiter.ratio.value = 6;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.12;
  master.connect(limiter);
  limiter.connect(ctx.destination);
  const room = createReverb(ctx);
  room.output.connect(master);
  const bus = ctx.createBiquadFilter();
  bus.type = "lowpass";
  bus.connect(master);
  tuneBus({ bus, ctx }, currentPack());
  return {
    bus,
    ctx,
    master,
    noise: createNoiseBuffer(ctx),
    reverb: room.input as GainNode,
  };
};

/** Resume the context, then run `after`. A refusal waits for a later gesture. */
const wake = async (ctx: AudioContext, after?: () => void) => {
  try {
    await ctx.resume();
    after?.();
  } catch {
    /* The browser will allow it on a later gesture. */
  }
};

const unlock = () => {
  unlocked = true;
  if (!engine) {
    engine = createEngine();
  }
  if (engine && engine.ctx.state === "suspended") {
    void wake(engine.ctx);
  }
};

/** Start waiting for the first gesture. Safe to call many times. */
const listenForGesture = () => {
  if (listening || !isBrowser()) {
    return;
  }
  listening = true;
  loadMuted();
  // iOS only unlocks audio on touchend or click, not on pointerdown.
  for (const type of ["pointerdown", "touchend", "click", "keydown"]) {
    document.addEventListener(type, unlock, { capture: true, passive: true });
  }
};

// ---------------------------------------------------------------------------
// Instruments: the primitives every sound is made of.
// ---------------------------------------------------------------------------

interface ToneOptions {
  type?: OscillatorType;
  /** Start frequency in Hz. */
  freq: number;
  /** Glide to this frequency over the duration. */
  to?: number;
  /** Seconds after the sound starts. */
  at?: number;
  dur: number;
  gain: number;
  attack?: number;
  /** Frequency modulation: ratio of the carrier, depth in Hz. */
  fm?: { ratio: number; depth: number };
  /** Vibrato: rate in Hz, depth in Hz, fading out over the duration. */
  wobble?: { rate: number; depth: number };
  /** Amount sent to the shared reverb, 0 to 1. */
  wet?: number;
}

interface NoiseOptions {
  filter?: BiquadFilterType;
  freq: number;
  /** Sweep the filter to this frequency over the duration. */
  to?: number;
  q?: number;
  at?: number;
  dur: number;
  gain: number;
  attack?: number;
  wet?: number;
}

interface Voice {
  tone: (options: ToneOptions) => void;
  noise: (options: NoiseOptions) => void;
}

const SILENT = 0.0001;

const envelope = (
  param: AudioParam,
  start: number,
  peak: number,
  attack: number,
  dur: number
) => {
  // Exponential ramps cannot reach zero, so the envelope never touches it.
  param.setValueAtTime(SILENT, start);
  param.linearRampToValueAtTime(Math.max(peak, SILENT), start + attack);
  param.exponentialRampToValueAtTime(SILENT, start + dur);
};

const release = (source: AudioScheduledSourceNode, nodes: AudioNode[]) => {
  voices += 1;
  source.addEventListener(
    "ended",
    () => {
      voices -= 1;
      for (const node of nodes) {
        try {
          node.disconnect();
        } catch {
          /* already disconnected */
        }
      }
    },
    { once: true }
  );
};

const createVoice = (
  { ctx, bus, reverb, noise }: Engine,
  baseVolume: number,
  basePitch: number
): Voice => {
  const now = ctx.currentTime + 0.005;
  const sound = currentPack();
  const pitch = basePitch * sound.pitch;
  const volume = baseVolume * sound.gain;
  const stretch = sound.decay;

  const route = (
    gain: GainNode,
    wet: number | undefined,
    nodes: AudioNode[]
  ) => {
    gain.connect(bus);
    if (wet) {
      const send = ctx.createGain();
      send.gain.value = Math.min(1, wet * sound.room);
      gain.connect(send);
      send.connect(reverb);
      nodes.push(send);
    }
  };

  return {
    noise: ({
      filter = "bandpass",
      freq,
      to,
      q = 1,
      at = 0,
      dur: baseDur,
      gain,
      attack = 0.002,
      wet,
    }) => {
      const start = now + at;
      const dur = baseDur * stretch;
      const source = ctx.createBufferSource();
      source.buffer = noise;
      const biquad = ctx.createBiquadFilter();
      biquad.type = filter;
      biquad.Q.value = q;
      biquad.frequency.setValueAtTime(freq * pitch, start);
      if (to) {
        biquad.frequency.exponentialRampToValueAtTime(to * pitch, start + dur);
      }
      const amp = ctx.createGain();
      envelope(amp.gain, start, gain * volume, attack, dur);
      source.connect(biquad);
      biquad.connect(amp);
      const nodes: AudioNode[] = [source, biquad, amp];
      route(amp, wet, nodes);
      release(source, nodes);
      // A random offset keeps repeats from sounding identical.
      source.start(start, Math.random() * 0.25);
      source.stop(start + dur + 0.02);
    },
    tone: ({
      type = "sine",
      freq,
      to,
      at = 0,
      dur: baseDur,
      gain,
      attack = 0.003,
      fm,
      wobble,
      wet,
    }) => {
      const start = now + at;
      const dur = baseDur * stretch;
      const osc = ctx.createOscillator();
      osc.type = sound.wave ?? type;
      osc.frequency.setValueAtTime(freq * pitch, start);
      if (to) {
        osc.frequency.exponentialRampToValueAtTime(to * pitch, start + dur);
      }
      const amp = ctx.createGain();
      envelope(amp.gain, start, gain * volume, attack, dur);
      osc.connect(amp);
      const nodes: AudioNode[] = [osc, amp];
      const modulate = (rate: number, depth: number, fade: boolean) => {
        const mod = ctx.createOscillator();
        mod.frequency.value = rate;
        const depthGain = ctx.createGain();
        depthGain.gain.setValueAtTime(depth, start);
        if (fade) {
          depthGain.gain.exponentialRampToValueAtTime(1, start + dur);
        }
        mod.connect(depthGain);
        depthGain.connect(osc.frequency);
        mod.start(start);
        mod.stop(start + dur + 0.02);
        nodes.push(mod, depthGain);
      };
      if (fm) {
        modulate(freq * pitch * fm.ratio, fm.depth, false);
      }
      if (wobble) {
        modulate(wobble.rate, wobble.depth, true);
      }
      route(amp, wet, nodes);
      release(osc, nodes);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    },
  };
};

// ---------------------------------------------------------------------------
// Sounds
// ---------------------------------------------------------------------------

type Synth = (voice: Voice) => void;

/** A short rising or falling run of notes. */
const arpeggio =
  (
    notes: number[],
    {
      type = "triangle" as OscillatorType,
      gap = 0.07,
      dur = 0.22,
      gain = 0.22,
      wet = 0.35,
    } = {}
  ): Synth =>
  (v) => {
    for (const [i, freq] of notes.entries()) {
      v.tone({ at: i * gap, dur, freq, gain, type, wet });
    }
  };

const thock: Synth = (v) => {
  v.tone({ dur: 0.07, freq: 150, gain: 0.5, to: 62 });
  v.noise({ dur: 0.045, filter: "lowpass", freq: 900, gain: 0.3 });
};

const buzz: Synth = (v) => {
  for (const at of [0, 0.13]) {
    v.tone({ at, dur: 0.11, freq: 150, gain: 0.2, to: 104, type: "sawtooth" });
    v.tone({ at, dur: 0.11, freq: 75, gain: 0.25, to: 52, type: "square" });
  }
};

// Grouped by machine, not by name.
/* eslint-disable sort-keys */
const SOUNDS = {
  // Claw machine ------------------------------------------------------------
  capsuleLand: (v) => {
    thock(v);
    v.tone({ at: 0.11, dur: 0.05, freq: 190, gain: 0.22, to: 110 });
  },
  clawDrop: (v) => {
    v.tone({
      dur: 0.34,
      fm: { depth: 30, ratio: 0.5 },
      freq: 480,
      gain: 0.1,
      to: 230,
      type: "triangle",
    });
  },
  clawGrab: (v) => {
    v.noise({ dur: 0.018, filter: "highpass", freq: 3200, gain: 0.3 });
    v.tone({ dur: 0.03, freq: 2300, gain: 0.16, to: 1600, type: "square" });
    v.tone({ at: 0.012, dur: 0.06, freq: 170, gain: 0.35, to: 80 });
  },
  clawLift: (v) => {
    v.tone({
      dur: 0.34,
      fm: { depth: 30, ratio: 0.5 },
      freq: 230,
      gain: 0.1,
      to: 480,
      type: "triangle",
    });
  },
  clawMove: (v) => {
    v.tone({ dur: 0.03, freq: 92, gain: 0.1, type: "square" });
    v.noise({ dur: 0.02, freq: 1400, gain: 0.05, q: 3 });
  },
  clawRelease: (v) => {
    v.tone({ dur: 0.05, freq: 700, gain: 0.26, to: 440 });
  },
  prize: arpeggio([1319, 1976], {
    dur: 0.32,
    gain: 0.2,
    gap: 0.08,
    type: "sine",
  }),

  // Slingshot ---------------------------------------------------------------
  bandStretch: (v) => {
    v.tone({
      dur: 0.035,
      fm: { depth: 40, ratio: 1.5 },
      freq: 190,
      gain: 0.1,
      type: "triangle",
    });
  },
  bandTwang: (v) => {
    v.tone({
      dur: 0.26,
      freq: 310,
      gain: 0.3,
      to: 140,
      type: "triangle",
      wobble: { depth: 42, rate: 23 },
    });
    v.noise({ dur: 0.03, filter: "highpass", freq: 2600, gain: 0.14 });
  },
  buzz,
  chime: arpeggio([784, 988, 1175, 1568], {
    dur: 0.5,
    gain: 0.18,
    gap: 0.06,
    type: "sine",
    wet: 0.5,
  }),
  targetHit: (v) => {
    v.tone({ dur: 0.05, freq: 900, gain: 0.3, to: 620, type: "triangle" });
    v.noise({ dur: 0.04, freq: 1800, gain: 0.25, q: 1.5 });
    v.tone({ at: 0.01, dur: 0.09, freq: 140, gain: 0.4, to: 70 });
  },
  thud: (v) => {
    v.tone({ dur: 0.09, freq: 112, gain: 0.4, to: 50 });
    v.noise({ dur: 0.05, filter: "lowpass", freq: 500, gain: 0.22 });
  },
  whoosh: (v) => {
    v.noise({
      attack: 0.06,
      dur: 0.3,
      freq: 500,
      gain: 0.16,
      q: 0.8,
      to: 2600,
    });
  },

  // Slot machine ------------------------------------------------------------
  deny: buzz,
  jackpot: (v) => {
    arpeggio([1047, 1319, 1568, 2093], { gain: 0.16, type: "square" })(v);
    // The coin: two notes a fourth apart, the second one ringing.
    v.tone({ at: 0.32, dur: 0.08, freq: 988, gain: 0.2, type: "square" });
    v.tone({
      at: 0.4,
      dur: 0.5,
      freq: 1319,
      gain: 0.2,
      type: "square",
      wet: 0.4,
    });
  },
  lever: (v) => {
    v.noise({ dur: 0.09, filter: "lowpass", freq: 1200, gain: 0.22, to: 300 });
    v.tone({ dur: 0.12, freq: 220, gain: 0.3, to: 96 });
    v.tone({ at: 0.14, dur: 0.05, freq: 150, gain: 0.3, to: 70 });
  },
  reelStop: (v) => {
    thock(v);
    v.tone({ dur: 0.05, freq: 520, gain: 0.08, type: "triangle" });
  },
  reelTick: (v) => {
    v.noise({ dur: 0.014, freq: 2500, gain: 0.22, q: 2 });
    v.tone({ dur: 0.012, freq: 1700, gain: 0.05, type: "square" });
  },

  // Pinball plunger ----------------------------------------------------------
  springCreak: (v) => {
    v.tone({ dur: 0.03, freq: 340, gain: 0.07, to: 300, type: "triangle" });
    v.noise({ dur: 0.02, filter: "bandpass", freq: 2200, gain: 0.06, q: 4 });
  },
  plungerFire: (v) => {
    v.noise({ dur: 0.05, filter: "lowpass", freq: 1400, gain: 0.3, to: 400 });
    v.tone({ dur: 0.09, freq: 180, gain: 0.35, to: 70, type: "triangle" });
    v.tone({
      at: 0.01,
      dur: 0.22,
      freq: 620,
      gain: 0.05,
      type: "triangle",
      wobble: { depth: 30, rate: 28 },
    });
  },
  ballRoll: (v) => {
    v.noise({
      attack: 0.04,
      dur: 0.45,
      filter: "lowpass",
      freq: 700,
      gain: 0.12,
      to: 260,
    });
  },
  ballStop: (v) => {
    v.tone({ dur: 0.05, freq: 1500, gain: 0.12, to: 1300, type: "sine" });
    v.noise({ dur: 0.02, filter: "bandpass", freq: 3000, gain: 0.08, q: 3 });
  },
  ballNudge: (v) => {
    v.noise({ dur: 0.06, filter: "lowpass", freq: 800, gain: 0.08, to: 500 });
  },

  // Scratch card -------------------------------------------------------------
  scratch: (v) => {
    v.noise({
      dur: 0.05,
      filter: "bandpass",
      freq: 4200,
      gain: 0.12,
      q: 1.2,
      to: 3000,
    });
  },
  foilOff: (v) => {
    v.noise({ dur: 0.04, filter: "highpass", freq: 5000, gain: 0.1 });
    v.tone({
      at: 0.01,
      dur: 0.06,
      freq: 1760,
      gain: 0.05,
      type: "sine",
      wet: 0.3,
    });
  },
  foilSweep: (v) => {
    v.noise({
      attack: 0.02,
      dur: 0.24,
      filter: "bandpass",
      freq: 2600,
      gain: 0.16,
      q: 1,
      to: 5200,
    });
  },
  foilCoat: (v) => {
    v.noise({
      attack: 0.03,
      dur: 0.2,
      filter: "lowpass",
      freq: 2200,
      gain: 0.1,
      to: 600,
    });
  },
  // Safe dial ---------------------------------------------------------------
  dialTick: (v) => {
    v.noise({ dur: 0.012, filter: "highpass", freq: 4200, gain: 0.22, q: 2 });
    v.tone({ dur: 0.02, freq: 2100, gain: 0.04, type: "triangle" });
  },
  dialSet: (v) => {
    v.tone({ dur: 0.07, freq: 180, gain: 0.3, to: 110, type: "triangle" });
    v.noise({ dur: 0.03, filter: "bandpass", freq: 1400, gain: 0.2, q: 3 });
    v.noise({
      at: 0.035,
      dur: 0.02,
      filter: "highpass",
      freq: 3200,
      gain: 0.12,
    });
  },
  dialUnlock: (v) => {
    v.noise({
      attack: 0.01,
      dur: 0.18,
      filter: "bandpass",
      freq: 900,
      gain: 0.18,
      q: 2,
      to: 300,
    });
    v.tone({
      at: 0.16,
      dur: 0.12,
      freq: 140,
      gain: 0.32,
      to: 70,
      type: "triangle",
    });
    for (const [i, freq] of [1047, 1568].entries()) {
      v.tone({
        at: 0.26 + i * 0.09,
        dur: 0.22,
        freq,
        gain: 0.14,
        type: "triangle",
        wet: 0.4,
      });
    }
  },
  // Coin mech (insert-coin-button, coin-drop-toggle, token-counter) --------
  coinInsert: (v) => {
    v.tone({ dur: 0.03, freq: 2600, gain: 0.08, to: 2200, type: "triangle" });
    v.noise({
      at: 0.02,
      dur: 0.12,
      filter: "bandpass",
      freq: 3200,
      gain: 0.08,
      q: 3,
      to: 1800,
    });
    v.tone({
      at: 0.14,
      dur: 0.06,
      freq: 160,
      gain: 0.3,
      to: 80,
      type: "triangle",
    });
  },
  coinRattle: (v) => {
    for (const at of [0, 0.05, 0.11, 0.16]) {
      v.noise({
        at,
        dur: 0.02,
        filter: "bandpass",
        freq: 3600,
        gain: 0.07,
        q: 4,
      });
    }
  },
  credit: arpeggio([1319, 1760], { gain: 0.14, type: "square" }),
  coinOut: (v) => {
    v.tone({ dur: 0.04, freq: 1800, gain: 0.07, to: 1200, type: "triangle" });
  },

  // Buttons and steppers (dpad-stepper, joystick-pad, high-score-input) ----
  padPress: (v) => {
    v.noise({ dur: 0.015, filter: "highpass", freq: 3000, gain: 0.12 });
    v.tone({ dur: 0.03, freq: 520, gain: 0.12, to: 380, type: "square" });
  },
  segTick: (v) => {
    v.tone({ dur: 0.02, freq: 1200, gain: 0.06, type: "square" });
  },
  stickTick: (v) => {
    v.noise({ dur: 0.012, filter: "bandpass", freq: 1800, gain: 0.1, q: 3 });
  },
  letterTick: (v) => {
    v.tone({ dur: 0.025, freq: 880, gain: 0.07, type: "square" });
  },
  nameEntered: arpeggio([784, 988, 1175, 1568], { gain: 0.14, type: "square" }),

  // Ball games (skee-ball-rating, pachinko-radio, roulette-date-picker) ----
  pegHit: (v) => {
    v.tone({ dur: 0.04, freq: 2400, gain: 0.06, to: 2100, type: "sine" });
  },
  ringDrop: (v) => {
    v.tone({ dur: 0.08, freq: 300, gain: 0.25, to: 120, type: "triangle" });
    v.noise({ dur: 0.05, filter: "lowpass", freq: 900, gain: 0.12 });
  },
  wheelTick: (v) => {
    v.noise({ dur: 0.01, filter: "bandpass", freq: 4200, gain: 0.12, q: 3 });
  },

  // Machines (gumball-color-picker, whack-a-mole, ticket-progress, marquee)
  crank: (v) => {
    v.noise({ dur: 0.08, filter: "bandpass", freq: 700, gain: 0.14, q: 2 });
    v.tone({
      at: 0.06,
      dur: 0.04,
      freq: 240,
      gain: 0.15,
      to: 160,
      type: "square",
    });
  },
  gumballDrop: (v) => {
    v.tone({ dur: 0.1, freq: 600, gain: 0.12, to: 200, type: "sine" });
    v.tone({
      at: 0.12,
      dur: 0.05,
      freq: 260,
      gain: 0.22,
      to: 120,
      type: "triangle",
    });
  },
  molePop: (v) => {
    v.tone({ dur: 0.07, freq: 300, gain: 0.12, to: 700, type: "triangle" });
  },
  moleBonk: (v) => {
    v.tone({ dur: 0.06, freq: 900, gain: 0.2, to: 300, type: "square" });
    v.noise({ dur: 0.03, filter: "lowpass", freq: 1500, gain: 0.15 });
  },
  ticketFeed: (v) => {
    v.noise({ dur: 0.16, filter: "bandpass", freq: 1400, gain: 0.08, q: 6 });
  },
  bulbOn: (v) => {
    v.tone({ dur: 0.05, freq: 1568, gain: 0.05, type: "sine" });
  },
} satisfies Record<string, Synth>;
/* eslint-enable sort-keys */

export type SoundName = keyof typeof SOUNDS;

export interface PlayOptions {
  /** Multiplies every frequency. 1 is unchanged. */
  pitch?: number;
  /** Multiplies the volume. 1 is unchanged. */
  volume?: number;
}

/**
 * Play a sound by name. Does nothing when muted, before the first user
 * gesture, or where Web Audio is missing, so it is always safe to call.
 */
export const play = (
  name: SoundName,
  { pitch = 1, volume = 1 }: PlayOptions = {}
) => {
  listenForGesture();
  if (muted || !unlocked || !engine || voices >= MAX_VOICES) {
    return;
  }
  const { ctx } = engine;
  const run = () => {
    if (engine && !muted) {
      SOUNDS[name](createVoice(engine, volume, pitch));
    }
  };
  if (ctx.state === "running") {
    run();
    return;
  }
  // Still waking up from the gesture that unlocked it: play as soon as it is.
  void wake(ctx, run);
};

// ---------------------------------------------------------------------------
// Mute
// ---------------------------------------------------------------------------

export const isMuted = () => {
  loadMuted();
  return muted;
};

/** Mute or unmute every Coin-Op input on the page. Remembered per browser. */
export const setMuted = (next: boolean) => {
  loadMuted();
  if (next === muted) {
    return;
  }
  muted = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  } catch {
    /* private mode: keep it for this page only */
  }
  if (engine) {
    engine.master.gain.setTargetAtTime(
      next ? 0 : MASTER_VOLUME,
      engine.ctx.currentTime,
      0.02
    );
  }
  for (const notify of subscribers) {
    notify();
  }
};

const subscribe = (notify: () => void) => {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
};

/** `[muted, setMuted]` for building a mute button. */
export const useSoundMuted = () => {
  const value = React.useSyncExternalStore(subscribe, isMuted, () => false);
  React.useEffect(listenForGesture, []);
  return [value, setMuted] as const;
};

// ---------------------------------------------------------------------------
// Motion preference
// ---------------------------------------------------------------------------

const REDUCE = "(prefers-reduced-motion: reduce)";

const subscribeMotion = (notify: () => void) => {
  const query = window.matchMedia(REDUCE);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

/**
 * True when the person has asked their system for less motion. Every Coin-Op
 * input calls this, so it also starts waiting for the gesture that unlocks
 * sound: by the time the first key or pointer event reaches the input, the
 * engine is ready to play.
 */
export const usePrefersReducedMotion = () => {
  React.useEffect(listenForGesture, []);
  return React.useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(REDUCE).matches,
    () => false
  );
};

// ---------------------------------------------------------------------------
// Sound pack choice
// ---------------------------------------------------------------------------

export const getSoundPack = (): SoundPackName => {
  currentPack();
  return pack;
};

/** Switch every Coin-Op input on the page to a sound pack. Remembered per browser. */
export const setSoundPack = (next: SoundPackName) => {
  currentPack();
  if (next === pack || !isPackName(next)) {
    return;
  }
  pack = next;
  try {
    window.localStorage.setItem(PACK_KEY, next);
  } catch {
    /* private mode: keep it for this page only */
  }
  if (engine) {
    tuneBus(engine, SOUND_PACKS[next]);
  }
  for (const notify of packSubscribers) {
    notify();
  }
};

const subscribePack = (notify: () => void) => {
  packSubscribers.add(notify);
  const onStorage = (event: StorageEvent) => {
    if (event.key === PACK_KEY && isPackName(event.newValue)) {
      pack = event.newValue;
      if (engine) {
        tuneBus(engine, SOUND_PACKS[pack]);
      }
      notify();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    packSubscribers.delete(notify);
    window.removeEventListener("storage", onStorage);
  };
};

/** `[pack, setSoundPack]` for building a pack picker. */
export const useSoundPack = () => {
  const value = React.useSyncExternalStore(
    subscribePack,
    getSoundPack,
    () => "arcade" as SoundPackName
  );
  React.useEffect(listenForGesture, []);
  return [value, setSoundPack] as const;
};
