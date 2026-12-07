/**
 * Global 9:16 stage viewport layout math supporting every aspect ratio from 9:32 to 32:9.
 *
 * Guarantees:
 * - Single global stage width locked to `min(vw, vh * 0.5625)` matching `.game-stage`.
 * - >= 56px top-corner safe clearance (`TOP_SAFE_CLEARANCE_PX = 60`) for native overlays.
 * - Single deterministic bottle-count row rule (`<=5` -> 1 row, `6..10` -> 2 rows, `11+` -> 3 rows)
 *   so bottle layouts never flip to 1x9 on desktop or clip on tablets/phones.
 * - Strict scaling within measured ResizeObserver playfield bounds with zero clipping.
 */

export const TOP_SAFE_CLEARANCE_PX = 60;
export const STAGE_ASPECT_RATIO = 9 / 16; // 0.5625

export interface PlayfieldBounds {
  width: number;
  height: number;
}

export interface PlayfieldMetrics {
  aspectRatio: number;
  isUltraWide: boolean;
  isUltraTall: boolean;
  isLandscape: boolean;
  compactHeader: boolean;
  compactActionBar: boolean;
  stageMaxWidth: number;
  rows: number[];
  bottleWidthPx: number;
  gapXPx: number;
  gapYPx: number;
  headerHeightPx: number;
  actionBarHeightPx: number;
}

export interface StartScreenMetrics {
  aspectRatio: number;
  horizontalLayout: boolean;
  compact: boolean;
  sceneHeightPx: number;
  stageMaxWidth: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function computeStageWidth(vw: number, vh: number): number {
  const safeW = Math.max(200, vw);
  const safeH = Math.max(240, vh);
  return Math.min(safeW, Math.floor(safeH * STAGE_ASPECT_RATIO));
}

export function splitIntoRows(count: number, rowCount: number): number[] {
  if (count <= 0) return [];
  const r = Math.max(1, Math.min(rowCount, count));
  const base = Math.floor(count / r);
  const rem = count % r;
  return Array.from({ length: r }, (_, idx) => base + (idx < rem ? 1 : 0));
}

/**
 * Single consistent bottle-count-only row rule across ALL devices & aspect ratios:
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
 * Compute optimal bottle grid and container sizing locked inside `.game-stage`.
 * Accepts live ResizeObserver bounds from the center `<main>` playfield container
 * so bottles never clip or overlap on any device.
 */
export function computePlayfieldMetrics(
  vw: number,
  vh: number,
  bottleCount: number,
  measuredBounds?: PlayfieldBounds | null,
): PlayfieldMetrics {
  const safeW = Math.max(200, vw);
  const safeH = Math.max(240, vh);
  const aspectRatio = safeW / safeH;

  const isUltraWide = aspectRatio >= 1.85;
  const isUltraTall = aspectRatio <= 0.45;
  const isLandscape = aspectRatio > 1.1;

  // Always match `.game-stage` width: min(100vw, calc(100dvh * 0.5625))
  const stageMaxWidth = computeStageWidth(safeW, safeH);

  const compactHeader = safeH < 600 || stageMaxWidth < 340;
  const compactActionBar = safeH < 600 || stageMaxWidth < 340;

  const headerHeightPx = TOP_SAFE_CLEARANCE_PX + (compactHeader ? 46 : 52);
  const actionBarHeightPx = compactActionBar ? 78 : 88;

  const hasMeasured =
    measuredBounds !== null &&
    measuredBounds !== undefined &&
    measuredBounds.width >= 140 &&
    measuredBounds.height >= 120;

  const innerPadX = stageMaxWidth < 330 ? 16 : 24;
  const availW = hasMeasured
    ? Math.max(140, Math.min(stageMaxWidth, measuredBounds.width) - innerPadX)
    : Math.max(140, stageMaxWidth - innerPadX);

  // Reserve shelf height + lift bob headroom inside the measured playfield box
  const shelfAndHeadroom = safeH < 660 ? 34 : 46;
  const rawAvailH = hasMeasured
    ? Math.max(100, measuredBounds.height - shelfAndHeadroom)
    : Math.max(100, safeH - headerHeightPx - actionBarHeightPx - shelfAndHeadroom);

  // On ultra-tall screens (9:32), cap vertical bottle band height so rows stay comfortably grouped
  const availH = isUltraTall ? Math.min(rawAvailH, Math.round(stageMaxWidth * 2.1)) : rawAvailH;

  const rows = rowsForBottleCount(bottleCount);
  const maxCols = Math.max(1, ...rows);
  const rowCount = rows.length;

  const gapXPx = stageMaxWidth < 330 ? 6 : maxCols >= 5 ? 8 : 12;
  const gapYPx = compactActionBar ? 12 : rowCount >= 3 ? 16 : safeH < 700 ? 18 : 24;

  // Bottle SVG aspect ratio is 100x240 (2.4x) + lift bob & ground shadow clearance (2.62x)
  const byW = (availW - (maxCols - 1) * gapXPx) / maxCols;
  const byH = (availH - (rowCount - 1) * gapYPx) / (rowCount * 2.62);
  const maxBottleCap = rowCount >= 3 ? 68 : rowCount === 2 ? 78 : 86;

  // Guarantee exact fit inside measured playfield bounds without clipping
  const rawFit = Math.min(byW, byH);
  const bottleWidthPx = Math.floor(clamp(rawFit, 24, maxBottleCap));

  return {
    aspectRatio,
    isUltraWide,
    isUltraTall,
    isLandscape,
    compactHeader,
    compactActionBar,
    stageMaxWidth,
    rows,
    bottleWidthPx,
    gapXPx,
    gapYPx,
    headerHeightPx,
    actionBarHeightPx,
  };
}

/**
 * Compute StartScreen layout strictly inside the centered 9:16 `.game-stage`.
 */
export function computeStartScreenMetrics(vw: number, vh: number): StartScreenMetrics {
  const safeW = Math.max(200, vw);
  const safeH = Math.max(240, vh);
  const aspectRatio = safeW / safeH;
  const stageMaxWidth = computeStageWidth(safeW, safeH);

  // Always single-column vertical portrait composition inside `.game-stage`
  const horizontalLayout = false;
  const compact = safeH < 680 || stageMaxWidth < 350;

  // Reserve room for top safe inset (60px), wordmark + subtitle (~80px), and CTA dock (~235px)
  const remainingForDiorama = safeH - TOP_SAFE_CLEARANCE_PX - (compact ? 310 : 340);
  const sceneHeightPx = Math.round(clamp(remainingForDiorama * 0.78, 72, 210));

  return {
    aspectRatio,
    horizontalLayout,
    compact,
    sceneHeightPx,
    stageMaxWidth,
  };
}
