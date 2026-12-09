/**
 * "ASMR Water & Glass + Candy Rewards" procedural Web Audio soundscape for Pourfect.
 *
 * Acoustic architecture:
 * - Master chain: warm low-pass filter (`5000 Hz`) + DynamicsCompressorNode +
 *   masterGain so every chime and water droplet stays warm, rounded, and clip-free
 *   on mobile speakers and headphones alike.
 * - Ultra-soft Ambient BGM (`bgm`, volume `0.08`, dedicated `1100 Hz` low-pass):
 *   slow ~64 BPM meditative C Major loop of spacious kalimba/marimba plucks over a
 *   barely-there finite warm pad breath swell (strictly zero continuous humming
 *   drone oscillators).
 * - Realistic ASMR Core Moves:
 *   - `playTap()`: delicate hollow crystal glass clink (`1150 Hz` + `2300 Hz`, 45ms).
 *   - `playDeselect()`: softer glass set-down clink (`880 Hz`, 40ms).
 *   - `playPour(durationMs, fillProgress)`: band-pass water stream + organic bubbling
 *     droplet pops whose cavity pitch rises smoothly (`420 Hz -> 780 Hz`) as the
 *     bottle fills, finishing cleanly with a subtle final droplet plop.
 *   - `playUndo()`: airy reverse water-swish (`550 Hz -> 260 Hz`) + gentle droplet.
 *   - `playError()`: muffled low glass/wood "tock" (`180 Hz -> 130 Hz`), never harsh.
 * - Candy Crush–Style Melodic Rewards:
 *   - `playBottleComplete(completedCount)`: crisp cork pop (`180 -> 620 Hz` in 35ms)
 *     + sparkling 3-note celesta/marimba arpeggio climbing C Major Pentatonic
 *     (`C5, D5, E5, G5, A5, C6`) per bottle completed in the level.
 *   - `playLevelWin()`: sweet upward harp & celesta glissando (`C5 -> E5 -> G5 -> B5 -> C6 -> E6`)
 *     paired with 3 soft celebratory bubble pops.
 *   - `playPowerup()`: light magical sparkle chime (`G5 -> B5 -> D6 -> G6`).
 * - Independent Music & SFX persistence (`pourfect_music`, `pourfect_sfx`, `pourfect_muted`)
 *   and full Playgama Bridge / visibility / ad mute compliance.
 */

import { isBridgeActive, isMockBridgePlatform } from "./playgamaBridge";

export const POURFECT_MUTED_KEY = "pourfect_muted";
export const POURFECT_MUSIC_KEY = "pourfect_music";
export const POURFECT_SFX_KEY = "pourfect_sfx";

export const MASTER_LOWPASS_HZ = 5000;
export const BGM_LOWPASS_HZ = 1100;
export const BGM_DEFAULT_VOLUME = 0.08;

export const POUR_PITCH_MIN = 1.0;
export const POUR_PITCH_MAX = 1.15;
export const POUR_CAVITY_MIN_HZ = 420;
export const POUR_CAVITY_MAX_HZ = 780;

/** Happy C Major Pentatonic escalation roots (`C5, D5, E5, G5, A5, C6`). */
export const CANDY_PENTATONIC_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5] as const;

/** Warm upward harp & celesta glissando (`C5 -> E5 -> G5 -> B5 -> C6 -> E6`). */
export const LEVEL_WIN_GLISSANDO = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51] as const;

/** Magical sparkle chime (`G5 -> B5 -> D6 -> G6`). */
export const POWERUP_SPARKLE_NOTES = [783.99, 987.77, 1174.66, 1567.98] as const;

export type SoundEffectKey =
  | "bgm"
  | "tap"
  | "deselect"
  | "pour"
  | "bottleComplete"
  | "levelWin"
  | "undo"
  | "error"
  | "powerup";

export type AmbienceBiome = "meadow" | "coast" | "cave" | "abyss";

export interface BiomeAmbienceSpec {
  /** Strictly false — never spawn continuous humming/vibrating drone oscillators. */
  hasContinuousDrone: false;
  /** Gentle acoustic pentatonic notes (Hz) in the warm relaxing register. */
  notes: readonly number[];
  /** Spacing in ms between individual peaceful acoustic chimes. */
  intervalMs: number;
  /** Soft peak gain per chime. */
  peakGain: number;
  /** Gentle attack in seconds (prevents any sharp click or startle). */
  attackSec: number;
  /** Natural decay tail in seconds back to pure silence. */
  decaySec: number;
  /** Optional occasional whisper-soft pink-noise breeze/water sigh (fades to silence). */
  gentleBreeze?: boolean;
}

export const BIOME_AMBIENCE_SPECS: Record<AmbienceBiome, BiomeAmbienceSpec> = {
  meadow: {
    hasContinuousDrone: false,
    notes: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25], // C major pentatonic
    intervalMs: 5400,
    peakGain: 0.011,
    attackSec: 0.065,
    decaySec: 1.9,
    gentleBreeze: false,
  },
  coast: {
    hasContinuousDrone: false,
    notes: [349.23, 392.0, 440.0, 523.25, 587.33], // F major pentatonic
    intervalMs: 5800,
    peakGain: 0.01,
    attackSec: 0.075,
    decaySec: 2.0,
    gentleBreeze: true,
  },
  cave: {
    hasContinuousDrone: false,
    notes: [293.66, 329.63, 440.0, 493.88, 587.33], // D suspended zen pentatonic
    intervalMs: 6200,
    peakGain: 0.01,
    attackSec: 0.07,
    decaySec: 2.2,
    gentleBreeze: false,
  },
  abyss: {
    hasContinuousDrone: false,
    notes: [196.0, 261.63, 293.66, 329.63, 392.0, 440.0], // Warm twilight celesta (zero sub-bass rumble)
    intervalMs: 6400,
    peakGain: 0.011,
    attackSec: 0.085,
    decaySec: 2.3,
    gentleBreeze: true,
  },
};

// Slow meditative C Major kalimba / soft marimba loop (~64 BPM, 468ms eighth steps).
// Spacious rests (`{}`) leave generous breathing room; `pad` triggers a finite,
// barely-there warm breath swell (never a continuous drone).
interface BgmStep {
  kalimba?: number;
  marimba?: number;
  pad?: readonly number[];
  vel?: number;
}

