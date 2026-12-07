import type { DailySave, ProgressSave, StatsSave } from "./saveManager";
import { CHAPTER_SIZE, TOTAL_LEVELS } from "./difficulty";

export type BottleShapeId = "classic" | "testtube" | "potion" | "crystal" | "mason";
export type LiquidStyleId = "glossy" | "pastel" | "neon" | "elixir";
export type CapStyleId = "wooden" | "gold" | "coral" | "crystal";

export interface CosmeticItem<T extends string> {
  id: T;
  name: string;
  desc: string;
  starsRequired: number;
  swatch: string;
  accent: string;
}

export const BOTTLE_SHAPES: CosmeticItem<BottleShapeId>[] = [
  { id: "classic", name: "Classic Flask", desc: "Balanced silhouette with tapered neck", starsRequired: 0, swatch: "#7ee0f0", accent: "#ffd23f" },
  { id: "testtube", name: "Lab Tube", desc: "Sleek cylindrical glass tube", starsRequired: 15, swatch: "#4fe3a3", accent: "#b5f7d2" },
  { id: "potion", name: "Potion Orb", desc: "Round alchemist bottle with pinched waist", starsRequired: 45, swatch: "#ff5ea8", accent: "#ffb3e5" },
  { id: "crystal", name: "Crystal Vial", desc: "Faceted geometric prism vessel", starsRequired: 100, swatch: "#a06bff", accent: "#d2baff" },
  { id: "mason", name: "Apothecary Jar", desc: "Wide-shouldered vintage jar", starsRequired: 180, swatch: "#ff8a3d", accent: "#ffe58a" },
];

export const LIQUID_STYLES: CosmeticItem<LiquidStyleId>[] = [
  { id: "glossy", name: "Classic Gloss", desc: "Rich vibrant liquids with crisp highlights", starsRequired: 0, swatch: "#ff5ea8", accent: "#35d6e6" },
  { id: "pastel", name: "Pastel Shake", desc: "Soft creamy tones easy on the eyes", starsRequired: 25, swatch: "#ff99d9", accent: "#7ef5c4" },
  { id: "neon", name: "Bioluminescent", desc: "Electric glow that pops in deep chapters", starsRequired: 75, swatch: "#00ffaa", accent: "#b24dff" },
  { id: "elixir", name: "Glitter Elixir", desc: "Sparkling metallic flecks inside every band", starsRequired: 150, swatch: "#ffd936", accent: "#ff54c0" },
];

export const CAP_STYLES: CosmeticItem<CapStyleId>[] = [
  { id: "wooden", name: "Natural Cork", desc: "Warm tapered cork & classic pour stream", starsRequired: 0, swatch: "#c98a4b", accent: "#ecc08f" },
  { id: "gold", name: "Crown Gold", desc: "Gilded stopper & golden sparkle trail", starsRequired: 35, swatch: "#ffd23f", accent: "#fff3c4" },
  { id: "coral", name: "Sea Star", desc: "Reef cap & fizzy bubble pour trail", starsRequired: 90, swatch: "#ff6b5e", accent: "#9beef5" },
  { id: "crystal", name: "Prism Gem", desc: "Diamond stopper & starlight ribbon", starsRequired: 200, swatch: "#7ee0f0", accent: "#ffffff" },
];

export function totalStarsEarned(progress: ProgressSave): number {
  let sum = 0;
  for (const rec of Object.values(progress.best)) {
    sum += rec.stars;
  }
  return sum;
}

export function chapterStars(progress: ProgressSave, from: number, to: number): { earned: number; max: number; cleared: number; total: number } {
  let earned = 0;
  let cleared = 0;
  const total = to - from + 1;
  for (let id = from; id <= to; id++) {
    const rec = progress.best[String(id)];
    if (rec) {
      cleared++;
      earned += rec.stars;
    }
  }
  return { earned, max: total * 3, cleared, total };
}

