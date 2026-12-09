import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { TIER_LABEL, TOTAL_LEVELS, type Tier } from "../game/difficulty";
import { sfx } from "../game/audio";
import type { NextUnlockProgress } from "../game/flowHelpers";
import BottomSheet from "./BottomSheet";
import { MascotMark, StartHeroArtwork } from "./StartHeroShowcase";

export { MascotMark };

/* ---------- shared icons ---------- */

export function StarIcon({ className, filled, size = 40, delay = 0 }: { className?: string; filled: boolean; size?: number; delay?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={className} width={size} height={size} style={{ animationDelay: `${delay}s` }}>
      <path
        d="M12 2.6l2.9 5.9 6.5 1-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-1L12 2.6Z"
        fill={filled ? "#ffd23f" : "rgba(28,9,37,0.6)"}
        stroke={filled ? "#9c6b00" : "rgba(211,184,221,0.35)"}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {filled && <path d="M9 8.5l1.6 3.2 3.4.5" stroke="#fff3c4" strokeWidth="1.4" strokeLinecap="round" fill="none" />}
    </svg>
  );
}

export function FlameIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      <path
        d="M12 2.5c1.2 3.4-1.6 5-1.6 8a4.6 4.6 0 0 0 .5 2.1C9.6 12.4 8.6 11 8.5 9.2 6.4 11 5 13.6 5 16a7 7 0 0 0 14 0c0-5.6-4.5-8.2-7-13.5Z"
        fill="#ff8a3d"
        stroke="#8c2818"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 21a3.5 3.5 0 0 1-3.5-3.5c0-1.9 1.6-3 3.5-5 1.9 2 3.5 3.1 3.5 5A3.5 3.5 0 0 1 12 21Z" fill="#ffd23f" />
    </svg>
  );
}

export function PlayAdIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      <rect x="2.5" y="4.5" width="19" height="15" rx="4" stroke="currentColor" strokeWidth="2.2" />
      <path d="M10 9.2v5.6L15 12l-5-2.8Z" fill="currentColor" />
    </svg>
  );
}

export function LockIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" stroke="currentColor" strokeWidth="2.2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/** Non-hue-only difficulty crest icon (Bolt = Hard, Flame = Super Hard, Crown = God) */
export function TierBadgeIcon({ tier, className = "h-3.5 w-3.5" }: { tier: Tier; className?: string }) {
  if (tier === "god") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path
          d="M3 18h18l-1.5-9.5-4.5 3.8-3-6.3-3 6.3-4.5-3.8L3 18Z"
          fill="#ff5e6c"
          stroke="#4d0d16"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (tier === "super") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path
          d="M12 2.5c1.2 3.4-1.6 5-1.6 8a4.6 4.6 0 0 0 .5 2.1C9.6 12.4 8.6 11 8.5 9.2 6.4 11 5 13.6 5 16a7 7 0 0 0 14 0c0-5.6-4.5-8.2-7-13.5Z"
          fill="#ff8a3d"
          stroke="#6b2308"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (tier === "hard") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path
          d="M13.5 2.5 5 13.5h6l-1 8 9-11.5h-6l.5-7.5Z"
          fill="#ffd23f"
          stroke="#6e4a00"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return null;
}

export function MiniStars({ count, size = 10 }: { count: number; size?: number }) {
  return (
    <span className="flex items-center justify-center gap-[1.5px]">
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="0 0 24 24" width={size} height={size}>
          <path
            d="M12 2.6l2.9 5.9 6.5 1-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-1L12 2.6Z"
            fill={i < count ? "#ffd23f" : "rgba(28,9,37,0.6)"}
            stroke={i < count ? "#9c6b00" : "rgba(211,184,221,0.3)"}
            strokeWidth="1.4"
          />
        </svg>
      ))}
    </span>
  );
}

/* ---------- Start screen (locked to 430x844 logical stage) ---------- */

