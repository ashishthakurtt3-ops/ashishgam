/**
 * High-performance Exact Optimal A* puzzle solver.
 *
 * Optimality-preserving state reductions & heuristic:
 *  1. Canonical bottle sorting collapses bottle permutation symmetry.
 *  2. Identical-empty move deduplication prunes symmetric target branches
 *     without ever skipping a distinct canonical successor.
 *  3. Strictly admissible & consistent heuristic:
 *       h(st) = sum_i max(0, colorRuns(st[i]) - 1)
 *     Every legal pour reduces h(st) by at most 1 (Δh ∈ {0, -1}). Therefore
 *     a goal (h = 0) is only reachable in 1 move from a state with h = 1,
 *     where f(child) = g(parent) + 1 = f(parent) = min_f, guaranteeing that
 *     the first goal reached is 100% mathematically shortest (exactMinMoves).
 */

import type { Deal } from "./types";

export interface Move {
  from: number;
  to: number;
  k: number;
}

export interface SolveStats {
  /** exact optimal move count; -1 unsolvable, -2 verification budget exceeded */
  par: number;
  nodes: number;
  branching: number;
  deadEnds: number;
  misleading: number;
  forced: number;
  maxDepth: number;
}

export interface SolveResult extends SolveStats {
  firstMove?: Move;
  /** Complete exact optimal move sequence when opts.returnPath is true */
  path?: Move[];
}

export interface SolveOptions {
  budget?: number;
  collectStats?: boolean;
  findFirstMove?: boolean;
  returnPath?: boolean;
  /**
   * Optional wall-clock deadline in ms (for interactive runtime hints).
   * Pass Infinity (or omit when running deterministic offline certification)
   * to rely purely on deterministic node budget with zero CPU-speed variance.
   */
  deadlineMs?: number;
}

/**
 * Exact canonical key: `capacity:units` sorted lexicographically.
 */
function canonicalKey(st: number[][], caps: number[]): string {
  const parts: string[] = new Array(st.length);
  for (let i = 0; i < st.length; i++) {
    parts[i] = `${caps[i]}:${st[i].join("")}`;
  }
  parts.sort();
  return parts.join("|");
}

export const isWin = (st: number[][]) =>
  st.every((u) => u.length === 0 || u.every((x) => x === u[0]));

/**
 * Strictly admissible & consistent lower bound on remaining moves:
 * total internal color transitions across all bottles.
 * Every legal pour can remove at most 1 color run from `from` and never
 * creates a new color transition in `to`, so Δh ∈ {0, -1}.
 */
export function heuristicLowerBound(st: number[][]): number {
  let breaks = 0;
  for (let i = 0; i < st.length; i++) {
    const u = st[i];
    const n = u.length;
    if (n <= 1) continue;
    let prev = u[0];
    for (let j = 1; j < n; j++) {
      if (u[j] !== prev) {
        breaks++;
        prev = u[j];
      }
    }
  }
  return breaks;
}

export function legalMoves(st: number[][], caps: number[]): Move[] {
  const out: Move[] = [];
  const n = st.length;

  for (let i = 0; i < n; i++) {
    const src = st[i];
    const srcLen = src.length;
    if (srcLen === 0) continue;

    const top = src[srcLen - 1];
    let run = 1;
    for (let k = srcLen - 2; k >= 0 && src[k] === top; k--) run++;
    const monoPartial = run === srcLen;

    // Deduplicate symmetric empty targets (by capacity)
    let seenEmptyCapMask = 0;

    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const dst = st[j];
      const room = caps[j] - dst.length;
      if (room <= 0) continue;

      if (dst.length > 0) {
        if (dst[dst.length - 1] !== top) continue;
        out.push({ from: i, to: j, k: Math.min(run, room) });
      } else {
        // Pouring a single-color stack into an equal-capacity empty bottle is an identical canonical swap
        if (monoPartial && caps[i] === caps[j]) continue;
        const bit = 1 << caps[j];
        if (seenEmptyCapMask & bit) continue;
        seenEmptyCapMask |= bit;
        out.push({ from: i, to: j, k: Math.min(run, room) });
      }
    }
  }
  return out;
}

export function applyMove(st: number[][], m: Move): number[][] {
  const nxt = st.map((u) => [...u]);
  const moved = nxt[m.from].splice(nxt[m.from].length - m.k, m.k);
  nxt[m.to].push(...moved);
  return nxt;
}

/** Consolidation measure: total size of every bottle's top color run. */
export function progress(st: number[][]): number {
  let p = 0;
  for (const u of st) {
    if (u.length === 0) continue;
    let run = 1;
    const top = u[u.length - 1];
    for (let i = u.length - 2; i >= 0 && u[i] === top; i--) run++;
    p += run;
  }
  return p;
}

const yieldToEventLoop = () => new Promise<void>((r) => setTimeout(r, 0));

interface SearchEntry {
  key: string;
  st: number[][];
  g: number;
  h: number;
}

