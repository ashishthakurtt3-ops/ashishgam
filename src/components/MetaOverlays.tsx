import { useMemo, useState } from "react";
import { MemoBottle as Bottle } from "./Bottle";
import {
  BOTTLE_SHAPES,
  CAP_STYLES,
  computePlayerSummary,
  isCosmeticUnlocked,
  LIQUID_STYLES,
  totalStarsEarned,
  type BottleShapeId,
  type CapStyleId,
  type LiquidStyleId,
} from "../game/cosmetics";
import { buildCurrentMonthCalendar, todayKey } from "../game/dailyManager";
import { TIER_COLOR, TIER_LABEL, TOTAL_LEVELS } from "../game/difficulty";
import type { CosmeticsSave, DailySave, ProgressSave, StatsSave } from "../game/saveManager";
import type { BottleData } from "../game/types";
import { FlameIcon, LockIcon, MiniStars, StarIcon } from "./Overlays";
import BottomSheet from "./BottomSheet";

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="hud-btn flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl"
      aria-label="Close"
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
        <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </button>
  );
}

/* ---------- Style Studio (Star-unlocked Cosmetics) ---------- */

const PREVIEW_BOTTLE: BottleData = {
  id: 901,
  capacity: 4,
  units: [5, 5, 5, 5],
  sink: false,
};

const PREVIEW_MIXED: BottleData = {
  id: 902,
  capacity: 4,
  units: [0, 2, 4, 8],
  sink: false,
};

