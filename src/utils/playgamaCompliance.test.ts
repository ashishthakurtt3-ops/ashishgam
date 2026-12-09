import test from "node:test";
import assert from "node:assert/strict";
import {
  _resetBridgeForTests,
  initPlaygamaBridge,
  isBridgeActive,
  isGameHidden,
  isInterstitialSupported,
  isPlatformAudioEnabled,
  isRewardedSupported,
  MAX_BRIDGE_STORAGE_BYTES,
  onBridgeAudioChange,
  onBridgeVisibilityChange,
  sendGameReady,
  utf8ByteLength,
  type PlaygamaBridge,
} from "./playgamaBridge";
import {
  _resetSaveCacheForTests,
  AD_UNDO_REFILL,
  defaultCosmetics,
  defaultDaily,
  defaultPowerups,
  defaultSettings,
  defaultStats,
  flushAll,
  FREE_UNDOS_PER_LEVEL,
  hydrateSaves,
  loadProgress,
  SAVE_KEY,
  saveProgress,
  serializeSaveBundle,
} from "../game/saveManager";
import {
  _resetAdManagerForTests,
  advanceSkipAdProgress,
  computeUndoButtonState,
  isAdInProgress,
  isRewardedAvailable,
  isRewardedDisabledByHost,
  isRewardedLocalPreview,
  maybeShowInterstitial,
  maybeShowVictoryInterstitial,
  resolveUndoAfterAdReward,
  showRewardedAd,
  SKIP_ADS_REQUIRED,
} from "../game/adManager";
import { computeHint } from "../game/hintManager";
import {
  _resetAudioForTests,
  BIOME_AMBIENCE_SPECS,
  isEffectivelyMuted,
  isHostAudioMuted,
  setAmbienceEnabled,
  setAudioMuted,
  setPlatformAudioEnabled,
  setVisibilityAudioPaused,
  sfx,
} from "../game/audio";
import {
  computePlayfieldMetrics,
  computeStageScale,
  computeStartScreenMetrics,
  GAMEPLAY_DOCK_HEIGHT_PX,
  LOGICAL_STAGE_HEIGHT,
  LOGICAL_STAGE_WIDTH,
  rowsForBottleCount,
  TOP_SAFE_CLEARANCE_PX,
} from "./viewportLayout";
import { DAILY_THEME, THEMES } from "../game/themes";
import { resolveBottleTap } from "../game/tapLogic";
import {
  BOTTLE_SHAPES,
  chapterStars,
  computePlayerSummary,
  isCosmeticUnlocked,
  totalStarsEarned,
} from "../game/cosmetics";
import {
  applyDailyFirstClearReward,
  buildCurrentMonthCalendar,
  buildDailyShareText,
  DAILY_FIRST_CLEAR_REWARD,
  dateDiffDays,
} from "../game/dailyManager";
import { generateLevelDef } from "../game/levelGenerator";
import { solveDeal } from "../game/solver";
import {
  careerClearRewardForLevel,
  formatMilestoneReward,
  milestoneForLevel,
  tierForLevel,
} from "../game/difficulty";

type Listener = (...args: unknown[]) => void;

function createMockBridge(opts?: {
  platformId?: string;
  isAudioEnabled?: boolean;
  visibilityState?: string;
  isRewardedSupported?: boolean;
  isInterstitialSupported?: boolean;
  minimumDelayBetweenInterstitial?: number;
  initialStorage?: Record<string, string>;
}) {
  const storageData: Record<string, string> = { ...(opts?.initialStorage ?? {}) };
  const sentMessages: string[] = [];
  const platformListeners = new Map<string, Listener[]>();
  const gameListeners = new Map<string, Listener[]>();
  const adListeners = new Map<string, Listener[]>();
  let rewardedCalls = 0;
  let interstitialCalls = 0;

  const emit = (map: Map<string, Listener[]>, event: string, ...args: unknown[]) => {
    for (const cb of map.get(event) ?? []) cb(...args);
  };

  const bridge: PlaygamaBridge = {
    initialize: async () => {},
    platform: {
      id: opts?.platformId ?? "youtube",
      language: "en",
      isAudioEnabled: opts?.isAudioEnabled ?? true,
      sendMessage: (msg: string) => {
        sentMessages.push(msg);
      },
      on: (event, cb) => {
        const list = platformListeners.get(event) ?? [];
        list.push(cb);
        platformListeners.set(event, list);
      },
    },
    game: {
      visibilityState: opts?.visibilityState ?? "visible",
      on: (event, cb) => {
        const list = gameListeners.get(event) ?? [];
        list.push(cb as Listener);
        gameListeners.set(event, list);
      },
    },
    storage: {
      get: async (keys) => {
        const arr = Array.isArray(keys) ? keys : [keys];
        return arr.map((k) => storageData[k] ?? null);
      },
      set: async (key, value) => {
        if (typeof key === "string") {
          storageData[key] = typeof value === "string" ? value : JSON.stringify(value);
        }
      },
    },
    advertisement: {
      isRewardedSupported: opts?.isRewardedSupported ?? true,
      isInterstitialSupported: opts?.isInterstitialSupported ?? true,
      minimumDelayBetweenInterstitial: opts?.minimumDelayBetweenInterstitial ?? 60,
      showRewarded: () => {
        rewardedCalls++;
      },
      showInterstitial: () => {
        interstitialCalls++;
      },
      on: (event, cb) => {
        const list = adListeners.get(event) ?? [];
        list.push(cb as Listener);
        adListeners.set(event, list);
      },
    },
  };

  return {
    bridge,
    storageData,
    sentMessages,
    getRewardedCalls: () => rewardedCalls,
    getInterstitialCalls: () => interstitialCalls,
    emitVisibility: (state: string) => emit(gameListeners, "visibility_state_changed", state),
    emitAudio: (enabled: boolean) => emit(platformListeners, "audio_state_changed", enabled),
    emitRewarded: (state: string) => emit(adListeners, "rewarded_state_changed", state),
    emitInterstitial: (state: string) => emit(adListeners, "interstitial_state_changed", state),
  };
}

