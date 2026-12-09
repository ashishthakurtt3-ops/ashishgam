import test from "node:test";
import assert from "node:assert/strict";
import { generateLevelDef, fingerprintOf } from "../game/levelGenerator";
import { CERTIFIED_ATTEMPT, CERTIFIED_LEVEL_COUNT, CERTIFIED_PAR, CERTIFIED_SCORE } from "../game/certifiedManifest";
import { solveDeal } from "../game/solver";
import { resolveBottleTap } from "../game/tapLogic";
import { cloneDeal, isSolved, topRun } from "../game/types";
import { starsFor, TOTAL_LEVELS } from "../game/difficulty";
import { DAILY_POOL_END, DAILY_POOL_SIZE, DAILY_POOL_START, formatDateKey, pickLevelId } from "../game/dailyManager";

test("certified manifest covers all 1,500 levels with valid positive par values", () => {
  assert.equal(CERTIFIED_LEVEL_COUNT, TOTAL_LEVELS);
  assert.equal(CERTIFIED_ATTEMPT.length, TOTAL_LEVELS);
  assert.equal(CERTIFIED_PAR.length, TOTAL_LEVELS);
  assert.equal(CERTIFIED_SCORE.length, TOTAL_LEVELS);
  for (let i = 0; i < TOTAL_LEVELS; i++) {
    assert.ok(CERTIFIED_PAR[i] >= 1, `Manifest par for level ${i + 1} must be >= 1`);
  }
});

test("level generation is 100% deterministic and order-independent across repeated calls", async () => {
  const sampleIds = [1, 2, 3, 4, 10, 20, 30, 50, 80, 151, 500, 1000, 1500];
  const forward = new Map<number, { fp: string; par: number }>();
  for (const id of sampleIds) {
    const def = await generateLevelDef(id);
    forward.set(id, { fp: fingerprintOf(def.deal), par: def.par });
  }
  for (const id of [...sampleIds].reverse()) {
    const def = await generateLevelDef(id);
    assert.deepEqual(
      { fp: fingerprintOf(def.deal), par: def.par },
      forward.get(id),
      `Level ${id} must be byte-identical regardless of generation order`,
    );
  }
});

test("all 1,500 campaign levels have exact proven minimum par and replay to 3 stars via real gameplay taps", async () => {
  for (let id = 1; id <= TOTAL_LEVELS; id++) {
    const def = await generateLevelDef(id);
    assert.equal(def.id, id);
    assert.ok(def.par >= 1, `Level ${id}: par must be >= 1`);
    assert.equal(isSolved(def.deal), false, `Level ${id}: must not start solved`);

    // Independently prove exact mathematical shortest path via lossless A*
    const res = await solveDeal(def.deal, {
      budget: 250000,
      returnPath: true,
      deadlineMs: Number.POSITIVE_INFINITY,
    });
    assert.equal(
      res.par,
      def.par,
      `Level ${id}: displayed par (${def.par}) must strictly equal exact minimum moves (${res.par})`,
    );
    const witness = res.path ?? [];
    assert.equal(witness.length, def.par, `Level ${id}: witness path length must match par`);

    // Replay every move through real gameplay 2-tap rules (resolveBottleTap + topRun + isSolved)
    const board = cloneDeal(def.deal);
    for (let step = 0; step < witness.length; step++) {
      const move = witness[step];
      const tap1 = resolveBottleTap(board, null, move.from);
      assert.deepEqual(
        tap1,
        { kind: "select", nextSelected: move.from },
        `Level ${id} step ${step}: tap 1 must select bottle ${move.from}`,
      );
      const tap2 = resolveBottleTap(board, move.from, move.to);
      assert.deepEqual(
        tap2,
        { kind: "pour", from: move.from, to: move.to, nextSelected: null },
        `Level ${id} step ${step}: tap 2 must legally pour ${move.from} -> ${move.to}`,
      );

      const run = topRun(board[move.from]);
      assert.ok(run !== null, `Level ${id} step ${step}: source bottle must be non-empty`);
      const room = board[move.to].capacity - board[move.to].units.length;
      const qty = Math.min(run.len, room);
      assert.equal(qty, move.k, `Level ${id} step ${step}: poured unit count must match solver move`);

      const moved = board[move.from].units.splice(board[move.from].units.length - qty, qty);
      board[move.to].units.push(...moved);

      if (step < witness.length - 1) {
        assert.equal(isSolved(board), false, `Level ${id} step ${step}: must not solve before exact par ${def.par}`);
      }
    }

    assert.equal(isSolved(board), true, `Level ${id}: board must be solved after exact witness path`);
    assert.equal(starsFor(witness.length, def.par), 3, `Level ${id}: exact par solution must award 3 stars`);
  }
});

test("all 850 rotating Daily Challenge puzzles map cleanly to certified 3-star achievable levels", async () => {
  const seenLevelIds = new Set<number>();
  const baseUtc = Date.UTC(2026, 0, 1);

  for (let offset = 0; offset < DAILY_POOL_SIZE; offset++) {
    const dt = new Date(baseUtc + offset * 86400000);
    const key = formatDateKey(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
    const levelId = pickLevelId(key);
    assert.ok(
      levelId >= DAILY_POOL_START && levelId <= DAILY_POOL_END,
      `Daily date ${key} mapped to out-of-range level ${levelId}`,
    );
    seenLevelIds.add(levelId);

    const def = await generateLevelDef(levelId);
    assert.equal(def.par, CERTIFIED_PAR[levelId - 1], `Daily ${key} (Lv ${levelId}) must use exact certified par`);
    assert.equal(starsFor(def.par, def.par), 3, `Daily ${key} (Lv ${levelId}) must award 3 stars at par`);
  }

  assert.equal(seenLevelIds.size, DAILY_POOL_SIZE, "Full 850-day cycle must cover every Daily pool level uniquely");
});
