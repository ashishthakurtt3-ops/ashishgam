/**
 * LevelDatabase — the runtime source of truth for career levels.
 *
 * Gameplay NEVER generates or solves at load time: it reads
 * `getLevelDef(id)`, which serves from (1) an in-memory memo, then
 * (2) a persistent on-device cache, and only on first-ever encounter of a
 * level runs the deterministic pipeline once and stores the certified
 * result forever. A background warm window keeps upcoming levels ready,
 * so loads feel instant during play.
 */

import { generateLevelDef, fingerprintOf, type LevelDef } from "./levelGenerator";
import { tierForLevel } from "./difficulty";
import type { Deal } from "./types";
import { hasBridgeEnvironment } from "../utils/playgamaBridge";

// v9: Exact-count Sawtooth Wave (3T / 147M / 350H / 500S / 500G = 1,500).
const CACHE_KEY = "pourfect.lvlcache.v9";
const CACHE_LIMIT = 520;

interface CachedLevel {
  u: string[];
  c: number[];
  s: number[];
  par: number;
  score: number;
  fam: string;
  fp: string;
  st: [number, number, number, number, number, number];
  cols: number;
  emp: number;
  snk: number;
  sml: number;
}

const memo = new Map<number, LevelDef>();
let disk: Record<string, CachedLevel> | null = null;
let diskDirty = false;
let diskTimer: number | null = null;

function loadDisk(): Record<string, CachedLevel> {
  if (disk) return disk;
  if (hasBridgeEnvironment()) {
    disk = {};
    return disk;
  }
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    disk = raw ? (JSON.parse(raw) as Record<string, CachedLevel>) : {};
    if (typeof disk !== "object" || disk === null) disk = {};
  } catch {
    disk = {};
  }
  return disk;
}

function flushDisk() {
  if (diskTimer !== null) {
    window.clearTimeout(diskTimer);
    diskTimer = null;
  }
  if (!diskDirty || !disk) return;
  if (hasBridgeEnvironment()) {
    diskDirty = false;
    return;
  }
  try {
    const keys = Object.keys(disk);
    if (keys.length > CACHE_LIMIT) {
      for (const k of keys.slice(0, keys.length - CACHE_LIMIT)) delete disk[k];
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(disk));
  } catch {
    /* cache is an optimization — failure is harmless */
  }
  diskDirty = false;
}

function scheduleDisk() {
  diskDirty = true;
  if (diskTimer === null) {
    diskTimer = window.setTimeout(flushDisk, 1200);
  }
}

export function flushLevelCache() {
  flushDisk();
}

function serialize(def: LevelDef): CachedLevel {
  return {
    u: def.deal.map((b) => b.units.join("")),
    c: def.deal.map((b) => b.capacity),
    s: def.deal.map((b) => (b.sink ? 1 : 0)),
    par: def.par,
    score: def.score,
    fam: def.family,
    fp: def.fingerprint,
    st: [
      def.stats.nodes,
      def.stats.branching,
      def.stats.deadEnds,
      def.stats.misleading,
      def.stats.forced,
      def.stats.maxDepth,
    ],
    cols: def.colors,
    emp: def.empties,
    snk: def.sinks,
    sml: def.smalls,
  };
}

function deserialize(id: number, c: CachedLevel): LevelDef {
  const deal: Deal = c.u.map((units, i) => ({
    id: i,
    capacity: c.c[i],
    units: units === "" ? [] : units.split("").map(Number),
    sink: c.s[i] === 1,
  }));
  return {
    id,
    tier: tierForLevel(id),
    deal,
    par: c.par,
    score: c.score,
    stats: {
      par: c.par,
      nodes: c.st[0],
      branching: c.st[1],
      deadEnds: c.st[2],
      misleading: c.st[3],
      forced: c.st[4],
      maxDepth: c.st[5],
    },
    family: c.fam as LevelDef["family"],
    fingerprint: c.fp,
    colors: c.cols,
    empties: c.emp,
    sinks: c.snk,
    smalls: c.sml,
  };
}

const inflight = new Map<number, Promise<LevelDef>>();

/** Load a permanent level definition. Deterministic, cached, near-instant. */
export function getLevelDef(id: number): Promise<LevelDef> {
  const hit = memo.get(id);
  if (hit) return Promise.resolve(hit);

  const pending = inflight.get(id);
  if (pending) return pending;

  const p = (async () => {
    try {
      // yield to the event loop so a cold generate never blocks a frame batch
      await new Promise((r) => setTimeout(r, 0));
      const d = loadDisk();
      const cached = d[String(id)];
      let def: LevelDef;
      if (cached && Array.isArray(cached.u)) {
        def = deserialize(id, cached);
      } else {
        def = await generateLevelDef(id);
        d[String(id)] = serialize(def);
        scheduleDisk();
      }
      memo.set(id, def);
      return def;
    } finally {
      // always release the slot — a failed certification must be retryable,
      // never cached as a permanent rejection
      inflight.delete(id);
    }
  })();

  inflight.set(id, p);
  return p;
}

export function peekLevelDef(id: number): LevelDef | undefined {
  return memo.get(id);
}

/** Fresh definition of the permanent board — used by Restart. Never random. */
export function freshDeal(def: LevelDef): Deal {
  return def.deal.map((b) => ({ ...b, units: [...b.units] }));
}

export function fingerprintFor(deal: Deal): string {
  return fingerprintOf(deal);
}

let warmToken = 0;

/** Pre-certify a small window of upcoming levels in idle slices. */
export function warmLevels(from: number, count = 3): number {
  const token = ++warmToken;
  (async () => {
    for (let i = 0; i < count; i++) {
      if (token !== warmToken) return;
      if (document.hidden) return; // never burn battery in the background
      const id = from + i;
      if (id > 1500 || memo.has(id)) continue;
      try {
        await getLevelDef(id);
      } catch {
        /* warm failures are silent; play path reports them */
      }
      await new Promise((r) => setTimeout(r, 150));
    }
  })();
  return token;
}

export function cancelWarm() {
  warmToken++;
}
