/**
 * Stress-busting, ASMR-inspired Web Audio synthesizer + relaxing biome
 * soundscapes with full Playgama / YouTube Playables audio resilience:
 *
 * - Warm master low-pass silk filter (2.4 kHz) + DynamicsCompressorNode eliminates
 *   piercing frequencies and clipping on mobile speakers and earbuds.
 * - Real pink-noise water synthesis (Paul Kellet filter) replaces harsh white
 *   noise so pours, splashes, and ocean surf sound soft and organic.
 * - Soothing pentatonic kalimba, singing-bowl, and harp intervals in the warm
 *   220–880 Hz comfort zone; zero harsh buzzers or shrill squeaks.
 * - Full iOS / Mobile WebView gesture unlock, host-mute lock, visibility/ad
 *   pause, and clean node disconnection on `onended`.
 */

export type AmbienceBiome = "meadow" | "coast" | "cave" | "abyss";

let ctx: AudioContext | null = null;
let warmFilter: BiquadFilterNode | null = null;
let masterBus: DynamicsCompressorNode | null = null;
let userMuted = false;
let userAmbienceEnabled = true;
let platformAudioEnabled = true;
let visibilityHidden = false;
let adAudioPaused = false;

let ambienceOn = false;
let currentBiome: AmbienceBiome = "meadow";
let ambienceGain: GainNode | null = null;
let ambienceCleanup: (() => void) | null = null;
let streamNodes: { src: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode } | null = null;
let sharedPinkNoise: AudioBuffer | null = null;

export function isHostAudioMuted(): boolean {
  return !platformAudioEnabled;
}

export function isEffectivelyMuted(): boolean {
  return userMuted || !platformAudioEnabled || visibilityHidden || adAudioPaused;
}

function isAudioSuspendedBySystem(): boolean {
  return !platformAudioEnabled || visibilityHidden || adAudioPaused;
}

function safeDisconnect(node: AudioNode | null | undefined) {
  if (!node) return;
  try {
    node.disconnect();
  } catch {
    /* already disconnected */
  }
}

function syncAudioState() {
  const suspendedBySystem = isAudioSuspendedBySystem();
  const effMuted = isEffectivelyMuted();

  if (effMuted && streamNodes) {
    stopPourStream();
  }

  if (ambienceGain && ctx) {
    const t = ctx.currentTime;
    const targetGain = !suspendedBySystem && !userMuted && userAmbienceEnabled ? 1 : 0;
    try {
      ambienceGain.gain.cancelScheduledValues(t);
      ambienceGain.gain.setValueAtTime(ambienceGain.gain.value, t);
      ambienceGain.gain.linearRampToValueAtTime(targetGain, t + (suspendedBySystem ? 0.03 : 0.45));
    } catch {
      /* ignore */
    }
  }

  if (ctx) {
    const state = ctx.state as string;
    if (suspendedBySystem) {
      if (state === "running") {
        void ctx.suspend().catch(() => {
          /* ignore */
        });
      }
    } else if (!effMuted || userAmbienceEnabled) {
      if (state === "suspended" || state === "interrupted") {
        void ctx.resume().catch(() => {
          /* ignore */
        });
      }
    }
  }
}

/** User SFX mute preference. Cannot override host-enforced mute. */
export function setAudioMuted(m: boolean) {
  if (!platformAudioEnabled && !m) {
    syncAudioState();
    return;
  }
  userMuted = m;
  syncAudioState();
}

/** User music/ambience preference. Cannot override host-enforced mute. */
export function setAmbienceEnabled(on: boolean) {
  if (!platformAudioEnabled && on) {
    syncAudioState();
    return;
  }
  userAmbienceEnabled = on;
  syncAudioState();
}

/** Host platform audio state (`bridge.platform.isAudioEnabled` / `audio_state_changed`). */
export function setPlatformAudioEnabled(enabled: boolean) {
  platformAudioEnabled = enabled;
  syncAudioState();
}

