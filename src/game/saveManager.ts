/**
 * Versioned, corruption-safe persistence.
 *
 * Routes loading and saving through `window.bridge.storage` under the unified
 * `'decantra_save'` key when running inside Playgama Bridge, falling back to
 * `localStorage` only outside Playgama. Serialized payloads are guaranteed to
 * stay strictly under 500 KiB.
 */

import type { Deal } from "./types";
import type { BottleShapeId, CapStyleId, LiquidStyleId } from "./cosmetics";
import {
  bridgeStorageGet,
  bridgeStorageSet,
  hasBridgeEnvironment,
  isBridgeActive,
  MAX_BRIDGE_STORAGE_BYTES,
  utf8ByteLength,
} from "../utils/playgamaBridge";

const V = 3;
export const SAVE_KEY = "decantra_save";

// Legacy per-record localStorage keys (migrated automatically outside Playgama)
const LEGACY_PROGRESS = `pourfect.progress.v${V}`;
const LEGACY_MID = `pourfect.mid.v${V}`;
const LEGACY_DAILY = `pourfect.daily.v${V}`;
const LEGACY_SETTINGS = `pourfect.settings.v${V}`;

export interface LevelRecord {
  moves: number;
  stars: number;
  firstClearedAt: number;
}

export interface ProgressSave {
  v: number;
  unlocked: number;
  best: Record<string, LevelRecord>;
  skipped: number[];
}

export interface DealSnap {
  u: string[]; // units per bottle as digit strings
  c: number[];
}

export const FREE_UNDOS_PER_LEVEL = 5;
export const AD_UNDO_REFILL = 1;

export interface MidSave {
  v: number;
  level: number;
  deal: DealSnap;
  moves: number;
  history: DealSnap[]; // capped undo stack
  extraUsed: number;
  undosRemaining?: number;
  ts: number;
}

export interface DailyEntry {
  stars: number;
  moves: number;
  par: number;
}

export interface DailySave {
  v: number;
  date: string;
  done: boolean;
  stars: number;
  moves: number;
  streak: number;
  longestStreak: number;
  freezes: number;
  history: Record<string, DailyEntry>;
}

export interface SettingsSave {
  v: number;
  sound: boolean;
  music: boolean;
  haptics: boolean;
  adPersonalization: boolean;
  tutDone: boolean;
  quickPour: boolean;
  colorBlind: boolean;
  reducedMotion: boolean;
}

export interface CosmeticsSave {
  shape: BottleShapeId;
  liquid: LiquidStyleId;
  cap: CapStyleId;
}

export interface StatsSave {
  totalPours: number;
  bottlesCompleted: number;
  fastestClearMs: number | null;
}

export interface PowerupsSave {
  hints: number;
  bottles: number;
  skips: number;
}

export interface SaveBundle {
  v: number;
  progress: ProgressSave;
  mid: MidSave | null;
  daily: DailySave;
  settings: SettingsSave;
  cosmetics: CosmeticsSave;
  stats: StatsSave;
  powerups: PowerupsSave;
}

export function defaultProgress(): ProgressSave {
  return { v: V, unlocked: 1, best: {}, skipped: [] };
}

export function defaultDaily(): DailySave {
  return {
    v: V,
    date: "",
    done: false,
    stars: 0,
    moves: 0,
    streak: 0,
    longestStreak: 0,
    freezes: 1,
    history: {},
  };
}

export function defaultSettings(): SettingsSave {
  const prefersReduced =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return {
    v: V,
    sound: true,
    music: true,
    haptics: true,
    adPersonalization: true,
    tutDone: false,
    quickPour: false,
    colorBlind: false,
    reducedMotion: prefersReduced,
  };
}

export function defaultCosmetics(): CosmeticsSave {
  return { shape: "classic", liquid: "glossy", cap: "wooden" };
}

export function defaultStats(): StatsSave {
  return {
    totalPours: 0,
    bottlesCompleted: 0,
    fastestClearMs: null,
  };
}

export const STARTER_POWERUPS: Readonly<PowerupsSave> = {
  hints: 2,
  bottles: 1,
  skips: 0,
};

export function defaultPowerups(): PowerupsSave {
  return { ...STARTER_POWERUPS };
}

function defaultBundle(): SaveBundle {
  return {
    v: V,
    progress: defaultProgress(),
    mid: null,
    daily: defaultDaily(),
    settings: defaultSettings(),
    cosmetics: defaultCosmetics(),
    stats: defaultStats(),
    powerups: defaultPowerups(),
  };
}