const C_MAJOR_MEDITATIVE_PHRASE: readonly BgmStep[] = [
  // Bar 1: Cmaj7 (C4 + E4 + G4)
  { pad: [261.63, 329.63], marimba: 261.63, kalimba: 523.25, vel: 0.85 },
  {},
  {},
  { kalimba: 392.0, vel: 0.65 },
  {},
  { marimba: 329.63, vel: 0.6 },
  {},
  {},
  // Bar 2: Am7 (A3 + C4 + E4)
  { pad: [220.0, 329.63], marimba: 220.0, kalimba: 440.0, vel: 0.82 },
  {},
  {},
  { kalimba: 329.63, vel: 0.64 },
  {},
  {},
  { kalimba: 392.0, vel: 0.56 },
  {},
  // Bar 3: Fmaj7 (F3 + A3 + C4)
  { pad: [174.61, 261.63], marimba: 174.61, kalimba: 349.23, vel: 0.84 },
  {},
  {},
  { kalimba: 440.0, vel: 0.66 },
  {},
  { marimba: 261.63, vel: 0.58 },
  {},
  {},
  // Bar 4: G6 (G3 + B3 + D4 -> peaceful open cadence)
  { pad: [196.0, 293.66], marimba: 196.0, kalimba: 392.0, vel: 0.8 },
  {},
  {},
  { kalimba: 329.63, vel: 0.62 },
  {},
  {},
  { kalimba: 293.66, vel: 0.54 },
  {},
];

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}

/**
 * Pure helper: maps pouring fill progress `[0, 1]` to a playbackRate multiplier
 * climbing smoothly from `1.0` to `1.15` (+15%).
 */
export function computePourPitchFactor(progressFactor: number): number {
  const clamped = clamp01(progressFactor);
  return Number((POUR_PITCH_MIN + clamped * (POUR_PITCH_MAX - POUR_PITCH_MIN)).toFixed(6));
}

/**
 * Pure helper: maps bottle fill progress `[0, 1]` to the resonant glass cavity
 * frequency (`420 Hz -> 780 Hz`) so pouring sounds like a real glass bottle filling.
 */
export function computePourCavityFreq(fillProgress: number): number {
  const clamped = clamp01(fillProgress);
  return Number((POUR_CAVITY_MIN_HZ + clamped * (POUR_CAVITY_MAX_HZ - POUR_CAVITY_MIN_HZ)).toFixed(3));
}

/**
 * Pure helper: returns the ascending C Major Pentatonic root note (`C5 -> C6`)
 * for consecutive bottle completions in a level.
 */
export function bottleCompleteRootFreq(completedCount: number): number {
  const idx = Number.isFinite(completedCount) ? Math.max(0, Math.floor(completedCount)) : 0;
  return CANDY_PENTATONIC_SCALE[Math.min(idx, CANDY_PENTATONIC_SCALE.length - 1)];
}

function safeDisconnect(node: AudioNode | null | undefined) {
  if (!node) return;
  try {
    node.disconnect();
  } catch {
    /* already disconnected */
  }
}

function createPinkNoiseBuffer(c: AudioContext, seconds: number): AudioBuffer {
  const len = Math.max(1, Math.floor(c.sampleRate * seconds));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const out = buf.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  return buf;
}

function isRealHostBridge(): boolean {
  if (typeof window === "undefined") return false;
  // Never touch bridge.platform before bridge.initialize() resolves; allow localStorage in mock-bridge preview
  return isBridgeActive() && !isMockBridgePlatform();
}

function readStoredBool(key: string): boolean | null {
  if (typeof window === "undefined" || isRealHostBridge()) return null;
  try {
    const raw = window.localStorage?.getItem(key);
    if (raw === "true") return true;
    if (raw === "false") return false;
    return null;
  } catch {
    return null;
  }
}

function writeStoredBool(key: string, value: boolean) {
  if (typeof window === "undefined" || isRealHostBridge()) return;
  try {
    window.localStorage?.setItem(key, value ? "true" : "false");
  } catch {
    /* ignore quota / sandboxed iframe storage errors */
  }
}

