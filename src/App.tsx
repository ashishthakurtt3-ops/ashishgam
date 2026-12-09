import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { MemoBottle as Bottle } from "./components/Bottle";
import ChapterScene, { BiomeShelf, ChapterHorizonBackdrop } from "./components/ChapterScene";
import LevelSelect from "./components/LevelSelect";
import {
  CampaignCompleteOverlay,
  CosmeticsOverlay,
  DailyCalendarOverlay,
  PauseMenuOverlay,
  StatsOverlay,
} from "./components/MetaOverlays";
import {
  HelpOverlay,
  PlayAdIcon,
  RewardConfirm,
  SettingsOverlay,
  StartScreen,
  TierBadgeIcon,
  Tutorial,
  WinOverlay,
} from "./components/Overlays";
import { START_SKY_GRADIENT } from "./components/StartHeroShowcase";
import {
  advanceSkipAdProgress,
  computeUndoButtonState,
  isRewardedAvailable,
  isRewardedDisabledByHost,
  isRewardedLocalPreview,
  maybeShowVictoryInterstitial,
  resolveUndoAfterAdReward,
  showRewardedAd,
  SKIP_ADS_REQUIRED,
  type RewardKind,
} from "./game/adManager";
import { track } from "./game/analytics";
import { audioManager } from "./utils/audioManager";
import { totalStarsEarned } from "./game/cosmetics";
import {
  applyDailyFirstClearReward,
  dailyTierFor,
  DAILY_POOL_SIZE,
  dateDiffDays,
  getDailyDef,
  MAX_STREAK_FREEZES,
  STREAK_FREEZE_INTERVAL_DAYS,
  todayKey,
  yesterdayKey,
  type DailyDef,
} from "./game/dailyManager";
import {
  careerClearRewardForLevel,
  chapterForLevel,
  formatMilestoneReward,
  milestoneForLevel,
  starsFor,
  TIER_LABEL,
  TOTAL_LEVELS,
  twoStarAt,
  type MilestoneInfo,
} from "./game/difficulty";
import {
  advanceFlowChain,
  computeNextUnlockProgress,
  FLOW_CHAIN_IDLE,
  flowCalloutForChain,
  isSoftDeadEnd,
  type FlowCallout,
  type FlowChainState,
  type NextUnlockProgress,
} from "./game/flowHelpers";
import {
  advanceHintCombo,
  computeHint,
  formatHintComboBadge,
  HINT_COMBO_IDLE,
  startHintCombo,
  type Hint,
  type HintComboState,
} from "./game/hintManager";
import { cancelWarm, flushLevelCache, freshDeal, getLevelDef, warmLevels } from "./game/levelDatabase";
import type { LevelDef } from "./game/levelGenerator";
import { LIQUIDS } from "./game/levels";
import {
  clearMid,
  defaultCosmetics,
  defaultDaily,
  defaultPowerups,
  defaultProgress,
  defaultStats,
  deserializeDeal,
  flushAll,
  FREE_UNDOS_PER_LEVEL,
  hydrateSaves,
  loadCosmetics,
  loadDaily,
  loadMid,
  loadPowerups,
  loadProgress,
  loadSettings,
  loadStats,
  saveCosmetics,
  saveDaily,
  saveMid,
  savePowerups,
  saveProgress,
  saveSettings,
  saveStats,
  serializeDeal,
  type CosmeticsSave,
  type MidSave,
  type PowerupsSave,
  type ProgressSave,
  type StatsSave,
} from "./game/saveManager";
import { DAILY_THEME, themeForChapter, type ChapterTheme, type ParticleKind } from "./game/themes";
import { cloneDeal, isSolved, topRun, type BottleData, type Deal } from "./game/types";
import { resolveBottleTap } from "./game/tapLogic";
import {
  initPlaygamaBridge,
  isGameHidden,
  isPlatformAudioEnabled,
  onBridgeAudioChange,
  onBridgeVisibilityChange,
  sendGameReady,
} from "./utils/playgamaBridge";
import {
  computePlayfieldMetrics,
  computeStageScale,
  GAMEPLAY_DOCK_HEIGHT_PX,
  LOGICAL_STAGE_HEIGHT,
  LOGICAL_STAGE_WIDTH,
  TOP_SAFE_CLEARANCE_PX,
  type PlayfieldBounds,
} from "./utils/viewportLayout";

const MAX_EXTRA_BOTTLES = 2;
const HISTORY_CAP = 60;
const MAX_PARTICLES = 160;

interface PourState {
  from: number;
  to: number;
  color: number;
  total: number;
  srcBefore: number;
  dstBefore: number;
  departed: number;
  arrived: number;
  startedAt: number;
  durationMs: number;
  shift: { dx: number; dy: number; dir: -1 | 1 };
  origin: { x: number; y: number };
  target: { x: number; y: number };
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  ttl: number;
  size: number;
  color: string;
  grav: number;
  shape: 0 | 1 | 2 | 3;
  rot: number;
  vrot: number;
  ratio?: number;
}

interface Blob {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  t0: number;
  dur: number;
  color: string;
  light: string;
  onLand: () => void;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function isBottleFullSorted(b: BottleData): boolean {
  return b.units.length === b.capacity && b.units.every((u) => u === b.units[0]);
}

/* ---------- small UI pieces ---------- */

function ActionBtn({
  label,
  ariaLabel,
  ad = false,
  adLabel = "AD",
  count,
  activeBadge,
  lockedMsg,
  tone,
  disabled,
  pulse = false,
  onClick,
  onLockedTap,
  children,
}: {
  label: string;
  ariaLabel?: string;
  ad?: boolean;
  adLabel?: string;
  count?: number;
  activeBadge?: string | null;
  lockedMsg?: string;
  tone: "wave" | "ghost" | "mint" | "coral";
  disabled?: boolean;
  pulse?: boolean;
  onClick: () => void;
  onLockedTap?: (msg: string) => void;
  children: ReactNode;
}) {
  const locked = !!lockedMsg;
  const hasCount = typeof count === "number";
  const accessibleName = ariaLabel ?? label;
  const shouldPulse = pulse && !disabled && !locked;

  return (
    <button
      type="button"
      title={accessibleName}
      aria-label={
        locked
          ? `${accessibleName} (locked)`
          : activeBadge
            ? `${accessibleName} (${activeBadge})`
            : hasCount && count > 0
              ? `${accessibleName} (${count})`
              : ad
                ? `${accessibleName} (${adLabel === "AD" ? "watch ad" : `watch ad ${adLabel}`})`
                : accessibleName
      }
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        if (locked) {
          onLockedTap?.(lockedMsg!);
          return;
        }
        onClick();
      }}
      className={`dock-btn-item outline-none ${disabled ? "pointer-events-none opacity-55" : ""}`}
    >
      <span
        data-dock-tile="true"
        data-deadend-pulse={shouldPulse ? "true" : undefined}
        className={`game-btn game-btn-${tone} dock-btn-tile ${shouldPulse ? "deadend-btn-pulse" : ""}`}
        style={
          locked
            ? { filter: "saturate(0.3) brightness(0.72)" }
            : activeBadge
              ? { boxShadow: "0 0 0 2px #fde047, 0 0 14px rgba(253,224,71,0.75)" }
              : undefined
        }
      >
        {children}
        {locked ? (
          <span data-dock-badge="locked" className="ad-badge dock-btn-badge rounded-full px-1.5">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
              <rect x="5" y="10.5" width="14" height="10" rx="2.5" stroke="currentColor" strokeWidth="3" />
              <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </span>
        ) : activeBadge ? (
          <span
            data-dock-badge="combo"
            className="dock-btn-badge rounded-full border-2 border-[#1c0925] px-1.5 text-[9px] leading-none font-black tracking-tight whitespace-nowrap text-[#05331d] shadow tabular-nums"
            style={{
              background: "linear-gradient(180deg, #fff5a8 0%, #52eb9c 100%)",
              boxShadow: "0 0 10px rgba(72,240,164,0.85), 0 2px 4px rgba(20,8,34,0.5)",
            }}
          >
            {activeBadge}
          </span>
        ) : hasCount && count > 0 ? (
          <span
            data-dock-badge="count"
            className="dock-btn-badge rounded-full border-2 border-[#1c0925] bg-sun px-1 text-[9.5px] leading-none font-black text-[#241030] shadow tabular-nums"
          >
            {count}
          </span>
        ) : ad ? (
          <span
            data-dock-badge="ad"
            className="ad-badge dock-btn-badge gap-0.5 rounded-full px-1.5 text-[8.5px] leading-none font-black tracking-tight whitespace-nowrap uppercase tabular-nums"
          >
            <PlayAdIcon className="h-2.5 w-2.5 shrink-0" />
            <span>{adLabel}</span>
          </span>
        ) : null}
      </span>
      <span
        data-dock-label="true"
        className={`font-display dock-btn-label ${disabled ? "text-fog/30" : "text-foam/90"}`}
      >
        {label}
      </span>
    </button>
  );
}

function HudBtn({
  label,
  disabled = false,
  pressed,
  dataAttr,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  pressed?: boolean;
  dataAttr?: Record<string, string>;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.currentTarget.blur();
        if (!disabled) onClick();
      }}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      {...dataAttr}
      className={`hud-btn flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl ${
        disabled ? "cursor-not-allowed opacity-55" : ""
      }`}
    >
      {children}
    </button>
  );
}

function BootFlask() {
  return (
    <div className="relative flex items-center justify-center">
      <div
        className="boot-aura pointer-events-none absolute -inset-6 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(255,210,63,0.42) 0%, rgba(255,94,168,0.2) 48%, transparent 72%)",
        }}
      />
      <svg viewBox="0 0 64 64" className="relative h-24 w-24 drop-shadow-[0_12px_18px_rgba(10,2,16,0.52)]">
        <defs>
          <clipPath id="bootclip">
            <path d="M26 8h12v8c0 4.5 12 8 12 17v17a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8V33c0-9 12-12.5 12-17V8Z" />
          </clipPath>
          <linearGradient id="bootliq" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffe58a" />
            <stop offset="34%" stopColor="#ffd23f" />
            <stop offset="68%" stopColor="#ff5ea8" />
            <stop offset="100%" stopColor="#9c4eff" />
          </linearGradient>
        </defs>
        <g clipPath="url(#bootclip)">
          <rect x="10" y="4" width="44" height="56" fill="#2b0f3f" />
          <g style={{ animation: "boot-fill 0.72s cubic-bezier(0.3,1.18,0.4,1) 0.12s both" }}>
            <rect x="10" y="14" width="44" height="48" fill="url(#bootliq)" />
            <ellipse cx="32" cy="15" rx="19" ry="3.2" fill="#fff8d6" opacity="0.82" />
            <circle cx="24" cy="42" r="2.2" fill="rgba(255,255,255,0.65)" />
            <circle cx="38" cy="34" r="1.7" fill="rgba(255,255,255,0.6)" />
            <circle cx="31" cy="49" r="1.5" fill="rgba(255,255,255,0.55)" />
          </g>
          <rect x="19" y="22" width="4.5" height="30" rx="2.25" fill="rgba(255,255,255,0.34)" />
        </g>
        <path
          d="M26 8h12v8c0 4.5 12 8 12 17v17a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8V33c0-9 12-12.5 12-17V8Z"
          fill="none"
          stroke="#241030"
          strokeWidth="3.8"
          strokeLinejoin="round"
        />
        <rect x="23" y="4.5" width="18" height="6" rx="3" fill="#ffd23f" stroke="#241030" strokeWidth="3" />
      </svg>
    </div>
  );
}