function installGlobalWindow(bridge?: PlaygamaBridge) {
  const localMap = new Map<string, string>();
  let localWrites = 0;
  let localReads = 0;
  const g = globalThis as unknown as { window?: unknown; localStorage?: unknown };
  g.window = bridge ? { bridge } : {};
  g.localStorage = {
    getItem: (k: string) => {
      localReads++;
      return localMap.get(k) ?? null;
    },
    setItem: (k: string, v: string) => {
      localWrites++;
      localMap.set(k, v);
    },
    removeItem: (k: string) => {
      localMap.delete(k);
    },
  };
  return {
    localMap,
    getLocalReads: () => localReads,
    getLocalWrites: () => localWrites,
  };
}

test("standalone fallback when window.bridge is unavailable", async () => {
  _resetBridgeForTests();
  _resetSaveCacheForTests();
  _resetAdManagerForTests();
  _resetAudioForTests();
  installGlobalWindow(undefined);

  const ok = await initPlaygamaBridge();
  assert.equal(ok, false);
  assert.equal(isBridgeActive(), false);
  assert.equal(isRewardedSupported(), false);
  assert.equal(isRewardedAvailable(), false);
  assert.equal(isInterstitialSupported(), false);
  assert.equal(sendGameReady(), false);
});

test("bridge initialization sends game_ready once and syncs initial audio/visibility", async () => {
  _resetBridgeForTests();
  _resetAudioForTests();
  const mock = createMockBridge({ isAudioEnabled: false, visibilityState: "visible" });
  installGlobalWindow(mock.bridge);

  const ok = await initPlaygamaBridge();
  assert.equal(ok, true);
  assert.equal(isBridgeActive(), true);
  assert.equal(isPlatformAudioEnabled(), false);
  assert.equal(isGameHidden(), false);

  assert.equal(sendGameReady(), true);
  assert.equal(sendGameReady(), false); // strictly once
  assert.deepEqual(mock.sentMessages, ["game_ready"]);

  let visEvents: boolean[] = [];
  let audioEvents: boolean[] = [];
  const u1 = onBridgeVisibilityChange((h) => visEvents.push(h));
  const u2 = onBridgeAudioChange((e) => audioEvents.push(e));
  mock.emitVisibility("hidden");
  mock.emitVisibility("visible");
  mock.emitAudio(true);
  u1();
  u2();
  assert.deepEqual(visEvents, [true, false]);
  assert.deepEqual(audioEvents, [true]);
});

test("saveManager routes via window.bridge.storage decantra_save and never touches localStorage inside Playgama", async () => {
  _resetBridgeForTests();
  _resetSaveCacheForTests();
  const initial = JSON.stringify({
    v: 3,
    progress: { v: 3, unlocked: 12, best: { "1": { moves: 5, stars: 3, firstClearedAt: 1 } }, skipped: [] },
    mid: null,
    daily: { v: 3, date: "2026-12-07", done: true, stars: 3, moves: 18, streak: 4 },
    settings: { v: 3, sound: false, music: true, haptics: true, adPersonalization: true, tutDone: true },
  });
  const mock = createMockBridge({ initialStorage: { [SAVE_KEY]: initial } });
  const env = installGlobalWindow(mock.bridge);

  await initPlaygamaBridge();
  const bundle = await hydrateSaves();
  assert.equal(bundle.progress.unlocked, 12);
  assert.equal(bundle.daily.streak, 4);
  assert.equal(loadProgress().unlocked, 12);
  assert.equal(env.getLocalReads(), 0);

  saveProgress({ ...bundle.progress, unlocked: 13 }, true);
  flushAll();
  assert.equal(env.getLocalWrites(), 0);
  const stored = JSON.parse(mock.storageData[SAVE_KEY]);
  assert.equal(stored.progress.unlocked, 13);
});

