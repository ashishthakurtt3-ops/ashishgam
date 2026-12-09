import test from "node:test";
import assert from "node:assert/strict";
import {
  AudioManager,
  BGM_DEFAULT_VOLUME,
  BGM_LOWPASS_HZ,
  bottleCompleteRootFreq,
  CANDY_PENTATONIC_SCALE,
  computePourCavityFreq,
  computePourPitchFactor,
  LEVEL_WIN_GLISSANDO,
  MASTER_LOWPASS_HZ,
  POUR_CAVITY_MAX_HZ,
  POUR_CAVITY_MIN_HZ,
  POUR_PITCH_MAX,
  POUR_PITCH_MIN,
  POURFECT_MUSIC_KEY,
  POURFECT_MUTED_KEY,
  POURFECT_SFX_KEY,
  POWERUP_SPARKLE_NOTES,
} from "./audioManager";
import { _resetBridgeForTests, type PlaygamaBridge } from "./playgamaBridge";

type Listener = (...args: unknown[]) => void;

function createMockWebAudio() {
  const createdOscillators: Array<{
    type: OscillatorType;
    startedAt: number | null;
    stoppedAt: number | null;
    initialFreq: number | null;
    freq: number;
    freqRamps: number[];
  }> = [];
  const createdFilters: Array<{
    type: BiquadFilterType;
    frequencyValues: number[];
  }> = [];
  const createdSources: Array<{
    playbackRateValues: number[];
    playbackRateRamps: Array<{ value: number; time: number }>;
    started: boolean;
    stopped: boolean;
  }> = [];
  let suspendCalls = 0;
  let resumeCalls = 0;

  class FakeAudioParam {
    value: number;
    private onWrite?: (v: number) => void;
    private ramps?: Array<{ value: number; time: number }>;
    constructor(initial = 1, onWrite?: (v: number) => void, ramps?: Array<{ value: number; time: number }>) {
      this.value = initial;
      this.onWrite = onWrite;
      this.ramps = ramps;
    }
    setValueAtTime(v: number) {
      this.value = v;
      this.onWrite?.(v);
    }
    linearRampToValueAtTime(v: number, time: number) {
      this.value = v;
      this.onWrite?.(v);
      this.ramps?.push({ value: v, time });
    }
    exponentialRampToValueAtTime(v: number, time: number) {
      this.value = v;
      this.onWrite?.(v);
      this.ramps?.push({ value: v, time });
    }
    setTargetAtTime(v: number, time: number) {
      this.value = v;
      this.onWrite?.(v);
      this.ramps?.push({ value: v, time });
    }
    cancelScheduledValues() {}
  }

  class FakeAudioNode {
    connect(dest: FakeAudioNode) {
      return dest;
    }
    disconnect() {}
  }

  class FakeAudioContext {
    state = "running";
    currentTime = 1.0;
    sampleRate = 44100;
    destination = new FakeAudioNode();

    addEventListener() {}
    suspend = async () => {
      suspendCalls++;
      this.state = "suspended";
    };
    resume = async () => {
      resumeCalls++;
      this.state = "running";
    };
    close = async () => {
      this.state = "closed";
    };

    createGain() {
      const node = new FakeAudioNode() as FakeAudioNode & { gain: FakeAudioParam };
      node.gain = new FakeAudioParam(1);
      return node;
    }

    createBiquadFilter() {
      const rec = {
        type: "lowpass" as BiquadFilterType,
        frequencyValues: [] as number[],
      };
      createdFilters.push(rec);
      const node = new FakeAudioNode() as FakeAudioNode & {
        type: BiquadFilterType;
        frequency: FakeAudioParam;
        Q: FakeAudioParam;
      };
      Object.defineProperty(node, "type", {
        get: () => rec.type,
        set: (v: BiquadFilterType) => {
          rec.type = v;
        },
      });
      const freqParam = new FakeAudioParam(1000, (v) => rec.frequencyValues.push(v));
      let val = 1000;
      Object.defineProperty(freqParam, "value", {
        get: () => val,
        set: (v: number) => {
          val = v;
          rec.frequencyValues.push(v);
        },
      });
      node.frequency = freqParam;
      node.Q = new FakeAudioParam(1);
      return node;
    }

    createDynamicsCompressor() {
      const node = new FakeAudioNode() as FakeAudioNode & {
        threshold: FakeAudioParam;
        knee: FakeAudioParam;
        ratio: FakeAudioParam;
        attack: FakeAudioParam;
        release: FakeAudioParam;
      };
      node.threshold = new FakeAudioParam(-16);
      node.knee = new FakeAudioParam(26);
      node.ratio = new FakeAudioParam(3.2);
      node.attack = new FakeAudioParam(0.008);
      node.release = new FakeAudioParam(0.22);
      return node;
    }

    createBuffer(_channels: number, length: number) {
      const data = new Float32Array(length);
      return {
        getChannelData: () => data,
      };
    }

    createOscillator() {
      const rec = {
        type: "sine" as OscillatorType,
        startedAt: null as number | null,
        stoppedAt: null as number | null,
        initialFreq: null as number | null,
        freq: 440,
        freqRamps: [] as number[],
      };
      createdOscillators.push(rec);
      const node = new FakeAudioNode() as FakeAudioNode & {
        type: OscillatorType;
        frequency: FakeAudioParam;
        onended: (() => void) | null;
        start: (t?: number) => void;
        stop: (t?: number) => void;
      };
      Object.defineProperty(node, "type", {
        get: () => rec.type,
        set: (v: OscillatorType) => {
          rec.type = v;
        },
      });
      node.frequency = new FakeAudioParam(440, (v) => {
        if (rec.initialFreq === null) rec.initialFreq = v;
        rec.freq = v;
        rec.freqRamps.push(v);
      });
      node.onended = null;
      node.start = (t = 0) => {
        rec.startedAt = t;
      };
      node.stop = (t = 0) => {
        rec.stoppedAt = t;
      };
      return node;
    }

    createBufferSource() {
      const rec = {
        playbackRateValues: [] as number[],
        playbackRateRamps: [] as Array<{ value: number; time: number }>,
        started: false,
        stopped: false,
      };
      createdSources.push(rec);
      const node = new FakeAudioNode() as FakeAudioNode & {
        buffer: unknown;
        loop: boolean;
        playbackRate: FakeAudioParam;
        onended: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      node.buffer = null;
      node.loop = false;
      node.playbackRate = new FakeAudioParam(1, (v) => rec.playbackRateValues.push(v), rec.playbackRateRamps);
      node.onended = null;
      node.start = () => {
        rec.started = true;
      };
      node.stop = () => {
        rec.stopped = true;
      };
      return node;
    }
  }

  return {
    FakeAudioContext,
    createdOscillators,
    createdFilters,
    createdSources,
    getSuspendCalls: () => suspendCalls,
    getResumeCalls: () => resumeCalls,
  };
}

function setupTestEnv(opts?: { bridge?: PlaygamaBridge; initialLocalStorage?: Record<string, string> }) {
  const localMap = new Map<string, string>(Object.entries(opts?.initialLocalStorage ?? {}));
  const winListeners = new Map<string, Listener[]>();
  const docListeners = new Map<string, Listener[]>();
  const webAudio = createMockWebAudio();

  const storage = {
    getItem: (k: string) => localMap.get(k) ?? null,
    setItem: (k: string, v: string) => {
      localMap.set(k, v);
    },
    removeItem: (k: string) => {
      localMap.delete(k);
    },
  };

  const g = globalThis as unknown as { window?: unknown; document?: unknown; localStorage?: unknown };
  g.localStorage = storage;
  g.document = {
    visibilityState: "visible",
    addEventListener: (ev: string, cb: Listener) => {
      const arr = docListeners.get(ev) ?? [];
      arr.push(cb);
      docListeners.set(ev, arr);
    },
    removeEventListener: (ev: string, cb: Listener) => {
      const arr = docListeners.get(ev) ?? [];
      docListeners.set(
        ev,
        arr.filter((fn) => fn !== cb),
      );
    },
  };
  g.window = {
    bridge: opts?.bridge,
    localStorage: storage,
    AudioContext: webAudio.FakeAudioContext,
    addEventListener: (ev: string, cb: Listener) => {
      const arr = winListeners.get(ev) ?? [];
      arr.push(cb);
      winListeners.set(ev, arr);
    },
    removeEventListener: (ev: string, cb: Listener) => {
      const arr = winListeners.get(ev) ?? [];
      winListeners.set(
        ev,
        arr.filter((fn) => fn !== cb),
      );
    },
  };

  return {
    localMap,
    webAudio,
    emitWindow: (ev: string) => {
      for (const cb of winListeners.get(ev) ?? []) cb();
    },
    emitVisibility: (state: "visible" | "hidden") => {
      (g.document as { visibilityState: string }).visibilityState = state;
      for (const cb of docListeners.get("visibilitychange") ?? []) cb();
    },
  };
}

test("pour pitch physics smoothly map 0->1 across 1.0->1.15 playbackRate and 420Hz->780Hz glass cavity resonance", () => {
  assert.equal(POUR_PITCH_MIN, 1.0);
  assert.equal(POUR_PITCH_MAX, 1.15);
  assert.equal(computePourPitchFactor(0), 1.0);
  assert.equal(computePourPitchFactor(0.5), 1.075);
  assert.equal(computePourPitchFactor(1), 1.15);
  assert.equal(computePourPitchFactor(-2), 1.0);
  assert.equal(computePourPitchFactor(3), 1.15);
  assert.equal(computePourPitchFactor(Number.NaN), 1.0);

  assert.equal(POUR_CAVITY_MIN_HZ, 420);
  assert.equal(POUR_CAVITY_MAX_HZ, 780);
  assert.equal(computePourCavityFreq(0), 420);
  assert.equal(computePourCavityFreq(0.5), 600);
  assert.equal(computePourCavityFreq(1), 780);
  assert.equal(computePourCavityFreq(-1), 420);
  assert.equal(computePourCavityFreq(2), 780);
});

test("Candy Crush–style bottleComplete climbs C Major Pentatonic (C5 -> C6) across consecutive completions", () => {
  assert.deepEqual([...CANDY_PENTATONIC_SCALE], [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]);
  for (let i = 0; i < CANDY_PENTATONIC_SCALE.length; i++) {
    assert.equal(bottleCompleteRootFreq(i), CANDY_PENTATONIC_SCALE[i]);
  }
  // Additional bottles clamp cleanly at C6 without piercing high notes
  assert.equal(bottleCompleteRootFreq(10), 1046.5);
  assert.deepEqual([...LEVEL_WIN_GLISSANDO], [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51]);
  assert.deepEqual([...POWERUP_SPARKLE_NOTES], [783.99, 987.77, 1174.66, 1567.98]);
});

test("independent Music, SFX, and global mute preferences persist in localStorage and work independently", () => {
  _resetBridgeForTests();
  const env = setupTestEnv();
  const mgr = new AudioManager();

  assert.equal(mgr.getIsMuted(), false);
  assert.equal(mgr.isSfxEnabled(), true);
  assert.equal(mgr.isBgmEnabled(), true);

  // Turning off SFX keeps Music playing independently
  mgr.setSfxEnabled(false, true);
  assert.equal(env.localMap.get(POURFECT_SFX_KEY), "false");
  assert.equal(mgr.isSfxMuted(), true);
  assert.equal(mgr.isBgmPaused(), false);

  // Turning off Music while re-enabling SFX keeps SFX crisp independently
  mgr.setSfxEnabled(true, true);
  mgr.setBgmEnabled(false, true);
  assert.equal(env.localMap.get(POURFECT_SFX_KEY), "true");
  assert.equal(env.localMap.get(POURFECT_MUSIC_KEY), "false");
  assert.equal(mgr.isSfxMuted(), false);
  assert.equal(mgr.isBgmPaused(), true);

  // Global HUD mute silences both & persists pourfect_muted
  assert.equal(mgr.toggleMute(), true);
  assert.equal(env.localMap.get(POURFECT_MUTED_KEY), "true");
  assert.equal(mgr.isEffectivelyMuted(), true);
  assert.equal(mgr.isSfxMuted(), true);
  assert.equal(mgr.isBgmPaused(), true);

  // Reload hydrates all three independent keys cleanly
  const reloaded = new AudioManager();
  assert.equal(reloaded.getIsMuted(), true);
  assert.equal(reloaded.isSfxEnabled(), true);
  assert.equal(reloaded.isBgmEnabled(), false);

  mgr.dispose();
  reloaded.dispose();
});

test("Playgama Bridge audio events (ad_started, ad_completed, pause, resume) & focus loss mute cleanly without clobbering prefs", () => {
  _resetBridgeForTests();
  const bridgeListeners = new Map<string, Listener[]>();
  const bridge: PlaygamaBridge = {
    initialize: async () => {},
    on: (event, cb) => {
      const list = bridgeListeners.get(event) ?? [];
      list.push(cb);
      bridgeListeners.set(event, list);
    },
    platform: {
      id: "youtube",
      isAudioEnabled: true,
      sendMessage: () => {},
    },
  };
  const emitBridge = (ev: string) => {
    for (const cb of bridgeListeners.get(ev) ?? []) cb();
  };

  const env = setupTestEnv({ bridge });
  const mgr = new AudioManager();
  mgr.init();
  assert.equal(mgr.isEffectivelyMuted(), false);
  assert.equal(mgr._getStateForTests().bgmVolume, BGM_DEFAULT_VOLUME);
  assert.equal(mgr._getStateForTests().bgmLowpassHz, BGM_LOWPASS_HZ);
  assert.equal(mgr._getStateForTests().masterLowpassHz, MASTER_LOWPASS_HZ);

  emitBridge("ad_started");
  assert.equal(mgr.isEffectivelyMuted(), true);
  assert.equal(mgr.getIsMuted(), false, "Ad mute must not overwrite user mute setting");

  emitBridge("ad_completed");
  assert.equal(mgr.isEffectivelyMuted(), false);

  emitBridge("pause");
  assert.equal(mgr.isBgmPaused(), true);
  emitBridge("resume");
  assert.equal(mgr.isBgmPaused(), false);

  env.emitWindow("blur");
  assert.equal(mgr.isEffectivelyMuted(), true);
  env.emitWindow("focus");
  assert.equal(mgr.isEffectivelyMuted(), false);

  env.emitVisibility("hidden");
  assert.equal(mgr.isEffectivelyMuted(), true);
  env.emitVisibility("visible");
  assert.equal(mgr.isEffectivelyMuted(), false);

  mgr.dispose();
});

test("ASMR glass/water moves, rising 420->780Hz pour cavity, cork-pop completions, and master filters run with zero infinite drones", () => {
  _resetBridgeForTests();
  const env = setupTestEnv();
  const mgr = new AudioManager();
  mgr.init();

  // Master chain low-pass (5000 Hz) + BGM low-pass (1100 Hz) configured
  assert.ok(
    env.webAudio.createdFilters.some((f) => f.type === "lowpass" && f.frequencyValues.includes(5000)),
    "Master chain must include 5000 Hz warm low-pass filter",
  );
  assert.ok(
    env.webAudio.createdFilters.some((f) => f.type === "lowpass" && f.frequencyValues.includes(1100)),
    "BGM bus must include dedicated 1100 Hz warm low-pass filter",
  );

  // Soft, gentle glass-water select (680 Hz + 1360 Hz shimmer) & cushioned deselect (520 Hz)
  mgr.playTap();
  assert.ok(env.webAudio.createdOscillators.some((o) => o.initialFreq === 680));
  assert.ok(env.webAudio.createdOscillators.some((o) => o.initialFreq === 1360));

  mgr.playDeselect();
  assert.ok(env.webAudio.createdOscillators.some((o) => o.initialFreq === 520));

  // Pour rises cavity filter 420 Hz -> 780 Hz and finishes with final droplet plop on stopPour(true)
  mgr.playPour(500, 0);
  assert.equal(mgr._getStateForTests().hasActivePour, true);
  const pourBandpass = env.webAudio.createdFilters.find(
    (f) => f.type === "bandpass" && f.frequencyValues.includes(420),
  );
  assert.ok(pourBandpass, "Pour must initialize cavity bandpass at 420 Hz");

  mgr.playPourGlug(1.0, 2);
  assert.ok(
    pourBandpass!.frequencyValues.includes(780),
    "Pour cavity resonance must climb smoothly to 780 Hz at fillProgress=1",
  );

  const oscBeforeStop = env.webAudio.createdOscillators.length;
  mgr.stopPour(true);
  assert.equal(mgr._getStateForTests().hasActivePour, false);
  assert.ok(
    env.webAudio.createdOscillators.length > oscBeforeStop,
    "stopPour(true) must play subtle final droplet plop",
  );

  // Bottle complete cork pop (180 -> 620 Hz) + ascending pentatonic chimes
  mgr.playBottleComplete(0);
  assert.ok(
    env.webAudio.createdOscillators.some((o) => o.initialFreq === 180 && o.freqRamps.includes(620)),
    "Bottle complete must start with crisp 180Hz -> 620Hz cork pop",
  );
  mgr.playBottleComplete(3);
  assert.ok(env.webAudio.createdOscillators.some((o) => o.initialFreq === 783.99));

  // Level win, undo, error, powerup
  mgr.playLevelWin();
  mgr.playUndo();
  mgr.playError();
  mgr.playPowerup();

  // Muffled error tock (180 -> 130 Hz)
  assert.ok(
    env.webAudio.createdOscillators.some((o) => o.initialFreq === 180 && o.freqRamps.includes(130)),
    "Error sound must be a gentle 180Hz -> 130Hz wooden/glass tock",
  );

  // Every oscillator ever spawned must schedule a finite stop() (zero continuous drone hum!)
  for (const osc of env.webAudio.createdOscillators) {
    assert.ok(osc.startedAt !== null && osc.stoppedAt !== null, "Every oscillator must schedule a finite stop()");
    assert.ok(osc.stoppedAt! > osc.startedAt!, "Oscillator stop time must be strictly after start time");
  }

  mgr.dispose();
});