/** Game visibility state (`bridge.game.visibilityState` / `visibility_state_changed`). */
export function setVisibilityAudioPaused(hidden: boolean) {
  visibilityHidden = hidden;
  syncAudioState();
}

/** Ad playback audio pause (`opened` -> true, `closed`/`failed` -> false). */
export function setAdAudioPaused(paused: boolean) {
  adAudioPaused = paused;
  syncAudioState();
}

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (isAudioSuspendedBySystem()) return null;
  if (!ctx) {
    try {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();

      // Gentle master silk low-pass filter rolls off abrasive high-frequency hiss
      warmFilter = ctx.createBiquadFilter();
      warmFilter.type = "lowpass";
      warmFilter.frequency.value = 2400;
      warmFilter.Q.value = 0.55;

      if (typeof ctx.createDynamicsCompressor === "function") {
        masterBus = ctx.createDynamicsCompressor();
        masterBus.threshold.value = -16;
        masterBus.knee.value = 24;
        masterBus.ratio.value = 4;
        masterBus.attack.value = 0.008;
        masterBus.release.value = 0.22;
        warmFilter.connect(masterBus);
        masterBus.connect(ctx.destination);
      } else {
        warmFilter.connect(ctx.destination);
      }

      ctx.addEventListener?.("statechange", () => {
        if (!ctx) return;
        const st = ctx.state as string;
        if (!isAudioSuspendedBySystem() && (st === "suspended" || st === "interrupted")) {
          void ctx.resume().catch(() => {
            /* resume on next user gesture if autoplay-blocked */
          });
        }
      });
    } catch {
      return null;
    }
  }
  const st = ctx.state as string;
  if ((st === "suspended" || st === "interrupted") && !isAudioSuspendedBySystem()) {
    void ctx.resume().catch(() => {
      /* ignore */
    });
  }
  return ctx;
}

function outNode(c: AudioContext): AudioNode {
  return warmFilter ?? masterBus ?? c.destination;
}

/**
 * Unlock/recover Web Audio on iOS / Mobile WebViews on any user gesture.
 * Never produces sound when host-muted or hidden.
 */
export function unlockAudioFromGesture() {
  if (isAudioSuspendedBySystem()) return;
  const c = ac();
  if (!c) return;
  const st = c.state as string;
  if (st === "suspended" || st === "interrupted") {
    void c.resume().catch(() => {
      /* ignore */
    });
  }
}

/**
 * Install passive global gesture listeners so iOS / Safari / YouTube WebView
 * AudioContext unlocks on the very first touch or pointer interaction.
 */
export function installAudioUnlockListeners(): () => void {
  if (typeof window === "undefined") return () => {};
  const onGesture = () => {
    unlockAudioFromGesture();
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

function env(g: GainNode, t0: number, attack: number, peak: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0008, peak), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType,
  peak: number,
  slideTo?: number,
  when = 0,
  attack = 0.014,
) {
  if (isEffectivelyMuted()) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  env(g, t, attack, peak, dur);
  o.connect(g).connect(outNode(c));
  o.onended = () => {
    safeDisconnect(o);
    safeDisconnect(g);
  };
  o.start(t);
  o.stop(t + dur + attack + 0.08);
}

/** Velvety pink-noise buffer (Paul Kellet 7-pole approximation) for soft water & surf */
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

function getSharedPinkNoise(c: AudioContext): AudioBuffer {
  if (!sharedPinkNoise) sharedPinkNoise = createPinkNoiseBuffer(c, 2.4);
  return sharedPinkNoise;
}

function softWaterBurst(
  dur: number,
  peak: number,
  freq: number,
  q = 1.0,
  when = 0,
  type: BiquadFilterType = "bandpass",
  endFreq?: number,
) {
  if (isEffectivelyMuted()) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime + when;
  const src = c.createBufferSource();
  src.buffer = getSharedPinkNoise(c);
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(100, endFreq ?? freq * 0.65), t + dur);
  f.Q.value = q;
  const g = c.createGain();
  env(g, t, 0.015, peak, dur);
  src.connect(f).connect(g).connect(outNode(c));
  src.onended = () => {
    safeDisconnect(src);
    safeDisconnect(f);
    safeDisconnect(g);
  };
  src.start(t, Math.random() * 1.2);
  src.stop(t + dur + 0.05);
}

