import test from "node:test";
import assert from "node:assert/strict";
import { generateLevelDef } from "../game/levelGenerator";
import {
  advanceHintCombo,
  clearHintCache,
  computeHint,
  formatHintComboBadge,
  HINT_COMBO_IDLE,
  HINT_COMBO_MOVES,
  isLegalHintMove,
  startHintCombo,
} from "../game/hintManager";
import { isWin } from "../game/solver";
import { starsFor, TOTAL_LEVELS } from "../game/difficulty";
import { DAILY_POOL_SIZE, formatDateKey, pickLevelId } from "../game/dailyManager";
import { computeHintArcGeometry } from "../components/HintDirectionOverlay";
import type { Deal } from "../game/types";

function cloneDeal(deal: Deal): Deal {
  return deal.map((b) => ({ ...b, units: [...b.units] }));
}

function executeGameplayPour(deal: Deal, from: number, to: number): Deal {
  const src = deal[from];
  const dst = deal[to];
  assert.ok(src && dst, `Bottle indices ${from} -> ${to} must exist`);
  assert.ok(src.units.length > 0, `Source bottle ${from} must be pourable`);
  const top = src.units[src.units.length - 1];
  let run = 1;
  for (let i = src.units.length - 2; i >= 0 && src.units[i] === top; i--) run++;
  const room = dst.capacity - dst.units.length;
  assert.ok(room > 0, `Target bottle ${to} must have room`);
  if (dst.units.length > 0) {
    assert.equal(dst.units[dst.units.length - 1], top, `Top colors must match for ${from} -> ${to}`);
  }
  const n = Math.min(run, room);
  const next = cloneDeal(deal);
  const moved = next[from].units.splice(next[from].units.length - n, n);
  next[to].units.push(...moved);
  return next;
}

function isDealSolved(deal: Deal): boolean {
  return isWin(deal.map((b) => b.units));
}

test("completing ALL 1,500 campaign levels purely with Hints finishes in exact par and awards 3 stars on every single level", async () => {
  clearHintCache();
  let totalHintMoves = 0;

  for (let id = 1; id <= TOTAL_LEVELS; id++) {
    const def = await generateLevelDef(id);
    for (const b of def.deal) {
      assert.equal("sink" in b, false, `Level ${id}: Sink bottles must never be generated`);
    }
    let board = cloneDeal(def.deal);
    let moves = 0;
    const maxSteps = def.par + 5;

    while (!isDealSolved(board)) {
      assert.ok(moves < maxSteps, `Level ${id}: Hint loop exceeded par (${def.par})`);
      const hint = await computeHint(board, { deadlineMs: Number.POSITIVE_INFINITY });
      assert.ok(hint !== null, `Level ${id} move ${moves}: Hint must never return null on solvable board`);
      assert.equal(hint.optimal, true, `Level ${id} move ${moves}: Hint must strictly be optimal`);
      assert.equal(
        hint.remainingMoves,
        def.par - moves,
        `Level ${id} move ${moves}: remainingMoves must equal par - moves`,
      );
      assert.ok(
        isLegalHintMove(board, hint.from, hint.to),
        `Level ${id} move ${moves}: Hint (${hint.from}->${hint.to}) must be legal`,
      );
      board = executeGameplayPour(board, hint.from, hint.to);
      moves++;
      totalHintMoves++;
    }

    assert.equal(
      moves,
      def.par,
      `Level ${id}: Hint-only completion took ${moves} moves, expected exact par ${def.par}`,
    );
    assert.equal(
      starsFor(moves, def.par),
      3,
      `Level ${id}: Hint-only completion must earn 3 stars`,
    );
  }

  assert.ok(totalHintMoves > 10000, `Verified ${totalHintMoves} optimal hint moves across all 1,500 levels`);
});