export async function solveDeal(deal: Deal, opts: SolveOptions = {}): Promise<SolveResult> {
  const budget = opts.budget ?? 150000;
  const collectStats = opts.collectStats ?? false;
  const needTrace = Boolean(opts.findFirstMove || opts.returnPath);
  const deadlineMs = opts.deadlineMs ?? 8000;
  const useDeadline = Number.isFinite(deadlineMs);
  const deadline = useDeadline ? performance.now() + deadlineMs : Number.POSITIVE_INFINITY;

  const caps = deal.map((b) => b.capacity);
  const start = deal.map((b) => [...b.units]);

  if (isWin(start)) {
    return {
      par: 0,
      nodes: 1,
      branching: 0,
      deadEnds: 0,
      misleading: 0,
      forced: 0,
      maxDepth: 0,
      path: opts.returnPath ? [] : undefined,
    };
  }

  interface ParentLink {
    parentKey: string | null;
    move: Move | null;
  }

  // bestG records the shortest known path to each canonical state
  const bestG = new Map<string, number>();
  const parents = needTrace ? new Map<string, ParentLink>() : null;

  const startKey = canonicalKey(start, caps);
  const startH = heuristicLowerBound(start);
  bestG.set(startKey, 0);
  parents?.set(startKey, { parentKey: null, move: null });

  // O(1) integer-keyed bucket queue indexed by f = g + h.
  // Within each f-bucket, pop LIFO (which favors deeper g / lower h states first,
  // accelerating discovery of exact optimal solutions once f reaches optimalPar).
  const buckets: SearchEntry[][] = [];
  let minF = startH;
  let maxF = startH;
  let openCount = 1;
  buckets[startH] = [{ key: startKey, st: start, g: 0, h: startH }];

  let expanded = 0;
  let maxDepth = 0;
  let branchSum = 0;
  let branchStates = 0;
  let deadEnds = 0;
  let misleading = 0;
  let forced = 0;
  let lastYield = performance.now();

  while (openCount > 0) {
    while (minF <= maxF && (!buckets[minF] || buckets[minF].length === 0)) {
      minF++;
    }
    if (minF > maxF) break;

    const bucket = buckets[minF];
    const cur = bucket.pop()!;
    openCount--;

    // Skip stale entries if a shorter path to this canonical key was found later
    const recordedG = bestG.get(cur.key);
    if (recordedG !== undefined && cur.g > recordedG) continue;

    expanded++;
    if (cur.g > maxDepth) maxDepth = cur.g;

    if (bestG.size > budget || (useDeadline && performance.now() > deadline)) {
      return {
        par: -2,
        nodes: bestG.size,
        branching: branchStates ? branchSum / branchStates : 0,
        deadEnds,
        misleading,
        forced,
        maxDepth,
      };
    }

    const moves = legalMoves(cur.st, caps);
    if (collectStats) {
      branchSum += moves.length;
      branchStates++;
      if (moves.length === 1) forced++;
      if (moves.length === 0) deadEnds++;
    }
    const curProgress = collectStats ? progress(cur.st) : 0;
    const nextG = cur.g + 1;

    for (let mi = 0; mi < moves.length; mi++) {
      const m = moves[mi];
      const child = applyMove(cur.st, m);
      const childH = heuristicLowerBound(child);

      if (childH === 0) {
        // Because h is strictly admissible & consistent (Δh ∈ {0, -1}),
        // childH === 0 implies isWin(child) is true AND cur.h === 1, so
        // nextG === cur.g + 1 === minF: guaranteed mathematically shortest!
        let firstMove: Move | undefined;
        let path: Move[] | undefined;
        if (parents) {
          const rev: Move[] = [m];
          let k = cur.key;
          let node = parents.get(k);
          while (node && node.parentKey !== null) {
            if (node.move) rev.push(node.move);
            k = node.parentKey;
            node = parents.get(k);
          }
          rev.reverse();
          firstMove = rev[0];
          if (opts.returnPath) path = rev;
        }
        return {
          par: nextG,
          nodes: bestG.size,
          branching: branchStates ? branchSum / branchStates : 0,
          deadEnds,
          misleading,
          forced,
          maxDepth: Math.max(maxDepth, nextG),
          firstMove,
          path,
        };
      }

      const ckey = canonicalKey(child, caps);
      const prevG = bestG.get(ckey);
      if (prevG !== undefined && prevG <= nextG) continue;

      if (collectStats && progress(child) <= curProgress) misleading++;
      bestG.set(ckey, nextG);
      parents?.set(ckey, { parentKey: cur.key, move: m });

      const f = nextG + childH;
      if (!buckets[f]) buckets[f] = [];
      buckets[f].push({ key: ckey, st: child, g: nextG, h: childH });
      if (f < minF) minF = f;
      if (f > maxF) maxF = f;
      openCount++;

      if (bestG.size > budget) break;
    }

    if (useDeadline && (expanded & 255) === 0 && performance.now() - lastYield > 12) {
      await yieldToEventLoop();
      lastYield = performance.now();
      if (performance.now() > deadline) {
        return {
          par: -2,
          nodes: bestG.size,
          branching: branchStates ? branchSum / branchStates : 0,
          deadEnds,
          misleading,
          forced,
          maxDepth,
        };
      }
    }
  }

  return {
    par: -1,
    nodes: bestG.size,
    branching: branchStates ? branchSum / branchStates : 0,
    deadEnds,
    misleading,
    forced,
    maxDepth,
  };
}

/**
 * Greedy fallback hint when optimal search reaches budget.
 */
export function greedyMove(deal: Deal): Move | null {
  const caps = deal.map((b) => b.capacity);
  const st = deal.map((b) => [...b.units]);
  const moves = legalMoves(st, caps);
  if (moves.length === 0) return null;

  let best: Move | null = null;
  let bestScore = -Infinity;
  const base = progress(st);
  for (const m of moves) {
    const child = applyMove(st, m);
    let score = (progress(child) - base) * 10 + m.k * 2;
    const srcBefore = st[m.from];
    if (srcBefore.length === caps[m.from] && srcBefore.every((x) => x === srcBefore[0])) score -= 50;
    const target = child[m.to];
    if (target.length === caps[m.to] && target.every((x) => x === target[0])) score += 16;
    if (deal[m.to].units.length === 0) score -= 2;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}
