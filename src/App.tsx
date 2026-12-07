import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { MemoBottle as Bottle } from "./components/Bottle";
import LevelSelect from "./components/LevelSelect";
import {
  AdOverlay,
  FlameIcon,
  HelpOverlay,
  PlayAdIcon,
  RewardConfirm,
  SettingsOverlay,
  StartScreen,
  Tutorial,
  ValidationOverlay,
  WinOverlay,
} from "./components/Overlays";
import { beginRewarded, type AdSession, type RewardKind } from "./game/adManager";
import { setAmbienceEnabled, setAudioMuted, sfx, startAmbience, stopPourStream } from "./game/audio";
import { track } from "./game/analytics";
import { chapterForLevel, starsFor, TIER_COLOR, TIER_LABEL, TOTAL_LEVELS, tierForLevel } from "./game/difficulty";
import type { Tier } from "./game/difficulty";
import { dailyTierFor, DAILY_POOL_SIZE, getDailyDef, todayKey, yesterdayKey } from "./game/dailyManager";
import type { DailyDef } from "./game/dailyManager";
import { computeHint } from "./game/hintManager";
import { LIQUIDS } from "./game/levels";
import type { Hint } from "./game/hintManager";
import { cancelWarm, flushLevelCache, freshDeal, getLevelDef, warmLevels } from "./game/levelDatabase";
import type { LevelDef } from "./game/levelGenerator";
import {
  clearMid,
  deserializeDeal,
  flushAll,
  flushMid,
  loadDaily,
  loadMid,
  loadProgress,
  loadSettings,
  saveDaily,
  saveMid,
  saveProgress,
  saveSettings,
  serializeDeal,
} from "./game/saveManager";
import type { MidSave, ProgressSave } from "./game/saveManager";
import { cloneDeal, isSolved, topRun } from "./game/types";
import type { BottleData, Deal } from "./game/types";
import { DAILY_THEME, themeForChapter } from "./game/themes";
import type { ChapterTheme, ParticleKind } from "./game/themes";
import ChapterScene from "./components/ChapterScene";
import { validateLevels, emptyReport } from "./dev/validateLevels";
import type { ValidationReport } from "./dev/validateLevels";

const MAX_EXTRA_BOTTLES = 2;
const HISTORY_CAP = 60;

interface PourState {
  from: number;
  to: number;
  color: number;
  total: number;
  departed: number;
  arrived: number;
  shift: { dx: number; dy: number; dir: -1 | 1 };
  /** absolute mouth position of the lifted (tilted) bottle */
  origin: { x: number; y: number };
  /** absolute landing point in the target bottle */
  target: { x: number; y: number };
}

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; ttl: number; size: number; color: string;
  grav: number; shape: 0 | 1 | 2 | 3;
  rot: number; vrot: number;
  ratio?: number;
}

interface Blob {
  sx: number; sy: number; tx: number; ty: number;
  t0: number; dur: number; color: string; light: string;
  onLand: () => void;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/* ---------- small UI pieces ---------- */

function ActionBtn({
  label,
  ad = false,
  lockedMsg,
  tone,
  disabled,
  onClick,
  onLockedTap,
  children,
}: {
  label: string;
  ad?: boolean;
  lockedMsg?: string;
  tone: "wave" | "ghost" | "mint" | "coral";
  disabled?: boolean;
  onClick: () => void;
  onLockedTap?: (msg: string) => void;
  children: ReactNode;
}) {
  const locked = !!lockedMsg;
  return (
    <button
      aria-label={locked ? `${label} (locked)` : label}
      onPointerDown={(e) => {
        if (disabled) return;
        e.preventDefault();
        if (locked) {
          onLockedTap?.(lockedMsg!);
          return;
        }
        onClick();
      }}
      className={`flex flex-col items-center gap-1 outline-none ${disabled ? "pointer-events-none" : ""}`}
    >
      <span
        className={`game-btn game-btn-${tone} relative flex h-14 w-14 items-center justify-center`}
        style={locked ? { filter: "saturate(0.3) brightness(0.72)" } : undefined}
      >
        {children}
        {locked ? (
          <span className="ad-badge absolute -top-2 -right-2.5 flex items-center rounded-full px-1.5 py-0.5">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
              <rect x="5" y="10.5" width="14" height="10" rx="2.5" stroke="currentColor" strokeWidth="3" />
              <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </span>
        ) : (
          ad && (
            <span className="ad-badge absolute -top-2 -right-2.5 flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[7.5px] font-black tracking-wide uppercase">
              <PlayAdIcon className="h-3 w-3" />
              Ad
            </span>
          )
        )}
      </span>
      <span className={`font-display text-[9.5px] tracking-wide uppercase ${disabled ? "text-fog/30" : "text-fog/85"}`}>
        {label}
      </span>
    </button>
  );
}

function HudBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="hud-btn flex h-11 w-11 items-center justify-center rounded-xl">
      {children}
    </button>
  );
}

function rowLayout(n: number, maxCols: number): number[] {
  if (n <= maxCols) return [n];
  const rows = Math.ceil(n / maxCols);
  const base = Math.floor(n / rows);
  const rem = n % rows;
  return Array.from({ length: rows }, (_, r) => base + (r < rem ? 1 : 0));
}

function BootFlask() {
  return (
    <svg viewBox="0 0 64 64" className="h-24 w-24 drop-shadow-[0_10px_16px_rgba(10,2,16,0.55)]">
      <defs>
        <clipPath id="bootclip">
          <path d="M26 8h12v8c0 4.5 12 8 12 17v17a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8V33c0-9 12-12.5 12-17V8Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#bootclip)">
        <rect x="10" y="4" width="44" height="56" fill="#3a1550" />
        <rect
          x="10"
          y="10"
          width="44"
          height="56"
          fill="#ff5ea8"
          style={{ animation: "boot-fill 0.75s cubic-bezier(0.3,1.2,0.4,1) 0.15s both" }}
        />
      </g>
      <path
        d="M26 8h12v8c0 4.5 12 8 12 17v17a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8V33c0-9 12-12.5 12-17V8Z"
        fill="none"
        stroke="#241030"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <rect x="23" y="4.5" width="18" height="6" rx="3" fill="#ffd23f" stroke="#241030" strokeWidth="3" />
      <rect x="18" y="14" width="5" height="40" rx="2.5" fill="rgba(255,255,255,0.3)" />
    </svg>
  );
}

