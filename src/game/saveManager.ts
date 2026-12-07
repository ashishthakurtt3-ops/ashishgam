/**
 * Versioned, corruption-safe persistence.
 * Every record carries a schema version; anything unreadable falls back
 * to safe defaults instead of crashing or wiping the player.
 */

import type { Deal } from "./types";

const V = 3;
const K_PROGRESS = `pourfect.progress.v${V}`;
const K_MID = `pourfect.mid.v${V}`;
const K_DAILY = `pourfect.daily.v${V}`;
const K_SETTINGS = `pourfect.settings.v${V}`;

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
  s: boolean[];
}

export interface MidSave {
  v: number;
  level: number;
  deal: DealSnap;
  moves: number;
  history: DealSnap[]; // capped undo stack
  extraUsed: number;
  ts: number;
}

export interface DailySave {
  v: number;
  date: string;
  done: boolean;
  stars: number;
  moves: number;
  streak: number;
}

export interface SettingsSave {
  v: number;
  sound: boolean;
  music: boolean;
  haptics: boolean;
  adPersonalization: boolean;
  tutDone: boolean;
}

function read<T>(key: string, validate: (x: unknown) => x is T): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return validate(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full/blocked — game keeps running */
  }
}

/* ---------- progress ---------- */

export function loadProgress(): ProgressSave {
  const p = read(K_PROGRESS, (x): x is ProgressSave => {
    const o = x as ProgressSave;
    return !!o && o.v === V && Number.isFinite(o.unlocked) && typeof o.best === "object";
  });
  return p ?? { v: V, unlocked: 1, best: {}, skipped: [] };
}

let progressDirty: ProgressSave | null = null;
let progressTimer: number | null = null;

export function saveProgress(p: ProgressSave, immediate = false) {
  progressDirty = p;
  if (immediate) {
    flushProgress();
    return;
  }
  if (progressTimer === null) {
    progressTimer = window.setTimeout(flushProgress, 700);
  }
}

export function flushProgress() {
  if (progressTimer !== null) {
    window.clearTimeout(progressTimer);
    progressTimer = null;
  }
  if (progressDirty) {
    write(K_PROGRESS, progressDirty);
    progressDirty = null;
  }
}

/* ---------- mid-puzzle snapshot ---------- */

export function serializeDeal(deal: Deal): DealSnap {
  return {
    u: deal.map((b) => b.units.join("")),
    c: deal.map((b) => b.capacity),
    s: deal.map((b) => b.sink),
  };
}

export function deserializeDeal(snap: DealSnap): Deal {
  return snap.u.map((units, i) => ({
    id: i,
    capacity: snap.c[i],
    units: units === "" ? [] : units.split("").map(Number),
    sink: snap.s[i],
  }));
}

export function loadMid(): MidSave | null {
  return read(K_MID, (x): x is MidSave => {
    const o = x as MidSave;
    return (
      !!o &&
      o.v === V &&
      Number.isFinite(o.level) &&
      !!o.deal &&
      Array.isArray(o.deal.u) &&
      Array.isArray(o.deal.c) &&
      o.deal.u.length === o.deal.c.length
    );
  });
}

let midDirty: MidSave | null | undefined; // undefined = nothing pending
let midTimer: number | null = null;

export function saveMid(m: MidSave | null, immediate = false) {
  midDirty = m;
  if (immediate) {
    flushMid();
    return;
  }
  if (midTimer === null) {
    midTimer = window.setTimeout(flushMid, 700);
  }
}

export function flushMid() {
  if (midTimer !== null) {
    window.clearTimeout(midTimer);
    midTimer = null;
  }
  if (midDirty !== undefined) {
    if (midDirty === null) {
      try {
        localStorage.removeItem(K_MID);
      } catch {
        /* ignore */
      }
    } else {
      write(K_MID, midDirty);
    }
    midDirty = undefined;
  }
}

export function clearMid() {
  saveMid(null, true);
}

/* ---------- daily ---------- */

export function loadDaily(): DailySave {
  const d = read(K_DAILY, (x): x is DailySave => {
    const o = x as DailySave;
    return !!o && o.v === V && typeof o.date === "string" && Number.isFinite(o.streak);
  });
  return d ?? { v: V, date: "", done: false, stars: 0, moves: 0, streak: 0 };
}

export function saveDaily(d: DailySave) {
  write(K_DAILY, d);
}

/* ---------- settings ---------- */

export function loadSettings(): SettingsSave {
  const s = read(K_SETTINGS, (x): x is SettingsSave => {
    const o = x as SettingsSave;
    return !!o && o.v === V && typeof o.sound === "boolean";
  });
  return s ?? { v: V, sound: true, music: true, haptics: true, adPersonalization: true, tutDone: false };
}

export function saveSettings(s: SettingsSave) {
  write(K_SETTINGS, s);
}

/* ---------- lifecycle ---------- */

export function flushAll() {
  flushProgress();
  flushMid();
}
