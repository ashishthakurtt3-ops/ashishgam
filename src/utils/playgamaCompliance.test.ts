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
  defaultCosmetics,
  defaultDaily,
  defaultPowerups,
  defaultSettings,
  defaultStats,
  flushAll,
  hydrateSaves,
  loadProgress,
  SAVE_KEY,
  saveProgress,
  serializeSaveBundle,
} from "../game/saveManager";
import {
  _resetAdManagerForTests,
  isAdInProgress,
  isRewardedAvailable,
  isRewardedDisabledByHost,
  maybeShowInterstitial,
  maybeShowVictoryInterstitial,
  showRewardedAd,
} from "../game/adManager";
import { computeHint } from "../game/hintManager";
import {
  _resetAudioForTests,
  isEffectivelyMuted,
  isHostAudioMuted,
  setAmbienceEnabled,
  setAudioMuted,
  setPlatformAudioEnabled,
  setVisibilityAudioPaused,
} from "../game/audio";
import {
  computePlayfieldMetrics,
  computeStageWidth,
  computeStartScreenMetrics,
  rowsForBottleCount,
  TOP_SAFE_CLEARANCE_PX,
} from "./viewportLayout";
import {
  BOTTLE_SHAPES,
  chapterStars,
  computePlayerSummary,
  isCosmeticUnlocked,
  totalStarsEarned,
} from "../game/cosmetics";
import {
  buildCurrentMonthCalendar,
  buildDailyShareText,
  dateDiffDays,
} from "../game/dailyManager";
import { generateLevelDef } from "../game/levelGenerator";
import { solveDeal } from "../game/solver";
import {
  formatMilestoneReward,
  milestoneForLevel,
  tierForLevel,
} from "../game/difficulty";

type Listener = (...args: unknown[]) => void;

function createMockBridge(opts?: {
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
      id: "youtube",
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

test("viewportLayout adapts cleanly across all 9 aspect ratios (9:32 to 32:9) with >= 56px top clearance", () => {
  assert.ok(TOP_SAFE_CLEARANCE_PX >= 56, "Top safe clearance must be >= 56px for YouTube Playables");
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
    for (const bottles of [4, 7, 11, 14]) {
      const m = computePlayfieldMetrics(vw, vh, bottles);
      assert.equal(
        m.rows.reduce((a, b) => a + b, 0),
        bottles,
        `${label} (${bottles} bottles): row sum must match bottleCount`,
      );
      assert.ok(m.bottleWidthPx >= 24 && m.bottleWidthPx <= 104, `${label}: bottle width in bounds`);
      assert.ok(m.stageMaxWidth <= vw, `${label}: stage width must never overflow viewport`);
      assert.ok(m.headerHeightPx >= TOP_SAFE_CLEARANCE_PX + 40, `${label}: header includes top safe clearance`);
    }
    const s = computeStartScreenMetrics(vw, vh);
    assert.ok(s.stageMaxWidth <= vw, `${label}: start screen width fits viewport`);
    assert.ok(s.sceneHeightPx >= 64, `${label}: start screen scene height positive`);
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
    { totalPours: 120, bottlesCompleted: 42, fastestClearMs: 14500, sinkLevelsCleared: 2 },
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
  assert.ok(unlockedIds.has("sink_tamer"));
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

  // Milestone metadata & rewards
  assert.equal(milestoneForLevel(4), null);
  const m5 = milestoneForLevel(5);
  assert.equal(m5?.kind, "challenge");
  assert.equal(formatMilestoneReward(m5!.reward), "+1 Hint");

  const m10 = milestoneForLevel(10);
  assert.equal(m10?.kind, "boss");
  assert.equal(formatMilestoneReward(m10!.reward), "+1 Hint · +1 Bottle");

  const m50 = milestoneForLevel(50);
  assert.equal(m50?.kind, "finale");
  assert.equal(formatMilestoneReward(m50!.reward), "+2 Hints · +1 Bottle · +1 Skip");

  // Mobile-first Quick-Pour enabled by default
  assert.equal(defaultSettings().quickPour, true);
});

test("generated levels across Sawtooth Wave tiers and Bosses are solvable within par", async () => {
  for (const id of [1, 4, 5, 10, 50, 155]) {
    const def = await generateLevelDef(id);
    assert.ok(def.par >= 1, `Level ${id} has valid par`);
    const res = await solveDeal(def.deal, { budget: 35000, deadlineMs: 3000 });
    assert.ok(res.par >= 1 || res.par === -2, `Level ${id} must be solvable (got ${res.par})`);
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
  assert.ok(src.units.length > 0 && !src.sink);
  assert.ok(dst.units.length < dst.capacity);
  if (!dst.sink && dst.units.length > 0) {
    assert.equal(dst.units[dst.units.length - 1], src.units[src.units.length - 1]);
  }

  // Dead-end board with no legal pours returns null
  const stuck = [
    { id: 0, capacity: 4, units: [0, 1, 0, 1], sink: false },
    { id: 1, capacity: 4, units: [1, 0, 1, 0], sink: false },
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

test("computePlayfieldMetrics uses ResizeObserver measured bounds cleanly at 14 bottles on 360x640 without clipping", () => {
  const m = computePlayfieldMetrics(360, 640, 14, { width: 360, height: 420 });
  const maxCols = Math.max(...m.rows);
  const totalWidth = maxCols * m.bottleWidthPx + (maxCols - 1) * m.gapXPx;
  const totalHeight = m.rows.length * (m.bottleWidthPx * 2.4) + (m.rows.length - 1) * m.gapYPx;

  assert.equal(m.rows.reduce((a, b) => a + b, 0), 14);
  assert.ok(totalWidth <= 360, `Measured bottle grid width (${totalWidth}px) must fit inside 360px`);
  assert.ok(totalHeight <= 420, `Measured bottle grid height (${totalHeight}px) must fit inside 420px`);
});

test("deterministic bottle-count row rule and global 9:16 stage lock hold identically across all devices", () => {
  assert.deepEqual(rowsForBottleCount(4), [4]);
  assert.deepEqual(rowsForBottleCount(5), [5]);
  assert.deepEqual(rowsForBottleCount(6), [3, 3]);
  assert.deepEqual(rowsForBottleCount(9), [5, 4]);
  assert.deepEqual(rowsForBottleCount(10), [5, 5]);
  assert.deepEqual(rowsForBottleCount(14), [5, 5, 4]);

  const devices: Array<[number, number, number]> = [
    [360, 640, 360],
    [390, 844, 390],
    [768, 1024, 576],
    [1280, 720, 405],
    [1920, 1080, 607],
  ];
  for (const [vw, vh, expectedStageW] of devices) {
    assert.equal(computeStageWidth(vw, vh), expectedStageW);
    for (const count of [4, 6, 9, 12, 14]) {
      const m = computePlayfieldMetrics(vw, vh, count);
      assert.deepEqual(m.rows, rowsForBottleCount(count), `${vw}x${vh} must never flip row counts`);
      assert.equal(m.stageMaxWidth, expectedStageW);
    }
  }
});


