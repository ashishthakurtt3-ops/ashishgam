import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AD_ENV, FAKE_ADS, REWARDED_SECONDS, settleRewarded, type AdSession } from "../game/adManager";
import { LIQUIDS } from "../game/levels";
import { TIER_COLOR, TIER_LABEL, TOTAL_LEVELS, type Tier } from "../game/difficulty";
import { sfx } from "../game/audio";
import type { ValidationReport } from "../dev/validateLevels";

/* ---------- shared icons ---------- */

export function MascotMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className}>
      <defs>
        <clipPath id="mascot-clip">
          <path d="M26 8h12v8c0 4.5 12 8 12 17v17a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8V33c0-9 12-12.5 12-17V8Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#mascot-clip)">
        <rect x="10" y="34" width="44" height="26" fill="#a4e63d" />
        <rect x="10" y="24" width="44" height="12" fill="#ff5ea8" />
        <ellipse cx="32" cy="35.5" rx="22" ry="3.4" fill="#c9f79b" opacity="0.9" />
        <rect x="17" y="12" width="5" height="42" rx="2.5" fill="rgba(255,255,255,0.35)" />
      </g>
      <path
        d="M26 8h12v8c0 4.5 12 8 12 17v17a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8V33c0-9 12-12.5 12-17V8Z"
        fill="none"
        stroke="#241030"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <rect x="23" y="4.5" width="18" height="6" rx="3" fill="#ffd23f" stroke="#241030" strokeWidth="3" />
      <circle cx="27.5" cy="42" r="2.6" fill="#241030" />
      <circle cx="37" cy="42" r="2.6" fill="#241030" />
      <circle cx="26.6" cy="41.2" r="0.9" fill="#fdf3f7" />
      <circle cx="36.1" cy="41.2" r="0.9" fill="#fdf3f7" />
      <path d="M28 48.5c2.6 2.4 7.6 2.4 10.2 0" stroke="#241030" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <circle cx="23.5" cy="46.5" r="2" fill="#ff5ea8" opacity="0.55" />
      <circle cx="42.5" cy="46.5" r="2" fill="#ff5ea8" opacity="0.55" />
    </svg>
  );
}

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

function MiniBottle({ colors, className, delay = 0 }: { colors: number[]; className?: string; delay?: number }) {
  const cap = 4;
  const TOP = 84;
  const BOTTOM = 221;
  const bandH = (BOTTOM - TOP) / cap;
  const cid = `mini-${delay}-${colors.join("")}`;
  return (
    <div className={className} style={{ animationDelay: `${delay}s`, ["--fl-rot" as string]: `${(delay % 2 ? -1 : 1) * 3.5}deg` }}>
      <svg viewBox="0 0 100 240" className="block h-full w-auto drop-shadow-[0_10px_12px_rgba(10,2,16,0.5)]">
        <defs>
          <clipPath id={cid}>
            <path d="M41 16 L59 16 L59 40 C59 56 76 62 76 80 L76 204 C76 214 69 221 60 221 L40 221 C31 221 24 214 24 204 L24 80 C24 62 41 56 41 40 Z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${cid})`}>
          <g className="anim-slosh" style={{ animationDelay: `${delay * 0.7}s` }}>
            {colors.map((u, i) => {
              const y = BOTTOM - bandH * (i + 1);
              return (
                <g key={i}>
                  <rect x={12} y={y} width={76} height={bandH + 1.5} fill={LIQUIDS[u].color} />
                  <rect x={12} y={y} width={76} height={4} fill={LIQUIDS[u].deep} opacity={0.8} />
                  {i === colors.length - 1 && (
                    <ellipse cx={50} cy={y + 3} rx={25} ry={3.4} fill={LIQUIDS[u].light} opacity={0.65} />
                  )}
                </g>
              );
            })}
            <rect x={30} y={TOP - 8} width={7} height={BOTTOM - TOP + 8} rx={3.5} fill="rgba(255,255,255,0.32)" />
          </g>
        </g>
        <path
          d="M36 10 L64 10 L64 38 C64 52 82 57 82 78 L82 206 C82 220 72 228 60 228 L40 228 C28 228 18 220 18 206 L18 78 C18 57 36 52 36 38 Z"
          fill="rgba(255,216,240,0.1)"
          stroke="#241030"
          strokeWidth={5}
          strokeLinejoin="round"
        />
        <rect x={31} y={3} width={38} height={9} rx={4.5} fill="rgba(255,216,240,0.24)" stroke="#241030" strokeWidth={3.4} />
      </svg>
    </div>
  );
}

