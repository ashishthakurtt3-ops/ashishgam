import { useEffect, useRef, useState } from "react";
import {
  allChapters,
  CHAPTER_SIZE,
  TOTAL_LEVELS,
  type ChapterMeta,
} from "../game/difficulty";
import type { LevelRecord } from "../game/saveManager";
import { themeForChapter } from "../game/themes";
import { LockIcon, MiniStars } from "./Overlays";

interface LevelSelectProps {
  unlocked: number;
  best: Record<string, LevelRecord>;
  onSelect: (level: number) => void;
  onBack: () => void;
}

export default function LevelSelect({ unlocked, best, onSelect, onBack }: LevelSelectProps) {
  const chapters = allChapters();
  const currentChapter = Math.min(chapters.length, Math.ceil(unlocked / CHAPTER_SIZE));
  const [open, setOpen] = useState<number>(currentChapter);
  const openRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    openRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [open]);

  const completedCount = Object.keys(best).length;

  return (
    <div className="anim-fade relative z-10 flex h-full flex-col">
      {/* header */}
      <header
        className="relative z-20 mx-auto flex w-full max-w-[560px] items-center gap-3 px-3 pt-3"
        style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top))" }}
      >
        <button onClick={onBack} className="hud-btn flex h-10 w-10 items-center justify-center rounded-xl" aria-label="Back">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M14.5 5 8 12l6.5 7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div style={{ textShadow: "0 1.5px 3px rgba(20,6,30,0.6)" }}>
          <h1 className="font-display text-xl leading-none text-foam">
            Cam<span className="text-sun">paign</span>
          </h1>
          <p className="mt-0.5 text-[10px] font-extrabold tracking-[0.2em] text-foam/80 uppercase">
            {completedCount} / {TOTAL_LEVELS} sorted
          </p>
        </div>
        <div className="ml-auto w-28 drop-shadow-[0_2px_3px_rgba(20,6,30,0.45)]">
          <div className="h-2.5 overflow-hidden rounded-full border-2 border-[#1c0925] bg-[#3a1550]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#ff5ea8] to-[#ffd23f]"
              style={{ width: `${Math.min(100, (completedCount / TOTAL_LEVELS) * 100)}%` }}
            />
          </div>
        </div>
      </header>

      {/* chapters */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pt-3 pb-6 sm:px-6" style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}>
        <div className="mx-auto flex w-full max-w-xl flex-col gap-2.5">
          {chapters.map((ch) => (
            <ChapterCard
              key={ch.index}
              ch={ch}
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

function ChapterCard({
  ch,
  unlocked,
  best,
  open,
  innerRef,
  onToggle,
  onSelect,
}: {
  ch: ChapterMeta;
  unlocked: number;
  best: Record<string, LevelRecord>;
  open: boolean;
  innerRef?: React.RefObject<HTMLDivElement | null>;
  onToggle: () => void;
  onSelect: (level: number) => void;
}) {
  const locked = ch.from > unlocked;
  const done = Array.from({ length: ch.to - ch.from + 1 }, (_, k) => ch.from + k).filter((id) => best[String(id)]).length;
  const pct = Math.round((done / CHAPTER_SIZE) * 100);

  return (
    <div
      ref={innerRef}
      className="overflow-hidden rounded-2xl border-2 transition-colors"
      style={{
        background: locked ? "rgba(24,10,34,0.6)" : "var(--chip-lo)",
        borderColor: locked ? "var(--chip-line)" : "var(--chip-line)",
        opacity: locked ? 0.75 : 1,
      }}
    >
      <button onClick={onToggle} disabled={locked} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <div className="relative h-10 w-10 shrink-0">
          {/* sky swatch of this chapter's world */}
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
            style={{ color: locked ? "#7a5a8a" : "#ffffff", textShadow: "0 1.5px 0 rgba(0,0,0,0.55), 0 0 8px rgba(0,0,0,0.4)" }}
          >
            {locked ? <LockIcon className="h-5 w-5" /> : ch.index}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className={`font-display truncate text-[15px] ${locked ? "text-fog/40" : "text-foam"}`}>{ch.name}</span>
            <span className="shrink-0 text-[9px] font-extrabold tracking-[0.18em] uppercase" style={{ color: locked ? "#7a5a8a" : ch.tierColor }}>
              {ch.tierLabel}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-full" style={{ background: "var(--chip-line)" }}>
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: ch.tierColor, opacity: 0.9 }} />
            </div>
            <span className="shrink-0 text-[10px] font-extrabold text-fog/60">
              {done}/{CHAPTER_SIZE}
            </span>
          </div>
        </div>
        <span className="shrink-0 text-[9px] font-extrabold tracking-widest text-fog/45 uppercase">
          {ch.from}–{ch.to}
        </span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className={`shrink-0 text-fog/50 transition-transform ${open ? "rotate-90" : ""}`}>
          <path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && !locked && (
        <div className="grid grid-cols-5 gap-1.5 px-3 pb-3 min-[420px]:grid-cols-6 sm:grid-cols-10">
          {Array.from({ length: ch.to - ch.from + 1 }, (_, k) => {
            const id = ch.from + k;
            const rec = best[String(id)];
            const isLocked = id > unlocked;
            const isCurrent = id === unlocked && !rec;
            return (
              <button
                key={id}
                disabled={isLocked}
                onClick={() => onSelect(id)}
                className={`relative flex aspect-square flex-col items-center justify-center rounded-xl border-2 transition-transform ${
                  isLocked
                    ? "border-[#1c0925] bg-[#2a0d38] text-fog/30"
                    : rec
                      ? "border-[#2f6b3f]/70 bg-[#1d3a24] text-foam hover:scale-105 active:scale-95"
                      : "border-[#6e4a00]/70 bg-[#4a3410] text-sun hover:scale-105 active:scale-95"
                } ${isCurrent ? "anim-glow" : ""}`}
                style={isCurrent ? { borderColor: "#ffd23f", boxShadow: "0 0 14px rgba(255,210,63,0.35)" } : undefined}
              >
                {isLocked ? (
                  <LockIcon className="h-4 w-4" />
                ) : (
                  <>
                    <span className="font-display text-[13px] leading-none">{id}</span>
                    {rec && <MiniStars count={rec.stars} size={8} />}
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
