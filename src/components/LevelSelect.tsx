import { useEffect, useMemo, useRef, useState } from "react";
import {
  allChapters,
  CHAPTER_SIZE,
  milestoneForLevel,
  TIER_COLOR,
  TIER_LABEL,
  tierForLevel,
  TOTAL_LEVELS,
  type ChapterMeta,
  type Tier,
} from "../game/difficulty";
import type { LevelRecord, ProgressSave } from "../game/saveManager";
import { chapterStars, totalStarsEarned } from "../game/cosmetics";
import { themeForChapter } from "../game/themes";
import { LockIcon, MiniStars, TierBadgeIcon } from "./Overlays";

type FilterTier = "all" | Exclude<Tier, "tutorial">;

const FILTERS: Array<{ id: FilterTier; label: string }> = [
  { id: "all", label: "All" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
  { id: "super", label: "Super" },
  { id: "god", label: "God" },
];

function chapterHasTier(ch: ChapterMeta, tier: FilterTier): boolean {
  if (tier === "all") return true;
  for (let id = ch.from; id <= ch.to; id++) {
    if (tierForLevel(id) === tier) return true;
  }
  return false;
}

interface LevelSelectProps {
  progress: ProgressSave;
  onSelect: (level: number) => void;
  onBack: () => void;
}

export default function LevelSelect({ progress, onSelect, onBack }: LevelSelectProps) {
  const { unlocked, best } = progress;
  const chapters = useMemo(() => allChapters(), []);
  const currentChapter = Math.min(chapters.length, Math.ceil(unlocked / CHAPTER_SIZE));

  const [filter, setFilter] = useState<FilterTier>("all");
  const [open, setOpen] = useState<number>(currentChapter);
  const openRef = useRef<HTMLDivElement | null>(null);

  const visibleChapters = useMemo(
    () => (filter === "all" ? chapters : chapters.filter((c) => chapterHasTier(c, filter))),
    [chapters, filter],
  );

  useEffect(() => {
    openRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open, filter]);

  const completedCount = Object.keys(best).length;
  const earnedStars = useMemo(() => totalStarsEarned(progress), [progress]);

  const jumpToCurrent = () => {
    setFilter("all");
    setOpen(currentChapter);
    requestAnimationFrame(() => {
      openRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  };

  return (
    <div data-screen="campaign" className="anim-fade relative z-10 flex h-full w-full flex-col overflow-hidden">
      {/* Header (flex-shrink: 0, >= 60px top safe clearance) */}
      <header
        className="relative z-20 flex w-full shrink-0 flex-col gap-2 px-3 pb-2"
        style={{ paddingTop: "max(60px, env(safe-area-inset-top))" }}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="hud-btn flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl"
            aria-label="Back to menu"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M14.5 5 8 12l6.5 7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <div className="min-w-0 flex-1" style={{ textShadow: "0 1.5px 3px rgba(20,6,30,0.6)" }}>
            <h1 className="font-display truncate text-[clamp(1.15rem,5.2cqw,1.45rem)] leading-none text-foam">
              Cam<span className="text-sun">paign</span>
            </h1>
            <p className="mt-0.5 truncate text-[11px] font-bold text-foam/85 tabular-nums">
              {completedCount}/{TOTAL_LEVELS} cleared · ★ {earnedStars}
            </p>
          </div>

          <button
            type="button"
            onClick={jumpToCurrent}
            className="game-btn game-btn-sun min-h-[44px] shrink-0 whitespace-nowrap px-3 py-2 text-xs uppercase"
          >
            Lv {Math.min(unlocked, TOTAL_LEVELS)}
          </button>
        </div>

        {/* Tier filter segmented control (guaranteed fit inside >=360px stage) */}
        <div className="chip grid w-full grid-cols-5 gap-1 rounded-xl p-1">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`min-h-[44px] truncate rounded-lg px-1 py-2 font-display text-[11px] tracking-wide transition-colors ${
                  active
                    ? "bg-sun text-[#4d3400] shadow-sm"
                    : "text-fog/80 hover:bg-white/10 hover:text-foam"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Scrollable Body (flex: 1, min-height: 0) */}
      <div
        className="min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden px-3 pt-1"
        style={{ paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}
      >
        <div className="flex w-full flex-col gap-2.5">
          {visibleChapters.map((ch) => (
            <ChapterCard
              key={ch.index}
              ch={ch}
              filter={filter}
              progress={progress}
              unlocked={unlocked}
              best={best}
              open={open === ch.index}
              innerRef={open === ch.index ? openRef : undefined}
              onToggle={() => setOpen(open === ch.index ? -1 : ch.index)}
              onSelect={onSelect}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function CrownIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-label="Chapter completed">
      <path
        d="M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4L3 18Z"
        fill="#ffd23f"
        stroke="#805300"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChapterCard({
  ch,
  filter,
  progress,
  unlocked,
  best,
  open,
  innerRef,
  onToggle,
  onSelect,
}: {
  ch: ChapterMeta;
  filter: FilterTier;
  progress: ProgressSave;
  unlocked: number;
  best: Record<string, LevelRecord>;
  open: boolean;
  innerRef?: React.RefObject<HTMLDivElement | null>;
  onToggle: () => void;
  onSelect: (level: number) => void;
}) {
  const locked = ch.from > unlocked;
  const stats = chapterStars(progress, ch.from, ch.to);
  const pct = Math.round((stats.cleared / CHAPTER_SIZE) * 100);
  const chapterDone = stats.cleared >= CHAPTER_SIZE;

  return (
    <div
      ref={innerRef}
      className="overflow-hidden rounded-2xl border-2 transition-colors"
      style={{
        background: locked ? "rgba(24,10,34,0.6)" : "var(--chip-lo)",
        borderColor: chapterDone ? "#ffd23f" : "var(--chip-line)",
        opacity: locked ? 0.72 : 1,
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        disabled={locked}
        className="flex w-full items-center gap-3 px-3.5 py-3 text-left"
      >
        <div className="relative h-10 w-10 shrink-0">
          <div
            className="absolute inset-0 rounded-xl border-2"
            style={{
              background: locked ? "linear-gradient(180deg, #241030, #150620)" : themeForChapter(ch.index).sky,
              backgroundSize: "cover",
              borderColor: locked ? "#1c0925" : ch.tierColor,
              filter: locked ? "grayscale(0.6) brightness(0.6)" : undefined,
            }}
          />
          <span
            className="font-display absolute inset-0 flex items-center justify-center text-sm"
            style={{ color: locked ? "#7a5a8a" : "#ffffff", textShadow: "0 1.5px 0 rgba(0,0,0,0.55)" }}
          >
            {locked ? <LockIcon className="h-5 w-5" /> : ch.index}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className={`font-display truncate text-[15px] ${locked ? "text-fog/40" : "text-foam"}`}>
              {ch.name}
            </span>
            {chapterDone && <CrownIcon />}
            <span className="shrink-0 text-[10px] font-bold" style={{ color: locked ? "#7a5a8a" : ch.tierColor }}>
              · {ch.tierLabel}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-full" style={{ background: "var(--chip-line)" }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: ch.tierColor }} />
            </div>
            <span className="shrink-0 text-[10px] font-bold text-fog/75 tabular-nums">
              {stats.cleared}/{CHAPTER_SIZE} · ★ {stats.earned}/{stats.max}
            </span>
          </div>
        </div>

        <span className="hidden shrink-0 text-[10px] font-bold text-fog/50 tabular-nums sm:inline">
          {ch.from}–{ch.to}
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          className={`shrink-0 text-fog/55 transition-transform ${open ? "rotate-90" : ""}`}
        >
          <path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && !locked && (
        <div className="grid grid-cols-5 gap-1.5 px-3 pb-3">
          {Array.from({ length: ch.to - ch.from + 1 }, (_, k) => {
            const id = ch.from + k;
            const rec = best[String(id)];
            const isLocked = id > unlocked;
            const isCurrent = id === unlocked && !rec;
            const lvlTier = tierForLevel(id);
            const milestone = milestoneForLevel(id);
            const matchesFilter = filter === "all" || lvlTier === filter;
            const isBossAccent = milestone !== null && !isLocked;

            return (
              <button
                key={id}
                type="button"
                disabled={isLocked}
                onClick={() => onSelect(id)}
                title={
                  milestone
                    ? `Level ${id} · ${milestone.label} (${TIER_LABEL[lvlTier]})`
                    : `Level ${id} · ${TIER_LABEL[lvlTier]}`
                }
                className={`relative flex aspect-square min-h-[44px] min-w-[44px] flex-col items-center justify-center rounded-xl border-2 transition-transform ${
                  isLocked
                    ? "border-[#1c0925] bg-[#2a0d38] text-fog/30"
                    : rec
                      ? "border-[#2f6b3f]/70 bg-[#1d3a24] text-foam hover:scale-105 active:scale-95"
                      : "border-[#6e4a00]/70 bg-[#4a3410] text-sun hover:scale-105 active:scale-95"
                } ${isCurrent ? "anim-glow" : ""} ${!matchesFilter ? "opacity-30" : ""}`}
                style={
                  isCurrent
                    ? { borderColor: "#ffd23f", boxShadow: "0 0 12px rgba(255,210,63,0.35)" }
                    : isBossAccent && !rec
                      ? { borderColor: TIER_COLOR[lvlTier] }
                      : undefined
                }
              >
                {milestone && (
                  <span
                    className={`pointer-events-none absolute top-0.5 right-0.5 ${isLocked ? "opacity-45" : ""}`}
                    aria-hidden="true"
                  >
                    <TierBadgeIcon tier={milestone.tier} className="h-3 w-3" />
                  </span>
                )}
                {isLocked ? (
                  <LockIcon className="h-4 w-4" />
                ) : (
                  <>
                    <span className="font-display text-[13px] leading-none tabular-nums">{id}</span>
                    {rec ? (
                      <MiniStars count={rec.stars} size={8} />
                    ) : milestone ? (
                      <span
                        className="mt-0.5 text-[7px] font-black tracking-tight uppercase"
                        style={{ color: TIER_COLOR[milestone.tier] }}
                      >
                        {milestone.kind === "finale" ? "FINALE" : milestone.kind === "boss" ? "BOSS" : "HARD"}
                      </span>
                    ) : null}
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
