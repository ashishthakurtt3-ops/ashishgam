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

export async function computeHint(deal: Deal): Promise<Hint | null> {
  // Bounded: the solver enforces its own deadline, so a hint never hangs.
  // If the optimal line can't be certified in time, fall back to the greedy move.
  const res = await solveDeal(deal, { findFirstMove: true, budget: 120000, deadlineMs: 5000 });
  if (res.firstMove) {
    return { from: res.firstMove.from, to: res.firstMove.to, optimal: true };
  }
  const g = greedyMove(deal);
  if (g) return { from: g.from, to: g.to, optimal: false };
  return null;
}
