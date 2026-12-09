/**
 * Safe wrapper around the official Playgama Bridge SDK (`window.bridge`).
 *
 * - Initializes `window.bridge.initialize()` with a non-blocking fallback when
 *   running locally outside Playgama / YouTube Playables.
 * - Sends `game_ready` exactly once when the game is ready for interaction.
 * - Exposes typed helpers for storage (strictly < 500 KiB), rewarded &
 *   interstitial ads, platform audio state, and visibility state.
 */

export type BridgeVisibilityState = "visible" | "hidden";
export type BridgeRewardedState = "loading" | "opened" | "closed" | "rewarded" | "failed";
export type BridgeInterstitialState = "loading" | "opened" | "closed" | "failed";

export interface PlaygamaBridgePlatform {
  id?: string;
  language?: string;
  isAudioEnabled?: boolean;
  sendMessage: (message: string) => Promise<void> | void;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  off?: (event: string, listener: (...args: unknown[]) => void) => void;
}

export interface PlaygamaBridgeGame {
  visibilityState?: string;
  on?: (event: string, listener: (state: string) => void) => void;
  off?: (event: string, listener: (state: string) => void) => void;
}

export interface PlaygamaBridgeStorage {
  defaultType?: string;
  isSupported?: (storageType: string) => boolean;
  isAvailable?: (storageType: string) => boolean;
  get: (keys: string | string[], storageType?: string) => Promise<unknown>;
  set: (key: string | string[], value: unknown, storageType?: string) => Promise<void> | void;
  delete?: (key: string | string[], storageType?: string) => Promise<void> | void;
}

export interface PlaygamaBridgeAdvertisement {
  isRewardedSupported?: boolean;
  isInterstitialSupported?: boolean;
  minimumDelayBetweenInterstitial?: number;
  rewardedState?: string;
  interstitialState?: string;
  showRewarded: (placement?: string) => void;
  showInterstitial: (placement?: string) => void;
  on?: (event: string, listener: (state: string) => void) => void;
  off?: (event: string, listener: (state: string) => void) => void;
}

export interface PlaygamaBridge {
  initialize: () => Promise<void>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  off?: (event: string, listener: (...args: unknown[]) => void) => void;
  platform?: PlaygamaBridgePlatform;
  game?: PlaygamaBridgeGame;
  storage?: PlaygamaBridgeStorage;
  advertisement?: PlaygamaBridgeAdvertisement;
}

declare global {
  interface Window {
    bridge?: PlaygamaBridge;
  }
}

export const MAX_BRIDGE_STORAGE_BYTES = 500 * 1024; // 500 KiB hard ceiling

let initPromise: Promise<boolean> | null = null;
let bridgeReady = false;
let gameReadySent = false;
let platformAudioEnabled = true;
let gameHidden = false;
let listenersBound = false;

const visibilityListeners = new Set<(hidden: boolean) => void>();
const audioListeners = new Set<(enabled: boolean) => void>();
const rewardedListeners = new Set<(state: BridgeRewardedState) => void>();
const interstitialListeners = new Set<(state: BridgeInterstitialState) => void>();

function getRawBridge(): PlaygamaBridge | null {
  if (typeof window === "undefined") return null;
  return window.bridge ?? null;
}

export function utf8ByteLength(str: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(str).byteLength;
  }
  // Fallback UTF-8 byte length calculation
  let bytes = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i++;
    } else bytes += 3;
  }
  return bytes;
}

function bindBridgeEvents(bridge: PlaygamaBridge) {
  if (listenersBound) return;
  listenersBound = true;

  if (typeof bridge.platform?.isAudioEnabled === "boolean") {
    platformAudioEnabled = bridge.platform.isAudioEnabled;
  }
  if (typeof bridge.game?.visibilityState === "string") {
    gameHidden = bridge.game.visibilityState === "hidden";
  }

  try {
    bridge.game?.on?.("visibility_state_changed", (state: string) => {
      const hidden = state === "hidden";
      if (hidden !== gameHidden) {
        gameHidden = hidden;
        visibilityListeners.forEach((cb) => {
          try {
            cb(hidden);
          } catch {
            /* isolate listener errors */
          }
        });
      }
    });
  } catch {
    /* ignore */
  }

  try {
    bridge.platform?.on?.("audio_state_changed", (isEnabled: unknown) => {
      const enabled = Boolean(isEnabled);
      if (enabled !== platformAudioEnabled) {
        platformAudioEnabled = enabled;
        audioListeners.forEach((cb) => {
          try {
            cb(enabled);
          } catch {
            /* isolate listener errors */
          }
        });
      }
    });
  } catch {
    /* ignore */
  }

  try {
    bridge.advertisement?.on?.("rewarded_state_changed", (state: string) => {
      const s = state as BridgeRewardedState;
      rewardedListeners.forEach((cb) => {
        try {
          cb(s);
        } catch {
          /* isolate listener errors */
        }
      });
    });
  } catch {
    /* ignore */
  }

  try {
    bridge.advertisement?.on?.("interstitial_state_changed", (state: string) => {
      const s = state as BridgeInterstitialState;
      interstitialListeners.forEach((cb) => {
        try {
          cb(s);
        } catch {
          /* isolate listener errors */
        }
      });
    });
  } catch {
    /* ignore */
  }
}

/**
 * Initialize Playgama Bridge safely on boot.
 * Resolves `true` when running inside Playgama Bridge, `false` when running
 * standalone in a local browser (or if initialization fails/times out).
 */
