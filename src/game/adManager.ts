/**
 * Centralized AdManager — the ONLY place ad logic lives.
 *
 * Monetization model: 100% rewarded, 100% player-initiated.
 * Exactly three ad events exist in the entire game:
 *   showRewardedHint()         → reveal the optimal next pour
 *   showRewardedExtraBottle()  → +1 temporary empty bottle
 *   showRewardedSkip()         → skip the current level (no stars awarded)
 *
 * There are NO interstitials, banners, native, app-open or automatic ads.
 *
 * ── SDK SEAM (store builds) ─────────────────────────────────────────────
 * 1. Set AD_ENV to "production" and fill AD_UNITS with real unit IDs.
 * 2. In `beginRewarded`, load/show your mediation SDK's rewarded format
 *    (AdMob / AppLovin MAX / Unity LevelPlay) instead of returning a
 *    simulated session, and call `settleRewarded(token, sdkConfirmedReward)`
 *    from the SDK's onUserEarnedReward / onAdDismissed callbacks.
 * The rest of the game only consumes AdOutcome, so no gameplay code
 * changes when real units are wired in.
 *
 * Reward security: each ad session gets a one-shot token. `settleRewarded`
 * can grant at most ONE reward per session — duplicate SDK callbacks are
 * ignored. Rewards are granted only on verified completion, never on
 * request, load, show or dismiss.
 * ────────────────────────────────────────────────────────────────────────
 */

import { track } from "./analytics";

export type RewardKind = "hint" | "bottle" | "skip";
export type AdOutcome = "rewarded" | "cancelled" | "unavailable";

/** "test" = clearly-labelled simulated units (this dev build).
 *  "production" without a wired SDK = ads report unavailable (never fake). */
export const AD_ENV: "test" | "production" = "test";

export const AD_UNITS: Record<RewardKind, string> = {
  hint: "ca-app-pub-0000000000000000/1111111111",
  bottle: "ca-app-pub-0000000000000000/2222222222",
  skip: "ca-app-pub-0000000000000000/3333333333",
};

export interface AdSession {
  kind: RewardKind;
  token: number;
  brandIndex: number;
  personalized: boolean;
}

interface Pending extends AdSession {
  settled: boolean;
}

let pending: Pending | null = null;
let tokenCounter = 0;

export const REWARDED_SECONDS = 5;

export interface FakeBrand {
  name: string;
  tag: string;
  cta: string;
  bg: string;
  fg: string;
  icon: "gem" | "rocket" | "juice" | "puzzle" | "city";
}

/** Clearly-fictional advertisers for the dev-build test units. */
export const FAKE_ADS: FakeBrand[] = [
  { name: "Gem Blast Saga", tag: "Match gems. Blast boards. No wifi needed!", cta: "Install free", bg: "linear-gradient(160deg, #ff8a5c 0%, #e64980 100%)", fg: "#fff4ee", icon: "gem" },
  { name: "Rocket Rumble", tag: "Build your rocket. Race the galaxy.", cta: "Play now", bg: "linear-gradient(160deg, #4d8dff 0%, #12306b 100%)", fg: "#eef4ff", icon: "rocket" },
  { name: "Juice Factory", tag: "Squeeze, blend and serve — tycoon time!", cta: "Get it free", bg: "linear-gradient(160deg, #a4e63d 0%, #2f8f4e 100%)", fg: "#f2ffe9", icon: "juice" },
  { name: "Sudoku Zen Garden", tag: "Calm puzzles among the koi ponds.", cta: "Try it", bg: "linear-gradient(160deg, #ffd23f 0%, #c96f1f 100%)", fg: "#fff8e8", icon: "puzzle" },
  { name: "Mega Merge City", tag: "Merge blocks. Grow a skyline.", cta: "Install free", bg: "linear-gradient(160deg, #35d6e6 0%, #0d5c74 100%)", fg: "#ecfbff", icon: "city" },
];

/**
 * Begin a player-initiated rewarded session.
 * Returns a session (open the rewarded UI) or "unavailable".
 */
export function beginRewarded(kind: RewardKind, consentPersonalized: boolean): AdSession | "unavailable" {
  if (AD_ENV === "production") {
    // Production path: the SDK seam above replaces this. Without a wired
    // SDK we must NEVER fake a reward — report unavailable instead.
    track(`ad_unavailable`, { kind });
    return "unavailable";
  }
  // A previous session that was never settled is abandoned, not rewarded.
  if (pending && !pending.settled) {
    track(`ad_abandoned`, { kind: pending.kind });
  }
  const session: Pending = {
    kind,
    token: ++tokenCounter,
    brandIndex: Math.floor(Math.random() * FAKE_ADS.length),
    personalized: consentPersonalized,
    settled: false,
  };
  pending = session;
  track(`${kindLabel(kind)}_requested`, {});
  return session;
}

/**
 * Settle the session. `completed` must come from the SDK's verified
 * reward callback (or, in test mode, from the full countdown + claim).
 * One-shot: duplicate callbacks cannot grant a second reward.
 */
export function settleRewarded(token: number, completed: boolean): AdOutcome {
  if (!pending || pending.token !== token || pending.settled) {
    return "cancelled";
  }
  pending.settled = true;
  const kind = pending.kind;
  const outcome: AdOutcome = completed ? "rewarded" : "cancelled";
  track(`${kindLabel(kind)}_ad_${completed ? "completed" : "cancelled"}`, {});
  pending = null;
  return outcome;
}

export function currentPending(): Pending | null {
  return pending && !pending.settled ? pending : null;
}

function kindLabel(kind: RewardKind): string {
  return kind === "bottle" ? "extra_bottle" : kind;
}

export { kindLabel };