function isValidProgress(x: unknown): x is ProgressSave {
  const o = x as ProgressSave;
  return (
    !!o &&
    o.v === V &&
    Number.isFinite(o.unlocked) &&
    typeof o.best === "object" &&
    o.best !== null &&
    Array.isArray(o.skipped)
  );
}

function isValidMid(x: unknown): x is MidSave {
  const o = x as MidSave & { deal?: { s?: boolean[] } };
  if (
    !o ||
    o.v !== V ||
    !Number.isFinite(o.level) ||
    !o.deal ||
    !Array.isArray(o.deal.u) ||
    !Array.isArray(o.deal.c) ||
    o.deal.u.length !== o.deal.c.length ||
    !Array.isArray(o.history)
  ) {
    return false;
  }
  // Discard legacy mid-game saves that contained now-removed Sink bottles
  if (Array.isArray(o.deal.s) && o.deal.s.some(Boolean)) {
    return false;
  }
  return true;
}

function normalizeDaily(x: unknown): DailySave {
  const base = defaultDaily();
  if (!x || typeof x !== "object") return base;
  const o = x as Partial<DailySave>;
  if (o.v !== V || typeof o.date !== "string" || !Number.isFinite(o.streak)) return base;
  return {
    v: V,
    date: o.date,
    done: Boolean(o.done),
    stars: Number.isFinite(o.stars) ? (o.stars as number) : 0,
    moves: Number.isFinite(o.moves) ? (o.moves as number) : 0,
    streak: Math.max(0, o.streak as number),
    longestStreak: Math.max(
      o.streak as number,
      Number.isFinite(o.longestStreak) ? (o.longestStreak as number) : 0,
    ),
    freezes: Number.isFinite(o.freezes) ? Math.max(0, Math.min(3, o.freezes as number)) : 1,
    history: o.history && typeof o.history === "object" ? { ...o.history } : {},
  };
}

function normalizeSettings(x: unknown): SettingsSave {
  const base = defaultSettings();
  if (!x || typeof x !== "object") return base;
  const o = x as Partial<SettingsSave>;
  if (o.v !== V || typeof o.sound !== "boolean") return base;
  return {
    v: V,
    sound: o.sound,
    music: typeof o.music === "boolean" ? o.music : base.music,
    haptics: typeof o.haptics === "boolean" ? o.haptics : base.haptics,
    adPersonalization: typeof o.adPersonalization === "boolean" ? o.adPersonalization : true,
    tutDone: typeof o.tutDone === "boolean" ? o.tutDone : false,
    quickPour: false,
    colorBlind: typeof o.colorBlind === "boolean" ? o.colorBlind : false,
    reducedMotion: typeof o.reducedMotion === "boolean" ? o.reducedMotion : base.reducedMotion,
  };
}

function normalizeCosmetics(x: unknown): CosmeticsSave {
  const base = defaultCosmetics();
  if (!x || typeof x !== "object") return base;
  const o = x as Partial<CosmeticsSave>;
  const shapes: BottleShapeId[] = ["classic", "testtube", "potion", "crystal", "mason"];
  const liquids: LiquidStyleId[] = ["glossy", "pastel", "neon", "elixir"];
  const caps: CapStyleId[] = ["wooden", "gold", "coral", "crystal"];
  return {
    shape: o.shape && shapes.includes(o.shape) ? o.shape : base.shape,
    liquid: o.liquid && liquids.includes(o.liquid) ? o.liquid : base.liquid,
    cap: o.cap && caps.includes(o.cap) ? o.cap : base.cap,
  };
}

function normalizeStats(x: unknown): StatsSave {
  const base = defaultStats();
  if (!x || typeof x !== "object") return base;
  const o = x as Partial<StatsSave>;
  return {
    totalPours: Number.isFinite(o.totalPours) ? Math.max(0, o.totalPours as number) : 0,
    bottlesCompleted: Number.isFinite(o.bottlesCompleted) ? Math.max(0, o.bottlesCompleted as number) : 0,
    fastestClearMs:
      typeof o.fastestClearMs === "number" && Number.isFinite(o.fastestClearMs) && o.fastestClearMs > 0
        ? o.fastestClearMs
        : null,
  };
}

function normalizePowerups(x: unknown): PowerupsSave {
  const base = defaultPowerups();
  if (!x || typeof x !== "object") return base;
  const o = x as Partial<PowerupsSave>;
  return {
    hints: Number.isFinite(o.hints) ? Math.max(0, Math.min(9, o.hints as number)) : base.hints,
    bottles: Number.isFinite(o.bottles) ? Math.max(0, Math.min(5, o.bottles as number)) : base.bottles,
    skips: Number.isFinite(o.skips) ? Math.max(0, Math.min(5, o.skips as number)) : base.skips,
  };
}