export default function App() {
  /* ---------- persistent state ---------- */
  const [progress, setProgress] = useState<ProgressSave>(() => loadProgress());
  const [muted, setMuted] = useState(() => {
    const persisted = audioManager.readPersistedMute();
    return persisted !== null ? persisted : false;
  });
  const [sfxOn, setSfxOn] = useState(() => {
    const persisted = audioManager.readPersistedSfx();
    return persisted !== null ? persisted : loadSettings().sound;
  });
  const [music, setMusic] = useState(() => {
    const persisted = audioManager.readPersistedMusic();
    return persisted !== null ? persisted : loadSettings().music;
  });
  const [haptics, setHaptics] = useState(() => loadSettings().haptics);
  const [tutDone, setTutDone] = useState(() => loadSettings().tutDone);
  const [colorBlind, setColorBlind] = useState(() => loadSettings().colorBlind);
  const [reducedMotion, setReducedMotion] = useState(() => loadSettings().reducedMotion);
  const [dailySave, setDailySave] = useState(() => loadDaily());
  const [midSave, setMidSave] = useState<MidSave | null>(() => loadMid());
  const [cosmetics, setCosmetics] = useState<CosmeticsSave>(() => loadCosmetics());
  const [stats, setStats] = useState<StatsSave>(() => loadStats());
  const [powerups, setPowerups] = useState<PowerupsSave>(() => loadPowerups());

  /* ---------- bridge / host state ---------- */
  const [hostMuted, setHostMuted] = useState(() => !isPlatformAudioEnabled());
  const [hostPaused, setHostPaused] = useState(() => isGameHidden());
  const [adPaused, setAdPaused] = useState(false);
  const [isAdShowing, setIsAdShowing] = useState(false);
  const [rewardedSupported, setRewardedSupported] = useState(() => isRewardedAvailable());
  const [rewardedDisabledByHost, setRewardedDisabledByHost] = useState(() => isRewardedDisabledByHost());
  const [rewardedLocalPreview, setRewardedLocalPreview] = useState(() => isRewardedLocalPreview());

  /* ---------- ui state ---------- */
  const [boot, setBoot] = useState(true);
  const [mode, setMode] = useState<"menu" | "campaign" | "play">("menu");
  const [playMode, setPlayMode] = useState<"career" | "daily">("career");
  const [activeDailyDate, setActiveDailyDate] = useState<string>(() => todayKey());
  const [dealing, setDealing] = useState<number | "daily" | null>(null);
  const [genError, setGenError] = useState<number | null>(null);
  const [level, setLevel] = useState(1);
  const [par, setPar] = useState(0);
  const [deal, setDeal] = useState<Deal>([]);
  const [history, setHistory] = useState<Deal[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [busy, setBusy] = useState(false);
  const [pour, setPour] = useState<PourState | null>(null);
  const [pourFraction, setPourFraction] = useState(0);
  const [hint, setHint] = useState<Hint | null>(null);
  const [hintCombo, setHintCombo] = useState<HintComboState>(HINT_COMBO_IDLE);
  const [winOpen, setWinOpen] = useState(false);
  const [campaignComplete, setCampaignComplete] = useState(false);
  const [winStats, setWinStats] = useState<{
    moves: number;
    best: number;
    isNewBest: boolean;
    stars: number;
    streak: number;
    milestoneLabel?: string;
    bonusRewardText?: string;
    nextUnlock?: NextUnlockProgress | null;
  }>({ moves: 0, best: 0, isNewBest: false, stars: 1, streak: 0, nextUnlock: null });
  const [pauseOpen, setPauseOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [dailyCalOpen, setDailyCalOpen] = useState(false);
  const [hintLoading, setHintLoading] = useState(false);
  const [confirmKind, setConfirmKind] = useState<RewardKind | null>(null);
  const [toast, setToast] = useState<{ key: number; text: string } | null>(null);
  const [flowCallout, setFlowCallout] = useState<(FlowCallout & { key: number }) | null>(null);
  const [banner, setBanner] = useState<{ key: number; text: string } | null>(null);
  const [bossBanner, setBossBanner] = useState<{ key: number; info: MilestoneInfo; level: number } | null>(null);
  const [chapterCard, setChapterCard] = useState<{ key: number; index: number; name: string; tier: string } | null>(null);
  const [extraUsed, setExtraUsed] = useState(0);
  const [undosRemaining, setUndosRemaining] = useState(FREE_UNDOS_PER_LEVEL);
  const [skipAdProgress, setSkipAdProgress] = useState<0 | 1>(0);
  const [tutStep, setTutStep] = useState<0 | 1 | null>(null);
  const [flashes, setFlashes] = useState<Record<number, number>>({});
  const [shakes, setShakes] = useState<Record<number, number>>({});
  const [gulps, setGulps] = useState<Record<number, number>>({});
  const [completeSignals, setCompleteSignals] = useState<Record<number, number>>({});
  const [winFlash, setWinFlash] = useState(0);
  const [showKeyHints, setShowKeyHints] = useState(false);
  const [vw, setVw] = useState(() => window.innerWidth);
  const [vh, setVh] = useState(() => window.innerHeight);
  const [playfieldBounds, setPlayfieldBounds] = useState<PlayfieldBounds | null>(null);

  const stageScale = useMemo(() => computeStageScale(vw, vh), [vw, vh]);
  const scaleRef = useRef(stageScale);

  const hydratedRef = useRef(false);
  const pausedRef = useRef(false);
  const busyRef = useRef(false);
  const playfieldRef = useRef<HTMLElement | null>(null);
  const reducedMotionRef = useRef(reducedMotion);
  const capStyleRef = useRef(cosmetics.cap);
  const lastChapterRef = useRef<number>(0);
  const levelStartMsRef = useRef<number>(Date.now());
  const pauseStartedAtRef = useRef<number | null>(null);
  const pourPauseOffsetRef = useRef<number>(0);
  const pourPausedAtRef = useRef<number | null>(null);
  const queuedTapRef = useRef<number | null>(null);
  const flowChainRef = useRef<FlowChainState>(FLOW_CHAIN_IDLE);

  useEffect(() => {
    scaleRef.current = stageScale;
  }, [stageScale]);

  useEffect(() => {
    const paused = hostPaused || adPaused;
    pausedRef.current = paused;
    if (paused) {
      if (pauseStartedAtRef.current === null) {
        pauseStartedAtRef.current = Date.now();
      }
      audioManager.stopPour(false);
    } else if (pauseStartedAtRef.current !== null) {
      levelStartMsRef.current += Date.now() - pauseStartedAtRef.current;
      pauseStartedAtRef.current = null;
      wakeCanvasRef.current();
    }
  }, [hostPaused, adPaused]);

  useEffect(() => {
    audioManager.setAdPaused(adPaused || isAdShowing);
  }, [adPaused, isAdShowing]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    capStyleRef.current = cosmetics.cap;
  }, [cosmetics.cap]);

  /* ---------- refs ---------- */
  const bottleEls = useRef<Array<HTMLDivElement | null>>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const blobsRef = useRef<Blob[]>([]);
  const shakeRef = useRef<{ until: number; dur: number; power: number } | null>(null);
  const movesRef = useRef(0);
  const pourTimers = useRef<number[]>([]);
  const uiTimers = useRef<number[]>([]);
  const epochRef = useRef(0);
  const defRef = useRef<LevelDef | null>(null);
  const dailyRef = useRef<DailyDef | null>(null);
  const dailyClearedRef = useRef(false);
  const hapticsRef = useRef(haptics);
  const dealRef = useRef<Deal>([]);
  const historyRef = useRef<Deal[]>([]);
  const undosRemainingRef = useRef<number>(FREE_UNDOS_PER_LEVEL);
  const skipAdProgressRef = useRef<0 | 1>(0);
  const extraUsedRef = useRef<number>(0);
  const pourRef = useRef<PourState | null>(null);
  const hintRef = useRef<Hint | null>(null);
  const hintComboRef = useRef<HintComboState>(HINT_COMBO_IDLE);
  const handleBottleRef = useRef<(i: number, e?: ReactPointerEvent<HTMLDivElement>) => void>(() => {});
  const wakeCanvasRef = useRef<() => void>(() => {});

  useEffect(() => {
    dealRef.current = deal;
  }, [deal]);

  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  useEffect(() => {
    undosRemainingRef.current = undosRemaining;
  }, [undosRemaining]);

  useEffect(() => {
    skipAdProgressRef.current = skipAdProgress;
  }, [skipAdProgress]);

  useEffect(() => {
    extraUsedRef.current = extraUsed;
  }, [extraUsed]);

  useEffect(() => {
    pourRef.current = pour;
    if (pour) wakeCanvasRef.current();
  }, [pour]);

  useEffect(() => {
    hintRef.current = hint;
    if (hint) wakeCanvasRef.current();
  }, [hint]);

  const weatherRef = useRef<{ palette: string[]; kind: ParticleKind; sparkles: boolean; sparkleColor: string }>({
    palette: ["#ff5ea8", "#f5ad16", "#6aa312", "#e86a1a", "#2ba3bd", "#d94f8f", "#8a5bd6", "#ffffff"],
    kind: "sprinkle",
    sparkles: false,
    sparkleColor: "#f0930b",
  });

  const buzz = useCallback((pattern: number | number[]) => {
    if (!hapticsRef.current) return;
    try {
      navigator.vibrate?.(pattern);
    } catch {
      /* ignore */
    }
  }, []);

  const pushParticles = useCallback((items: Particle[]) => {
    const arr = particlesRef.current;
    arr.push(...items);
    if (arr.length > MAX_PARTICLES) {
      arr.splice(0, arr.length - MAX_PARTICLES);
    }
    wakeCanvasRef.current();
  }, []);

  /* ---------- boot + Playgama Bridge lifecycle ---------- */

  useEffect(() => {
    let cancelled = false;
    let bootTimer: number | null = null;

    const uninstallAudioUnlock = audioManager.installUnlockListeners();
    const unsubMute = audioManager.onMuteChange((m) => setMuted(m));

    const applyVisibility = (hidden: boolean) => {
      setHostPaused(hidden);
      audioManager.setVisibilityPaused(hidden);
      if (hidden) {
        audioManager.stopPour();
        flushAll();
      } else {
        wakeCanvasRef.current();
      }
    };

    const applyPlatformAudio = (enabled: boolean) => {
      setHostMuted(!enabled);
      audioManager.setPlatformAudioEnabled(enabled);
    };

    const unsubVis = onBridgeVisibilityChange(applyVisibility);
    const unsubAudio = onBridgeAudioChange(applyPlatformAudio);

    const onDocVis = () => {
      applyVisibility(document.visibilityState === "hidden");
    };
    const onPageHide = () => {
      applyVisibility(true);
    };
    document.addEventListener("visibilitychange", onDocVis);
    window.addEventListener("pagehide", onPageHide);

    const onResize = () => {
      setVw(Math.round(window.innerWidth));
      setVh(Math.round(window.innerHeight));
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    window.visualViewport?.addEventListener("resize", onResize);

    const q = new URLSearchParams(window.location.search);
    const autoStart = q.get("autostart") === "1";

    void (async () => {
      await initPlaygamaBridge();
      if (cancelled) return;

      audioManager.bindPlaygamaBridgeAudioEvents();
      applyPlatformAudio(isPlatformAudioEnabled());
      applyVisibility(isGameHidden() || document.visibilityState === "hidden");
      setRewardedSupported(isRewardedAvailable());
      setRewardedDisabledByHost(isRewardedDisabledByHost());
      setRewardedLocalPreview(isRewardedLocalPreview());

      const bundle = await hydrateSaves();
      if (cancelled) return;

      const persistedMute = audioManager.readPersistedMute();
      const persistedSfx = audioManager.readPersistedSfx();
      const persistedMusic = audioManager.readPersistedMusic();
      const initialMuted = persistedMute !== null ? persistedMute : false;
      const initialSfx = persistedSfx !== null ? persistedSfx : bundle.settings.sound;
      const initialMusic = persistedMusic !== null ? persistedMusic : bundle.settings.music;

      setProgress(bundle.progress);
      setMuted(initialMuted);
      setSfxOn(initialSfx);
      setMusic(initialMusic);
      setHaptics(bundle.settings.haptics);
      setTutDone(bundle.settings.tutDone);
      setColorBlind(bundle.settings.colorBlind);
      setReducedMotion(bundle.settings.reducedMotion);
      setDailySave(bundle.daily);
      setMidSave(bundle.mid);
      setCosmetics(bundle.cosmetics);
      setStats(bundle.stats);
      setPowerups(bundle.powerups);
      audioManager.setMuted(initialMuted, false);
      audioManager.setSfxEnabled(initialSfx, false);
      audioManager.setBgmEnabled(initialMusic, false);
      hydratedRef.current = true;

      track("session_started", {});

      const finishBoot = () => {
        if (cancelled) return;
        setBoot(false);
        sendGameReady();
        audioManager.bindPlaygamaBridgeAudioEvents();
      };

      if (autoStart) {
        finishBoot();
      } else {
        bootTimer = window.setTimeout(finishBoot, 420);
      }
    })();

    return () => {
      cancelled = true;
      if (bootTimer !== null) window.clearTimeout(bootTimer);
      uninstallAudioUnlock();
      unsubMute();
      unsubVis();
      unsubAudio();
      document.removeEventListener("visibilitychange", onDocVis);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
    };
  }, []);

  /* mirror game state to body dataset */
  useEffect(() => {
    const state = boot
      ? "boot"
      : hostPaused || adPaused
        ? "paused"
        : campaignComplete
          ? "campaign_complete"
          : winOpen
            ? "win"
            : mode === "play"
              ? "playing"
              : mode === "campaign"
                ? "campaign"
                : "title";
    document.body.dataset.state = state;
  }, [boot, hostPaused, adPaused, winOpen, campaignComplete, mode]);

  /* warm upcoming levels after boot & entrance animations settle */
  useEffect(() => {
    if (boot) return;
    const t = window.setTimeout(() => {
      warmLevels(progress.unlocked, 3);
    }, 800);
    return () => window.clearTimeout(t);
  }, [boot, progress.unlocked]);

  /* ---------- settings persistence ---------- */

  useEffect(() => {
    hapticsRef.current = haptics;
    audioManager.setMuted(muted, hydratedRef.current);
    audioManager.setSfxEnabled(sfxOn, hydratedRef.current);
    audioManager.setBgmEnabled(music, hydratedRef.current);
    if (!hydratedRef.current) return;
    saveSettings({
      v: 3,
      sound: sfxOn,
      music,
      haptics,
      adPersonalization: true,
      tutDone,
      quickPour: false,
      colorBlind,
      reducedMotion,
    });
  }, [muted, sfxOn, music, haptics, tutDone, colorBlind, reducedMotion]);

  /* ---------- ResizeObserver on unscaled 430x844 playfield container ---------- */

  useEffect(() => {
    if (mode !== "play") {
      setPlayfieldBounds(null);
      return;
    }
    const el = playfieldRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const measure = () => {
      const rw = Math.round(el.clientWidth);
      const rh = Math.round(el.clientHeight);
      if (rw <= 0 || rh <= 0) return;
      setPlayfieldBounds((prev) => (prev && prev.width === rw && prev.height === rh ? prev : { width: rw, height: rh }));
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode]);

  /* ---------- smooth pour liquid fill animation (pause-safe) ---------- */

  useEffect(() => {
    if (!pour) {
      pourPauseOffsetRef.current = 0;
      pourPausedAtRef.current = null;
      setPourFraction(0);
      return;
    }
    if (hostPaused || adPaused) {
      if (pourPausedAtRef.current === null) {
        pourPausedAtRef.current = performance.now();
      }
      return;
    }
    if (pourPausedAtRef.current !== null) {
      pourPauseOffsetRef.current += performance.now() - pourPausedAtRef.current;
      pourPausedAtRef.current = null;
    }

    let raf = 0;
    const tick = () => {
      if (pausedRef.current) return;
      const elapsed = Math.max(0, performance.now() - pour.startedAt - pourPauseOffsetRef.current);
      const p = clamp(elapsed / Math.max(120, pour.durationMs), 0, 1);
      setPourFraction(easeInOut(p));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pour, hostPaused, adPaused]);

  /* ---------- fx helpers ---------- */

  const splash = useCallback(
    (x: number, y: number, color: string, n: number) => {
      if (reducedMotionRef.current) return;
      const batch: Particle[] = [];
      for (let i = 0; i < n; i++) {
        batch.push({
          x,
          y,
          vx: (Math.random() * 2 - 1) * 145,
          vy: -Math.random() * 165 - 35,
          life: 0,
          ttl: 0.42 + Math.random() * 0.25,
          size: 1.5 + Math.random() * 2.4,
          color,
          grav: 640,
          shape: 0,
          rot: 0,
          vrot: 0,
        });
      }
      batch.push({ x, y, vx: 0, vy: 0, life: 0, ttl: 0.3, size: 6, color, grav: 0, shape: 2, rot: 0, vrot: 0 });
      for (let i = 0; i < 2; i++) {
        batch.push({
          x: x + (Math.random() * 2 - 1) * 12,
          y: y + 6,
          vx: (Math.random() * 2 - 1) * 12,
          vy: -28 - Math.random() * 36,
          life: 0,
          ttl: 0.6 + Math.random() * 0.3,
          size: 1.5 + Math.random() * 1.8,
          color: "rgba(235,250,255,0.9)",
          grav: -55,
          shape: 3,
          rot: 0,
          vrot: 0,
        });
      }
      pushParticles(batch);
    },
    [pushParticles],
  );

  const confetti = useCallback(
    (x: number, y: number, big = false) => {
      if (reducedMotionRef.current) return;
      const n = big ? 24 : 14;
      const batch: Particle[] = [];
      for (let i = 0; i < n; i++) {
        const liq = LIQUIDS[i % LIQUIDS.length];
        batch.push({
          x,
          y,
          vx: (Math.random() * 2 - 1) * (big ? 300 : 210),
          vy: -Math.random() * (big ? 440 : 320) - 110,
          life: 0,
          ttl: 0.9 + Math.random() * 0.7,
          size: 2.5 + Math.random() * 3.2,
          color: liq.color,
          grav: 620,
          shape: Math.random() < 0.55 ? 1 : 0,
          rot: Math.random() * 6.3,
          vrot: (Math.random() * 2 - 1) * 14,
        });
      }
      pushParticles(batch);
    },
    [pushParticles],
  );

  const doShake = useCallback((power: number) => {
    if (reducedMotionRef.current) return;
    shakeRef.current = { until: performance.now() + 280, dur: 280, power };
    wakeCanvasRef.current();
  }, []);

  const bumpFlash = useCallback((i: number) => setFlashes((f) => ({ ...f, [i]: (f[i] ?? 0) + 1 })), []);
  const bumpShake = useCallback((i: number) => setShakes((s) => ({ ...s, [i]: (s[i] ?? 0) + 1 })), []);
  const bumpGulp = useCallback((i: number) => setGulps((s) => ({ ...s, [i]: (s[i] ?? 0) + 1 })), []);
  const bumpComplete = useCallback((i: number) => setCompleteSignals((s) => ({ ...s, [i]: (s[i] ?? 0) + 1 })), []);

  const ripple = useCallback(
    (x: number, y: number) => {
      if (reducedMotionRef.current) return;
      pushParticles([
        {
          x,
          y,
          vx: 0,
          vy: 0,
          life: 0,
          ttl: 0.3,
          size: 7,
          color: "rgba(240,250,255,0.8)",
          grav: 0,
          shape: 2,
          rot: 0,
          vrot: 0,
          ratio: 1,
        },
      ]);
    },
    [pushParticles],
  );

  const scheduleUiTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      uiTimers.current = uiTimers.current.filter((t) => t !== id);
      fn();
    }, ms);
    uiTimers.current.push(id);
  }, []);

  const showToast = useCallback(
    (text: string) => {
      const key = Date.now() + Math.random();
      setToast({ key, text });
      scheduleUiTimer(() => setToast((t) => (t && t.key === key ? null : t)), 2400);
    },
    [scheduleUiTimer],
  );

  const showBanner = useCallback(
    (text: string) => {
      const key = Date.now() + Math.random();
      setBanner({ key, text });
      scheduleUiTimer(() => setBanner((b) => (b && b.key === key ? null : b)), 1800);
    },
    [scheduleUiTimer],
  );

  const triggerChapterCard = useCallback(
    (index: number, name: string, tier: string) => {
      const key = Date.now() + Math.random();
      setChapterCard({ key, index, name, tier });
      scheduleUiTimer(() => setChapterCard((c) => (c && c.key === key ? null : c)), 2700);
    },
    [scheduleUiTimer],
  );

  const triggerBossBanner = useCallback(
    (info: MilestoneInfo, lvl: number) => {
      const key = Date.now() + Math.random();
      setBossBanner({ key, info, level: lvl });
      audioManager.playBossIntro(info.tier === "god");
      scheduleUiTimer(() => setBossBanner((b) => (b && b.key === key ? null : b)), 3200);
    },
    [scheduleUiTimer],
  );

  /* ---------- high-DPI battery-friendly canvas engine ---------- */

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext("2d");
    if (!g) return;
    let raf = 0;
    let running = false;

    const getStageSize = () => ({
      w: LOGICAL_STAGE_WIDTH,
      h: LOGICAL_STAGE_HEIGHT,
    });

    const initSize = getStageSize();
    const motes = Array.from({ length: 12 }, (_, i) => ({
      x: Math.random() * initSize.w,
      y: Math.random() * initSize.h,
      len: 3.5 + Math.random() * 4,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 1.2,
      spd: 7 + Math.random() * 13,
      phase: Math.random() * Math.PI * 2,
      ci: i,
      r: 1.4 + Math.random() * 2,
      alpha: 0.16 + Math.random() * 0.18,
    }));
    const sparkles = Array.from({ length: 5 }, () => ({
      x: Math.random() * initSize.w,
      y: Math.random() * initSize.h * 0.8,
      r: 2.2 + Math.random() * 2.4,
      phase: Math.random() * Math.PI * 2,
      spd: 0.7 + Math.random() * 1.1,
    }));

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const { w, h } = getStageSize();
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("resize", resize);
    const stageEl = stageRef.current;
    const ro = typeof ResizeObserver !== "undefined" && stageEl ? new ResizeObserver(resize) : null;
    if (ro && stageEl) ro.observe(stageEl);

    let last = performance.now();

    const loop = (now: number) => {
      if (pausedRef.current) {
        running = false;
        raf = 0;
        return;
      }

      const hasDynamicWork =
        blobsRef.current.length > 0 ||
        particlesRef.current.length > 0 ||
        pourRef.current !== null ||
        hintRef.current !== null ||
        (shakeRef.current !== null && now < shakeRef.current.until);

      const { w: W, h: H } = getStageSize();

      // Battery optimization: if reducedMotion is active and no pour/hint/particle is live, sleep cleanly
      if (reducedMotionRef.current && !hasDynamicWork) {
        g.clearRect(0, 0, W, H);
        running = false;
        raf = 0;
        return;
      }

      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      g.clearRect(0, 0, W, H);

      // chapter weather (skipped in reducedMotion)
      if (!reducedMotionRef.current) {
        const wx = weatherRef.current;
        g.lineCap = "round";
        for (const s of motes) {
          const rising = wx.kind === "dot" || wx.kind === "ember";
          if (rising) {
            s.y -= s.spd * dt;
            s.phase += dt * 2;
            if (s.y < -14) {
              s.y = H + 14;
              s.x = Math.random() * W;
            }
          } else {
            s.y += s.spd * (wx.kind === "flake" ? 0.55 : 1) * dt;
            s.rot += s.vr * dt;
            s.phase += dt * 1.4;
            if (s.y > H + 14) {
              s.y = -14;
              s.x = Math.random() * W;
            }
          }
          const color = wx.palette[s.ci % wx.palette.length];
          const xw = wx.kind === "flake" ? s.x + Math.sin(s.phase) * 12 : s.x + (rising ? Math.sin(s.phase) * 6 : 0);
          g.globalAlpha = s.alpha;
          if (wx.kind === "sprinkle") {
            g.strokeStyle = color;
            g.lineWidth = 2.8;
            g.beginPath();
            g.moveTo(xw - Math.cos(s.rot) * s.len * 0.5, s.y - Math.sin(s.rot) * s.len * 0.5);
            g.lineTo(xw + Math.cos(s.rot) * s.len * 0.5, s.y + Math.sin(s.rot) * s.len * 0.5);
            g.stroke();
          } else if (wx.kind === "ember") {
            g.fillStyle = color;
            g.globalAlpha = s.alpha * 0.3;
            g.beginPath();
            g.arc(xw, s.y, s.r * 2.2, 0, Math.PI * 2);
            g.fill();
            g.globalAlpha = Math.min(0.88, s.alpha + 0.25);
            g.beginPath();
            g.arc(xw, s.y, s.r, 0, Math.PI * 2);
            g.fill();
          } else {
            g.fillStyle = color;
            g.beginPath();
            g.arc(xw, s.y, wx.kind === "flake" ? s.r * 0.8 : s.r, 0, Math.PI * 2);
            g.fill();
            if (wx.kind === "dot") {
              g.globalAlpha = s.alpha * 0.75;
              g.fillStyle = "#ffffff";
              g.beginPath();
              g.arc(xw - s.r * 0.3, s.y - s.r * 0.3, Math.max(0.5, s.r * 0.25), 0, Math.PI * 2);
              g.fill();
            }
          }
        }

        if (wx.sparkles) {
          for (const s of sparkles) {
            s.phase += s.spd * dt;
            const a = Math.max(0, Math.sin(s.phase)) * 0.52;
            if (a <= 0.02) continue;
            g.globalAlpha = a;
            g.strokeStyle = wx.sparkleColor;
            g.lineWidth = 1.5;
            g.beginPath();
            g.moveTo(s.x - s.r, s.y);
            g.lineTo(s.x + s.r, s.y);
            g.moveTo(s.x, s.y - s.r);
            g.lineTo(s.x, s.y + s.r);
            g.stroke();
          }
        }
        g.globalAlpha = 1;
      }

      // flying liquid droplets
      const keep: Blob[] = [];
      for (const b of blobsRef.current) {
        const t = (now - b.t0) / b.dur;
        if (t >= 1) {
          splash(b.tx, b.ty, b.color, 6);
          b.onLand();
          continue;
        }
        const cx = (b.sx + b.tx) / 2;
        const cy = Math.min(b.sy, b.ty) - 56;
        const px = (tt: number) => (1 - tt) * (1 - tt) * b.sx + 2 * (1 - tt) * tt * cx + tt * tt * b.tx;
        const py = (tt: number) => (1 - tt) * (1 - tt) * b.sy + 2 * (1 - tt) * tt * cy + tt * tt * b.ty;

        g.fillStyle = b.color;
        g.globalAlpha = 0.88;
        g.beginPath();
        g.ellipse(px(t), py(t), 4.8, 6.6, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = b.light;
        g.globalAlpha = 0.78;
        g.beginPath();
        g.arc(px(t) - 1.5, py(t) - 2, 1.8, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
        keep.push(b);
      }
      blobsRef.current = keep;

      // continuous pour ribbon styled by equipped Cap/Trail cosmetic
      const pr = pourRef.current;
      if (pr && pr.arrived < pr.total) {
        const liq = LIQUIDS[pr.color];
        const sx = pr.origin.x;
        const sy = pr.origin.y;
        const tx = pr.target.x;
        const ty = pr.target.y;
        const cx = (sx + tx) / 2;
        const cy = Math.min(sy, ty) - 58;
        const elapsed = (now - pr.startedAt) / Math.max(100, pr.durationMs);
        const fade = clamp(elapsed * 4, 0.2, 1) * clamp((1.15 - elapsed) * 3, 0, 1);
        const pts: Array<[number, number]> = [];
        for (let s = 0; s <= 12; s++) {
          const tt = s / 12;
          const wob = s === 0 || s === 12 ? 0 : Math.sin(now * 0.026 + s * 1.4) * 1.8;
          pts.push([
            (1 - tt) * (1 - tt) * sx + 2 * (1 - tt) * tt * cx + tt * tt * tx + wob,
            (1 - tt) * (1 - tt) * sy + 2 * (1 - tt) * tt * cy + tt * tt * ty,
          ]);
        }
        const strokePath = () => {
          g.beginPath();
          g.moveTo(pts[0][0], pts[0][1]);
          for (let s = 1; s < pts.length; s++) g.lineTo(pts[s][0], pts[s][1]);
          g.stroke();
        };
        g.lineCap = "round";
        g.lineJoin = "round";
        g.strokeStyle = liq.color;
        g.globalAlpha = 0.88 * fade;
        g.lineWidth = 5.6;
        strokePath();
        g.strokeStyle = capStyleRef.current === "gold" ? "#fff2a6" : capStyleRef.current === "crystal" ? "#ffffff" : liq.light;
        g.globalAlpha = 0.65 * fade;
        g.lineWidth = 2;
        strokePath();

        // Cosmetic trail accents along the stream
        if (!reducedMotionRef.current && capStyleRef.current !== "wooden") {
          for (let k = 2; k < pts.length - 1; k += 3) {
            const [qx, qy] = pts[k];
            const ox = Math.sin(now * 0.015 + k * 2) * 5;
            const oy = Math.cos(now * 0.015 + k * 2) * 5;
            if (capStyleRef.current === "coral") {
              g.strokeStyle = "rgba(220,250,255,0.85)";
              g.lineWidth = 1.4;
              g.beginPath();
              g.arc(qx + ox, qy + oy, 2.6, 0, Math.PI * 2);
              g.stroke();
            } else {
              g.fillStyle = capStyleRef.current === "gold" ? "#ffd23f" : "#ffffff";
              g.globalAlpha = 0.85 * fade;
              g.beginPath();
              g.arc(qx + ox, qy + oy, 2.2, 0, Math.PI * 2);
              g.fill();
            }
          }
        }
        g.globalAlpha = 1;
      }

      // particles
      const alive: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life >= p.ttl) continue;
        p.vy += p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        const a = 1 - p.life / p.ttl;
        if (p.shape === 2) {
          const r = p.size + (p.life / p.ttl) * 32;
          g.globalAlpha = a * 0.78;
          g.strokeStyle = p.color;
          g.lineWidth = 2.2;
          g.beginPath();
          g.ellipse(p.x, p.y, r, r * (p.ratio ?? 0.4), 0, 0, Math.PI * 2);
          g.stroke();
        } else if (p.shape === 3) {
          g.globalAlpha = a * 0.78;
          g.strokeStyle = p.color;
          g.lineWidth = 1.2;
          g.beginPath();
          g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          g.stroke();
        } else {
          g.globalAlpha = Math.max(0, a);
          g.fillStyle = p.color;
          if (p.shape === 1) {
            g.save();
            g.translate(p.x, p.y);
            g.rotate(p.rot);
            g.fillRect(-p.size, -p.size * 0.35, p.size * 2, p.size * 0.7);
            g.restore();
          } else {
            g.beginPath();
            g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            g.fill();
          }
        }
        alive.push(p);
      }
      g.globalAlpha = 1;
      particlesRef.current = alive;

      const s = shakeRef.current;
      const shakeTarget = playfieldRef.current;
      if (shakeTarget) {
        if (s && now < s.until && !reducedMotionRef.current) {
          const k = (s.until - now) / s.dur;
          const p = s.power * k;
          shakeTarget.style.transform = `translate(${(Math.random() * 2 - 1) * p}px, ${(Math.random() * 2 - 1) * p * 0.7}px)`;
        } else if (shakeTarget.style.transform) {
          shakeTarget.style.transform = "";
        }
      }

      raf = requestAnimationFrame(loop);
    };

    const wake = () => {
      if (running || pausedRef.current) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    wakeCanvasRef.current = wake;
    wake();

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("resize", resize);
    };
  }, [splash]);

  // Wake canvas when unpausing or turning off reducedMotion
  useEffect(() => {
    if (!hostPaused && !adPaused) {
      wakeCanvasRef.current();
    }
  }, [hostPaused, adPaused, reducedMotion]);

  /* ---------- timers & teardown ---------- */

  const clearTimers = useCallback(() => {
    pourTimers.current.forEach((t) => window.clearTimeout(t));
    pourTimers.current = [];
    audioManager.stopPour();
  }, []);

  useEffect(
    () => () => {
      clearTimers();
      uiTimers.current.forEach((t) => window.clearTimeout(t));
      uiTimers.current = [];
      cancelWarm();
      flushAll();
      flushLevelCache();
      audioManager.dispose();
    },
    [clearTimers],
  );

  /* ---------- level flow ---------- */

  const resetBoard = useCallback(() => {
    clearTimers();
    blobsRef.current = [];
    hintComboRef.current = HINT_COMBO_IDLE;
    setHintCombo(HINT_COMBO_IDLE);
    flowChainRef.current = FLOW_CHAIN_IDLE;
    setFlowCallout(null);
    queuedTapRef.current = null;
    setPour(null);
    setPourFraction(0);
    setSelected(null);
    setHint(null);
    setWinOpen(false);
    setCampaignComplete(false);
    busyRef.current = false;
    setBusy(false);
    setHistory([]);
    historyRef.current = [];
    setMoves(0);
    movesRef.current = 0;
    setExtraUsed(0);
    extraUsedRef.current = 0;
    setUndosRemaining(FREE_UNDOS_PER_LEVEL);
    undosRemainingRef.current = FREE_UNDOS_PER_LEVEL;
    setSkipAdProgress(0);
    skipAdProgressRef.current = 0;
    levelStartMsRef.current = Date.now();
  }, [clearTimers]);

  const startCareerLevel = useCallback(
    async (id: number, resume: MidSave | null) => {
      const ep = ++epochRef.current;
      resetBoard();
      setGenError(null);
      setDealing(id);

      let settled = false;
      let timedOut = false;
      const timeout = window.setTimeout(() => {
        if (!settled && epochRef.current === ep) {
          timedOut = true;
          settled = true;
          setDealing(null);
          setGenError(id);
        }
      }, 20000);

      try {
        const def = await getLevelDef(id);
        window.clearTimeout(timeout);
        if (timedOut || epochRef.current !== ep) return;
        settled = true;
        defRef.current = def;
        dailyRef.current = null;
        setLevel(id);
        setPar(def.par);
        setPlayMode("career");
        setMode("play");
        if (resume && resume.level === id) {
          const restoredHist = resume.history.map(deserializeDeal);
          const restoredUndos =
            typeof resume.undosRemaining === "number" && Number.isFinite(resume.undosRemaining)
              ? clamp(Math.round(resume.undosRemaining), 0, 9)
              : FREE_UNDOS_PER_LEVEL;
          setDeal(deserializeDeal(resume.deal));
          setHistory(restoredHist);
          historyRef.current = restoredHist;
          setMoves(resume.moves);
          movesRef.current = resume.moves;
          setExtraUsed(resume.extraUsed);
          extraUsedRef.current = resume.extraUsed;
          setUndosRemaining(restoredUndos);
          undosRemainingRef.current = restoredUndos;
          track("level_started", { level: id, resumed: true });
        } else {
          setDeal(freshDeal(def));
          track("level_started", { level: id, tier: def.tier, par: def.par });
        }

        const ch = chapterForLevel(id);
        const milestone = milestoneForLevel(id);
        if (milestone) {
          triggerBossBanner(milestone, id);
          lastChapterRef.current = ch.index;
        } else {
          if (lastChapterRef.current !== ch.index) {
            lastChapterRef.current = ch.index;
            if (id > 3) {
              triggerChapterCard(ch.index, ch.name, ch.eraLabel);
            }
          }
          showBanner(id <= 3 ? `Tutorial ${id}/3 · learn the pour` : `Ch. ${ch.index} · ${ch.name}`);
        }
        if (!tutDone) setTutStep(id === 1 ? 0 : null);
        else if (id === 2)
          scheduleUiTimer(() => {
            if (epochRef.current === ep) showBanner("Tip · 5 free Undos per level — Restart is always free");
          }, 2100);
        else if (id === 3)
          scheduleUiTimer(() => {
            if (epochRef.current === ep) showBanner("Tip · Drag bottles or toggle Quick-Pour in Menu");
          }, 2100);
        setDealing(null);
        warmLevels(id + 1, 3);
      } catch {
        window.clearTimeout(timeout);
        if (timedOut || epochRef.current !== ep) return;
        settled = true;
        setDealing(null);
        setGenError(id);
      }
    },
    [resetBoard, showBanner, triggerBossBanner, triggerChapterCard, tutDone, scheduleUiTimer],
  );

  const startDaily = useCallback(
    (dateKey = todayKey()) => {
      const ep = ++epochRef.current;
      resetBoard();
      setGenError(null);
      setDailyCalOpen(false);
      setActiveDailyDate(dateKey);
      setDealing("daily");

      let settled = false;
      let timedOut = false;
      const timeout = window.setTimeout(() => {
        if (!settled && epochRef.current === ep) {
          timedOut = true;
          settled = true;
          setDealing(null);
          showToast("Daily is taking a while — tap Daily again to retry");
        }
      }, 20000);

      void (async () => {
        try {
          const def = await getDailyDef(dateKey);
          window.clearTimeout(timeout);
          if (timedOut || epochRef.current !== ep) return;
          settled = true;
          dailyRef.current = def;
          defRef.current = null;
          dailyClearedRef.current = false;
          setLevel(0);
          setPar(def.par);
          setDeal(def.deal.map((b) => ({ ...b, units: [...b.units] })));
          setPlayMode("daily");
          setMode("play");
          showBanner(`Daily · ${dateKey} · ${TIER_LABEL[def.tier]} · #${def.slot}/${DAILY_POOL_SIZE}`);
          track("daily_started", { tier: def.tier, level: def.levelId, slot: def.slot });
          setDealing(null);
        } catch {
          window.clearTimeout(timeout);
          if (timedOut || epochRef.current !== ep) return;
          settled = true;
          setDealing(null);
          showToast("Couldn't deal that puzzle — tap Daily to retry");
        }
      })();
    },
    [resetBoard, showBanner, showToast],
  );

  const persistMid = useCallback(
    (d: Deal, mv: number, hist: Deal[], extra: number, undos = undosRemainingRef.current) => {
      if (playMode !== "career" || mode !== "play" || winOpen || campaignComplete) return;
      saveMid(
        {
          v: 3,
          level,
          deal: serializeDeal(d),
          moves: mv,
          history: hist.slice(-40).map(serializeDeal),
          extraUsed: extra,
          undosRemaining: undos,
          ts: Date.now(),
        },
        true,
      );
    },
    [playMode, mode, winOpen, campaignComplete, level],
  );

  useEffect(() => {
    if (deal.length > 0) persistMid(deal, moves, history, extraUsed, undosRemaining);
  }, [deal, moves, history, extraUsed, undosRemaining, persistMid]);

  /* ---------- pour choreography + bottle completion + tap-ahead buffering ---------- */

  const finishPour = useCallback(
    (next: Deal, toIdx: number, wasTargetComplete: boolean, ep: number) => {
      if (epochRef.current !== ep) return;
      setPour(null);
      setPourFraction(0);
      busyRef.current = false;
      setBusy(false);
      audioManager.stopPour(true);

      if (tutStep === 1) {
        setTutStep(null);
        setTutDone(true);
      }

      // Check individual bottle completion micro-celebration!
      const targetNow = next[toIdx];
      const justCompletedBottle = targetNow && !wasTargetComplete && isBottleFullSorted(targetNow);
      if (justCompletedBottle) {
        const completedCountNow = next.filter(isBottleFullSorted).length;
        bumpComplete(toIdx);
        audioManager.playBottleComplete(Math.max(0, completedCountNow - 1));
        buzz([16, 30, 20]);
        const el = bottleEls.current[toIdx];
        if (el) {
          const stRect = stageRef.current?.getBoundingClientRect();
          const s = scaleRef.current || 1;
          const rct = el.getBoundingClientRect();
          confetti(
            (rct.left - (stRect?.left ?? 0) + rct.width / 2) / s,
            (rct.top - (stRect?.top ?? 0) + rct.height * 0.12) / s,
            false,
          );
        }
        setStats((prev) => {
          const updated: StatsSave = { ...prev, bottlesCompleted: prev.bottlesCompleted + 1 };
          saveStats(updated);
          return updated;
        });
        const nextChain = advanceFlowChain(flowChainRef.current, movesRef.current);
        flowChainRef.current = nextChain;
        const callout = flowCalloutForChain(nextChain.count);
        if (callout) {
          const calloutKey = Date.now() + nextChain.count;
          setFlowCallout({ ...callout, key: calloutKey });
          scheduleUiTimer(() => {
            setFlowCallout((cur) => (cur?.key === calloutKey ? null : cur));
          }, 1280);
        }
      }

      if (!isSolved(next)) {
        // Execute buffered tap-ahead seamlessly if the player tapped during the pour!
        const queued = queuedTapRef.current;
        queuedTapRef.current = null;
        if (queued !== null) {
          window.setTimeout(() => {
            if (epochRef.current === ep) handleBottleRef.current(queued);
          }, 0);
        }

        if (hintComboRef.current.remaining > 0) {
          const nextCombo = advanceHintCombo(hintComboRef.current, false);
          hintComboRef.current = nextCombo;
          setHintCombo(nextCombo);
          if (nextCombo.remaining > 0) {
            const epHint = epochRef.current;
            void computeHint(next).then((h) => {
              if (epochRef.current !== epHint || dealRef.current !== next || hintComboRef.current.remaining <= 0) {
                return;
              }
              if (h) {
                setHint(h);
                audioManager.playBubble();
              } else {
                hintComboRef.current = HINT_COMBO_IDLE;
                setHintCombo(HINT_COMBO_IDLE);
                showToast("No winning path left — tap Undo or Restart");
                audioManager.playError();
              }
            });
          }
        }
        return;
      }

      hintComboRef.current = HINT_COMBO_IDLE;
      setHintCombo(HINT_COMBO_IDLE);
      queuedTapRef.current = null;
      const clearMs = Math.max(500, Date.now() - levelStartMsRef.current);
      setStats((prev) => {
        const updated: StatsSave = {
          ...prev,
          fastestClearMs: prev.fastestClearMs === null ? clearMs : Math.min(prev.fastestClearMs, clearMs),
        };
        saveStats(updated);
        return updated;
      });

      const m = movesRef.current;
      const stars = starsFor(m, par);
      track("level_completed", { level: playMode === "daily" ? "daily" : level, moves: m, par });
      track(`star_${stars}`, { level: playMode === "daily" ? "daily" : level });

      let streak = dailySave.streak;
      let best = 0;
      let isNewBest = false;
      let bonusRewardText: string | undefined;
      let milestoneLabel: string | undefined;

      const prevTotalStars = totalStarsEarned(progress);
      let nextUnlock: NextUnlockProgress | null = null;

      if (playMode === "daily") {
        if (!dailyClearedRef.current) {
          dailyClearedRef.current = true;
          const today = todayKey();
          const datePlayed = activeDailyDate || today;
          const prevHist = dailySave.history ?? {};
          const prevEntry = prevHist[datePlayed];
          const updatedHistory = {
            ...prevHist,
            [datePlayed]: {
              stars: prevEntry ? Math.max(prevEntry.stars, stars) : stars,
              moves: prevEntry ? Math.min(prevEntry.moves, m) : m,
              par,
            },
          };

          let nextFreezes = dailySave.freezes ?? 1;
          let nextDate = dailySave.date;
          let nextDone = dailySave.done;

          if (datePlayed === today) {
            if (dailySave.date === today) {
              streak = dailySave.streak;
            } else if (dailySave.date === yesterdayKey()) {
              streak = dailySave.streak + 1;
            } else if (dailySave.streak > 0 && dateDiffDays(dailySave.date, today) === 2 && nextFreezes > 0) {
              // Streak Freeze automatically protects a single missed day!
              nextFreezes -= 1;
              streak = dailySave.streak + 1;
              showToast("Streak Freeze saved your streak!");
            } else {
              streak = 1;
            }
            if (streak > 0 && streak % STREAK_FREEZE_INTERVAL_DAYS === 0 && dailySave.date !== today && nextFreezes < MAX_STREAK_FREEZES) {
              nextFreezes += 1;
              showToast("7-day streak bonus: +1 Streak Freeze!");
            }
            nextDate = today;
            nextDone = true;
          }

          const nextSave = {
            v: 3,
            date: nextDate,
            done: nextDone,
            stars: datePlayed === today ? Math.max(dailySave.date === today ? dailySave.stars : 0, stars) : dailySave.stars,
            moves: datePlayed === today ? m : dailySave.moves,
            streak,
            longestStreak: Math.max(dailySave.longestStreak ?? 0, streak),
            freezes: nextFreezes,
            history: updatedHistory,
          };
          setDailySave(nextSave);
          saveDaily(nextSave);
          if (!prevEntry) {
            let rewardText = "+1 Hint";
            setPowerups((p) => {
              const res = applyDailyFirstClearReward(p);
              rewardText = res.rewardText;
              savePowerups(res.next);
              return res.next;
            });
            milestoneLabel = "Daily Clear";
            bonusRewardText = rewardText;
            showToast("Daily reward: +1 Hint!");
          }
          track("daily_completed", { streak, stars });
        }
        nextUnlock = computeNextUnlockProgress({
          prevStars: prevTotalStars,
          totalStars: prevTotalStars,
          level: Math.min(progress.unlocked, TOTAL_LEVELS),
        });
      } else {
        const key = String(level);
        const prev = progress.best[key];
        isNewBest = prev !== undefined && m < prev.moves;
        const rec = {
          moves: prev ? Math.min(prev.moves, m) : m,
          stars: prev ? Math.max(prev.stars, stars) : stars,
          firstClearedAt: prev?.firstClearedAt ?? Date.now(),
        };
        best = rec.moves;
        const np: ProgressSave = {
          ...progress,
          best: { ...progress.best, [key]: rec },
          unlocked: Math.min(TOTAL_LEVELS + 1, Math.max(progress.unlocked, level + 1)),
        };
        setProgress(np);
        saveProgress(np);
        clearMid();
        nextUnlock = computeNextUnlockProgress({
          prevStars: prevTotalStars,
          totalStars: totalStarsEarned(np),
          level,
        });

        // Rare free drop ONLY on Boss levels (every 10th level): +1 Hint only
        if (prev === undefined) {
          const bossReward = careerClearRewardForLevel(level);
          if (bossReward) {
            setPowerups((p) => {
              const nextP: PowerupsSave = {
                ...p,
                hints: Math.min(9, p.hints + bossReward.hints),
              };
              savePowerups(nextP);
              return nextP;
            });
            const milestone = milestoneForLevel(level);
            milestoneLabel = milestone?.label ?? "Boss Level";
            bonusRewardText = formatMilestoneReward(bossReward);
            showToast(`${milestoneLabel} bonus: ${bonusRewardText}!`);
          }
        }
        setMidSave(null);
      }

      setSkipAdProgress(0);
      skipAdProgressRef.current = 0;
      setWinStats({ moves: m, best, isNewBest, stars, streak, milestoneLabel, bonusRewardText, nextUnlock });
      setWinFlash((k) => k + 1);
      const isFinalLevel = playMode === "career" && level >= TOTAL_LEVELS;
      const epWin = epochRef.current;
      scheduleUiTimer(() => {
        if (epochRef.current !== epWin) return;
        if (isFinalLevel) {
          setCampaignComplete(true);
        } else {
          setWinOpen(true);
        }
        audioManager.playLevelWin();
        buzz([40, 60, 40, 60, 120]);
        const stRect = stageRef.current?.getBoundingClientRect();
        const s = scaleRef.current || 1;
        confetti(LOGICAL_STAGE_WIDTH / 2, LOGICAL_STAGE_HEIGHT * 0.3, true);
        bottleEls.current.forEach((el, i) => {
          if (!el) return;
          const b = next[i];
          if (!b) return;
          scheduleUiTimer(() => {
            if (epochRef.current !== epWin) return;
            const rct = el.getBoundingClientRect();
            const ox = stRect?.left ?? 0;
            const oy = stRect?.top ?? 0;
            confetti(
              (rct.left - ox + rct.width / 2) / s,
              (rct.top - oy + rct.height * 0.2) / s,
            );
          }, 120 + i * 65);
        });
      }, 310);
    },
    [par, playMode, activeDailyDate, level, progress, dailySave, tutStep, confetti, buzz, bumpComplete, showToast, scheduleUiTimer],
  );

  const startPour = useCallback(
    (from: number, to: number) => {
      if (busyRef.current) return;
      const src = deal[from];
      const dst = deal[to];
      if (!src || !dst) return;
      const run = topRun(src);
      if (!run) return;
      const room = dst.capacity - dst.units.length;
      const n = Math.min(run.len, room);
      if (n <= 0) return;

      const fr = bottleEls.current[from]?.getBoundingClientRect();
      const tr = bottleEls.current[to]?.getBoundingClientRect();
      if (!fr || !tr) return;

      const wasTargetComplete = isBottleFullSorted(dst);
      const srcBefore = src.units.length;
      const dstBefore = dst.units.length;

      if (hint && hint.from === from && hint.to === to) {
        track("hint_used", { level });
      }
      setHint(null);

      const stRect = stageRef.current?.getBoundingClientRect();
      const ox = stRect?.left ?? 0;
      const oy = stRect?.top ?? 0;
      const s = scaleRef.current || 1;
      const sx0 = (fr.left - ox + fr.width / 2) / s;
      const sy0 = (fr.top - oy + fr.height * 0.05) / s;
      const tx = (tr.left - ox + tr.width / 2) / s;
      const dir: -1 | 1 = tx >= sx0 ? 1 : -1;
      const dx = Math.abs(tx - sx0) < 8 ? dir * 34 : clamp((tx - sx0) * 0.82, -170, 170);
      const dy = -Math.min(62, (fr.height / s) * 0.28);
      const fillBefore = dst.units.length / dst.capacity;
      const trTop = (tr.top - oy) / s;
      const trH = tr.height / s;
      const ty = trTop + trH * clamp(0.9 - 0.56 * fillBefore, 0.16, 0.9);

      const next = cloneDeal(deal);
      const moved = next[from].units.splice(next[from].units.length - n, n);
      next[to].units.push(...moved);

      const hist = [...history, cloneDeal(deal)].slice(-HISTORY_CAP);
      setHistory(hist);
      historyRef.current = hist;
      setDeal(next);
      dealRef.current = next;
      const mv = moves + 1;
      setMoves(mv);
      movesRef.current = mv;
      setSelected(null);
      busyRef.current = true;
      setBusy(true);
      pourPauseOffsetRef.current = 0;
      pourPausedAtRef.current = null;
      const durationMs = 175 + n * 110 + 180;
      audioManager.playPour(durationMs, clamp(dstBefore / Math.max(1, dst.capacity), 0, 1));
      buzz(10);
      persistMid(next, mv, hist, extraUsed, undosRemainingRef.current);

      setStats((prev) => {
        const updated: StatsSave = { ...prev, totalPours: prev.totalPours + 1 };
        saveStats(updated);
        return updated;
      });

      const ep = epochRef.current;
      setPour({
        from,
        to,
        color: run.color,
        total: n,
        srcBefore,
        dstBefore,
        departed: 0,
        arrived: 0,
        startedAt: performance.now(),
        durationMs,
        shift: { dx, dy, dir },
        origin: { x: sx0 + dx, y: sy0 + dy },
        target: { x: tx, y: ty },
      });

      const liq = LIQUIDS[run.color];
      if (!reducedMotionRef.current) {
        const mouthBurst: Particle[] = [];
        for (let d = 0; d < 5; d++) {
          mouthBurst.push({
            x: sx0 + dx,
            y: sy0 + dy,
            vx: (Math.random() * 2 - 1) * 85,
            vy: -Math.random() * 55 - 10,
            life: 0,
            ttl: 0.28 + Math.random() * 0.22,
            size: 1.4 + Math.random() * 1.9,
            color: d % 2 === 0 ? liq.light : liq.color,
            grav: 520,
            shape: 0,
            rot: 0,
            vrot: 0,
          });
        }
        pushParticles(mouthBurst);
      }

      for (let k = 0; k < n; k++) {
        const t = window.setTimeout(() => {
          if (epochRef.current !== ep) return;
          setPour((p) => (p ? { ...p, departed: p.departed + 1 } : p));
          blobsRef.current.push({
            sx: sx0 + dx,
            sy: sy0 + dy,
            tx,
            ty,
            t0: performance.now(),
            dur: 205,
            color: liq.color,
            light: liq.light,
            onLand: () => {
              if (epochRef.current !== ep) return;
              const landed = k + 1;
              const fill = (dstBefore + landed) / dst.capacity;
              audioManager.playPourGlug(clamp(fill, 0, 1), k);
              buzz(7);
              bumpGulp(to);
              setPour((p) => (p ? { ...p, arrived: p.arrived + 1 } : p));
              if (k === n - 1) {
                pourTimers.current.push(
                  window.setTimeout(() => finishPour(next, to, wasTargetComplete, ep), 135),
                );
              }
            },
          });
          wakeCanvasRef.current();
        }, 165 + k * 105);
        pourTimers.current.push(t);
      }
    },
    [deal, history, moves, extraUsed, hint, level, finishPour, persistMid, buzz, bumpGulp, pushParticles],
  );

  const anyModalOpen =
    winOpen || campaignComplete || pauseOpen || helpOpen || settingsOpen || studioOpen || statsOpen || dailyCalOpen || !!confirmKind;

  const handleBottle = useCallback(
    (i: number, e?: ReactPointerEvent<HTMLDivElement>) => {
      if (anyModalOpen || hostPaused || adPaused || isAdShowing || hintLoading || dealing !== null || mode !== "play") {
        return;
      }

      // Tap-ahead input buffering when a pour is still finishing
      if (busy || busyRef.current) {
        queuedTapRef.current = i;
        return;
      }

      if (e && typeof e.clientX === "number" && typeof e.clientY === "number" && (e.clientX !== 0 || e.clientY !== 0)) {
        const stRect = stageRef.current?.getBoundingClientRect();
        const s = scaleRef.current || 1;
        ripple((e.clientX - (stRect?.left ?? 0)) / s, (e.clientY - (stRect?.top ?? 0)) / s);
      }

      audioManager.init();
      audioManager.startBGM();

      const outcome = resolveBottleTap(deal, selected, i);
      switch (outcome.kind) {
        case "noop":
          return;
        case "empty_tap":
          audioManager.playError();
          bumpShake(i);
          return;
        case "select":
          setSelected(outcome.nextSelected);
          if (tutStep === 0) setTutStep(1);
          audioManager.playTap();
          buzz(8);
          return;
        case "deselect":
          setSelected(null);
          audioManager.playDeselect();
          return;
        case "pour":
          startPour(outcome.from, outcome.to);
          return;
        case "invalid_switch":
          setSelected(outcome.nextSelected);
          bumpShake(i);
          audioManager.playError();
          buzz(10);
          return;
        case "invalid_deselect":
          setSelected(null);
          audioManager.playError();
          bumpFlash(i);
          bumpShake(i);
          doShake(2.8);
          buzz(22);
          return;
      }
    },
    [anyModalOpen, hostPaused, adPaused, isAdShowing, hintLoading, dealing, mode, busy, deal, selected, startPour, bumpFlash, bumpShake, doShake, tutStep, buzz, ripple],
  );

  useEffect(() => {
    handleBottleRef.current = handleBottle;
  }, [handleBottle]);

  /* ---------- player actions ---------- */

  const executeUndoStep = useCallback(
    (nextUndos: number) => {
      const curHist = historyRef.current;
      if (curHist.length === 0) return;
      const prev = curHist[curHist.length - 1];
      const hist = curHist.slice(0, -1);
      const mv = Math.max(0, movesRef.current - 1);
      const cloned = cloneDeal(prev);
      setDeal(cloned);
      dealRef.current = cloned;
      setHistory(hist);
      historyRef.current = hist;
      setMoves(mv);
      movesRef.current = mv;
      setUndosRemaining(nextUndos);
      undosRemainingRef.current = nextUndos;
      setSelected(null);
      setHint(null);
      hintComboRef.current = HINT_COMBO_IDLE;
      setHintCombo(HINT_COMBO_IDLE);
      flowChainRef.current = FLOW_CHAIN_IDLE;
      setFlowCallout(null);
      queuedTapRef.current = null;
      audioManager.stopPour();
      audioManager.playUndo();
      buzz(8);
      persistMid(cloned, mv, hist, extraUsedRef.current, nextUndos);
    },
    [persistMid, buzz],
  );

  const restart = useCallback(() => {
    if (busy || busyRef.current || isAdShowing || hintLoading || dealing !== null) return;
    const base = playMode === "daily" ? dailyRef.current?.deal : defRef.current ? freshDeal(defRef.current) : null;
    if (!base) return;
    clearTimers();
    blobsRef.current = [];
    queuedTapRef.current = null;
    flowChainRef.current = FLOW_CHAIN_IDLE;
    setFlowCallout(null);
    const fresh = base.map((b) => ({ ...b, units: [...b.units] }));
    setDeal(fresh);
    dealRef.current = fresh;
    setHistory([]);
    historyRef.current = [];
    setMoves(0);
    movesRef.current = 0;
    setSelected(null);
    setHint(null);
    hintComboRef.current = HINT_COMBO_IDLE;
    setHintCombo(HINT_COMBO_IDLE);
    setWinOpen(false);
    setCampaignComplete(false);
    setPour(null);
    setPourFraction(0);
    setExtraUsed(0);
    extraUsedRef.current = 0;
    setUndosRemaining(FREE_UNDOS_PER_LEVEL);
    undosRemainingRef.current = FREE_UNDOS_PER_LEVEL;
    levelStartMsRef.current = Date.now();
    audioManager.playTap();
    track("level_replayed", { level: playMode === "daily" ? "daily" : level });
    persistMid(fresh, 0, [], 0, FREE_UNDOS_PER_LEVEL);
  }, [busy, isAdShowing, hintLoading, dealing, playMode, level, clearTimers, persistMid]);

  /* ---------- hint / bottle / skip / undo power-ups & rewarded ad flows ---------- */

  const canOfferRewarded = !rewardedDisabledByHost;

  const grantHint = useCallback(
    (consumeCharge = false) => {
      const board = dealRef.current;
      const ep = epochRef.current;
      setHintLoading(true);
      void computeHint(board).then((h) => {
        setHintLoading(false);
        if (epochRef.current !== ep) return;
        if (h) {
          if (consumeCharge) {
            setPowerups((p) => {
              const nextP = { ...p, hints: Math.max(0, p.hints - 1) };
              savePowerups(nextP);
              return nextP;
            });
          }
          const combo = startHintCombo(h);
          hintComboRef.current = combo;
          setHintCombo(combo);
          setChapterCard(null);
          setBanner(null);
          setHint(h);
          setSelected(null);
          audioManager.playPowerup();
          buzz([15, 25, 15]);
          track("hint_granted", { level, optimal: h.optimal, comboMoves: combo.total });
        } else {
          hintComboRef.current = HINT_COMBO_IDLE;
          setHintCombo(HINT_COMBO_IDLE);
          showToast("No winning path left — tap Undo or Restart");
          audioManager.playError();
        }
      });
    },
    [level, showToast, buzz],
  );

  const grantExtraBottle = useCallback(() => {
    const curExtra = extraUsedRef.current;
    if (curExtra >= MAX_EXTRA_BOTTLES) return;
    const curDeal = dealRef.current;
    const next = [...cloneDeal(curDeal), { id: curDeal.length, capacity: 4, units: [] }];
    const nextExtra = curExtra + 1;
    setDeal(next);
    dealRef.current = next;
    setExtraUsed(nextExtra);
    extraUsedRef.current = nextExtra;
    setSelected(null);
    setHint(null);
    hintComboRef.current = HINT_COMBO_IDLE;
    setHintCombo(HINT_COMBO_IDLE);
    audioManager.playPowerup();
    buzz([18, 30, 18]);
    track("extra_bottle_used", { level, extraUsed: nextExtra });
    persistMid(next, movesRef.current, historyRef.current, nextExtra, undosRemainingRef.current);
  }, [level, persistMid, buzz]);

  const grantSkip = useCallback(() => {
    if (playMode !== "career") return;
    setSkipAdProgress(0);
    skipAdProgressRef.current = 0;
    const skipped = progress.skipped.includes(level) ? progress.skipped : [...progress.skipped, level];
    const nextLevel = Math.min(TOTAL_LEVELS, level + 1);
    const np: ProgressSave = {
      ...progress,
      skipped,
      unlocked: Math.max(progress.unlocked, nextLevel),
    };
    setProgress(np);
    saveProgress(np, true);
    clearMid();
    setMidSave(null);
    track("level_skipped", { level });
    audioManager.playPowerup();
    void startCareerLevel(nextLevel, null);
  }, [playMode, progress, level, startCareerLevel]);

  const applyAdReward = useCallback(
    (kind: RewardKind) => {
      if (kind === "hint") {
        grantHint(false);
      } else if (kind === "bottle") {
        grantExtraBottle();
      } else if (kind === "undo") {
        const res = resolveUndoAfterAdReward(undosRemainingRef.current, historyRef.current.length > 0);
        audioManager.playPowerup();
        buzz([15, 25, 15]);
        if (res.shouldExecuteUndo) {
          executeUndoStep(res.nextUndos);
        } else {
          setUndosRemaining(res.nextUndos);
          undosRemainingRef.current = res.nextUndos;
        }
        showToast("Undo unlocked");
      } else if (kind === "skip") {
        const res = advanceSkipAdProgress(skipAdProgressRef.current);
        setSkipAdProgress(res.nextProgress);
        skipAdProgressRef.current = res.nextProgress;
        if (res.shouldSkip) {
          grantSkip();
        } else {
          audioManager.playPowerup();
          buzz([15, 25, 15]);
          if (res.toastMessage) showToast(res.toastMessage);
        }
      }
    },
    [grantHint, grantExtraBottle, executeUndoStep, grantSkip, showToast, buzz],
  );

  const runRewardedAd = useCallback(
    (kind: RewardKind) => {
      if (isAdShowing) return;

      // Live host check: if Playgama Bridge supports rewarded ads, invoke showRewarded() directly
      if (isRewardedAvailable()) {
        setIsAdShowing(true);
        void (async () => {
          try {
            const res = await showRewardedAd(kind, {
              onShowingChange: (showing) => setIsAdShowing(showing),
              onPauseChange: (paused) => setAdPaused(paused),
              onReward: () => {
                applyAdReward(kind);
              },
            });
            if (res === "cancelled") {
              showToast(kind === "undo" ? "Ad closed early — undo not applied" : "Ad not completed");
            } else if (res === "unavailable") {
              showToast("No ad available right now");
            }
          } finally {
            setIsAdShowing(false);
          }
        })();
        return;
      }

      // Local / mock preview fallback when not explicitly disabled by a real host platform
      if (!isRewardedDisabledByHost()) {
        applyAdReward(kind);
        return;
      }

      audioManager.playError();
      buzz(12);
      if (kind === "hint") showToast("No hints left — earn +1 Hint on Boss & Daily clears");
      else if (kind === "bottle") showToast("No spare bottles left — rewarded ads unavailable");
      else if (kind === "undo") showToast("No undos left — tap Restart to try again free");
      else showToast("No skips left — rewarded ads unavailable");
    },
    [isAdShowing, applyAdReward, showToast, buzz],
  );

  const requestReward = useCallback(
    (kind: RewardKind) => {
      if (busy || busyRef.current || winOpen || campaignComplete || isAdShowing || hintLoading || dealing !== null) return;
      if (kind === "bottle" && extraUsedRef.current >= MAX_EXTRA_BOTTLES) {
        showToast("Extra bottle limit reached for this level");
        return;
      }
      if (kind === "skip" && playMode !== "career") {
        showToast("Daily puzzles can't be skipped");
        return;
      }
      if (kind === "undo" && historyRef.current.length === 0) {
        return;
      }

      if (kind === "hint" && hintRef.current !== null && hintComboRef.current.remaining > 0) {
        audioManager.playTap();
        return;
      }

      // 1. Spend an earned / free charge if available
      if (kind === "undo" && undosRemainingRef.current > 0) {
        executeUndoStep(Math.max(0, undosRemainingRef.current - 1));
        return;
      }
      if (kind === "hint" && powerups.hints > 0) {
        grantHint(true);
        return;
      }
      if (kind === "bottle" && powerups.bottles > 0) {
        setPowerups((p) => {
          const nextP = { ...p, bottles: Math.max(0, p.bottles - 1) };
          savePowerups(nextP);
          return nextP;
        });
        grantExtraBottle();
        return;
      }
      if (kind === "skip" && powerups.skips > 0) {
        setPowerups((p) => {
          const nextP = { ...p, skips: Math.max(0, p.skips - 1) };
          savePowerups(nextP);
          return nextP;
        });
        grantSkip();
        return;
      }

      // 2. Out of stock: opt-in rewarded ad flow (or local preview when bridge is absent/mock)
      if (canOfferRewarded) {
        setConfirmKind(kind);
      } else {
        audioManager.playError();
        buzz(12);
        if (kind === "hint") showToast("No hints left — earn +1 Hint on Boss & Daily clears");
        else if (kind === "bottle") showToast("No spare bottles left — rewarded ads unavailable");
        else if (kind === "undo") showToast("No undos left — tap Restart to try again free");
        else showToast("No skips left — rewarded ads unavailable");
      }
    },
    [
      busy,
      winOpen,
      campaignComplete,
      isAdShowing,
      hintLoading,
      dealing,
      playMode,
      powerups,
      canOfferRewarded,
      executeUndoStep,
      grantHint,
      grantExtraBottle,
      grantSkip,
      showToast,
      buzz,
    ],
  );

  const handleUndo = useCallback(() => {
    if (
      busy ||
      busyRef.current ||
      winOpen ||
      campaignComplete ||
      isAdShowing ||
      hintLoading ||
      dealing !== null ||
      historyRef.current.length === 0
    ) {
      return;
    }
    if (undosRemainingRef.current > 0) {
      executeUndoStep(Math.max(0, undosRemainingRef.current - 1));
      return;
    }
    runRewardedAd("undo");
  }, [busy, winOpen, campaignComplete, isAdShowing, hintLoading, dealing, executeUndoStep, runRewardedAd]);

  const watchAd = useCallback(() => {
    if (!confirmKind || isAdShowing) return;
    const kind = confirmKind;
    setConfirmKind(null);
    runRewardedAd(kind);
  }, [confirmKind, isAdShowing, runRewardedAd]);

  const handleNext = useCallback(() => {
    if (isAdShowing) return;
    audioManager.playTap();
    if (playMode === "daily") {
      setWinOpen(false);
      setDailyCalOpen(true);
      return;
    }
    const nextId = Math.min(TOTAL_LEVELS, level + 1);
    setWinOpen(false);
    void (async () => {
      try {
        await maybeShowVictoryInterstitial({
          onShowingChange: (showing) => setIsAdShowing(showing),
          onPauseChange: (paused) => setAdPaused(paused),
        });
      } finally {
        setIsAdShowing(false);
      }
      void startCareerLevel(nextId, null);
    })();
  }, [isAdShowing, playMode, level, startCareerLevel]);

  const goHome = useCallback(() => {
    clearTimers();
    blobsRef.current = [];
    setWinOpen(false);
    setCampaignComplete(false);
    setPauseOpen(false);
    setHint(null);
    hintComboRef.current = HINT_COMBO_IDLE;
    setHintCombo(HINT_COMBO_IDLE);
    flowChainRef.current = FLOW_CHAIN_IDLE;
    setFlowCallout(null);
    setSelected(null);
    busyRef.current = false;
    setBusy(false);
    setPour(null);
    setMode("menu");
    setMidSave(loadMid());
    audioManager.playTap();
  }, [clearTimers]);

  /* ---------- desktop keyboard controls (Escape NEVER calls e.preventDefault()) ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Playgama / YouTube Playables rule: never call e.preventDefault() on Escape!
        if (confirmKind) setConfirmKind(null);
        else if (helpOpen) setHelpOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (studioOpen) setStudioOpen(false);
        else if (statsOpen) setStatsOpen(false);
        else if (dailyCalOpen) setDailyCalOpen(false);
        else if (pauseOpen) setPauseOpen(false);
        else if (campaignComplete) setCampaignComplete(false);
        else if (mode === "campaign") setMode("menu");
        else if (selected !== null) {
          setSelected(null);
          audioManager.playDeselect();
        }
        return;
      }

      if (mode !== "play" || anyModalOpen || hostPaused || adPaused) return;
      const k = e.key.toLowerCase();
      if (k === "z" || e.key === "Backspace") {
        handleUndo();
        return;
      }
      if (k === "r") {
        restart();
        return;
      }
      if (k === "h") {
        setHelpOpen(true);
        return;
      }
      if (k === "m") {
        setPauseOpen(true);
        return;
      }

      // Number keys 1-9 & 0 -> pick bottle 0..9
      if (/^[0-9]$/.test(e.key)) {
        const idx = e.key === "0" ? 9 : Number(e.key) - 1;
        if (idx < deal.length) {
          setShowKeyHints(true);
          handleBottle(idx);
        }
        return;
      }

      // Arrow keys move focus between bottles
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        setShowKeyHints(true);
        const dir = e.key === "ArrowRight" ? 1 : -1;
        const active = document.activeElement as HTMLElement | null;
        const curIdx = active?.dataset?.bottleIndex ? Number(active.dataset.bottleIndex) : -1;
        const nextIdx =
          curIdx >= 0
            ? (curIdx + dir + deal.length) % deal.length
            : dir > 0
              ? 0
              : Math.max(0, deal.length - 1);
        const target = bottleEls.current[nextIdx]?.querySelector<HTMLElement>("[role='button']");
        target?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    mode,
    anyModalOpen,
    hostPaused,
    adPaused,
    confirmKind,
    helpOpen,
    settingsOpen,
    studioOpen,
    statsOpen,
    dailyCalOpen,
    pauseOpen,
    campaignComplete,
    selected,
    deal.length,
    handleUndo,
    restart,
    handleBottle,
  ]);

  /* ---------- derived render data ---------- */

  const visualFillFor = (i: number, b: BottleData): number => {
    if (!pour) return b.units.length;
    if (pour.from === i) {
      return Math.max(0, pour.srcBefore - pour.total * pourFraction);
    }
    if (pour.to === i) {
      return Math.min(b.capacity, pour.dstBefore + pour.total * pourFraction);
    }
    return b.units.length;
  };

  const metrics = useMemo(
    () => computePlayfieldMetrics(Math.max(1, deal.length), playfieldBounds),
    [deal.length, playfieldBounds],
  );
  const bottleW = `${metrics.bottleWidthPx}px`;

  const completedCount = Object.keys(progress.best).length;
  const earnedStars = useMemo(() => totalStarsEarned(progress), [progress]);
  const chapter = chapterForLevel(playMode === "career" ? Math.max(1, level) : 1);

  const isDeadEnd = useMemo(() => {
    if (mode !== "play" || campaignComplete || dealing !== null || hintLoading) return false;
    return isSoftDeadEnd(deal, busy, winOpen);
  }, [mode, campaignComplete, dealing, hintLoading, deal, busy, winOpen]);

  const extraBottleDisabled =
    busy ||
    winOpen ||
    isAdShowing ||
    extraUsed >= MAX_EXTRA_BOTTLES ||
    (rewardedDisabledByHost && powerups.bottles === 0);

  /* chapter theme & biome ambience sync */
  const frontierIdx = chapterForLevel(Math.min(progress.unlocked, TOTAL_LEVELS)).index;
  const theme: ChapterTheme =
    mode === "play"
      ? playMode === "daily"
        ? DAILY_THEME
        : themeForChapter(chapter.index)
      : themeForChapter(frontierIdx);

  useEffect(() => {
    weatherRef.current = {
      palette: theme.scene.particles.palette,
      kind: theme.scene.particles.kind,
      sparkles: !!theme.scene.sparkles,
      sparkleColor: theme.scene.sparkleColor ?? "#f0930b",
    };
    audioManager.setBiome(theme.ambience);
  }, [theme]);

  const themeVars = {
    "--sky": theme.sky,
    "--accent": theme.accent,
    "--accent2": theme.accent2,
    "--chip-hi": theme.chipHi,
    "--chip-lo": theme.chipLo,
    "--chip-line": theme.chipLine,
    "--chip-shadow": theme.chipShadow,
    "--panel-hi": theme.panelHi,
    "--panel-lo": theme.panelLo,
    "--panel-line": theme.panelLine,
    "--bar-bg": theme.bar,
    "--bar-line": theme.barLine,
    "--vig": theme.vig,
  } as CSSProperties;

  const activeMilestone = playMode === "career" ? milestoneForLevel(level) : null;
  const today = todayKey();
  const dailyDoneToday = dailySave.date === today && dailySave.done;

  // Transparent live star threshold calculation
  const liveStars = starsFor(moves, par);
  const twoStarLimit = twoStarAt(par);
  const starHintText =
    par <= 0
      ? ""
      : liveStars === 3
        ? `3★ ≤ ${par} moves`
        : liveStars === 2
          ? `2★ ≤ ${twoStarLimit} moves`
          : `Par ${par} moves`;

  let cursor = 0;
  const rowSlices = metrics.rows.map((r) => {
    const slice = deal.slice(cursor, cursor + r);
    cursor += r;
    return slice;
  });

  const sceneSeed = mode === "play" && playMode === "career" ? chapter.index : playMode === "daily" ? 999 : frontierIdx;
  const stageBottomGap = Math.max(0, (vh - LOGICAL_STAGE_HEIGHT * stageScale) / 2);
  const undoBtnState = computeUndoButtonState({
    historyLength: history.length,
    undosRemaining,
    busy,
    winOpen,
    isAdShowing,
    rewardedDisabledByHost,
  });

  const isStartMenu = !boot && mode === "menu";

  return (
    <div
      data-app-root="true"
      className={`relative h-full w-full overflow-hidden ${reducedMotion ? "reduced-motion" : ""}`}
      style={themeVars}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Full-bleed 100vw "Expand" scenic backdrop: matched pastel sky on StartScreen; rich chapter worlds in gameplay & chapters */}
      <div
        className={isStartMenu ? "scenic-backdrop" : "scenic-backdrop stage-bg"}
        style={isStartMenu ? { background: START_SKY_GRADIENT } : undefined}
      >
        {!isStartMenu && (
          <>
            <ChapterHorizonBackdrop
              theme={theme}
              seed={sceneSeed}
              reducedMotion={reducedMotion}
              isGameplay={mode === "play"}
              scale={stageScale}
              vw={vw}
              vh={vh}
            />
            <div className="vignette pointer-events-none absolute inset-0 z-[5]" />
          </>
        )}
        {mode === "play" && hint !== null && !isDeadEnd && !winOpen && !campaignComplete && !boot && (
          <div
            data-hint-scrim="true"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-[6] transition-opacity duration-200"
            style={{
              bottom: `${stageBottomGap + GAMEPLAY_DOCK_HEIGHT_PX * stageScale}px`,
              background:
                "linear-gradient(180deg, rgba(15, 23, 42, 0.24) 0%, rgba(15, 23, 42, 0.45) 16%, rgba(15, 23, 42, 0.46) 86%, rgba(15, 23, 42, 0.34) 100%)",
            }}
          />
        )}
        {mode === "play" && !boot && (
          <div
            data-fullbleed-dock="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-[8] w-full"
            style={{
              height: `${stageBottomGap + GAMEPLAY_DOCK_HEIGHT_PX * stageScale}px`,
              background: "var(--bar-bg)",
              borderTop: `${Math.max(1.5, 2 * stageScale)}px solid var(--bar-line)`,
            }}
          />
        )}
      </div>

      {/* Centered viewport wrapper holding the unclipped 430x844 scaled interactive stage */}
      <div className="stage-viewport-wrap">
        <div
          ref={stageRef}
          data-game-stage="true"
          data-stage-scale={stageScale}
          className="game-stage"
          style={{ transform: `scale(${stageScale})` }}
        >
          {!isStartMenu && (
            <ChapterScene
              theme={theme}
              seed={sceneSeed}
              reducedMotion={reducedMotion}
              isGameplay={mode === "play"}
            />
          )}
          <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-[45]" />

      {!boot && mode === "menu" && (
        <StartScreen
          startLevel={Math.min(midSave?.level ?? progress.unlocked, TOTAL_LEVELS)}
          hasResume={midSave !== null}
          completed={completedCount}
          totalStars={earnedStars}
          chapterIndex={chapterForLevel(Math.min(progress.unlocked, TOTAL_LEVELS)).index}
          chapterName={theme.name}
          accent={theme.accent}
          accent2={theme.accent2}
          reducedMotion={reducedMotion}
          dailyStreak={dailySave.streak}
          dailyDone={dailyDoneToday}
          dailyTier={dailyTierFor(today)}
          onContinue={() => {
            audioManager.init();
            audioManager.startBGM(theme.ambience);
            audioManager.playTap();
            if (midSave) void startCareerLevel(midSave.level, midSave);
            else void startCareerLevel(Math.min(progress.unlocked, TOTAL_LEVELS), null);
          }}
          onCampaign={() => {
            audioManager.init();
            audioManager.startBGM(theme.ambience);
            audioManager.playTap();
            setMode("campaign");
          }}
          onDaily={() => {
            audioManager.init();
            audioManager.startBGM(theme.ambience);
            audioManager.playTap();
            setDailyCalOpen(true);
          }}
          onStudio={() => {
            audioManager.init();
            audioManager.startBGM(theme.ambience);
            audioManager.playTap();
            setStudioOpen(true);
          }}
          onStats={() => {
            audioManager.init();
            audioManager.startBGM(theme.ambience);
            audioManager.playTap();
            setStatsOpen(true);
          }}
          onHelp={() => {
            audioManager.init();
            audioManager.startBGM(theme.ambience);
            audioManager.playTap();
            setHelpOpen(true);
          }}
          onSettings={() => {
            audioManager.init();
            audioManager.startBGM(theme.ambience);
            audioManager.playTap();
            setSettingsOpen(true);
          }}
        />
      )}

      {mode === "campaign" && (
        <LevelSelect
          progress={progress}
          onSelect={(id) => {
            audioManager.init();
            audioManager.startBGM(theme.ambience);
            audioManager.playTap();
            void startCareerLevel(id, null);
          }}
          onBack={() => {
            audioManager.playTap();
            setMode("menu");
          }}
        />
      )}

      {mode === "play" && (
        <div data-screen="play" className="relative z-10 flex h-full w-full flex-col">
          {/* ---------- Clean, airy single-row HUD (56px top clearance inside 430x844) ---------- */}
          <header
            className="relative z-20 flex w-full shrink-0 items-center justify-between gap-2 px-3"
            style={{ paddingTop: `${TOP_SAFE_CLEARANCE_PX}px` }}
          >
            {/* Left zone: Home + crisp Level label (+ Boss badge only on Milestone levels) */}
            <div className="flex min-w-0 items-center gap-2">
              <HudBtn label="Main Menu" onClick={goHome}>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M3.5 10.6 12 3.5l8.5 7.1" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M6 9.6V19a1.5 1.5 0 0 0 1.5 1.5H10v-5a2 2 0 0 1 2-2h0a2 2 0 0 1 2 2v5h2.5A1.5 1.5 0 0 0 18 19V9.6" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </HudBtn>

              <div className="flex min-w-0 items-center gap-1.5" style={{ textShadow: "0 1.5px 3px rgba(18,5,28,0.65)" }}>
                <span
                  key={level}
                  className="anim-level font-display whitespace-nowrap text-lg leading-none text-foam tabular-nums"
                >
                  {playMode === "daily" ? "Daily" : `Lv ${level}`}
                </span>
                {activeMilestone && (
                  <span
                    className="inline-flex shrink-0 items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[9px] font-black tracking-wide uppercase"
                    style={{
                      color: activeMilestone.color,
                      borderColor: activeMilestone.color,
                      background: "rgba(20, 6, 30, 0.72)",
                    }}
                  >
                    <TierBadgeIcon tier={activeMilestone.tier} className="h-3 w-3" />
                    {activeMilestone.shortLabel}
                  </span>
                )}
              </div>
            </div>

            {/* Center zone: Slim single-line Move/Par + live 3-star indicator */}
            <div
              className="chip flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 tabular-nums"
              title={starHintText}
            >
              <span className="font-display text-sm leading-none text-foam">
                {moves}
                {par > 0 && <span className="text-xs text-fog/60">/{par}</span>}
              </span>
              <span className="flex items-center gap-[1.5px]">
                {[0, 1, 2].map((i) => (
                  <svg key={i} viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                    <path
                      d="M12 2.6l2.9 5.9 6.5 1-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-1L12 2.6Z"
                      fill={i < liveStars ? "#ffd23f" : "rgba(28,9,37,0.65)"}
                      stroke={i < liveStars ? "#9c6b00" : "rgba(211,184,221,0.3)"}
                      strokeWidth="1.6"
                    />
                  </svg>
                ))}
              </span>
            </div>

            {/* Right zone: Quick Audio Mute toggle + Pause/Menu sheet trigger */}
            <div className="flex shrink-0 items-center gap-1.5">
              <HudBtn
                label={hostMuted ? "Audio muted by host" : muted ? "Unmute Audio" : "Mute Audio"}
                disabled={hostMuted}
                pressed={hostMuted || muted}
                dataAttr={{ "data-hud-mute": "true" }}
                onClick={() => {
                  if (hostMuted) return;
                  audioManager.init();
                  const nextMuted = !muted;
                  setMuted(nextMuted);
                  audioManager.setMuted(nextMuted, true);
                  if (!nextMuted) {
                    if (music) audioManager.startBGM(theme.ambience);
                    audioManager.playTap();
                  }
                }}
              >
                {hostMuted || muted ? (
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M11 5.5 6.5 9.2H3.5a1 1 0 0 0-1 1v3.6a1 1 0 0 0 1 1h3l4.5 3.7V5.5Z"
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinejoin="round"
                    />
                    <path
                      d="m16 9.5 5 5m0-5-5 5"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M11 5.5 6.5 9.2H3.5a1 1 0 0 0-1 1v3.6a1 1 0 0 0 1 1h3l4.5 3.7V5.5Z"
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M15.4 8.8a4.5 4.5 0 0 1 0 6.4M18.4 6.2a8.2 8.2 0 0 1 0 11.6"
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </HudBtn>
              <HudBtn
                label="Game Menu (M)"
                onClick={() => {
                  audioManager.init();
                  audioManager.playTap();
                  setPauseOpen(true);
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              </HudBtn>
            </div>
          </header>

          {/* Dramatic Non-Blocking Boss / Milestone Intro Banner */}
          {bossBanner && (
            <div
              key={bossBanner.key}
              data-overlay="boss-banner"
              className="pointer-events-none absolute inset-x-0 top-28 z-30 flex justify-center px-3"
            >
              <div
                className="anim-boss-banner panel flex max-w-full flex-col items-center rounded-2xl px-4 py-2.5 text-center"
                style={{ borderColor: bossBanner.info.color }}
              >
                <div className="flex items-center gap-1.5">
                  <TierBadgeIcon tier={bossBanner.info.tier} className="h-4 w-4 shrink-0" />
                  <span
                    className="font-display text-xs tracking-[0.2em] uppercase"
                    style={{ color: bossBanner.info.color }}
                  >
                    {bossBanner.info.label} · Lv {bossBanner.level}
                  </span>
                  <TierBadgeIcon tier={bossBanner.info.tier} className="h-4 w-4 shrink-0" />
                </div>
                {formatMilestoneReward(bossBanner.info.reward) && (
                  <div className="mt-1 text-[11px] font-extrabold text-foam/90">
                    Clear Bonus: <span className="text-sun">{formatMilestoneReward(bossBanner.info.reward)}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Animated Chapter Transition Card */}
          {chapterCard && !bossBanner && (
            <div
              key={chapterCard.key}
              data-overlay="chapter-card"
              className="pointer-events-none absolute inset-x-0 top-28 z-30 flex justify-center px-3"
            >
              <div className="anim-chapter panel max-w-full rounded-2xl px-5 py-2.5 text-center">
                <div className="font-display text-[10px] tracking-[0.24em] text-sun uppercase">
                  Chapter {chapterCard.index} · {chapterCard.tier}
                </div>
                <div className="font-display mt-0.5 text-lg text-foam">{chapterCard.name}</div>
              </div>
            </div>
          )}

          {/* level intro banner */}
          {banner && !chapterCard && !bossBanner && (
            <div key={banner.key} data-overlay="banner" className="pointer-events-none absolute inset-x-0 top-28 z-25 flex justify-center px-3">
              <div className="anim-drop chip max-w-full rounded-full px-4 py-1.5 text-center">
                <span className="font-display text-[11px] tracking-[0.14em] uppercase" style={{ color: "var(--accent)" }}>
                  {banner.text}
                </span>
              </div>
            </div>
          )}

          {/* smooth flow chain celebratory callout */}
          {flowCallout && !winOpen && (
            <div
              key={flowCallout.key}
              data-overlay="flow-callout"
              className="pointer-events-none absolute inset-x-0 top-24 z-30 flex justify-center px-3"
            >
              <div
                className="anim-flow-callout font-display rounded-2xl border-2 border-[#1c0925]/70 bg-[#1a0a24]/88 px-4 py-1 text-lg tracking-wide shadow-lg backdrop-blur-sm"
                style={{
                  color: flowCallout.accent,
                  textShadow: `0 2px 10px ${flowCallout.glow}`,
                  boxShadow: `0 6px 20px ${flowCallout.glow}`,
                }}
              >
                {flowCallout.label}
              </div>
            </div>
          )}

          {/* dead-end soft-lock reminder */}
          {isDeadEnd && (
            <div data-overlay="dead-end" className="pointer-events-none absolute inset-x-0 bottom-24 z-30 flex justify-center px-3">
              <div className="anim-drop chip flex max-w-full items-center gap-2 rounded-full border-sun/65 px-4 py-1.5 shadow-lg">
                <span className="font-display text-xs text-sun">
                  {!extraBottleDisabled
                    ? "No pours left — try Undo or +Bottle"
                    : "No pours left — tap Undo or Restart"}
                </span>
              </div>
            </div>
          )}

          {/* ---------- bottle area (ResizeObserver-measured 430x844 playfield) ---------- */}
          {(() => {
            const isHintActive = hint !== null && !isDeadEnd && !winOpen && !campaignComplete;
            return (
              <main
                ref={playfieldRef}
                className="relative z-10 flex min-h-0 w-full flex-1 flex-col items-center justify-center px-3 pb-2"
                style={{ gap: `${metrics.gapYPx}px` }}
              >
                {rowSlices.map((row, ri) => (
                  <div
                    key={`${level}-${playMode}-${ri}`}
                    className="flex items-end justify-center"
                    style={{ gap: `${metrics.gapXPx}px` }}
                  >
                    {row.map((b) => {
                      const i = deal.indexOf(b);
                      const isHintSource = isHintActive && hint.from === i;
                      const isHintTarget = isHintActive && hint.to === i;
                      const isHintDimmed = isHintActive && !isHintSource && !isHintTarget;
                      return (
                        <div
                          key={b.id}
                          ref={(el) => {
                            bottleEls.current[i] = el;
                          }}
                          className="anim-rise relative"
                          style={{
                            width: bottleW,
                            animationDelay: `${i * 35}ms`,
                            zIndex: isHintSource || isHintTarget ? 35 : isHintDimmed ? 5 : undefined,
                          }}
                        >
                          <Bottle
                            data={b}
                            index={i}
                            onTap={handleBottle}
                            visualFill={visualFillFor(i, b)}
                            selected={selected === i}
                            hintSource={isHintSource}
                            hintTarget={isHintTarget}
                            hintReadyToPour={isHintTarget && selected === hint?.from}
                            hintDimmed={isHintDimmed}
                            pourShift={pour && pour.from === i ? pour.shift : null}
                            bubbling={pour !== null && pour.to === i}
                            celebrate={winOpen && b.units.length > 0}
                            completed={isBottleFullSorted(b)}
                            completeSignal={completeSignals[i] ?? 0}
                            gulpSignal={gulps[i] ?? 0}
                            flashSignal={flashes[i] ?? 0}
                            shakeSignal={shakes[i] ?? 0}
                            interactive={!winOpen && !campaignComplete}
                            sloshing={!pour || (pour.from !== i && pour.to !== i)}
                            darkTheme={theme.darkMode}
                            colorBlind={colorBlind}
                            reducedMotion={reducedMotion}
                            bottleShape={cosmetics.shape}
                            liquidStyle={cosmetics.liquid}
                            capStyle={cosmetics.cap}
                            keyLabel={showKeyHints && i < 10 ? String((i + 1) % 10) : undefined}
                          />
                        </div>
                      );
                    })}
                  </div>
                ))}

                {/* theme-matched shelf (softly dims during Spotlight Hint so glowing rings pop) */}
                <div
                  className="w-full transition-opacity duration-200"
                  style={{ opacity: isHintActive ? 0.56 : 1 }}
                >
                  <BiomeShelf style={theme.shelf} accent={theme.accent} />
                </div>
              </main>
            );
          })()}

          {/* ---------- Centered 430px Action Dock buttons aligned over the full-bleed 100vw dock strip ---------- */}
          <nav
            data-action-dock="bar"
            className="dock-nav-bar relative z-20 shrink-0"
            style={{
              height: `${GAMEPLAY_DOCK_HEIGHT_PX}px`,
            }}
          >
            <ActionBtn
              label="Restart"
              tone="ghost"
              disabled={busy || isAdShowing}
              onClick={restart}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M20 12a8 8 0 1 1-2.34-5.66" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M20 3v4.5h-4.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </ActionBtn>
            <ActionBtn
              label="Undo"
              tone="wave"
              count={undoBtnState.count}
              ad={undoBtnState.showAdBadge}
              adLabel="AD"
              disabled={undoBtnState.disabled}
              pulse={isDeadEnd && !undoBtnState.disabled}
              onClick={handleUndo}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M8.5 5 4 9.5 8.5 14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4 9.5h9a6 6 0 0 1 6 6v0a6 6 0 0 1-6 6h-3" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </ActionBtn>
            <ActionBtn
              label="+Bottle"
              tone="mint"
              count={powerups.bottles}
              ad={powerups.bottles === 0 && extraUsed < MAX_EXTRA_BOTTLES && canOfferRewarded}
              adLabel="AD"
              disabled={extraBottleDisabled}
              pulse={isDeadEnd && !extraBottleDisabled}
              onClick={() => requestReward("bottle")}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M9.5 2.5h5v3.2c0 2 3.5 3 3.5 6.3v7a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 6 19v-7c0-3.3 3.5-4.3 3.5-6.3V2.5Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
                <path d="M12 10.5v6M9 13.5h6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </ActionBtn>
            <ActionBtn
              label={hintLoading ? "Solving…" : "Hint"}
              ariaLabel="Hint"
              tone="wave"
              count={powerups.hints}
              activeBadge={formatHintComboBadge(hintCombo)}
              ad={powerups.hints === 0 && canOfferRewarded}
              adLabel="AD"
              disabled={
                busy ||
                winOpen ||
                hintLoading ||
                isAdShowing ||
                (rewardedDisabledByHost && powerups.hints === 0 && hintCombo.remaining === 0)
              }
              onClick={() => requestReward("hint")}
            >
              {hintLoading ? (
                <svg width="24" height="24" viewBox="0 0 24 24" className="animate-spin text-sun">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" strokeDasharray="40 20" fill="none" />
                </svg>
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path d="M12 3a6.5 6.5 0 0 1 3.7 11.8c-.8.6-1.2 1.3-1.2 2.2h-5c0-.9-.4-1.6-1.2-2.2A6.5 6.5 0 0 1 12 3Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
                  <path d="M9.8 20h4.4M10.5 22h3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              )}
            </ActionBtn>
            <ActionBtn
              label="Skip"
              ariaLabel="Skip Level"
              tone="coral"
              count={playMode === "career" ? powerups.skips : undefined}
              ad={playMode === "career" && powerups.skips === 0 && canOfferRewarded}
              adLabel={`${skipAdProgress}/${SKIP_ADS_REQUIRED}`}
              disabled={
                busy ||
                winOpen ||
                isAdShowing ||
                (playMode === "career" && rewardedDisabledByHost && powerups.skips === 0)
              }
              lockedMsg={playMode !== "career" ? "Skip is for career levels" : undefined}
              onLockedTap={(msg) => {
                audioManager.playError();
                buzz(12);
                showToast(msg);
              }}
              onClick={() => requestReward("skip")}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M5 5.5v13l8-6.5-8-6.5Z" fill="currentColor" />
                <path d="M17.5 5v14" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
              </svg>
            </ActionBtn>
          </nav>

          {/* tutorial coach */}
          {tutStep !== null && !hint && level === 1 && !anyModalOpen && !hostPaused && !adPaused && (
            <Tutorial
              step={tutStep}
              onSkip={() => {
                setTutStep(null);
                setTutDone(true);
                audioManager.playTap();
              }}
            />
          )}
        </div>
      )}

      {/* win flash */}
      {winFlash > 0 && !reducedMotion && <div key={winFlash} className="win-flash pointer-events-none absolute inset-0 z-[36]" />}

      {/* toast */}
      {toast && (
        <div key={toast.key} data-overlay="toast" className="pointer-events-none absolute inset-x-0 top-24 z-[60] flex justify-center px-4">
          <div className="anim-drop chip max-w-full rounded-full px-4 py-1.5 text-center">
            <span className="text-xs font-extrabold text-foam">{toast.text}</span>
          </div>
        </div>
      )}

      {/* dealing splash */}
      {dealing !== null && (
        <div data-overlay="dealing" className="absolute inset-0 z-[55] flex flex-col items-center justify-center gap-3 px-4">
          <div className="stage-bg pointer-events-none absolute -inset-[2400px] z-0" />
          <div className="relative z-10">
            {!reducedMotion && (
              <>
                <div className="anim-ring-expand absolute -inset-6 rounded-full border-[3px]" style={{ borderColor: "var(--accent, #ffd23f)" }} />
                <div className="anim-ring-expand absolute -inset-6 rounded-full border-[3px]" style={{ borderColor: "var(--accent2, #ff5ea8)", animationDelay: "0.65s" }} />
              </>
            )}
            <BootFlask />
          </div>
          <div className="font-display relative z-10 text-lg text-foam" style={{ textShadow: "0 2px 4px rgba(20,6,30,0.5)" }}>
            {dealing === "daily" ? "Dealing daily puzzle…" : `Dealing Level ${dealing}…`}
          </div>
        </div>
      )}

      {/* generation error */}
      {genError !== null && (
        <div data-modal="gen-error" className="absolute inset-0 z-[56] flex items-center justify-center px-4 py-6">
          <div className="pointer-events-none absolute -inset-[2400px] z-0 bg-[#170a20]/85" />
          <div className="panel anim-rise relative z-10 w-full max-w-xs rounded-3xl p-6 text-center">
            <h2 className="font-display text-xl text-foam">Level {genError} jammed</h2>
            <p className="mt-2 text-xs font-semibold text-fog">
              This puzzle couldn&apos;t be prepared right now — tap Retry to deal it cleanly.
            </p>
            <button type="button" onClick={() => void startCareerLevel(genError, null)} className="game-btn game-btn-sun mt-5 min-h-[48px] w-full px-6 py-3 text-base uppercase">
              Retry
            </button>
            <button type="button" onClick={goHome} className="mt-2.5 min-h-[44px] w-full py-1.5 text-xs font-bold text-fog/65 uppercase hover:text-foam">
              Back to menu
            </button>
          </div>
        </div>
      )}

      {/* boot splash */}
      {boot && (
        <div data-overlay="boot" className="absolute inset-0 z-[70] flex flex-col items-center justify-center gap-3.5 px-6">
          <div className="stage-bg pointer-events-none absolute -inset-[2400px] z-0" />
          <div className="relative z-10">
            <BootFlask />
          </div>
          <div className="wordmark font-display anim-drop relative z-10 text-4xl tracking-tight">
            POUR<span className="text-sun">FECT</span>
          </div>
          <div
            className="anim-glow font-display relative z-10 text-xs font-extrabold tracking-[0.28em] text-sun uppercase"
            style={{ textShadow: "0 2px 0 #241030, 0 2px 6px rgba(18,5,28,0.65)" }}
          >
            WATER SORT
          </div>
        </div>
      )}

      {/* ---------- overlays ---------- */}
      {winOpen && mode === "play" && (
        <WinOverlay
          daily={playMode === "daily"}
          dailyDate={activeDailyDate}
          level={level}
          moves={winStats.moves}
          par={par}
          stars={winStats.stars}
          best={winStats.best}
          isNewBest={winStats.isNewBest}
          streak={winStats.streak}
          milestoneLabel={winStats.milestoneLabel}
          bonusRewardText={winStats.bonusRewardText}
          nextUnlock={winStats.nextUnlock}
          nextLabel={playMode === "daily" ? "Daily Calendar" : "Next level"}
          levelsLabel={playMode === "daily" ? "Menu" : "Levels"}
          onNext={handleNext}
          onReplay={() => {
            audioManager.playTap();
            restart();
          }}
          onLevels={() => {
            audioManager.playTap();
            if (playMode === "career") {
              setWinOpen(false);
              setMode("campaign");
            } else {
              goHome();
            }
          }}
        />
      )}

      {campaignComplete && (
        <CampaignCompleteOverlay
          totalStars={earnedStars}
          levelsCleared={completedCount}
          onCampaign={() => {
            audioManager.playTap();
            setCampaignComplete(false);
            setMode("campaign");
          }}
          onDaily={() => {
            audioManager.playTap();
            setCampaignComplete(false);
            setDailyCalOpen(true);
          }}
          onHome={goHome}
        />
      )}

      {pauseOpen && (
        <PauseMenuOverlay
          sound={sfxOn && !muted}
          music={music && !muted}
          colorBlind={colorBlind}
          reducedMotion={reducedMotion}
          hostMuted={hostMuted}
          onSound={() => {
            if (!hostMuted) {
              audioManager.init();
              const nextSfx = !(sfxOn && !muted);
              if (nextSfx && muted) {
                setMuted(false);
                audioManager.setMuted(false, true);
              }
              setSfxOn(nextSfx);
              audioManager.setSfxEnabled(nextSfx, true);
              if (nextSfx) audioManager.playTap();
            }
          }}
          onMusic={() => {
            if (!hostMuted) {
              audioManager.init();
              const nextMusic = !(music && !muted);
              if (nextMusic && muted) {
                setMuted(false);
                audioManager.setMuted(false, true);
              }
              setMusic(nextMusic);
              audioManager.setBgmEnabled(nextMusic, true);
              if (nextMusic) audioManager.startBGM(theme.ambience);
            }
          }}
          onColorBlind={() => {
            audioManager.playTap();
            setColorBlind((v) => !v);
          }}
          onReducedMotion={() => {
            audioManager.playTap();
            setReducedMotion((v) => !v);
          }}
          onStudio={() => {
            audioManager.playTap();
            setStudioOpen(true);
          }}
          onHelp={() => {
            audioManager.playTap();
            setHelpOpen(true);
          }}
          onSettings={() => {
            audioManager.playTap();
            setSettingsOpen(true);
          }}
          onHome={goHome}
          onClose={() => {
            audioManager.playTap();
            setPauseOpen(false);
          }}
        />
      )}

      {studioOpen && (
        <CosmeticsOverlay
          progress={progress}
          cosmetics={cosmetics}
          colorBlind={colorBlind}
          onChange={(next) => {
            audioManager.playTap();
            setCosmetics(next);
            saveCosmetics(next);
          }}
          onClose={() => {
            audioManager.playTap();
            setStudioOpen(false);
          }}
        />
      )}

      {dailyCalOpen && (
        <DailyCalendarOverlay
          daily={dailySave}
          onPlayDate={(dateKey) => {
            audioManager.init();
            audioManager.startBGM(theme.ambience);
            audioManager.playTap();
            startDaily(dateKey);
          }}
          onClose={() => {
            audioManager.playTap();
            setDailyCalOpen(false);
          }}
        />
      )}

      {statsOpen && (
        <StatsOverlay
          progress={progress}
          daily={dailySave}
          stats={stats}
          onClose={() => {
            audioManager.playTap();
            setStatsOpen(false);
          }}
        />
      )}

      {helpOpen && (
        <HelpOverlay
          rewardedSupported={rewardedSupported}
          onClose={() => {
            audioManager.playTap();
            setHelpOpen(false);
          }}
        />
      )}

      {settingsOpen && (
        <SettingsOverlay
          sound={sfxOn && !muted}
          music={music && !muted}
          haptics={haptics}
          colorBlind={colorBlind}
          reducedMotion={reducedMotion}
          hostMuted={hostMuted}
          rewardedSupported={rewardedSupported}
          onSound={() => {
            if (!hostMuted) {
              audioManager.init();
              const nextSfx = !(sfxOn && !muted);
              if (nextSfx && muted) {
                setMuted(false);
                audioManager.setMuted(false, true);
              }
              setSfxOn(nextSfx);
              audioManager.setSfxEnabled(nextSfx, true);
              if (nextSfx) audioManager.playTap();
            }
          }}
          onMusic={() => {
            if (!hostMuted) {
              audioManager.init();
              const nextMusic = !(music && !muted);
              if (nextMusic && muted) {
                setMuted(false);
                audioManager.setMuted(false, true);
              }
              setMusic(nextMusic);
              audioManager.setBgmEnabled(nextMusic, true);
              if (nextMusic) audioManager.startBGM(theme.ambience);
            }
          }}
          onHaptics={() => {
            audioManager.playTap();
            setHaptics((h) => !h);
          }}
          onColorBlind={() => {
            audioManager.playTap();
            setColorBlind((v) => !v);
          }}
          onReducedMotion={() => {
            audioManager.playTap();
            setReducedMotion((v) => !v);
          }}
          onReset={() => {
            const np = defaultProgress();
            setProgress(np);
            saveProgress(np, true);
            clearMid();
            setMidSave(null);
            const nd = defaultDaily();
            setDailySave(nd);
            saveDaily(nd);
            const nc = defaultCosmetics();
            setCosmetics(nc);
            saveCosmetics(nc);
            const ns = defaultStats();
            setStats(ns);
            saveStats(ns);
            const npow = defaultPowerups();
            setPowerups(npow);
            savePowerups(npow);
            setUndosRemaining(FREE_UNDOS_PER_LEVEL);
            undosRemainingRef.current = FREE_UNDOS_PER_LEVEL;
            setSkipAdProgress(0);
            skipAdProgressRef.current = 0;
            audioManager.playTap();
          }}
          onClose={() => {
            audioManager.playTap();
            setSettingsOpen(false);
          }}
        />
      )}

      {canOfferRewarded && confirmKind === "undo" && (
        <RewardConfirm
          title="Out of free undos?"
          body={
            !rewardedLocalPreview
              ? "Watch a short ad to immediately undo your last pour."
              : "Local preview — continue to immediately undo your last pour."
          }
          rewardLabel="1 undo"
          tone="wave"
          busy={isAdShowing}
          localPreview={rewardedLocalPreview}
          onWatch={watchAd}
          onCancel={() => setConfirmKind(null)}
        />
      )}
      {canOfferRewarded && confirmKind === "hint" && (
        <RewardConfirm
          title="Need a nudge?"
          body={
            !rewardedLocalPreview
              ? "Watch a short ad and we'll guide you through the next 3 best moves in a row."
              : "Local preview — continue to guide the next 3 best moves in a row on your board."
          }
          rewardLabel="3-move hint"
          tone="wave"
          busy={isAdShowing}
          localPreview={rewardedLocalPreview}
          onWatch={watchAd}
          onCancel={() => setConfirmKind(null)}
        />
      )}
      {canOfferRewarded && confirmKind === "bottle" && (
        <RewardConfirm
          title="Running out of room?"
          body={
            !rewardedLocalPreview
              ? "Watch a short ad to immediately add one spare empty bottle for this attempt."
              : "Local preview — continue to immediately add one spare empty bottle."
          }
          rewardLabel="+1 bottle"
          tone="mint"
          busy={isAdShowing}
          localPreview={rewardedLocalPreview}
          onWatch={watchAd}
          onCancel={() => setConfirmKind(null)}
        />
      )}
      {canOfferRewarded && confirmKind === "skip" && (
        <RewardConfirm
          title={skipAdProgress === 0 ? "Skip this level?" : "1 more ad to skip!"}
          body={
            skipAdProgress === 0
              ? !rewardedLocalPreview
                ? "Watch 2 short ads to jump to the next level. Skipped levels stay replayable anytime."
                : "Local preview — skip takes 2 ads (0/2 watched). Continue for Ad 1 of 2."
              : !rewardedLocalPreview
                ? "1/2 Ads watched — watch 1 final short ad to jump straight to the next level."
                : "Local preview — 1/2 Ads watched. Continue for Ad 2 of 2 to skip now."
          }
          rewardLabel={skipAdProgress === 0 ? "ad 1/2" : "skip (2/2)"}
          tone="coral"
          busy={isAdShowing}
          localPreview={rewardedLocalPreview}
          stepProgress={{ current: skipAdProgress, total: SKIP_ADS_REQUIRED }}
          onWatch={watchAd}
          onCancel={() => setConfirmKind(null)}
        />
      )}
          <div id="modal-root" className="pointer-events-none absolute inset-0 z-[50]" />
        </div>
      </div>
    </div>
  );
}
