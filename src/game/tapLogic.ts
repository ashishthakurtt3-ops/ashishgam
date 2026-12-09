import { topRun, type Deal } from "./types";

export type BottleTapOutcome =
  | { kind: "noop"; nextSelected: number | null }
  | { kind: "empty_tap"; nextSelected: null }
  | { kind: "select"; nextSelected: number }
  | { kind: "deselect"; nextSelected: null }
  | { kind: "pour"; from: number; to: number; nextSelected: null }
  | { kind: "invalid_switch"; nextSelected: number }
  | { kind: "invalid_deselect"; nextSelected: null };

/**
 * Strict 2-tap water-sort state transition (zero auto-pour, zero third-bottle redirect):
 *
 * Tap 1 (selected === null):
 * - Empty bottle -> soft drop feedback, remains unselected.
 * - Non-empty bottle -> lifts and selects ONLY that bottle (NEVER auto-pours).
 *
 * Tap 2 (selected !== null):
 * - Same bottle -> deselects (nextSelected = null).
 * - Different bottle -> attempts pour ONLY from `selected` into `tappedIdx`.
 *   - If legal (room > 0 and target is empty or matching top color) -> pour(selected -> tappedIdx).
 *   - If illegal and tapped bottle is non-empty -> switch selection to `tappedIdx` with subtle shake.
 *   - If illegal otherwise -> deselect with shake.
 */
export function resolveBottleTap(
  deal: Deal,
  selected: number | null,
  tappedIdx: number,
): BottleTapOutcome {
  const tapped = deal[tappedIdx];
  if (!tapped) {
    return { kind: "noop", nextSelected: selected };
  }

  // Tap 1: No bottle currently selected
  if (selected === null) {
    if (tapped.units.length === 0) {
      return { kind: "empty_tap", nextSelected: null };
    }
    return { kind: "select", nextSelected: tappedIdx };
  }

  // Tap 2: Tapping the already-selected bottle deselects it
  if (selected === tappedIdx) {
    return { kind: "deselect", nextSelected: null };
  }

  const src = deal[selected];
  const run = src ? topRun(src) : null;
  if (!src || !run) {
    return { kind: "deselect", nextSelected: null };
  }

  const room = tapped.capacity - tapped.units.length;
  const legal =
    room > 0 &&
    (tapped.units.length === 0 || tapped.units[tapped.units.length - 1] === run.color);

  if (legal) {
    return { kind: "pour", from: selected, to: tappedIdx, nextSelected: null };
  }

  // Invalid pour: switch selection to the tapped bottle if it is non-empty,
  // otherwise deselect with shake — NEVER auto-redirect to a third bottle.
  if (tapped.units.length > 0) {
    return { kind: "invalid_switch", nextSelected: tappedIdx };
  }
  return { kind: "invalid_deselect", nextSelected: null };
}