export default function App() {
  /* ---------- persistent state ---------- */
  const [progress, setProgress] = useState<ProgressSave>(() => loadProgress());
  const [muted, setMuted] = useState(() => !loadSettings().sound);
  const [music, setMusic] = useState(() => loadSettings().music);
  const [haptics, setHaptics] = useState(() => loadSettings().haptics);
  const [adPers, setAdPers] = useState(() => loadSettings().adPersonalization);
  const [tutDone, setTutDone] = useState(() => loadSettings().tutDone);
  const [dailySave, setDailySave] = useState(() => loadDaily());
  const [midSave, setMidSave] = useState<MidSave | null>(() => loadMid());

  /* ---------- ui state ---------- */
  const [boot, setBoot] = useState(true);
  const [rotate, setRotate] = useState(false);
  const [mode, setMode] = useState<"menu" | "campaign" | "play">("menu");
  const [playMode, setPlayMode] = useState<"career" | "daily">("career");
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
  const [hint, setHint] = useState<Hint | null>(null);
  const [winOpen, setWinOpen] = useState(false);
  const [winStats, setWinStats] = useState({ moves: 0, best: 0, isNewBest: false, stars: 1, streak: 0 });
  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hintLoading, setHintLoading] = useState(false);
  const [confirmKind, setConfirmKind] = useState<RewardKind | null>(null);
  const [adSession, setAdSession] = useState<AdSession | null>(null);
  const [toast, setToast] = useState<{ key: number; text: string } | null>(null);
  const [banner, setBanner] = useState<{ key: number; text: string } | null>(null);
  const [extraUsed, setExtraUsed] = useState(0);
  const [tutStep, setTutStep] = useState<0 | 1 | null>(null);
  const [validating, setValidating] = useState<ValidationReport | null>(null);
  const [flashes, setFlashes] = useState<Record<number, number>>({});
  const [shakes, setShakes] = useState<Record<number, number>>({});
  const [gulps, setGulps] = useState<Record<number, number>>({});
  const [winFlash, setWinFlash] = useState(0);
  const [vw, setVw] = useState(() => window.innerWidth);

  /* ---------- refs ---------- */
  const bottleEls = useRef<Array<HTMLDivElement | null>>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const blobsRef = useRef<Blob[]>([]);
  const shakeRef = useRef<{ until: number; dur: number; power: number } | null>(null);
  const movesRef = useRef(0);
  const pourTimers = useRef<number[]>([]);
  const epochRef = useRef(0);
  const defRef = useRef<LevelDef | null>(null);
  const dailyRef = useRef<DailyDef | null>(null);
  const dailyClearedRef = useRef(false);
  const hapticsRef = useRef(haptics);
  const dealRef = useRef<Deal>([]);

  useEffect(() => {
    dealRef.current = deal;
  }, [deal]);

  // mirror of the active pour, read by the canvas loop to draw the stream
  const pourRef = useRef<PourState | null>(null);
  useEffect(() => {
    pourRef.current = pour;
  }, [pour]);

  // mirror of the active hint, read by the canvas loop to draw the arrow
  const hintRef = useRef<Hint | null>(null);
  useEffect(() => {
    hintRef.current = hint;
  }, [hint]);

  // when the player follows a hint, the NEXT optimal move is revealed for free
  const hintChainRef = useRef(false);

  /* canvas weather follows the chapter theme */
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

  /* ---------- boot ---------- */

  useEffect(() => {
    const t = window.setTimeout(() => setBoot(false), 1050);
    track("session_started", {});

    const mq = window.matchMedia("(orientation: landscape) and (max-height: 500px)");
    const fn = () => setRotate(mq.matches);
    fn();
    mq.addEventListener("change", fn);

    const onVis = () => {
      if (document.visibilityState === "hidden") flushAll();
    };
    const onHide = () => flushAll();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onHide);

    const onResize = () => setVw(window.innerWidth);
    window.addEventListener("resize", onResize);

    // dev-only full campaign validation: index.html?validate[=from-to]
    const q = new URLSearchParams(window.location.search);
    if (q.has("validate")) {
      let from = 1;
      let to = TOTAL_LEVELS;
      const range = q.get("validate");
      if (range && range.includes("-")) {
        const [a, b] = range.split("-").map((x) => parseInt(x, 10));
        if (Number.isFinite(a) && Number.isFinite(b)) {
          from = clamp(a, 1, TOTAL_LEVELS);
          to = clamp(b, 1, TOTAL_LEVELS);
        }
      }
      setValidating(emptyReport());
      void validateLevels(from, to, (r) => setValidating({ ...r }));
    }

    return () => {
      window.clearTimeout(t);
      mq.removeEventListener("change", fn);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  /* warm a small window of upcoming levels whenever the frontier moves */
  useEffect(() => {
    warmLevels(progress.unlocked, 3);
  }, [progress.unlocked]);

  /* ---------- settings persistence ---------- */

  useEffect(() => {
    hapticsRef.current = haptics;
    setAudioMuted(muted);
    setAmbienceEnabled(music);
    saveSettings({ v: 3, sound: !muted, music, haptics, adPersonalization: adPers, tutDone });
  }, [muted, music, haptics, adPers, tutDone]);

  /* ---------- fx helpers ---------- */

  const splash = useCallback((x: number, y: number, color: string, n: number) => {
    for (let i = 0; i < n; i++) {
      particlesRef.current.push({
        x, y, vx: (Math.random() * 2 - 1) * 160, vy: -Math.random() * 180 - 40,
        life: 0, ttl: 0.45 + Math.random() * 0.3, size: 1.6 + Math.random() * 2.6,
        color, grav: 660, shape: 0, rot: 0, vrot: 0,
      });
    }
    particlesRef.current.push({ x, y, vx: 0, vy: 0, life: 0, ttl: 0.32, size: 6, color, grav: 0, shape: 2, rot: 0, vrot: 0 });
    for (let i = 0; i < 3; i++) {
      particlesRef.current.push({
        x: x + (Math.random() * 2 - 1) * 14, y: y + 6, vx: (Math.random() * 2 - 1) * 14,
        vy: -30 - Math.random() * 40, life: 0, ttl: 0.7 + Math.random() * 0.4,
        size: 1.6 + Math.random() * 2, color: "rgba(235,250,255,0.9)", grav: -60, shape: 3, rot: 0, vrot: 0,
      });
    }
  }, []);

  const confetti = useCallback((x: number, y: number, big = false) => {
    const n = big ? 26 : 16;
    for (let i = 0; i < n; i++) {
      const liq = LIQUIDS[i % LIQUIDS.length];
      particlesRef.current.push({
        x, y, vx: (Math.random() * 2 - 1) * (big ? 320 : 240), vy: -Math.random() * (big ? 480 : 380) - 120,
        life: 0, ttl: 1 + Math.random() * 0.8, size: 2.6 + Math.random() * 3.6,
        color: liq.color, grav: 640, shape: Math.random() < 0.55 ? 1 : 0,
        rot: Math.random() * 6.3, vrot: (Math.random() * 2 - 1) * 15,
      });
    }
  }, []);

  const doShake = useCallback((power: number) => {
    shakeRef.current = { until: performance.now() + 340, dur: 340, power };
  }, []);

  const bumpFlash = useCallback((i: number) => setFlashes((f) => ({ ...f, [i]: (f[i] ?? 0) + 1 })), []);
  const bumpShake = useCallback((i: number) => setShakes((s) => ({ ...s, [i]: (s[i] ?? 0) + 1 })), []);
  const bumpGulp = useCallback((i: number) => setGulps((s) => ({ ...s, [i]: (s[i] ?? 0) + 1 })), []);

  const ripple = useCallback((x: number, y: number) => {
    particlesRef.current.push({
      x, y, vx: 0, vy: 0, life: 0, ttl: 0.34, size: 8,
      color: "rgba(240,250,255,0.85)", grav: 0, shape: 2, rot: 0, vrot: 0, ratio: 1,
    });
  }, []);

  const showToast = useCallback((text: string) => {
    const key = Date.now();
    setToast({ key, text });
    window.setTimeout(() => setToast((t) => (t && t.key === key ? null : t)), 2400);
  }, []);

  const showBanner = useCallback((text: string) => {
    const key = Date.now();
    setBanner({ key, text });
    window.setTimeout(() => setBanner((b) => (b && b.key === key ? null : b)), 1800);
  }, []);

  /* ---------- canvas engine ---------- */

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext("2d");
    if (!g) return;
    let raf = 0;

    // chapter weather — colors/kind read live from weatherRef
    const motes = Array.from({ length: 24 }, (_, i) => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      len: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 1.6,
      spd: 9 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      ci: i,
      r: 1.6 + Math.random() * 2.6,
      alpha: 0.3 + Math.random() * 0.35,
    }));
    const sparkles = Array.from({ length: 9 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight * 0.8,
      r: 2.5 + Math.random() * 3,
      phase: Math.random() * Math.PI * 2,
      spd: 0.8 + Math.random() * 1.4,
    }));

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const W = window.innerWidth;
      const H = window.innerHeight;
      g.clearRect(0, 0, W, H);

      // chapter weather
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
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(xw - Math.cos(s.rot) * s.len * 0.5, s.y - Math.sin(s.rot) * s.len * 0.5);
          g.lineTo(xw + Math.cos(s.rot) * s.len * 0.5, s.y + Math.sin(s.rot) * s.len * 0.5);
          g.stroke();
        } else if (wx.kind === "ember") {
          g.fillStyle = color;
          g.globalAlpha = s.alpha * 0.35;
          g.beginPath();
          g.arc(xw, s.y, s.r * 2.4, 0, Math.PI * 2);
          g.fill();
          g.globalAlpha = Math.min(0.9, s.alpha + 0.3);
          g.beginPath();
          g.arc(xw, s.y, s.r, 0, Math.PI * 2);
          g.fill();
        } else {
          // dot (bubbles) & flake (snow/salt)
          g.fillStyle = color;
          g.beginPath();
          g.arc(xw, s.y, wx.kind === "flake" ? s.r * 0.8 : s.r, 0, Math.PI * 2);
          g.fill();
          if (wx.kind === "dot") {
            g.globalAlpha = s.alpha * 0.8;
            g.fillStyle = "#ffffff";
            g.beginPath();
            g.arc(xw - s.r * 0.3, s.y - s.r * 0.3, Math.max(0.5, s.r * 0.25), 0, Math.PI * 2);
            g.fill();
          }
        }
      }

      // twinkling sparkles (only in glittering chapters)
      if (wx.sparkles) {
        for (const s of sparkles) {
          s.phase += s.spd * dt;
          const a = Math.max(0, Math.sin(s.phase)) * 0.55;
          if (a <= 0.02) continue;
          g.globalAlpha = a;
          g.strokeStyle = wx.sparkleColor;
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(s.x - s.r, s.y);
          g.lineTo(s.x + s.r, s.y);
          g.moveTo(s.x, s.y - s.r);
          g.lineTo(s.x, s.y + s.r);
          g.stroke();
        }
      }
      g.globalAlpha = 1;

      const keep: Blob[] = [];
      for (const b of blobsRef.current) {
        const t = (now - b.t0) / b.dur;
        if (t >= 1) {
          splash(b.tx, b.ty, b.color, 7);
          b.onLand();
          continue;
        }
        const cx = (b.sx + b.tx) / 2;
        const cy = Math.min(b.sy, b.ty) - 60;
        const px = (tt: number) => (1 - tt) * (1 - tt) * b.sx + 2 * (1 - tt) * tt * cx + tt * tt * b.tx;
        const py = (tt: number) => (1 - tt) * (1 - tt) * b.sy + 2 * (1 - tt) * tt * cy + tt * tt * b.ty;

        g.strokeStyle = b.color;
        g.globalAlpha = 0.5;
        g.lineWidth = 3.4;
        g.beginPath();
        g.moveTo(b.sx, b.sy);
        for (let s = 1; s <= 8; s++) {
          const tt = t * (s / 8);
          g.lineTo(px(tt) + Math.sin(now * 0.02 + s * 1.7) * 1.6, py(tt));
        }
        g.stroke();
        g.globalAlpha = 1;

        const t2 = Math.max(0, t - 0.12);
        g.fillStyle = b.color;
        g.globalAlpha = 0.28;
        g.beginPath();
        g.arc(px(t2), py(t2), 4.4, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
        g.beginPath();
        g.ellipse(px(t), py(t), 5.4, 7.2, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = b.light;
        g.globalAlpha = 0.8;
        g.beginPath();
        g.arc(px(t) - 1.8, py(t) - 2.4, 2, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
        keep.push(b);
      }
      blobsRef.current = keep;

      // continuous pour ribbon between the tilted bottle and the target
      const pr = pourRef.current;
      if (pr && pr.departed > 0 && pr.arrived < pr.total) {
        const liq = LIQUIDS[pr.color];
        const sx = pr.origin.x;
        const sy = pr.origin.y;
        const tx = pr.target.x;
        const ty = pr.target.y;
        const cx = (sx + tx) / 2;
        const cy = Math.min(sy, ty) - 62;
        const fade = Math.min(1, pr.departed * 0.6) * (1 - (pr.arrived / pr.total) * 0.55);
        const pts: Array<[number, number]> = [];
        for (let s = 0; s <= 12; s++) {
          const tt = s / 12;
          const wob = s === 0 || s === 12 ? 0 : Math.sin(now * 0.028 + s * 1.4) * 1.9;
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
        g.globalAlpha = 0.85 * fade;
        g.lineWidth = 5.2;
        strokePath();
        g.strokeStyle = liq.light;
        g.globalAlpha = 0.55 * fade;
        g.lineWidth = 1.8;
        strokePath();
        g.globalAlpha = 1;
      }

      // hint: animated flowing arrow from the source bottle to the target
      const h = hintRef.current;
      if (h) {
        const fromEl = bottleEls.current[h.from];
        const toEl = bottleEls.current[h.to];
        if (fromEl && toEl) {
          const fr = fromEl.getBoundingClientRect();
          const tr = toEl.getBoundingClientRect();
          const sx = fr.left + fr.width / 2;
          const sy = fr.top + 4;
          const tx = tr.left + tr.width / 2;
          const ty = tr.top + 4;
          const cx = (sx + tx) / 2;
          const cy = Math.min(sy, ty) - 64;
          const pulse = 0.75 + 0.25 * Math.sin(now * 0.006);

          // dashed, flowing guide arc
          g.strokeStyle = "#ffd23f";
          g.globalAlpha = 0.9 * pulse;
          g.lineWidth = 3.4;
          g.lineCap = "round";
          g.setLineDash([10, 9]);
          g.lineDashOffset = -(now * 0.045) % 19;
          g.beginPath();
          g.moveTo(sx, sy);
          g.quadraticCurveTo(cx, cy, tx, ty);
          g.stroke();
          g.setLineDash([]);

          // arrowhead at the target bottle
          const at = 0.96;
          const px = (tt: number) => (1 - tt) * (1 - tt) * sx + 2 * (1 - tt) * tt * cx + tt * tt * tx;
          const py = (tt: number) => (1 - tt) * (1 - tt) * sy + 2 * (1 - tt) * tt * cy + tt * tt * ty;
          const ang = Math.atan2(py(at) - py(at - 0.06), px(at) - px(at - 0.06));
          g.fillStyle = "#ffd23f";
          g.globalAlpha = pulse;
          g.save();
          g.translate(px(at), py(at));
          g.rotate(ang);
          g.beginPath();
          g.moveTo(4, 0);
          g.lineTo(-9, -8);
          g.lineTo(-9, 8);
          g.closePath();
          g.fill();
          g.restore();
          g.globalAlpha = 1;
        }
      }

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
          const r = p.size + (p.life / p.ttl) * 34;
          g.globalAlpha = a * 0.8;
          g.strokeStyle = p.color;
          g.lineWidth = 2.4;
          g.beginPath();
          g.ellipse(p.x, p.y, r, r * (p.ratio ?? 0.4), 0, 0, Math.PI * 2);
          g.stroke();
        } else if (p.shape === 3) {
          g.globalAlpha = a * 0.8;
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
      const stage = stageRef.current;
      if (stage) {
        if (s && now < s.until) {
          const k = (s.until - now) / s.dur;
          const p = s.power * k;
          stage.style.transform = `translate(${(Math.random() * 2 - 1) * p}px, ${(Math.random() * 2 - 1) * p * 0.7}px)`;
        } else if (stage.style.transform) {
          stage.style.transform = "";
        }
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [splash]);

  /* ---------- timers ---------- */

  const clearTimers = useCallback(() => {
    pourTimers.current.forEach((t) => window.clearTimeout(t));
    pourTimers.current = [];
    stopPourStream();
  }, []);

  useEffect(() => () => {
    clearTimers();
    cancelWarm();
    flushAll();
    flushLevelCache();
  }, [clearTimers]);

  /* ---------- level flow ---------- */

  const resetBoard = useCallback(() => {
    clearTimers();
    blobsRef.current = [];
    hintChainRef.current = false;
    setPour(null);
    setSelected(null);
    setHint(null);
    setWinOpen(false);
    setBusy(false);
    setHistory([]);
    setMoves(0);
    movesRef.current = 0;
    setExtraUsed(0);
  }, [clearTimers]);

  const startCareerLevel = useCallback(
    async (id: number, resume: MidSave | null) => {
      const ep = ++epochRef.current;
      resetBoard();
      setGenError(null);
      setDealing(id);

      // `settled`/`timedOut` are shared mutable closure state — unlike `mode`,
      // the watchdog reads their CURRENT value, so it can never false-fire
      // after a deal, and a late-resolving deal can never ghost a state after
      // the watchdog has already reported an error.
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
          setDeal(deserializeDeal(resume.deal));
          setHistory(resume.history.map(deserializeDeal));
          setMoves(resume.moves);
          movesRef.current = resume.moves;
          setExtraUsed(resume.extraUsed);
          track("level_started", { level: id, resumed: true });
        } else {
          setDeal(freshDeal(def));
          track("level_started", { level: id, tier: def.tier, par: def.par });
        }
        const tier = tierForLevel(id);
        showBanner(
          id <= 3
            ? `Tutorial ${id}/3 · learn the pour`
            : `${TIER_LABEL[tier]} · ${chapterForLevel(id).name}`,
        );
        if (!tutDone) setTutStep(id === 1 ? 0 : null);
        else if (id === 2)
          window.setTimeout(() => {
            if (epochRef.current === ep) showBanner("Tip · Undo is always free");
          }, 2200);
        else if (id === 3)
          window.setTimeout(() => {
            if (epochRef.current === ep) showBanner("Tip · Restart deals the same board");
          }, 2200);
        setDealing(null);
        warmLevels(id + 1, 3);
      } catch (e) {
        window.clearTimeout(timeout);
        if (timedOut || epochRef.current !== ep) return;
        settled = true;
        setDealing(null);
        setGenError(id);
        // eslint-disable-next-line no-console
        console.error(`Level ${id} failed:`, e);
      }
    },
    [resetBoard, showBanner, tutDone],
  );

  const startDaily = useCallback(() => {
    const ep = ++epochRef.current;
    resetBoard();
    setGenError(null);
    setDealing("daily");

    // Shared mutable flags — read at fire time, so the watchdog can never
    // false-fire after a deal, and a late deal can't ghost after an error.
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
        const def = await getDailyDef(todayKey());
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
        showBanner(`Daily · ${TIER_LABEL[def.tier]} · #${def.slot}/${DAILY_POOL_SIZE}`);
        track("daily_started", { tier: def.tier, level: def.levelId, slot: def.slot });
        setDealing(null);
      } catch (e) {
        window.clearTimeout(timeout);
        if (timedOut || epochRef.current !== ep) return;
        settled = true;
        setDealing(null);
        showToast("Couldn't deal today's puzzle — tap Daily to retry");
        // eslint-disable-next-line no-console
        console.error("Daily deal failed:", e);
      }
    })();
  }, [resetBoard, showBanner, showToast]);

  const persistMid = useCallback(
    (d: Deal, mv: number, hist: Deal[], extra: number) => {
      if (playMode !== "career" || mode !== "play" || winOpen) return;
      // Write synchronously (immediate=true): the mid-puzzle snapshot must be
      // durable after EVERY move so the player always resumes exactly where
      // they left off — never a debounced window that could lose progress.
      saveMid(
        {
          v: 3,
          level,
          deal: serializeDeal(d),
          moves: mv,
          history: hist.slice(-40).map(serializeDeal),
          extraUsed: extra,
          ts: Date.now(),
        },
        true,
      );
    },
    [playMode, mode, winOpen, level],
  );

  useEffect(() => {
    if (deal.length > 0) persistMid(deal, moves, history, extraUsed);
  }, [deal, moves, history, extraUsed, persistMid]);

  /* ---------- pour choreography ---------- */

  const finishPour = useCallback(
    (next: Deal, ep: number) => {
      if (epochRef.current !== ep) return;
      setPour(null);
      setBusy(false);
      stopPourStream();

      if (tutStep === 1) {
        setTutStep(null);
        setTutDone(true);
      }

      if (!isSolved(next)) {
        // hint chaining: the player followed the last hint, so reveal the next
        // optimal move at no extra cost (they already watched the ad).
        if (hintChainRef.current) {
          hintChainRef.current = false;
          const epHint = epochRef.current;
          void computeHint(next).then((h) => {
            // only apply if the board is still exactly the one we solved
            // (guards against a stale hint if the player already moved on)
            if (h && epochRef.current === epHint && dealRef.current === next) {
              setHint(h);
              sfx.bubble();
            }
          });
        }
        return;
      }

      const m = movesRef.current;
      const stars = starsFor(m, par);
      track("level_completed", { level: playMode === "daily" ? "daily" : level, moves: m, par });
      track(`star_${stars}`, { level: playMode === "daily" ? "daily" : level });

      let streak = dailySave.streak;
      let best = 0;
      let isNewBest = false;

      if (playMode === "daily") {
        if (!dailyClearedRef.current) {
          dailyClearedRef.current = true;
          const today = todayKey();
          streak = dailySave.date === today ? dailySave.streak : dailySave.date === yesterdayKey() ? dailySave.streak + 1 : 1;
          const next = { v: 3, date: today, done: true, stars, moves: m, streak };
          setDailySave(next);
          saveDaily(next);
          track("daily_completed", { streak, stars });
        }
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
          unlocked: Math.max(progress.unlocked, level + 1),
        };
        setProgress(np);
        saveProgress(np);
        clearMid();
        setMidSave(null);
      }

      setWinStats({ moves: m, best, isNewBest, stars, streak });
      setWinFlash((k) => k + 1);
      const epWin = epochRef.current;
      window.setTimeout(() => {
        if (epochRef.current !== epWin) return;
        setWinOpen(true);
        sfx.win();
        buzz([40, 60, 40, 60, 120]);
        confetti(window.innerWidth / 2, window.innerHeight * 0.3, true);
        bottleEls.current.forEach((el, i) => {
          if (!el) return;
          const b = next[i];
          if (!b || b.sink) return;
          window.setTimeout(() => {
            if (epochRef.current !== epWin) return;
            const rct = el.getBoundingClientRect();
            confetti(rct.left + rct.width / 2, rct.top + rct.height * 0.2);
          }, 120 + i * 70);
        });
      }, 330);
    },
    [par, playMode, level, progress, dailySave, tutStep, confetti, buzz],
  );

  const startPour = useCallback(
    (from: number, to: number) => {
      const src = deal[from];
      const dst = deal[to];
      const run = topRun(src);
      if (!run) return;
      const room = dst.capacity - dst.units.length;
      const n = Math.min(run.len, room);
      if (n <= 0) return;

      const fr = bottleEls.current[from]?.getBoundingClientRect();
      const tr = bottleEls.current[to]?.getBoundingClientRect();
      if (!fr || !tr) return;

      if (hint && hint.from === from && hint.to === to) {
        track("hint_used", { level });
        // they followed the hint — queue the next optimal move to be revealed
        hintChainRef.current = true;
      } else {
        hintChainRef.current = false;
      }
      setHint(null);

      const sx0 = fr.left + fr.width / 2;
      const sy0 = fr.top + fr.height * 0.05;
      const tx = tr.left + tr.width / 2;
      const dir: -1 | 1 = tx >= sx0 ? 1 : -1;
      const dx = Math.abs(tx - sx0) < 8 ? dir * 34 : clamp((tx - sx0) * 0.82, -170, 170);
      const dy = -Math.min(64, fr.height * 0.3);
      const fillBefore = dst.units.length / dst.capacity;
      const ty = dst.sink
        ? tr.top + tr.height * 0.52
        : tr.top + tr.height * clamp(0.9 - 0.56 * fillBefore, 0.15, 0.9);

      const next = cloneDeal(deal);
      const moved = next[from].units.splice(next[from].units.length - n, n);
      next[to].units.push(...moved);

      const hist = [...history, cloneDeal(deal)].slice(-HISTORY_CAP);
      setHistory(hist);
      setDeal(next);
      const mv = moves + 1;
      setMoves(mv);
      movesRef.current = mv;
      setSelected(null);
      setBusy(true);
      sfx.pourStart();
      buzz(12);
      persistMid(next, mv, hist, extraUsed);

      const ep = epochRef.current;
      setPour({
        from, to, color: run.color, total: n, departed: 0, arrived: 0, shift: { dx, dy, dir },
        origin: { x: sx0 + dx, y: sy0 + dy },
        target: { x: tx, y: ty },
      });

      // droplet burst at the tilted mouth as the pour begins
      const burstLiq = LIQUIDS[run.color];
      for (let d = 0; d < 6; d++) {
        particlesRef.current.push({
          x: sx0 + dx,
          y: sy0 + dy,
          vx: (Math.random() * 2 - 1) * 90,
          vy: -Math.random() * 60 - 10,
          life: 0,
          ttl: 0.3 + Math.random() * 0.25,
          size: 1.4 + Math.random() * 2,
          color: d % 3 === 0 ? burstLiq.light : burstLiq.color,
          grav: 520,
          shape: 0,
          rot: 0,
          vrot: 0,
        });
      }

      const liq = LIQUIDS[run.color];
      for (let k = 0; k < n; k++) {
        const t = window.setTimeout(() => {
          if (epochRef.current !== ep) return;
          setPour((p) => (p ? { ...p, departed: p.departed + 1 } : p));
          blobsRef.current.push({
            sx: sx0 + dx, sy: sy0 + dy, tx, ty,
            t0: performance.now(), dur: 225,
            color: liq.color, light: liq.light,
              onLand: () => {
                if (epochRef.current !== ep) return;
                const landed = k + 1;
                const fill = (dst.units.length - (n - landed)) / dst.capacity;
                sfx.glug(clamp(fill, 0, 1), k);
                buzz(8);
                bumpGulp(to);
                setPour((p) => (p ? { ...p, arrived: p.arrived + 1 } : p));
              if (k === n - 1) {
                pourTimers.current.push(window.setTimeout(() => finishPour(next, ep), 160));
              }
            },
          });
        }, 190 + k * 115);
        pourTimers.current.push(t);
      }
    },
    [deal, history, moves, extraUsed, hint, level, finishPour, persistMid, buzz, bumpGulp],
  );

  const handleBottle = useCallback(
    (i: number, e?: ReactPointerEvent<HTMLDivElement>) => {
      if (busy || winOpen || helpOpen || settingsOpen || adSession || confirmKind || mode !== "play") return;
      if (e) ripple(e.clientX, e.clientY);
      const b = deal[i];
      if (!b) return;

      if (b.sink) {
        if (selected === null) {
          sfx.locked();
          bumpFlash(i);
          bumpShake(i);
          doShake(4);
          buzz(35);
          return;
        }
        const run = topRun(deal[selected]);
        if (!run) return;
        if (b.capacity - b.units.length <= 0) {
          sfx.invalid();
          bumpFlash(i);
          buzz(25);
          return;
        }
        startPour(selected, i);
        return;
      }

      if (selected === null) {
        if (b.units.length === 0) {
          sfx.drop();
          bumpShake(i);
          return;
        }
        setSelected(i);
        if (tutStep === 0) setTutStep(1);
        sfx.lift();
        buzz(8);
        return;
      }

      if (selected === i) {
        setSelected(null);
        sfx.drop();
        return;
      }

      const run = topRun(deal[selected]);
      if (!run) {
        setSelected(null);
        return;
      }
      const room = b.capacity - b.units.length;
      const legal = room > 0 && (b.units.length === 0 || b.units[b.units.length - 1] === run.color);
      if (!legal) {
        sfx.invalid();
        bumpFlash(i);
        bumpShake(i);
        doShake(3);
        buzz(25);
        return;
      }
      startPour(selected, i);
    },
    [busy, winOpen, helpOpen, settingsOpen, adSession, confirmKind, mode, deal, selected, startPour, bumpFlash, bumpShake, doShake, tutStep, buzz, ripple],
  );

  /* ---------- player actions ---------- */

  const undo = useCallback(() => {
    if (busy || winOpen || history.length === 0) return;
    const prev = history[history.length - 1];
    const hist = history.slice(0, -1);
    const mv = Math.max(0, movesRef.current - 1);
    setDeal(cloneDeal(prev));
    setHistory(hist);
    setMoves(mv);
    movesRef.current = mv;
    setSelected(null);
    setHint(null);
    hintChainRef.current = false;
    sfx.ui();
    buzz(8);
    persistMid(cloneDeal(prev), mv, hist, extraUsed);
  }, [busy, winOpen, history, extraUsed, persistMid, buzz]);

  const restart = useCallback(() => {
    if (busy) return;
    const base = playMode === "daily" ? dailyRef.current?.deal : defRef.current ? freshDeal(defRef.current) : null;
    if (!base) return;
    clearTimers();
    blobsRef.current = [];
    setDeal(base.map((b) => ({ ...b, units: [...b.units] })));
    setHistory([]);
    setMoves(0);
    movesRef.current = 0;
    setSelected(null);
    setHint(null);
    setWinOpen(false);
    setPour(null);
    setExtraUsed(0);
    sfx.ui();
    track("level_replayed", { level: playMode === "daily" ? "daily" : level });
    persistMid(base.map((b) => ({ ...b, units: [...b.units] })), 0, [], 0);
  }, [busy, playMode, level, clearTimers, persistMid]);

  /* ---------- rewarded flows (AdManager only) ---------- */

  const grantHint = useCallback(() => {
    const board = deal;
    setHintLoading(true);
    void computeHint(board)
      .then((h) => {
        setHintLoading(false);
        // only apply if the board we solved is still the live board
        if (h && board === dealRef.current) {
          setHint(h);
          track("hint_granted", { optimal: h.optimal });
          sfx.powerup();
        } else if (!h) {
          showToast("No pour to suggest — try Undo");
        }
      })
      .catch(() => {
        setHintLoading(false);
        showToast("Couldn't compute hint — try again");
      });
  }, [deal, showToast]);

  const grantBottle = useCallback(() => {
    const next = cloneDeal(deal);
    const id = Math.max(0, ...next.map((b) => b.id)) + 1;
    next.push({ id, capacity: 4, units: [], sink: false });
    const hist = [...history, cloneDeal(deal)].slice(-HISTORY_CAP);
    const mv = moves + 1;
    setHistory(hist);
    setDeal(next);
    setMoves(mv);
    movesRef.current = mv;
    const extra = extraUsed + 1;
    setExtraUsed(extra);
    setHint(null); // board changed — never suggest a stale move
    track("extra_bottle_granted", {});
    sfx.powerup();
    buzz(15);
    persistMid(next, mv, hist, extra);
    const ep = epochRef.current;
    window.setTimeout(() => {
      if (epochRef.current !== ep) return;
      const el = bottleEls.current[next.length - 1];
      const r = el?.getBoundingClientRect();
      if (r) confetti(r.left + r.width / 2, r.top + 30);
    }, 220);
  }, [deal, history, moves, extraUsed, persistMid, confetti, buzz]);

  const grantSkip = useCallback(() => {
    if (playMode !== "career") return;
    if (level >= TOTAL_LEVELS) {
      showToast("You're already at the final level");
      return;
    }
    const np: ProgressSave = {
      ...progress,
      unlocked: Math.max(progress.unlocked, level + 1),
      skipped: progress.skipped.includes(level) ? progress.skipped : [...progress.skipped, level],
    };
    setProgress(np);
    saveProgress(np, true);
    clearMid();
    setMidSave(null);
    track("skip_granted", { level });
    sfx.powerup();
    void startCareerLevel(level + 1, null);
  }, [playMode, progress, level, startCareerLevel]);

  const requestReward = useCallback((kind: RewardKind) => {
    sfx.ui();
    track(kind === "bottle" ? "extra_bottle_requested" : `${kind}_requested`, {});
    setConfirmKind(kind);
  }, []);

  const watchAd = useCallback(() => {
    const kind = confirmKind;
    setConfirmKind(null);
    if (!kind) return;
    const s = beginRewarded(kind, adPers);
    if (s === "unavailable") {
      showToast("Ad unavailable. Please try again.");
      return;
    }
    setAdSession(s);
  }, [confirmKind, adPers, showToast]);

  const onAdSettled = useCallback(
    (outcome: "rewarded" | "cancelled" | "unavailable") => {
      const kind = adSession?.kind;
      setAdSession(null);
      if (outcome === "unavailable") {
        showToast("Ad unavailable. Please try again.");
        return;
      }
      if (outcome !== "rewarded" || !kind) return;
      if (kind === "hint") grantHint();
      else if (kind === "bottle") grantBottle();
      else if (kind === "skip") grantSkip();
    },
    [adSession, grantHint, grantBottle, grantSkip, showToast],
  );

  /* ---------- navigation ---------- */

  const goHome = useCallback(() => {
    ++epochRef.current;
    clearTimers();
    blobsRef.current = [];
    setBusy(false);
    setPour(null);
    setSelected(null);
    setHint(null);
    setWinOpen(false);
    setMode("menu");
    // flush any debounced snapshot so Resume reflects the exact latest board
    flushMid();
    setMidSave(loadMid());
    sfx.ui();
  }, [clearTimers]);

  const handleNext = useCallback(() => {
    sfx.ui();
    if (playMode === "daily") {
      goHome();
      return;
    }
    if (level >= TOTAL_LEVELS) {
      showToast("All 1,500 levels sorted — legendary!");
      goHome();
      return;
    }
    void startCareerLevel(level + 1, null);
  }, [playMode, level, startCareerLevel, goHome, showToast]);

  /* ---------- keyboard ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (mode !== "play") return;
      const k = e.key.toLowerCase();
      if (k === "u") undo();
      else if (k === "r") restart();
      else if (k === "h") setHelpOpen((h) => !h);
      else if (k === "escape") {
        if (helpOpen) setHelpOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else setSelected(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, undo, restart, helpOpen, settingsOpen]);

  /* ---------- derived ---------- */

  const visualFor = (i: number, b: BottleData): number | undefined => {
    if (!pour) return undefined;
    if (i === pour.from) return b.units.length + (pour.total - pour.departed);
    if (i === pour.to) return Math.max(0, b.units.length - (pour.total - pour.arrived));
    return undefined;
  };

  const maxCols = vw < 360 ? 5 : 6;
  const rows = rowLayout(deal.length, maxCols);
  const bottleW = `clamp(46px, min(92px, calc((min(100vw, 560px) - 40px - ${(maxCols - 1) * 10}px) / ${maxCols}), calc((100vh - 300px) / ${rows.length * 2.4} - 8px)), 92px)`;

  const selRun = selected !== null ? topRun(deal[selected]) : null;
  const isHint = (i: number, b: BottleData): boolean => {
    if (selRun === null || selected === i || busy || winOpen) return false;
    const room = b.capacity - b.units.length;
    if (room <= 0) return false;
    if (b.sink) return true;
    return b.units.length === 0 || b.units[b.units.length - 1] === selRun.color;
  };

  const completedCount = Object.keys(progress.best).length;
  const sortedNow = deal.filter(
    (b) => !b.sink && b.units.length > 0 && b.units.every((u) => u === b.units[0]),
  ).length;
  const colorTarget =
    playMode === "daily" ? dailyRef.current?.colors ?? 0 : defRef.current?.colors ?? 0;
  const chapter = chapterForLevel(playMode === "career" ? Math.max(1, level) : 1);

  /* ---------- chapter world: every chapter is its own visual place ---------- */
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
  const tier: Tier = playMode === "daily" ? dailyRef.current?.tier ?? "hard" : chapter.tier;
  const today = todayKey();
  const dailyDoneToday = dailySave.date === today && dailySave.done;
  const adsQuiet = playMode === "career" && level <= 3; // calm tutorial

  let cursor = 0;
  const rowSlices = rows.map((r) => {
    const slice = deal.slice(cursor, cursor + r);
    cursor += r;
    return slice;
  });

  return (
    <div
      ref={stageRef}
      className="stage-bg relative flex h-full flex-col overflow-hidden"
      style={themeVars}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* this chapter's world */}
      <ChapterScene theme={theme} seed={mode === "play" && playMode === "career" ? chapter.index : playMode === "daily" ? 999 : frontierIdx} />

      <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-[45]" />

      {mode === "menu" && (
        <StartScreen
          startLevel={Math.min(midSave?.level ?? progress.unlocked, TOTAL_LEVELS)}
          hasResume={midSave !== null}
          completed={completedCount}
          chapterIndex={chapterForLevel(progress.unlocked).index}
          dailyStreak={dailySave.streak}
          dailyDone={dailyDoneToday}
          dailyTier={dailyTierFor(today)}
          onContinue={() => {
            startAmbience();
            sfx.ui();
            if (midSave) void startCareerLevel(midSave.level, midSave);
            else void startCareerLevel(Math.min(progress.unlocked, TOTAL_LEVELS), null);
          }}
          onCampaign={() => {
            startAmbience();
            sfx.ui();
            setMode("campaign");
          }}
          onDaily={() => {
            startAmbience();
            sfx.ui();
            startDaily();
          }}
          onHelp={() => {
            startAmbience();
            sfx.ui();
            setHelpOpen(true);
          }}
          onSettings={() => {
            startAmbience();
            sfx.ui();
            setSettingsOpen(true);
          }}
        />
      )}

      {mode === "campaign" && (
        <LevelSelect
          unlocked={progress.unlocked}
          best={progress.best}
          onSelect={(id) => {
            sfx.ui();
            void startCareerLevel(id, null);
          }}
          onBack={() => {
            sfx.ui();
            setMode("menu");
          }}
        />
      )}

      {mode === "play" && (
        <>
          {/* phone-width play column — native feel on any screen */}
          <div className="relative z-10 mx-auto flex h-full w-full max-w-[560px] flex-col">
          {/* ---------- HUD ---------- */}
          <header
            className="relative z-20 flex items-center gap-1.5 px-2.5 pt-2"
            style={{ paddingTop: "calc(0.5rem + env(safe-area-inset-top))" }}
          >
            <HudBtn label="Home" onClick={goHome}>
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M3.5 10.6 12 3.5l8.5 7.1"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M6 9.6V19a1.5 1.5 0 0 0 1.5 1.5H10v-5a2 2 0 0 1 2-2h0a2 2 0 0 1 2 2v5h2.5A1.5 1.5 0 0 0 18 19V9.6"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </HudBtn>

            <div className="chip flex items-center gap-1.5 rounded-xl px-2 py-1 sm:gap-2 sm:px-3 sm:py-1.5">
              {playMode === "daily" ? (
                <>
                  <FlameIcon className="h-5 w-5" />
                  <span className="font-display text-sm leading-none uppercase sm:text-base" style={{ color: TIER_COLOR[tier] }}>
                    Daily · {TIER_LABEL[tier]}
                  </span>
                </>
              ) : (
                <>
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: TIER_COLOR[tier], boxShadow: `0 0 8px ${TIER_COLOR[tier]}` }} />
                  <span key={level} className="anim-level font-display text-xl leading-none text-sun sm:text-2xl">{level}</span>
                  <span className="hidden text-[8px] font-extrabold tracking-[0.14em] text-fog/55 uppercase min-[380px]:inline">{TIER_LABEL[tier]}</span>
                </>
              )}
            </div>

            <div className="chip flex items-center gap-1.5 rounded-xl px-2 py-1 sm:gap-2 sm:px-3 sm:py-1.5">
              <span key={moves} className="anim-pop font-display text-base leading-none text-foam sm:text-lg">{moves}</span>
              <span
                key={starsFor(moves, par)}
                className="anim-pop hidden items-center gap-[2px] min-[400px]:flex"
                title={`Par ${par}`}
              >
                {[0, 1, 2].map((i) => {
                  const live = starsFor(moves, par);
                  return (
                    <svg key={i} viewBox="0 0 24 24" width="11" height="11">
                      <path
                        d="M12 2.6l2.9 5.9 6.5 1-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-1L12 2.6Z"
                        fill={i < live ? "#ffd23f" : "rgba(28,9,37,0.65)"}
                        stroke={i < live ? "#9c6b00" : "rgba(211,184,221,0.3)"}
                        strokeWidth="1.6"
                      />
                    </svg>
                  );
                })}
              </span>
              <span className="font-display text-[9px] text-fog/55 sm:text-[10px]">par {par}</span>
            </div>

            {colorTarget > 0 && (
              <div className="chip hidden items-center gap-1.5 rounded-xl px-2 py-1 min-[400px]:flex sm:gap-2 sm:px-3 sm:py-1.5">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className="text-mint">
                  <path d="M4 12.5 9.5 18 20 6.5" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span key={sortedNow} className="anim-pop font-display text-base leading-none text-mint sm:text-lg">
                  {sortedNow}
                  <span className="text-[10px] text-fog/55">/{colorTarget}</span>
                </span>
              </div>
            )}

            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              <HudBtn label={muted ? "Unmute" : "Mute"} onClick={() => setMuted((m) => !m)}>
                {muted ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    <path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    <path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                )}
              </HudBtn>
              <HudBtn label="How to play (H)" onClick={() => setHelpOpen(true)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M9 9.2A3.2 3.2 0 0 1 12.2 6c1.8 0 3.3 1.3 3.3 3.1 0 2.3-3.3 2.6-3.3 5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                  <circle cx="12.2" cy="17.8" r="1.4" fill="currentColor" />
                </svg>
              </HudBtn>
              <HudBtn label="Settings" onClick={() => setSettingsOpen(true)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="2" />
                  <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </HudBtn>
            </div>
          </header>

          {/* level intro banner */}
          {banner && (
            <div key={banner.key} className="anim-drop pointer-events-none absolute inset-x-0 top-20 z-30 flex justify-center" style={{ paddingTop: "env(safe-area-inset-top)" }}>
              <div className="chip rounded-full px-5 py-2 text-center">
                <span className="font-display text-[11px] tracking-[0.18em] uppercase" style={{ color: "var(--accent)" }}>
                  {banner.text}
                </span>
              </div>
            </div>
          )}

          {/* hint status */}
          {hint && (
            <div className="anim-drop pointer-events-none absolute inset-x-0 bottom-40 z-30 flex justify-center">
              <div className="chip rounded-full px-4 py-1.5">
                <span className="font-display text-[10.5px] tracking-[0.16em] text-sun uppercase">
                  {hint.optimal ? "Optimal move" : "Suggested move"} · follow the <span className="text-sun">golden arrow</span>
                </span>
              </div>
            </div>
          )}

          {/* ---------- bottle area ---------- */}
          <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center gap-5 px-2 pb-2">
            {rowSlices.map((row, ri) => (
              <div key={`${level}-${playMode}-${ri}`} className="flex items-end justify-center gap-2.5">
                {row.map((b) => {
                  const i = deal.indexOf(b);
                  return (
                    <div
                      key={b.id}
                      ref={(el) => {
                        bottleEls.current[i] = el;
                      }}
                      className="anim-rise"
                      style={{ width: bottleW, animationDelay: `${i * 40}ms` }}
                    >
                      <Bottle
                        data={b}
                        index={i}
                        onTap={handleBottle}
                        visualUnits={visualFor(i, b)}
                        selected={selected === i}
                        hint={isHint(i, b)}
                        hintSource={hint?.from === i}
                        hintTarget={hint?.to === i}
                        pourShift={pour && pour.from === i ? pour.shift : null}
                        bubbling={pour !== null && pour.to === i}
                        celebrate={winOpen && !b.sink && b.units.length > 0}
                        gulpSignal={gulps[i] ?? 0}
                        flashSignal={flashes[i] ?? 0}
                        shakeSignal={shakes[i] ?? 0}
                        interactive={!busy && !winOpen}
                        sloshing={!pour || (pour.from !== i && pour.to !== i)}
                      />
                    </div>
                  );
                })}
              </div>
            ))}

            {/* soft cloud shelf the bottles stand on */}
            <div className="pointer-events-none -mt-1.5 flex w-full max-w-xl flex-col items-center">
              <div className="h-3.5 w-[84%] rounded-full bg-white/40 blur-[3px]" />
              <div className="-mt-1 h-2.5 w-[58%] rounded-full bg-white/25 blur-[2px]" />
              <div className="mt-1 h-7 w-[66%] rounded-[100%] blur-lg" style={{ background: "radial-gradient(50% 50% at 50% 0%, rgba(20,8,28,0.28), transparent 70%)" }} />
            </div>
          </main>

          {/* ---------- action bar ---------- */}
          <nav
            className="relative z-20 border-t-2 px-3 backdrop-blur-sm"
            style={{
              paddingTop: "0.6rem",
              paddingBottom: "calc(0.7rem + env(safe-area-inset-bottom))",
              background: "var(--bar-bg)",
              borderColor: "var(--bar-line)",
            }}
          >
            <div className="mx-auto flex w-full max-w-md items-start justify-between">
              <ActionBtn label="Undo" tone="wave" disabled={busy || winOpen || history.length === 0} onClick={undo}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path d="M8.5 5 4 9.5 8.5 14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M4 9.5h9a6 6 0 0 1 6 6v0a6 6 0 0 1-6 6h-3" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                </svg>
              </ActionBtn>
              <ActionBtn label="Restart" tone="ghost" disabled={busy} onClick={restart}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path d="M20 12a8 8 0 1 1-2.34-5.66" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                  <path d="M20 3v4.5h-4.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </ActionBtn>
              <ActionBtn
                label={hintLoading ? "Solving…" : "Hint"}
                tone="wave"
                ad
                disabled={busy || winOpen || hintLoading}
                lockedMsg={adsQuiet ? "Power-ups unlock at Level 4" : undefined}
                onLockedTap={(msg) => {
                  sfx.drop();
                  buzz(12);
                  showToast(msg);
                }}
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
                label="Bottle"
                tone="mint"
                ad
                disabled={busy || winOpen || extraUsed >= MAX_EXTRA_BOTTLES}
                lockedMsg={adsQuiet ? "Power-ups unlock at Level 4" : undefined}
                onLockedTap={(msg) => {
                  sfx.drop();
                  buzz(12);
                  showToast(msg);
                }}
                onClick={() => requestReward("bottle")}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path d="M9.5 2.5h5v3.2c0 2 3.5 3 3.5 6.3v7a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 6 19v-7c0-3.3 3.5-4.3 3.5-6.3V2.5Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
                  <path d="M12 10.5v6M9 13.5h6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              </ActionBtn>
              <ActionBtn
                label="Skip"
                tone="coral"
                ad
                disabled={busy || winOpen}
                lockedMsg={
                  adsQuiet
                    ? "Power-ups unlock at Level 4"
                    : playMode !== "career"
                      ? "Skip is for career levels"
                      : undefined
                }
                onLockedTap={(msg) => {
                  sfx.drop();
                  buzz(12);
                  showToast(msg);
                }}
                onClick={() => requestReward("skip")}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path d="M5 5.5v13l8-6.5-8-6.5Z" fill="currentColor" />
                  <path d="M17.5 5v14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </ActionBtn>
            </div>
          </nav>

          {/* tutorial coach */}
          {tutStep !== null && level === 1 && !winOpen && !helpOpen && !settingsOpen && !adSession && (
            <Tutorial
              step={tutStep}
              onSkip={() => {
                setTutStep(null);
                setTutDone(true);
                sfx.ui();
              }}
            />
          )}
          </div>
        </>
      )}

      {/* win flash — fires the instant the board clears */}
      {winFlash > 0 && <div key={winFlash} className="win-flash pointer-events-none absolute inset-0 z-[36]" />}

      {/* vignette */}
      <div className="vignette pointer-events-none absolute inset-0 z-[35]" />

      {/* toast — global, so failures are visible on every screen */}
      {toast && (
        <div key={toast.key} className="anim-drop pointer-events-none absolute inset-x-0 top-24 z-[60] flex justify-center px-6" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <div className="chip rounded-full px-5 py-2 text-center">
            <span className="text-[12px] font-extrabold text-foam">{toast.text}</span>
          </div>
        </div>
      )}

      {/* dealing splash */}
      {dealing !== null && (
        <div className="stage-bg absolute inset-0 z-[55] flex flex-col items-center justify-center gap-3">
          <div className="relative">
            <div
              className="anim-ring-expand absolute -inset-6 rounded-full border-[3px]"
              style={{ borderColor: "var(--accent, #ffd23f)" }}
            />
            <div
              className="anim-ring-expand absolute -inset-6 rounded-full border-[3px]"
              style={{ borderColor: "var(--accent2, #ff5ea8)", animationDelay: "0.65s" }}
            />
            <BootFlask />
          </div>
          <div className="font-display text-lg text-foam" style={{ textShadow: "0 2px 4px rgba(20,6,30,0.5)" }}>
            {dealing === "daily" ? "Dealing today's puzzle…" : `Dealing Level ${dealing}…`}
          </div>
        </div>
      )}

      {/* generation failure — honest retry, never a trivial board */}
      {genError !== null && (
        <div className="absolute inset-0 z-[56] flex items-center justify-center bg-[#170a20]/85 p-6">
          <div className="panel anim-rise w-full max-w-xs rounded-3xl p-6 text-center">
            <h2 className="font-display text-xl text-foam">Level {genError} jammed</h2>
            <p className="mt-2 text-[13px] font-semibold text-fog">
              This puzzle couldn't be certified. It never ships a weak board — try dealing it again.
            </p>
            <button onClick={() => void startCareerLevel(genError, null)} className="game-btn game-btn-sun mt-5 w-full px-6 py-3 text-base uppercase">
              Retry
            </button>
            <button onClick={goHome} className="mt-2.5 w-full py-1.5 text-[11px] font-extrabold tracking-[0.16em] text-fog/60 uppercase hover:text-foam">
              Back to menu
            </button>
          </div>
        </div>
      )}

      {/* boot splash */}
      {boot && (
        <div className="stage-bg absolute inset-0 z-[70] flex flex-col items-center justify-center gap-4">
          <BootFlask />
          <div className="wordmark font-display anim-fade text-3xl tracking-tight">
            POUR<span className="text-sun">FECT</span>
          </div>
          <div className="anim-glow text-[10px] font-extrabold tracking-[0.32em] text-fog/60 uppercase">filling the bottles</div>
        </div>
      )}

      {/* rotate prompt */}
      {rotate && (
        <div className="stage-bg absolute inset-0 z-[65] flex flex-col items-center justify-center gap-5 px-8 text-center">
          <svg viewBox="0 0 64 64" className="anim-rotate-prompt h-20 w-20" fill="none">
            <rect x="20" y="8" width="24" height="48" rx="6" stroke="#ffd23f" strokeWidth="4" />
            <path d="M29 49h6" stroke="#ffd23f" strokeWidth="3.4" strokeLinecap="round" />
          </svg>
          <div>
            <h2 className="font-display text-2xl text-foam">Rotate your phone</h2>
            <p className="mt-1.5 text-sm font-bold text-fog/75">Pourfect pours best in portrait.</p>
          </div>
        </div>
      )}

      {/* ---------- overlays ---------- */}
      {winOpen && mode === "play" && (
        <WinOverlay
          daily={playMode === "daily"}
          level={level}
          moves={winStats.moves}
          par={par}
          stars={winStats.stars}
          best={winStats.best}
          isNewBest={winStats.isNewBest}
          streak={winStats.streak}
          nextLabel={playMode === "daily" ? "Back to menu" : "Next level"}
          levelsLabel={playMode === "daily" ? "Menu" : "Levels"}
          onNext={handleNext}
          onReplay={() => {
            sfx.ui();
            restart();
          }}
          onLevels={() => {
            sfx.ui();
            if (playMode === "career") {
              setWinOpen(false);
              setMode("campaign");
            } else {
              goHome();
            }
          }}
        />
      )}
      {helpOpen && <HelpOverlay onClose={() => setHelpOpen(false)} />}
      {settingsOpen && (
        <SettingsOverlay
          sound={!muted}
          music={music}
          haptics={haptics}
          adPersonalization={adPers}
          onSound={() => setMuted((m) => !m)}
          onMusic={() => {
            setMusic((m) => {
              if (!m) startAmbience();
              return !m;
            });
          }}
          onHaptics={() => setHaptics((h) => !h)}
          onAdPersonalization={() => setAdPers((a) => !a)}
          onReset={() => {
            const np: ProgressSave = { v: 3, unlocked: 1, best: {}, skipped: [] };
            setProgress(np);
            saveProgress(np, true);
            clearMid();
            setMidSave(null);
            const nd = { v: 3, date: "", done: false, stars: 0, moves: 0, streak: 0 };
            setDailySave(nd);
            saveDaily(nd);
            sfx.ui();
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* rewarded confirmations — always voluntary */}
      {confirmKind === "hint" && (
        <RewardConfirm
          title="Need a nudge?"
          body="Watch a short ad and we'll highlight the strongest next pour on your current board."
          rewardLabel="get hint"
          tone="wave"
          onWatch={watchAd}
          onCancel={() => setConfirmKind(null)}
        />
      )}
      {confirmKind === "bottle" && (
        <RewardConfirm
          title="Running out of room?"
          body="Watch a short ad to drop in one spare empty bottle. It works with undo, restart and save — and clears on restart."
          rewardLabel="+1 bottle"
          tone="mint"
          onWatch={watchAd}
          onCancel={() => setConfirmKind(null)}
        />
      )}
      {confirmKind === "skip" && (
        <RewardConfirm
          title="Skip this level?"
          body="Watch a short ad to jump to the next level. Skipped levels earn no stars but stay replayable from the campaign."
          rewardLabel="skip level"
          tone="coral"
          onWatch={watchAd}
          onCancel={() => setConfirmKind(null)}
        />
      )}

      {adSession && (
        <AdOverlay
          session={adSession}
          rewardLabel={adSession.kind === "hint" ? "your hint" : adSession.kind === "bottle" ? "your bottle" : "your skip"}
          onSettled={onAdSettled}
        />
      )}

      {validating && <ValidationOverlay report={validating} onClose={() => setValidating(null)} />}
    </div>
  );
}
