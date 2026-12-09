/**
 * Daily Challenge — one puzzle per calendar day, identical for every player,
 * separate from the career campaign, with Monthly Calendar replay & shareable cards.
 */

import { mulberry32, todayKey, yesterdayKey } from "./rng";
import { getLevelDef } from "./levelDatabase";
import { tierForLevel, type Tier } from "./difficulty";
import type { PowerupsSave } from "./saveManager";
import { hasBridgeEnvironment } from "../utils/playgamaBridge";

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
}

/** Daily Challenge first-time clear awards +1 Hint only (no free Skip or Bottle). */
export const DAILY_FIRST_CLEAR_REWARD = { hints: 1, bottles: 0, skips: 0 } as const;
export const MAX_STREAK_FREEZES = 3;
export const STREAK_FREEZE_INTERVAL_DAYS = 7;

export function applyDailyFirstClearReward(p: PowerupsSave): {
  next: PowerupsSave;
  rewardText: string;
} {
  return {
    next: {
      hints: Math.min(9, p.hints + DAILY_FIRST_CLEAR_REWARD.hints),
      bottles: p.bottles,
      skips: p.skips,
    },
    rewardText: "+1 Hint",
  };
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

export function formatDateKey(year: number, monthIndex0: number, day: number): string {
  const m = String(monthIndex0 + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

export function dateDiffDays(a: string, b: string): number {
  if (!a || !b) return 9999;
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  if (!Number.isFinite(ay) || !Number.isFinite(by)) return 9999;
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}

export interface CalendarCell {
  dateKey: string;
  day: number;
  isToday: boolean;
  isFuture: boolean;
  tier: Tier;
}

export function buildCurrentMonthCalendar(today = todayKey()): {
  label: string;
  firstWeekday: number; // 0=Sun..6=Sat
  cells: CalendarCell[];
} {
  const [y, m] = today.split("-").map(Number);
  const monthIdx = (m || 1) - 1;
  const year = y || new Date().getFullYear();
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const firstWeekday = new Date(year, monthIdx, 1).getDay();
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const cells: CalendarCell[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const key = formatDateKey(year, monthIdx, day);
    cells.push({
      dateKey: key,
      day,
      isToday: key === today,
      isFuture: key > today,
      tier: dailyTierFor(key),
    });
  }
  return {
    label: `${monthNames[monthIdx]} ${year}`,
    firstWeekday,
    cells,
  };
}

export function buildDailyShareText(params: {
  date: string;
  stars: number;
  moves: number;
  par: number;
  streak: number;
}): string {
  const starStr = "★".repeat(Math.max(0, Math.min(3, params.stars))) + "☆".repeat(Math.max(0, 3 - params.stars));
  const flame = params.streak > 0 ? ` · Streak ${params.streak}` : "";
  return `Pourfect: Water Sort Daily (${params.date}) · ${starStr} · ${params.moves}/${params.par} moves${flame}`;
}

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

const CACHE_KEY = "pourfect.daily.def.v5";

export async function getDailyDef(dateKey = todayKey()): Promise<DailyDef> {
  const levelId = pickLevelId(dateKey);
  const n = dayNumber(dateKey);
  const slot = (((n % DAILY_POOL_SIZE) + DAILY_POOL_SIZE) % DAILY_POOL_SIZE) + 1;

  // pin today's date→id so a restart mid-day always serves the same puzzle
  if (!hasBridgeEnvironment() && dateKey === todayKey()) {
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
  }

  const def = await getLevelDef(levelId);
  if (!hasBridgeEnvironment() && dateKey === todayKey()) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ date: dateKey, id: levelId }));
    } catch {
      /* cache is an optimization */
    }
  }
  return toDaily(dateKey, levelId, slot, def);
}

function toDaily(
  dateKey: string,
  levelId: number,
  slot: number,
  def: { deal: DailyDef["deal"]; par: number; score: number; colors: number; empties: number },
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
  };
}

export { todayKey, yesterdayKey };