// Soothing F-major / C-major pentatonic scale in the warm acoustic comfort zone
const ZEN_SCALE = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export const sfx = {
  /** Feather-soft wooden kalimba droplet for UI taps */
  ui() {
    tone(440, 0.065, "sine", 0.042, 523.25, 0, 0.01);
    tone(880, 0.045, "sine", 0.014, undefined, 0.008, 0.008);
  },

  /** Warm, soothing glass lift — gentle rising droplet with zero harshness */
  lift() {
    tone(330, 0.11, "sine", 0.068, 495, 0, 0.012);
    tone(660, 0.08, "sine", 0.022, 740, 0.014, 0.01);
  },

  /** Cushioned bamboo-shelf settle */
  drop() {
    tone(320, 0.1, "sine", 0.055, 210, 0, 0.012);
    tone(480, 0.06, "sine", 0.015, 360, 0.008, 0.01);
  },

  /** Silky pink-noise brook pouring stream */
  pourStart() {
    if (isEffectivelyMuted()) return;
    if (streamNodes) stopPourStream();
    const c = ac();
    if (!c) return;
    const src = c.createBufferSource();
    src.buffer = getSharedPinkNoise(c);
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 620;
    f.Q.value = 0.9;
    const g = c.createGain();
    const t = c.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.055, t + 0.12);
    src.connect(f).connect(g).connect(outNode(c));
    src.onended = () => {
      safeDisconnect(src);
      safeDisconnect(f);
      safeDisconnect(g);
    };
    src.start(t);
    streamNodes = { src, filter: f, gain: g };
  },

  /**
   * ASMR rising liquid glug: warm resonant pitch gently climbs as the receiving
   * bottle fills — deeply tactile, smooth, and never squeaky.
   */
  glug(fill = 0, step = 0) {
    const clampedFill = Math.max(0, Math.min(1, fill));
    const base = 225 + clampedFill * 215 + Math.min(step, 4) * 18;
    // Rounded water-drop bubble body
    tone(base, 0.115, "sine", 0.095, base * 1.28, 0, 0.014);
    // Warm resonant octave whisper
    tone(base * 1.5, 0.085, "sine", 0.028, base * 1.72, 0.016, 0.012);
    // Soft pink water swirl
    softWaterBurst(0.11, 0.036, 520 + clampedFill * 520, 1.4, 0, "bandpass", 760 + clampedFill * 560);
    // Gently raise stream warmth as bottle fills
    if (streamNodes && ctx) {
      try {
        streamNodes.filter.frequency.setTargetAtTime(580 + clampedFill * 580, ctx.currentTime, 0.07);
      } catch {
        /* ignore */
      }
    }
  },

  /** Calming warm water eddy when liquid flows into a Sink bottle */
  sinkDrain() {
    tone(290, 0.24, "sine", 0.072, 125, 0, 0.018);
    tone(435, 0.18, "sine", 0.025, 195, 0.025, 0.016);
    softWaterBurst(0.26, 0.048, 720, 1.5, 0, "lowpass", 220);
  },

  /** Blissful soft wood-cork pop + singing-bowl pentatonic bloom on bottle completion */
  bottleComplete(completedIndex = 0) {
    // Cushioned wooden cork pop
    tone(175, 0.055, "sine", 0.095, 420, 0, 0.008);
    softWaterBurst(0.05, 0.03, 950, 1.6, 0.01, "bandpass", 520);
    // Singing-bowl kalimba chord stepping warmly up the pentatonic scale
    const root = ZEN_SCALE[completedIndex % ZEN_SCALE.length];
    tone(root, 0.42, "sine", 0.082, root * 1.004, 0.05, 0.018);
    tone(root * 1.25, 0.38, "sine", 0.048, undefined, 0.11, 0.018);
    tone(root * 1.5, 0.45, "sine", 0.038, undefined, 0.17, 0.02);
  },

  splash() {
    softWaterBurst(0.13, 0.034, 880, 1.2, 0, "bandpass", 540);
  },

  bubble() {
    tone(520, 0.085, "sine", 0.036, 740, 0, 0.012);
    tone(780, 0.065, "sine", 0.02, 940, 0.035, 0.012);
  },

  /** Calm muffled bamboo tap — communicates "can't pour there" with zero stress or buzz */
  invalid() {
    tone(200, 0.1, "sine", 0.055, 152, 0, 0.014);
    tone(295, 0.08, "sine", 0.022, 225, 0.022, 0.012);
  },

  /** Soft wooden knock when tapping a one-way Sink bottle */
  locked() {
    tone(160, 0.14, "sine", 0.06, 112, 0, 0.014);
    tone(240, 0.09, "sine", 0.024, 180, 0.018, 0.012);
  },

  /** Warm celesta harp note for earned stars */
  star(i = 0) {
    const f = [440.0, 554.37, 659.25][Math.min(i, 2)];
    tone(f, 0.36, "sine", 0.078, f * 1.005, 0, 0.016);
    tone(f * 1.5, 0.3, "sine", 0.03, undefined, 0.024, 0.016);
  },

  /** Gentle uplifting triad for Hint / +Bottle / Skip */
  powerup() {
    tone(392.0, 0.16, "sine", 0.065, 440.0, 0, 0.016);
    tone(523.25, 0.22, "sine", 0.065, 587.33, 0.085, 0.016);
    tone(659.25, 0.28, "sine", 0.05, undefined, 0.17, 0.018);
  },

  /** Calm, resonant temple-bowl swell for Challenge / Boss / Finale milestone entrance */
  bossIntro(isGod = false) {
    const notes = isGod ? [196.0, 293.66, 392.0, 587.33] : [261.63, 392.0, 493.88];
    notes.forEach((f, idx) => {
      tone(f, 0.65, "sine", 0.058, f * 1.003, idx * 0.075, 0.035);
      tone(f * 0.5, 0.72, "sine", 0.038, undefined, idx * 0.075, 0.04);
    });
    softWaterBurst(0.4, 0.024, isGod ? 520 : 740, 1.2, 0.08, "lowpass", 280);
  },

  /** Lush, exhaling Cmaj9 harp arpeggio on level victory */
  win() {
    const seq = [261.63, 329.63, 392.0, 493.88, 587.33, 783.99];
    seq.forEach((f, k) => tone(f, 0.55, "sine", 0.072, f * 1.004, k * 0.095, 0.02));
    seq.forEach((f, k) => tone(f * 0.5, 0.62, "sine", 0.035, undefined, k * 0.095, 0.028));
    softWaterBurst(0.55, 0.02, 1100, 0.9, 0.14, "lowpass", 420);
  },
};