interface ActivePourHandle {
  src: AudioBufferSourceNode;
  filter: BiquadFilterNode | null;
  gain: GainNode;
  timers: Array<ReturnType<typeof setTimeout>>;
  lastProgress: number;
}

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmLowpass: BiquadFilterNode | null = null;
  private masterLowpass: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sharedPinkNoise: AudioBuffer | null = null;

  private decodedBuffers = new Map<SoundEffectKey, AudioBuffer>();
  private bgmBufferSource: AudioBufferSourceNode | null = null;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmStartTimeout: ReturnType<typeof setTimeout> | null = null;
  private bgmStep = 0;
  private bgmStarted = false;
  private bgmPausedByBridge = false;
  private currentBiome: AmbienceBiome = "meadow";

  private activePour: ActivePourHandle | null = null;

  // Independent Music & SFX preferences + global HUD mute toggle
  private userMuted = false;
  private sfxEnabled = true;
  private bgmEnabled = true;
  private platformAudioEnabled = true;
  private visibilityHidden = false;
  private windowBlurred = false;
  private adPaused = false;
  private bridgeMutedAll = false;

  private initialized = false;
  private bridgeEventsBound = false;
  private lifecycleBound = false;
  private lifecycleCleanup: (() => void) | null = null;
  private muteListeners = new Set<(muted: boolean) => void>();

  constructor() {
    const storedMuted = readStoredBool(POURFECT_MUTED_KEY);
    if (storedMuted !== null) this.userMuted = storedMuted;
    const storedSfx = readStoredBool(POURFECT_SFX_KEY);
    if (storedSfx !== null) this.sfxEnabled = storedSfx;
    const storedMusic = readStoredBool(POURFECT_MUSIC_KEY);
    if (storedMusic !== null) this.bgmEnabled = storedMusic;
  }

  /** Expose stored local preferences outside live Playgama hosts. */
  readPersistedMute(): boolean | null {
    return readStoredBool(POURFECT_MUTED_KEY);
  }

  readPersistedSfx(): boolean | null {
    return readStoredBool(POURFECT_SFX_KEY);
  }

  readPersistedMusic(): boolean | null {
    return readStoredBool(POURFECT_MUSIC_KEY);
  }

  /** True when host platform (Playgama / YouTube) enforces mute. */
  isHostAudioMuted(): boolean {
    return !this.platformAudioEnabled;
  }

  /** User's global mute state (`pourfect_muted`). */
  getIsMuted(): boolean {
    return this.userMuted;
  }

  /** Independent SFX toggle state (`pourfect_sfx`). */
  isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  /** Independent Music toggle state (`pourfect_music`). */
  isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  /** True when BGM is currently silent (by bridge, visibility, mute, or Music OFF). */
  isBgmPaused(): boolean {
    return this.bgmPausedByBridge || !this.bgmEnabled || this.isEffectivelyMuted();
  }

  /** True when SFX cannot play (global/host/ad/focus mute OR SFX toggle OFF). */
  isSfxMuted(): boolean {
    return !this.sfxEnabled || this.isEffectivelyMuted();
  }

  /** True when any global gate (master mute, host, focus/visibility, or ad) silences audio. */
  isEffectivelyMuted(): boolean {
    return (
      this.userMuted ||
      !this.platformAudioEnabled ||
      this.visibilityHidden ||
      this.windowBlurred ||
      this.adPaused ||
      this.bridgeMutedAll
    );
  }

  private isSuspendedBySystem(): boolean {
    return (
      !this.platformAudioEnabled ||
      this.visibilityHidden ||
      this.windowBlurred ||
      this.adPaused ||
      this.bridgeMutedAll
    );
  }

  /** Subscribe to global mute state changes (keeps HUD toggle & Settings in sync). */
  onMuteChange(listener: (muted: boolean) => void): () => void {
    this.muteListeners.add(listener);
    return () => {
      this.muteListeners.delete(listener);
    };
  }

  private notifyMuteListeners() {
    for (const cb of this.muteListeners) {
      try {
        cb(this.userMuted);
      } catch {
        /* isolate listener errors */
      }
    }
  }

  /**
   * Initialize the audio engine on the very first user pointer/touch/key event,
   * unlock Web Audio, and bind Playgama Bridge + browser visibility/focus listeners.
   */
  init(): void {
    this.initialized = true;
    this.bindPlaygamaBridgeAudioEvents();
    this.bindLifecycleListeners();

    if (isBridgeActive() && typeof window !== "undefined" && typeof window.bridge?.platform?.isAudioEnabled === "boolean") {
      this.platformAudioEnabled = window.bridge.platform.isAudioEnabled;
    }

    if (!this.isSuspendedBySystem()) {
      const c = this.ensureContext();
      if (c) {
        const st = c.state as string;
        if (st === "suspended" || st === "interrupted") {
          void c.resume().catch(() => {
            /* resume on next user gesture if autoplay-blocked */
          });
        }
      }
    }
    this.syncAudioState();
  }

  /**
   * Bind Playgama Bridge audio & lifecycle events safely:
   * - `ad_started` -> `muteAll()`
   * - `ad_completed` -> `unmuteAll()`
   * - `pause` -> `pauseBGM()`
   * - `resume` -> `resumeBGM()`
   */
  bindPlaygamaBridgeAudioEvents(): void {
    if (this.bridgeEventsBound || typeof window === "undefined") return;
    const bridge = window.bridge;
    if (!bridge) return;

    if (isBridgeActive() && typeof bridge.platform?.isAudioEnabled === "boolean") {
      this.platformAudioEnabled = bridge.platform.isAudioEnabled;
    }

    if (typeof bridge.on !== "function") return;
    this.bridgeEventsBound = true;

    try {
      bridge.on("ad_started", () => {
        this.muteAll();
      });
      bridge.on("ad_completed", () => {
        this.unmuteAll();
      });
      bridge.on("pause", () => {
        this.pauseBGM();
      });
      bridge.on("resume", () => {
        this.resumeBGM();
      });
    } catch {
      /* ignore non-standard bridge hosts */
    }
  }

  private bindLifecycleListeners(): void {
    if (this.lifecycleBound || typeof window === "undefined") return;
    this.lifecycleBound = true;

    const onVisibility = () => {
      if (typeof document === "undefined") return;
      this.setVisibilityPaused(document.visibilityState === "hidden");
    };
    const onBlur = () => {
      this.windowBlurred = true;
      this.syncAudioState();
    };
    const onFocus = () => {
      this.windowBlurred = false;
      this.syncAudioState();
    };
    const onPageHide = () => {
      this.setVisibilityPaused(true);
    };

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibility);
    }
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pagehide", onPageHide);

    this.lifecycleCleanup = () => {
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pagehide", onPageHide);
      this.lifecycleBound = false;
    };
  }

  /**
   * Optional preloader for external audio assets. Falls back seamlessly to the
   * procedural Web Audio ASMR synthesizer when files are omitted or fail to decode.
   */
  async preloadAssets(urls?: Partial<Record<SoundEffectKey, string>>): Promise<void> {
    if (!urls || typeof fetch !== "function") return;
    const c = this.ensureContext();
    if (!c) return;

    const entries = Object.entries(urls) as Array<[SoundEffectKey, string | undefined]>;
    await Promise.all(
      entries.map(async ([key, url]) => {
        if (!url || this.decodedBuffers.has(key)) return;
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const decoded = await c.decodeAudioData(arr);
          this.decodedBuffers.set(key, decoded);
        } catch {
          /* silent fallback to procedural synthesis */
        }
      }),
    );
  }

  /** Install passive global gesture unlockers for mobile WebViews & iOS Safari. */
  installUnlockListeners(): () => void {
    if (typeof window === "undefined") return () => {};
    const onGesture = () => {
      this.init();
      if (this.bgmStarted && !this.isBgmPaused()) {
        this.resumeBGM();
      }
    };
    window.addEventListener("pointerdown", onGesture, { passive: true, capture: true });
    window.addEventListener("touchstart", onGesture, { passive: true, capture: true });
    window.addEventListener("keydown", onGesture, { passive: true, capture: true });
    window.addEventListener("pageshow", onGesture, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onGesture, true);
      window.removeEventListener("touchstart", onGesture, true);
      window.removeEventListener("keydown", onGesture, true);
      window.removeEventListener("pageshow", onGesture);
    };
  }

  /** Persist & apply global HUD mute (`pourfect_muted`). Cannot override host mute. */
  setMuted(muted: boolean, persist = true): void {
    if (!this.platformAudioEnabled && !muted) {
      this.syncAudioState();
      return;
    }
    const changed = this.userMuted !== muted;
    this.userMuted = muted;
    if (persist) {
      writeStoredBool(POURFECT_MUTED_KEY, muted);
    }
    this.syncAudioState();
    if (changed) {
      this.notifyMuteListeners();
    }
  }

  toggleMute(): boolean {
    if (!this.platformAudioEnabled) {
      this.syncAudioState();
      return true;
    }
    const next = !this.userMuted;
    this.setMuted(next, true);
    return next;
  }

  /** Independent SFX preference (`pourfect_sfx`) for Settings / Pause Menu. */
  setSfxEnabled(enabled: boolean, persist = true): void {
    if (!this.platformAudioEnabled && enabled) {
      this.syncAudioState();
      return;
    }
    this.sfxEnabled = enabled;
    if (persist) {
      writeStoredBool(POURFECT_SFX_KEY, enabled);
    }
    if (!enabled) {
      this.stopPour(false);
    }
    this.syncAudioState();
  }

  /** Independent Music preference (`pourfect_music`) for Settings / Pause Menu. */
  setBgmEnabled(enabled: boolean, persist = true): void {
    if (!this.platformAudioEnabled && enabled) {
      this.syncAudioState();
      return;
    }
    this.bgmEnabled = enabled;
    if (persist) {
      writeStoredBool(POURFECT_MUSIC_KEY, enabled);
    }
    this.syncAudioState();
  }

  setPlatformAudioEnabled(enabled: boolean): void {
    this.platformAudioEnabled = enabled;
    this.syncAudioState();
  }

  setVisibilityPaused(hidden: boolean): void {
    this.visibilityHidden = hidden;
    if (hidden) this.stopPour(false);
    this.syncAudioState();
  }

  setAdPaused(paused: boolean): void {
    this.adPaused = paused;
    if (paused) this.stopPour(false);
    this.syncAudioState();
  }

  /** Immediately mute all audio (e.g., Playgama `ad_started`), preserving user prefs. */
  muteAll(): void {
    this.bridgeMutedAll = true;
    this.stopPour(false);
    this.syncAudioState();
  }

  /** Restore audio after system/ad mute (`ad_completed`), respecting user & host mute. */
  unmuteAll(): void {
    this.bridgeMutedAll = false;
    this.syncAudioState();
  }

  /** Pause BGM cleanly (e.g., Playgama `pause` event). */
  pauseBGM(): void {
    this.bgmPausedByBridge = true;
    this.syncAudioState();
  }

  /** Resume BGM cleanly (e.g., Playgama `resume` event). */
  resumeBGM(): void {
    this.bgmPausedByBridge = false;
    this.syncAudioState();
    if (this.bgmStarted && !this.isBgmPaused()) {
      this.startBGM(this.currentBiome);
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (this.isSuspendedBySystem()) return null;

    if (!this.ctx) {
      try {
        const AC =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        const c = new AC();
        this.ctx = c;

        // Master chain: warm 5000 Hz low-pass filter + gentle DynamicsCompressorNode -> masterGain -> destination
        const masterLp = c.createBiquadFilter();
        masterLp.type = "lowpass";
        masterLp.frequency.value = MASTER_LOWPASS_HZ;
        masterLp.Q.value = 0.55;
        this.masterLowpass = masterLp;

        const mg = c.createGain();
        mg.gain.value = this.isEffectivelyMuted() ? 0 : 1;
        this.masterGain = mg;

        const sg = c.createGain();
        sg.gain.value = this.isSfxMuted() ? 0 : 1;
        this.sfxGain = sg;

        // Dedicated 1100 Hz low-pass filter for ultra-soft BGM warmth
        const bgmLp = c.createBiquadFilter();
        bgmLp.type = "lowpass";
        bgmLp.frequency.value = BGM_LOWPASS_HZ;
        bgmLp.Q.value = 0.6;
        this.bgmLowpass = bgmLp;

        const bg = c.createGain();
        bg.gain.value = this.isBgmPaused() ? 0 : BGM_DEFAULT_VOLUME;
        this.bgmGain = bg;

        sg.connect(masterLp);
        bg.connect(bgmLp);
        bgmLp.connect(masterLp);

        if (typeof c.createDynamicsCompressor === "function") {
          const comp = c.createDynamicsCompressor();
          comp.threshold.value = -16;
          comp.knee.value = 26;
          comp.ratio.value = 3.2;
          comp.attack.value = 0.008;
          comp.release.value = 0.22;
          this.compressor = comp;
          masterLp.connect(comp);
          comp.connect(mg);
        } else {
          masterLp.connect(mg);
        }
        mg.connect(c.destination);

        c.addEventListener?.("statechange", () => {
          if (!this.ctx) return;
          const st = this.ctx.state as string;
          if (!this.isSuspendedBySystem() && (st === "suspended" || st === "interrupted")) {
            void c.resume().catch(() => {
              /* resume on next gesture */
            });
          }
        });
      } catch {
        return null;
      }
    }

    const st = this.ctx.state as string;
    if ((st === "suspended" || st === "interrupted") && !this.isSuspendedBySystem()) {
      void this.ctx.resume().catch(() => {
        /* ignore */
      });
    }
    return this.ctx;
  }

  private getSfxBus(c: AudioContext): AudioNode {
    return this.sfxGain ?? this.masterLowpass ?? this.masterGain ?? c.destination;
  }

  private getBgmBus(c: AudioContext): AudioNode {
    return this.bgmGain ?? this.bgmLowpass ?? this.masterLowpass ?? c.destination;
  }

  private getPinkNoise(c: AudioContext): AudioBuffer {
    if (!this.sharedPinkNoise) {
      this.sharedPinkNoise = createPinkNoiseBuffer(c, 2.4);
    }
    return this.sharedPinkNoise;
  }

  private syncAudioState(): void {
    const suspendedBySystem = this.isSuspendedBySystem();
    const effMuted = this.isEffectivelyMuted();
    const sfxSilent = this.isSfxMuted();
    const bgmSilent = this.isBgmPaused();

    if (sfxSilent && this.activePour) {
      this.stopPour(false);
    }

    if (this.ctx) {
      const t = this.ctx.currentTime;
      if (this.masterGain) {
        const targetMaster = effMuted ? 0 : 1;
        try {
          this.masterGain.gain.cancelScheduledValues(t);
          this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, t);
          this.masterGain.gain.linearRampToValueAtTime(targetMaster, t + (effMuted ? 0.03 : 0.12));
        } catch {
          /* ignore */
        }
      }

      if (this.sfxGain) {
        const targetSfx = sfxSilent ? 0 : 1;
        try {
          this.sfxGain.gain.cancelScheduledValues(t);
          this.sfxGain.gain.setValueAtTime(this.sfxGain.gain.value, t);
          this.sfxGain.gain.linearRampToValueAtTime(targetSfx, t + (sfxSilent ? 0.025 : 0.06));
        } catch {
          /* ignore */
        }
      }

      if (this.bgmGain) {
        const targetBgm = bgmSilent ? 0 : BGM_DEFAULT_VOLUME;
        try {
          this.bgmGain.gain.cancelScheduledValues(t);
          this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, t);
          this.bgmGain.gain.linearRampToValueAtTime(targetBgm, t + (bgmSilent ? 0.04 : 0.5));
        } catch {
          /* ignore */
        }
      }

      const st = this.ctx.state as string;
      if (suspendedBySystem) {
        if (st === "running") {
          void this.ctx.suspend().catch(() => {
            /* ignore */
          });
        }
      } else if (!effMuted) {
        if (st === "suspended" || st === "interrupted") {
          void this.ctx.resume().catch(() => {
            /* ignore */
          });
        }
      }
    }
  }

  private env(g: GainNode, t0: number, attack: number, peak: number, decay: number) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0006, peak), t0 + Math.max(0.002, attack));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.002, attack) + Math.max(0.012, decay));
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    peak: number,
    slideTo?: number,
    when = 0,
    attack = 0.012,
    destination?: AudioNode,
    allowWhenSfxMuted = false,
  ) {
    if (allowWhenSfxMuted ? this.isEffectivelyMuted() : this.isSfxMuted()) return;
    const c = this.ensureContext();
    if (!c) return;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(60, freq), t);
    if (slideTo !== undefined) {
      o.frequency.exponentialRampToValueAtTime(Math.max(60, slideTo), t + Math.max(0.015, dur));
    }
    this.env(g, t, attack, peak, dur);
    o.connect(g).connect(destination ?? this.getSfxBus(c));
    o.onended = () => {
      safeDisconnect(o);
      safeDisconnect(g);
    };
    o.start(t);
    o.stop(t + dur + attack + 0.06);
  }

  private playBufferIfLoaded(
    key: SoundEffectKey,
    gainLevel = 0.55,
    playbackRate = 1.0,
    loop = false,
  ): AudioBufferSourceNode | null {
    if (key === "bgm" ? this.isBgmPaused() : this.isSfxMuted()) return null;
    const buf = this.decodedBuffers.get(key);
    if (!buf) return null;
    const c = this.ensureContext();
    if (!c) return null;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    src.playbackRate.setValueAtTime(playbackRate, c.currentTime);
    const g = c.createGain();
    g.gain.setValueAtTime(gainLevel, c.currentTime);
    src.connect(g).connect(key === "bgm" ? this.getBgmBus(c) : this.getSfxBus(c));
    src.onended = () => {
      safeDisconnect(src);
      safeDisconnect(g);
    };
    src.start(c.currentTime);
    return src;
  }

  private softWaterBurst(
    dur: number,
    peak: number,
    freq: number,
    q = 1.1,
    when = 0,
    type: BiquadFilterType = "bandpass",
    endFreq?: number,
    attack = 0.016,
    destination?: AudioNode,
    playbackRateStart = 1.0,
    playbackRateEnd?: number,
  ) {
    if (this.isSfxMuted()) return;
    const c = this.ensureContext();
    if (!c) return;
    const t = c.currentTime + when;
    const src = c.createBufferSource();
    src.buffer = this.getPinkNoise(c);
    src.loop = true;
    src.playbackRate.setValueAtTime(playbackRateStart, t);
    if (playbackRateEnd !== undefined) {
      src.playbackRate.linearRampToValueAtTime(playbackRateEnd, t + Math.max(0.02, dur));
    }
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(Math.max(100, freq), t);
    f.frequency.exponentialRampToValueAtTime(Math.max(100, endFreq ?? freq * 0.72), t + Math.max(0.02, dur));
    f.Q.value = q;
    const g = c.createGain();
    this.env(g, t, attack, peak, dur);
    src.connect(f).connect(g).connect(destination ?? this.getSfxBus(c));
    src.onended = () => {
      safeDisconnect(src);
      safeDisconnect(f);
      safeDisconnect(g);
    };
    src.start(t, Math.random() * 1.2);
    src.stop(t + dur + attack + 0.06);
  }

  /** Warm kalimba tine pluck (finite envelope, routed into 1100 Hz BGM lowpass). */
  private playKalimbaPluck(freq: number, vel: number, bus: AudioNode) {
    this.tone(freq, 1.15, "sine", 0.32 * vel, freq * 1.001, 0, 0.012, bus, true);
    this.tone(freq * 2, 0.24, "sine", 0.07 * vel, undefined, 0, 0.008, bus, true);
  }

  /** Soft wooden marimba bar pluck (finite envelope, routed into 1100 Hz BGM lowpass). */
  private playMarimbaPluck(freq: number, vel: number, bus: AudioNode) {
    this.tone(freq, 0.95, "triangle", 0.24 * vel, freq * 0.999, 0, 0.016, bus, true);
    this.tone(freq * 4, 0.09, "sine", 0.03 * vel, undefined, 0, 0.005, bus, true);
  }

  /**
   * Barely-there warm breath pad chord on bar downbeats — strictly finite
   * attack/decay envelope returning to pure silence (zero continuous drone!).
   */
  private playWarmBreathPad(freqs: readonly number[], vel: number, bus: AudioNode) {
    for (const f of freqs) {
      this.tone(f, 2.35, "sine", 0.075 * vel, f * 1.001, 0, 0.55, bus, true);
    }
  }

  /* =========================================================================
   * 1. Ultra-Soft Ambient BGM (C Major, ~64 BPM, volume 0.08, 1100 Hz lowpass)
   * ========================================================================= */

  startBGM(biome?: AmbienceBiome): void {
    if (biome) this.currentBiome = biome;
    this.bgmStarted = true;
    this.bindPlaygamaBridgeAudioEvents();
    this.bindLifecycleListeners();

    if (this.isSuspendedBySystem()) return;
    const c = this.ensureContext();
    if (!c) return;

    if (this.decodedBuffers.has("bgm")) {
      if (!this.bgmBufferSource) {
        this.bgmBufferSource = this.playBufferIfLoaded("bgm", 1.0, 1.0, true);
      }
      this.syncAudioState();
      return;
    }

    if (this.bgmTimer !== null || this.bgmStartTimeout !== null) {
      this.syncAudioState();
      return;
    }

    const tick = () => {
      if (this.isBgmPaused() || !this.ctx || this.ctx.state !== "running") return;
      const bus = this.getBgmBus(this.ctx);
      const step = C_MAJOR_MEDITATIVE_PHRASE[this.bgmStep % C_MAJOR_MEDITATIVE_PHRASE.length];
      this.bgmStep = (this.bgmStep + 1) % C_MAJOR_MEDITATIVE_PHRASE.length;

      const vel = step.vel ?? 0.7;
      if (step.pad) {
        this.playWarmBreathPad(step.pad, vel, bus);
      }
      if (step.marimba) {
        this.playMarimbaPluck(step.marimba, vel, bus);
      }
      if (step.kalimba) {
        this.playKalimbaPluck(step.kalimba, vel, bus);
      }
    };

    // ~64 BPM meditative eighth-note grid (468ms per step) with generous open rests
    this.bgmStartTimeout = setTimeout(() => {
      this.bgmStartTimeout = null;
      tick();
      if (this.bgmStarted && this.bgmTimer === null) {
        this.bgmTimer = setInterval(tick, 468);
      }
    }, 320);

    this.syncAudioState();
  }

  setBiome(biome: AmbienceBiome): void {
    if (biome === this.currentBiome) return;
    this.currentBiome = biome;
  }

  private stopBgmInternal(): void {
    if (this.bgmStartTimeout !== null) {
      clearTimeout(this.bgmStartTimeout);
      this.bgmStartTimeout = null;
    }
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.bgmBufferSource) {
      try {
        this.bgmBufferSource.stop();
      } catch {
        /* ignore */
      }
      safeDisconnect(this.bgmBufferSource);
      this.bgmBufferSource = null;
    }
  }

  /* =========================================================================
   * 2. Realistic ASMR Core Moves (Glass & Water)
   * ========================================================================= */

  /**
   * Select Bottle / UI Tap: ultra-gentle, pillowy hollow glass-water touch.
   * Uses a soft 11ms attack (zero sharp click), velvety low volume, and warm
   * rounded resonance (`680 Hz` + feather-soft `1360 Hz` shimmer) so every tap
   * feels calm, soothing, and stress-free.
   */
  playTap(): void {
    if (this.isSfxMuted()) return;
    if (this.playBufferIfLoaded("tap", 0.34)) return;

    const c = this.ensureContext();
    if (!c) return;
    const t = c.currentTime;

    // Warm, rounded glass resonance filter (zero harsh edge)
    const softGlass = c.createBiquadFilter();
    softGlass.type = "lowpass";
    softGlass.frequency.setValueAtTime(1450, t);
    softGlass.Q.value = 0.7;
    softGlass.connect(this.getSfxBus(c));

    // Gentle hollow glass droplet (`680 Hz` + soft `1360 Hz` air shimmer, smooth 68ms decay)
    this.tone(680, 0.068, "sine", 0.036, 715, 0, 0.011, softGlass);
    this.tone(1360, 0.048, "sine", 0.0085, 1385, 0.004, 0.01, softGlass);
    this.tone(340, 0.055, "sine", 0.012, 355, 0, 0.012, softGlass);

    setTimeout(() => safeDisconnect(softGlass), 190);
  }

  /**
   * Deselect Bottle: feather-soft, lower cushioned glass set-down (`520 Hz -> 465 Hz`, 60ms decay).
   */
  playDeselect(): void {
    if (this.isSfxMuted()) return;
    if (this.playBufferIfLoaded("deselect", 0.3)) return;

    const c = this.ensureContext();
    if (!c) return;
    const t = c.currentTime;

    const softGlass = c.createBiquadFilter();
    softGlass.type = "lowpass";
    softGlass.frequency.setValueAtTime(1150, t);
    softGlass.Q.value = 0.65;
    softGlass.connect(this.getSfxBus(c));

    this.tone(520, 0.06, "sine", 0.028, 465, 0, 0.012, softGlass);
    this.tone(1040, 0.04, "sine", 0.006, 980, 0.004, 0.01, softGlass);

    setTimeout(() => safeDisconnect(softGlass), 170);
  }

  /** Alias for compatibility with older callers. */
  playDrop(): void {
    this.playDeselect();
  }

  /** Single organic bubbling water droplet pop scaled to current bottle cavity frequency. */
  private spawnDropletPop(fillProgress: number, gainPeak = 0.046) {
    if (this.isSfxMuted()) return;
    const cavityHz = computePourCavityFreq(fillProgress);
    const jitter = 0.92 + Math.random() * 0.16;
    const startHz = cavityHz * 0.84 * jitter;
    const endHz = Math.min(1350, startHz * (1.26 + Math.random() * 0.12));
    const dur = 0.036 + Math.random() * 0.022;
    this.tone(startHz, dur, "sine", gainPeak, endHz, 0, 0.005);
  }

  /**
   * Signature ASMR Pour:
   * - Layers soft band-pass filtered water noise with rapid organic bubbling droplet pops.
   * - Rising Pitch Physics: smoothly glides cavity resonance from `420 Hz -> 780 Hz`
   *   as `fillProgress` goes `0 -> 1` (and playbackRate `1.0 -> 1.15`).
   * - Stops cleanly with a subtle final droplet plop when finished.
   */
  playPour(durationMs = 450, fillProgress = 0): void {
    this.stopPour(false);
    if (this.isSfxMuted()) return;
    const c = this.ensureContext();
    if (!c) return;

    const durSec = Math.max(0.14, Math.min(3.0, durationMs / 1000));
    const pStart = clamp01(fillProgress);
    const pEnd = Math.min(1, pStart + 0.48);
    const rateStart = computePourPitchFactor(pStart);
    const rateEnd = computePourPitchFactor(pEnd);
    const cavityStart = computePourCavityFreq(pStart);
    const cavityEnd = computePourCavityFreq(pEnd);

    const t = c.currentTime;
    const preloaded = this.decodedBuffers.get("pour");

    const src = c.createBufferSource();
    src.buffer = preloaded ?? this.getPinkNoise(c);
    src.loop = true;
    src.playbackRate.setValueAtTime(rateStart, t);
    src.playbackRate.linearRampToValueAtTime(rateEnd, t + durSec);

    let filter: BiquadFilterNode | null = null;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(preloaded ? 0.34 : 0.052, t + 0.065);
    gain.gain.setValueAtTime(preloaded ? 0.34 : 0.052, t + Math.max(0.09, durSec - 0.07));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + durSec + 0.1);

    if (preloaded) {
      src.connect(gain).connect(this.getSfxBus(c));
    } else {
      filter = c.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(cavityStart, t);
      filter.frequency.linearRampToValueAtTime(cavityEnd, t + durSec);
      filter.Q.value = 1.65;
      src.connect(filter).connect(gain).connect(this.getSfxBus(c));
    }

    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const handle: ActivePourHandle = { src, filter, gain, timers, lastProgress: pStart };
    this.activePour = handle;

    src.onended = () => {
      safeDisconnect(src);
      safeDisconnect(filter);
      safeDisconnect(gain);
      if (this.activePour === handle) {
        this.activePour = null;
      }
    };

    src.start(t, preloaded ? 0 : Math.random() * 1.1);
    src.stop(t + durSec + 0.14);

    // Rapid organic bubbling droplet pops rising across the pour duration
    if (!preloaded) {
      const bubbleCount = Math.max(3, Math.min(8, Math.round(durSec / 0.075)));
      for (let i = 0; i < bubbleCount; i++) {
        const frac = bubbleCount > 1 ? i / (bubbleCount - 1) : 1;
        const stepProg = pStart + (pEnd - pStart) * frac;
        const jitterMs = i === 0 ? 0 : Math.round((Math.random() - 0.5) * 26);
        const delayMs = Math.max(10, Math.round(frac * Math.max(60, durationMs - 65)) + jitterMs);
        const timer = setTimeout(() => {
          if (this.activePour !== handle || this.isSfxMuted()) return;
          handle.lastProgress = Math.max(handle.lastProgress, stepProg);
          this.spawnDropletPop(stepProg, 0.044);
        }, delayMs);
        timers.push(timer);
      }
    }
  }

  /**
   * Per-unit filling droplet bubble synchronized with the receiving bottle's
   * live fill ratio `[0..1]`, smoothly lifting the cavity frequency (`420 -> 780 Hz`).
   */
  playPourGlug(fillProgress = 0, step = 0): void {
    if (this.isSfxMuted()) return;
    const clamped = clamp01(fillProgress);
    const pitch = computePourPitchFactor(clamped);
    const cavityHz = computePourCavityFreq(clamped);

    // Organic rising droplet bubble + soft resonant splash swirl
    const bubbleStart = cavityHz * 0.82 + Math.min(step, 4) * 8;
    this.tone(bubbleStart, 0.078, "sine", 0.058, bubbleStart * 1.32, 0, 0.008);
    this.tone(bubbleStart * 1.48, 0.055, "sine", 0.016, bubbleStart * 1.72, 0.014, 0.008);
    this.softWaterBurst(
      0.085,
      0.022,
      cavityHz,
      1.6,
      0,
      "bandpass",
      Math.min(1100, cavityHz * 1.25),
      0.012,
      undefined,
      pitch,
      Math.min(POUR_PITCH_MAX, pitch + 0.03),
    );

    // Smoothly raise active pour cavity filter & playbackRate as bottle fills
    if (this.activePour && this.ctx) {
      this.activePour.lastProgress = clamped;
      const t = this.ctx.currentTime;
      try {
        this.activePour.src.playbackRate.setTargetAtTime(pitch, t, 0.045);
        if (this.activePour.filter) {
          this.activePour.filter.frequency.setTargetAtTime(cavityHz, t, 0.05);
        }
      } catch {
        /* ignore */
      }
    }
  }

  /**
   * Cleanly stops any active pouring stream. When `playFinalPlop` is true
   * (normal pour completion), adds a subtle, satisfying final droplet plop.
   */
  stopPour(playFinalPlop = false): void {
    const active = this.activePour;
    this.activePour = null;
    if (!active) return;

    for (const timer of active.timers) {
      clearTimeout(timer);
    }
    active.timers.length = 0;

    if (!this.ctx) {
      safeDisconnect(active.src);
      safeDisconnect(active.filter);
      safeDisconnect(active.gain);
      return;
    }

    const t = this.ctx.currentTime;
    try {
      active.gain.gain.cancelScheduledValues(t);
      active.gain.gain.setValueAtTime(Math.max(0.0001, active.gain.gain.value), t);
      active.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      active.src.stop(t + 0.1);
    } catch {
      safeDisconnect(active.src);
      safeDisconnect(active.filter);
      safeDisconnect(active.gain);
    }

    if (playFinalPlop && !this.isSfxMuted()) {
      const endHz = computePourCavityFreq(Math.min(1, active.lastProgress + 0.1));
      this.tone(endHz * 0.78, 0.052, "sine", 0.044, endHz * 1.18, 0.018, 0.006);
    }
  }

  /** Soft, airy reverse water-swish (`550 Hz -> 260 Hz` filtered noise + gentle droplet). */
  playUndo(): void {
    if (this.isSfxMuted()) return;
    if (this.playBufferIfLoaded("undo", 0.45)) return;

    this.softWaterBurst(0.17, 0.036, 550, 1.45, 0, "bandpass", 260, 0.065, undefined, 1.06, 0.9);
    this.tone(520, 0.11, "sine", 0.034, 340, 0.03, 0.018);
  }

  /** Muffled, low glass/wood "tock" (`180 Hz -> 130 Hz`, low volume) — never a harsh buzzer. */
  playError(): void {
    if (this.isSfxMuted()) return;
    if (this.playBufferIfLoaded("error", 0.35)) return;

    this.tone(180, 0.068, "sine", 0.038, 130, 0, 0.007);
    this.tone(270, 0.036, "triangle", 0.012, 195, 0.004, 0.006);
  }

  /* =========================================================================
   * 3. Candy Crush–Style Melodic Rewards
   * ========================================================================= */

  /**
   * Bottle Complete:
   * - Crisp, satisfying cork pop (`180 Hz -> 620 Hz` over 35ms).
   * - Sparkling 3-note celesta/marimba chime arpeggio whose root climbs the
   *   C Major Pentatonic scale (`C5, D5, E5, G5, A5, C6`) per `completedCount`.
   */
  playBottleComplete(completedCount = 0): void {
    if (this.isSfxMuted()) return;
    if (this.playBufferIfLoaded("bottleComplete", 0.54)) return;

    // 1. Crisp cork pop (upward pitch snap 180 Hz -> 620 Hz over 35ms + soft air puff)
    this.tone(180, 0.035, "sine", 0.095, 620, 0, 0.003);
    this.softWaterBurst(0.024, 0.028, 1150, 1.5, 0.012, "bandpass", 650, 0.003);

    // 2. Sparkling 3-note celesta/marimba arpeggio climbing C Major Pentatonic
    const root = bottleCompleteRootFreq(completedCount);
    const triad = [root, root * 1.25, root * 1.5]; // Warm major triad sparkle
    triad.forEach((f, idx) => {
      const delay = 0.042 + idx * 0.062;
      // Celesta fundamental + soft crystalline 2nd harmonic + gentle marimba wood body
      this.tone(f, 0.36 + idx * 0.05, "sine", 0.062 - idx * 0.006, f * 1.003, delay, 0.008);
      if (f * 2 <= 3200) {
        this.tone(f * 2, 0.19, "sine", 0.02, undefined, delay + 0.004, 0.006);
      }
      this.tone(f * 0.5, 0.14, "triangle", 0.018, undefined, delay, 0.008);
    });
  }

  /**
   * Level Win:
   * - Sweet upward harp & celesta glissando (`C5 -> E5 -> G5 -> B5 -> C6 -> E6`).
   * - Paired with 3 soft celebratory bubble pops — joyful and relaxing, never loud.
   */
  playLevelWin(): void {
    if (this.isSfxMuted()) return;
    if (this.playBufferIfLoaded("levelWin", 0.58)) return;

    LEVEL_WIN_GLISSANDO.forEach((f, idx) => {
      const delay = idx * 0.085;
      // Harp/celesta chime fundamental + shimmering octave bell
      this.tone(f, 0.62, "sine", 0.054, f * 1.002, delay, 0.01);
      if (f * 2 <= 3400) {
        this.tone(f * 2, 0.28, "sine", 0.016, undefined, delay + 0.005, 0.008);
      }
      // Subtle harp warmth
      this.tone(f * 0.5, 0.32, "triangle", 0.014, undefined, delay, 0.014);
    });

    // 3 soft celebratory bubble pops rising gently beneath the glissando
    const popStarts = [440, 560, 690];
    popStarts.forEach((hz, idx) => {
      this.tone(hz, 0.055, "sine", 0.032, hz * 1.38, 0.14 + idx * 0.15, 0.006);
    });
  }

  /**
   * Power-up / Reward: light magical sparkle chime (`G5 -> B5 -> D6 -> G6`)
   * for HINT, +BOTTLE, UNDO (AD), and SKIP.
   */
  playPowerup(): void {
    if (this.isSfxMuted()) return;
    if (this.playBufferIfLoaded("powerup", 0.52)) return;

    POWERUP_SPARKLE_NOTES.forEach((f, idx) => {
      const delay = idx * 0.062;
      this.tone(f, 0.28 + idx * 0.05, "sine", 0.046 - idx * 0.005, f * 1.004, delay, 0.007);
      if (f * 2 <= 3600) {
        this.tone(f * 2, 0.14, "sine", 0.013, undefined, delay + 0.006, 0.006);
      }
    });
  }

  /** Calming warm water eddy for Sink bottles. */
  playSinkDrain(): void {
    if (this.isSfxMuted()) return;
    this.tone(310, 0.23, "sine", 0.042, 195, 0, 0.02);
    this.tone(465, 0.17, "sine", 0.015, 290, 0.024, 0.016);
    this.softWaterBurst(0.24, 0.028, 600, 1.3, 0, "lowpass", 260);
  }

  /** Warm celesta star chime on Victory overlay. */
  playStar(index = 0): void {
    if (this.isSfxMuted()) return;
    const f = [523.25, 659.25, 783.99][Math.min(Math.max(0, index), 2)];
    this.tone(f, 0.4, "sine", 0.054, f * 1.003, 0, 0.012);
    this.tone(f * 2, 0.22, "sine", 0.016, undefined, 0.018, 0.01);
  }

  /** Serene ascending zen chime for Challenge / Boss / Finale intros. */
  playBossIntro(isGod = false): void {
    if (this.isSfxMuted()) return;
    const notes = isGod ? [329.63, 392.0, 523.25, 659.25] : [329.63, 440.0, 523.25];
    notes.forEach((f, idx) => {
      this.tone(f, 0.58, "sine", 0.038, f * 1.002, idx * 0.09, 0.035);
    });
  }

  /** Delicate ascending water bubble cue (e.g., next 3-move hint step). */
  playBubble(): void {
    if (this.isSfxMuted()) return;
    this.tone(540, 0.068, "sine", 0.032, 740, 0, 0.008);
    this.tone(820, 0.055, "sine", 0.014, 960, 0.032, 0.008);
  }

  playSplash(): void {
    if (this.isSfxMuted()) return;
    this.softWaterBurst(0.12, 0.024, 780, 1.25, 0, "bandpass", 480);
  }

  /** Clean up all active audio nodes and close AudioContext on teardown. */
  dispose(): void {
    this.stopPour(false);
    this.stopBgmInternal();
    this.lifecycleCleanup?.();
    this.lifecycleCleanup = null;
    this.bgmStarted = false;
    this.sharedPinkNoise = null;
    this.decodedBuffers.clear();
    safeDisconnect(this.sfxGain);
    this.sfxGain = null;
    safeDisconnect(this.bgmGain);
    this.bgmGain = null;
    safeDisconnect(this.bgmLowpass);
    this.bgmLowpass = null;
    safeDisconnect(this.masterLowpass);
    this.masterLowpass = null;
    safeDisconnect(this.compressor);
    this.compressor = null;
    safeDisconnect(this.masterGain);
    this.masterGain = null;
    if (this.ctx) {
      const closing = this.ctx;
      this.ctx = null;
      if (closing.state !== "closed") {
        void closing.close().catch(() => {
          /* ignore */
        });
      }
    }
  }

  /** Test-only reset helper. */
  _resetForTests(): void {
    this.stopPour(false);
    this.stopBgmInternal();
    this.lifecycleCleanup?.();
    this.lifecycleCleanup = null;
    this.userMuted = false;
    this.sfxEnabled = true;
    this.bgmEnabled = true;
    this.platformAudioEnabled = true;
    this.visibilityHidden = false;
    this.windowBlurred = false;
    this.adPaused = false;
    this.bridgeMutedAll = false;
    this.bgmStarted = false;
    this.bgmPausedByBridge = false;
    this.bgmStep = 0;
    this.currentBiome = "meadow";
    this.initialized = false;
    this.bridgeEventsBound = false;
    this.lifecycleBound = false;
    this.muteListeners.clear();
  }

  /** Read-only diagnostic state for unit tests. */
  _getStateForTests() {
    return {
      initialized: this.initialized,
      userMuted: this.userMuted,
      sfxEnabled: this.sfxEnabled,
      bgmEnabled: this.bgmEnabled,
      bgmStarted: this.bgmStarted,
      bgmPausedByBridge: this.bgmPausedByBridge,
      bridgeMutedAll: this.bridgeMutedAll,
      platformAudioEnabled: this.platformAudioEnabled,
      visibilityHidden: this.visibilityHidden,
      windowBlurred: this.windowBlurred,
      adPaused: this.adPaused,
      effectivelyMuted: this.isEffectivelyMuted(),
      sfxMuted: this.isSfxMuted(),
      bgmPaused: this.isBgmPaused(),
      hasActivePour: this.activePour !== null,
      bgmVolume: BGM_DEFAULT_VOLUME,
      bgmLowpassHz: BGM_LOWPASS_HZ,
      masterLowpassHz: MASTER_LOWPASS_HZ,
      biome: this.currentBiome,
    };
  }
}

export const audioManager = new AudioManager();