function parseBundle(raw: string | null): SaveBundle | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SaveBundle> | null;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      v: V,
      progress: isValidProgress(parsed.progress) ? parsed.progress : defaultProgress(),
      mid: isValidMid(parsed.mid) ? parsed.mid : null,
      daily: normalizeDaily(parsed.daily),
      settings: normalizeSettings(parsed.settings),
      cosmetics: normalizeCosmetics(parsed.cosmetics),
      stats: normalizeStats(parsed.stats),
      powerups: normalizePowerups(parsed.powerups),
    };
  } catch {
    return null;
  }
}

function readLocalRaw(key: string): string | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readLegacyLocal(): SaveBundle {
  const b = defaultBundle();
  try {
    const pRaw = readLocalRaw(LEGACY_PROGRESS);
    if (pRaw) {
      const p = JSON.parse(pRaw);
      if (isValidProgress(p)) b.progress = p;
    }
  } catch {
    /* ignore */
  }
  try {
    const mRaw = readLocalRaw(LEGACY_MID);
    if (mRaw) {
      const m = JSON.parse(mRaw);
      if (isValidMid(m)) b.mid = m;
    }
  } catch {
    /* ignore */
  }
  try {
    const dRaw = readLocalRaw(LEGACY_DAILY);
    if (dRaw) b.daily = normalizeDaily(JSON.parse(dRaw));
  } catch {
    /* ignore */
  }
  try {
    const sRaw = readLocalRaw(LEGACY_SETTINGS);
    if (sRaw) b.settings = normalizeSettings(JSON.parse(sRaw));
  } catch {
    /* ignore */
  }
  return b;
}

/**
 * Serialize a SaveBundle while strictly guaranteeing the UTF-8 byte size
 * stays below 500 KiB (`MAX_BRIDGE_STORAGE_BYTES`).
 */
export function serializeSaveBundle(input: SaveBundle): string {
  const bundle: SaveBundle = {
    v: V,
    progress: {
      v: V,
      unlocked: input.progress.unlocked,
      best: { ...input.progress.best },
      skipped: [...input.progress.skipped],
    },
    mid: input.mid
      ? {
          ...input.mid,
          history: [...input.mid.history],
        }
      : null,
    daily: {
      ...input.daily,
      history: { ...(input.daily.history ?? {}) },
    },
    settings: { ...input.settings },
    cosmetics: { ...input.cosmetics },
    stats: { ...input.stats },
    powerups: { ...(input.powerups ?? defaultPowerups()) },
  };

  let json = JSON.stringify(bundle);
  if (utf8ByteLength(json) < MAX_BRIDGE_STORAGE_BYTES) return json;

  // 1. Trim undo history progressively
  if (bundle.mid && bundle.mid.history.length > 0) {
    while (bundle.mid.history.length > 0 && utf8ByteLength(json) >= MAX_BRIDGE_STORAGE_BYTES) {
      bundle.mid.history = bundle.mid.history.slice(Math.ceil(bundle.mid.history.length / 2));
      json = JSON.stringify(bundle);
    }
  }

  // 2. Drop mid-puzzle snapshot if still over ceiling
  if (bundle.mid && utf8ByteLength(json) >= MAX_BRIDGE_STORAGE_BYTES) {
    bundle.mid = null;
    json = JSON.stringify(bundle);
  }

  // 3. Prune oldest daily history entries if needed
  if (utf8ByteLength(json) >= MAX_BRIDGE_STORAGE_BYTES) {
    const dates = Object.keys(bundle.daily.history).sort();
    while (dates.length > 31 && utf8ByteLength(json) >= MAX_BRIDGE_STORAGE_BYTES) {
      const oldest = dates.shift();
      if (oldest) delete bundle.daily.history[oldest];
      json = JSON.stringify(bundle);
    }
  }

  // 4. Last resort: prune oldest best records until strictly under 500 KiB
  if (utf8ByteLength(json) >= MAX_BRIDGE_STORAGE_BYTES) {
    const keys = Object.keys(bundle.progress.best).sort((a, b) => Number(a) - Number(b));
    let drop = 0;
    while (drop < keys.length && utf8ByteLength(json) >= MAX_BRIDGE_STORAGE_BYTES) {
      const batch = Math.max(1, Math.floor((keys.length - drop) / 4));
      for (let i = 0; i < batch && drop < keys.length; i++, drop++) {
        delete bundle.progress.best[keys[drop]];
      }
      json = JSON.stringify(bundle);
    }
  }

  return json;
}