export function isCosmeticUnlocked(starsRequired: number, earnedStars: number): boolean {
  return earnedStars >= starsRequired;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  unlocked: boolean;
  progressText: string;
}

export interface PlayerSummary {
  totalStars: number;
  maxStars: number;
  levelsCleared: number;
  threeStarCount: number;
  threeStarRate: number;
  chaptersCompleted: number;
  longestStreak: number;
  totalPours: number;
  bottlesCompleted: number;
  fastestClearMs: number | null;
  achievements: AchievementDef[];
}

export function computePlayerSummary(
  progress: ProgressSave,
  daily: DailySave,
  stats: StatsSave,
): PlayerSummary {
  const entries = Object.values(progress.best);
  const levelsCleared = entries.length;
  const totalStars = totalStarsEarned(progress);
  const threeStarCount = entries.filter((r) => r.stars >= 3).length;
  const threeStarRate = levelsCleared > 0 ? Math.round((threeStarCount / levelsCleared) * 100) : 0;

  let chaptersCompleted = 0;
  for (let ch = 1; ch <= TOTAL_LEVELS / CHAPTER_SIZE; ch++) {
    const from = (ch - 1) * CHAPTER_SIZE + 1;
    const to = ch * CHAPTER_SIZE;
    if (chapterStars(progress, from, to).cleared >= CHAPTER_SIZE) {
      chaptersCompleted++;
    }
  }

  const longestStreak = Math.max(daily.streak, daily.longestStreak ?? 0);
  const dailyClearedCount = Object.keys(daily.history ?? {}).length;

  const achievements: AchievementDef[] = [
    {
      id: "first_pour",
      title: "First Pour",
      desc: "Clear your very first level",
      unlocked: levelsCleared >= 1,
      progressText: `${Math.min(levelsCleared, 1)}/1`,
    },
    {
      id: "perfectionist",
      title: "Perfectionist",
      desc: "Earn 10 three-star optimal clears",
      unlocked: threeStarCount >= 10,
      progressText: `${Math.min(threeStarCount, 10)}/10`,
    },
    {
      id: "star_collector",
      title: "Star Collector",
      desc: "Collect 50 total campaign stars",
      unlocked: totalStars >= 50,
      progressText: `${Math.min(totalStars, 50)}/50`,
    },
    {
      id: "daily_spark",
      title: "Daily Ritual",
      desc: "Reach a 3-day Daily puzzle streak",
      unlocked: longestStreak >= 3,
      progressText: `${Math.min(longestStreak, 3)}/3`,
    },
    {
      id: "daily_flame",
      title: "Golden Flame",
      desc: "Reach a 7-day Daily streak",
      unlocked: longestStreak >= 7,
      progressText: `${Math.min(longestStreak, 7)}/7`,
    },
    {
      id: "pour_veteran",
      title: "Flow State",
      desc: "Complete 100 liquid pours",
      unlocked: stats.totalPours >= 100,
      progressText: `${Math.min(stats.totalPours, 100)}/100`,
    },
    {
      id: "sink_tamer",
      title: "Sink Tamer",
      desc: "Clear a puzzle featuring a Sink bottle",
      unlocked: stats.sinkLevelsCleared >= 1,
      progressText: `${Math.min(stats.sinkLevelsCleared, 1)}/1`,
    },
    {
      id: "chapter_master",
      title: "World Clearer",
      desc: "Complete all 50 levels in any chapter",
      unlocked: chaptersCompleted >= 1 || dailyClearedCount >= 14,
      progressText: `${Math.min(chaptersCompleted, 1)}/1`,
    },
  ];

  return {
    totalStars,
    maxStars: TOTAL_LEVELS * 3,
    levelsCleared,
    threeStarCount,
    threeStarRate,
    chaptersCompleted,
    longestStreak,
    totalPours: stats.totalPours,
    bottlesCompleted: stats.bottlesCompleted,
    fastestClearMs: stats.fastestClearMs,
    achievements,
  };
}
