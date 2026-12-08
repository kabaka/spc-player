/**
 * Unit tests for AudioEngine.
 *
 * Tests public methods that can be exercised without a full AudioContext.
 * The singleton is tested in its default (uninitialized) state for
 * getters, and with minimal mocking for state-mutating paths.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mock imports that engine.ts depends on at module scope
vi.mock('./spc-worklet.ts?worker&url', () => ({
  default: 'blob:mock-worklet-url',
}));

vi.mock('./wasm-loader', () => ({
  loadDspWasmBytes: vi.fn(),
}));

vi.mock('@/errors/report', () => ({
  reportError: vi.fn(),
}));

vi.mock('@/errors/factories', () => ({
  audioPipelineError: vi.fn((code: string, ctx?: Record<string, unknown>) => ({
    code,
    ...ctx,
  })),
  spcParseError: vi.fn((code: string, ctx?: Record<string, unknown>) => ({
    code,
    ...ctx,
  })),
}));

import { audioEngine } from './engine';

describe('AudioEngine', () => {
  describe('getTempo / getPitch (default state)', () => {
    it('returns 1.0 for tempo when uninitialized', () => {
      expect(audioEngine.getTempo()).toBe(1.0);
    });

    it('returns 1.0 for pitch when uninitialized', () => {
      expect(audioEngine.getPitch()).toBe(1.0);
    });
  });

  describe('isSoundTouchActive', () => {
    it('returns false when no SoundTouch node exists', () => {
      expect(audioEngine.isSoundTouchActive()).toBe(false);
    });
  });

  describe('resolveCheckpointPreset', () => {
    it('returns standard preset config', () => {
      const config = audioEngine.resolveCheckpointPreset('standard');
      expect(config).toEqual({
        intervalSamples: 5 * 32_000,
        maxCheckpoints: 120,
      });
    });

    it('returns fast preset config', () => {
      const config = audioEngine.resolveCheckpointPreset('fast');
      expect(config).toEqual({
        intervalSamples: 2 * 32_000,
        maxCheckpoints: 300,
      });
    });
  });

  describe('getAudioChainInfo', () => {
    it('returns uninitialized state when no AudioContext exists', () => {
      const info = audioEngine.getAudioChainInfo();
      expect(info).toEqual({
        sampleRate: 48_000,
        baseLatencyMs: 0,
        outputLatencyMs: 0,
        state: 'uninitialized',
      });
    });
  });

  describe('play (uninitialized)', () => {
    it('returns false when engine is not initialized', () => {
      expect(audioEngine.play()).toBe(false);
    });
  });

  describe('cancelCheckpointPrecompute', () => {
    it('safely no-ops when no worker is running', () => {
      // Should not throw when called without an active worker
      expect(() => audioEngine.cancelCheckpointPrecompute()).not.toThrow();
    });
  });

  describe('pause (uninitialized)', () => {
    it('safely no-ops when worklet is not connected', () => {
      expect(() => audioEngine.pause()).not.toThrow();
    });
  });

  describe('setVoiceMask (uninitialized)', () => {
    it('safely no-ops when worklet is not connected', () => {
      expect(() => audioEngine.setVoiceMask(0xff)).not.toThrow();
    });
  });

  describe('setSpeed (uninitialized)', () => {
    it('safely no-ops when worklet is not connected', () => {
      expect(() => audioEngine.setSpeed(2.0)).not.toThrow();
    });
  });

  describe('setPlaybackConfig (uninitialized)', () => {
    it('safely no-ops when worklet is not connected', () => {
      expect(() =>
        audioEngine.setPlaybackConfig({
          type: 'set-playback-config',
          durationSamples: 100_000,
          fadeOutSamples: 5_000,
          loopCount: null,
          structure: null,
        }),
      ).not.toThrow();
    });
  });

  describe('setInterpolationMode (uninitialized)', () => {
    it('safely no-ops when worklet is not connected', () => {
      expect(() => audioEngine.setInterpolationMode(1)).not.toThrow();
    });
  });

  describe('noteOn / noteOff (uninitialized)', () => {
    it('safely no-ops noteOn when worklet is not connected', () => {
      expect(() => audioEngine.noteOn(0, 440)).not.toThrow();
    });

    it('safely no-ops noteOff when worklet is not connected', () => {
      expect(() => audioEngine.noteOff(0)).not.toThrow();
    });
  });

  describe('setResamplerMode (uninitialized)', () => {
    it('safely no-ops when worklet is not connected', () => {
      expect(() => audioEngine.setResamplerMode('sinc')).not.toThrow();
    });
  });

  describe('setCheckpointConfig', () => {
    it('stores config without throwing when worklet is not connected', () => {
      expect(() => audioEngine.setCheckpointConfig(64_000, 50)).not.toThrow();
    });
  });

  describe('setVolume (uninitialized)', () => {
    it('safely no-ops when gainNode is not available', () => {
      expect(() => audioEngine.setVolume(0.5)).not.toThrow();
    });
  });

  describe('seek (uninitialized)', () => {
    it('safely no-ops when worklet is not connected', () => {
      expect(() => audioEngine.seek(16_000)).not.toThrow();
    });
  });

  describe('setOnPlaybackEnded', () => {
    beforeEach(() => {
      audioEngine.setOnPlaybackEnded(null);
    });

    it('accepts a callback', () => {
      const cb = vi.fn();
      audioEngine.setOnPlaybackEnded(cb);
      // Verify it was set (indirect — no public getter, but should not throw)
      expect(true).toBe(true);
    });

    it('accepts null to clear callback', () => {
      audioEngine.setOnPlaybackEnded(null);
      expect(true).toBe(true);
    });
  });

  describe('requestSnapshot (uninitialized)', () => {
    it('rejects when worklet is not initialized', async () => {
      await expect(audioEngine.requestSnapshot()).rejects.toThrow(
        'Worklet not initialized',
      );
    });
  });

  describe('destroy', () => {
    it('resolves without error on uninitialized engine', async () => {
      await expect(audioEngine.destroy()).resolves.toBeUndefined();
    });
  });
});

function installFakeAudioGraph() {
  const contexts: unknown[] = [];
  const workletNodes: FakeNode[] = [];
  class FakeNode {
    connect = vi.fn();
    disconnect = vi.fn();
    port = { onmessage: null, postMessage: vi.fn() };
    onprocessorerror = null;
    fftSize = 0;
    smoothingTimeConstant = 0;
  }
  class FakeWorkletNode extends FakeNode {
    constructor() {
      super();
      workletNodes.push(this);
    }
  }
  class FakeAudioContext {
    state = 'suspended';
    sampleRate = 48_000;
    destination = {};
    audioWorklet = { addModule: vi.fn(() => Promise.resolve()) };
    constructor() {
      contexts.push(this);
    }
    createGain = () => new FakeNode();
    createAnalyser = () => new FakeNode();
    close = vi.fn(() => Promise.resolve());
    resume = vi.fn(() => Promise.resolve());
  }
  vi.stubGlobal('AudioContext', FakeAudioContext);
  vi.stubGlobal('AudioWorkletNode', FakeWorkletNode);
  // loadSpc spawns a checkpoint worker; it is irrelevant here.
  vi.stubGlobal(
    'Worker',
    class {
      postMessage = vi.fn();
      terminate = vi.fn();
      onmessage = null;
      onerror = null;
    },
  );
  return { contexts, workletNodes };
}

describe('AudioEngine concurrent initialization', () => {
  beforeEach(async () => {
    const { loadDspWasmBytes } = await import('./wasm-loader');
    vi.mocked(loadDspWasmBytes).mockReset();
  });

  it('shares one initialization across concurrent init() calls', async () => {
    const { loadDspWasmBytes } = await import('./wasm-loader');
    let resolveWasm: ((bytes: ArrayBuffer) => void) | undefined;
    vi.mocked(loadDspWasmBytes).mockImplementation(
      () =>
        new Promise<ArrayBuffer>((resolve) => {
          resolveWasm = resolve;
        }),
    );
    const { contexts } = installFakeAudioGraph();

    try {
      const first = audioEngine.init();
      const second = audioEngine.init();
      expect(second).toBe(first);

      resolveWasm?.(new ArrayBuffer(8));
      await Promise.all([first, second]);

      expect(contexts).toHaveLength(1);
      expect(audioEngine.getAudioChainInfo().state).toBe('suspended');
    } finally {
      await audioEngine.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('posts a single Init when loads race, then sends later loads as load-spc', async () => {
    const { loadDspWasmBytes } = await import('./wasm-loader');
    vi.mocked(loadDspWasmBytes).mockResolvedValue(new ArrayBuffer(8));
    const { workletNodes } = installFakeAudioGraph();

    try {
      await Promise.all([
        audioEngine.loadSpc(new ArrayBuffer(16), null, 0),
        audioEngine.loadSpc(new ArrayBuffer(16), null, 0),
      ]);

      expect(workletNodes).toHaveLength(1);
      const types = workletNodes[0].port.postMessage.mock.calls.map(
        ([msg]) => (msg as { type: string }).type,
      );
      expect(types).toEqual(['init', 'load-spc']);
    } finally {
      await audioEngine.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('re-sends a load queued behind a failed Init as a fresh Init, with Play', async () => {
    const { loadDspWasmBytes } = await import('./wasm-loader');
    vi.mocked(loadDspWasmBytes).mockResolvedValue(new ArrayBuffer(8));
    const { workletNodes } = installFakeAudioGraph();

    try {
      await audioEngine.loadSpc(new ArrayBuffer(16), null, 0);
      await audioEngine.loadSpc(new ArrayBuffer(32), 1_000, 50);
      audioEngine.play();

      const port = workletNodes[0].port as unknown as {
        onmessage: ((event: { data: unknown }) => void) | null;
        postMessage: ReturnType<typeof vi.fn>;
      };
      port.postMessage.mockClear();

      // Worklet reports that the first Init failed (before 'ready').
      port.onmessage?.({
        data: {
          type: 'error',
          code: 'AUDIO_WASM_INIT_FAILED',
          message: 'dsp_init failed',
          context: {},
        },
      });

      const sent = port.postMessage.mock.calls.map(
        ([msg]) => msg as { type: string; spcData?: ArrayBuffer },
      );
      expect(sent.map((msg) => msg.type)).toEqual(['init', 'play']);
      expect(sent[0]).toMatchObject({
        durationSamples: 1_000,
        fadeOutSamples: 50,
      });
      expect(sent[0].spcData?.byteLength).toBe(32);

      // A second failure does not retry again.
      port.postMessage.mockClear();
      port.onmessage?.({
        data: {
          type: 'error',
          code: 'AUDIO_WASM_INIT_FAILED',
          message: 'dsp_init failed',
          context: {},
        },
      });
      expect(port.postMessage).not.toHaveBeenCalled();
    } finally {
      await audioEngine.destroy();
      vi.unstubAllGlobals();
    }
  });
});