export function stopPourStream() {
  if (!streamNodes || !ctx) {
    streamNodes = null;
    return;
  }
  const nodes = streamNodes;
  streamNodes = null;
  const t = ctx.currentTime;
  try {
    nodes.gain.gain.cancelScheduledValues(t);
    nodes.gain.gain.setValueAtTime(Math.max(0.0001, nodes.gain.gain.value), t);
    nodes.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    nodes.src.stop(t + 0.18);
  } catch {
    safeDisconnect(nodes.src);
    safeDisconnect(nodes.filter);
    safeDisconnect(nodes.gain);
  }
}

function buildBiomeAmbience(c: AudioContext, bus: GainNode, biome: AmbienceBiome): () => void {
  const t = c.currentTime;
  const stopList: Array<AudioScheduledSourceNode> = [];
  const nodes: AudioNode[] = [];
  let intervalId: ReturnType<typeof setInterval> | null = null;

  const trackNode = <T extends AudioNode>(n: T): T => {
    nodes.push(n);
    return n;
  };

  if (biome === "meadow") {
    // Slow-breathing warm Cmaj7 singing-bowl pad + sparse whisper-soft kalimba notes
    const pad1 = trackNode(c.createOscillator());
    pad1.type = "sine";
    pad1.frequency.value = 196.0; // G3
    const pad2 = trackNode(c.createOscillator());
    pad2.type = "sine";
    pad2.frequency.value = 261.63; // C4
    const pad3 = trackNode(c.createOscillator());
    pad3.type = "sine";
    pad3.frequency.value = 329.63; // E4
    const pg = trackNode(c.createGain());
    pg.gain.value = 0.0055;
    pad1.connect(pg);
    pad2.connect(pg);
    pad3.connect(pg);
    pg.connect(bus);
    pad1.start(t);
    pad2.start(t);
    pad3.start(t);
    stopList.push(pad1, pad2, pad3);

    const lfo = trackNode(c.createOscillator());
    lfo.frequency.value = 0.09; // ~11s calm breath cycle
    const lg = trackNode(c.createGain());
    lg.gain.value = 0.0028;
    lfo.connect(lg).connect(pg.gain);
    lfo.start(t);
    stopList.push(lfo);

    const notes = [392.0, 440.0, 523.25, 587.33, 659.25];
    let step = 0;
    intervalId = setInterval(() => {
      if (isEffectivelyMuted() || !userAmbienceEnabled || !ctx || ctx.state !== "running") return;
      const f = notes[(step * 2 + (step % 3)) % notes.length];
      step++;
      tone(f, 0.85, "sine", 0.012, f * 1.002, 0, 0.06);
    }, 4600);
  } else if (biome === "coast") {
    // Authentic pink-noise gentle ocean shore surf rolling in slow 11-second waves
    const src = trackNode(c.createBufferSource());
    src.buffer = getSharedPinkNoise(c);
    src.loop = true;
    const f = trackNode(c.createBiquadFilter());
    f.type = "lowpass";
    f.frequency.value = 340;
    f.Q.value = 0.6;
    const ng = trackNode(c.createGain());
    ng.gain.value = 0.018;
    src.connect(f).connect(ng).connect(bus);
    src.start(t);
    stopList.push(src);

    const waveLfo = trackNode(c.createOscillator());
    waveLfo.frequency.value = 0.09;
    const waveDepth = trackNode(c.createGain());
    waveDepth.gain.value = 150;
    waveLfo.connect(waveDepth).connect(f.frequency);
    waveLfo.start(t);
    stopList.push(waveLfo);

    const pad = trackNode(c.createOscillator());
    pad.type = "sine";
    pad.frequency.value = 174.61; // F3 warm horizon hum
    const pg = trackNode(c.createGain());
    pg.gain.value = 0.0055;
    pad.connect(pg).connect(bus);
    pad.start(t);
    stopList.push(pad);
  } else if (biome === "cave") {
    // Tranquil crystal-water resonance + distant warm water droplets
    const pad1 = trackNode(c.createOscillator());
    pad1.type = "sine";
    pad1.frequency.value = 146.83; // D3
    const pad2 = trackNode(c.createOscillator());
    pad2.type = "sine";
    pad2.frequency.value = 220.0; // A3
    const pg = trackNode(c.createGain());
    pg.gain.value = 0.008;
    pad1.connect(pg);
    pad2.connect(pg);
    pg.connect(bus);
    pad1.start(t);
    pad2.start(t);
    stopList.push(pad1, pad2);

    const notes = [440.0, 523.25, 587.33, 659.25];
    let step = 0;
    intervalId = setInterval(() => {
      if (isEffectivelyMuted() || !userAmbienceEnabled || !ctx || ctx.state !== "running") return;
      const f = notes[step % notes.length];
      step++;
      tone(f, 1.05, "sine", 0.01, undefined, 0, 0.07);
    }, 5200);
  } else {
    // Abyss: serene deep oceanic sanctuary warmth + slow pink-noise current
    const drone = trackNode(c.createOscillator());
    drone.type = "sine";
    drone.frequency.value = 65.41; // C2
    const drone2 = trackNode(c.createOscillator());
    drone2.type = "sine";
    drone2.frequency.value = 98.0; // G2
    const dg = trackNode(c.createGain());
    dg.gain.value = 0.011;
    drone.connect(dg);
    drone2.connect(dg);
    dg.connect(bus);
    drone.start(t);
    drone2.start(t);
    stopList.push(drone, drone2);

    const lfo = trackNode(c.createOscillator());
    lfo.frequency.value = 0.07;
    const lfoGain = trackNode(c.createGain());
    lfoGain.gain.value = 0.0045;
    lfo.connect(lfoGain).connect(dg.gain);
    lfo.start(t);
    stopList.push(lfo);

    const src = trackNode(c.createBufferSource());
    src.buffer = getSharedPinkNoise(c);
    src.loop = true;
    const f = trackNode(c.createBiquadFilter());
    f.type = "lowpass";
    f.frequency.value = 180;
    f.Q.value = 0.5;
    const ng = trackNode(c.createGain());
    ng.gain.value = 0.014;
    src.connect(f).connect(ng).connect(bus);
    src.start(t);
    stopList.push(src);
  }

  return () => {
    if (intervalId !== null) clearInterval(intervalId);
    for (const s of stopList) {
      try {
        s.stop();
      } catch {
        /* ignore */
      }
    }
    for (const n of nodes) safeDisconnect(n);
  };
}