/* ---------- Start screen ---------- */

export function StartScreen({
  startLevel,
  hasResume,
  completed,
  chapterIndex,
  dailyStreak,
  dailyDone,
  dailyTier,
  onContinue,
  onCampaign,
  onDaily,
  onHelp,
  onSettings,
}: {
  startLevel: number;
  hasResume: boolean;
  completed: number;
  chapterIndex: number;
  dailyStreak: number;
  dailyDone: boolean;
  dailyTier: Tier;
  onContinue: () => void;
  onCampaign: () => void;
  onDaily: () => void;
  onHelp: () => void;
  onSettings: () => void;
}) {
  const pct = Math.min(100, Math.round((completed / TOTAL_LEVELS) * 100));
  return (
    <div className="anim-fade relative z-10 flex h-full flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        {/* logo */}
        <div className="anim-drop flex items-center gap-3">
          <MascotMark className="anim-wiggle h-12 w-12 drop-shadow-[0_6px_8px_rgba(10,2,16,0.55)] sm:h-14 sm:w-14" />
          <h1 className="wordmark font-display text-[clamp(2.5rem,11vw,4.8rem)] leading-none tracking-tight">
            POUR<span className="text-sun">FECT</span>
          </h1>
        </div>
        <div className="anim-drop mt-2 rounded-full border-2 border-[#230c30] bg-[#471a58]/80 px-4 py-1" style={{ animationDelay: "80ms" }}>
          <span className="font-display text-[10px] tracking-[0.3em] text-gum uppercase">1,500-level sort quest</span>
        </div>

        {/* bottle scene */}
        <div className="anim-rise relative mt-2 w-full max-w-sm sm:mt-4" style={{ height: "clamp(104px, 17vh, 195px)", animationDelay: "150ms" }}>
          <div
            className="absolute bottom-[2%] left-1/2 h-[38%] w-[92%] -translate-x-1/2 rounded-[100%] blur-2xl"
            style={{ background: "radial-gradient(50% 50% at 50% 50%, rgba(255,210,63,0.26), transparent 70%)" }}
          />
          <div className="absolute bottom-[7%] left-[6%] h-[64%]">
            <MiniBottle colors={[0, 5, 5, 3]} className="anim-float h-full" delay={0} />
          </div>
          <div className="absolute bottom-[11%] left-1/2 h-[86%] -translate-x-1/2">
            <MiniBottle colors={[6, 6, 8, 8]} className="anim-float h-full" delay={1.2} />
          </div>
          <div className="absolute right-[6%] bottom-[7%] h-[60%]">
            <MiniBottle colors={[4, 4, 2]} className="anim-float h-full" delay={2.1} />
          </div>
          {/* soft cloud shelf the bottles rest on */}
          <div className="absolute bottom-[2.5%] left-1/2 h-4 w-[84%] -translate-x-1/2 rounded-full bg-white/50 blur-[3px]" />
          <div className="absolute bottom-[1%] left-1/2 h-2.5 w-[60%] -translate-x-1/2 rounded-full bg-white/30 blur-[2px]" />
        </div>

        {/* campaign progress — panel keeps labels legible on any sky */}
        <div className="anim-rise chip mt-3 w-full max-w-xs rounded-2xl px-3.5 py-2.5 sm:mt-4 sm:px-4 sm:py-3" style={{ animationDelay: "210ms" }}>
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="font-display text-[11px] tracking-[0.14em] text-foam/90 uppercase">Campaign</span>
            <span className="font-display text-sm text-sun">
              {completed} <span className="text-foam/60">/ {TOTAL_LEVELS}</span>
            </span>
          </div>
          <div className="h-3.5 overflow-hidden rounded-full border-2 border-[#1c0925] bg-[#3a1550]">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${Math.max(pct, completed > 0 ? 3 : 0)}%`,
                background: "linear-gradient(90deg, var(--accent, #ff5ea8), var(--accent2, #ffd23f))",
              }}
            />
          </div>
          <div className="mt-1.5 text-right text-[10px] font-bold tracking-widest text-foam/60 uppercase">
            Chapter {chapterIndex} / 30
          </div>
        </div>

        {/* actions */}
        <div className="anim-rise mt-3 flex w-full max-w-xs flex-col items-stretch gap-2 sm:mt-4 sm:gap-2.5" style={{ animationDelay: "270ms" }}>
          <button onClick={onContinue} className="game-btn game-btn-sun btn-shine px-8 py-3.5 text-lg uppercase">
            {hasResume ? `Resume · Lv ${startLevel}` : `Play · Lv ${startLevel}`}
          </button>
          <div className="flex gap-2.5">
            <button onClick={onCampaign} className="game-btn game-btn-wave flex-1 px-4 py-2.5 text-sm uppercase">
              Campaign
            </button>
            <button onClick={onDaily} className="game-btn game-btn-mint relative flex-1 px-4 py-2.5 text-sm uppercase">
              <span className="flex items-center justify-center gap-1.5">
                <FlameIcon className="h-5 w-5" />
                Daily
                <span className="chip rounded-lg px-1.5 py-0.5">
                  <span
                    className="font-display whitespace-nowrap text-[9px] tracking-wide uppercase"
                    style={{ color: TIER_COLOR[dailyTier] }}
                  >
                    {TIER_LABEL[dailyTier]}
                  </span>
                </span>
              </span>
              {dailyDone && (
                <span className="absolute -top-2 -right-2 rounded-full border border-[#0b4726] bg-mint px-1.5 text-[9px] font-black text-[#053a1e]">
                  ✓ {dailyStreak}
                </span>
              )}
            </button>
          </div>
          <div className="flex items-center justify-center gap-2.5">
            <button onClick={onHelp} className="game-btn game-btn-ghost flex-1 px-4 py-2 text-[11px] font-bold tracking-[0.14em] uppercase">
              How to play
            </button>
            <button onClick={onSettings} className="game-btn game-btn-ghost flex-1 px-4 py-2 text-[11px] font-bold tracking-[0.14em] uppercase">
              Settings
            </button>
          </div>
        </div>

        <p
          className="anim-rise chip mt-3 max-w-xs rounded-full px-4 py-1.5 text-center text-[10px] font-bold tracking-wide text-foam/75 sm:mt-4"
          style={{ animationDelay: "330ms" }}
        >
          100% free · no purchases · optional rewarded ads only
        </p>
      </div>

      {/* ticker */}
      <div
        className="pointer-events-none relative border-t-2 py-2"
        style={{
          paddingBottom: "calc(0.5rem + env(safe-area-inset-bottom))",
          background: "var(--bar-bg)",
          borderColor: "var(--bar-line)",
        }}
      >
        <div className="flex overflow-hidden">
          <div className="anim-marquee flex shrink-0 items-center gap-7 pr-7">
            {[...LIQUIDS, ...LIQUIDS].map((l, i) => (
              <span key={i} className="flex items-center gap-2 text-[10px] font-extrabold tracking-[0.26em] text-fog/55 uppercase">
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: l.color, boxShadow: `0 0 10px ${l.color}` }} />
                {l.name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Win overlay ---------- */

export function WinOverlay({
  daily,
  level,
  moves,
  par,
  stars,
  best,
  isNewBest,
  streak,
  onNext,
  onReplay,
  onLevels,
  nextLabel,
  levelsLabel = "Levels",
}: {
  daily: boolean;
  level: number;
  moves: number;
  par: number;
  stars: number;
  best: number;
  isNewBest: boolean;
  streak: number;
  onNext: () => void;
  onReplay: () => void;
  onLevels: () => void;
  nextLabel: string;
  levelsLabel?: string;
}) {
  useEffect(() => {
    const ts: number[] = [];
    for (let i = 0; i < stars; i++) {
      ts.push(window.setTimeout(() => sfx.star(i), 420 + i * 260));
    }
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, [stars]);

  return (
    <div className="anim-fade absolute inset-0 z-40 flex items-center justify-center bg-[#170a20]/75 p-4">
      <div className="panel anim-rise max-h-full w-full max-w-sm overflow-y-auto rounded-3xl p-5 text-center sm:p-6">
        {/* "PERFECT SORT" is reserved for moves <= par (3★). A clear above
            par shows "GREAT SORT" (2★) instead — never both, never a mismatch. */}
        {(stars === 3 || stars === 2) && (
          <div
            className={`anim-ribbon mx-auto mb-2 w-fit rounded-xl border-2 px-4 py-1 ${
              stars === 3
                ? "border-[#6e4a00] bg-gradient-to-b from-[#ffe58a] to-[#f5ad16]"
                : "border-[#8a6a3a] bg-gradient-to-b from-[#f0e0c0] to-[#d8b878]"
            }`}
          >
            <span
              className={`font-display text-xs tracking-[0.2em] uppercase ${
                stars === 3 ? "text-[#4d3400]" : "text-[#5c4418]"
              }`}
            >
              {stars === 3 ? "Perfect sort!" : "Great sort!"}
            </span>
          </div>
        )}
        <div className="font-display text-[11px] tracking-[0.4em] text-sun uppercase">{daily ? "Daily challenge" : "Sorted!"}</div>
        <h2 className="font-display mt-2 text-3xl text-foam uppercase sm:text-4xl">
          {daily ? (
            <>
              Streak {streak}
              <FlameIcon className="ml-2 inline h-8 w-8 align-[-4px]" />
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
              <StarIcon className={i < stars ? "anim-star" : ""} filled={i < stars} size={i === 1 ? 52 : 40} delay={0.42 + i * 0.26} />
            </div>
          ))}
        </div>
        <p className="mt-1 text-[10.5px] font-bold tracking-wide text-fog/65 uppercase">
          {stars === 3
            ? "Solved at par — perfect!"
            : stars === 2
              ? `Near-optimal · par is ${par} moves`
              : `Par is ${par} moves — replay for more stars`}
        </p>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="chip rounded-xl px-2 py-2.5">
            <div className="text-[9px] font-extrabold tracking-[0.2em] text-fog/55 uppercase">Moves</div>
            <div className="font-display mt-0.5 text-xl text-foam">{moves}</div>
          </div>
          <div className="chip rounded-xl px-2 py-2.5">
            <div className="text-[9px] font-extrabold tracking-[0.2em] text-fog/55 uppercase">Par</div>
            <div className="font-display mt-0.5 text-xl text-sun">{par}</div>
          </div>
          <div className="chip rounded-xl px-2 py-2.5">
            <div className="text-[9px] font-extrabold tracking-[0.2em] text-fog/55 uppercase">Best</div>
            <div className="font-display mt-0.5 text-xl text-mint">
              {daily ? "—" : best}
              {!daily && isNewBest && <span className="anim-glow ml-1 align-middle text-[8px] font-extrabold tracking-widest text-sun uppercase">new</span>}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button onClick={onNext} className="game-btn game-btn-sun btn-shine px-6 py-3.5 text-lg uppercase">
            {nextLabel}
          </button>
          <div className="flex gap-2.5">
            {/* After a 3★ clear there's nothing left to improve — hide the
                replay prompt so mastery feels final. */}
            {stars < 3 && (
              <button onClick={onReplay} className="game-btn game-btn-ghost flex-1 px-4 py-2 text-[11px] font-bold tracking-[0.16em] uppercase">
                Replay · improve
              </button>
            )}
            <button onClick={onLevels} className="game-btn game-btn-ghost flex-1 px-4 py-2 text-[11px] font-bold tracking-[0.16em] uppercase">
              {levelsLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Help ---------- */

function Rule({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3.5">
      <div className="chip flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sun">{icon}</div>
      <div>
        <div className="font-display text-sm text-foam">{title}</div>
        <p className="mt-0.5 text-[12.5px] leading-relaxed font-semibold text-fog">{children}</p>
      </div>
    </div>
  );
}

export function HelpOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="anim-fade absolute inset-0 z-40 flex items-center justify-center bg-[#170a20]/75 p-4" onClick={onClose}>
      <div className="panel anim-rise max-h-full w-full max-w-md overflow-y-auto rounded-3xl p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl text-foam">
            How to <span className="text-sun">play</span>
          </h2>
          <button onClick={onClose} className="hud-btn flex h-9 w-9 items-center justify-center rounded-xl" aria-label="Close">
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
              <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-4.5">
          <Rule
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M7 4v6a4 4 0 0 0 4 4h6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
                <path d="M14.5 11.5 17 14l-2.5 2.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            }
            title="Pour"
          >
            Tap a bottle to lift it, tap another to pour. The whole top layer of one color flows at once.
          </Rule>
          <Rule
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <circle cx="8" cy="12" r="4.5" stroke="currentColor" strokeWidth="2.1" />
                <circle cx="8" cy="12" r="1.4" fill="currentColor" />
                <circle cx="17.5" cy="12" r="3" stroke="currentColor" strokeWidth="2.1" />
              </svg>
            }
            title="The rules"
          >
            Pour only onto the <span className="text-foam">same color</span> or into an{" "}
            <span className="text-foam">empty bottle</span>. Clear the level when every bottle holds one color.
          </Rule>
          <Rule
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <rect x="5" y="10" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="2.1" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
                <path d="M9.5 14.5h5M9.5 17h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            }
            title="Sink bottles"
          >
            Black bottles accept any liquid but can <span className="text-foam">never be lifted</span>. What they drink is gone — plan around them.
          </Rule>
          <Rule
            icon={<PlayAdIcon className="h-6 w-6" />}
            title="Optional help — rewarded ads"
          >
            <span className="text-sun">Hint</span>, <span className="text-mint">+1 Bottle</span> and{" "}
            <span className="text-coral">Skip</span> each ask before a short ad — never forced, never automatic. Undo and
            Restart are always free. Every level is solvable without any of them.
          </Rule>
          <Rule
            icon={<FlameIcon className="h-6 w-6" />}
            title="Daily puzzle"
          >
            One puzzle a day, dealt from a shuffled rotation of all 850 Hard and Super Hard boards (levels 151–1000).
            The same board for every player on Earth — and once all 850 are served, the cycle repeats. Clear it to
            grow your streak.
          </Rule>
          <Rule
            icon={<StarIcon filled size={22} />}
            title="Three-star mastery"
          >
            1★ solve it · 2★ efficient · 3★ <span className="text-foam">near-optimal</span> — finish within a small grace
            window over par (the proven optimal count). Replay any level to improve; progress is never lost.
          </Rule>
        </div>

        <button onClick={onClose} className="game-btn game-btn-sun mt-6 w-full px-6 py-3 text-sm uppercase">
          Got it
        </button>
      </div>
    </div>
  );
}

/* ---------- Settings ---------- */

function Toggle({ on, onClick, label, hint }: { on: boolean; onClick: () => void; label: string; hint: string }) {
  return (
    <button onClick={onClick} className="chip flex w-full items-center justify-between rounded-xl px-4 py-3 text-left">
      <span>
        <span className="font-display block text-sm text-foam">{label}</span>
        <span className="block text-[11px] font-semibold text-fog/70">{hint}</span>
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
  adPersonalization,
  onSound,
  onMusic,
  onHaptics,
  onAdPersonalization,
  onReset,
  onClose,
}: {
  sound: boolean;
  music: boolean;
  haptics: boolean;
  adPersonalization: boolean;
  onSound: () => void;
  onMusic: () => void;
  onHaptics: () => void;
  onAdPersonalization: () => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="anim-fade absolute inset-0 z-40 flex items-center justify-center bg-[#170a20]/75 p-4" onClick={onClose}>
      <div className="panel anim-rise max-h-full w-full max-w-sm overflow-y-auto rounded-3xl p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl text-foam">
            Set<span className="text-sun">tings</span>
          </h2>
          <button onClick={onClose} className="hud-btn flex h-9 w-9 items-center justify-center rounded-xl" aria-label="Close">
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
              <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <Toggle on={sound} onClick={onSound} label="Sound" hint="Pours, splashes and fanfares" />
          <Toggle on={music} onClick={onMusic} label="Music" hint="Ambient arcade hum" />
          <Toggle on={haptics} onClick={onHaptics} label="Haptics" hint="Vibration feedback (Android)" />
          <Toggle on={adPersonalization} onClick={onAdPersonalization} label="Personalized ads" hint="Used only for the optional rewarded ads" />
        </div>

        <div className="mt-4">
          {!confirming ? (
            <button onClick={() => setConfirming(true)} className="game-btn game-btn-ghost w-full px-6 py-2.5 text-[11px] font-bold tracking-[0.16em] uppercase">
              Reset progress
            </button>
          ) : (
            <div className="chip rounded-xl p-3">
              <p className="text-center text-[12px] font-bold text-coral">Wipe campaign, stars, streak and saved puzzle?</p>
              <div className="mt-2 flex gap-2">
                <button
                  onClick={() => {
                    onReset();
                    setConfirming(false);
                  }}
                  className="game-btn game-btn-coral flex-1 px-4 py-2 text-[11px] uppercase"
                >
                  Yes, wipe it
                </button>
                <button onClick={() => setConfirming(false)} className="game-btn game-btn-ghost flex-1 px-4 py-2 text-[11px] uppercase">
                  Keep
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="mt-5 text-center text-[10.5px] font-semibold leading-relaxed text-fog/55">
          Pourfect has no in-app purchases. The only ads are the three you
          choose: Hint, +1 Bottle and Skip.
        </p>
      </div>
    </div>
  );
}

/* ---------- Rewarded ad unit (test mode in dev builds) ---------- */

function AdCreative({ index }: { index: number }) {
  const brand = FAKE_ADS[index % FAKE_ADS.length];
  return (
    <div className="relative w-full overflow-hidden rounded-2xl border-[3px] border-[#1c0925] p-6 text-center" style={{ background: brand.bg }}>
      {AD_ENV === "test" && (
        <span className="absolute top-2 left-2 rounded-md border border-black/30 bg-black/45 px-1.5 py-0.5 text-[9px] font-extrabold tracking-widest text-white/90 uppercase">
          Test Ad
        </span>
      )}
      <div className="mx-auto mt-2 flex h-20 w-20 items-center justify-center rounded-3xl border-[3px] border-black/25 bg-white/20 shadow-lg">
        {brand.icon === "gem" && (
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none">
            <path d="M7 3h10l4 6-9 12L3 9l4-6Z" fill={brand.fg} stroke="rgba(0,0,0,0.35)" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M3 9h18M12 21 8.5 9 12 3l3.5 6L12 21Z" stroke="rgba(0,0,0,0.3)" strokeWidth="1.2" />
          </svg>
        )}
        {brand.icon === "rocket" && (
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none">
            <path d="M12 2c4 2 6 7 6 11l-2.5 2.5h-7L6 13c0-4 2-9 6-11Z" fill={brand.fg} stroke="rgba(0,0,0,0.35)" strokeWidth="1.4" strokeLinejoin="round" />
            <circle cx="12" cy="10" r="2.4" fill="rgba(0,0,0,0.3)" />
            <path d="M9 18l-2 4 4-1.5M15 18l2 4-4-1.5" stroke={brand.fg} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        {brand.icon === "juice" && (
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none">
            <path d="M7 3h10l1.5 17a1.6 1.6 0 0 1-1.6 1.7H7.1A1.6 1.6 0 0 1 5.5 20L7 3Z" fill={brand.fg} stroke="rgba(0,0,0,0.35)" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M6.4 10h11.2l.7 8H5.7l.7-8Z" fill="rgba(0,0,0,0.28)" />
          </svg>
        )}
        {brand.icon === "puzzle" && (
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="8" height="8" rx="1.5" fill={brand.fg} stroke="rgba(0,0,0,0.35)" strokeWidth="1.3" />
            <rect x="13" y="3" width="8" height="8" rx="1.5" fill={brand.fg} opacity="0.75" stroke="rgba(0,0,0,0.35)" strokeWidth="1.3" />
            <rect x="3" y="13" width="8" height="8" rx="1.5" fill={brand.fg} opacity="0.75" stroke="rgba(0,0,0,0.35)" strokeWidth="1.3" />
            <rect x="13" y="13" width="8" height="8" rx="1.5" fill={brand.fg} stroke="rgba(0,0,0,0.35)" strokeWidth="1.3" />
          </svg>
        )}
        {brand.icon === "city" && (
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none">
            <path d="M3 21V11l5-2v12M10 21V5l6 2v14M18 21V12l3 1v8" fill={brand.fg} stroke="rgba(0,0,0,0.35)" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M2 21h20" stroke="rgba(0,0,0,0.4)" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        )}
      </div>
      <h3 className="font-display mt-3 text-2xl" style={{ color: brand.fg, textShadow: "0 2px 0 rgba(0,0,0,0.35)" }}>
        {brand.name}
      </h3>
      <p className="mt-1 text-[12px] font-bold opacity-90" style={{ color: brand.fg }}>
        {brand.tag}
      </p>
      <div className="mx-auto mt-4 w-fit rounded-xl border-2 border-black/30 bg-white/95 px-5 py-2">
        <span className="font-display text-sm tracking-wide text-[#3a1550] uppercase">{brand.cta}</span>
      </div>
    </div>
  );
}

export function AdOverlay({
  session,
  rewardLabel,
  onSettled,
}: {
  session: AdSession;
  rewardLabel: string;
  onSettled: (outcome: "rewarded" | "cancelled" | "unavailable") => void;
}) {
  const [remaining, setRemaining] = useState(REWARDED_SECONDS);
  const [ready, setReady] = useState(false);
  const settledRef = useRef(false);

  useEffect(() => {
    const iv = window.setInterval(() => {
      setRemaining((r) => {
        const nr = r - 0.1;
        if (nr <= 0) {
          setReady(true);
          window.clearInterval(iv);
          return 0;
        }
        return nr;
      });
    }, 100);
    return () => window.clearInterval(iv);
  }, []);

  const claim = () => {
    if (settledRef.current) return;
    settledRef.current = true;
    onSettled(settleRewarded(session.token, true));
  };
  const abandon = () => {
    if (settledRef.current) return;
    settledRef.current = true;
    onSettled(settleRewarded(session.token, false));
  };

  return (
    <div className="anim-fade absolute inset-0 z-50 flex flex-col bg-[#120718]/97">
      <div className="flex items-center justify-between px-4 pt-4" style={{ paddingTop: "calc(1rem + env(safe-area-inset-top))" }}>
        <span className="rounded-lg border border-fog/25 bg-[#471a58] px-2.5 py-1 text-[10px] font-extrabold tracking-[0.2em] text-fog uppercase">
          Advertisement
        </span>
        <span className="chip flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10px] font-extrabold tracking-widest text-sun uppercase">
          {ready ? "Reward ready" : `Reward in ${Math.ceil(remaining)}s`}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center px-6">
        <div className="anim-rise w-full max-w-sm">
          <AdCreative index={session.brandIndex} />
          {AD_ENV === "test" && (
            <p className="mt-4 text-center text-[10.5px] font-bold tracking-wide text-fog/50">
              Dev-build test unit — wire AdMob / AppLovin in adManager for production
            </p>
          )}
        </div>
      </div>

      <div className="px-6 pb-8" style={{ paddingBottom: "calc(2rem + env(safe-area-inset-bottom))" }}>
        {ready ? (
          <button onClick={claim} className="game-btn game-btn-mint anim-drop mx-auto block w-full max-w-sm px-6 py-4 text-lg uppercase">
            Claim {rewardLabel}
          </button>
        ) : (
          <div className="mx-auto w-full max-w-sm">
            <div className="h-3 overflow-hidden rounded-full border-2 border-[#1c0925] bg-[#3a1550]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#5fe8a8] to-[#2cc478]"
                style={{ width: `${((REWARDED_SECONDS - remaining) / REWARDED_SECONDS) * 100}%`, transition: "width 0.1s linear" }}
              />
            </div>
            <button onClick={abandon} className="mt-3 block w-full text-center text-[11px] font-extrabold tracking-[0.18em] text-fog/55 uppercase transition hover:text-foam">
              Cancel — no reward
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Reward confirm (player-initiated, always cancellable) ---------- */

export function RewardConfirm({
  title,
  body,
  rewardLabel,
  tone,
  onWatch,
  onCancel,
}: {
  title: string;
  body: string;
  rewardLabel: string;
  tone: "wave" | "mint" | "coral";
  onWatch: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="anim-fade absolute inset-0 z-40 flex items-center justify-center bg-[#170a20]/75 p-4" onClick={onCancel}>
      <div className="panel anim-rise w-full max-w-xs rounded-3xl p-6 text-center" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-display text-xl text-foam">{title}</h2>
        <p className="mt-2 text-[13px] leading-relaxed font-semibold text-fog">{body}</p>
        <button onClick={onWatch} className={`game-btn game-btn-${tone} mt-5 flex w-full items-center justify-center gap-2 px-6 py-3.5 text-base uppercase`}>
          <PlayAdIcon className="h-5 w-5" />
          Watch ad · {rewardLabel}
        </button>
        <button onClick={onCancel} className="mt-2.5 w-full py-1.5 text-[11px] font-extrabold tracking-[0.18em] text-fog/60 uppercase transition hover:text-foam">
          Not now
        </button>
        <p className="mt-2 text-[9.5px] font-bold tracking-wide text-fog/40 uppercase">Optional — never required to progress</p>
      </div>
    </div>
  );
}

/* ---------- Tutorial coach ---------- */

function HandPointer() {
  return (
    <div className="relative h-16 w-16">
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="absolute h-10 w-10 rounded-full border-2 border-sun/80" style={{ animation: "tap-ripple 1.15s ease-out infinite" }} />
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

export function Tutorial({ step, onSkip }: { step: 0 | 1; onSkip: () => void }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-44 z-30 flex flex-col items-center gap-1 px-6">
      <div className="anim-drop chip pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-2.5">
        <HandPointer />
        <p className="max-w-[190px] text-[13px] leading-snug font-extrabold text-foam">
          {step === 0 ? (
            <>Tap a bottle with liquid to <span className="text-sun">lift it</span></>
          ) : (
            <>Now tap another bottle to <span className="text-mint">pour</span> — same color or empty!</>
          )}
        </p>
      </div>
      <button onClick={onSkip} className="pointer-events-auto text-[10px] font-extrabold tracking-[0.2em] text-fog/55 uppercase transition hover:text-foam">
        skip tutorial
      </button>
    </div>
  );
}

/* ---------- Validation report (dev only) ---------- */

export function ValidationOverlay({ report, onClose }: { report: ValidationReport; onClose: () => void }) {
  const pct = Math.round((report.checked / Math.max(1, report.total)) * 100);
  return (
    <div className="absolute inset-0 z-[80] flex items-center justify-center bg-[#120718]/95 p-4">
      <div className="panel max-h-full w-full max-w-md overflow-y-auto rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl text-foam">
            Level <span className="text-sun">Validator</span>
          </h2>
          {report.done && (
            <button onClick={onClose} className="hud-btn flex h-9 w-9 items-center justify-center rounded-xl" aria-label="Close">
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>

        {!report.done ? (
          <div className="mt-6">
            <div className="h-3 overflow-hidden rounded-full border-2 border-[#1c0925] bg-[#3a1550]">
              <div className="h-full rounded-full bg-gradient-to-r from-[#ff5ea8] to-[#ffd23f]" style={{ width: `${pct}%`, transition: "width 0.2s linear" }} />
            </div>
            <p className="mt-3 text-center font-display text-sm text-fog">
              Certifying levels… {report.checked} / {report.total}
            </p>
            <p className="mt-1 text-center text-[10.5px] font-bold text-fog/50 uppercase">
              Full-campaign validation runs offline in dev builds
            </p>
          </div>
        ) : (
          <div className="mt-5">
            <div className="grid grid-cols-2 gap-2">
              <div className="chip rounded-xl px-3 py-2.5">
                <div className="text-[9px] font-extrabold tracking-[0.18em] text-fog/55 uppercase">Valid</div>
                <div className="font-display text-lg text-mint">{report.valid}/{report.total}</div>
              </div>
              <div className="chip rounded-xl px-3 py-2.5">
                <div className="text-[9px] font-extrabold tracking-[0.18em] text-fog/55 uppercase">Solvable</div>
                <div className="font-display text-lg text-mint">{report.solvable}/{report.total}</div>
              </div>
              <div className="chip rounded-xl px-3 py-2.5">
                <div className="text-[9px] font-extrabold tracking-[0.18em] text-fog/55 uppercase">Tier compliant</div>
                <div className="font-display text-lg text-mint">{report.tierCompliant}/{report.total}</div>
              </div>
              <div className="chip rounded-xl px-3 py-2.5">
                <div className="text-[9px] font-extrabold tracking-[0.18em] text-fog/55 uppercase">Fallbacks</div>
                <div className={`font-display text-lg ${report.fallbacks === 0 ? "text-mint" : "text-coral"}`}>{report.fallbacks}</div>
              </div>
              <div className="chip rounded-xl px-3 py-2.5">
                <div className="text-[9px] font-extrabold tracking-[0.18em] text-fog/55 uppercase">Duplicates</div>
                <div className={`font-display text-lg ${report.duplicates.length === 0 ? "text-mint" : "text-coral"}`}>{report.duplicates.length}</div>
              </div>
              <div className="chip rounded-xl px-3 py-2.5">
                <div className="text-[9px] font-extrabold tracking-[0.18em] text-fog/55 uppercase">Errors</div>
                <div className={`font-display text-lg ${report.errors.length === 0 ? "text-mint" : "text-coral"}`}>{report.errors.length}</div>
              </div>
            </div>

            <div className="chip mt-2 rounded-xl px-3 py-2.5">
              <div className="text-[9px] font-extrabold tracking-[0.18em] text-fog/55 uppercase">Par by tier</div>
              {Object.entries(report.perTier).map(([tier, s]) => (
                <div key={tier} className="mt-1 flex items-baseline justify-between text-[12px] font-bold">
                  <span style={{ color: TIER_COLOR[tier as Tier] }} className="font-display uppercase">
                    {TIER_LABEL[tier as Tier]} <span className="text-fog/50">({s.count})</span>
                  </span>
                  <span className="text-fog">
                    par {s.parMin === Infinity ? "—" : s.parMin}–{s.parMax} · avg {s.avgPar}
                  </span>
                </div>
              ))}
            </div>

            {report.errors.length > 0 && (
              <div className="chip mt-2 max-h-40 overflow-y-auto rounded-xl px-3 py-2.5">
                {report.errors.slice(0, 60).map((e, i) => (
                  <div key={i} className="text-[11px] font-semibold text-coral">
                    {e}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
