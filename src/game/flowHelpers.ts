import { BOTTLE_SHAPES, CAP_STYLES, LIQUID_STYLES } from "./cosmetics";
import { chapterForLevel, CHAPTER_SIZE, TOTAL_LEVELS } from "./difficulty";
import { legalMoves } from "./solver";
import { themeForChapter } from "./themes";
import { isSolved, type Deal } from "./types";

/* ---------- 1. Soft Dead-End Helper ---------- */

/**
 * Returns true when the player is actively on an unsolved board with zero
 * legal pours remaining so the UI can gently highlight Undo and +Bottle.
 */
export function isSoftDeadEnd(deal: Deal, busy: boolean, winOpen: boolean): boolean {
  if (busy || winOpen || deal.length === 0) return false;
  if (isSolved(deal)) return false;
  return (
    legalMoves(
      deal.map((b) => b.units),
      deal.map((b) => b.capacity),
    ).length === 0
  );
}

/* ---------- 2. Smooth Flow Chains ---------- */

export interface FlowChainState {
  count: number;
  lastMove: number;
}

export const FLOW_CHAIN_IDLE: FlowChainState = { count: 0, lastMove: -10 };

/** Max moves allowed between two completed bottles to keep a Flow Chain alive. */
export const FLOW_CHAIN_WINDOW_MOVES = 4;

export interface FlowCallout {
  label: string;
  tier: 2 | 3 | 4;
  accent: string;
  glow: string;
}

export function advanceFlowChain(prev: FlowChainState, currentMove: number): FlowChainState {
  if (prev.count > 0 && currentMove - prev.lastMove <= FLOW_CHAIN_WINDOW_MOVES) {
    return { count: prev.count + 1, lastMove: currentMove };
  }
  return { count: 1, lastMove: currentMove };
}

export function flowCalloutForChain(chainCount: number): FlowCallout | null {
  if (chainCount < 2) return null;
  if (chainCount === 2) {
    return {
      label: "Smooth!",
      tier: 2,
      accent: "#52eb9c",
      glow: "rgba(82, 235, 156, 0.55)",
    };
  }
  if (chainCount === 3) {
    return {
      label: "Pure Flow!",
      tier: 3,
      accent: "#6be4ff",
      glow: "rgba(107, 228, 255, 0.62)",
    };
  }
  return {
    label: "Pourfect!",
    tier: 4,
    accent: "#ffd23f",
    glow: "rgba(255, 210, 63, 0.72)",
  };
}

/* ---------- 3. Victory Screen Next-Unlock Progress Bar ---------- */

export interface NextUnlockProgress {
  justUnlocked: boolean;
  categoryLabel: string;
  itemName: string;
  headline: string;
  counterText: string;
  prevPct: number;
  pct: number;
  swatch: string;
  accent: string;
}

interface UnlockCatalogEntry {
  categoryLabel: string;
  name: string;
  starsRequired: number;
  swatch: string;
  accent: string;
}

const COSMETIC_UNLOCK_LADDER: readonly UnlockCatalogEntry[] = [
  ...BOTTLE_SHAPES.filter((c) => c.starsRequired > 0).map((c) => ({
    categoryLabel: "Bottle",
    name: c.name,
    starsRequired: c.starsRequired,
    swatch: c.swatch,
    accent: c.accent,
  })),
  ...LIQUID_STYLES.filter((c) => c.starsRequired > 0).map((c) => ({
    categoryLabel: "Liquid",
    name: c.name,
    starsRequired: c.starsRequired,
    swatch: c.swatch,
    accent: c.accent,
  })),
  ...CAP_STYLES.filter((c) => c.starsRequired > 0).map((c) => ({
    categoryLabel: "Cork",
    name: c.name,
    starsRequired: c.starsRequired,
    swatch: c.swatch,
    accent: c.accent,
  })),
].sort((a, b) => a.starsRequired - b.starsRequired);