test("serializeSaveBundle strictly stays under 500 KiB even for oversized mid history", () => {
  const hugeSnap = {
    u: Array.from({ length: 14 }, () => "0123"),
    c: Array.from({ length: 14 }, () => 4),
    s: Array.from({ length: 14 }, () => false),
  };
  const oversizedBundle = {
    v: 3,
    progress: { v: 3, unlocked: 1500, best: {}, skipped: [] },
    mid: {
      v: 3,
      level: 500,
      deal: hugeSnap,
      moves: 999,
      history: Array.from({ length: 4000 }, () => hugeSnap),
      extraUsed: 0,
      ts: Date.now(),
    },
    daily: defaultDaily(),
    settings: defaultSettings(),
    cosmetics: defaultCosmetics(),
    stats: defaultStats(),
    powerups: defaultPowerups(),
  };
  const json = serializeSaveBundle(oversizedBundle);
  assert.ok(utf8ByteLength(json) < MAX_BRIDGE_STORAGE_BYTES, "Serialized save must stay strictly under 500 KiB");
});

test("rewarded ad pauses on opened, grants reward only on rewarded (one-shot), and resumes on closed", async () => {
  _resetBridgeForTests();
  _resetAdManagerForTests();
  _resetAudioForTests();
  const mock = createMockBridge({ isRewardedSupported: true });
  installGlobalWindow(mock.bridge);
  await initPlaygamaBridge();

  const pauseLog: boolean[] = [];
  let rewards = 0;

  const p = showRewardedAd("hint", {
    onPauseChange: (paused) => pauseLog.push(paused),
    onReward: () => {
      rewards++;
    },
  });

  assert.equal(mock.getRewardedCalls(), 1);
  assert.equal(isEffectivelyMuted(), false);

  mock.emitRewarded("opened");
  assert.equal(isEffectivelyMuted(), true);
  assert.deepEqual(pauseLog, [true]);
  assert.equal(rewards, 0);

  // Duplicate 'rewarded' callbacks must grant strictly once
  mock.emitRewarded("rewarded");
  mock.emitRewarded("rewarded");
  assert.equal(rewards, 1);

  mock.emitRewarded("closed");
  const outcome = await p;
  assert.equal(outcome, "rewarded");
  assert.equal(isEffectivelyMuted(), false);
  assert.deepEqual(pauseLog, [true, false]);
});

test("rewarded ad closed without rewarded never grants reward and resumes audio", async () => {
  _resetBridgeForTests();
  _resetAdManagerForTests();
  _resetAudioForTests();
  const mock = createMockBridge({ isRewardedSupported: true });
  installGlobalWindow(mock.bridge);
  await initPlaygamaBridge();

  let rewards = 0;
  const p = showRewardedAd("skip", {
    onReward: () => {
      rewards++;
    },
  });

  mock.emitRewarded("opened");
  assert.equal(isEffectivelyMuted(), true);
  mock.emitRewarded("closed");

  const outcome = await p;
  assert.equal(outcome, "cancelled");
  assert.equal(rewards, 0);
  assert.equal(isEffectivelyMuted(), false);
});

test("interstitial respects isInterstitialSupported and minimumDelayBetweenInterstitial", async () => {
  _resetBridgeForTests();
  _resetAdManagerForTests();
  _resetAudioForTests();
  const mock = createMockBridge({
    isInterstitialSupported: true,
    minimumDelayBetweenInterstitial: 60,
  });
  installGlobalWindow(mock.bridge);
  await initPlaygamaBridge();

  const t0 = 10_000;
  const p1 = maybeShowInterstitial({}, t0);
  mock.emitInterstitial("opened");
  assert.equal(isEffectivelyMuted(), true);
  mock.emitInterstitial("closed");
  assert.equal(await p1, true);
  assert.equal(isEffectivelyMuted(), false);
  assert.equal(mock.getInterstitialCalls(), 1);

  // Immediately calling again within 60s delay must skip
  const skipped = await maybeShowInterstitial({}, t0 + 1000);
  assert.equal(skipped, false);
  assert.equal(mock.getInterstitialCalls(), 1);

  // After 61s delay, interstitial can fire again
  const p2 = maybeShowInterstitial({}, t0 + 61_000);
  mock.emitInterstitial("opened");
  mock.emitInterstitial("failed");
  assert.equal(await p2, false);
  assert.equal(mock.getInterstitialCalls(), 2);
  assert.equal(isEffectivelyMuted(), false);
});

test("host-enforced mute cannot be overridden by in-game sound or music toggles", () => {
  _resetAudioForTests();
  setPlatformAudioEnabled(false);
  assert.equal(isHostAudioMuted(), true);
  assert.equal(isEffectivelyMuted(), true);

  // Attempting to unmute via in-game controls must NOT override host mute
  setAudioMuted(false);
  setAmbienceEnabled(true);
  assert.equal(isEffectivelyMuted(), true);

  // When host re-enables audio, effective mute reflects user preference
  setPlatformAudioEnabled(true);
  assert.equal(isHostAudioMuted(), false);
  assert.equal(isEffectivelyMuted(), false);

  // Visibility hidden pauses audio immediately and resumes on visible
  setVisibilityAudioPaused(true);
  assert.equal(isEffectivelyMuted(), true);
  setVisibilityAudioPaused(false);
  assert.equal(isEffectivelyMuted(), false);
});

