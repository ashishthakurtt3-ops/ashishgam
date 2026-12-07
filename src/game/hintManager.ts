/**
 * Hint system — always computed from the player's CURRENT board state
 * (after undos, restarts, extra bottles, resumes). Suggests the first move
 * of the optimal solution when certifiable, otherwise the strongest
 * consolidating move. Never suggests an invalid or stale move: the caller
 * clears the hint on every board mutation.
 */

import type { Deal } from "./types";
import { solveDeal, greedyMove } from "./solver";

export interface Hint {
  from: number;
  to: number;
  /** true when the suggestion comes from the proven optimal line */
  optimal: boolean;
}

function isLegalHintMove(deal: Deal, from: number, to: number): boolean {
  if (from === to) return false;
  const src = deal[from];
  const dst = deal[to];
  if (!src || !dst) return false;
  if (src.sink || src.units.length === 0) return false;
  if (dst.units.length >= dst.capacity) return false;
  if (dst.sink || dst.units.length === 0) return true;
  return dst.units[dst.units.length - 1] === src.units[src.units.length - 1];
}

export async function computeHint(deal: Deal): Promise<Hint | null> {
  // Bounded: the solver enforces its own deadline, so a hint never hangs.
  // If the optimal line can't be certified in time, fall back to the greedy move.
  const res = await solveDeal(deal, { findFirstMove: true, budget: 120000, deadlineMs: 5000 });
  if (res.firstMove && isLegalHintMove(deal, res.firstMove.from, res.firstMove.to)) {
    return { from: res.firstMove.from, to: res.firstMove.to, optimal: true };
  }
  const g = greedyMove(deal);
  if (g && isLegalHintMove(deal, g.from, g.to)) {
    return { from: g.from, to: g.to, optimal: false };
  }
  return null;
}