function clampPct(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

/**
 * Computes the most motivating next cosmetic (or chapter) unlock progress bar
 * to display on the Victory Screen.
 */
export function computeNextUnlockProgress({
  prevStars,
  totalStars,
  level,
}: {
  prevStars: number;
  totalStars: number;
  level: number;
}): NextUnlockProgress | null {
  const safePrev = Math.max(0, prevStars);
  const safeTotal = Math.max(safePrev, totalStars);

  // 1. Celebrate if this win just unlocked a Studio cosmetic!
  const newlyUnlocked = COSMETIC_UNLOCK_LADDER.find(
    (entry) => safePrev < entry.starsRequired && safeTotal >= entry.starsRequired,
  );
  if (newlyUnlocked) {
    const idx = COSMETIC_UNLOCK_LADDER.indexOf(newlyUnlocked);
    const segStart = idx > 0 ? COSMETIC_UNLOCK_LADDER[idx - 1].starsRequired : 0;
    const span = Math.max(1, newlyUnlocked.starsRequired - segStart);
    return {
      justUnlocked: true,
      categoryLabel: newlyUnlocked.categoryLabel,
      itemName: newlyUnlocked.name,
      headline: `Unlocked ${newlyUnlocked.name}!`,
      counterText: `${newlyUnlocked.starsRequired}/${newlyUnlocked.starsRequired} ★`,
      prevPct: clampPct(((safePrev - segStart) / span) * 100),
      pct: 100,
      swatch: newlyUnlocked.swatch,
      accent: newlyUnlocked.accent,
    };
  }

  // 2. Next locked cosmetic along the star ladder
  const nextCosmeticIdx = COSMETIC_UNLOCK_LADDER.findIndex((entry) => safeTotal < entry.starsRequired);
  if (nextCosmeticIdx !== -1) {
    const nextItem = COSMETIC_UNLOCK_LADDER[nextCosmeticIdx];
    const segStart = nextCosmeticIdx > 0 ? COSMETIC_UNLOCK_LADDER[nextCosmeticIdx - 1].starsRequired : 0;
    const span = Math.max(1, nextItem.starsRequired - segStart);
    const starsLeft = Math.max(1, nextItem.starsRequired - safeTotal);
    const levelsLeft = Math.max(1, Math.ceil(starsLeft / 3));

    return {
      justUnlocked: false,
      categoryLabel: nextItem.categoryLabel,
      itemName: nextItem.name,
      headline: `${levelsLeft === 1 ? "1 level" : `${levelsLeft} levels`} until ${nextItem.name}`,
      counterText: `${safeTotal}/${nextItem.starsRequired} ★`,
      prevPct: clampPct(((safePrev - segStart) / span) * 100),
      pct: clampPct(((safeTotal - segStart) / span) * 100),
      swatch: nextItem.swatch,
      accent: nextItem.accent,
    };
  }

  // 3. After all Studio cosmetics are unlocked, track the next Chapter milestone
  if (level >= TOTAL_LEVELS) return null;
  const ch = chapterForLevel(level);
  const nextChapterIndex = ch.index + 1;
  const nextTheme = themeForChapter(nextChapterIndex);
  const levelsLeft = Math.max(1, ch.to - level + 1);
  const doneInChapter = Math.min(CHAPTER_SIZE, Math.max(1, level - ch.from + 1));
  const prevDoneInChapter = Math.max(0, doneInChapter - 1);

  return {
    justUnlocked: false,
    categoryLabel: `Ch. ${nextChapterIndex}`,
    itemName: nextTheme.name,
    headline: `${levelsLeft === 1 ? "1 level" : `${levelsLeft} levels`} until ${nextTheme.name}`,
    counterText: `${doneInChapter}/${CHAPTER_SIZE}`,
    prevPct: clampPct((prevDoneInChapter / CHAPTER_SIZE) * 100),
    pct: clampPct((doneInChapter / CHAPTER_SIZE) * 100),
    swatch: nextTheme.accent,
    accent: nextTheme.accent2,
  };
}
