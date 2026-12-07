/**
 * Difficulty tiers, scoring, chapter structure and progression metadata
 * for the permanent 1,500-level campaign.
 */

import type { SolveStats } from "./solver";

export const TOTAL_LEVELS = 1500;
export const CHAPTER_SIZE = 50;
export const CHAPTERS = TOTAL_LEVELS / CHAPTER_SIZE; // 30

export type Tier = "tutorial" | "medium" | "hard" | "super" | "god";

export function tierForLevel(id: number): Tier {
  if (id <= 3) return "tutorial";
  if (id <= 150) return "medium";
  if (id <= 500) return "hard";
  if (id <= 1000) return "super";
  return "god";
}

export const TIER_LABEL: Record<Tier, string> = {
  tutorial: "Tutorial",
  medium: "Medium",
  hard: "Hard",
  super: "Super Hard",
  god: "God",
};

export const TIER_COLOR: Record<Tier, string> = {
  tutorial: "#7ee0f0",
  medium: "#4fe3a3",
  hard: "#ffd23f",
  super: "#ff8a3d",
  god: "#ff6b5e",
};

const TIER_START: Record<Exclude<Tier, "tutorial">, number> = {
  medium: 4,
  hard: 151,
  super: 501,
  god: 1001,
};
const TIER_END: Record<Exclude<Tier, "tutorial">, number> = {
  medium: 150,
  hard: 500,
  super: 1000,
  god: 1500,
};

/** Normalized position of a level inside its tier (0..1). */
export function tierProgress(id: number): number {
  const tier = tierForLevel(id);
  if (tier === "tutorial") return 0;
  const s = TIER_START[tier];
  const e = TIER_END[tier];
  return (id - s) / (e - s);
}

export interface TierBand {
  par: [number, number];
  score: [number, number];
  budget: number;
}

/**
 * Validated difficulty windows per tier. A level only enters the database
 * if its true optimal par and structural score fall inside its tier's
 * window — this is what makes Medium → God genuinely progressive.
 */
export const TIER_BANDS: Record<Exclude<Tier, "tutorial">, TierBand> = {
  medium: { par: [6, 26], score: [35, 115], budget: 90000 },
  hard: { par: [14, 48], score: [90, 230], budget: 160000 },
  super: { par: [22, 75], score: [170, 400], budget: 280000 },
  god: { par: [30, 140], score: [250, 700], budget: 420000 },
};

export function bandFor(id: number): TierBand {
  return TIER_BANDS[tierForLevel(id) as Exclude<Tier, "tutorial">];
}

/** Target par for a level — ramps smoothly up through each tier. */
export function parTarget(id: number): number {
  const band = bandFor(id);
  const t = tierProgress(id);
  return Math.round(band.par[0] + (band.par[1] - band.par[0]) * t);
}

/**
 * Structural difficulty score. Deliberately NOT just colors/bottles:
 * it blends optimal length, decision branching, dead ends, misleading
 * moves, forced sequences and constraint pressure.
 */
export function difficultyScore(
  stats: SolveStats,
  colors: number,
  sinks: number,
  empties: number,
  smalls: number,
): number {
  const spacePressure = empties <= 1 ? 12 : 0;
  return Math.round(
    stats.par * 2.2 +
      stats.branching * 6 +
      stats.deadEnds * 3 +
      stats.misleading * 1.2 +
      stats.forced * 0.8 +
      colors * 3 +
      sinks * 4 +
      smalls * 2 +
      spacePressure,
  );
}

/* ---------- chapters ---------- */

export const CHAPTER_NAMES: string[] = [
  // Tutorial + Medium (1-3)
  "First Pours", "Splash Bay", "Tide Pools",
  // Hard (4-10)
  "Ripple Reef", "Kelp Maze", "Current Bend", "Driftwood Shallows", "Salt Caves", "Undertow", "Coral Steps",
  // Super Hard (11-20)
  "Abyss Gate", "Pressure Ridge", "Brine Hollow", "Storm Shelf", "Midnight Trench", "Ghost Currents", "Iron Reef", "Siren Vault", "Blackwater Drop", "Leviathan's Teeth",
  // God (21-30)
  "Kraken's Coil", "The Maelstrom", "Hadal Depths", "Crushed Light", "The Still Deep", "Angler's Lure", "Bone Reef", "Titan's Throat", "The Last Current", "Poseidon's Lock",
];

export interface ChapterMeta {
  index: number; // 1-based
  name: string;
  from: number;
  to: number;
  tier: Tier;
  tierLabel: string;
  tierColor: string;
}

export function chapterForLevel(id: number): ChapterMeta {
  const index = Math.min(CHAPTERS, Math.ceil(id / CHAPTER_SIZE));
  const from = (index - 1) * CHAPTER_SIZE + 1;
  const to = Math.min(TOTAL_LEVELS, index * CHAPTER_SIZE);
  const tier = tierForLevel(Math.max(from, 4)); // chapter identity from its first real level
  return {
    index,
    name: CHAPTER_NAMES[index - 1] ?? `Chapter ${index}`,
    from,
    to,
    tier,
    tierLabel: TIER_LABEL[tier],
    tierColor: TIER_COLOR[tier],
  };
}

export function allChapters(): ChapterMeta[] {
  return Array.from({ length: CHAPTERS }, (_, i) => chapterForLevel(i * CHAPTER_SIZE + 1));
}

/* ---------- star thresholds ---------- */

/**
 * Stars are a strict function of performance vs. the proven optimal par:
 *   3★ = optimal      (moves <= par)
 *   2★ = near-optimal (moves within a small window above par)
 *   1★ = solved       (any higher move count)
 *
 * "PERFECT SORT" is reserved exclusively for 3★ (moves <= par), so the
 * ribbon, the stars and the move count can never contradict each other.
 */
export function threeStarAt(par: number): number {
  return par;
}

export function twoStarAt(par: number): number {
  return par + Math.max(2, Math.round(par * 0.25));
}

export function starsFor(moves: number, par: number): number {
  if (moves <= threeStarAt(par)) return 3;
  if (moves <= twoStarAt(par)) return 2;
  return 1;
}
