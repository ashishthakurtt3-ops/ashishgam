let ctx: AudioContext | null = null;
let muted = false;
let ambienceOn = false;
let ambienceEnabled = true;
let ambienceGain: GainNode | null = null;
let streamNodes: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

export function setAudioMuted(m: boolean) {
  muted = m;
  if (m && streamNodes) stopPourStream();
}

/** Music/ambience toggle — independent of SFX mute. */
export function setAmbienceEnabled(on: boolean) {
  ambienceEnabled = on;
  if (ambienceGain && ctx) {
    const t = ctx.currentTime;
    ambienceGain.gain.cancelScheduledValues(t);
    ambienceGain.gain.setValueAtTime(ambienceGain.gain.value, t);
    ambienceGain.gain.linearRampToValueAtTime(on ? 1 : 0, t + 0.4);
  }
}

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    try {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function env(g: GainNode, t0: number, attack: number, peak: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType,
  peak: number,
  slideTo?: number,
  when = 0,
) {
  const c = ac();
  if (!c || muted) return;
  const t = c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  env(g, t, 0.008, peak, dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.08);
}

function noiseBurst(dur: number, peak: number, freq: number, q = 1, when = 0, type: BiquadFilterType = "lowpass") {
  const c = ac();
  if (!c || muted) return;
  const t = c.currentTime + when;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.35), t + dur);
  f.Q.value = q;
  const g = c.createGain();
  env(g, t, 0.006, peak, dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

function noiseLoop(): AudioBuffer {
  const c = ac()!;
  const len = Math.floor(c.sampleRate * 1.2);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

let sharedNoise: AudioBuffer | null = null;

export const sfx = {
  ui() {
    tone(660, 0.06, "triangle", 0.07, 900);
    tone(1320, 0.05, "sine", 0.03, 1600, 0.015);
  },
  lift() {
    tone(440, 0.09, "sine", 0.1, 700);
    tone(880, 0.07, "triangle", 0.045, 1250, 0.02);
    noiseBurst(0.05, 0.03, 2400, 1, 0, "highpass");
  },
  drop() {
    tone(400, 0.09, "sine", 0.08, 280);
  },
  pourStart() {
    const c = ac();
    if (!c || muted) return;
    if (!sharedNoise) sharedNoise = noiseLoop();
    const src = c.createBufferSource();
    src.buffer = sharedNoise;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 820;
    f.Q.value = 0.8;
    const g = c.createGain();
    const t = c.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.08);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
    streamNodes = { src, gain: g };
  },
  glug(fill = 0, step = 0) {
    // pitch drops as the receiving bottle fills — classic pouring feel
    const base = 230 - fill * 110 - Math.min(step, 5) * 10;
    tone(base, 0.12, "sine", 0.16, base * 0.5);
    tone(base * 1.5, 0.08, "triangle", 0.05, base * 0.8, 0.01);
    noiseBurst(0.09, 0.05, 500 + (1 - fill) * 300, 2.4);
  },
  splash() {
    noiseBurst(0.11, 0.05, 1200, 1.4);
  },
  bubble() {
    tone(900, 0.06, "sine", 0.05, 1500);
    tone(1400, 0.05, "sine", 0.035, 2000, 0.03);
  },
  invalid() {
    tone(150, 0.14, "square", 0.07, 92);
    tone(95, 0.2, "sawtooth", 0.05, 58, 0.035);
  },
  locked() {
    tone(118, 0.22, "sawtooth", 0.085, 66);
    tone(176, 0.1, "square", 0.05, 132, 0.02);
    noiseBurst(0.18, 0.045, 320, 2);
  },
  coin() {
    tone(988, 0.09, "square", 0.055);
    tone(1319, 0.16, "square", 0.055, undefined, 0.07);
  },
  star(i = 0) {
    const f = [660, 830, 1046][Math.min(i, 2)];
    tone(f, 0.22, "triangle", 0.12, f * 1.02);
    tone(f * 2, 0.18, "sine", 0.05, undefined, 0.02);
    noiseBurst(0.14, 0.03, 4200, 0.8, 0, "highpass");
  },
  powerup() {
    tone(392, 0.1, "triangle", 0.1, 523);
    tone(659, 0.14, "triangle", 0.1, 784, 0.08);
    noiseBurst(0.2, 0.04, 1800, 1, 0.02, "highpass");
  },
  win() {
    const seq = [523, 659, 784, 1047, 1319, 1568];
    seq.forEach((f, k) => tone(f, 0.3, "triangle", 0.12, f * 1.01, k * 0.1));
    seq.forEach((f, k) => tone(f / 2, 0.34, "sine", 0.06, undefined, k * 0.1));
    noiseBurst(0.7, 0.035, 3600, 0.6, 0.15, "highpass");
  },
};

export function stopPourStream() {
  if (!streamNodes || !ctx) {
    streamNodes = null;
    return;
  }
  const t = ctx.currentTime;
  try {
    streamNodes.gain.gain.cancelScheduledValues(t);
    streamNodes.gain.gain.setValueAtTime(Math.max(0.0001, streamNodes.gain.gain.value), t);
    streamNodes.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    streamNodes.src.stop(t + 0.16);
  } catch {
    /* ignore */
  }
  streamNodes = null;
}

/** Very quiet underwater bed — started once after a user gesture. */
export function startAmbience() {
  const c = ac();
  if (!c || ambienceOn) return;
  ambienceOn = true;
  const t = c.currentTime;

  ambienceGain = c.createGain();
  // respect a music-OFF choice made before the first user gesture
  ambienceGain.gain.value = ambienceEnabled ? 1 : 0;
  ambienceGain.connect(c.destination);
  const bus = ambienceGain;

  const drone = c.createOscillator();
  drone.type = "sine";
  drone.frequency.value = 55;
  const drone2 = c.createOscillator();
  drone2.type = "sine";
  drone2.frequency.value = 82.5;
  const dg = c.createGain();
  dg.gain.value = 0.016;
  drone.connect(dg);
  drone2.connect(dg);
  dg.connect(bus);
  drone.start(t);
  drone2.start(t);

  const lfo = c.createOscillator();
  lfo.frequency.value = 0.08;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 0.008;
  lfo.connect(lfoGain).connect(dg.gain);
  lfo.start(t);

  if (!sharedNoise) sharedNoise = noiseLoop();
  const src = c.createBufferSource();
  src.buffer = sharedNoise;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 240;
  f.Q.value = 0.4;
  const ng = c.createGain();
  ng.gain.value = 0.011;
  src.connect(f).connect(ng).connect(bus);
  src.start(t);

  const lfo2 = c.createOscillator();
  lfo2.frequency.value = 0.05;
  const lfo2Gain = c.createGain();
  lfo2Gain.gain.value = 2600;
  const mG = c.createGain();
  mG.gain.value = 0.004;
  lfo2.connect(lfo2Gain).connect(mG.gain);
  mG.connect(ng.gain);
  lfo2.start(t);
}