export function StartScreen({
  startLevel,
  hasResume,
  completed,
  totalStars,
  chapterIndex,
  chapterName,
  dailyStreak,
  dailyDone,
  dailyTier,
  onContinue,
  onCampaign,
  onDaily,
  onStudio,
  onStats,
  onHelp,
  onSettings,
}: {
  startLevel: number;
  hasResume: boolean;
  completed: number;
  totalStars: number;
  chapterIndex: number;
  chapterName: string;
  accent?: string;
  accent2?: string;
  reducedMotion?: boolean;
  dailyStreak: number;
  dailyDone: boolean;
  dailyTier: Tier;
  onContinue: () => void;
  onCampaign: () => void;
  onDaily: () => void;
  onStudio: () => void;
  onStats: () => void;
  onHelp: () => void;
  onSettings: () => void;
}) {
  const pct = Math.min(100, Math.round((completed / TOTAL_LEVELS) * 100));

  return (
    <div
      data-screen="start"
      className="relative z-10 flex h-full w-full flex-col justify-between"
      style={{
        paddingBottom: "14px",
      }}
    >
      {/* Full-width 3:4 StartScreen hero illustration matching the shared design */}
      <div className="flex w-full shrink-0 flex-col items-center">
        <StartHeroArtwork
          chapterIndex={chapterIndex}
          chapterName={chapterName}
        />
      </div>

      {/* Lower Thumb-Zone: Progress + Dominant CTA + Clean utility row */}
      <div className="mt-auto flex w-full shrink-0 flex-col items-center px-4">
        <div className="anim-rise chip w-full rounded-2xl px-3.5 py-2" style={{ animationDelay: "150ms" }}>
          <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs tabular-nums">
            <span className="font-display text-foam">
              {completed} <span className="text-fog/75">/ {TOTAL_LEVELS} sorted</span>
            </span>
            <span className="font-display text-sun">
              ★ {totalStars} <span className="text-fog/65">/ {TOTAL_LEVELS * 3}</span>
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full border-2 border-[#1c0925] bg-[#2a0f3b]">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${Math.max(pct, completed > 0 ? 3 : 0)}%`,
                background: "linear-gradient(90deg, var(--accent, #ff5ea8), var(--accent2, #ffd23f))",
              }}
            />
          </div>
        </div>

        <div className="anim-rise mt-2.5 flex w-full flex-col gap-2" style={{ animationDelay: "200ms" }}>
          <button
            type="button"
            data-start="true"
            onClick={onContinue}
            className="game-btn game-btn-sun btn-shine flex min-h-[54px] w-full items-center justify-center gap-2 px-5 py-3 text-lg uppercase"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M6.5 4.6c0-1.1 1.2-1.8 2.2-1.2l11.2 7.4c.9.6.9 1.8 0 2.4L8.7 20.6c-1 .6-2.2-.1-2.2-1.2V4.6Z" />
            </svg>
            <span>{hasResume ? `Resume · Lv ${startLevel}` : `Play · Lv ${startLevel}`}</span>
          </button>

          <div className="flex w-full gap-2">
            <button
              type="button"
              onClick={onCampaign}
              className="game-btn game-btn-wave flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-3 py-2 text-sm uppercase"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20V6.5Z" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
                <path d="M9 4v13.5M15 6.5V20" stroke="currentColor" strokeWidth="2.2" />
              </svg>
              <span>Chapters</span>
            </button>
            <button
              type="button"
              onClick={onDaily}
              className="game-btn game-btn-mint relative flex min-h-[44px] min-w-0 flex-1 items-center justify-center whitespace-nowrap px-3 py-2 text-sm uppercase"
            >
              <span className="flex items-center justify-center gap-1">
                <FlameIcon className="h-4 w-4 shrink-0" />
                Daily
                <span className="text-[10px] opacity-80" style={{ color: "#053a1e" }}>
                  · {TIER_LABEL[dailyTier].split(" ")[0]}
                </span>
              </span>
              {dailyDone && (
                <span className="absolute -top-2 -right-1 rounded-full border border-[#0b4726] bg-mint px-1.5 text-[9px] font-black text-[#053a1e] tabular-nums">
                  ✓ {dailyStreak}
                </span>
              )}
            </button>
          </div>

          <div className="grid w-full grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={onStudio}
              className="game-btn game-btn-ghost flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap px-1 py-1.5 text-[10px]"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a2 2 0 0 1 0-4h4.5A4.5 4.5 0 0 0 12 3Z" stroke="currentColor" strokeWidth="2.1" />
              </svg>
              <span>Studio</span>
            </button>
            <button
              type="button"
              onClick={onStats}
              className="game-btn game-btn-ghost flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap px-1 py-1.5 text-[10px]"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M5 19V11M12 19V5M19 19v-8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
              <span>Stats</span>
            </button>
            <button
              type="button"
              onClick={onHelp}
              className="game-btn game-btn-ghost flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap px-1 py-1.5 text-[10px]"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.2" />
                <path d="M9.6 9.5a2.5 2.5 0 0 1 4.8.9c0 1.6-2.4 2-2.4 3.4M12 17.2h.01" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
              <span>Rules</span>
            </button>
            <button
              type="button"
              onClick={onSettings}
              className="game-btn game-btn-ghost flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap px-1 py-1.5 text-[10px]"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="2.2" />
                <path d="M12 3.5v2M12 18.5v2M4.6 7.8l1.7 1M17.7 15.2l1.7 1M4.6 16.2l1.7-1M17.7 8.8l1.7-1" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
              <span>Settings</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Win overlay ---------- */

export function WinOverlay({
  daily,
  dailyDate,
  level,
  moves,
  par,
  stars,
  best,
  isNewBest,
  streak,
  milestoneLabel,
  bonusRewardText,
  nextUnlock,
  onNext,
  onReplay,
  onLevels,
  nextLabel,
  levelsLabel = "Levels",
}: {
  daily: boolean;
  dailyDate?: string;
  level: number;
  moves: number;
  par: number;
  stars: number;
  best: number;
  isNewBest: boolean;
  streak: number;
  milestoneLabel?: string;
  bonusRewardText?: string;
  nextUnlock?: NextUnlockProgress | null;
  onNext: () => void;
  onReplay: () => void;
  onLevels: () => void;
  nextLabel: string;
  levelsLabel?: string;
}) {
  const [barReady, setBarReady] = useState(false);

  useEffect(() => {
    const ts: number[] = [];
    for (let i = 0; i < stars; i++) {
      ts.push(window.setTimeout(() => sfx.star(i), 380 + i * 240));
    }
    const barTimer = window.setTimeout(() => setBarReady(true), 180);
    return () => {
      ts.forEach((t) => window.clearTimeout(t));
      window.clearTimeout(barTimer);
    };
  }, [stars]);

  const displayedPct = nextUnlock ? (barReady ? nextUnlock.pct : nextUnlock.prevPct) : 0;

  return (
    <BottomSheet onClose={onNext} zIndexClass="z-40" desktopMaxWidth="540px">
      <div data-modal="win" className="text-center">
        {(stars === 3 || stars === 2) && (
          <div
            className={`anim-ribbon mx-auto mb-2 w-fit rounded-xl border-2 px-4 py-1 ${
              stars === 3
                ? "border-[#6e4a00] bg-gradient-to-b from-[#ffe58a] to-[#f5ad16]"
                : "border-[#8a6a3a] bg-gradient-to-b from-[#f0e0c0] to-[#d8b878]"
            }`}
          >
            <span
              className={`font-display text-xs tracking-[0.18em] uppercase ${
                stars === 3 ? "text-[#4d3400]" : "text-[#5c4418]"
              }`}
            >
              {stars === 3 ? "Perfect sort!" : "Great sort!"}
            </span>
          </div>
        )}
        <div className="font-display text-xs tracking-[0.26em] text-sun uppercase">
          {daily ? `Daily · ${dailyDate ?? "Today"}` : "Sorted!"}
        </div>
        <h2 className="font-display mt-1.5 text-[28px] leading-tight text-foam">
          {daily ? (
            <>
              Streak {streak}
              <FlameIcon className="ml-1.5 inline h-8 w-8 align-[-4px]" />
            </>
          ) : (
            <>
              Level {level} <span className="text-mint">complete!</span>
            </>
          )}
        </h2>

        <div className="mt-4 flex items-end justify-center gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className={i === 1 ? "-mt-3" : ""}>
              <StarIcon className={i < stars ? "anim-star" : ""} filled={i < stars} size={i === 1 ? 52 : 40} delay={0.38 + i * 0.24} />
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-xs font-bold text-fog/75">
          {stars === 3
            ? "Solved at par — optimal!"
            : stars === 2
              ? `Near-optimal · par is ${par} moves`
              : `Par is ${par} moves — replay to earn 3★`}
        </p>

        <div className="mt-3 grid grid-cols-3 gap-2 tabular-nums">
          <div className="rounded-xl bg-black/25 px-2 py-2.5">
            <div className="text-[10px] font-bold text-fog/60">Moves</div>
            <div className="font-display mt-0.5 text-xl text-foam">{moves}</div>
          </div>
          <div className="rounded-xl bg-black/25 px-2 py-2.5">
            <div className="text-[10px] font-bold text-fog/60">Par</div>
            <div className="font-display mt-0.5 text-xl text-sun">{par}</div>
          </div>
          <div className="rounded-xl bg-black/25 px-2 py-2.5">
            <div className="text-[10px] font-bold text-fog/60">Best</div>
            <div className="font-display mt-0.5 text-xl text-mint">
              {daily ? "—" : best}
              {!daily && isNewBest && <span className="ml-1 align-middle text-[9px] font-extrabold text-sun uppercase">new</span>}
            </div>
          </div>
        </div>

        {nextUnlock && (
          <div
            data-win-unlock="true"
            className={`mt-3 rounded-xl border px-3 py-2.5 text-left ${
              nextUnlock.justUnlocked
                ? "border-sun/65 bg-sun/14"
                : "border-white/12 bg-black/28"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-3 w-3 shrink-0 rounded-full border border-white/50 shadow-sm"
                  style={{
                    background: `linear-gradient(135deg, ${nextUnlock.swatch}, ${nextUnlock.accent})`,
                  }}
                />
                <span className="font-display truncate text-xs text-foam">
                  {nextUnlock.headline}
                </span>
              </div>
              <span
                className={`shrink-0 text-[11px] font-extrabold tabular-nums ${
                  nextUnlock.justUnlocked ? "text-sun" : "text-fog/85"
                }`}
              >
                {nextUnlock.counterText}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/45 p-[1px]">
              <div
                className="h-full rounded-full transition-[width] duration-700 ease-out"
                style={{
                  width: `${Math.max(nextUnlock.justUnlocked ? 100 : 6, displayedPct)}%`,
                  background: nextUnlock.justUnlocked
                    ? "linear-gradient(90deg, #ffd23f, #52eb9c)"
                    : `linear-gradient(90deg, ${nextUnlock.swatch}, ${nextUnlock.accent})`,
                  boxShadow: `0 0 10px ${nextUnlock.swatch}66`,
                }}
              />
            </div>
          </div>
        )}

        {bonusRewardText && (
          <div className="mt-3 rounded-xl border border-sun/45 bg-sun/12 px-3 py-2 text-center">
            <div className="font-display text-[10px] tracking-[0.18em] text-sun uppercase">
              {milestoneLabel ? `${milestoneLabel} Reward` : "Bonus Reward"}
            </div>
            <div className="font-display mt-0.5 text-sm text-foam">{bonusRewardText}</div>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onNext}
            className="game-btn game-btn-sun btn-shine min-h-[50px] px-6 py-3 text-base uppercase"
          >
            {nextLabel}
          </button>
          <div className="flex gap-2">
            {stars < 3 && (
              <button
                type="button"
                onClick={onReplay}
                className="game-btn game-btn-ghost min-h-[44px] flex-1 px-4 py-2 text-xs uppercase"
              >
                Replay
              </button>
            )}
            <button
              type="button"
              onClick={onLevels}
              className="game-btn game-btn-ghost min-h-[44px] flex-1 px-4 py-2 text-xs uppercase"
            >
              {levelsLabel}
            </button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}

/* ---------- Help ---------- */

function Rule({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <div className="chip flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sun">{icon}</div>
      <div>
        <div className="font-display text-sm text-foam">{title}</div>
        <p className="mt-0.5 text-xs leading-relaxed font-semibold text-fog">{children}</p>
      </div>
    </div>
  );
}

export function HelpOverlay({ rewardedSupported = false, onClose }: { rewardedSupported?: boolean; onClose: () => void }) {
  return (
    <BottomSheet onClose={onClose} zIndexClass="z-40" desktopMaxWidth="640px">
      <div data-modal="help">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl text-foam">
            How to <span className="text-sun">play</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="hud-btn flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl"
            aria-label="Close"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3.5">
          <Rule
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M7 4v6a4 4 0 0 0 4 4h6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
                <path d="M14.5 11.5 17 14l-2.5 2.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            }
            title="Tap to Lift, Tap to Pour"
          >
            Tap any bottle to lift and select it, then tap a second bottle to pour. Tap the lifted bottle again to put it back down.
          </Rule>
          <Rule
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="8" cy="12" r="4.5" stroke="currentColor" strokeWidth="2.1" />
                <circle cx="17.5" cy="12" r="3" stroke="currentColor" strokeWidth="2.1" />
              </svg>
            }
            title="Matching & Short Bottles"
          >
            Pour onto the <span className="text-foam">same color</span> or an <span className="text-foam">empty bottle</span>. Shorter, squatter bottles hold 3 units instead of 4.
          </Rule>
          <Rule icon={<StarIcon filled size={20} />} title="Stars & Cosmetics">
            Finish at or under <span className="text-sun">par</span> for 3★. Your earned stars unlock new bottle shapes, liquid styles, and cork stoppers in the <span className="text-foam">Style Studio</span>.
          </Rule>
          <Rule
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="6" width="18" height="12" rx="2.5" stroke="currentColor" strokeWidth="2" />
                <path d="M7 10h2M11 10h2M15 10h2M8 14h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            }
            title="Keyboard Controls"
          >
            Press <span className="text-foam">1–9 / 0</span> or <span className="text-foam">Arrow keys</span> to pick bottles, <span className="text-foam">Z</span> to Undo, <span className="text-foam">R</span> to Restart, and <span className="text-foam">Esc</span> to close dialogs.
          </Rule>
          <Rule icon={<PlayAdIcon className="h-5 w-5" />} title="Undo, Hints, +1 Bottle & Skip">
            {rewardedSupported
              ? "Restart is always free with 5 free Undos per level. Start with 2 Hints and 1 +Bottle, earn rare +1 Hint drops on Boss (every 10th) and Daily clears, or watch a short ad for an extra Undo, a Hint, +1 Bottle, or 2 ads to Skip."
              : "Restart is always free with 5 free Undos per level. Start with 2 Hints and 1 +Bottle, and earn rare +1 Hint drops on Boss (every 10th) and Daily clears!"}
          </Rule>
        </div>

        <button type="button" onClick={onClose} className="game-btn game-btn-sun mt-5 min-h-[48px] w-full px-6 py-3 text-sm uppercase">
          Got it
        </button>
      </div>
    </BottomSheet>
  );
}

/* ---------- Settings ---------- */

function Toggle({
  on,
  disabled = false,
  onClick,
  label,
  hint,
}: {
  on: boolean;
  disabled?: boolean;
  onClick: () => void;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      className={`chip flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
    >
      <span className="min-w-0">
        <span className="font-display block text-sm text-foam">{label}</span>
        <span className="block text-[11px] font-semibold text-fog/75">{hint}</span>
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full border-2 transition-colors ${on ? "border-[#0b4726] bg-mint" : "border-[#1c0925] bg-[#3a1550]"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-foam shadow transition-all ${on ? "left-6" : "left-0.5"}`} />
      </span>
    </button>
  );
}

export function SettingsOverlay({
  sound,
  music,
  haptics,
  colorBlind,
  reducedMotion,
  hostMuted,
  rewardedSupported,
  onSound,
  onMusic,
  onHaptics,
  onColorBlind,
  onReducedMotion,
  onReset,
  onClose,
}: {
  sound: boolean;
  music: boolean;
  haptics: boolean;
  colorBlind: boolean;
  reducedMotion: boolean;
  hostMuted: boolean;
  rewardedSupported: boolean;
  onSound: () => void;
  onMusic: () => void;
  onHaptics: () => void;
  onColorBlind: () => void;
  onReducedMotion: () => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <BottomSheet onClose={onClose} zIndexClass="z-40" desktopMaxWidth="600px">
      <div data-modal="settings">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl text-foam">
            Set<span className="text-sun">tings</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="hud-btn flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl"
            aria-label="Close"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <Toggle
            on={!hostMuted && sound}
            disabled={hostMuted}
            onClick={onSound}
            label="Sound Effects (SFX)"
            hint={hostMuted ? "Muted by platform" : "ASMR glass clinks, rising water pours & chimes"}
          />
          <Toggle
            on={!hostMuted && music}
            disabled={hostMuted}
            onClick={onMusic}
            label="Ambient Music"
            hint={hostMuted ? "Muted by platform" : "Ultra-soft C Major kalimba & marimba loop"}
          />
          <Toggle on={haptics} onClick={onHaptics} label="Haptics" hint="Gentle vibration feedback when supported" />
          <Toggle on={colorBlind} onClick={onColorBlind} label="Color-Blind Symbols" hint="High-contrast geometric markers on liquids" />
          <Toggle on={reducedMotion} onClick={onReducedMotion} label="Reduced Motion" hint="Disables storm flashes, shake & drift" />
        </div>

        <div className="mt-4">
          {!confirming ? (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="game-btn game-btn-ghost min-h-[44px] w-full px-6 py-2.5 text-xs uppercase"
            >
              Reset progress
            </button>
          ) : (
            <div className="rounded-xl bg-black/25 p-3">
              <p className="text-center text-xs font-bold text-coral">Wipe campaign, stars, streak, and saved puzzle?</p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onReset();
                    setConfirming(false);
                  }}
                  className="game-btn game-btn-coral min-h-[44px] flex-1 px-4 py-2 text-xs uppercase"
                >
                  Yes, wipe it
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="game-btn game-btn-ghost min-h-[44px] flex-1 px-4 py-2 text-xs uppercase"
                >
                  Keep
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="mt-4 text-center text-[11px] font-semibold leading-relaxed text-fog/60">
          {rewardedSupported
            ? "Pourfect: Water Sort is 100% free with optional rewarded hints."
            : "Pourfect: Water Sort is 100% free — every puzzle is solvable with pure logic."}
        </p>
      </div>
    </BottomSheet>
  );
}

/* ---------- Reward confirm ---------- */

export function RewardConfirm({
  title,
  body,
  rewardLabel,
  tone,
  busy = false,
  localPreview = false,
  stepProgress,
  onWatch,
  onCancel,
}: {
  title: string;
  body: string;
  rewardLabel: string;
  tone: "wave" | "mint" | "coral";
  busy?: boolean;
  localPreview?: boolean;
  stepProgress?: { current: number; total: number };
  onWatch: () => void;
  onCancel: () => void;
}) {
  return (
    <BottomSheet onClose={busy ? () => {} : onCancel} zIndexClass="z-40" desktopMaxWidth="480px">
      <div data-modal="reward-confirm" className="text-center">
        <h2 className="font-display text-[22px] text-foam">{title}</h2>
        {stepProgress && (
          <div className="mt-2.5 flex items-center justify-center gap-2">
            <div className="flex items-center gap-1.5">
              {Array.from({ length: stepProgress.total }, (_, idx) => {
                const done = idx < stepProgress.current;
                return (
                  <span
                    key={idx}
                    className={`h-2.5 w-8 rounded-full border transition-colors ${
                      done
                        ? "border-[#7a5200] bg-gradient-to-b from-[#ffe58a] to-[#f5ad16]"
                        : "border-white/20 bg-black/35"
                    }`}
                  />
                );
              })}
            </div>
            <span className="ad-badge rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums">
              {stepProgress.current}/{stepProgress.total}
            </span>
          </div>
        )}
        <p className="mt-2 text-xs leading-relaxed font-semibold text-fog">{body}</p>
        <button
          type="button"
          disabled={busy}
          onClick={onWatch}
          className={`game-btn game-btn-${tone} mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 px-6 py-3 text-[15px] uppercase`}
        >
          <PlayAdIcon className="h-5 w-5" />
          {busy ? "Loading ad…" : localPreview ? `Continue · ${rewardLabel}` : `Watch ad · ${rewardLabel}`}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="mt-2 min-h-[44px] w-full py-2 text-xs font-bold text-fog/65 uppercase transition hover:text-foam disabled:opacity-40"
        >
          Not now
        </button>
      </div>
    </BottomSheet>
  );
}

/* ---------- Tutorial coach ---------- */

function HandPointer() {
  return (
    <div className="relative h-14 w-14 shrink-0">
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="absolute h-9 w-9 rounded-full border-2 border-sun/80" style={{ animation: "tap-ripple 1.15s ease-out infinite" }} />
      </div>
      <svg viewBox="0 0 64 64" className="anim-hand absolute inset-0" fill="none">
        <path
          d="M30 14a5 5 0 0 1 10 0v16l8 4.5c3.5 2 5 5.5 3.5 9.5l-2.5 7a8 8 0 0 1-7.5 5.5H30.5a9 9 0 0 1-7.6-4.2L16 42.5c-2.3-3.3-1-7 2.4-8.2 2.4-.9 4.6.1 6 1.9l3.6 4.3V14Z"
          fill="#fdf3f7"
          stroke="#241030"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M30 20v9" stroke="#d3b8dd" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function Tutorial({
  step,
  compact = false,
  onSkip,
}: {
  step: 0 | 1;
  compact?: boolean;
  onSkip: () => void;
}) {
  if (compact) {
    return (
      <div data-overlay="tutorial" className="pointer-events-none absolute inset-x-0 bottom-[82px] z-30 flex items-center justify-center gap-2 px-3">
        <div className="anim-drop chip pointer-events-auto flex items-center gap-2 rounded-full px-3 py-1.5">
          <p className="text-[11px] font-extrabold text-foam">
            {step === 0 ? (
              <>Tap any bottle to <span className="text-sun">lift it</span></>
            ) : (
              <>Tap another bottle to <span className="text-mint">pour</span>!</>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onSkip}
          className="pointer-events-auto rounded-full bg-[#241030]/85 px-2.5 py-1 text-[10px] font-extrabold text-foam/90 uppercase shadow transition hover:bg-[#241030]"
        >
          Skip
        </button>
      </div>
    );
  }
  return (
    <div data-overlay="tutorial" className="pointer-events-none absolute inset-x-0 bottom-[106px] z-30 flex flex-col items-center gap-1.5 px-3">
      <div className="anim-drop chip pointer-events-auto flex max-w-full items-center gap-2.5 rounded-2xl px-3.5 py-2">
        <HandPointer />
        <p className="max-w-[205px] text-xs leading-snug font-extrabold text-foam">
          {step === 0 ? (
            <>Tap any bottle to <span className="text-sun">lift it up</span> first!</>
          ) : (
            <>Now tap another bottle to <span className="text-mint">pour</span> — same color or empty!</>
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={onSkip}
        className="pointer-events-auto rounded-full bg-[#241030]/80 px-3 py-1 text-[10px] font-extrabold tracking-wide text-foam/90 uppercase shadow transition hover:bg-[#241030] hover:text-white"
      >
        Skip tutorial
      </button>
    </div>
  );
}