export function CosmeticsOverlay({
  progress,
  cosmetics,
  colorBlind,
  onChange,
  onClose,
}: {
  progress: ProgressSave;
  cosmetics: CosmeticsSave;
  colorBlind: boolean;
  onChange: (next: CosmeticsSave) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"shape" | "liquid" | "cap">("shape");
  const stars = useMemo(() => totalStarsEarned(progress), [progress]);

  return (
    <BottomSheet onClose={onClose} zIndexClass="z-40">
      <div data-modal="cosmetics" className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[clamp(1.25rem,5.2cqw,1.6rem)] leading-none text-foam">
              Style <span className="text-sun">Studio</span>
            </h2>
            <p className="mt-1 text-xs font-bold text-fog/80 tabular-nums">
              ★ {stars} stars earned · unlock styles as you play
            </p>
          </div>
          <CloseButton onClick={onClose} />
        </div>

        {/* Live preview */}
        <div className="mt-3 flex items-center justify-center gap-6 rounded-2xl bg-black/20 py-3">
          <div className="w-[54px]">
            <Bottle
              data={PREVIEW_MIXED}
              selected={false}
              interactive={false}
              bottleShape={cosmetics.shape}
              liquidStyle={cosmetics.liquid}
              capStyle={cosmetics.cap}
              colorBlind={colorBlind}
            />
          </div>
          <div className="w-[54px]">
            <Bottle
              data={PREVIEW_BOTTLE}
              selected={false}
              interactive={false}
              completed
              bottleShape={cosmetics.shape}
              liquidStyle={cosmetics.liquid}
              capStyle={cosmetics.cap}
              colorBlind={colorBlind}
            />
          </div>
        </div>

        {/* Category tabs */}
        <div className="chip mt-3 flex gap-1 rounded-xl p-1">
          {(
            [
              ["shape", "Bottles"],
              ["liquid", "Liquids"],
              ["cap", "Caps & Trails"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[44px] flex-1 whitespace-nowrap rounded-lg px-2 py-2 font-display text-xs transition-colors ${
                tab === id ? "bg-sun text-[#4d3400]" : "text-fog/80 hover:bg-white/10 hover:text-foam"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Items */}
        <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
          {tab === "shape" &&
            BOTTLE_SHAPES.map((item) => {
              const unlocked = isCosmeticUnlocked(item.starsRequired, stars);
              const active = cosmetics.shape === item.id;
              return (
                <CosmeticRow
                  key={item.id}
                  name={item.name}
                  desc={item.desc}
                  swatch={item.swatch}
                  accent={item.accent}
                  starsRequired={item.starsRequired}
                  unlocked={unlocked}
                  active={active}
                  onSelect={() => onChange({ ...cosmetics, shape: item.id as BottleShapeId })}
                />
              );
            })}
          {tab === "liquid" &&
            LIQUID_STYLES.map((item) => {
              const unlocked = isCosmeticUnlocked(item.starsRequired, stars);
              const active = cosmetics.liquid === item.id;
              return (
                <CosmeticRow
                  key={item.id}
                  name={item.name}
                  desc={item.desc}
                  swatch={item.swatch}
                  accent={item.accent}
                  starsRequired={item.starsRequired}
                  unlocked={unlocked}
                  active={active}
                  onSelect={() => onChange({ ...cosmetics, liquid: item.id as LiquidStyleId })}
                />
              );
            })}
          {tab === "cap" &&
            CAP_STYLES.map((item) => {
              const unlocked = isCosmeticUnlocked(item.starsRequired, stars);
              const active = cosmetics.cap === item.id;
              return (
                <CosmeticRow
                  key={item.id}
                  name={item.name}
                  desc={item.desc}
                  swatch={item.swatch}
                  accent={item.accent}
                  starsRequired={item.starsRequired}
                  unlocked={unlocked}
                  active={active}
                  onSelect={() => onChange({ ...cosmetics, cap: item.id as CapStyleId })}
                />
              );
            })}
        </div>
      </div>
    </BottomSheet>
  );
}

function CosmeticRow({
  name,
  desc,
  swatch,
  accent,
  starsRequired,
  unlocked,
  active,
  onSelect,
}: {
  name: string;
  desc: string;
  swatch: string;
  accent: string;
  starsRequired: number;
  unlocked: boolean;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      disabled={!unlocked}
      onClick={onSelect}
      className={`chip flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors ${
        active ? "ring-2 ring-sun" : ""
      } ${!unlocked ? "cursor-not-allowed opacity-65" : "hover:brightness-110"}`}
    >
      <span
        className="h-9 w-9 shrink-0 rounded-xl border-2 border-[#1c0925]"
        style={{ background: `linear-gradient(135deg, ${swatch}, ${accent})` }}
      />
      <span className="min-w-0 flex-1">
        <span className="font-display block truncate text-sm text-foam">{name}</span>
        <span className="block truncate text-[11px] font-semibold text-fog/75">{desc}</span>
      </span>
      {active ? (
        <span className="shrink-0 font-display text-xs text-mint">Equipped</span>
      ) : unlocked ? (
        <span className="shrink-0 font-display text-xs text-sun">Equip</span>
      ) : (
        <span className="flex shrink-0 items-center gap-1 font-display text-xs text-fog/70 tabular-nums">
          <LockIcon className="h-3.5 w-3.5" />★ {starsRequired}
        </span>
      )}
    </button>
  );
}

/* ---------- Daily Monthly Calendar & Streak Hub ---------- */

export function DailyCalendarOverlay({
  daily,
  onPlayDate,
  onClose,
}: {
  daily: DailySave;
  onPlayDate: (dateKey: string) => void;
  onClose: () => void;
}) {
  const today = todayKey();
  const cal = useMemo(() => buildCurrentMonthCalendar(today), [today]);
  const history = daily.history ?? {};
  const todayRec = history[today];
  const monthCleared = cal.cells.filter((c) => Boolean(history[c.dateKey])).length;
  const elapsedDays = cal.cells.filter((c) => !c.isFuture).length;

  return (
    <BottomSheet onClose={onClose} zIndexClass="z-40">
      <div data-modal="daily-calendar" className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FlameIcon className="h-6 w-6" />
            <div>
              <h2 className="font-display text-[clamp(1.2rem,5cqw,1.5rem)] leading-none text-foam">
                Daily <span className="text-sun">Calendar</span>
              </h2>
              <p className="mt-0.5 text-[11px] font-bold text-fog/80">{cal.label}</p>
            </div>
          </div>
          <CloseButton onClick={onClose} />
        </div>

        {/* Summary metrics (unboxed clean metadata row) */}
        <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-black/20 px-3 py-2.5 text-center tabular-nums">
          <div>
            <div className="text-[10px] font-bold text-fog/65">Streak</div>
            <div className="font-display text-lg text-sun">{daily.streak}d</div>
          </div>
          <div>
            <div className="text-[10px] font-bold text-fog/65">Month</div>
            <div className="font-display text-lg text-mint">
              {monthCleared}/{elapsedDays}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold text-fog/65">Freezes</div>
            <div className="font-display text-lg text-sky">{daily.freezes ?? 0}</div>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-fog/55">
          {["S", "M", "T", "W", "T", "F", "S"].map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="mt-1.5 grid grid-cols-7 gap-1 overflow-y-auto">
          {Array.from({ length: cal.firstWeekday }, (_, i) => (
            <div key={`pad-${i}`} />
          ))}
          {cal.cells.map((cell) => {
            const rec = history[cell.dateKey];
            return (
              <button
                key={cell.dateKey}
                type="button"
                disabled={cell.isFuture}
                onClick={() => onPlayDate(cell.dateKey)}
                title={`${cell.dateKey} · ${TIER_LABEL[cell.tier]}`}
                className={`flex aspect-square flex-col items-center justify-center rounded-xl border-2 text-center transition-transform ${
                  cell.isFuture
                    ? "cursor-not-allowed border-white/5 bg-black/15 text-fog/25"
                    : rec
                      ? "border-[#2f6b3f] bg-[#1d3a24] text-foam hover:scale-105"
                      : cell.isToday
                        ? "border-sun bg-[#5a3b0c] text-sun hover:scale-105"
                        : "border-white/15 bg-white/5 text-foam/85 hover:scale-105"
                }`}
              >
                <span className="font-display text-xs leading-none tabular-nums">{cell.day}</span>
                {rec ? (
                  <MiniStars count={rec.stars} size={7} />
                ) : !cell.isFuture ? (
                  <span
                    className="mt-1 h-1.5 w-1.5 rounded-full"
                    style={{ background: TIER_COLOR[cell.tier] }}
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        <p className="mt-2.5 text-center text-[11px] font-semibold text-fog/70">
          Tap any past day this month to play it. Streak freezes protect a missed day automatically.
        </p>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => onPlayDate(today)}
            className="game-btn game-btn-sun min-h-[48px] flex-1 px-4 py-2.5 text-sm uppercase"
          >
            {todayRec ? "Replay Today" : "Play Today"}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

/* ---------- Player Profile, Stats & Achievements ---------- */

export function StatsOverlay({
  progress,
  daily,
  stats,
  onClose,
}: {
  progress: ProgressSave;
  daily: DailySave;
  stats: StatsSave;
  onClose: () => void;
}) {
  const summary = useMemo(() => computePlayerSummary(progress, daily, stats), [progress, daily, stats]);
  const unlockedCount = summary.achievements.filter((a) => a.unlocked).length;
  const fastestText =
    summary.fastestClearMs !== null ? `${(summary.fastestClearMs / 1000).toFixed(1)}s` : "—";

  return (
    <BottomSheet onClose={onClose} zIndexClass="z-40">
      <div data-modal="stats" className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[clamp(1.25rem,5.2cqw,1.6rem)] leading-none text-foam">
              Player <span className="text-sun">Stats</span>
            </h2>
            <p className="mt-1 text-xs font-bold text-fog/80 tabular-nums">
              {unlockedCount}/{summary.achievements.length} badges unlocked
            </p>
          </div>
          <CloseButton onClick={onClose} />
        </div>

        {/* 4 core stats */}
        <div className="mt-3 grid grid-cols-2 gap-2 tabular-nums">
          <div className="rounded-xl bg-black/25 px-2.5 py-2 text-center">
            <div className="text-[10px] font-bold text-fog/65">Stars</div>
            <div className="font-display text-lg text-sun">★ {summary.totalStars}</div>
          </div>
          <div className="rounded-xl bg-black/25 px-2.5 py-2 text-center">
            <div className="text-[10px] font-bold text-fog/65">3★ Rate</div>
            <div className="font-display text-lg text-mint">{summary.threeStarRate}%</div>
          </div>
          <div className="rounded-xl bg-black/25 px-2.5 py-2 text-center">
            <div className="text-[10px] font-bold text-fog/65">Total Pours</div>
            <div className="font-display text-lg text-foam">{summary.totalPours}</div>
          </div>
          <div className="rounded-xl bg-black/25 px-2.5 py-2 text-center">
            <div className="text-[10px] font-bold text-fog/65">Fastest</div>
            <div className="font-display text-lg text-sky">{fastestText}</div>
          </div>
        </div>

        <p className="mt-2 text-center text-[11px] font-bold text-fog/75 tabular-nums">
          Levels cleared: {summary.levelsCleared}/{TOTAL_LEVELS} · Best streak: {summary.longestStreak}d · Bottles sealed: {summary.bottlesCompleted}
        </p>

        {/* Achievements */}
        <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
          {summary.achievements.map((a) => (
            <div
              key={a.id}
              className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                a.unlocked
                  ? "border-sun/45 bg-sun/10"
                  : "border-white/10 bg-black/20 opacity-70"
              }`}
            >
              <div className="min-w-0">
                <div className="font-display truncate text-sm text-foam">{a.title}</div>
                <div className="truncate text-[11px] font-semibold text-fog/75">{a.desc}</div>
              </div>
              <span
                className={`shrink-0 font-display text-xs tabular-nums ${
                  a.unlocked ? "text-mint" : "text-fog/60"
                }`}
              >
                {a.unlocked ? "Unlocked" : a.progressText}
              </span>
            </div>
          ))}
        </div>
      </div>
    </BottomSheet>
  );
}

/* ---------- Gameplay Pause / Quick-Menu Sheet (replaces cluttered HUD icons) ---------- */

export function PauseMenuOverlay({
  sound,
  music,
  quickPour,
  colorBlind,
  reducedMotion,
  hostMuted,
  onSound,
  onMusic,
  onQuickPour,
  onColorBlind,
  onReducedMotion,
  onStudio,
  onHelp,
  onSettings,
  onHome,
  onClose,
}: {
  sound: boolean;
  music: boolean;
  quickPour: boolean;
  colorBlind: boolean;
  reducedMotion: boolean;
  hostMuted: boolean;
  onSound: () => void;
  onMusic: () => void;
  onQuickPour: () => void;
  onColorBlind: () => void;
  onReducedMotion: () => void;
  onStudio: () => void;
  onHelp: () => void;
  onSettings: () => void;
  onHome: () => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet onClose={onClose} zIndexClass="z-40">
      <div data-modal="pause">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[clamp(1.25rem,5.2cqw,1.6rem)] text-foam">
            Game <span className="text-sun">Menu</span>
          </h2>
          <CloseButton onClick={onClose} />
        </div>

        <button
          type="button"
          onClick={onClose}
          className="game-btn game-btn-sun mt-4 min-h-[48px] w-full px-6 py-3 text-base uppercase"
        >
          Resume
        </button>

        {/* Quick toggles */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={hostMuted}
            onClick={onSound}
            className={`chip min-h-[50px] rounded-xl px-3 py-2 text-left text-xs font-bold ${hostMuted ? "opacity-55" : ""}`}
          >
            <div className="font-display text-foam">Sound</div>
            <div className="text-fog/75">{hostMuted ? "Host muted" : sound ? "On" : "Off"}</div>
          </button>
          <button
            type="button"
            disabled={hostMuted}
            onClick={onMusic}
            className={`chip min-h-[50px] rounded-xl px-3 py-2 text-left text-xs font-bold ${hostMuted ? "opacity-55" : ""}`}
          >
            <div className="font-display text-foam">Ambience</div>
            <div className="text-fog/75">{hostMuted ? "Host muted" : music ? "On" : "Off"}</div>
          </button>
          <button
            type="button"
            onClick={onQuickPour}
            className="chip min-h-[50px] rounded-xl px-3 py-2 text-left text-xs font-bold"
          >
            <div className="font-display text-foam">Quick-Pour</div>
            <div className={quickPour ? "text-mint" : "text-fog/75"}>{quickPour ? "On" : "Off"}</div>
          </button>
          <button
            type="button"
            onClick={onColorBlind}
            className="chip min-h-[50px] rounded-xl px-3 py-2 text-left text-xs font-bold"
          >
            <div className="font-display text-foam">Symbols</div>
            <div className={colorBlind ? "text-mint" : "text-fog/75"}>{colorBlind ? "High Contrast" : "Subtle"}</div>
          </button>
        </div>

        <button
          type="button"
          onClick={onReducedMotion}
          className="chip mt-2 flex min-h-[46px] w-full items-center justify-between rounded-xl px-3.5 py-2 text-xs font-bold"
        >
          <span className="font-display text-foam">Reduced Motion</span>
          <span className={reducedMotion ? "text-mint" : "text-fog/75"}>{reducedMotion ? "On" : "Off"}</span>
        </button>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onStudio();
            }}
            className="game-btn game-btn-wave min-h-[44px] px-3 py-2 text-xs uppercase"
          >
            Style Studio
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onHelp();
            }}
            className="game-btn game-btn-ghost min-h-[44px] px-3 py-2 text-xs uppercase"
          >
            How to Play
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onSettings();
            }}
            className="game-btn game-btn-ghost min-h-[44px] px-3 py-2 text-xs uppercase"
          >
            All Settings
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onHome();
            }}
            className="game-btn game-btn-ghost min-h-[44px] px-3 py-2 text-xs uppercase"
          >
            Main Menu
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

/* ---------- End-of-Content / Campaign Complete Overlay (Level 1500) ---------- */

export function CampaignCompleteOverlay({
  totalStars,
  levelsCleared,
  onCampaign,
  onDaily,
  onHome,
}: {
  totalStars: number;
  levelsCleared: number;
  onCampaign: () => void;
  onDaily: () => void;
  onHome: () => void;
}) {
  return (
    <BottomSheet onClose={onHome} zIndexClass="z-40">
      <div data-modal="campaign-complete" className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#6e4a00] bg-gradient-to-b from-[#ffe58a] to-[#f5ad16]">
          <StarIcon filled size={42} />
        </div>
        <div className="mt-3 font-display text-xs tracking-[0.28em] text-sun uppercase">
          Campaign Complete
        </div>
        <h2 className="font-display mt-1.5 text-[clamp(1.4rem,6cqw,1.9rem)] text-foam">
          All {TOTAL_LEVELS} Levels Sorted!
        </h2>
        <p className="mt-2 text-xs font-semibold leading-relaxed text-fog">
          You conquered every chapter from First Pours to Poseidon&apos;s Lock. Replay any level for 3★ perfection or keep your Daily streak alive.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 tabular-nums">
          <div className="rounded-xl bg-black/25 px-3 py-2.5">
            <div className="text-[10px] font-bold text-fog/65">Levels Cleared</div>
            <div className="font-display text-xl text-mint">
              {levelsCleared}/{TOTAL_LEVELS}
            </div>
          </div>
          <div className="rounded-xl bg-black/25 px-3 py-2.5">
            <div className="text-[10px] font-bold text-fog/65">Total Stars</div>
            <div className="font-display text-xl text-sun">★ {totalStars}</div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onDaily}
            className="game-btn game-btn-sun btn-shine min-h-[48px] w-full px-6 py-3 text-base uppercase"
          >
            Play Daily Puzzle
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCampaign}
              className="game-btn game-btn-wave min-h-[44px] flex-1 px-4 py-2.5 text-xs uppercase"
            >
              Replay Levels
            </button>
            <button
              type="button"
              onClick={onHome}
              className="game-btn game-btn-ghost min-h-[44px] flex-1 px-4 py-2.5 text-xs uppercase"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