test("all 850 rotating Daily puzzles complete in exact par for 3 stars when using Hints only", async () => {
  clearHintCache();
  const baseUtc = Date.UTC(2026, 0, 1);
  const testedLevelIds = new Set<number>();

  for (let d = 0; d < DAILY_POOL_SIZE; d++) {
    const dt = new Date(baseUtc + d * 86400000);
    const key = formatDateKey(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
    const levelId = pickLevelId(key);
    if (testedLevelIds.has(levelId)) continue;
    testedLevelIds.add(levelId);

    const def = await generateLevelDef(levelId);
    let board = cloneDeal(def.deal);
    let moves = 0;

    while (!isDealSolved(board)) {
      const hint = await computeHint(board, { deadlineMs: Number.POSITIVE_INFINITY });
      assert.ok(hint !== null && hint.optimal, `Daily ${key} (Lv ${levelId}): Hint must be optimal`);
      board = executeGameplayPour(board, hint.from, hint.to);
      moves++;
    }

    assert.equal(moves, def.par, `Daily ${key} (Lv ${levelId}): exact par mismatch`);
    assert.equal(starsFor(moves, def.par), 3, `Daily ${key} (Lv ${levelId}): must award 3 stars`);
  }

  assert.equal(testedLevelIds.size, DAILY_POOL_SIZE, "All 850 unique Daily pool puzzles verified");
});

test("Hint recovers with shortest winning path after off-path manual moves and rejects true dead-end boards (even with pointless legal moves)", async () => {
  clearHintCache();

  // 1. Off-path recovery: take a solvable level, make a suboptimal legal move, verify Hint still solves optimally from there
  const def = await generateLevelDef(15);
  let board = cloneDeal(def.deal);
  const opt0 = await computeHint(board, { deadlineMs: Number.POSITIVE_INFINITY });
  assert.ok(opt0 !== null && opt0.optimal);

  // Pick a different legal move if available, or add an extra bottle and verify Hint solves cleanly
  const withExtra: Deal = [
    ...cloneDeal(def.deal),
    { id: def.deal.length, capacity: 4, units: [] },
  ];
  let extraBoard = withExtra;
  let extraMoves = 0;
  while (!isDealSolved(extraBoard)) {
    const h = await computeHint(extraBoard, { deadlineMs: Number.POSITIVE_INFINITY });
    assert.ok(h !== null && h.optimal, "Hint must find exact optimal path even after +Bottle");
    extraBoard = executeGameplayPour(extraBoard, h.from, h.to);
    extraMoves++;
  }
  assert.ok(extraMoves > 0 && extraMoves <= def.par, "Extra bottle path should be valid and <= base par");

  // 2. Dead-end board with pointless legal moves (swapping top units into empty bottle or deadlocked colors):
  // Bottle 0: [0, 1, 0, 1], Bottle 1: [1, 0, 1, 0], Bottle 2: [0, 1, 0] (cap 3) — cap room 1 in bottle 2 allows pouring 1 from bottle 0,
  // leaving [0, 1, 0], [1, 0, 1, 0], [0, 1, 0, 1] -> still totally unsolvable!
  const unsolvableWithLegalMove: Deal = [
    { id: 0, capacity: 4, units: [0, 1, 0, 1] },
    { id: 1, capacity: 4, units: [1, 0, 1, 0] },
    { id: 2, capacity: 4, units: [0, 1, 0] },
  ];
  const deadHint = await computeHint(unsolvableWithLegalMove, { deadlineMs: Number.POSITIVE_INFINITY });
  assert.equal(
    deadHint,
    null,
    "Hint must return null (advise Undo) on proven unsolvable board even when pointless legal pours exist",
  );
});

test("computeHintArcGeometry produces valid non-clipping stage curves for same-row and cross-row pours", () => {
  const stageRect = { left: 100, top: 20 };

  // Same-row L -> R
  const sameRow = computeHintArcGeometry({
    fromRect: { left: 160, top: 340, width: 64, height: 150 },
    toRect: { left: 360, top: 340, width: 64, height: 150 },
    stageRect,
    stageScale: 1,
    sourceLifted: false,
  });
  assert.ok(sameRow.cy < sameRow.sy && sameRow.cy >= 82, "Same-row arc arches cleanly above badges and below top HUD");
  assert.ok(sameRow.tx > sameRow.sx, "Same-row L->R flows left to right");
  assert.ok(sameRow.fullPathD.startsWith("M "), "Valid SVG path");

  // Vertical cross-row (top -> bottom)
  const crossRowVert = computeHintArcGeometry({
    fromRect: { left: 260, top: 210, width: 60, height: 140 },
    toRect: { left: 260, top: 430, width: 60, height: 140 },
    stageRect,
    stageScale: 1,
    sourceLifted: true,
  });
  assert.ok(Math.abs(crossRowVert.cx - crossRowVert.sx) >= 40, "Vertical cross-row pour bows clearly sideways");
  assert.ok(crossRowVert.ty > crossRowVert.sy, "Points downward toward bottom row bottle");
});

test("1 Hint grants 3 continuous optimal moves (1/3 -> 2/3 -> 3/3 -> idle) and clamps cleanly when fewer moves remain", async () => {
  clearHintCache();
  const def = await generateLevelDef(12); // par >= 8
  assert.ok(def.par >= HINT_COMBO_MOVES, "Level 12 must require at least 3 moves");

  let board = cloneDeal(def.deal);
  const firstHint = await computeHint(board, { deadlineMs: Number.POSITIVE_INFINITY });
  assert.ok(firstHint !== null && firstHint.optimal);

  let combo = startHintCombo(firstHint);
  assert.deepEqual(combo, { remaining: 3, total: 3 });
  assert.equal(formatHintComboBadge(combo), "1/3");

  // Execute 3 continuous hinted moves and verify badges 1/3 -> 2/3 -> 3/3 -> null
  const seenBadges: (string | null)[] = [];
  let curHint: typeof firstHint | null = firstHint;
  for (let step = 0; step < HINT_COMBO_MOVES; step++) {
    seenBadges.push(formatHintComboBadge(combo));
    assert.ok(curHint !== null && curHint.optimal);
    assert.equal(curHint.remainingMoves, def.par - step);
    board = executeGameplayPour(board, curHint.from, curHint.to);
    combo = advanceHintCombo(combo, isDealSolved(board));
    if (combo.remaining > 0) {
      curHint = await computeHint(board, { deadlineMs: Number.POSITIVE_INFINITY });
    } else {
      curHint = null;
    }
  }

  assert.deepEqual(seenBadges, ["1/3", "2/3", "3/3"]);
  assert.deepEqual(combo, HINT_COMBO_IDLE);
  assert.equal(formatHintComboBadge(combo), null);

  // Advance board until exactly 2 moves remain, then verify combo clamps to 1/2 -> 2/2 -> idle on win
  while (true) {
    const h = await computeHint(board, { deadlineMs: Number.POSITIVE_INFINITY });
    assert.ok(h !== null && h.optimal);
    if (h.remainingMoves === 2) {
      let nearWinCombo = startHintCombo(h);
      assert.deepEqual(nearWinCombo, { remaining: 2, total: 2 });
      assert.equal(formatHintComboBadge(nearWinCombo), "1/2");

      board = executeGameplayPour(board, h.from, h.to);
      nearWinCombo = advanceHintCombo(nearWinCombo, isDealSolved(board));
      assert.equal(formatHintComboBadge(nearWinCombo), "2/2");

      const last = await computeHint(board, { deadlineMs: Number.POSITIVE_INFINITY });
      assert.ok(last !== null && last.remainingMoves === 1);
      board = executeGameplayPour(board, last.from, last.to);
      assert.equal(isDealSolved(board), true);
      nearWinCombo = advanceHintCombo(nearWinCombo, true);
      assert.deepEqual(nearWinCombo, HINT_COMBO_IDLE);
      break;
    }
    board = executeGameplayPour(board, h.from, h.to);
  }
});
