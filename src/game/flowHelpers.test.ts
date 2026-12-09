import test from "node:test";
import assert from "node:assert/strict";
import {
  advanceFlowChain,
  computeNextUnlockProgress,
  FLOW_CHAIN_IDLE,
  FLOW_CHAIN_WINDOW_MOVES,
  flowCalloutForChain,
  isSoftDeadEnd,
} from "./flowHelpers";
import type { Deal } from "./types";

test("isSoftDeadEnd detects stuck boards while ignoring playable, solved, busy, or win states", () => {
  const stuckDeal: Deal = [
    { id: 0, capacity: 4, units: [0, 1, 0, 1] },
    { id: 1, capacity: 4, units: [1, 0, 1, 0] },
  ];
  assert.equal(isSoftDeadEnd(stuckDeal, false, false), true);
  assert.equal(isSoftDeadEnd(stuckDeal, true, false), false, "busy pour should not trigger dead-end");
  assert.equal(isSoftDeadEnd(stuckDeal, false, true), false, "win modal open should not trigger dead-end");

  const playableDeal: Deal = [
    { id: 0, capacity: 4, units: [0, 1, 0, 1] },
    { id: 1, capacity: 4, units: [1, 0, 1] },
  ];
  assert.equal(isSoftDeadEnd(playableDeal, false, false), false);

  const solvedDeal: Deal = [
    { id: 0, capacity: 4, units: [0, 0, 0, 0] },
    { id: 1, capacity: 4, units: [] },
  ];
  assert.equal(isSoftDeadEnd(solvedDeal, false, false), false);
});

test("Smooth Flow Chains escalate Smooth! -> Pure Flow! -> Pourfect! within window and reset outside window", () => {
  const s1 = advanceFlowChain(FLOW_CHAIN_IDLE, 2);
  assert.equal(s1.count, 1);
  assert.equal(flowCalloutForChain(s1.count), null);

  const s2 = advanceFlowChain(s1, 2 + FLOW_CHAIN_WINDOW_MOVES);
  assert.equal(s2.count, 2);
  assert.equal(flowCalloutForChain(s2.count)?.label, "Smooth!");

  const s3 = advanceFlowChain(s2, s2.lastMove + 1);
  assert.equal(s3.count, 3);
  assert.equal(flowCalloutForChain(s3.count)?.label, "Pure Flow!");

  const s4 = advanceFlowChain(s3, s3.lastMove + 2);
  assert.equal(s4.count, 4);
  assert.equal(flowCalloutForChain(s4.count)?.label, "Pourfect!");

  // Outside move window resets chain back to 1
  const reset = advanceFlowChain(s4, s4.lastMove + FLOW_CHAIN_WINDOW_MOVES + 1);
  assert.equal(reset.count, 1);
  assert.equal(flowCalloutForChain(reset.count), null);
});

test("computeNextUnlockProgress shows levels until Lab Tube, Crystal Vial, newly unlocked items, and chapter fallback", () => {
  // Level 1 cleared with 3★ -> 12★ left to Lab Tube (15★) -> 4 levels
  const afterLv1 = computeNextUnlockProgress({ prevStars: 0, totalStars: 3, level: 1 });
  assert.ok(afterLv1);
  assert.equal(afterLv1.justUnlocked, false);
  assert.equal(afterLv1.itemName, "Lab Tube");
  assert.equal(afterLv1.headline, "4 levels until Lab Tube");
  assert.equal(afterLv1.prevPct, 0);
  assert.equal(afterLv1.pct, 20);
  assert.equal(afterLv1.counterText, "3/15 ★");

  // Crossing 15★ unlocks Lab Tube with 100% celebratory bar
  const unlockedLab = computeNextUnlockProgress({ prevStars: 12, totalStars: 15, level: 5 });
  assert.ok(unlockedLab);
  assert.equal(unlockedLab.justUnlocked, true);
  assert.equal(unlockedLab.headline, "Unlocked Lab Tube!");
  assert.equal(unlockedLab.pct, 100);

  // Near Crystal Vial (100★): 94★ -> 6★ left -> 2 levels until Crystal Vial
  const nearCrystal = computeNextUnlockProgress({ prevStars: 91, totalStars: 94, level: 32 });
  assert.ok(nearCrystal);
  assert.equal(nearCrystal.justUnlocked, false);
  assert.equal(nearCrystal.itemName, "Crystal Vial");
  assert.equal(nearCrystal.headline, "2 levels until Crystal Vial");

  // After all cosmetics (>=200★), tracks next Chapter milestone
  const chapterFallback = computeNextUnlockProgress({ prevStars: 210, totalStars: 213, level: 71 });
  assert.ok(chapterFallback);
  assert.equal(chapterFallback.justUnlocked, false);
  assert.equal(chapterFallback.counterText, "21/50");
  assert.equal(chapterFallback.pct, 42);
  assert.match(chapterFallback.headline, /30 levels until /);
});