test("Fixed-Resolution Uniform Scaling (430x844) fits cleanly across all 9 aspect ratios (9:32 to 32:9) with >= 56px top clearance", () => {
  assert.equal(LOGICAL_STAGE_WIDTH, 430);
  assert.equal(LOGICAL_STAGE_HEIGHT, 844);
  assert.ok(TOP_SAFE_CLEARANCE_PX >= 56, "Top safe clearance must be >= 56px for YouTube Playables");
  assert.equal(GAMEPLAY_DOCK_HEIGHT_PX, 88);

  const viewports: Array<[string, number, number]> = [
    ["9:32", 270, 960],
    ["9:21", 360, 840],
    ["9:16", 390, 844],
    ["3:4", 768, 1024],
    ["1:1", 720, 720],
    ["4:3", 1024, 768],
    ["16:9", 1280, 720],
    ["21:9", 1470, 630],
    ["32:9", 1600, 450],
  ];

  for (const [label, vw, vh] of viewports) {
    const scale = computeStageScale(vw, vh);
    assert.ok(scale > 0, `${label}: positive scale`);
    assert.ok(LOGICAL_STAGE_WIDTH * scale <= vw + 0.01, `${label}: scaled width fits viewport`);
    assert.ok(LOGICAL_STAGE_HEIGHT * scale <= vh + 0.01, `${label}: scaled height fits viewport`);
    const s = computeStartScreenMetrics();
    assert.equal(s.sceneHeightPx, 210, `${label}: StartScreen diorama locked inside 430x844`);
  }

  for (const bottles of [4, 7, 11, 14]) {
    const m = computePlayfieldMetrics(bottles);
    assert.equal(
      m.rows.reduce((a, b) => a + b, 0),
      bottles,
      `(${bottles} bottles): row sum must match bottleCount`,
    );
    assert.ok(m.bottleWidthPx >= 28 && m.bottleWidthPx <= 86, `bottle width in logical bounds`);
    assert.ok(m.headerHeightPx >= TOP_SAFE_CLEARANCE_PX + 40, `header includes top safe clearance`);
    assert.equal(m.actionBarHeightPx, 88, `gameplay bottom dock fixed at 88px`);
  }
});

test("cosmetics unlock thresholds, star math, and player summary achievements", () => {
  const progress = {
    v: 3,
    unlocked: 52,
    best: Object.fromEntries(
      Array.from({ length: 50 }, (_, i) => [
        String(i + 1),
        { moves: 6, stars: i < 15 ? 3 : 2, firstClearedAt: 1000 + i },
      ]),
    ),
    skipped: [],
  };
  const stars = totalStarsEarned(progress);
  assert.equal(stars, 15 * 3 + 35 * 2); // 115
  assert.deepEqual(chapterStars(progress, 1, 50), { earned: 115, max: 150, cleared: 50, total: 50 });

  assert.equal(isCosmeticUnlocked(BOTTLE_SHAPES[0].starsRequired, 0), true);
  assert.equal(isCosmeticUnlocked(100, stars), true);
  assert.equal(isCosmeticUnlocked(180, stars), false);

  const summary = computePlayerSummary(
    progress,
    { ...defaultDaily(), streak: 4, longestStreak: 7 },
    { totalPours: 120, bottlesCompleted: 42, fastestClearMs: 14500 },
  );
  assert.equal(summary.totalStars, 115);
  assert.equal(summary.chaptersCompleted, 1);
  assert.equal(summary.threeStarCount, 15);
  assert.equal(summary.threeStarRate, 30);
  const unlockedIds = new Set(summary.achievements.filter((a) => a.unlocked).map((a) => a.id));
  assert.ok(unlockedIds.has("first_pour"));
  assert.ok(unlockedIds.has("perfectionist"));
  assert.ok(unlockedIds.has("star_collector"));
  assert.ok(unlockedIds.has("daily_flame"));
  assert.ok(unlockedIds.has("pour_veteran"));
  assert.ok(unlockedIds.has("bottle_master"));
  assert.ok(unlockedIds.has("chapter_master"));
});

test("dailyManager calendar generation, dateDiffDays, and share summary", () => {
  assert.equal(dateDiffDays("2026-12-06", "2026-12-07"), 1);
  assert.equal(dateDiffDays("2026-12-05", "2026-12-07"), 2);

  const cal = buildCurrentMonthCalendar("2026-12-07");
  assert.equal(cal.label, "December 2026");
  assert.equal(cal.cells.length, 31);
  const day7 = cal.cells.find((c) => c.day === 7);
  assert.equal(day7?.isToday, true);
  assert.equal(day7?.isFuture, false);
  assert.equal(cal.cells.find((c) => c.day === 8)?.isFuture, true);

  const text = buildDailyShareText({ date: "2026-12-07", stars: 3, moves: 14, par: 14, streak: 5 });
  assert.ok(text.includes("★★★"));
  assert.ok(text.includes("14/14"));
  assert.ok(text.includes("Streak 5"));
});

