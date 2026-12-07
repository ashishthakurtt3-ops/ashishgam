/**
 * Centralized AdManager powered exclusively by the official Playgama Bridge SDK.
 *
 * - Rewarded ads (`showRewardedAd`):
 *     * Pauses/mutes audio on `'opened'`
 *     * Grants the reward ONLY on `'rewarded'` (strictly one-shot per session)
 *     * Resumes audio on `'closed'` or `'failed'`
 * - Interstitial ads (`maybeShowInterstitial`):
 *     * Respects `isInterstitialSupported` and `minimumDelayBetweenInterstitial`
 *     * Pauses/mutes audio on `'opened'` and resumes on `'closed'` or `'failed'`
 * - No mock/simulated ad modals or fake countdowns exist.
 */

import { track } from "./analytics";
import { setAdAudioPaused } from "./audio";
import {
  getMinimumDelayBetweenInterstitial,
  isInterstitialSupported,
  isRewardedExplicitlyUnsupported,
  isRewardedSupported,
  onInterstitialStateChanged,
  onRewardedStateChanged,
  triggerBridgeInterstitial,
  triggerBridgeRewarded,
  type BridgeInterstitialState,
  type BridgeRewardedState,
} from "../utils/playgamaBridge";

export type RewardKind = "hint" | "bottle" | "skip";
export type AdOutcome = "rewarded" | "cancelled" | "unavailable";

export const INTERSTITIAL_VICTORY_CADENCE = 3;

export interface RewardedCallbacks {
  /** Fired immediately when an ad request starts (`true`) and when it settles on `'closed'`/`'failed'` (`false`). */
  onShowingChange?: (showing: boolean) => void;
  /** Fired on `'opened'` (`true`) to pause gameplay timers & audio, and on `'closed'`/`'failed'` (`false`) to resume. */
  onPauseChange?: (paused: boolean) => void;
  /** Fired strictly once when the SDK emits `'rewarded'`. Never called on `'closed'`/`'failed'` alone. */
  onReward?: () => void;
}

export interface InterstitialCallbacks {
  onShowingChange?: (showing: boolean) => void;
  onPauseChange?: (paused: boolean) => void;
}

let activeAd = false;
let lastInterstitialAt = 0;
let victoryCount = 0;

export function isRewardedAvailable(): boolean {
  return isRewardedSupported();
}

export function isRewardedDisabledByHost(): boolean {
  return isRewardedExplicitlyUnsupported();
}

export function isInterstitialAvailable(): boolean {
  return isInterstitialSupported();
}

export function isAdInProgress(): boolean {
  return activeAd;
}

export function getVictoryCount(): number {
  return victoryCount;
}

/**
 * Show a Playgama Bridge rewarded ad.
 *
 * - Immediately locks `activeAd = true` and notifies `onShowingChange(true)` so
 *   concurrent ad requests cannot be triggered while in flight.
 * - On `'opened'`: mutes/pauses audio & notifies `onPauseChange(true)`
 * - On `'rewarded'`: invokes `onReward()` once (strictly one-shot)
 * - On `'closed'` / `'failed'`: unlocks `activeAd = false`, restores audio (only if
 *   host audio is enabled), notifies `onPauseChange(false)` & `onShowingChange(false)`,
 *   and resolves `'rewarded'`, `'cancelled'`, or `'unavailable'`.
 */
export function showRewardedAd(
  kind: RewardKind,
  callbacks: RewardedCallbacks = {},
): Promise<AdOutcome> {
  if (activeAd || !isRewardedSupported()) {
    track("ad_unavailable", { kind });
    return Promise.resolve("unavailable");
  }

  activeAd = true;
  callbacks.onShowingChange?.(true);
  track(`${kindLabel(kind)}_requested`, {});

  return new Promise<AdOutcome>((resolve) => {
    let rewardGranted = false;
    let settled = false;

    const cleanup = (outcome: AdOutcome) => {
      if (settled) return;
      settled = true;
      unsub();
      activeAd = false;
      setAdAudioPaused(false);
      callbacks.onPauseChange?.(false);
      callbacks.onShowingChange?.(false);
      track(`${kindLabel(kind)}_ad_${outcome}`, {});
      resolve(outcome);
    };

    const unsub = onRewardedStateChanged((state: BridgeRewardedState) => {
      if (state === "opened") {
        setAdAudioPaused(true);
        callbacks.onPauseChange?.(true);
      } else if (state === "rewarded") {
        if (!rewardGranted) {
          rewardGranted = true;
          try {
            callbacks.onReward?.();
          } catch {
            /* isolate reward handler error */
          }
        }
      } else if (state === "closed") {
        cleanup(rewardGranted ? "rewarded" : "cancelled");
      } else if (state === "failed") {
        cleanup(rewardGranted ? "rewarded" : "unavailable");
      }
    });

    const started = triggerBridgeRewarded();
    if (!started) {
      cleanup("unavailable");
    }
  });
}

/**
 * Show a Playgama Bridge interstitial ad when supported and when
 * `minimumDelayBetweenInterstitial` seconds have elapsed since the last one.
 */
export function maybeShowInterstitial(
  callbacks: InterstitialCallbacks = {},
  nowMs = Date.now(),
): Promise<boolean> {
  if (activeAd || !isInterstitialSupported()) {
    return Promise.resolve(false);
  }

  const minDelayMs = getMinimumDelayBetweenInterstitial() * 1000;
  if (minDelayMs > 0 && lastInterstitialAt > 0 && nowMs - lastInterstitialAt < minDelayMs) {
    return Promise.resolve(false);
  }

  activeAd = true;
  callbacks.onShowingChange?.(true);

  return new Promise<boolean>((resolve) => {
    let settled = false;

    const cleanup = (shown: boolean) => {
      if (settled) return;
      settled = true;
      unsub();
      activeAd = false;
      setAdAudioPaused(false);
      callbacks.onPauseChange?.(false);
      callbacks.onShowingChange?.(false);
      if (shown) {
        lastInterstitialAt = nowMs;
      }
      resolve(shown);
    };

    const unsub = onInterstitialStateChanged((state: BridgeInterstitialState) => {
      if (state === "opened") {
        setAdAudioPaused(true);
        callbacks.onPauseChange?.(true);
      } else if (state === "closed") {
        cleanup(true);
      } else if (state === "failed") {
        cleanup(false);
      }
    });

    const started = triggerBridgeInterstitial();
    if (!started) {
      cleanup(false);
    }
  });
}

/**
 * Between-level interstitial helper: calls `showInterstitial()` every 3rd level
 * victory (only when `isInterstitialSupported` is `true` and delay allows).
 * Pauses timers & mutes audio on `'opened'` and resumes cleanly on `'closed'`/`'failed'`.
 */
export function maybeShowVictoryInterstitial(
  callbacks: InterstitialCallbacks = {},
  nowMs = Date.now(),
): Promise<boolean> {
  victoryCount += 1;
  if (victoryCount % INTERSTITIAL_VICTORY_CADENCE !== 0) {
    return Promise.resolve(false);
  }
  return maybeShowInterstitial(callbacks, nowMs);
}

export function kindLabel(kind: RewardKind): string {
  return kind === "bottle" ? "extra_bottle" : kind;
}

/** Test-only reset helper. */
export function _resetAdManagerForTests() {
  activeAd = false;
  lastInterstitialAt = 0;
  victoryCount = 0;
}
