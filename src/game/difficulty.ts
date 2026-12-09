/**
 * Difficulty tiers, scoring, chapter structure and progression metadata
 * for the permanent 1,500-level campaign.
 */

import type { SolveStats } from "./solver";

export const TOTAL_LEVELS = 1500;
export const CHAPTER_SIZE = 50;
export const CHAPTERS = TOTAL_LEVELS / CHAPTER_SIZE; // 30

export type Tier = "tutorial" | "medium" | "hard" | "super" | "god";

export type MilestoneKind = "challenge" | "miniboss" | "boss" | "finale";

export interface MilestoneReward {
  hints: number;
  bottles: number;
  skips: number;
}

export interface MilestoneInfo {
  kind: MilestoneKind;
  tier: Exclude<Tier, "tutorial" | "medium">;
  label: string;
  shortLabel: string;
  color: string;
  reward: MilestoneReward;
}

/**
 * Sawtooth Wave Difficulty Curve across all 1,500 levels (30 chapters × 50 levels)
 * preserving the EXACT original tier counts:
 *   Tutorial: 3 · Medium: 147 · Hard: 350 · Super Hard: 500 · God: 500 (Total: 1,500)
 *
 * - Levels 1–3: hand-crafted Tutorial
 * - Positions ...1 (and ...6) in every 10-level wave are recovery breathers
 * - Every 5th level (...5): Challenge / Mini-Boss
 * - Every 10th level (...0): Wave Boss
 * - Every 50th level (...50): Chapter Finale (always God Boss)
 */
export function tierForLevel(id: number): Tier {
  if (id <= 3) return "tutorial";
  const mod50 = id % 50;
  const mod10 = id % 10;

  // Every Chapter Finale (50, 100, 150 ... 1500) is always a God Boss
  if (mod50 === 0) return "god";

  // Chapter 1 (Lv 4–50): 27 Medium, 15 Hard, 4 Super, 1 God
  if (id <= 50) {
    if (id <= 10) {
      if (mod10 === 0) return "super";
      if (mod10 === 5) return "hard";
      return "medium";
    }
    if (mod10 === 0) return "super";
    if (id <= 30) {
      // Waves 2–3: 6M (1,2,3,6,7,8), 3H (4,5,9), 1S (0)
      if (mod10 === 4 || mod10 === 5 || mod10 === 9) return "hard";
      return "medium";
    }
    // Waves 4–5: 5M (1,2,3,6,7), 4H (4,5,8,9), 1S/G (0)
    if (mod10 === 4 || mod10 === 5 || mod10 === 8 || mod10 === 9) return "hard";
    return "medium";
  }

  // Chapters 2–3 (Lv 51–150): per chapter 20M, 25H, 4S, 1G (Total: 40M, 50H, 8S, 2G)
  if (id <= 150) {
    if (mod10 === 0) return "super";
    if (mod10 === 1 || mod10 === 2 || mod10 === 6 || mod10 === 7) return "medium";
    return "hard";
  }

  // Chapters 4–7 (Lv 151–350): per chapter 10M, 25H, 12S, 3G (Total: 40M, 100H, 48S, 12G)
  if (id <= 350) {
    if (mod10 === 0) return mod50 === 20 || mod50 === 40 ? "god" : "super";
    if (mod10 === 5 || mod10 === 9) return "super";
    if (mod10 === 1 || mod10 === 6) return "medium";
    return "hard";
  }

  // Chapters 8–15 (Lv 351–750): per chapter 5M, 10H, 25S, 10G (Total: 40M, 80H, 200S, 80G)
  if (id <= 750) {
    if (mod10 === 0 || mod10 === 5) return "god";
    if (mod10 === 1) return "medium";
    if (mod10 === 2 || mod10 === 6) return "hard";
    return "super";
  }

  // Chapters 16–21 (Lv 751–1050): per chapter 0M, 10H, 20S, 20G (Total: 0M, 60H, 120S, 120G)
  if (id <= 1050) {
    if (mod10 === 0 || mod10 === 4 || mod10 === 5 || mod10 === 9) return "god";
    if (mod10 === 1 || mod10 === 6) return "hard";
    return "super";
  }

  // Chapters 22–27 (Lv 1051–1350): per chapter 0M, 5H, 15S, 30G (Total: 0M, 30H, 90S, 180G)
  if (id <= 1350) {
    if (mod10 === 1) return "hard";
    if (mod10 === 2 || mod10 === 6 || mod10 === 7) return "super";
    return "god";
  }

  // Chapters 28–30 (Lv 1351–1500): per chapter 0M, 5H, 10S, 35G (Total: 0M, 15H, 30S, 105G)
  if (mod10 === 1) return "hard";
  if (mod10 === 2 || mod10 === 6) return "super";
  return "god";
}

/**
 * Returns Boss / Challenge milestone metadata for every 5th, 10th, and 50th level.
 * Regular flow levels return null.
 */