test("Sawtooth Wave difficulty curve preserves exact original category counts while mixing breathers and Bosses", () => {
  const counts: Record<string, number> = { tutorial: 0, medium: 0, hard: 0, super: 0, god: 0 };
  for (let id = 1; id <= 1500; id++) {
    counts[tierForLevel(id)]++;
  }
  assert.deepEqual(counts, {
    tutorial: 3,
    medium: 147,
    hard: 350,
    super: 500,
    god: 500,
  });

  // Sawtooth Wave checkpoints: breathers, 5th mini-bosses, 10th bosses, 50th God finales
  assert.equal(tierForLevel(1), "tutorial");
  assert.equal(tierForLevel(3), "tutorial");
  assert.equal(tierForLevel(4), "medium");
  assert.equal(tierForLevel(5), "hard");
  assert.equal(tierForLevel(6), "medium"); // recovery breather
  assert.equal(tierForLevel(10), "super");
  assert.equal(tierForLevel(11), "medium"); // recovery breather after boss
  assert.equal(tierForLevel(50), "god"); // Chapter 1 Finale

  assert.equal(tierForLevel(151), "medium"); // recovery breather
  assert.equal(tierForLevel(155), "super");
  assert.equal(tierForLevel(170), "god");

  assert.equal(tierForLevel(501), "medium"); // recovery breather
  assert.equal(tierForLevel(505), "god");
  assert.equal(tierForLevel(510), "god");

  assert.equal(tierForLevel(1001), "hard"); // recovery breather
  assert.equal(tierForLevel(1005), "god");
  assert.equal(tierForLevel(1500), "god");

  // Milestone metadata & rare free drop rules (every 10th Boss level awards +1 Hint only)
  assert.equal(milestoneForLevel(4), null);
  const m5 = milestoneForLevel(5);
  assert.equal(m5?.kind, "challenge");
  assert.equal(formatMilestoneReward(m5!.reward), "");

  const m10 = milestoneForLevel(10);
  assert.equal(m10?.kind, "boss");
  assert.equal(formatMilestoneReward(m10!.reward), "+1 Hint");

  const m50 = milestoneForLevel(50);
  assert.equal(m50?.kind, "finale");
  assert.equal(formatMilestoneReward(m50!.reward), "+1 Hint");

  // Strict 2-tap water-sort mechanics: auto-pour / Quick-Pour disabled by default
  assert.equal(defaultSettings().quickPour, false);
});

test("generated levels across Sawtooth Wave tiers and Bosses are solvable within exact proven par", async () => {
  for (const id of [1, 4, 5, 10, 20, 30, 50, 155, 500, 1500]) {
    const def = await generateLevelDef(id);
    assert.ok(def.par >= 1, `Level ${id} has valid par`);
    const res = await solveDeal(def.deal, { budget: 250000, deadlineMs: Number.POSITIVE_INFINITY });
    assert.equal(res.par, def.par, `Level ${id} displayed par (${def.par}) must equal exact shortest solution (${res.par})`);
  }
});

test("rewarded ad locks concurrently in flight, preserves host mute on close, and distinguishes host-disabled vs absent bridge", async () => {
  // 1. When window.bridge is absent (local browser testing), host has NOT disabled rewarded ads
  _resetBridgeForTests();
  _resetAdManagerForTests();
  _resetAudioForTests();
  installGlobalWindow(undefined);
  await initPlaygamaBridge();
  assert.equal(isRewardedDisabledByHost(), false);
  assert.equal(isRewardedAvailable(), false);

  // 2. When bridge explicitly reports isRewardedSupported: false
  _resetBridgeForTests();
  _resetAdManagerForTests();
  const mockNoAds = createMockBridge({ isRewardedSupported: false });
  installGlobalWindow(mockNoAds.bridge);
  await initPlaygamaBridge();
  assert.equal(isRewardedDisabledByHost(), true);
  assert.equal(isRewardedAvailable(), false);

  // 3. Concurrent ad request lock + host-mute preservation on close
  _resetBridgeForTests();
  _resetAdManagerForTests();
  _resetAudioForTests();
  const mock = createMockBridge({ isRewardedSupported: true, isAudioEnabled: false });
  installGlobalWindow(mock.bridge);
  await initPlaygamaBridge();
  setPlatformAudioEnabled(false);

  const showingLog: boolean[] = [];
  let rewards = 0;
  const p1 = showRewardedAd("hint", {
    onShowingChange: (s) => showingLog.push(s),
    onReward: () => {
      rewards++;
    },
  });

  // Locked immediately while request is in flight!
  assert.equal(isAdInProgress(), true);
  assert.deepEqual(showingLog, [true]);

  // Second simultaneous request must be rejected without calling showRewarded again
  const p2 = showRewardedAd("skip", {
    onReward: () => {
      rewards++;
    },
  });
  assert.equal(await p2, "unavailable");
  assert.equal(mock.getRewardedCalls(), 1);

  mock.emitRewarded("opened");
  assert.equal(isEffectivelyMuted(), true);
  mock.emitRewarded("rewarded");
  mock.emitRewarded("closed");

  assert.equal(await p1, "rewarded");
  assert.equal(rewards, 1);
  assert.equal(isAdInProgress(), false);
  assert.deepEqual(showingLog, [true, false]);
  // Host audio was disabled -> must STAY muted after ad closes
  assert.equal(isEffectivelyMuted(), true);
});

