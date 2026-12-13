import { vi } from "vitest";

/** A minimal Web Audio fake: records contexts and started sources. */
export const installFakeAudio = () => {
  const contexts: FakeContext[] = [];
  const endings: (() => void)[] = [];
  /** Fire "ended" on every started source, as the browser would. */
  const endAll = () => {
    for (const end of endings.splice(0)) {
      end();
    }
  };
  const param = () => ({
    cancelScheduledValues: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    setValueAtTime: vi.fn(),
    value: 0,
  });
  const node = () => ({
    Q: param(),
    addEventListener: vi.fn((type: string, fn: () => void) => {
      if (type === "ended") {
        endings.push(fn);
      }
    }),
    attack: param(),
    buffer: null as unknown,
    connect: vi.fn(),
    detune: param(),
    disconnect: vi.fn(),
    frequency: param(),
    gain: param(),
    knee: param(),
    onended: null,
    pan: param(),
    ratio: param(),
    release: param(),
    start: vi.fn(),
    stop: vi.fn(),
    threshold: param(),
    type: "",
  });
  class FakeContext {
    state: AudioContextState = "suspended";
    currentTime = 0;
    sampleRate = 8000;
    destination = node();
    started = 0;
    constructor() {
      contexts.push(this);
    }
    resume = vi.fn(async () => {
      this.state = "running";
    });
    createGain = vi.fn(node);
    createBiquadFilter = vi.fn(node);
    createDynamicsCompressor = vi.fn(node);
    createConvolver = vi.fn(node);
    createStereoPanner = vi.fn(node);
    createOscillator = vi.fn(() => {
      const n = node();
      n.start = vi.fn(() => {
        this.started += 1;
      });
      return n;
    });
    createBufferSource = vi.fn(() => {
      const n = node();
      n.start = vi.fn(() => {
        this.started += 1;
      });
      return n;
    });
    createBuffer = vi.fn((_c: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    }));
  }
  vi.stubGlobal("AudioContext", FakeContext);
  return { contexts, endAll };
};