export function initPlaygamaBridge(timeoutMs = 2500): Promise<boolean> {
  if (initPromise) return initPromise;

  const bridge = getRawBridge();
  if (!bridge || typeof bridge.initialize !== "function") {
    bridgeReady = false;
    initPromise = Promise.resolve(false);
    return initPromise;
  }

  initPromise = new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      bridgeReady = ok;
      if (ok) {
        bindBridgeEvents(bridge);
      }
      resolve(ok);
    };

    const timer =
      typeof setTimeout !== "undefined"
        ? setTimeout(() => {
            finish(false);
          }, timeoutMs)
        : null;

    Promise.resolve(bridge.initialize())
      .then(() => {
        if (timer !== null) clearTimeout(timer);
        finish(true);
      })
      .catch(() => {
        if (timer !== null) clearTimeout(timer);
        finish(false);
      });
  });

  return initPromise;
}

/** Signal to Playgama / YouTube Playables that the game is ready for interaction. */
export function sendGameReady(): boolean {
  if (gameReadySent) return false;
  const bridge = getRawBridge();
  if (!bridgeReady || !bridge?.platform?.sendMessage) {
    gameReadySent = true;
    return false;
  }
  gameReadySent = true;
  try {
    const res = bridge.platform.sendMessage("game_ready");
    if (res && typeof (res as Promise<void>).catch === "function") {
      void (res as Promise<void>).catch(() => {
        /* ignore */
      });
    }
    return true;
  } catch {
    return false;
  }
}

export function hasBridgeEnvironment(): boolean {
  return bridgeReady || getRawBridge() !== null;
}

export function isBridgeActive(): boolean {
  return bridgeReady && getRawBridge() !== null;
}

export function isPlatformAudioEnabled(): boolean {
  return platformAudioEnabled;
}

export function isGameHidden(): boolean {
  return gameHidden;
}

export function isRewardedSupported(): boolean {
  const bridge = getRawBridge();
  return Boolean(bridgeReady && bridge?.advertisement?.isRewardedSupported);
}

export function isMockBridgePlatform(): boolean {
  const bridge = getRawBridge();
  return Boolean(bridgeReady && bridge?.platform?.id === "mock");
}

/**
 * Returns `true` ONLY when a real Playgama/YouTube host Bridge is loaded and
 * explicitly reports `advertisement.isRewardedSupported === false`.
 * Returns `false` in local/standalone or mock-platform previews.
 */
export function isRewardedExplicitlyUnsupported(): boolean {
  const bridge = getRawBridge();
  if (!bridgeReady || !bridge) return false;
  if (bridge.platform?.id === "mock") return false;
  return bridge.advertisement?.isRewardedSupported === false;
}

export function isInterstitialSupported(): boolean {
  const bridge = getRawBridge();
  return Boolean(bridgeReady && bridge?.advertisement?.isInterstitialSupported);
}

export function getMinimumDelayBetweenInterstitial(): number {
  const bridge = getRawBridge();
  const val = bridge?.advertisement?.minimumDelayBetweenInterstitial;
  return typeof val === "number" && Number.isFinite(val) && val >= 0 ? val : 60;
}

export function onBridgeVisibilityChange(cb: (hidden: boolean) => void): () => void {
  visibilityListeners.add(cb);
  return () => {
    visibilityListeners.delete(cb);
  };
}

export function onBridgeAudioChange(cb: (enabled: boolean) => void): () => void {
  audioListeners.add(cb);
  return () => {
    audioListeners.delete(cb);
  };
}

export function onRewardedStateChanged(cb: (state: BridgeRewardedState) => void): () => void {
  rewardedListeners.add(cb);
  return () => {
    rewardedListeners.delete(cb);
  };
}

export function onInterstitialStateChanged(cb: (state: BridgeInterstitialState) => void): () => void {
  interstitialListeners.add(cb);
  return () => {
    interstitialListeners.delete(cb);
  };
}

export function triggerBridgeRewarded(): boolean {
  const bridge = getRawBridge();
  if (!bridgeReady || !bridge?.advertisement?.isRewardedSupported) return false;
  try {
    bridge.advertisement.showRewarded();
    return true;
  } catch {
    return false;
  }
}

export function triggerBridgeInterstitial(): boolean {
  const bridge = getRawBridge();
  if (!bridgeReady || !bridge?.advertisement?.isInterstitialSupported) return false;
  try {
    bridge.advertisement.showInterstitial();
    return true;
  } catch {
    return false;
  }
}

export async function bridgeStorageGet(key: string): Promise<string | null> {
  const bridge = getRawBridge();
  if (!bridgeReady || !bridge?.storage?.get) return null;
  try {
    const result = await bridge.storage.get([key]);
    const raw = Array.isArray(result) ? result[0] : result;
    if (raw === null || raw === undefined) return null;
    return typeof raw === "string" ? raw : JSON.stringify(raw);
  } catch {
    return null;
  }
}

export async function bridgeStorageSet(key: string, serialized: string): Promise<boolean> {
  const bridge = getRawBridge();
  if (!bridgeReady || !bridge?.storage?.set) return false;
  if (utf8ByteLength(serialized) >= MAX_BRIDGE_STORAGE_BYTES) {
    return false;
  }
  try {
    await Promise.resolve(bridge.storage.set(key, serialized));
    return true;
  } catch {
    return false;
  }
}

/** Test-only reset helper so unit tests can run isolated bridge scenarios. */
export function _resetBridgeForTests() {
  initPromise = null;
  bridgeReady = false;
  gameReadySent = false;
  platformAudioEnabled = true;
  gameHidden = false;
  listenersBound = false;
  visibilityListeners.clear();
  audioListeners.clear();
  rewardedListeners.clear();
  interstitialListeners.clear();
}
