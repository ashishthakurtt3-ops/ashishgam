/**
 * Daily Challenge — one puzzle per calendar day, identical for every player,
 * separate from the career campaign.
 *
 * The daily deals from a FIXED, shuffled rotation of every certified
 * Hard + Super Hard puzzle (levels 151–1000, 850 boards):
 *
 *   day 0 → order[0], day 1 → order[1], … day 849 → order[849],
 *   day 850 → order[0] again — the full cycle repeats every 850 days.
 *
 * The order is a seeded shuffle — it looks random, but it is the SAME
 * sequence for every player on Earth, and because it reuses the permanent
 * level database, every daily is provably solvable and loads instantly.
 */

import { mulberry32, todayKey, yesterdayKey } from "./rng";
import { getLevelDef } from "./levelDatabase";
import { tierForLevel, type Tier } from "./difficulty";

export interface DailyDef {
  date: string;
  tier: Tier;
  levelId: number;
  /** 1-based position in the 850-day cycle */
  slot: number;
  deal: import("./types").Deal;
  par: number;
  score: number;
  colors: number;
  empties: number;
  sinks: number;
}

/** The rotation pool: every Hard + Super Hard puzzle. */
export const DAILY_POOL_START = 151;
export const DAILY_POOL_END = 1000;
export const DAILY_POOL_SIZE = DAILY_POOL_END - DAILY_POOL_START + 1; // 850

/** Fixed seed → one universal shuffle order for all players, forever. */
const ORDER: number[] = (() => {
  const ids = Array.from({ length: DAILY_POOL_SIZE }, (_, i) => DAILY_POOL_START + i);
  const rng = mulberry32(0x5eed4117);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
})();

/** Rotation anchor — day 0 of the cycle. */
const EPOCH_UTC = Date.UTC(2026, 0, 1);

function dayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return Math.floor((Date.UTC(y, m - 1, d) - EPOCH_UTC) / 86400000);
}

/** Day N serves ORDER[N mod 850] — the same board worldwide, cycling every 850 days. */
export function pickLevelId(dateKey: string): number {
  const n = dayNumber(dateKey);
  const slot = ((n % DAILY_POOL_SIZE) + DAILY_POOL_SIZE) % DAILY_POOL_SIZE;
  return ORDER[slot];
}

export function dailyTierFor(dateKey: string): Tier {
  return tierForLevel(pickLevelId(dateKey));
}

const CACHE_KEY = "pourfect.daily.def.v4";

export async function getDailyDef(dateKey = todayKey()): Promise<DailyDef> {
  const levelId = pickLevelId(dateKey);
  const n = dayNumber(dateKey);
  const slot = (((n % DAILY_POOL_SIZE) + DAILY_POOL_SIZE) % DAILY_POOL_SIZE) + 1;

  // pin date→id so a restart mid-day always serves the same puzzle
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const cached = JSON.parse(raw) as { date?: string; id?: number };
      if (cached && cached.date === dateKey && Number.isFinite(cached.id)) {
        const def = await getLevelDef(cached.id as number);
        return toDaily(dateKey, cached.id as number, slot, def);
      }
    }
  } catch {
    /* fall through and regenerate */
  }

  const def = await getLevelDef(levelId);
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ date: dateKey, id: levelId }));
  } catch {
    /* cache is an optimization */
  }
  return toDaily(dateKey, levelId, slot, def);
}

function toDaily(
  dateKey: string,
  levelId: number,
  slot: number,
  def: { deal: DailyDef["deal"]; par: number; score: number; colors: number; empties: number; sinks: number },
): DailyDef {
  return {
    date: dateKey,
    tier: tierForLevel(levelId),
    levelId,
    slot,
    deal: def.deal,
    par: def.par,
    score: def.score,
    colors: def.colors,
    empties: def.empties,
    sinks: def.sinks,
  };
}

export { todayKey, yesterdayKey };