test("maybeShowVictoryInterstitial fires strictly every 3rd level victory and pauses/resumes cleanly", async () => {
  _resetBridgeForTests();
  _resetAdManagerForTests();
  _resetAudioForTests();
  const mock = createMockBridge({ isInterstitialSupported: true, minimumDelayBetweenInterstitial: 0 });
  installGlobalWindow(mock.bridge);
  await initPlaygamaBridge();

  // Victory 1 & 2 skip interstitial
  assert.equal(await maybeShowVictoryInterstitial({}, 1000), false);
  assert.equal(await maybeShowVictoryInterstitial({}, 2000), false);
  assert.equal(mock.getInterstitialCalls(), 0);

  // Victory 3 triggers interstitial
  const pauses: boolean[] = [];
  const p3 = maybeShowVictoryInterstitial({ onPauseChange: (p) => pauses.push(p) }, 3000);
  assert.equal(mock.getInterstitialCalls(), 1);
  assert.equal(isAdInProgress(), true);
  mock.emitInterstitial("opened");
  assert.equal(isEffectivelyMuted(), true);
  mock.emitInterstitial("closed");
  assert.equal(await p3, true);
  assert.deepEqual(pauses, [true, false]);
  assert.equal(isAdInProgress(), false);
  assert.equal(isEffectivelyMuted(), false);

  // Victory 4 & 5 skip, Victory 6 triggers again (and handles 'failed' cleanly)
  assert.equal(await maybeShowVictoryInterstitial({}, 4000), false);
  assert.equal(await maybeShowVictoryInterstitial({}, 5000), false);
  const p6 = maybeShowVictoryInterstitial({}, 6000);
  assert.equal(mock.getInterstitialCalls(), 2);
  mock.emitInterstitial("failed");
  assert.equal(await p6, false);
  assert.equal(isAdInProgress(), false);
});

test("computeHint returns strictly legal move on playable board and null when no moves exist", async () => {
  const def = await generateLevelDef(1);
  const h = await computeHint(def.deal);
  assert.ok(h !== null, "Playable board must produce a valid hint");
  assert.notEqual(h!.from, h!.to);
  const src = def.deal[h!.from];
  const dst = def.deal[h!.to];
  assert.ok(src.units.length > 0);
  assert.ok(dst.units.length < dst.capacity);
  if (dst.units.length > 0) {
    assert.equal(dst.units[dst.units.length - 1], src.units[src.units.length - 1]);
  }

  // Dead-end board with no legal pours returns null
  const stuck = [
    { id: 0, capacity: 4, units: [0, 1, 0, 1] },
    { id: 1, capacity: 4, units: [1, 0, 1, 0] },
  ];
  assert.equal(await computeHint(stuck), null);
});

test("saveManager never touches localStorage even synchronously BEFORE initPlaygamaBridge resolves when window.bridge exists", () => {
  _resetBridgeForTests();
  _resetSaveCacheForTests();
  const mock = createMockBridge();
  const env = installGlobalWindow(mock.bridge);

  // Synchronously read & write before initPlaygamaBridge() is even awaited (mirrors React initial useState)
  const p = loadProgress();
  assert.equal(p.unlocked, 1);
  saveProgress({ ...p, unlocked: 5 }, true);
  flushAll();

  assert.equal(env.getLocalReads(), 0, "Must never read localStorage when window.bridge is present");
  assert.equal(env.getLocalWrites(), 0, "Must never write localStorage when window.bridge is present");
});

test("computePlayfieldMetrics fits 14 bottles inside 430x844 logical playfield without clipping", () => {
  const m = computePlayfieldMetrics(14, { width: 430, height: 656 });
  const maxCols = Math.max(...m.rows);
  const totalWidth = maxCols * m.bottleWidthPx + (maxCols - 1) * m.gapXPx;
  const totalHeight = m.rows.length * (m.bottleWidthPx * 2.4) + (m.rows.length - 1) * m.gapYPx;

  assert.equal(m.rows.reduce((a, b) => a + b, 0), 14);
  assert.ok(totalWidth <= 430, `Measured bottle grid width (${totalWidth}px) must fit inside 430px`);
  assert.ok(totalHeight <= 656, `Measured bottle grid height (${totalHeight}px) must fit inside 656px`);
});

test("deterministic bottle-count row rule holds cleanly on fixed 430x844 stage", () => {
  assert.deepEqual(rowsForBottleCount(4), [4]);
  assert.deepEqual(rowsForBottleCount(5), [5]);
  assert.deepEqual(rowsForBottleCount(6), [3, 3]);
  assert.deepEqual(rowsForBottleCount(9), [5, 4]);
  assert.deepEqual(rowsForBottleCount(10), [5, 5]);
  assert.deepEqual(rowsForBottleCount(14), [5, 5, 4]);

  for (const count of [4, 6, 9, 12, 14]) {
    const m = computePlayfieldMetrics(count);
    assert.deepEqual(m.rows, rowsForBottleCount(count), `row count must match deterministic rule for ${count} bottles`);
    assert.equal(m.headerHeightPx, 100);
    assert.equal(m.actionBarHeightPx, 88);
  }
});

