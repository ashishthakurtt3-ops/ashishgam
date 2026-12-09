/**
 * Fixed-Resolution Uniform Scaling ("Fit with Background") layout system.
 *
 * Logical stage dimensions are locked to 430x844 across Mobile, Tablet, and Desktop:
 *   const scale = Math.min(vw / 430, vh / 844);
 *
 * Guarantees:
 * - Uniform scaling preserves identical visual proportions, button positions, and
 *   foreground art across every viewport (360x640, 390x844, 768x1024, 1280x720, 1920x1080).
 * - >= 56px top-corner safe clearance (`TOP_SAFE_CLEARANCE_PX = 56`) inside the 430x844 stage.
 * - Fixed 88px bottom action dock (`GAMEPLAY_DOCK_HEIGHT_PX = 88`) on Gameplay.
 * - Single deterministic bottle-count row rule (<=5 -> 1 row, 6..10 -> 2 rows, 11+ -> 3 rows).
 */

export const LOGICAL_STAGE_WIDTH = 430;
export const LOGICAL_STAGE_HEIGHT = 844;
export const TOP_SAFE_CLEARANCE_PX = 56;
export const GAMEPLAY_DOCK_HEIGHT_PX = 88;

export interface PlayfieldBounds {
  width: number;
  height: number;
}

export interface PlayfieldMetrics {
  rows: number[];
  bottleWidthPx: number;
  gapXPx: number;
  gapYPx: number;
  headerHeightPx: number;
  actionBarHeightPx: number;
}

export interface StartScreenMetrics {
  sceneHeightPx: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Uniform scale factor fitting the 430x844 logical stage cleanly inside any viewport
 * without clipping or black bars (backed by full-bleed ambient sky backdrop).
 */
export function computeStageScale(vw: number, vh: number): number {
  const safeW = Math.max(120, vw);
  const safeH = Math.max(160, vh);
  return Math.min(safeW / LOGICAL_STAGE_WIDTH, safeH / LOGICAL_STAGE_HEIGHT);
}

export function splitIntoRows(count: number, rowCount: number): number[] {
  if (count <= 0) return [];
  const r = Math.max(1, Math.min(rowCount, count));
  const base = Math.floor(count / r);
  const rem = count % r;
  return Array.from({ length: r }, (_, idx) => base + (idx < rem ? 1 : 0));
}

/**
 * Single consistent bottle-count-only row rule across ALL levels:
 * - 1..5 bottles:  1 row  ([3], [4], [5])
 * - 6..10 bottles: 2 rows ([3,3], [4,3], [4,4], [5,4], [5,5])
 * - 11+ bottles:   3 rows ([4,4,3], [4,4,4], [5,4,4], [5,5,4])
 */
export function rowsForBottleCount(bottleCount: number): number[] {
  const n = Math.max(1, bottleCount);
  if (n <= 5) return splitIntoRows(n, 1);
  if (n <= 10) return splitIntoRows(n, 2);
  return splitIntoRows(n, 3);
}

/**
 * Compute optimal bottle grid and spacing locked inside the 430x844 logical stage.
 * Uses unscaled logical playfield dimensions (`el.clientWidth`, `el.clientHeight`).
 */
export function computePlayfieldMetrics(
  bottleCount: number,
  measuredBounds?: PlayfieldBounds | null,
): PlayfieldMetrics {
  const headerHeightPx = TOP_SAFE_CLEARANCE_PX + 44; // 100px
  const actionBarHeightPx = GAMEPLAY_DOCK_HEIGHT_PX; // 88px

  const hasMeasured =
    measuredBounds !== null &&
    measuredBounds !== undefined &&
    measuredBounds.width >= 200 &&
    measuredBounds.height >= 200;

  const innerPadX = 24;
  const availW = hasMeasured
    ? Math.max(200, Math.min(LOGICAL_STAGE_WIDTH, measuredBounds.width) - innerPadX)
    : LOGICAL_STAGE_WIDTH - innerPadX;

  const shelfAndHeadroom = 62;
  const availH = hasMeasured
    ? Math.max(160, measuredBounds.height - shelfAndHeadroom)
    : LOGICAL_STAGE_HEIGHT - headerHeightPx - actionBarHeightPx - shelfAndHeadroom;

  const rows = rowsForBottleCount(bottleCount);
  const maxCols = Math.max(1, ...rows);
  const rowCount = rows.length;

  const gapXPx = maxCols >= 5 ? 9 : 13;
  const gapYPx = rowCount >= 3 ? 16 : 24;

  // Bottle SVG aspect ratio is 100x240 (2.4x) + lift bob & ground shadow clearance (2.62x)
  const byW = (availW - (maxCols - 1) * gapXPx) / maxCols;
  const byH = (availH - (rowCount - 1) * gapYPx) / (rowCount * 2.62);
  const maxBottleCap = rowCount >= 3 ? 68 : rowCount === 2 ? 78 : 86;

  const bottleWidthPx = Math.floor(clamp(Math.min(byW, byH), 28, maxBottleCap));

  return {
    rows,
    bottleWidthPx,
    gapXPx,
    gapYPx,
    headerHeightPx,
    actionBarHeightPx,
  };
}

/**
 * Compute StartScreen hero diorama height for the fixed 430x844 logical stage.
 */
export function computeStartScreenMetrics(): StartScreenMetrics {
  return {
    sceneHeightPx: 210,
  };
}