/** Start biome-adaptive ambient bed once after user gesture. */
export function startAmbience(biome?: AmbienceBiome) {
  if (biome) currentBiome = biome;
  if (isAudioSuspendedBySystem()) return;
  const c = ac();
  if (!c) return;
  if (ambienceOn) return;
  ambienceOn = true;

  ambienceGain = c.createGain();
  ambienceGain.gain.value = !isEffectivelyMuted() && userAmbienceEnabled ? 1 : 0;
  ambienceGain.connect(outNode(c));

  const stopBiome = buildBiomeAmbience(c, ambienceGain, currentBiome);
  const bus = ambienceGain;
  ambienceCleanup = () => {
    stopBiome();
    safeDisconnect(bus);
  };
}

/** Switch ambient soundscape smoothly when moving to a new chapter biome. */
export function setAmbienceBiome(biome: AmbienceBiome) {
  if (biome === currentBiome) return;
  currentBiome = biome;
  if (!ambienceOn || !ctx || isAudioSuspendedBySystem()) return;
  ambienceCleanup?.();
  ambienceCleanup = null;
  ambienceOn = false;
  ambienceGain = null;
  startAmbience(biome);
}

/** Clean up all active audio nodes and close AudioContext on teardown. */
export function disposeAudio() {
  stopPourStream();
  ambienceCleanup?.();
  ambienceCleanup = null;
  ambienceOn = false;
  ambienceGain = null;
  sharedPinkNoise = null;
  safeDisconnect(warmFilter);
  warmFilter = null;
  safeDisconnect(masterBus);
  masterBus = null;
  if (ctx) {
    const closing = ctx;
    ctx = null;
    if (closing.state !== "closed") {
      void closing.close().catch(() => {
        /* ignore */
      });
    }
  }
}

/** Test-only reset helper. */
export function _resetAudioForTests() {
  userMuted = false;
  userAmbienceEnabled = true;
  platformAudioEnabled = true;
  visibilityHidden = false;
  adAudioPaused = false;
  ambienceOn = false;
  currentBiome = "meadow";
}