let cache: SaveBundle | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let dirty = false;

function ensureCache(): SaveBundle {
  if (cache) return cache;
  if (!hasBridgeEnvironment()) {
    const unified = parseBundle(readLocalRaw(SAVE_KEY));
    cache = unified ?? readLegacyLocal();
  } else {
    cache = defaultBundle();
  }
  return cache;
}

function persistNow() {
  if (saveTimer !== null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (!dirty || !cache) return;
  dirty = false;

  const json = serializeSaveBundle(cache);
  if (utf8ByteLength(json) >= MAX_BRIDGE_STORAGE_BYTES) return;

  if (isBridgeActive()) {
    void bridgeStorageSet(SAVE_KEY, json);
    return;
  }
  if (hasBridgeEnvironment()) {
    // Bridge global is present but not yet initialized — never fall back to localStorage
    return;
  }

  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(SAVE_KEY, json);
    }
  } catch {
    /* storage full/blocked — game keeps running */
  }
}

function schedulePersist(immediate: boolean) {
  dirty = true;
  if (immediate) {
    persistNow();
    return;
  }
  if (saveTimer === null) {
    saveTimer = setTimeout(persistNow, 500);
  }
}

/**
 * Hydrate saves asynchronously after `initPlaygamaBridge()`.
 * Uses `window.bridge.storage.get(['decantra_save'])` inside Playgama,
 * and falls back to `localStorage` only outside Playgama.
 */
export async function hydrateSaves(): Promise<SaveBundle> {
  if (isBridgeActive()) {
    const raw = await bridgeStorageGet(SAVE_KEY);
    cache = parseBundle(raw) ?? defaultBundle();
    return cache;
  }
  if (hasBridgeEnvironment()) {
    cache = defaultBundle();
    return cache;
  }
  const unified = parseBundle(readLocalRaw(SAVE_KEY));
  cache = unified ?? readLegacyLocal();
  return cache;
}

/* ---------- progress ---------- */

export function loadProgress(): ProgressSave {
  return ensureCache().progress;
}

export function saveProgress(p: ProgressSave, immediate = false) {
  ensureCache().progress = p;
  schedulePersist(immediate);
}

export function flushProgress() {
  persistNow();
}

/* ---------- mid-puzzle snapshot ---------- */

export function serializeDeal(deal: Deal): DealSnap {
  return {
    u: deal.map((b) => b.units.join("")),
    c: deal.map((b) => b.capacity),
  };
}

export function deserializeDeal(snap: DealSnap): Deal {
  return snap.u.map((units, i) => ({
    id: i,
    capacity: snap.c[i],
    units: units === "" ? [] : units.split("").map(Number),
  }));
}

export function loadMid(): MidSave | null {
  return ensureCache().mid;
}

export function saveMid(m: MidSave | null, immediate = false) {
  ensureCache().mid = m;
  schedulePersist(immediate);
}

export function flushMid() {
  persistNow();
}

export function clearMid() {
  saveMid(null, true);
}

/* ---------- daily ---------- */

export function loadDaily(): DailySave {
  return ensureCache().daily;
}

export function saveDaily(d: DailySave) {
  ensureCache().daily = d;
  schedulePersist(true);
}

/* ---------- settings ---------- */

export function loadSettings(): SettingsSave {
  return ensureCache().settings;
}

export function saveSettings(s: SettingsSave) {
  ensureCache().settings = s;
  schedulePersist(false);
}

/* ---------- cosmetics ---------- */

export function loadCosmetics(): CosmeticsSave {
  return ensureCache().cosmetics;
}

export function saveCosmetics(c: CosmeticsSave) {
  ensureCache().cosmetics = c;
  schedulePersist(true);
}

/* ---------- stats ---------- */

export function loadStats(): StatsSave {
  return ensureCache().stats;
}

export function saveStats(s: StatsSave) {
  ensureCache().stats = s;
  schedulePersist(false);
}

/* ---------- powerups ---------- */

export function loadPowerups(): PowerupsSave {
  return ensureCache().powerups;
}

export function savePowerups(p: PowerupsSave) {
  ensureCache().powerups = p;
  schedulePersist(true);
}

/* ---------- lifecycle ---------- */

export function flushAll() {
  persistNow();
}

/** Test-only reset helper so unit tests start with clean persistence state. */
export function _resetSaveCacheForTests() {
  if (saveTimer !== null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  cache = null;
  dirty = false;
}