export function milestoneForLevel(id: number): MilestoneInfo | null {
  if (id <= 3) return null;
  const mod50 = id % 50;
  const mod10 = id % 10;
  if (mod50 !== 0 && mod10 !== 0 && mod10 !== 5) return null;

  const tier = tierForLevel(id);
  if (tier === "tutorial" || tier === "medium") return null;

  if (mod50 === 0) {
    return {
      kind: "finale",
      tier: "god",
      label: "Chapter Finale",
      shortLabel: "Finale",
      color: TIER_COLOR.god,
      reward: { hints: 1, bottles: 0, skips: 0 },
    };
  }
  if (mod10 === 0) {
    if (tier === "god") {
      return {
        kind: "boss",
        tier: "god",
        label: "God Boss",
        shortLabel: "God Boss",
        color: TIER_COLOR.god,
        reward: { hints: 1, bottles: 0, skips: 0 },
      };
    }
    return {
      kind: "boss",
      tier: "super",
      label: "Super Hard Boss",
      shortLabel: "Boss",
      color: TIER_COLOR.super,
      reward: { hints: 1, bottles: 0, skips: 0 },
    };
  }
  // mod10 === 5: milestone challenge badge without free power-up drops
  if (tier === "god") {
    return {
      kind: "miniboss",
      tier: "god",
      label: "God Mini-Boss",
      shortLabel: "Mini-Boss",
      color: TIER_COLOR.god,
      reward: { hints: 0, bottles: 0, skips: 0 },
    };
  }
  if (tier === "super") {
    return {
      kind: "miniboss",
      tier: "super",
      label: "Super Mini-Boss",
      shortLabel: "Mini-Boss",
      color: TIER_COLOR.super,
      reward: { hints: 0, bottles: 0, skips: 0 },
    };
  }
  return {
    kind: "challenge",
    tier: "hard",
    label: "Hard Challenge",
    shortLabel: "Challenge",
    color: TIER_COLOR.hard,
    reward: { hints: 0, bottles: 0, skips: 0 },
  };
}

/**
 * Rare career free drops: strictly +1 Hint on Boss levels (every 10th level).
 * Regular levels and 3★ clears do not grant free power-ups.
 */
export function careerClearRewardForLevel(id: number): MilestoneReward | null {
  if (id >= 10 && id % 10 === 0) {
    return { hints: 1, bottles: 0, skips: 0 };
  }
  return null;
}

export function formatMilestoneReward(r: MilestoneReward): string {
  const parts: string[] = [];
  if (r.hints > 0) parts.push(`+${r.hints} Hint${r.hints > 1 ? "s" : ""}`);
  if (r.bottles > 0) parts.push(`+${r.bottles} Bottle`);
  if (r.skips > 0) parts.push(`+${r.skips} Skip`);
  return parts.join(" · ");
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
  god: "#ff5e6c",
};

/** Normalized position across the entire 1,500-level campaign (0..1). */
export function campaignProgress(id: number): number {
  if (id <= 4) return 0;
  return Math.max(0, Math.min(1, (id - 4) / (TOTAL_LEVELS - 4)));
}

/** Normalized difficulty progress (0..1) used to scale par & scramble depth smoothly. */
export function tierProgress(id: number): number {
  if (tierForLevel(id) === "tutorial") return 0;
  return campaignProgress(id);
}

export interface TierBand {
  par: [number, number];
  score: [number, number];
  budget: number;
}

/**
 * Validated difficulty windows per tier. A level only enters the database
 * if its true optimal par and structural score fall inside its tier's
 * window — keeping Medium breathers relaxing and Bosses genuinely punchy.
 */
export const TIER_BANDS: Record<Exclude<Tier, "tutorial">, TierBand> = {
  medium: { par: [6, 22], score: [35, 115], budget: 45000 },
  hard: { par: [10, 40], score: [70, 220], budget: 75000 },
  super: { par: [14, 64], score: [120, 380], budget: 110000 },
  god: { par: [18, 110], score: [180, 650], budget: 150000 },
};

export function bandFor(id: number): TierBand {
  return TIER_BANDS[tierForLevel(id) as Exclude<Tier, "tutorial">];
}

/** Target par for a level — ramps smoothly across the campaign within its tier band. */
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
      smalls * 2 +
      spacePressure,
  );
}

/* ---------- chapters ---------- */

export const CHAPTER_NAMES: string[] = [
  // Era 1 (1-3)
  "First Pours", "Splash Bay", "Tide Pools",
  // Era 2 (4-10)
  "Ripple Reef", "Kelp Maze", "Current Bend", "Driftwood Shallows", "Salt Caves", "Undertow", "Coral Steps",
  // Era 3 (11-20)
  "Abyss Gate", "Pressure Ridge", "Brine Hollow", "Storm Shelf", "Midnight Trench", "Ghost Currents", "Iron Reef", "Siren Vault", "Blackwater Drop", "Leviathan's Teeth",
  // Era 4 (21-30)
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
  eraLabel: string;
}

export function chapterForLevel(id: number): ChapterMeta {
  const index = Math.min(CHAPTERS, Math.ceil(id / CHAPTER_SIZE));
  const from = (index - 1) * CHAPTER_SIZE + 1;
  const to = Math.min(TOTAL_LEVELS, index * CHAPTER_SIZE);
  // Representative chapter era color/label while every chapter mixes tiers in a sawtooth wave
  const eraTier: Exclude<Tier, "tutorial"> =
    index <= 3 ? "medium" : index <= 10 ? "hard" : index <= 20 ? "super" : "god";
  const eraLabel =
    index <= 3
      ? "Rising Wave"
      : index <= 10
        ? "Challenge Wave"
        : index <= 20
          ? "Abyssal Wave"
          : "Mastery Wave";
  return {
    index,
    name: CHAPTER_NAMES[index - 1] ?? `Chapter ${index}`,
    from,
    to,
    tier: eraTier,
    tierLabel: eraLabel,
    tierColor: TIER_COLOR[eraTier],
    eraLabel,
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