test("strict 2-tap water-sort mechanics: Tap 1 only selects, Tap 2 pours or switches/deselects with zero auto-pour", () => {
  // Board where bottle 0 has ONLY ONE obvious matching target (bottle 1) — must STILL never auto-pour on Tap 1
  const deal = [
    { id: 0, capacity: 4, units: [0, 1] },
    { id: 1, capacity: 4, units: [1, 1] },
    { id: 2, capacity: 4, units: [2, 2, 2, 2] },
    { id: 3, capacity: 4, units: [] },
  ];

  // Tap 1 on non-empty bottle -> ONLY select, NEVER pour
  assert.deepEqual(resolveBottleTap(deal, null, 0), { kind: "select", nextSelected: 0 });
  assert.deepEqual(resolveBottleTap(deal, null, 1), { kind: "select", nextSelected: 1 });

  // Tap 1 on empty bottle -> stays unselected
  assert.deepEqual(resolveBottleTap(deal, null, 3), { kind: "empty_tap", nextSelected: null });

  // Tap 2 on same bottle -> deselect
  assert.deepEqual(resolveBottleTap(deal, 0, 0), { kind: "deselect", nextSelected: null });

  // Tap 2 on legal matching color / empty bottle -> pour strictly from selected to tapped
  assert.deepEqual(resolveBottleTap(deal, 0, 1), { kind: "pour", from: 0, to: 1, nextSelected: null });
  assert.deepEqual(resolveBottleTap(deal, 0, 3), { kind: "pour", from: 0, to: 3, nextSelected: null });

  // Tap 2 on invalid non-empty bottle -> switches selection to tapped bottle (never redirects to bottle 1 or 3)
  assert.deepEqual(resolveBottleTap(deal, 0, 2), { kind: "invalid_switch", nextSelected: 2 });
});

test("balanced power-up economy: Starter Pack, rare Boss/Daily drops, 5-Undo cap & refill, and strict 2-Ad Skip", async () => {
  // 1. One-Time Starter Pack: 2 Hints, 1 +Bottle, 0 Skips
  assert.deepEqual(defaultPowerups(), { hints: 2, bottles: 1, skips: 0 });
  assert.equal(FREE_UNDOS_PER_LEVEL, 5);
  assert.equal(AD_UNDO_REFILL, 1);
  assert.equal(SKIP_ADS_REQUIRED, 2);

  // 2. Rare free drops ONLY on Boss levels (every 10th) and Daily first-time clears (+1 Hint only)
  assert.equal(careerClearRewardForLevel(1), null);
  assert.equal(careerClearRewardForLevel(2), null);
  assert.equal(careerClearRewardForLevel(5), null);
  assert.equal(careerClearRewardForLevel(9), null);
  assert.deepEqual(careerClearRewardForLevel(10), { hints: 1, bottles: 0, skips: 0 });
  assert.deepEqual(careerClearRewardForLevel(20), { hints: 1, bottles: 0, skips: 0 });
  assert.deepEqual(careerClearRewardForLevel(50), { hints: 1, bottles: 0, skips: 0 });

  assert.deepEqual(DAILY_FIRST_CLEAR_REWARD, { hints: 1, bottles: 0, skips: 0 });
  const dailyRewarded = applyDailyFirstClearReward({ hints: 2, bottles: 1, skips: 0 });
  assert.deepEqual(dailyRewarded.next, { hints: 3, bottles: 1, skips: 0 });
  assert.equal(dailyRewarded.rewardText, "+1 Hint");

  // 3. Undo button state & rewarded refill (5 -> 1 -> AD, refill grants +5 and executes 1 undo leaving 4)
  assert.deepEqual(
    computeUndoButtonState({ historyLength: 0, undosRemaining: 5, busy: false, winOpen: false, isAdShowing: false, rewardedDisabledByHost: false }),
    { disabled: true, count: undefined, showAdBadge: false },
  );
  assert.deepEqual(
    computeUndoButtonState({ historyLength: 0, undosRemaining: 0, busy: false, winOpen: false, isAdShowing: false, rewardedDisabledByHost: false }),
    { disabled: true, count: undefined, showAdBadge: false },
  );
  assert.deepEqual(
    computeUndoButtonState({ historyLength: 3, undosRemaining: 5, busy: false, winOpen: false, isAdShowing: false, rewardedDisabledByHost: false }),
    { disabled: false, count: 5, showAdBadge: false },
  );
  assert.deepEqual(
    computeUndoButtonState({ historyLength: 2, undosRemaining: 0, busy: false, winOpen: false, isAdShowing: false, rewardedDisabledByHost: false }),
    { disabled: false, count: undefined, showAdBadge: true },
  );
  assert.deepEqual(
    computeUndoButtonState({ historyLength: 2, undosRemaining: 0, busy: false, winOpen: false, isAdShowing: true, rewardedDisabledByHost: false }),
    { disabled: true, count: undefined, showAdBadge: true },
  );
  assert.deepEqual(
    computeUndoButtonState({ historyLength: 2, undosRemaining: 0, busy: false, winOpen: false, isAdShowing: false, rewardedDisabledByHost: true }),
    { disabled: true, count: undefined, showAdBadge: false },
  );
  assert.deepEqual(resolveUndoAfterAdReward(0, true), { nextUndos: 0, shouldExecuteUndo: true });
  assert.deepEqual(resolveUndoAfterAdReward(0, false), { nextUndos: 1, shouldExecuteUndo: false });

  // 4. Strict 2-Ad Skip state machine (0/2 -> 1/2 -> skip & reset to 0)
  const step1 = advanceSkipAdProgress(0);
  assert.equal(step1.nextProgress, 1);
  assert.equal(step1.shouldSkip, false);
  assert.equal(step1.toastMessage, "1/2 Ads watched — watch 1 more to skip");

  const step2 = advanceSkipAdProgress(1);
  assert.equal(step2.nextProgress, 0);
  assert.equal(step2.shouldSkip, true);

  // 5. Mock bridge platform stays testable in local preview even if mock reports isRewardedSupported: false
  _resetBridgeForTests();
  _resetAdManagerForTests();
  _resetAudioForTests();
  const mockLocal = createMockBridge({ platformId: "mock", isRewardedSupported: false });
  installGlobalWindow(mockLocal.bridge);
  await initPlaygamaBridge();
  assert.equal(isRewardedDisabledByHost(), false);
  assert.equal(isRewardedLocalPreview(), true);

  // 6. Real host rewarded ad flow for 'undo' pauses audio on opened, grants once on rewarded, resumes on closed
  _resetBridgeForTests();
  _resetAdManagerForTests();
  _resetAudioForTests();
  const realHost = createMockBridge({ platformId: "youtube", isRewardedSupported: true });
  installGlobalWindow(realHost.bridge);
  await initPlaygamaBridge();
  assert.equal(isRewardedDisabledByHost(), false);
  assert.equal(isRewardedLocalPreview(), false);

  let undoRewards = 0;
  const p = showRewardedAd("undo", {
    onReward: () => {
      undoRewards++;
    },
  });
  realHost.emitRewarded("opened");
  assert.equal(isEffectivelyMuted(), true);
  realHost.emitRewarded("rewarded");
  realHost.emitRewarded("rewarded");
  assert.equal(undoRewards, 1);
  realHost.emitRewarded("closed");
  assert.equal(await p, "rewarded");
  assert.equal(isEffectivelyMuted(), false);
});

test("all 31 chapter & daily themes define valid horizon art and ground extension colors", () => {
  const allThemes = [...THEMES, DAILY_THEME];
  assert.equal(allThemes.length, 31);
  for (const t of allThemes) {
    assert.ok(t.scene.horizon.length > 0, `Theme ${t.name} must have horizon`);
    assert.ok(t.scene.horizonA.startsWith("#"), `Theme ${t.name} must define mid-hill color`);
    assert.ok(t.scene.horizonB.startsWith("#"), `Theme ${t.name} must define solid ground extension color`);
  }

  // Verify exact uniform scale values on target device viewports
  assert.ok(Math.abs(computeStageScale(360, 640) - 640 / 844) < 1e-6);
  assert.ok(Math.abs(computeStageScale(390, 844) - 390 / 430) < 1e-6);
  assert.ok(Math.abs(computeStageScale(768, 1024) - 1024 / 844) < 1e-6);
  assert.ok(Math.abs(computeStageScale(1280, 720) - 720 / 844) < 1e-6);
  assert.ok(Math.abs(computeStageScale(1920, 1080) - 1080 / 844) < 1e-6);
});

test("all biome soundscapes have zero continuous humming drones and stay strictly within relaxing acoustic bounds", () => {
  const biomes = Object.entries(BIOME_AMBIENCE_SPECS);
  assert.equal(biomes.length, 4);
  for (const [name, spec] of biomes) {
    assert.equal(spec.hasContinuousDrone, false, `Biome ${name} must never spawn a continuous humming drone`);
    assert.ok(spec.intervalMs >= 4500, `Biome ${name} must leave peaceful silence between chimes`);
    assert.ok(spec.attackSec >= 0.05, `Biome ${name} must use a soft non-startling attack`);
    assert.ok(spec.peakGain <= 0.015, `Biome ${name} must remain whisper-soft`);
    assert.ok(spec.notes.length >= 4, `Biome ${name} must define a peaceful pentatonic palette`);
    for (const freq of spec.notes) {
      assert.ok(freq >= 190 && freq <= 660, `Biome ${name} note ${freq}Hz must stay in warm acoustic range (no sub-bass rumble or piercing highs)`);
    }
  }
  // Ensure every SFX method is safe to invoke cleanly
  _resetAudioForTests();
  assert.doesNotThrow(() => {
    sfx.ui();
    sfx.lift();
    sfx.drop();
    sfx.pourStart();
    sfx.glug(0.5, 1);
    sfx.sinkDrain();
    sfx.bottleComplete(0);
    sfx.splash();
    sfx.bubble();
    sfx.invalid();
    sfx.locked();
    sfx.star(0);
    sfx.powerup();
    sfx.bossIntro(false);
    sfx.bossIntro(true);
    sfx.win();
  });
});



